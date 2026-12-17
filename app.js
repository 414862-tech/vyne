const content=document.getElementById('content'), crumb=document.getElementById('crumb'), toast=document.getElementById('toast');
const titles={home:'Overview',ai:'AI Chat',voice:'AI Voice',study:'Study',flashcards:'Flashcards',summary:'Summary Dropper',notes:'Notes',tasks:'Tasks',calendar:'Calendar',focus:'Focus',music:'Music',social:'Friends & chats',groups:'Groups',arcade:'Arcade',leaderboard:'Leaderboards',dropzone:'Dropzone',files:'Files',spaces:'Spaces',command:'Command Center',crew:'Crew',settings:'Settings'};
let current='home', snakeTimer=null, snake=null;

/* VYNE AUTH CONFIG
   Vul hier je Supabase Project URL en anon/publiceerbare key in.
   Gebruik NOOIT de service_role/secret key in deze browsercode.
*/
const SUPABASE_URL='https://rfegnmyjbpptpxpevpie.supabase.co';
const SUPABASE_ANON_KEY='sb_publishable_3oLNhN5CDn7hZ_6Tww3p6A_HkiJsRue';

let supabaseClient=null;
let currentUser=null;

const saved=(k,d)=>{try{return JSON.parse(localStorage.getItem('vyne_'+k))??d}catch{return d}};
const store=(k,v)=>{localStorage.setItem('vyne_'+k,JSON.stringify(v));if(typeof queuePush==='function')queuePush(k);};

function notify(s){
  if(!toast)return;
  toast.textContent=s;
  toast.classList.add('show');
  setTimeout(()=>toast.classList.remove('show'),2100);
}

function shell(eyebrow,title,desc,body){
  content.innerHTML=`<div class="hero"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${desc}</p></div><div class="date-chip">✦ &nbsp; YOUR DIGITAL WORLD</div></div>${body}`;
}

function card(title,desc,span='span-4',extra=''){
  return `<div class="card ${span}"><h2>${title}</h2><p>${desc}</p>${extra}</div>`;
}

/* AUTHENTICATION */

function loadSupabase(){
  return new Promise((resolve,reject)=>{
    if(window.supabase?.createClient){
      resolve();
      return;
    }

    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    script.onload=resolve;
    script.onerror=()=>reject(new Error('Supabase library kon niet worden geladen.'));
    document.head.appendChild(script);
  });
}

function authStyles(){
  if(document.getElementById('vyne-auth-style'))return;

  const style=document.createElement('style');
  style.id='vyne-auth-style';

  style.textContent=`
    #vyneAuth{
      position:fixed;
      inset:0;
      z-index:99999;
      display:none;
      place-items:center;
      padding:22px;
      background:rgba(5,13,22,.96);
      backdrop-filter:blur(18px);
      font-family:inherit;
      color:#e8f5f1
    }

    #vyneAuth .auth-card{
      width:min(440px,100%);
      padding:30px;
      border:1px solid #294457;
      border-radius:22px;
      background:#0d1d2b;
      box-shadow:0 24px 90px #0008
    }

    #vyneAuth .auth-mark{
      display:flex;
      align-items:center;
      gap:11px;
      font-size:13px;
      letter-spacing:5px;
      color:#76e3c0;
      font-weight:800
    }

    #vyneAuth .auth-mark img{
      width:42px;
      height:42px;
      border-radius:13px;
      display:block;
      box-shadow:0 10px 26px #76e3c040
    }

    #vyneAuth h1{
      font-size:32px;
      margin:12px 0 7px
    }

    #vyneAuth p{
      color:#9db1bd;
      line-height:1.55
    }

    #vyneAuth label{
      display:block;
      font-size:12px;
      color:#b8c9d1;
      margin:14px 0 6px
    }

    #vyneAuth input{
      box-sizing:border-box;
      width:100%;
      padding:13px 14px;
      border:1px solid #294457;
      border-radius:10px;
      background:#091724;
      color:#f2fffb;
      font:inherit;
      outline:none
    }

    #vyneAuth input:focus{
      border-color:#76e3c0
    }

    #vyneAuth .auth-submit{
      width:100%;
      margin-top:18px;
      padding:13px;
      border:0;
      border-radius:10px;
      background:#76e3c0;
      color:#09221d;
      font-weight:800;
      cursor:pointer
    }

    #vyneAuth .auth-switch{
      width:100%;
      margin-top:12px;
      padding:10px;
      border:1px solid #294457;
      border-radius:10px;
      background:transparent;
      color:#d9eee8;
      cursor:pointer
    }

    #vyneAuth .auth-message{
      min-height:22px;
      margin-top:12px;
      font-size:13px;
      color:#76e3c0
    }

    #vyneAuth .auth-error{
      color:#ffb4a9
    }

    #vyneLogout{
      position:fixed;
      right:18px;
      top:18px;
      z-index:9998;
      padding:9px 13px;
      border:1px solid #294457;
      border-radius:9px;
      background:#0d1d2b;
      color:#dfffee;
      cursor:pointer;
      display:none
    }
  `;

  document.head.appendChild(style);
}

