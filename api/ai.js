// VYNE AI endpoint (Vercel serverless)
// Key: GROQ_API_KEY (env) of de key uit tabel ai_keys van de ingelogde gebruiker.
// Modellen: openai/gpt-oss-120b -> openai/gpt-oss-20b -> qwen/qwen3.8-27b -> gratis provider.

const SUPA_URL = process.env.SUPABASE_URL || 'https://rfegnmyjbpptpxpevpie.supabase.co';
const SUPA_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_3oLNhN5CDn7hZ_6Tww3p6A_HkiJsRue';

const SYSTEM = 'Je bent VYNE, de assistent van deze gebruiker. Antwoord kort, direct en in het Nederlands, tenzij de gebruiker een andere taal gebruikt.';

async function chatCompletion(url, key, model, clean, extra) {
  const body = Object.assign({
    model: model,
    messages: [{ role: 'system', content: SYSTEM }, ...clean],
    max_tokens: 1024,
    temperature: 0.6
  }, extra || {});

  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify(body)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (data && data.error && data.error.message) || (data && data.error) || 'AI provider fout';
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return String((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '').trim();
}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];

async function askGroq(key, clean) {
  const models = process.env.GROQ_MODEL ? [process.env.GROQ_MODEL] : GROQ_MODELS;
  let lastErr = null;
  for (const model of models) {
    try {
      const out = await chatCompletion(GROQ_URL, key, model, clean, { reasoning_effort: 'low', max_tokens: 1024 });
      if (out) return out;
      lastErr = new Error('leeg antwoord van ' + model);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Geen Groq-model beschikbaar');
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
      max_tokens: 800,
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
  try {
    const r = await fetch(SUPA_URL.replace(/\/$/, '') + '/auth/v1/user', {
      headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + token }
    });
    if (!r.ok) return null;
    return await r.json().catch(() => null);
  } catch (e) {
    return null;
  }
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

async function sharedGroqKey(token) {
  try {
    const r = await fetch(SUPA_URL.replace(/\/$/, '') + '/rest/v1/rpc/ai_shared_key', {
      method: 'POST',
      headers: { apikey: SUPA_ANON, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: '{}'
    });
    if (!r.ok) return '';
    const value = await r.json().catch(() => null);
    return typeof value === 'string' ? value : '';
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
    res.status(401).json({ error: 'Sessie ongeldig, log opnieuw in' });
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
  if (!groqKey) groqKey = await sharedGroqKey(token);
  const openaiKey = process.env.OPENAI_API_KEY || '';

  const chain = [];
  if (groqKey) chain.push(['groq', () => askGroq(groqKey, clean)]);
  if (openaiKey) chain.push(['openai', () => askOpenAI(openaiKey, clean)]);
  chain.push(['free', () => askFree(clean)]);

  const errors = [];
  for (const item of chain) {
    try {
      const reply = await item[1]();
      if (reply) {
        res.status(200).json({ reply: reply, provider: item[0] });
        return;
      }
      errors.push(item[0] + ': leeg antwoord');
    } catch (e) {
      errors.push(item[0] + ': ' + (e.message || 'fout'));
    }
  }

  res.status(502).json({ error: 'AI niet bereikbaar', detail: errors.join(' | ') });
};
