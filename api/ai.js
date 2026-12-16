// VYNE AI endpoint (Vercel serverless)
// Key-volgorde: GROQ_API_KEY (env) -> key uit Supabase (tabel ai_keys, alleen van jou) -> OPENAI_API_KEY (env) -> gratis provider.
// De key staat dus nooit in deze publieke repo; hij wordt per verzoek met jouw sessie opgehaald.

const SUPA_URL = process.env.SUPABASE_URL || 'https://rfegnmyjbpptpxpevpie.supabase.co';
const SUPA_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_3oLNhN5CDn7hZ_6Tww3p6A_HkiJsRue';

const SYSTEM = 'Je bent VYNE, de assistent van deze gebruiker. Antwoord kort, direct en in het Nederlands, tenzij de gebruiker een andere taal gebruikt.';

async function chatCompletion(url, key, model, clean) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({
      model: model,
      messages: [{ role: 'system', content: SYSTEM }, ...clean],
      max_tokens: 600,
      temperature: 0.6
    })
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

async function currentUser(token) {
  const r = await fetch(SUPA_URL.replace(/\/$/, '') + '/auth/v1/user', {
    headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + token }
  });
  if (!r.ok) return null;
  return r.json().catch(() => null);
}

async function storedGroqKey(token, uid) {
  try {
    const r = await fetch(SUPA_URL.replace(/\/$/, '') + '/rest/v1/ai_keys?select=groq_key&user_id=eq.' + encodeURIComponent(uid), {
      headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + token }
    });
    if (!r.ok) return '';
    const rows = await r.json().catch(() => []);
    if (Array.isArray(rows) && rows[0] && rows[0].groq_key) return String(rows[0].groq_key);
    return '';
  } catch (e) {
    return '';
  }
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

  const user = await currentUser(token);
  if (!user || !user.id) {
    res.status(401).json({ error: 'Sessie ongeldig' });
    return;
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

  let groqKey = process.env.GROQ_API_KEY || '';
  if (!groqKey) groqKey = await storedGroqKey(token, user.id);
  const openaiKey = process.env.OPENAI_API_KEY || '';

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