function showAuth(){
  authStyles();

  let panel=document.getElementById('vyneAuth');

  if(!panel){
    panel=document.createElement('div');
    panel.id='vyneAuth';

    panel.innerHTML=`
      <div class="auth-card">
        <div class="auth-mark"><img src="logo.svg" alt="VYNE"><span>VYNE</span></div>

        <h1 id="authHeading">Welcome back.</h1>

        <p id="authDescription">
          Log in to enter your personal workspace.
        </p>

        <form id="vyneAuthForm">

          <div id="authUsernameWrap" hidden>
            <label for="authUsername">Username</label>
            <input
              id="authUsername"
              autocomplete="username"
              maxlength="24"
              placeholder="Choose a username"
            >
          </div>

          <label for="authEmail">Email</label>
          <input
            id="authEmail"
            type="email"
            autocomplete="email"
            required
            placeholder="you@example.com"
          >

          <label for="authPassword">Password</label>
          <input
            id="authPassword"
            type="password"
            autocomplete="current-password"
            minlength="8"
            required
            placeholder="At least 8 characters"
          >

          <button class="auth-submit" id="authSubmit" type="submit">
            Log in
          </button>

        </form>

        <button class="auth-switch" id="authSwitch" type="button">
          Create an account
        </button>

        <div class="auth-message" id="authMessage" role="status"></div>
      </div>
    `;

    document.body.appendChild(panel);
  }

  panel.style.display='grid';
  const authLogout=document.getElementById('vyneLogout');
  if(authLogout)authLogout.style.display='none';
}

let authMode='login';

function setAuthMode(mode){
  authMode=mode;

  const signup=mode==='signup';

  document.getElementById('authHeading').textContent=
    signup?'Create your VYNE account.':'Welcome back.';

  document.getElementById('authDescription').textContent=
    signup
      ?'One account for your VYNE workspace.'
      :'Log in to enter your personal workspace.';

  document.getElementById('authUsernameWrap').hidden=!signup;
  document.getElementById('authUsername').required=signup;

  document.getElementById('authSubmit').textContent=
    signup?'Create account':'Log in';

  document.getElementById('authSwitch').textContent=
    signup?'I already have an account':'Create an account';

  document.getElementById('authMessage').textContent='';
  document.getElementById('authMessage').className='auth-message';
}

function initialPage(){
  let p='home';

  try{
    const h=(location.hash||'').replace('#','');
    if(h && titles[h]) return h;

    const last=localStorage.getItem('vyne_page');
    if(last && titles[last]) p=last;
  }catch(e){}

  return p;
}

function showWorkspace(){
  const panel=document.getElementById('vyneAuth');
  if(panel)panel.style.display='none';

  const logout=document.getElementById('vyneLogout');
  if(logout)logout.style.display='block';

  render(initialPage());

  if(typeof afterLogin==='function'){
    afterLogin().catch(err=>console.warn('VYNE sync:',err));
  }
}

async function initAuth(){
  authStyles();

  if(
    !SUPABASE_URL.startsWith('https://')||
    SUPABASE_ANON_KEY.startsWith('VUL_HIER')
  ){
    showAuth();

    document.getElementById('authMessage').textContent=
      'Vul eerst je Supabase Project URL en publishable/anon key in app.js in.';

    document.getElementById('authMessage').classList.add('auth-error');
    return;
  }

  try{
    await loadSupabase();

    supabaseClient=window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY
    );

    let logout=document.getElementById('vyneLogout');

    if(!logout){
      logout=document.createElement('button');
      logout.id='vyneLogout';
      logout.textContent='Log out';

      logout.addEventListener('click',async()=>{
        const {error}=await supabaseClient.auth.signOut();

        if(error){
          notify(error.message);
          return;
        }

        currentUser=null;
        showAuth();
        setAuthMode('login');
      });

      document.body.appendChild(logout);
    }

    const {data:{session}}=await supabaseClient.auth.getSession();

    currentUser=session?.user||null;

    if(currentUser){
      showWorkspace();
    }else{
      showAuth();
      setAuthMode('login');
    }

    supabaseClient.auth.onAuthStateChange((_event,session)=>{
      currentUser=session?.user||null;

      if(currentUser){
        showWorkspace();
      }else{
        showAuth();
        setAuthMode('login');
      }
    });

  }catch(error){
    showAuth();

    document.getElementById('authMessage').textContent=
      error.message||'Verbinding met Supabase mislukt.';

    document.getElementById('authMessage').classList.add('auth-error');
  }
}

document.addEventListener('click',e=>{
  if(e.target?.id==='authSwitch'){
    setAuthMode(authMode==='login'?'signup':'login');
  }
});

