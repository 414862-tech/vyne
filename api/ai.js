// VYNE AI endpoint (Vercel serverless)
// Vercel > Settings > Environment Variables:
//   OPENAI_API_KEY    = je OpenAI key
//   SUPABASE_URL      = https://jouwproject.supabase.co
//   SUPABASE_ANON_KEY = je publishable key
//   AI_MODEL          = optioneel (standaard gpt-4o-mini)

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST' });
    return;
  }

  const key = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;

  if (!key) {
    res.status(500).json({ error: 'OPENAI_API_KEY ontbreekt in Vercel' });
    return;
  }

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
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'Je bent VYNE, de assistent van deze gebruiker. Antwoord kort, direct en in het Nederlands, tenzij de gebruiker een andere taal gebruikt.'
          },
          ...clean
        ],
        max_tokens: 600
      })
    });

    if (!r.ok) {
      const info = await r.json().catch(() => ({}));
      const msg = info && info.error && info.error.message ? info.error.message : 'AI provider fout';
      res.status(r.status).json({ error: msg });
      return;
    }

    const data = await r.json();
    const reply = data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '').trim()
      : '';

    res.status(200).json({ reply });
  } catch (e) {
    res.status(500).json({ error: 'AI niet bereikbaar' });
  }
};
