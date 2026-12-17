/* ============================================================
   VYNE SOCIAL — echte 1-op-1 chats en groepen via Supabase
   Build 003: leden met namen + mensen toevoegen na het aanmaken
   ============================================================ */

let activeConv = null;
let socialPoll = null;
const nameCache = {};
const roleCache = {};

function stopSocialPoll(){
  if(socialPoll){ clearInterval(socialPoll); socialPoll = null; }
}

async function nameMap(ids){
  const need = Array.from(new Set((ids || []).filter(id => id && !nameCache[id])));
  if(!need.length) return nameCache;

  const { data, error } = await supabaseClient.from('profiles').select('id,username,role').in('id', need);
  if(error) console.warn('VYNE names:', error.message);
  (data || []).forEach(p => { nameCache[p.id] = p.username; roleCache[p.id] = p.role || 'member'; });
  return nameCache;
}

function displayName(id){
  return nameCache[id] || 'member';
}

function roleBadgeHTML(role){
  if(role === 'founder') return '<span class="role-badge rb-gold">FOUNDER</span>';
  if(role === 'cofounder') return '<span class="role-badge rb-silver">CO-FOUNDER</span>';
  return '';
}

function nameHtml(id){
  const role = roleCache[id] || 'member';
  const cls = role === 'founder' ? ' nm-gold' : (role === 'cofounder' ? ' nm-silver' : '');
  return '<span class="nm' + cls + '">' + esc(displayName(id)) + '</span>' + roleBadgeHTML(role);
}

function memberLineHtml(members){
  return (members || [])
    .map(m => (m.id === currentUser.id ? nameHtml(m.id) + ' (jij)' : nameHtml(m.id)))
    .join(' · ');
}

function memberLine(members){
  return (members || [])
    .map(m => m.id === currentUser.id ? m.name + ' (jij)' : m.name)
    .join(' · ');
}

async function conversationList(){
  const { data: mine, error } = await supabaseClient
    .from('conversation_members')
    .select('conversation_id')
    .eq('user_id', currentUser.id);

  if(error){ console.warn(error.message); return []; }

  const ids = Array.from(new Set((mine || []).map(r => r.conversation_id)));
  if(!ids.length) return [];

  const [convs, msgs, members] = await Promise.all([
    supabaseClient.from('conversations').select('id,kind,name,created_at,created_by').in('id', ids),
    supabaseClient.from('messages').select('conversation_id,body,created_at').in('conversation_id', ids).order('created_at', { ascending: false }).limit(300),
    supabaseClient.from('conversation_members').select('conversation_id,user_id').in('conversation_id', ids)
  ]);

  const rows = members.data || [];
  await nameMap(rows.map(m => m.user_id));

  return (convs.data || []).map(c => {
    const mem = rows
      .filter(m => m.conversation_id === c.id)
      .map(m => ({ id: m.user_id, name: displayName(m.user_id) }));

    const others = mem.filter(m => m.id !== currentUser.id);
    const last = (msgs.data || []).find(m => m.conversation_id === c.id);

    return {
      id: c.id,
      kind: c.kind,
      name: c.kind === 'group' ? (c.name || 'Groep') : (others[0] ? others[0].name : 'Opgeslagen chat'),
      sub: others.map(o => o.name).join(', ') || 'alleen jij',
      members: mem,
      last: last ? last.body : 'Nog geen berichten',
      at: last ? last.created_at : c.created_at
    };
  }).sort((a, b) => new Date(b.at) - new Date(a.at));
}

