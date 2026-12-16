// VYNE AI endpoint (Vercel serverless)
// Providers, in deze volgorde:
//   1. GROQ_API_KEY   -> Groq (snel en gratis tier)
//   2. OPENAI_API_KEY -> OpenAI
//   3. gratis publieke provider als er geen key staat
// Optioneel: GROQ_MODEL (standaard llama-3.3-70b-versatile), AI_MODEL voor OpenAI,
// SUPABASE_URL / SUPABASE_ANON_KEY voor sessiecontrole.

const SYSTEM = 'Je bent VYNE, de assistent van deze gebruiker. Antwoord kort, direct en in het Nederlands, tenzij de gebruiker een andere taal gebruikt.';

async function chatCompletion(url, key, model, clean, extra) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify(Object.assign({
      model: model,
      messages: [{ role: 'system', content: SYSTEM }, ...clean],
      max_tokens: 600,
      temperature: 0.6
    }, extra || {}))
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (data && data.error && data.error.message) || (data && data.error) || 'AI provider fout';
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return String((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '').trim();
}

function askGroq(key, clean) {
  return chatCompletion(
    'https://api.groq.com/openai/v1/chat/completions',
    key,
    process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    clean
  );
}

function askOpenAI(key, clean) {
  return chatCompletion(
    'https://api.openai.com/v1/chat/completions',
    key,
    process.env.AI_MODEL || 'gpt-4o-mini',
    clean
  );
}

async function askFree(clean) {
  const r = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai',
      messages: [{ role: 'system', content: SYSTEM }, ...clean],
      max_tokens: 600,
      private: true
    })
  });
  if (!r.ok) throw new Error('Gratis AI tijdelijk niet bereikbaar');
  const data = await r.json().catch(() => ({}));
  const out = data && data.choices && data.choices[0] && data.choices[0].message
    ? String(data.choices[0].message.content || '').trim()
    : '';
  if (!out) throw new Error('Gratis AI gaf geen antwoord');
  return out;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST' });
    return;
  }

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';

  if (!token) {
    res.status(401).json({ error: 'Niet ingelogd' });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;

  if (supabaseUrl && anon) {
    try {
      const check = await fetch(supabaseUrl.replace(/\/$/, '') + '/auth/v1/user', {
        headers: { apikey: anon, Authorization: 'Bearer ' + token }
      });
      if (!check.ok) {
        res.status(401).json({ error: 'Sessie ongeldig' });
        return;
      }
    } catch (e) {
      res.status(500).json({ error: 'Kon sessie niet controleren' });
      return;
    }
  }

  const messages = Array.isArray(req.body && req.body.messages) ? req.body.messages : [];
  if (!messages.length) {
    res.status(400).json({ error: 'Geen berichten' });
    return;
  }

  const clean = messages.slice(-12).map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: String(m.content || '').slice(0, 4000)
  }));

  const groqKey = process.env.GROQ_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  const chain = [];
  if (groqKey) chain.push(['groq', () => askGroq(groqKey, clean)]);
  if (openaiKey) chain.push(['openai', () => askOpenAI(openaiKey, clean)]);
  chain.push(['free', () => askFree(clean)]);

  const errors = [];
  for (const [name, run] of chain) {
    try {
      const reply = await run();
      if (reply) {
        res.status(200).json({ reply, provider: name });
        return;
      }
      errors.push(name + ': leeg antwoord');
    } catch (e) {
      errors.push(name + ': ' + (e.message || 'fout'));
    }
  }

  res.status(502).json({ error: 'AI niet bereikbaar', detail: errors.join(' | ') });
};
