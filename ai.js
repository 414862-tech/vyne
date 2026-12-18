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

function aiValidDate(s){
  s = String(s || '').trim().slice(0, 10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d = new Date(s + 'T12:00:00');
  if(isNaN(d.getTime())) return '';
  return s;
}
function aiIsoOf(dt){
  const p = n => String(n).padStart(2, '0');
  return dt.getFullYear() + '-' + p(dt.getMonth()+1) + '-' + p(dt.getDate());
}
function aiDueLabel(s){
  try{
    if(!s) return '';
    const d = new Date(s + 'T12:00:00');
    const now = new Date();
    const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((a - b) / 86400000);
    if(diff === 0) return 'vandaag';
    if(diff === 1) return 'morgen';
    if(diff === 2) return 'overmorgen';
    if(diff === -1) return 'gisteren';
    return d.toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
  }catch(e){ return String(s); }
}
function aiActTitle(a){
  if(a.type === 'task') return 'Taak: ' + String(a.text || '').slice(0, 70) + (a.due ? ' · ' + aiDueLabel(a.due) : '');
  if(a.type === 'note') return 'Notitie: ' + String(a.title || 'Notitie').slice(0, 60);
  if(a.type === 'flashcards') return 'Flashcards: ' + String(a.title || 'Lijst').slice(0, 50) + ' (' + ((a.cards || []).length) + ' kaarten)';
  return 'Actie';
}

function aiActHint(a){
  if(a.type === 'task') return a.due ? 'In je takenlijst met datum ' + aiDueLabel(a.due) : 'Komt in je takenlijst';
  if(a.type === 'note') return String(a.body || '').replace(/\s+/g, ' ').slice(0, 80);
  if(a.type === 'flashcards') return (a.cards || []).slice(0, 3).map(c => c.q).join(' · ').slice(0, 80);
  return '';
}

function aiActsHTML(actions, mi){
  if(!Array.isArray(actions) || !actions.length) return '';
  return '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">' +
    '<div style="font-size:10px;letter-spacing:1px;color:#76e3c0;font-weight:700">VOORSTEL VAN VYNE</div>' +
    actions.map((a, j) => {
      const done = a.done === true;
      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#0d1e2e;border:1px solid #22394f;border-radius:10px;padding:8px 10px">' +
        '<div style="min-width:0"><strong style="display:block;font-size:13px">' + aiEsc(aiActTitle(a)) + '</strong><small class="muted" style="font-size:11px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + aiEsc(aiActHint(a)) + '</small></div>' +
        (done ? '<span class="pill" style="font-size:11px;white-space:nowrap">Toegevoegd</span>'
              : '<button class="btn" style="padding:6px 10px;font-size:12px;white-space:nowrap;flex:0 0 auto" data-ai-act="' + j + '" data-ai-mi="' + mi + '">Voeg toe</button>') +
      '</div>';
    }).join('') + '</div>';
}

function aiBubble(m, mi){
  const mine = m.role === 'user';
  const bubble = '<div class="ai-bubble ' + (mine ? 'mine' : 'theirs') + '">' + aiEsc(m.content) + '</div>';
  if(mine) return '<div style="align-self:flex-end;max-width:88%">' + bubble + '</div>';
  return '<div style="align-self:flex-start;max-width:88%">' + bubble + aiActsHTML(m.actions, mi) + '</div>';
}

function aiLogHTML(conv){
  if(!conv.messages.length) return '<div class="empty">Vraag maar iets.</div>';
  return conv.messages.map((m, i) => aiBubble(m, i)).join('');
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
  aiMountSuggestions();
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
      messages: messages.slice(-12).map(m => ({ role: m.role, content: m.content })),
      context: aiVyneContext(),
      actions: true
    })
  });
  if(!res.ok){
    const info = await res.json().catch(() => ({}));
    throw new Error(info.error || ('server gaf ' + res.status));
  }
  const out = await res.json();
  return { reply: out.reply || 'Geen antwoord.', actions: Array.isArray(out.actions) ? out.actions : [] };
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

  let reply, acts = [];
  try{
    const history = (aiConvs().find(x => x.id === id)?.messages || []);
    const out = await aiRequest(history);
    reply = out.reply;
    acts = out.actions;
  }catch(err){
    reply = 'AI niet bereikbaar: ' + err.message;
  }

  aiUpdateConv(id, c => { c.messages.push({ role: 'assistant', content: reply, actions: acts }); c.at = Date.now(); });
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
  style.textContent = "#aiFab{position:fixed;right:18px;bottom:82px;width:56px;height:56px;border-radius:50%;border:1px solid rgba(255,255,255,.5);background:linear-gradient(160deg,rgba(255,255,255,.55),rgba(255,255,255,.05) 40%,rgba(0,0,0,.12)),linear-gradient(160deg,#8ff2d4,#3fbf9d);color:#042018;font-weight:800;font-size:24px;line-height:1;display:none;align-items:center;justify-content:center;cursor:pointer;z-index:70;box-shadow:0 14px 34px rgba(60,200,170,.35),0 4px 12px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.75),inset 0 -2px 6px rgba(0,0,0,.2);transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .2s ease}\n#aiFab:hover{transform:translateY(-3px) scale(1.05);box-shadow:0 20px 42px rgba(60,200,170,.45),inset 0 1px 0 rgba(255,255,255,.8)}\n#aiFab:active{transform:translateY(1px) scale(.96)}\n#aiPanel{position:fixed;right:18px;bottom:150px;width:min(380px,calc(100vw - 24px));height:min(520px,68vh);background-color:rgba(9,22,38,.60);background-image:linear-gradient(145deg,rgba(255,255,255,.10),rgba(255,255,255,.02) 45%,rgba(255,255,255,.05));-webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);border:1px solid rgba(255,255,255,.15);border-radius:24px;display:none;flex-direction:column;z-index:71;box-shadow:0 34px 90px rgba(0,0,0,.60),0 0 0 1px rgba(118,227,192,.06),inset 0 1px 0 rgba(255,255,255,.26),inset 0 -1px 0 rgba(255,255,255,.05);overflow:hidden;transform-origin:bottom right}\n#aiPanel.open{display:flex;animation:aiPanelIn .24s cubic-bezier(.2,.8,.2,1)}\n@keyframes aiPanelIn{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}\n#aiPanelHead{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.09);font-weight:700;font-family:'Space Grotesk','DM Sans',sans-serif;letter-spacing:.6px;background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.01));text-shadow:0 0 18px rgba(118,227,192,.3)}\n#aiPanelHead span:before{content:\"\";display:inline-block;width:8px;height:8px;border-radius:50%;background:#76e3c0;box-shadow:0 0 12px #76e3c0;margin-right:9px}\n#aiPanelClose{padding:4px 10px!important;border-radius:10px!important}\n#aiWidgetLog{flex:1;display:flex;flex-direction:column;gap:10px;padding:14px;overflow:auto}\n#aiWidgetLog .empty{border-radius:14px!important;padding:18px!important}\n#aiPanelFoot{padding:12px;border-top:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.03)}\n#aiPanelFoot .row{gap:8px}\n#aiPanelFoot .input{padding:11px 13px!important;border-radius:13px!important}\n#aiPanelFoot .btn{padding:11px 16px!important;border-radius:13px!important}\n.ai-bubble{padding:11px 14px;border-radius:16px;white-space:pre-wrap;line-height:1.5;font-size:13.5px;box-shadow:0 8px 22px rgba(0,0,0,.25),inset 0 1px 0 rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.11)}\n.ai-bubble.mine{background:linear-gradient(150deg,rgba(118,227,192,.26),rgba(118,227,192,.08));border-color:rgba(118,227,192,.32);color:#f2fffb}\n.ai-bubble.theirs{background:linear-gradient(150deg,rgba(255,255,255,.10),rgba(255,255,255,.03));color:#e8f4fb}\n@media(max-width:620px){#aiFab{bottom:146px;right:16px}#aiPanel{right:12px;bottom:212px;height:min(480px,60vh);width:calc(100vw - 24px)}}";
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.innerHTML = '<button id="aiFab" title="VYNE AI">✦</button>' +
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