async function loadConv(id){
  const { data: conv } = await supabaseClient
    .from('conversations')
    .select('id,kind,name,created_by')
    .eq('id', id)
    .maybeSingle();

  const { data: rows } = await supabaseClient
    .from('conversation_members')
    .select('user_id,joined_at')
    .eq('conversation_id', id)
    .order('joined_at', { ascending: true });

  const ids = (rows || []).map(r => r.user_id);
  await nameMap(ids);

  const members = ids.map(i => ({ id: i, name: displayName(i) }));
  const others = members.filter(m => m.id !== currentUser.id);
  const kind = conv ? conv.kind : 'group';

  return {
    id,
    kind,
    name: kind === 'group'
      ? ((conv && conv.name) || 'Groep')
      : (others[0] ? others[0].name : 'Chat'),
    members,
    sub: others.map(o => o.name).join(', ')
  };
}

function chatShell(title, sub, body){
  shell('VYNE / SOCIAL', title, sub, body);
}

async function renderSocial(){
  stopSocialPoll();

  if(!supabaseClient || !currentUser){
    chatShell('Friends & chats', 'Log in om te chatten.', '<div class="card"><div class="empty">Geen verbinding.</div></div>');
    return;
  }

  if(activeConv){
    return renderThread();
  }

  const list = await conversationList();

  chatShell(
    'Friends & chats',
    'Chats met mensen die ook op VYNE zitten.',
    `<div class="card">
      <div class="row">
        <input class="input" id="dmUsername" placeholder="username van je vriend">
        <button class="btn" id="startDm" style="flex:0 0 auto">Open chat</button>
      </div>
      <p class="muted" style="margin-top:10px">Werkt alleen als diegene al een VYNE-account heeft.</p>
    </div>

    <div class="card" style="margin-top:16px">
      <h2>Chats</h2>
      ${list.length ? list.map(c => `
        <div class="feature-row">
          <div class="conv-main">
            <strong>${c.kind === 'group' ? '◎ ' : ''}${esc(c.name)}</strong>
            <small>${esc(String(c.last).slice(0, 60))}</small>
            ${c.kind === 'group' ? `<small class="conv-people">${esc((c.members || []).length)} leden · ${esc(memberLine(c.members))}</small>` : ''}
          </div>
          <button class="btn secondary" data-open-conv="${esc(c.id)}">Open</button>
        </div>`).join('')
        : '<div class="empty">Nog geen chats. Open er een met een username.</div>'}
    </div>`
  );
}

async function renderThread(){
  const c = activeConv;
  const isGroup = c.kind === 'group';
  const people = c.members || [];

  chatShell(
    c.name || 'Chat',
    isGroup
      ? 'Groep · ' + people.length + ' ' + (people.length === 1 ? 'lid' : 'leden')
      : 'Berichten worden opgeslagen in je account.',
    `<div class="card">
      <div class="row thread-head">
        <button class="btn secondary" id="backSocial" style="flex:0 0 auto">←</button>
        <div style="flex:1">
          <strong>${esc(c.name || 'Chat')}</strong>
          <small class="muted thread-sub">${isGroup ? memberLineHtml(people) : esc(c.sub || '')}</small>
        </div>
        ${isGroup ? '<button class="btn secondary" id="toggleAddMember" style="flex:0 0 auto">＋ Lid</button>' : ''}
      </div>

      ${isGroup ? `
      <div id="addMemberBox" class="add-member" hidden>
        <div class="row">
          <input class="input" id="newMemberName" placeholder="username van je vriend">
          <button class="btn" id="addMember" style="flex:0 0 auto">Voeg toe</button>
        </div>
        <div id="memberSuggestions" class="suggest"></div>
      </div>` : ''}

      <div id="chatThread" class="thread"></div>

      <div class="row">
        <input class="input" id="chatInput" placeholder="Typ een bericht...">
        <button class="btn" id="sendChat" style="flex:0 0 auto">Send</button>
      </div>
    </div>`
  );

  await loadMessages();

  stopSocialPoll();
  socialPoll = setInterval(() => {
    if(!document.getElementById('chatThread')){ stopSocialPoll(); return; }
    loadMessages();
  }, 3000);
}

