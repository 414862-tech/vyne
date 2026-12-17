/* ============================================================
   VYNE CREW - alleen founder en cofounders
   Ranglijst + de bestaande groepschat erin
   ============================================================ */

let crewPoll = null;
let crewConv = null;

const CREW_GROUP = 'da boys';

function crewRole(){
  const p = (typeof currentProfile !== 'undefined') ? currentProfile : null;
  return (p && p.role) ? p.role : 'member';
}

function crewMine(){
  const r = crewRole();
  return r === 'founder' || r === 'cofounder';
}

function crewNav(){
  const btn = document.getElementById('navCrew');
  if(btn) btn.style.display = crewMine() ? '' : 'none';
}

function stopCrewPoll(){
  if(crewPoll){ clearInterval(crewPoll); crewPoll = null; }
}

async function crewFindGroup(){
  const { data: mine } = await supabaseClient
    .from('conversation_members')
    .select('conversation_id')
    .eq('user_id', currentUser.id);

  const ids = Array.from(new Set((mine || []).map(r => r.conversation_id)));
  if(!ids.length) return null;

  const { data: convs } = await supabaseClient
    .from('conversations')
    .select('id,kind,name,created_at')
    .in('id', ids);

  const groups = (convs || []).filter(c => c.kind === 'group');
  return groups.find(c => String(c.name || '').toLowerCase().trim() === CREW_GROUP)
      || groups[0]
      || null;
}

async function crewLoad(){
  const box = document.getElementById('crewBody');
  if(!box) return;

  const [profs, scores, group] = await Promise.all([
    supabaseClient.from('profiles').select('id,username,role,created_at').order('created_at', { ascending: true }),
    supabaseClient.from('game_scores').select('user_id,game_name,score').order('score', { ascending: false }).limit(400),
    crewFindGroup()
  ]);

  const people = profs.data || [];
  const crew = people.filter(p => p.role === 'founder' || p.role === 'cofounder');
  (people || []).forEach(p => { nameCache[p.id] = p.username; roleCache[p.id] = p.role || 'member'; });

  const rows = scores.data || [];
  const best = {};
  rows.forEach(r => {
    const key = r.user_id + '|' + r.game_name;
    if(!best[key] || Number(r.score) > Number(best[key].score)){
      best[key] = { user_id: r.user_id, game_name: r.game_name, score: Number(r.score) };
    }
  });

  const board = Object.values(best).sort((a, b) => b.score - a.score).slice(0, 12);
  const totals = {};
  Object.values(best).forEach(b => { totals[b.user_id] = (totals[b.user_id] || 0) + b.score; });
  const stand = crew
    .map(p => ({ id: p.id, username: p.username, role: p.role, total: totals[p.id] || 0 }))
    .sort((a, b) => b.total - a.total);

  box.innerHTML =
    '<div class="grid" style="gap:16px">' +
      '<div class="card span-5">' +
        '<div class="eyebrow">DE CREW</div>' +
        '<h2>Crew</h2>' +
        (crew.length ? crew.map(p =>
          '<div class="crew-row">' +
            '<div class="crew-ava ' + (p.role === 'founder' ? 'gold' : 'silver') + '">' + esc(String(p.username).slice(0, 1).toUpperCase()) + '</div>' +
            '<div style="flex:1">' + nameHtml(p.id) + '</div>' +
          '</div>').join('') : '<div class="empty">Nog geen crew.</div>') +
        '<p class="muted" style="font-size:12px;margin-top:12px">Rollen geven blijft van de founder.</p>' +
      '</div>' +

      '<div class="card span-7">' +
        '<div class="eyebrow">STAND</div>' +
        '<h2>Wie is de baas</h2>' +
        (stand.length ? stand.map((p, i) =>
          '<div class="crew-row">' +
            '<span class="crew-pos">' + (i + 1) + '</span>' +
            '<div style="flex:1">' + nameHtml(p.id) + '</div>' +
            '<strong>' + p.total + ' pts</strong>' +
          '</div>').join('') : '<div class="empty">Nog geen scores.</div>') +
        '<div style="margin-top:16px">' +
          '<div class="eyebrow">BESTE RUNS</div>' +
          (board.length ? board.map(b =>
            '<div class="crew-row small">' +
              '<div style="flex:1">' + nameHtml(b.user_id) + ' <span class="muted">' + esc(b.game_name) + '</span></div>' +
              '<strong>' + b.score + '</strong>' +
            '</div>').join('') : '<div class="empty">Speel een potje, dan komt je score hier.</div>') +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="card" style="margin-top:16px">' +
      '<div class="row" style="align-items:center">' +
        '<div style="flex:1">' +
          '<div class="eyebrow">CREW CHAT</div>' +
          '<h2 style="margin:4px 0 0">' + esc(group ? (group.name || CREW_GROUP) : CREW_GROUP) + '</h2>' +
          '<small class="muted">Members zien deze chat niet</small>' +
        '</div>' +
      '</div>' +
      (group
        ? '<div id="crewThread" class="thread" style="margin-top:12px"></div>' +
          '<div class="row" style="margin-top:12px">' +
            '<input class="input" id="crewInput" placeholder="Typ een bericht...">' +
            '<button class="btn" id="crewSendBtn" style="flex:0 0 auto">Send</button>' +
          '</div>'
        : '<div class="empty" style="margin-top:12px">Geen crewgroep gevonden. Maak er een aan bij Groups met de naam ' + CREW_GROUP + '.</div>') +
    '</div>';

  crewConv = group;
  if(group){
    await crewThread();
    stopCrewPoll();
    crewPoll = setInterval(() => {
      if(!document.getElementById('crewThread')){ stopCrewPoll(); return; }
      crewThread();
    }, 3000);
  }
}