/* ---------- slimme acties: context, voorstellen en toepassen ---------- */

function aiVyneContext(){
  const out = [];
  try{
    const d = new Date();
    const pad2 = n => String(n).padStart(2, '0');
    const isoOf = dt => dt.getFullYear() + '-' + pad2(dt.getMonth()+1) + '-' + pad2(dt.getDate());
    const tm = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    out.push('Vandaag is ' + d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' (' + isoOf(d) + '). Morgen is ' + tm.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }) + ' (' + isoOf(tm) + ').');
    if(typeof agendaToday === 'function' && typeof agendaGet === 'function'){
      const day = agendaToday();
      const lessons = (agendaGet() || {})[day] || [];
      const lbl = (typeof AGENDA_LABEL !== 'undefined' && AGENDA_LABEL[day]) || day;
      out.push('Rooster ' + lbl + ': ' + (lessons.length ? lessons.map(l => (l.start || '') + (l.end ? '-' + l.end : '') + ' ' + l.subject + (l.room ? ' (' + l.room + ')' : '')).join('; ') : 'geen lessen'));
    }
  }catch(e){}
  try{
    const all = saved('tasks', []) || [];
    const open = all.filter(t => !t.done);
    out.push('Open taken (' + open.length + '): ' + (open.length ? open.slice(0, 10).map(t => '- ' + String(t.text).slice(0, 80) + (t.due ? ' [datum ' + t.due + ']' : '')).join(' ') : 'geen'));
  }catch(e){}
  try{
    const all = saved('notes', []) || [];
    const notes = all.slice(0, 6);
    out.push('Notities (' + all.length + ', nieuwste eerst): ' + (notes.length ? notes.map((n, i) => '[' + i + '] ' + String(n.title || 'Geen titel').slice(0, 60) + ': ' + String(n.body || '').replace(/\s+/g, ' ').slice(0, i === 0 ? 700 : 110)).join(' | ') : 'geen'));
  }catch(e){}
  try{
    const decks = (saved('study_decks', []) || []).slice(0, 8);
    out.push('Studielijsten: ' + (decks.length ? decks.map(d => String(d.name || 'Lijst') + ' (' + ((d.cards || []).length) + ' kaarten)').join(', ') : 'geen'));
  }catch(e){}
  try{
    const spaces = (saved('spaces', []) || []).slice(0, 8);
    out.push('Spaces: ' + (spaces.length ? spaces.map(s => String(s.name || 'Space') + (s.desc ? ' (' + String(s.desc).slice(0, 40) + ')' : '')).join(', ') : 'geen'));
  }catch(e){}
  try{
    const files = (saved('files', []) || []).slice(0, 12);
    out.push('Bestanden: ' + (files.length ? files.map(f => String(f.name || '').slice(0, 50)).join(', ') : 'geen'));
  }catch(e){}
  return out.join('\n').slice(0, 3500);
}

