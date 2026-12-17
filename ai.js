/* ============================================================
   VYNE AI — chat via je eigen serverfunctie (/api/ai)
   Meerdere gesprekken, bestanden meesturen en een zwevende widget.
   ============================================================ */

function aiEsc(s){
  return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function aiConvs(){
  let c = saved('aiChats', null);
  if(!Array.isArray(c)){
    c = [];
    const old = saved('aiChat', []);
    if(Array.isArray(old) && old.length){
      c = [{ id: 'legacy', title: (old.find(m => m.role === 'user')?.content || 'Chat').slice(0, 40), at: Date.now(), messages: old }];
      store('aiChats', c);
    }
  }
  return c.filter(x => x && x.id && Array.isArray(x.messages));
}

function aiSaveConvs(c){ store('aiChats', c); }

function aiNewConv(){
  const c = aiConvs();
  const id = 'c' + Date.now().toString(36);
  c.unshift({ id: id, title: 'Nieuw gesprek', at: Date.now(), messages: [] });
  aiSaveConvs(c);
  try{ localStorage.setItem('vyne_ai_active', id); }catch(e){}
  return id;
}

function aiActiveId(){
  const c = aiConvs();
  let id = '';
  try{ id = localStorage.getItem('vyne_ai_active') || ''; }catch(e){}
  if(!c.some(x => x.id === id)) id = c.length ? c[0].id : aiNewConv();
  return id;
}

function aiActiveConv(){
  const c = aiConvs();
  const id = aiActiveId();
  let conv = c.find(x => x.id === id);
  if(!conv){ conv = { id: id, title: 'Nieuw gesprek', at: Date.now(), messages: [] }; c.unshift(conv); aiSaveConvs(c); }
  return conv;
}

function aiUpdateConv(id, fn){
  const c = aiConvs();
  const conv = c.find(x => x.id === id);
  if(!conv) return;
  fn(conv);
  aiSaveConvs(c);
}

function aiBubble(m){
  const mine = m.role === 'user';
  return '<div style="align-self:' + (mine ? 'flex-end' : 'flex-start') + ';max-width:88%;background:' + (mine ? '#1d4a41' : '#14283b') + ';border:1px solid #294158;border-radius:12px;padding:10px 13px;white-space:pre-wrap">' + aiEsc(m.content) + '</div>';
}

function aiLogHTML(conv){
  if(!conv.messages.length) return '<div class="empty">Vraag maar iets.</div>';
  return conv.messages.map(aiBubble).join('');
}

function aiRenderLogs(){
  const conv = aiActiveConv();
  const log = document.getElementById('aiLog');
  if(log){ log.innerHTML = aiLogHTML(conv); log.scrollTop = log.scrollHeight; }
  const wlog = document.getElementById('aiWidgetLog');
  if(wlog){ wlog.innerHTML = aiLogHTML(conv); wlog.scrollTop = wlog.scrollHeight; }
}

/* ---------- pagina ---------- */

function renderAI(){
  const convs = aiConvs();
  const active = aiActiveId();
  const conv = aiActiveConv();

  shell(
    'VYNE / AI',
    'AI Chat',
    '',
    `<div class="grid">
      <div class="card span-4">
        <div class="actions" style="margin-bottom:10px">
          <button class="btn" id="aiNewConv" style="flex:1">+ Nieuw gesprek</button>
        </div>
        <div id="aiConvList">
          ${convs.length ? convs.map(c => `
            <div class="feature-row" style="cursor:pointer;padding:8px 0" data-ai-open="${aiEsc(c.id)}">
              <div style="min-width:0;flex:1">
                <strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${aiEsc(c.title || 'Chat')}</strong>
                <small>${c.messages.length} berichten</small>
              </div>
              <button class="btn ghost" style="padding:4px 8px" data-ai-del="${aiEsc(c.id)}">✕</button>
            </div>`).join('') : '<div class="empty">Nog geen gesprekken.</div>'}
        </div>
      </div>

      <div class="card span-8">
        <div id="aiLog" style="display:flex;flex-direction:column;gap:10px;min-height:260px;max-height:420px;overflow:auto;margin-bottom:12px">${aiLogHTML(conv)}</div>

        <div id="aiAttachChip" class="muted" style="display:none;font-size:12px;margin-bottom:8px"></div>

        <div class="row">
          <button class="btn secondary" id="aiAttachBtn" style="flex:0 0 auto" title="Bestand meesturen">📎</button>
          <input type="file" id="aiFile" accept=".txt,.md,.csv,.json,.log,.html,.css,.js" style="display:none">
          <input class="input" id="aiInput" placeholder="Typ je vraag...">
          <button class="btn" id="aiSend" style="flex:0 0 auto">Stuur</button>
        </div>

        <div class="actions" style="margin-top:10px">
          <button class="btn secondary" id="aiClear">Chat wissen</button>
        </div>
      </div>
    </div>`
  );
}

/* ---------- versturen ---------- */

let aiPendingFile = null;

function aiSetPending(file){
  aiPendingFile = file;
  const chip = document.getElementById('aiAttachChip');
  if(!chip) return;
  if(file){ chip.style.display = 'block'; chip.textContent = '📎 ' + file.name + ' (' + Math.ceil(file.content.length / 1000) + 'k tekens)'; }
  else { chip.style.display = 'none'; chip.textContent = ''; }
}

function aiPickFile(file){
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || '').slice(0, 3500);
    aiSetPending({ name: file.name, content: text });
  };
  reader.onerror = () => { if(typeof notify === 'function') notify('Bestand lezen mislukt'); };
  reader.readAsText(file);
}