document.addEventListener('submit',async e=>{
  if(e.target?.id!=='vyneAuthForm')return;

  e.preventDefault();

  if(!supabaseClient){
    notify('Supabase is nog niet ingesteld.');
    return;
  }

  const email=document.getElementById('authEmail').value.trim();
  const password=document.getElementById('authPassword').value;
  const username=document.getElementById('authUsername').value.trim();

  const message=document.getElementById('authMessage');
  const submit=document.getElementById('authSubmit');

  message.className='auth-message';
  message.textContent='One moment...';
  submit.disabled=true;

  try{
    if(authMode==='signup'){

      if(!/^[a-zA-Z0-9_]{3,24}$/.test(username)){
        throw new Error(
          'Username: gebruik 3-24 letters, cijfers of underscores.'
        );
      }

      const {data,error}=await supabaseClient.auth.signUp({
        email,
        password,
        options:{
          data:{username}
        }
      });

      if(error)throw error;

      if(data.session){
        currentUser=data.user;
        showWorkspace();
      }else{
        message.textContent=
          'Account aangemaakt. Controleer je e-mail om je account te bevestigen en log daarna in.';

        setAuthMode('login');
      }

    }else{

      const {data,error}=await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if(error)throw error;

      currentUser=data.user;
      showWorkspace();
    }

  }catch(error){
    message.textContent=error.message||'Er ging iets mis.';
    message.classList.add('auth-error');

  }finally{
    submit.disabled=false;
  }
});

/* MAIN APP */