function aiRunAction(a){
  try{
    if(a.type === 'task'){
      const list = saved('tasks', []) || [];
      let due = aiValidDate(a.due);
      if(!due){
        const low = String(a.text || '').toLowerCase();
        const now = new Date();
        if(/\bovermorgen\b/.test(low)) due = aiIsoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2));
        else if(/\bmorgen\b/.test(low)) due = aiIsoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
        else if(/\bvandaag\b/.test(low)) due = aiIsoOf(now);
      }
      const item = { text: String(a.text || '').slice(0, 160), done: false };
      if(due) item.due = due;
      list.push(item);
      store('tasks', list);
      notify(due ? 'Taak toegevoegd voor ' + aiDueLabel(due) : 'Taak toegevoegd');
      return true;
    }
    if(a.type === 'note'){
      const list = saved('notes', []) || [];
      list.unshift({ title: String(a.title || 'AI-notitie').slice(0, 80), body: String(a.body || '').slice(0, 4000) });
      store('notes', list);
      notify('Notitie toegevoegd');
      return true;
    }
    if(a.type === 'flashcards'){
      const cards = (a.cards || []).filter(c => c && c.q && c.a).slice(0, 15).map(c => ({ id: Math.random().toString(36).slice(2, 9), q: String(c.q), a: String(c.a), ease: 2.5, ivl: 0, reps: 0, lapses: 0, due: Date.now() }));
      if(!cards.length) return false;
      const decks = saved('study_decks', []) || [];
      decks.unshift({ id: Math.random().toString(36).slice(2, 9), name: String(a.title || 'AI-lijst').slice(0, 60), cards: cards, created: Date.now() });
      store('study_decks', decks);
      notify('Lijst met ' + cards.length + ' kaarten toegevoegd');
      return true;
    }
  }catch(e){ notify('Toevoegen mislukt'); }
  return false;
}

function aiApplyAction(mi, aj){
  const conv = aiActiveConv();
  const m = conv.messages[mi];
  if(!m || !Array.isArray(m.actions) || !m.actions[aj]) return;
  const a = m.actions[aj];
  if(a.done) return;
  if(!aiRunAction(a)) return;
  aiUpdateConv(conv.id, c => {
    if(c.messages[mi] && c.messages[mi].actions && c.messages[mi].actions[aj]) c.messages[mi].actions[aj].done = true;
    c.at = Date.now();
  });
  aiRenderLogs();
}

const AI_CHIPS = [
  'Wat heb ik vandaag?',
  'Wat staat er op mijn takenlijst?',
  'Maak taken van mijn open punten',
  'Zet morgen een taak: toets Frans',
  'Vat mijn notities samen',
  'Maak flashcards van mijn laatste notitie'
];

function aiMountSuggestions(){
  try{
    const inp = document.getElementById('aiInput');
    if(inp && inp.parentElement && !document.getElementById('aiChips')){
      inp.parentElement.insertAdjacentHTML('beforebegin', '<div id="aiChips" class="actions" style="flex-wrap:wrap;gap:6px;margin-bottom:10px">' +
        AI_CHIPS.map(c => '<button class="btn secondary" style="padding:6px 10px;font-size:12px" data-ai-chip="' + aiEsc(c) + '">' + aiEsc(c) + '</button>').join('') + '</div>');
    }
    const pre = localStorage.getItem('vyne_ai_prefill');
    if(pre && inp){
      localStorage.removeItem('vyne_ai_prefill');
      inp.value = pre;
      inp.focus();
    }
  }catch(e){}
}

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if(!t) return;
  const act = t.closest('[data-ai-act]');
  if(act){
    aiApplyAction(Number(act.getAttribute('data-ai-mi')), Number(act.getAttribute('data-ai-act')));
    return;
  }
  const chip = t.closest('[data-ai-chip]');
  if(chip){
    const q = chip.getAttribute('data-ai-chip');
    if(q) aiSendText(q);
  }
});
