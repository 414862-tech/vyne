/* ============================================================
   VYNE AI — chat via je eigen serverfunctie (/api/ai)
   De API key staat alleen op de server, nooit in deze code.
   ============================================================ */

function aiHistory(){ return saved('aiChat', []); }
function saveAiHistory(list){ store('aiChat', list.slice(-40)); }

function renderAI(){
  const history = aiHistory();

  shell(
    'VYNE / AI',
    'AI Chat',
    'Je eigen assistent, met je geschiedenis per account.',
    `<div class="card span-12">
      <div id="aiLog" style="display:flex;flex-direction:column;gap:10px;max-height:420px;overflow:auto;margin-bottom:14px">
        ${history.length ? history.map(m => `
          <div style="align-self:${m.role === 'user' ? 'flex-end' : 'flex-start'};max-width:85%;
            background:${m.role === 'user' ? '#1d4a41' : '#14283b'};
            border:1px solid #294158;border-radius:12px;padding:10px 13px;white-space:pre-wrap">${esc(m.content)}</div>`).join('')
          : '<div class="empty">Vraag maar iets. Alles wat je typt blijft in jouw account.</div>'}
      </div>

      <div class="row">
        <input class="input" id="aiInput" placeholder="Typ je vraag...">
        <button class="btn" id="aiSend" style="flex:0 0 auto">Send</button>
      </div>

      <div class="actions" style="margin-top:10px">
        <button class="btn secondary" id="aiClear">Clear chat</button>
      </div>

      <p class="muted" style="margin-top:10px">
        Gaat via je eigen serverfunctie. Werkt zodra de AI key in Vercel staat.
      </p>
    </div>`
  );
}

function renderVoice(){
  const supported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;

  shell(
    'VYNE / AI',
    'AI Voice',
    'Praat tegen VYNE en laat het antwoord voorlezen.',
    `<div class="card span-12" style="text-align:center">
      <div class="stat" id="voiceState">Ready</div>
      <p class="muted">${supported ? 'Tik op start en praat.' : 'Spraak invoeren werkt niet in deze browser. Gebruik Chrome.'}</p>
      <div class="actions" style="justify-content:center">
        <button class="btn" id="voiceStart">Start listening</button>
        <button class="btn secondary" id="voiceStop">Stop</button>
      </div>
      <div id="voiceLog" class="muted" style="margin-top:16px;white-space:pre-wrap"></div>
    </div>`
  );

  if(!supported) return;

  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;

  document.getElementById('voiceStart').onclick = () => {
    rec = new Rec();
    rec.lang = 'nl-NL';
    rec.interimResults = false;

    const state = document.getElementById('voiceState');
    if(state) state.textContent = 'Listening...';

    rec.onresult = async ev => {
      const text = ev.results[0][0].transcript;
      const log = document.getElementById('voiceLog');
      if(log) log.textContent = 'Jij: ' + text;

      const reply = await askAI(text);
      if(log) log.textContent += '\nVYNE: ' + reply;

      if('speechSynthesis' in window){
        const u = new SpeechSynthesisUtterance(reply);
        u.lang = 'nl-NL';
        speechSynthesis.speak(u);
      }
    };

    rec.onerror = () => { if(state) state.textContent = 'Error'; };
    rec.onend = () => { if(state) state.textContent = 'Ready'; };

    rec.start();
  };

  document.getElementById('voiceStop').onclick = () => { if(rec) rec.stop(); };
}

async function askAI(text){
  const history = aiHistory();
  history.push({ role: 'user', content: text });
  saveAiHistory(history);

  const { data } = await supabaseClient.auth.getSession();
  const token = data && data.session ? data.session.access_token : '';

  try{
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      },
      body: JSON.stringify({
        messages: history.slice(-12).map(m => ({ role: m.role, content: m.content }))
      })
    });

    if(!res.ok){
      const info = await res.json().catch(() => ({}));
      throw new Error(info.error || ('server gaf ' + res.status));
    }

    const out = await res.json();
    const reply = out.reply || 'Geen antwoord.';

    const all = aiHistory();
    all.push({ role: 'assistant', content: reply });
    saveAiHistory(all);

    return reply;
  }catch(err){
    return 'AI is nog niet gekoppeld: ' + err.message;
  }
}

async function sendAiMessage(){
  const input = document.getElementById('aiInput');
  const text = input && input.value.trim();
  if(!text) return;

  input.value = '';

  const log = document.getElementById('aiLog');
  if(log){
    log.insertAdjacentHTML('beforeend',
      '<div style="align-self:flex-end;max-width:85%;background:#1d4a41;border:1px solid #294158;border-radius:12px;padding:10px 13px">' + esc(text) + '</div>' +
      '<div id="aiTyping" class="muted">VYNE denkt...</div>');
    log.scrollTop = log.scrollHeight;
  }

  const reply = await askAI(text);

  const typing = document.getElementById('aiTyping');
  if(typing) typing.remove();

  if(log){
    log.insertAdjacentHTML('beforeend',
      '<div style="align-self:flex-start;max-width:85%;background:#14283b;border:1px solid #294158;border-radius:12px;padding:10px 13px;white-space:pre-wrap">' + esc(reply) + '</div>');
    log.scrollTop = log.scrollHeight;
  }
}

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if(!t) return;

  if(t.closest('#aiSend')) sendAiMessage();

  if(t.closest('#aiClear')){
    saveAiHistory([]);
    render('ai');
  }
});

document.addEventListener('keydown', e => {
  if(e.key === 'Enter' && e.target && e.target.id === 'aiInput') sendAiMessage();
});