function render(page='home'){
  current=page;

  try{
    localStorage.setItem('vyne_page', page);
    if(location.hash !== '#'+page) history.replaceState(null,'','#'+page);
  }catch(e){}

  if(page!=='social' && page!=='groups' && typeof activeConv!=='undefined'){
    activeConv=null;
  }

  crumb.textContent=titles[page]||'Overview';

  document.querySelectorAll('[data-page]').forEach(x=>
    x.classList.toggle('active',x.dataset.page===page)
  );

  document.querySelectorAll('.subnav button').forEach(x=>
    x.classList.toggle('selected',x.dataset.page===page)
  );

  if(snakeTimer){
    clearInterval(snakeTimer);
    snakeTimer=null;
  }

  if(page==='home'){

    shell(
      'VYNE / WORKSPACE',
      'Your digital world.',
      'Everything you need, connected in one place.',
      `<div class="grid">

        <div class="card span-8 welcome">
          <div class="eyebrow">WELCOME TO VYNE</div>
          <h2>A calmer space for everything you do.</h2>
          <p>Study, create, focus, play and stay connected. Your workspace starts here.</p>

          <div class="actions">
            <button class="btn" data-page="arcade">Explore Arcade ↗</button>
            <button class="btn secondary" data-page="study">Open Study</button>
          </div>
        </div>

        <div class="card span-4">
          <div class="eyebrow">YOUR PROFILE</div>
          <h2 style="margin-top:12px">
            ${esc(currentProfile?.username||currentUser?.user_metadata?.username||currentUser?.email?.split('@')[0]||'VYNE Member')}
          </h2>
          <p>Personal workspace</p>
          <div class="stat">—</div>
          <div class="stat-label">Activity stats appear when connected</div>
          <div class="actions">
            <button class="btn secondary" data-page="settings">Profile settings</button>
          </div>
        </div>

        ${card('Study','Lists, flashcards and active recall.','span-4',`
          <div class="feature-row">
            <div class="feature-icon">▤</div>
            <div>
              <strong>Study workspace</strong>
              <small>Learn with active recall</small>
            </div>
            <span class="arrow">↗</span>
          </div>
        `)}

        ${card('Productivity','Notes, tasks and calendar in one place.','span-4',`
          <div class="feature-row">
            <div class="feature-icon">◷</div>
            <div>
              <strong>Daily planning</strong>
              <small>Keep your day organised</small>
            </div>
            <span class="arrow">↗</span>
          </div>
        `)}

        ${card('Arcade','Quick games, challenges and records.','span-4',`
          <div class="feature-row">
            <div class="feature-icon">⌁</div>
            <div>
              <strong>Game library</strong>
              <small>Play directly inside VYNE</small>
            </div>
            <span class="arrow">↗</span>
          </div>
        `)}

      </div>`
    );

  }else if(page==='calendar'){
    agendaPage();

  }else if(page==='study'){
    studyPage();

  }else if(page==='versus'){
    versusPage();

  }else if(page==='arcade'){

    shell(
      'VYNE / PLAY',
      'Arcade',
      'Small games, friendly competition and personal records.',
      `<div class="row" style="margin-bottom:18px">
        <input class="input" id="gameSearch" placeholder="Search games...">
        <button class="btn" data-page="versus" style="flex:0 0 auto">Samen spelen</button>
        <span class="pill" style="flex:0 0 auto">14 games · Live</span>
      </div>
      <div class="game-grid" id="gameGrid">${gameCards()}</div>
      ${typeof achSectionHTML==='function'?achSectionHTML():''}`
    );

  }else if(page==='leaderboard'){

    let scores=saved('scores',[]).sort((a,b)=>b.score-a.score);

    shell(
      'VYNE / ARCADE',
      'Leaderboards',
      'Your personal records, synced to your account.',
      `<div class="card">
        <h2>Personal records</h2>
        ${scores.length
          ?scores.map((s,i)=>`
            <div class="feature-row">
              <strong>#${i+1} ${esc(s.game)}</strong>
              <span class="arrow">${s.score} pts</span>
            </div>
          `).join('')
          :'<div class="empty">No records yet. Play a game to set your first score.</div>'
        }
      </div>`
    );

  }else if(page==='notes'){

    let notes=saved('notes',[]);

    shell(
      'VYNE / PRODUCTIVITY',
      'Notes',
      'Your notes sync to your account, so they follow you on every device.',
      `<div class="grid">

        <div class="card span-8">
          <input class="input" id="noteTitle" placeholder="Note title">
          <textarea id="noteBody" placeholder="Write something..."></textarea>
          <div class="actions">
            <button class="btn" id="saveNote">Save note</button>
          </div>
        </div>

        <div class="card span-4">
          <h2>Saved notes</h2>
          ${notes.length
            ?notes.map(n=>`
              <div class="feature-row">
                <div>
                  <strong>${esc(n.title)}</strong>
                  <small>${esc(n.body.slice(0,55))}</small>
                </div>
              </div>
            `).join('')
            :'<div class="empty">No notes yet.</div>'
          }
        </div>

      </div>`
    );

  }else if(page==='tasks'){

    let tasks=saved('tasks',[]);

    shell(
      'VYNE / PRODUCTIVITY',
      'Tasks',
      'Your tasks sync to your account.',
      `<div class="card">
        <div class="row">
          <input class="input" id="taskInput" placeholder="Add a task...">
          <button class="btn" id="addTask" style="flex:0 0 auto">Add</button>
        </div>

        <div id="taskList">
          ${tasks.map((t,i)=>`
            <label class="task ${t.done?'done':''}">
              <input type="checkbox" data-task="${i}" ${t.done?'checked':''}>
              <span>${esc(t.text)}</span>
            </label>
          `).join('')||'<div class="empty">Nothing here yet. Add your first task.</div>'}
        </div>
      </div>`
    );

  }else if(page==='summary'){

    shell(
      'VYNE / STUDY',
      'Summary Dropper',
      'Paste a summary and turn it into study prompts. AI question generation will be connected in a later build.',
      `<div class="card">
        <textarea id="summaryText" placeholder="Paste your summary here..."></textarea>
        <div class="actions">
          <button class="btn" id="makeQuestions">Create practice prompts</button>
        </div>
        <div id="summaryOutput"></div>
      </div>`
    );

  }else if(page==='flashcards'){

    let deck=saved('deck',[
      {q:'What is active recall?',a:'Actively retrieving information from memory.'}
    ]);

    shell(
      'VYNE / STUDY',
      'Flashcards',
      'A tiny starter deck. Add your own cards and practise.',
      `<div class="card">
        <div id="flashCard" class="game-stage">
          <div class="eyebrow">CARD 1 / ${deck.length}</div>
          <h2 id="flashQuestion">${esc(deck[0]?.q||'No cards')}</h2>
          <p id="flashAnswer" hidden>${esc(deck[0]?.a||'')}</p>
          <button class="btn secondary" id="flipCard">Show answer</button>
        </div>

        <div class="row" style="margin-top:15px">
          <input class="input" id="newQ" placeholder="Question">
          <input class="input" id="newA" placeholder="Answer">
          <button class="btn" id="addCard" style="flex:0 0 auto">Add</button>
        </div>
      </div>`
    );

  }else if(page==='focus'){

    shell(
      'VYNE / PRODUCTIVITY',
      'Focus mode',
      'A simple focus timer. Keep your phone nearby, but not in charge.',
      `<div class="card span-12" style="text-align:center">
        <div class="eyebrow">FOCUS SESSION</div>
        <div class="stat" id="timer" style="font-size:64px">25:00</div>
        <div class="actions" style="justify-content:center">
          <button class="btn" id="startTimer">Start</button>
          <button class="btn secondary" id="resetTimer">Reset</button>
        </div>
      </div>`
    );

  }else if(page==='ai'){

    renderAI();

  }else if(page==='voice'){

    renderVoice();

  }else if(page==='music'){

    renderMusic();

  }else if(page==='social'){

    renderSocial();

  }else if(page==='groups'){

    renderGroups();

  }else if(page==="dropzone"){

    renderDropzone();

  }else if(page==="files"){

    renderFiles();

  }else if(page==="spaces"){

    renderSpaces();

  }else if(page==="command"){

    renderCommand();

  }else if(page==='crew'){

    crewPage();

  }else if(page==='settings'){

    renderSettings();

  }else{

    let descriptions={
      study:'Import supported study lists, practise with active recall and track your progress.',
      calendar:'Calendar workspace. iPhone, laptop and Magister connections need authorised integrations.',
      music:'Connect supported music services and organise your playlists.',
      social:'Friends, private chats and groups. Accounts and moderation are not connected in this preview.',
      groups:'Create spaces for group conversations and shared study.',
      dropzone:'Move files between your devices after secure uploads are connected.',
      files:'Your VYNE file library will live here.',
      spaces:'Separate spaces for school, private life and projects.',
      command:'Quickly jump to any part of your VYNE workspace.',
      settings:'Manage your profile, preferences and account connections.',
      voice:'Talk to your VYNE AI when voice services are connected.'
    };

    shell(
      'VYNE / WORKSPACE',
      titles[page]||'Workspace',
      descriptions[page]||'This section is part of the VYNE blueprint.',
      `<div class="card">
        <div class="empty">
          This module is in the VYNE build plan. The preview does not pretend that unfinished online services already work.
        </div>
      </div>`
    );
  }
}