async function loadMessages(){
  const box = document.getElementById('chatThread');
  if(!box || !activeConv) return;

  const { data, error } = await supabaseClient
    .from('messages')
    .select('id,body,sender_id,created_at')
    .eq('conversation_id', activeConv.id)
    .order('created_at', { ascending: true })
    .limit(300);

  if(error){ box.innerHTML = '<div class="empty">' + esc(error.message) + '</div>'; return; }

  await nameMap((data || []).map(m => m.sender_id));

  const group = activeConv.kind === 'group';

  box.innerHTML = (data || []).map(m => {
    const mine = m.sender_id === currentUser.id;
    return `<div class="msg ${mine ? 'mine' : ''}">
      ${group && !mine ? '<span class="msg-name">' + nameHtml(m.sender_id) + '</span>' : ''}
      <div class="bubble">${esc(m.body)}</div>
    </div>`;
  }).join('') || '<div class="empty">Nog geen berichten. Zeg iets.</div>';

  box.scrollTop = box.scrollHeight;
}

async function fillMemberSuggestions(){
  const box = document.getElementById('memberSuggestions');
  if(!box || !activeConv) return;

  box.innerHTML = '<span class="muted" style="font-size:11px">Laden...</span>';

  const { data } = await supabaseClient
    .from('profiles')
    .select('id,username')
    .order('username', { ascending: true })
    .limit(60);

  const inGroup = new Set((activeConv.members || []).map(m => m.id));
  const rest = (data || []).filter(p => !inGroup.has(p.id)).slice(0, 12);

  box.innerHTML = rest.length
    ? '<span class="muted" style="font-size:11px">Kies iemand of typ een username:</span>'
      + '<div class="member-chips">' + rest.map(p =>
          `<button class="chip add" data-add-member="${esc(p.username)}">＋ ${esc(p.username)}</button>`
        ).join('') + '</div>'
    : '<span class="muted" style="font-size:11px">Iedereen met een VYNE-account zit al in deze groep.</span>';
}

async function addGroupMember(username){
  if(!activeConv) return;

  const uname = String(username || '').replace(/^@/, '').trim();
  if(!uname){ notify('Vul een username in'); return; }

  const { data: prof } = await supabaseClient
    .from('profiles')
    .select('id,username')
    .ilike('username', uname)
    .maybeSingle();

  if(!prof){ notify('Geen VYNE-account met @' + uname); return; }

  if((activeConv.members || []).some(m => m.id === prof.id)){
    notify('@' + prof.username + ' zit al in de groep');
    return;
  }

  const rpc = await supabaseClient.rpc('add_group_members', {
    p_conv: activeConv.id,
    p_usernames: [prof.username]
  });

  let problem = null;

  if(rpc.error){
    const ins = await supabaseClient
      .from('conversation_members')
      .insert({ conversation_id: activeConv.id, user_id: prof.id });

    if(ins.error) problem = rpc.error;
  }

  if(problem){
    const msg = String(problem.message || '');
    notify(/function|schema cache|does not exist|permission/i.test(msg)
      ? 'Run supabase-groups.sql één keer in Supabase, daarna lukt dit'
      : msg);
    return;
  }

  nameCache[prof.id] = prof.username;
  activeConv = await loadConv(activeConv.id);
  notify('@' + prof.username + ' toegevoegd');

  const page = current === 'groups' ? 'groups' : 'social';
  render(page);
  setTimeout(fillMemberSuggestions, 250);
}

async function openConversation(id){
  activeConv = await loadConv(id);
  render(current === 'groups' ? 'groups' : 'social');
}

async function startDm(username){
  const { data, error } = await supabaseClient.rpc('start_dm', { p_username: username });
  if(error){ notify(error.message); return; }
  activeConv = await loadConv(data);
  render('social');
}

async function sendChat(){
  const input = document.getElementById('chatInput');
  const body = input && input.value.trim();
  if(!body || !activeConv) return;

  input.value = '';

  const { error } = await supabaseClient.from('messages').insert({
    conversation_id: activeConv.id,
    sender_id: currentUser.id,
    body
  });

  if(error){ notify(error.message); return; }
  loadMessages();
}

