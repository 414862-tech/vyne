/* ============================================================
   VYNE SOCIAL — echte 1-op-1 chats en groepen via Supabase
   ============================================================ */

let activeConv = null;
let socialPoll = null;

function stopSocialPoll(){
  if(socialPoll){ clearInterval(socialPoll); socialPoll = null; }
}

async function conversationList(){
  const { data: mine, error } = await supabaseClient
    .from('conversation_members')
    .select('conversation_id')
    .eq('user_id', currentUser.id);

  if(error){ console.warn(error.message); return []; }

  const ids = (mine || []).map(r => r.conversation_id);
  if(!ids.length) return [];

  const [convs, msgs, members, profs] = await Promise.all([
    supabaseClient.from('conversations').select('id,kind,name,created_at').in('id', ids),
    supabaseClient.from('messages').select('conversation_id,body,created_at').in('conversation_id', ids).order('created_at', { ascending: false }).limit(200),
    supabaseClient.from('conversation_members').select('conversation_id,user_id').in('conversation_id', ids),
    supabaseClient.from('profiles').select('id,username')
  ]);

  const nameById = {};
  (profs.data || []).forEach(p => { nameById[p.id] = p.username; });

  return (convs.data || []).map(c => {
    const others = (members.data || [])
      .filter(m => m.conversation_id === c.id && m.user_id !== currentUser.id)
      .map(m => nameById[m.user_id] || 'member');

    const last = (msgs.data || []).find(m => m.conversation_id === c.id);

    return {
      id: c.id,
      kind: c.kind,
      name: c.kind === 'group' ? (c.name || 'Group') : (others[0] || 'Saved chat'),
      sub: others.join(', '),
      last: last ? last.body : 'Nog geen berichten',
      at: last ? last.created_at : c.created_at
    };
  }).sort((a, b) => new Date(b.at) - new Date(a.at));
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
          <div>
            <strong>${esc(c.name)}</strong>
            <small>${esc(String(c.last).slice(0, 60))}</small>
          </div>
          <button class="btn secondary" data-open-conv="${esc(c.id)}">Open</button>
        </div>`).join('')
        : '<div class="empty">Nog geen chats. Open er een met een username.</div>'}
    </div>`
  );
}

async function renderThread(){
  chatShell(
    activeConv.name || 'Chat',
    'Berichten worden opgeslagen in je account.',
    `<div class="card">
      <div class="row">
        <button class="btn secondary" id="backSocial" style="flex:0 0 auto">←</button>
        <div style="flex:1"><strong>${esc(activeConv.name || 'Chat')}</strong><br><small class="muted">${esc(activeConv.sub || '')}</small></div>
      </div>

      <div id="chatThread" style="max-height:380px;overflow:auto;margin:14px 0;display:flex;flex-direction:column;gap:8px"></div>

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
    .limit(200);

  if(error){ box.innerHTML = '<div class="empty">' + esc(error.message) + '</div>'; return; }

  box.innerHTML = (data || []).map(m => {
    const mine = m.sender_id === currentUser.id;
    return `<div style="align-self:${mine ? 'flex-end' : 'flex-start'};max-width:80%;
      background:${mine ? '#1d4a41' : '#14283b'};border:1px solid #294158;border-radius:12px;padding:9px 12px">
      ${esc(m.body)}
    </div>`;
  }).join('') || '<div class="empty">Nog geen berichten. Zeg iets.</div>';

  box.scrollTop = box.scrollHeight;
}

async function openConversation(id, name, sub){
  activeConv = { id, name, sub };
  render('social');
}

async function startDm(username){
  const { data, error } = await supabaseClient.rpc('start_dm', { p_username: username });
  if(error){ notify(error.message); return; }
  activeConv = { id: data, name: '@' + username };
  render('social');
}

async function sendChat(){
  const input = document.getElementById('chatInput');
  const body = input?.value.trim();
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

  const list = await conversationList();
  const groups = list.filter(c => c.kind === 'group');

  chatShell(
    'Groups',
    'Maak een groep met je vrienden.',
    `<div class="card">
      <input class="input" id="groupName" placeholder="Naam van de groep">
      <input class="input" id="groupMembers" placeholder="usernames, gescheiden met een komma" style="margin-top:10px">
      <div class="actions" style="margin-top:12px">
        <button class="btn" id="createGroup">Create group</button>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <h2>Jouw groepen</h2>
      ${groups.length ? groups.map(c => `
        <div class="feature-row">
          <div><strong>${esc(c.name)}</strong><small>${esc(c.sub)}</small></div>
          <button class="btn secondary" data-open-conv="${esc(c.id)}">Open</button>
        </div>`).join('') : '<div class="empty">Nog geen groepen.</div>'}
    </div>`
  );
}

async function createGroup(){
  const name = document.getElementById('groupName')?.value.trim();
  const raw = document.getElementById('groupMembers')?.value || '';

  const members = raw.split(',').map(x => x.trim()).filter(Boolean);
  if(!name){ notify('Geef de groep een naam'); return; }

  const { data, error } = await supabaseClient.rpc('create_group', {
    p_name: name,
    p_usernames: members
  });

  if(error){ notify(error.message); return; }

  activeConv = { id: data, name };
  notify('Groep gemaakt');
  render('groups');
}

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if(!t) return;

  if(t.closest('#startDm')){
    const v = document.getElementById('dmUsername')?.value.trim();
    if(v) startDm(v);
  }

  if(t.closest('#backSocial')){
    stopSocialPoll();
    activeConv = null;
    render('social');
  }

  if(t.closest('#sendChat')) sendChat();

  if(t.closest('#createGroup')) createGroup();

  const open = t.closest('[data-open-conv]');
  if(open){
    const name = open.closest('.feature-row')?.querySelector('strong')?.textContent || 'Chat';
    openConversation(open.dataset.openConv, name, '');
  }
});

document.addEventListener('keydown', e => {
  if(e.key === 'Enter' && e.target?.id === 'chatInput') sendChat();
});
