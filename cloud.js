/* ============================================================
   VYNE CLOUD — profielen, rollen (founder/cofounder) en sync
   ============================================================ */

let currentProfile = null;
let pushTimer = null;
let syncState = 'off';
const pendingKeys = new Set();

// invite-link: /?invite=CODE
try {
  const inviteParam = new URLSearchParams(location.search).get('invite');
  if (inviteParam) localStorage.setItem('vyne_pendingInvite', JSON.stringify(inviteParam.trim()));
} catch (e) {}

function roleLabel(role){
  if(role === 'founder') return 'FOUNDER';
  if(role === 'cofounder') return 'CO-FOUNDER';
  return 'MEMBER';
}

function roleColor(role){
  if(role === 'founder') return '#76e3c0';
  if(role === 'cofounder') return '#e8c877';
  return '#7d97a6';
}

function avatarInitial(){
  const n = (currentProfile && currentProfile.username) || (currentUser && currentUser.email) || 'V';
  return String(n).trim().charAt(0).toUpperCase() || 'V';
}

function applyAvatar(url){
  document.querySelectorAll('.avatar').forEach(function(el){
    if(url){
      el.innerHTML = '<img src="' + url + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block">';
      el.style.padding = '0';
      el.style.overflow = 'hidden';
    } else {
      el.textContent = avatarInitial();
    }
  });
}

function uploadAvatar(file){
  if(!file || !currentUser) return;
  if(!/^image\//.test(file.type || '')){ notify('Kies een afbeelding'); return; }
  const reader = new FileReader();
  reader.onload = function(){
    const img = new Image();
    img.onload = async function(){
      const size = 160;
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      const min = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      const { error } = await supabaseClient.from('profiles').update({ avatar_url: dataUrl }).eq('id', currentUser.id);
      if(error){ notify('Avatar opslaan mislukt: ' + error.message); return; }
      currentProfile = { ...(currentProfile || {}), avatar_url: dataUrl };
      applyAvatar(dataUrl);
      notify('Avatar opgeslagen');
      render('settings');
    };
    img.onerror = function(){ notify('Afbeelding niet te lezen'); };
    img.src = reader.result;
  };
  reader.onerror = function(){ notify('Afbeelding lezen mislukt'); };
  reader.readAsDataURL(file);
}

async function ensureProfile(){
  if(!supabaseClient || !currentUser) return null;

  const meta = currentUser.user_metadata || {};
  const raw = meta.username || String(currentUser.email || 'member').split('@')[0];
  const username = String(raw).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || 'member';

  let { data, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .maybeSingle();

  if(error){ console.warn('VYNE profile read:', error.message); }

  if(!data){
    const res = await supabaseClient
      .from('profiles')
      .upsert({ id: currentUser.id, username, avatar_url: meta.avatar_url || null }, { onConflict: 'id' })
      .select()
      .maybeSingle();

    if(res.error) console.warn('VYNE profile create:', res.error.message);
    data = res.data;
  }

  currentProfile = data || null;
  syncState = 'on';
  return currentProfile;
}

async function pullCloud(){
  if(!supabaseClient || !currentUser) return;

  const { data, error } = await supabaseClient
    .from('user_data')
    .select('key,value,updated_at')
    .eq('user_id', currentUser.id);

  if(error){ console.warn('VYNE pull:', error.message); return; }

  let changed = false;

  (data || []).forEach(row => {
    const localRaw = localStorage.getItem('vyne_' + row.key);
    const localTime = Number(localStorage.getItem('vyne_' + row.key + '_ts') || 0);
    const remoteTime = Date.parse(row.updated_at || 0) || 0;

    if(!localRaw || remoteTime > localTime){
      localStorage.setItem('vyne_' + row.key, JSON.stringify(row.value));
      localStorage.setItem('vyne_' + row.key + '_ts', String(remoteTime));
      changed = true;
    }
  });

  if(changed && document.getElementById('content')){
    render(current);
  }
}

function queuePush(key){
  if(!supabaseClient || !currentUser) return;
  pendingKeys.add(key);
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushCloud(); }, 900);
}

async function pushCloud(){
  if(!supabaseClient || !currentUser) return;

  const keys = [...pendingKeys];
  pendingKeys.clear();

  for(const key of keys){
    const value = saved(key, null);
    const ts = Date.now();

    localStorage.setItem('vyne_' + key + '_ts', String(ts));

    const { error } = await supabaseClient
      .from('user_data')
      .upsert({
        user_id: currentUser.id,
        key,
        value,
        updated_at: new Date(ts).toISOString()
      }, { onConflict: 'user_id,key' });

    if(error){ console.warn('VYNE push ' + key + ':', error.message); }
  }
}