/* GAME CARDS */

function gameCards(){
  return [
    ['Snake','Classic arcade · chase your high score','🐍','snake'],
    ['2048','Combine tiles and reach 2048','🔢','2048'],
    ['Memory','Find matching pairs','◈','memory'],
    ['Pong','A timeless two-player classic','🏓','pong'],
    ['Space Invaders','Defend your base','👾','invaders'],
    ['Block Drop','Stack falling blocks','▦','blocks'],
    ['VYNE Dash','Jump through a geometric course','◇','dash'],
    ['Word Challenge','A quick word puzzle','Aa','word'],
    ['Breakout','Breek alle blokken','▤','breakout'],
    ['VYNE Bird','Fladder door de buizen','◆','bird'],
    ['Schaak','Tegen de computer','♞','chess'],
    ['Sudoku','Lossen op drie niveaus','9','sudoku'],
    ['VYNE Racing','Ontwijk het verkeer','\ud83c\udfce','racing'],
    ['Astro Run','Vlieg door de astero\u00efden','\ud83d\ude80','astro']
  ].map(g=>`
    <div class="card game-card" data-name="${g[0].toLowerCase()}">
      <div class="game-art">${g[2]}</div>
      <div class="game-info">
        <h3>${g[0]}</h3>
        <p>${g[1]}</p>
        <button class="btn secondary" data-game="${g[3]}">Play game ↗</button>
      </div>
    </div>
  `).join('');
}

function esc(s){
  return String(s??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));
}

/* NAVIGATION */

document.addEventListener('click',e=>{
  const target=e.target instanceof Element?e.target:null;
  if(!target)return;

  const p=target.closest('[data-page]');

  if(p){
    e.preventDefault();
    render(p.dataset.page);
    document.getElementById('sidebar')?.classList.remove('show');
    return;
  }

  const gt=target.closest('[data-group]');

  if(gt){
    document.querySelector(`[data-sub="${gt.dataset.group}"]`)?.classList.toggle('open');
    return;
  }

  const game=target.closest('[data-game]');

  if(game){
    startGame(game.dataset.game);
    return;
  }
});

const mobileMenu=document.getElementById('mobileMenu');

if(mobileMenu){
  mobileMenu.onclick=()=>document.getElementById('sidebar')?.classList.toggle('show');
}

/* NOTES, TASKS, FLASHCARDS AND SUMMARY */