async function renderGroups(){
  stopSocialPoll();

  if(!supabaseClient || !currentUser){
    chatShell('Groups', 'Log in om groepen te gebruiken.', '<div class="card"><div class="empty">Geen verbinding.</div></div>');
    return;
  }

  if(activeConv){
    return renderThread();
  }

  const list = await conversationList();
  const groups = list.filter(c => c.kind === 'group');

  chatShell(
    'Groups',
    'Maak een groep en voeg later leden toe.',
    `<div class="card">
      <h2>Nieuwe groep</h2>
      <input class="input" id="groupName" placeholder="Naam van de groep">
      <input class="input" id="groupMembers" placeholder="usernames, gescheiden met een komma" style="margin-top:10px">
      <div class="actions" style="margin-top:12px">
        <button class="btn" id="createGroup">Create group</button>
      </div>
      <p class="muted" style="margin-top:10px">Je kunt later altijd nog mensen toevoegen met ＋ Lid.</p>
    </div>

    <div class="card" style="margin-top:16px">
      <h2>Jouw groepen</h2>
      ${groups.length ? groups.map(g => `
        <div class="feature-row">
          <div class="conv-main">
            <strong>${esc(g.name)}</strong>
            <small>${(g.members || []).length} leden · ${memberLineHtml(g.members)}</small>
            <small>${esc(String(g.last).slice(0, 55))}</small>
          </div>
          <button class="btn secondary" data-open-conv="${esc(g.id)}">Open</button>
        </div>`).join('')
        : '<div class="empty">Nog geen groepen. Maak je eerste groep hierboven.</div>'}
    </div>`
  );

}

async function createGroup(){
  const name = document.getElementById('groupName') && document.getElementById('groupName').value.trim();
  const raw = (document.getElementById('groupMembers') && document.getElementById('groupMembers').value) || '';

  const members = raw.split(',')
    .map(x => x.trim().replace(/^@/, ''))
    .filter(Boolean);

  if(!name){ notify('Geef de groep een naam'); return; }

  const { data, error } = await supabaseClient.rpc('create_group', {
    p_name: name,
    p_usernames: members
  });

  if(error){ notify(error.message); return; }

  activeConv = await loadConv(data);
  notify('Groep gemaakt · ' + activeConv.members.length + ' leden');
  render('groups');
}

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if(!t) return;

  if(t.closest('#startDm')){
    const el = document.getElementById('dmUsername');
    const v = el && el.value.trim();
    if(v) startDm(v);
  }

  if(t.closest('#backSocial')){
    stopSocialPoll();
    activeConv = null;
    render(current === 'groups' ? 'groups' : 'social');
  }

  if(t.closest('#sendChat')) sendChat();

  if(t.closest('#createGroup')) createGroup();

  if(t.closest('#toggleAddMember')){
    const box = document.getElementById('addMemberBox');
    if(box){
      box.hidden = !box.hidden;
      if(!box.hidden){
        fillMemberSuggestions();
        const input = document.getElementById('newMemberName');
        if(input) setTimeout(() => input.focus(), 60);
      }
    }
  }

  if(t.closest('#addMember')){
    const input = document.getElementById('newMemberName');
    if(input){
      const v = input.value.trim();
      if(v){ input.value = ''; addGroupMember(v); }
    }
  }

  const pick = t.closest('[data-add-member]');
  if(pick){ addGroupMember(pick.dataset.addMember); }

  const open = t.closest('[data-open-conv]');
  if(open){ openConversation(open.dataset.openConv); }
});

document.addEventListener('keydown', e => {
  if(e.key === 'Enter' && e.target && e.target.id === 'chatInput') sendChat();
  if(e.key === 'Enter' && e.target && e.target.id === 'newMemberName'){
    const v = e.target.value.trim();
    if(v){ e.target.value = ''; addGroupMember(v); }
  }
});