async function afterLogin(){
  await ensureProfile();
  await pullCloud();

  const pendingInvite = saved('pendingInvite', null);

  if(pendingInvite && currentProfile && currentProfile.role === 'member'){
    try {
      await redeemInvite(pendingInvite);
      localStorage.removeItem('vyne_pendingInvite');
    } catch (e) { console.warn('invite', e.message); }
  }

  const badge = document.getElementById('userMiniName');
  if(badge && currentProfile) badge.textContent = currentProfile.username;
  applyAvatar(currentProfile && currentProfile.avatar_url ? currentProfile.avatar_url : null);
  if(typeof startMsgWatch === 'function') startMsgWatch();

  if(current === 'home' || current === 'settings' || current === 'social'){
    render(current);
  }
}

async function changeUsername(value){
  const name = String(value || '').trim();

  if(!/^[a-zA-Z0-9_]{3,24}$/.test(name)){
    notify('3-24 letters, cijfers of underscores');
    return;
  }

  const { error } = await supabaseClient
    .from('profiles')
    .update({ username: name })
    .eq('id', currentUser.id);

  if(error){ notify(error.message); return; }

  currentProfile = { ...(currentProfile || {}), username: name };
  await supabaseClient.auth.updateUser({ data: { username: name } });

  notify('Username opgeslagen');
  render('settings');
}

async function makeInvite(){
  const { data, error } = await supabaseClient.rpc('make_invite');
  if(error){ notify(error.message); return null; }
  notify('Nieuwe cofounder-code gemaakt');
  render('settings');
  return data;
}

async function appointCofounder(username){
  const { error } = await supabaseClient.rpc('appoint_cofounder', { p_username: username });
  if(error){ notify(error.message); return; }
  notify('@' + username + ' is nu cofounder');
  render('settings');
}

async function removeCofounder(username){
  const { error } = await supabaseClient.rpc('remove_cofounder', { p_username: username });
  if(error){ notify(error.message); return; }
  notify('@' + username + ' is weer member');
  render('settings');
}

async function redeemInvite(code){
  if(!code){ notify('Vul een code in'); return; }
  const { data, error } = await supabaseClient.rpc('redeem_invite', { p_code: code });
  if(error){ notify(error.message); return; }

  notify('Code gebruikt, je bent nu ' + roleLabel(data));
  await ensureProfile();
  render('settings');
}

async function loadCofounders(){
  const { data, error } = await supabaseClient
    .from('profiles')
    .select('username,role,created_at')
    .in('role', ['founder','cofounder'])
    .order('role', { ascending: true });

  if(error){ console.warn(error.message); return []; }
  return data || [];
}

function renderSettings(){
  const profile = currentProfile || {};
  const email = currentUser?.email || '';
  const role = profile.role || 'member';

  shell(
    'VYNE / ACCOUNT',
    'Settings',
    'Je account, je rol en je sync.',
    `<div class="grid">

      <div class="card span-6">
        <div class="eyebrow">PROFILE</div>
        <h2>${esc(profile.username || 'member')}</h2>
        <p style="color:${roleColor(role)};font-weight:800;letter-spacing:2px">${roleLabel(role)}</p>
        <p class="muted">${esc(email)}</p>

        <div style="display:flex;align-items:center;gap:12px;margin-top:14px">
          <div class="avatar" style="width:56px;height:56px;font-size:22px;overflow:hidden;padding:0;display:flex;align-items:center;justify-content:center"></div>
          <div>
            <button class="btn secondary" id="avatarPick">Avatar kiezen</button>
            <input type="file" id="avatarInput" accept="image/*" style="display:none">
          </div>
        </div>

        <div class="row" style="margin-top:14px">
          <input class="input" id="usernameInput" value="${esc(profile.username || '')}" placeholder="username">
          <button class="btn" id="saveUsername" style="flex:0 0 auto">Save</button>
        </div>

        <div class="actions" style="margin-top:14px">
          <button class="btn secondary" id="forceSync">Sync now</button>
          <button class="btn secondary" id="settingsLogout">Log out</button>
        </div>

        <p class="muted" style="margin-top:12px">
          Sync: <b id="syncState">${syncState === 'on' ? 'connected' : 'offline'}</b>
          · alles van notities, taken, decks, scores en chat gaat mee
        </p>
      </div>

      <div class="card span-6">
        ${role === 'founder' ? founderPanel() : memberPanel(role)}
      </div>

    </div>`
  );

  applyAvatar(profile.avatar_url || null);

  if(role === 'founder') loadCofounders().then(list => {
    const box = document.getElementById('cofounderList');
    if(!box) return;

    box.innerHTML = list.length
      ? list.map(p => `
          <div class="feature-row">
            <div>
              <strong>@${esc(p.username)}</strong>
              <small>${roleLabel(p.role)}</small>
            </div>
            ${p.role === 'cofounder'
              ? `<button class="btn secondary" data-remove-cofounder="${esc(p.username)}">Remove</button>`
              : ''}
          </div>`).join('')
      : '<div class="empty">Nog niemand extra.</div>';
  });
}