document.addEventListener('click',e=>{
  const target=e.target instanceof Element?e.target:null;
  if(!target)return;

  const action=target.closest('button,input')||target;

  if(action.id==='saveNote'){
    const title=document.getElementById('noteTitle');
    const body=document.getElementById('noteBody');

    if(!title||!body)return;

    const a=saved('notes',[]);

    a.unshift({
      title:title.value||'Untitled',
      body:body.value
    });

    store('notes',a);
    notify('Note saved on this device');
    render('notes');
    return;
  }

  if(action.id==='addTask'){
    const input=document.getElementById('taskInput');
    const v=input?.value.trim();

    if(v){
      const a=saved('tasks',[]);
      a.push({text:v,done:false});
      store('tasks',a);
      render('tasks');
    }

    return;
  }

  if(action.matches('[data-task]')){
    const a=saved('tasks',[]);
    const i=Number(action.dataset.task);

    if(a[i]){
      a[i].done=action.checked;
      store('tasks',a);
      render('tasks');
    }

    return;
  }

  if(action.id==='makeQuestions'){
    const input=document.getElementById('summaryText');
    const out=document.getElementById('summaryOutput');

    if(!input||!out)return;

    const t=input.value.trim();

    if(!t){
      notify('Paste a summary first');
      return;
    }

    const lines=t.split(/[.!?\n]+/)
      .map(x=>x.trim())
      .filter(x=>x.length>15);

    out.innerHTML=
      '<div class="section-title">Practice prompts</div>'+
      (
        lines.length
          ?lines.map((x,i)=>`
            <div class="feature-row">
              <strong>${i+1}. Explain this in your own words: ${esc(x)}</strong>
            </div>
          `).join('')
          :'<p class="muted">Add a few complete points to your summary.</p>'
      );

    return;
  }

  if(action.id==='addCard'){
    const a=saved('deck',[]);
    const q=document.getElementById('newQ')?.value.trim();
    const v=document.getElementById('newA')?.value.trim();

    if(q&&v){
      a.push({q,a:v});
      store('deck',a);
      render('flashcards');
    }

    return;
  }

  if(action.id==='flipCard'){
    const answer=document.getElementById('flashAnswer');

    if(answer){
      answer.hidden=!answer.hidden;
      action.textContent=answer.hidden?'Show answer':'Hide answer';
    }
  }
});

/* GAME SEARCH */

document.addEventListener('input',e=>{
  if(e.target.id==='gameSearch'){
    document.querySelectorAll('.game-card').forEach(c=>
      c.style.display=c.dataset.name.includes(e.target.value.toLowerCase())?'':'none'
    );
  }
});

/* FOCUS TIMER */

let focusInt=null,remain=1500;

document.addEventListener('click',e=>{
  if(e.target.id==='startTimer'){
    if(focusInt)return;

    focusInt=setInterval(()=>{
      remain--;

      let el=document.getElementById('timer');

      if(!el){
        clearInterval(focusInt);
        focusInt=null;
        return;
      }

      el.textContent=
        String(Math.floor(remain/60)).padStart(2,'0')+
        ':'+
        String(remain%60).padStart(2,'0');

      if(remain<=0){
        clearInterval(focusInt);
        focusInt=null;
        notify('Focus session complete');
      }
    },1000);
  }

  if(e.target.id==='resetTimer'){
    clearInterval(focusInt);
    focusInt=null;
    remain=1500;

    let el=document.getElementById('timer');

    if(el)el.textContent='25:00';
  }
});

/* ARCADE */

function record(name,score){
  let a=saved('scores',[]);
  a.push({game:name,score});
  store('scores',a);
  notify('Score synced to your account');
}

function startGame(type){
  let names={
    snake:'Snake',
    '2048':'2048',
    memory:'Memory',
    pong:'Pong',
    invaders:'Space Invaders',
    blocks:'Block Drop',
    dash:'VYNE Dash',
    breakout:'Breakout',
    bird:'VYNE Bird',
    chess:'Schaak',
    sudoku:'Sudoku',
    word:'Word Challenge',
    racing:'VYNE Racing',
    astro:'Astro Run'
  };

  const modeBar = (type === 'pong' || type === 'chess')
    ? '<div class="arcade-hud" style="justify-content:center" id="gameModes">' +
        '<button class="arcade-chip act" style="border-color:#76e3c0;color:#76e3c0">1v bot</button>' +
        '<button class="arcade-chip act" data-duel-kind="' + type + '">1v 1</button>' +
      '</div>'
    : '';

  shell(
    'VYNE ARCADE / GAME',
    names[type],
    'A playable mini-game inside this VYNE preview.',
    `<div class="game-stage" id="stage">
      ${modeBar}
      <div id="gameMount"></div>
      <div class="game-controls">
        <button class="btn secondary" data-page="arcade">← Back to Arcade</button>
      </div>
    </div>`
  );

  let m=document.getElementById('gameMount');

  (function(){
    const stageEl = document.getElementById('stage');
    if (!stageEl) return;
    stageEl.addEventListener('click', ev => {
      const b = ev.target.closest && ev.target.closest('[data-duel-kind]');
      if (!b) return;
      ev.preventDefault();
      duelGame(m, b.dataset.duelKind);
    });
  })();

  if(type==='snake')snakeGame(m);
  else if(type==='2048')game2048(m);
  else if(type==='memory')memoryGame(m);
  else if(type==='word')wordGame(m);
  else if(type==='pong')pongGame(m);
  else if(type==='invaders')invadersGame(m);
  else if(type==='blocks')blocksGame(m);
  else if(type==='dash')dashGame(m);
  else if(type==='breakout')breakoutGame(m);
  else if(type==='bird')birdGame(m);
  else if(type==='chess'&&typeof chessGame==='function')chessGame(m);
  else if(type==='sudoku'&&typeof sudokuGame==='function')sudokuGame(m);
  else if(type==='racing'&&typeof racingGame==='function')racingGame(m);
  else if(type==='astro'&&typeof astroGame==='function')astroGame(m);
  else{
    m.innerHTML=`
      <div class="stat">Coming next</div>
      <p class="muted">
        This game is in the planned Arcade lineup.
        The first playable set is Snake, 2048, Memory and Word Challenge.
      </p>
    `;
  }
}