async function aiRequest(messages){
  const session = await supabaseClient.auth.getSession();
  const token = session && session.data && session.data.session ? session.data.session.access_token : '';
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: JSON.stringify({
      messages: messages.slice(-12).map(m => ({ role: m.role, content: m.content }))
    })
  });
  if(!res.ok){
    const info = await res.json().catch(() => ({}));
    throw new Error(info.error || ('server gaf ' + res.status));
  }
  const out = await res.json();
  return out.reply || 'Geen antwoord.';
}

async function aiSendText(raw){
  let text = String(raw || '').trim();
  const file = aiPendingFile;
  if(!text && !file) return '';
  if(file){
    text = (text ? text + '\n\n' : '') + '[Bestand: ' + file.name + ']\n' + file.content;
    aiSetPending(null);
    const fileInput = document.getElementById('aiFile');
    if(fileInput) fileInput.value = '';
  }

  const conv = aiActiveConv();
  const id = conv.id;
  const firstMsg = conv.messages.length === 0;

  aiUpdateConv(id, c => { c.messages.push({ role: 'user', content: text }); c.at = Date.now(); if(firstMsg) c.title = text.replace(/\s+/g, ' ').slice(0, 40); });
  aiRenderLogs();

  const log = document.getElementById('aiLog') || document.getElementById('aiWidgetLog');
  if(log){
    const typingId = log.id === 'aiLog' ? 'aiTyping' : 'aiWidgetTyping';
    log.insertAdjacentHTML('beforeend', '<div id="' + typingId + '" class="muted">VYNE denkt...</div>');
    log.scrollTop = log.scrollHeight;
  }

  let reply;
  try{
    const history = (aiConvs().find(x => x.id === id)?.messages || []);
    reply = await aiRequest(history);
  }catch(err){
    reply = 'AI niet bereikbaar: ' + err.message;
  }

  aiUpdateConv(id, c => { c.messages.push({ role: 'assistant', content: reply }); c.at = Date.now(); });
  aiRenderLogs();
  if(typeof render === 'function' && location.hash.replace('#','') === 'ai'){
    const list = document.getElementById('aiConvList');
    if(list && document.getElementById('aiLog')){
      /* titel in de lijst bijwerken zonder de invoer te verstoren */
      const convs = aiConvs();
      list.innerHTML = convs.map(c => '<div class="feature-row" style="cursor:pointer;padding:8px 0" data-ai-open="' + aiEsc(c.id) + '"><div style="min-width:0;flex:1"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + aiEsc(c.title || 'Chat') + '</strong><small>' + c.messages.length + ' berichten</small></div><button class="btn ghost" style="padding:4px 8px" data-ai-del="' + aiEsc(c.id) + '">✕</button></div>').join('');
    }
  }
  return reply;
}

/* voice gebruikt deze */
async function askAI(text){
  return aiSendText(text);
}

function aiSendFrom(inputId){
  const input = document.getElementById(inputId);
  const text = input ? input.value.trim() : '';
  if(!text) return;
  input.value = '';
  aiSendText(text);
}

/* ---------- zwevende widget op elke pagina ---------- */

function aiBuildWidget(){
  if(document.getElementById('aiFab')) return;
  const style = document.createElement('style');
  style.textContent = '#aiFab{position:fixed;right:18px;bottom:78px;width:52px;height:52px;border-radius:50%;background:#76e3c0;color:#08111f;font-weight:800;font-size:22px;display:none;align-items:center;justify-content:center;cursor:pointer;z-index:60;box-shadow:0 8px 24px rgba(0,0,0,.45);border:none}#aiFab:hover{transform:scale(1.05)}#aiPanel{position:fixed;right:18px;bottom:140px;width:min(360px,calc(100vw - 24px));height:min(460px,70vh);background:#0d1929;border:1px solid #1d3046;border-radius:16px;display:none;flex-direction:column;z-index:61;box-shadow:0 18px 50px rgba(0,0,0,.55);overflow:hidden}#aiPanel.open{display:flex}#aiPanelHead{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #1d3046;font-weight:700}#aiWidgetLog{flex:1;display:flex;flex-direction:column;gap:8px;padding:12px;overflow:auto}#aiPanelFoot{padding:10px;border-top:1px solid #1d3046}@media(max-width:620px){#aiFab{bottom:144px}}';
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.innerHTML = '<button id="aiFab" title="VYNE AI">✳</button>' +
    '<div id="aiPanel">' +
      '<div id="aiPanelHead"><span>VYNE AI</span><button class="btn ghost" id="aiPanelClose" style="padding:4px 10px">✕</button></div>' +
      '<div id="aiWidgetLog"></div>' +
      '<div id="aiPanelFoot"><div class="row"><input class="input" id="aiWidgetInput" placeholder="Vraag iets..."><button class="btn" id="aiWidgetSend" style="flex:0 0 auto">Stuur</button></div></div>' +
    '</div>';
  document.body.appendChild(wrap);
}

function aiAfterRender(){
  if(typeof currentUser === 'undefined' || !currentUser){ return; }
  const fab = document.getElementById('aiFab');
  if(fab) fab.style.display = 'flex';
  if(document.getElementById('aiLog')) aiRenderLogs();
  const conv = aiActiveConv();
  const wlog = document.getElementById('aiWidgetLog');
  if(wlog && !document.getElementById('aiPanel').classList.contains('open')) wlog.innerHTML = aiLogHTML(conv);
}

setInterval(aiAfterRender, 1200);

/* ---------- events ---------- */

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if(!t) return;

  if(t.closest('#aiSend')) aiSendFrom('aiInput');
  if(t.closest('#aiWidgetSend')) aiSendFrom('aiWidgetInput');

  if(t.closest('#aiNewConv')){
    aiNewConv();
    aiRenderLogs();
    if(typeof render === 'function') render('ai');
  }

  const open = t.closest('[data-ai-open]');
  if(open){
    try{ localStorage.setItem('vyne_ai_active', open.getAttribute('data-ai-open')); }catch(err){}
    if(typeof render === 'function' && location.hash.replace('#','') === 'ai') render('ai');
    else aiRenderLogs();
  }

  const del = t.closest('[data-ai-del]');
  if(del){
    e.stopPropagation();
    const id = del.getAttribute('data-ai-del');
    const c = aiConvs().filter(x => x.id !== id);
    aiSaveConvs(c);
    if(aiActiveId() === id){ try{ localStorage.removeItem('vyne_ai_active'); }catch(err){} }
    if(typeof render === 'function' && location.hash.replace('#','') === 'ai') render('ai');
    else aiRenderLogs();
  }

  if(t.closest('#aiClear')){
    const conv = aiActiveConv();
    aiUpdateConv(conv.id, c => { c.messages = []; });
    aiRenderLogs();
  }

  if(t.closest('#aiAttachBtn')){
    const f = document.getElementById('aiFile');
    if(f) f.click();
  }

  if(t.closest('#aiFab')){
    const p = document.getElementById('aiPanel');
    if(p){ p.classList.toggle('open'); if(p.classList.contains('open')) aiRenderLogs(); }
  }

  if(t.closest('#aiPanelClose')){
    const p = document.getElementById('aiPanel');
    if(p) p.classList.remove('open');
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if(t && t.id === 'aiFile' && t.files && t.files[0]) aiPickFile(t.files[0]);
});

document.addEventListener('keydown', e => {
  if(e.key !== 'Enter') return;
  if(e.target && e.target.id === 'aiInput'){ e.preventDefault(); aiSendFrom('aiInput'); }
  if(e.target && e.target.id === 'aiWidgetInput'){ e.preventDefault(); aiSendFrom('aiWidgetInput'); }
});

/* ---------- voice ---------- */

function renderVoice(){
  const supported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;

  shell(
    'VYNE / AI',
    'AI Voice',
    '',
    `<div class="card span-12" style="text-align:center">
      <div class="stat" id="voiceState">Klaar</div>
      <p class="muted">${supported ? 'Tik op start en praat.' : 'Spraak invoeren werkt niet in deze browser. Gebruik Chrome.'}</p>
      <div class="actions" style="justify-content:center">
        <button class="btn" id="voiceStart">Start</button>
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
    if(state) state.textContent = 'Luistert...';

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

    rec.onerror = () => { if(state) state.textContent = 'Fout'; };
    rec.onend = () => { if(state) state.textContent = 'Klaar'; };

    rec.start();
  };

  document.getElementById('voiceStop').onclick = () => { if(rec) rec.stop(); };
}

aiBuildWidget();