function founderPanel(){
  return `<div class="eyebrow">FOUNDER</div>
    <h2>Founder panel</h2>
    <p class="muted">Alleen jij ziet dit. Jij bepaalt wie cofounder wordt.</p>

    <div class="row" style="margin-top:12px">
      <input class="input" id="cofounderInput" placeholder="username van je vriend">
      <button class="btn" id="appointCofounder" style="flex:0 0 auto">Maak cofounder</button>
    </div>

    <div class="actions" style="margin-top:12px">
      <button class="btn secondary" id="generateInvite">Nieuwe invite-code</button>
    </div>

    <div id="inviteResult"></div>

    <div class="section-title" style="margin-top:18px">Team</div>
    <div id="cofounderList"><div class="empty">Laden...</div></div>`;
}

function memberPanel(role){
  return `<div class="eyebrow">ACCESS</div>
    <h2>${roleLabel(role)}</h2>
    <p class="muted">Heb je een cofounder-code van de founder? Vul hem hier in.</p>

    <div class="row" style="margin-top:12px">
      <input class="input" id="inviteCodeInput" placeholder="COFOUNDER CODE">
      <button class="btn" id="redeemInvite" style="flex:0 0 auto">Use code</button>
    </div>

    <p class="muted" style="margin-top:14px">
      Cofounders kunnen niet bij het founder panel en kunnen niemand anders cofounder maken.
    </p>`;
}

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if(!t) return;

  const id = t.closest('button')?.id;

  if(id === 'saveUsername') changeUsername(document.getElementById('usernameInput')?.value);

  if(id === 'avatarPick'){ document.getElementById('avatarInput')?.click(); }

  if(id === 'forceSync'){
    pendingKeys.add('notes'); pendingKeys.add('tasks'); pendingKeys.add('deck');
    pendingKeys.add('scores'); pendingKeys.add('musicLibrary'); pendingKeys.add('aiChat');
    pushCloud().then(() => pullCloud()).then(() => notify('Gesynct'));
  }

  if(id === 'settingsLogout'){
    supabaseClient?.auth.signOut().then(() => {
      currentUser = null; currentProfile = null; syncState = 'off';
      if(typeof stopMsgWatch === 'function') stopMsgWatch();
      showAuth(); setAuthMode('login');
    });
  }

  if(id === 'appointCofounder'){
    const v = document.getElementById('cofounderInput')?.value.trim();
    if(v) appointCofounder(v);
  }

  if(id === 'generateInvite'){
    makeInvite().then(code => {
      const box = document.getElementById('inviteResult');
      if(box && code){
        box.innerHTML = `<div class="feature-row" style="margin-top:12px">
          <div><strong>${esc(code)}</strong><small>Eenmalig · cofounder</small></div>
          <div style="display:flex;gap:8px">
            <button class="btn secondary" data-copy="${esc(code)}">Copy code</button>
            <button class="btn secondary" data-copy-link="${esc(code)}">Copy link</button>
          </div>
        </div>`;
      }
    });
  }

  if(id === 'redeemInvite'){
    redeemInvite(document.getElementById('inviteCodeInput')?.value.trim());
  }

  const rm = t.closest('[data-remove-cofounder]');
  if(rm){ removeCofounder(rm.dataset.removeCofounder); }

  const cl = t.closest('[data-copy-link]');
  if(cl){
    navigator.clipboard?.writeText(location.origin + '/?invite=' + cl.dataset.copyLink);
    notify('Invite link gekopieerd');
  }

  const cp = t.closest('[data-copy]');
  if(cp){
    navigator.clipboard?.writeText(cp.dataset.copy);
    notify('Code gekopieerd');
  }
});


/* ---------- sync: trek vers bij focus en bij terugkomst ---------- */
let vyneFocusTimer = null;
function vyneSyncNow(){
  if (typeof pullCloud !== 'function') return;
  if (typeof currentUser === 'undefined' || !currentUser) return;
  clearTimeout(vyneFocusTimer);
  vyneFocusTimer = setTimeout(function(){
    pullCloud().then(function(){
      const chip = document.getElementById('syncChip');
      if (chip) chip.textContent = 'gesynct';
    }).catch(function(){});
  }, 600);
}

window.addEventListener('focus', vyneSyncNow);
document.addEventListener('visibilitychange', function(){
  if (!document.hidden) vyneSyncNow();
});
window.addEventListener('online', vyneSyncNow);

document.addEventListener('change', e => {
  const t = e.target;
  if(t && t.id === 'avatarInput' && t.files && t.files[0]) uploadAvatar(t.files[0]);
});