/* SNAKE */

function snakeGame(m){
  m.innerHTML=`
    <p>Use arrow keys or the buttons. Eat the mint dots.</p>

    <canvas id="snakeCanvas" width="360" height="360"></canvas>

    <div class="game-controls">
      <button class="btn secondary" data-dir="up">↑</button>
      <button class="btn secondary" data-dir="left">←</button>
      <button class="btn secondary" data-dir="down">↓</button>
      <button class="btn secondary" data-dir="right">→</button>
      <button class="btn" id="snakeRestart">Restart</button>
    </div>

    <p id="snakeScore">Score: 0</p>
  `;

  let c=document.getElementById('snakeCanvas');
  let ctx=c.getContext('2d');

  let dir='right',next='right',body,food,score,alive;

  function reset(){
    body=[
      {x:8,y:8},
      {x:7,y:8},
      {x:6,y:8}
    ];

    food={x:13,y:8};
    score=0;
    alive=true;
    dir=next='right';
    draw();
  }

  function draw(){
    ctx.fillStyle='#0c1d2b';
    ctx.fillRect(0,0,360,360);

    ctx.fillStyle='#76e3c0';
    ctx.fillRect(food.x*18,food.y*18,16,16);

    body.forEach((p,i)=>{
      ctx.fillStyle=i?'#3c9b82':'#b1f5df';
      ctx.fillRect(p.x*18,p.y*18,16,16);
    });

    const scoreEl=document.getElementById('snakeScore');

    if(scoreEl){
      scoreEl.textContent='Score: '+score;
    }
  }

  function tick(){
    if(!alive)return;

    dir=next;

    let h={...body[0]};

    if(dir==='right')h.x++;
    if(dir==='left')h.x--;
    if(dir==='up')h.y--;
    if(dir==='down')h.y++;

    if(
      h.x<0||
      h.y<0||
      h.x>=20||
      h.y>=20||
      body.some(p=>p.x===h.x&&p.y===h.y)
    ){
      alive=false;
      record('Snake',score);

      const scoreEl=document.getElementById('snakeScore');

      if(scoreEl){
        scoreEl.textContent='Game over · Score: '+score;
      }

      return;
    }

    body.unshift(h);

    if(h.x===food.x&&h.y===food.y){
      score+=10;

      do{
        food={
          x:Math.floor(Math.random()*20),
          y:Math.floor(Math.random()*20)
        };
      }while(body.some(p=>p.x===food.x&&p.y===food.y));

    }else{
      body.pop();
    }

    draw();
  }

  function set(d){
    const opposite={
      up:'down',
      down:'up',
      left:'right',
      right:'left'
    };

    if(d!==opposite[dir]){
      next=d;
    }
  }

  function key(e){
    const d={
      ArrowUp:'up',
      ArrowDown:'down',
      ArrowLeft:'left',
      ArrowRight:'right'
    }[e.key];

    if(d&&document.getElementById('snakeCanvas')){
      e.preventDefault();
      set(d);
    }
  }

  function click(e){
    const b=e.target.closest('[data-dir]');

    if(b)set(b.dataset.dir);

    if(e.target.id==='snakeRestart'){
      clearInterval(snakeTimer);
      reset();
      snakeTimer=setInterval(tick,130);
    }
  }

  reset();

  snakeTimer=setInterval(tick,130);

  document.addEventListener('keydown',key);
  m.addEventListener('click',click);

  const cleanup=()=>{
    document.removeEventListener('keydown',key);
    m.removeEventListener('click',click);
  };

  const observer=new MutationObserver(()=>{
    if(!document.getElementById('snakeCanvas')){
      cleanup();
      observer.disconnect();
    }
  });

  observer.observe(document.body,{
    childList:true,
    subtree:true
  });
}

/* 2048 */

