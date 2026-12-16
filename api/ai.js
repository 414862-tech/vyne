// VYNE AI endpoint (Vercel serverless)
// Werkt zonder key via een gratis publieke AI-provider.
// Met key (Vercel > Settings > Environment Variables) gaat die voor:
//   OPENAI_API_KEY  = OpenAI key
//   AI_MODEL        = optioneel (standaard gpt-4o-mini)
//   SUPABASE_URL / SUPABASE_ANON_KEY = optioneel, voor sessiecontrole

const SYSTEM = 'Je bent VYNE, de assistent van deze gebruiker. Antwoord kort, direct en in het Nederlands, tenzij de gebruiker een andere taal gebruikt.';

async function askOpenAI(key, clean) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      messages: [{ role: 'system', content: SYSTEM }, ...clean],
      max_tokens: 600
    })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = data && data.error && data.error.message ? data.error.message : 'AI provider fout';
    throw new Error(msg);
  }
  return String((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '').trim();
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

  const key = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';

  if (!token) {
    res.status(401).json({ error: 'Niet ingelogd' });
    return;
  }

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

  try {
    let reply = '';
    if (key) {
      try {
        reply = await askOpenAI(key, clean);
      } catch (e) {
        reply = await askFree(clean);
      }
    } else {
      reply = await askFree(clean);
    }
    res.status(200).json({ reply, provider: key ? 'openai' : 'free' });
  } catch (e) {
    res.status(502).json({ error: e.message || 'AI niet bereikbaar' });
  }
};