async function crewThread(){
  const box = document.getElementById('crewThread');
  if(!box || !crewConv) return;

  const { data, error } = await supabaseClient
    .from('messages')
    .select('id,body,content,sender_id,created_at')
    .eq('conversation_id', crewConv.id)
    .order('created_at', { ascending: true })
    .limit(200);

  if(error){ box.innerHTML = '<div class="empty">' + esc(error.message) + '</div>'; return; }

  const list = data || [];
  await nameMap(list.map(m => m.sender_id));

  box.innerHTML = list.map(m => {
    const mine = m.sender_id === currentUser.id;
    const text = (m.body || m.content || '');
    return '<div class="msg ' + (mine ? 'mine' : '') + '">' +
      (mine ? '' : '<span class="msg-name">' + nameHtml(m.sender_id) + '</span>') +
      '<div class="bubble">' + esc(text) + '</div>' +
    '</div>';
  }).join('') || '<div class="empty">Nog geen berichten. Zeg iets.</div>';

  box.scrollTop = box.scrollHeight;
}

async function crewSend(){
  const input = document.getElementById('crewInput');
  const text = input && input.value.trim();
  if(!text || !crewConv) return;

  input.value = '';

  const { error } = await supabaseClient.from('messages').insert({
    conversation_id: crewConv.id,
    sender_id: currentUser.id,
    body: text
  });

  if(error){
    const { error: err2 } = await supabaseClient.from('messages').insert({
      conversation_id: crewConv.id,
      sender_id: currentUser.id,
      content: text
    });
    if(err2){ notify(error.message); return; }
  }

  crewThread();
}

async function crewPage(){
  crewNav();

  if(typeof supabaseClient === 'undefined' || !supabaseClient || !currentUser){
    shell('VYNE / CREW', 'Crew', 'Log in om de crew te zien.',
      '<div class="card"><div class="empty">Geen verbinding met je account.</div></div>');
    return;
  }

  if(!crewMine()){
    shell('VYNE / CREW', 'Crew', 'Deze plek is alleen voor de crew.',
      '<div class="card"><div class="empty">Alleen de founder en cofounders komen hier.</div></div>');
    return;
  }

  shell('VYNE / CREW', 'Crew', 'Jij en je cofounders. Stand en eigen chat.',
    '<div id="crewBody"><div class="card"><div class="empty">Laden...</div></div></div>');

  await crewLoad();

  document.addEventListener('click', function(e){
    if(e.target && e.target.id === 'crewSendBtn') crewSend();
  });

  document.addEventListener('keydown', function(e){
    if(e.key === 'Enter' && e.target && e.target.id === 'crewInput'){ e.preventDefault(); crewSend(); }
  });
}

/* nav-knop zichtbaar zodra de rol bekend is */
(function(){
  try {
    setInterval(crewNav, 2000);
    crewNav();
  } catch(e){}
})();
