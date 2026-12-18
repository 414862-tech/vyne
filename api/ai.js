// VYNE AI endpoint (Vercel serverless)
// Key: GROQ_API_KEY (env) of de key uit tabel ai_keys van de ingelogde gebruiker.
// Modellen: openai/gpt-oss-120b -> openai/gpt-oss-20b -> qwen/qwen3.8-27b -> gratis provider.
// Body: { messages, context?, actions? }
//   context: korte samenvatting van de VYNE-workspace van de gebruiker (rooster, taken, notities, lijsten, spaces, bestanden)
//   actions: true laat VYNE ook voorstellen doen (taak, notitie, flashcards)

const SUPA_URL = process.env.SUPABASE_URL || 'https://rfegnmyjbpptpxpevpie.supabase.co';
const SUPA_ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_3oLNhN5CDn7hZ_6Tww3p6A_HkiJsRue';

const BASE_SYSTEM = 'Je bent VYNE, de assistent van deze gebruiker. Antwoord kort, direct en in het Nederlands, tenzij de gebruiker een andere taal gebruikt.';

const ACTION_RULES = [
  'Je mag ook acties voorstellen die VYNE daarna voor de gebruiker kan uitvoeren.',
  'Antwoord dan ALTIJD met geldige JSON en verder niets, in precies deze vorm:',
  '{"reply":"je antwoord aan de gebruiker","actions":[]}',
  'Toegestane acties (alleen deze drie types):',
  '- {"type":"task","text":"korte taaktekst","due":"YYYY-MM-DD of null"}',
  '- {"type":"note","title":"titel","body":"volledige inhoud van de notitie"}',
  '- {"type":"flashcards","title":"naam van de lijst","cards":[{"q":"vraag","a":"kort antwoord"}]}',
  'Regels: maximaal 6 acties per antwoord, flashcards maximaal 15 kaarten, korte antwoorden op de kaarten.',
  'Bij taken: due is optioneel. Zet er een datum bij als de gebruiker een dag noemt of duidelijk bedoelt (bijv. "morgen toets Frans" -> due is de datum van morgen). Reken vanaf de datum van vandaag in de context hierboven en gebruik altijd YYYY-MM-DD. Geen dag genoemd? Laat due dan weg. Zet de datum niet ook in text.',
  'Voorbeeld: "morgen toets Frans" -> {"type":"task","text":"Toets Frans","due":"<datum van morgen>"} met een korte reply.',
  'Doe alleen een voorstel als de gebruiker iets wil toevoegen, plannen of maken, of als het duidelijk nuttig is. Anders is actions een lege array.',
  'Zet in reply gewoon je tekst. Zet nooit JSON of actienamen in reply. Gebruik de context hierboven als bron en verzin niets bij.'
].join('\n');

function buildSystem(context, withActions) {
  let s = BASE_SYSTEM;
  const ctx = typeof context === 'string' ? context.trim() : '';
  if (ctx) s += '\n\nContext uit de VYNE-workspace van deze gebruiker. Gebruik dit als het relevant is:\n' + ctx.slice(0, 4000);
  if (withActions) s += '\n\n' + ACTION_RULES;
  return s;
}

async function chatCompletion(url, key, model, clean, extra, sys) {
  const body = Object.assign({
    model: model,
    messages: [{ role: 'system', content: sys || BASE_SYSTEM }, ...clean],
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

async function askGroq(key, clean, maxTokens, sys) {
  const models = process.env.GROQ_MODEL ? [process.env.GROQ_MODEL] : GROQ_MODELS;
  let lastErr = null;
  for (const model of models) {
    try {
      const out = await chatCompletion(GROQ_URL, key, model, clean, { reasoning_effort: 'low', max_tokens: maxTokens || 1024 }, sys);
      if (out) return out;
      lastErr = new Error('leeg antwoord van ' + model);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Geen Groq-model beschikbaar');
}

function askOpenAI(key, clean, maxTokens, sys) {
  return chatCompletion(
    'https://api.openai.com/v1/chat/completions',
    key,
    process.env.AI_MODEL || 'gpt-4o-mini',
    clean,
    { max_tokens: maxTokens || 1024 },
    sys
  );
}

async function askFree(clean, sys, maxTokens) {
  const r = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai',
      messages: [{ role: 'system', content: sys || BASE_SYSTEM }, ...clean],
      max_tokens: maxTokens || 800,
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

function parseJSONReply(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try {
    const o = JSON.parse(s.slice(a, b + 1));
    return o && typeof o === 'object' ? o : null;
  } catch (e) {
    return null;
  }
}

function normalizeActions(parsed) {
  const out = [];
  const list = parsed && Array.isArray(parsed.actions) ? parsed.actions : [];
  for (const a of list) {
    if (!a || typeof a !== 'object') continue;
    if (a.type === 'task' && a.text) {
      const item = { type: 'task', text: String(a.text).trim().slice(0, 160) };
      const due = String(a.due || '').trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(due) && !isNaN(new Date(due + 'T12:00:00').getTime())) item.due = due;
      out.push(item);
    } else if (a.type === 'note' && (a.title || a.body)) {
      out.push({ type: 'note', title: String(a.title || 'Notitie').trim().slice(0, 80), body: String(a.body || '').slice(0, 4000) });
    } else if (a.type === 'flashcards' && Array.isArray(a.cards)) {
      const cards = a.cards
        .filter(c => c && c.q && c.a)
        .slice(0, 15)
        .map(c => ({ q: String(c.q).trim().slice(0, 300), a: String(c.a).trim().slice(0, 300) }));
      if (cards.length) out.push({ type: 'flashcards', title: String(a.title || 'AI-lijst').trim().slice(0, 60), cards });
    }
    if (out.length >= 6) break;
  }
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

  const withActions = !!(req.body && req.body.actions);
  const context = req.body && typeof req.body.context === 'string' ? req.body.context : '';
  const sys = buildSystem(context, withActions);
  const maxTokens = withActions ? 1800 : 1024;

  const clean = messages.slice(-12).map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: String(m.content || '').slice(0, 4000)
  }));

  let groqKey = process.env.GROQ_API_KEY || '';
  if (!groqKey) groqKey = await storedGroqKey(token, user.id);
  if (!groqKey) groqKey = await sharedGroqKey(token);
  const openaiKey = process.env.OPENAI_API_KEY || '';

  const chain = [];
  if (groqKey) chain.push(['groq', () => askGroq(groqKey, clean, maxTokens, sys)]);
  if (openaiKey) chain.push(['openai', () => askOpenAI(openaiKey, clean, maxTokens, sys)]);
  chain.push(['free', () => askFree(clean, sys, maxTokens)]);

  const errors = [];
  for (const item of chain) {
    try {
      const reply = await item[1]();
      if (reply) {
        const out = { reply: reply, provider: item[0] };
        if (withActions) {
          const parsed = parseJSONReply(reply);
          if (parsed) {
            out.actions = normalizeActions(parsed);
            const text = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
            out.reply = text || (out.actions.length ? 'Ik heb een voorstel voor je klaargezet.' : reply);
          } else {
            out.actions = [];
          }
        }
        res.status(200).json(out);
        return;
      }
      errors.push(item[0] + ': leeg antwoord');
    } catch (e) {
      errors.push(item[0] + ': ' + (e.message || 'fout'));
    }
  }

  res.status(502).json({ error: 'AI niet bereikbaar', detail: errors.join(' | ') });
};