function game2048(m){
  let b=Array(16).fill(0);
  b[5]=2;
  b[10]=2;

  let score=0;

  m.innerHTML=`
    <p>Use arrow keys or swipe to combine matching tiles.</p>

    <div id="board" style="
      display:grid;
      grid-template-columns:repeat(4,1fr);
      gap:7px;
      max-width:340px;
      margin:15px auto
    "></div>

    <p id="s2048">Score: 0</p>

    <button class="btn" id="new2048">New game</button>
  `;

  function add(){
    let e=b.map((v,i)=>v?null:i).filter(v=>v!==null);

    if(e.length){
      b[e[Math.floor(Math.random()*e.length)]]=Math.random()<.9?2:4;
    }
  }

  function draw(){
    document.getElementById('board').innerHTML=b.map(v=>`
      <div style="
        height:72px;
        border-radius:9px;
        background:${v?'#1b4a43':'#14283b'};
        display:grid;
        place-items:center;
        font:700 20px 'Space Grotesk';
        color:#dfffee
      ">${v||''}</div>
    `).join('');

    document.getElementById('s2048').textContent='Score: '+score;
  }

  function move(d){
    let old=b.join(',');

    for(let n=0;n<4;n++){
      let ids=Array.from({length:4},(_,i)=>
        d==='left'?n*4+i:
        d==='right'?n*4+3-i:
        d==='up'?i*4+n:
        (3-i)*4+n
      );

      let vals=ids.map(i=>b[i]).filter(Boolean);
      let out=[];

      for(let i=0;i<vals.length;i++){
        if(vals[i]===vals[i+1]){
          out.push(vals[i]*2);
          score+=vals[i]*2;
          i++;
        }else{
          out.push(vals[i]);
        }
      }

      while(out.length<4)out.push(0);

      ids.forEach((id,i)=>b[id]=out[i]);
    }

    if(old!==b.join(',')){
      add();
      draw();

      if(!b.includes(0)){
        record('2048',score);
      }
    }
  }

  function onKey(e){
    if(!document.getElementById('board'))return;

    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();

      move({
        ArrowLeft:'left',
        ArrowRight:'right',
        ArrowUp:'up',
        ArrowDown:'down'
      }[e.key]);
    }
  }

  document.addEventListener('keydown',onKey);

  document.getElementById('new2048').onclick=()=>{
    b=Array(16).fill(0);
    score=0;
    add();
    add();
    draw();
  };

  add();
  draw();
}

/* MEMORY */

function memoryGame(m){
  let vals=['✦','◈','●','▲','☾','⌘','✧','⬡'];

  let deck=[...vals,...vals].sort(()=>Math.random()-.5);
  let open=[],matched=[],moves=0;

  m.innerHTML=`
    <p>Find all matching pairs.</p>

    <div id="mem" style="
      display:grid;
      grid-template-columns:repeat(4,1fr);
      gap:8px;
      max-width:360px;
      margin:15px auto
    "></div>

    <p id="memScore">Moves: 0</p>
  `;

  function draw(){
    document.getElementById('mem').innerHTML=deck.map((v,i)=>`
      <button
        data-card="${i}"
        style="
          height:65px;
          border:1px solid #294158;
          border-radius:10px;
          background:${matched.includes(i)?'#16463d':'#14283b'};
          font-size:23px;
          color:#c5f8e6
        "
      >${matched.includes(i)||open.includes(i)?v:'?'}</button>
    `).join('');

    document.getElementById('memScore').textContent=
      'Moves: '+moves+' · Pairs: '+matched.length/2;
  }

  m.onclick=e=>{
    let i=Number(e.target.dataset.card);

    if(
      !Number.isInteger(i)||
      open.length===2||
      open.includes(i)||
      matched.includes(i)
    )return;

    open.push(i);

    if(open.length===2){
      moves++;

      if(deck[open[0]]===deck[open[1]]){
        matched.push(...open);
        open=[];

        if(matched.length===16){
          record('Memory',Math.max(0,100-moves));
        }

      }else{
        let pair=[...open];

        setTimeout(()=>{
          open=open.filter(x=>!pair.includes(x));

          if(document.getElementById('mem')){
            draw();
          }
        },650);
      }
    }

    draw();
  };

  draw();
}

/* WORD CHALLENGE */

function wordGame(m){
  let words=['VYNE','MINT','FOCUS','STUDY','ARCADE'];

  let word=words[Math.floor(Math.random()*words.length)];
  let tries=0;

  m.innerHTML=`
    <p>Guess the secret word. Hint: it belongs in your digital world.</p>

    <div class="row">
      <input class="input" id="guess" maxlength="5" placeholder="5-letter word">
      <button class="btn" id="guessBtn" style="flex:0 0 auto">Check</button>
    </div>

    <div id="guesses" style="margin-top:15px"></div>
  `;

  document.getElementById('guessBtn').onclick=()=>{
    let v=document.getElementById('guess').value.toUpperCase();

    if(v.length!==word.length){
      notify('Enter a 5-letter word');
      return;
    }

    tries++;

    let line=[...v].map((c,i)=>
      c===word[i]?'🟩':
      word.includes(c)?'🟨':
      '⬛'
    ).join(' ');

    document.getElementById('guesses').innerHTML+=`
      <div class="feature-row">${line}</div>
    `;

    document.getElementById('guess').value='';

    if(v===word){
      notify('Correct!');
      record('Word Challenge',Math.max(10,60-tries*10));
    }else if(tries>=6){
      notify('The word was '+word);
    }
  };
}

/* START VYNE */

initAuth();
