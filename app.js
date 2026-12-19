const content=document.getElementById('content'), crumb=document.getElementById('crumb'), toast=document.getElementById('toast');
const titles={home:'Overview',profile:'Profiel',ai:'AI Chat',voice:'AI Voice',study:'Study',summary:'Summary Dropper',notes:'Notes',tasks:'Tasks',calendar:'Calendar',focus:'Focus',music:'Music',social:'Friends & chats',groups:'Groups',arcade:'Arcade',leaderboard:'Leaderboards',dropzone:'Dropzone',files:'Files',spaces:'Spaces',command:'Command Center',settings:'Settings',wrapped:'Wrapped'};
let current='home', snakeTimer=null, snake=null;

/* ---------- slimme taken: datumlabels ---------- */
function taskDueInfo(due){
  if(!due) return null;
  const d=new Date(String(due)+'T12:00:00');
  if(isNaN(d.getTime())) return null;
  const n=new Date();
  const a=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  const b=new Date(n.getFullYear(),n.getMonth(),n.getDate());
  const diff=Math.round((a-b)/86400000);
  let label;
  if(diff===0) label='Vandaag';
  else if(diff===1) label='Morgen';
  else if(diff===2) label='Overmorgen';
  else if(diff===-1) label='Gisteren';
  else label=d.toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'short'});
  return {label:label,diff:diff,late:diff<0};
}
function taskDueChip(t){
  const info=taskDueInfo(t&&t.due);
  if(!info) return '';
  const late=info.late&&!t.done;
  const col=late?'#f2cf6b':'#76e3c0';
  const bor=late?'rgba(242,207,107,.55)':'rgba(118,227,192,.35)';
  const bg=late?'rgba(242,207,107,.10)':'rgba(118,227,192,.08)';
  return `<span style="margin-left:auto;flex:0 0 auto;font-size:11px;line-height:1;padding:4px 8px;border-radius:999px;border:1px solid ${bor};color:${col};background:${bg};white-space:nowrap">${esc(info.label)}</span>`;
}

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
  content.innerHTML=`<div class="hero"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div><div class="date-chip">✦ &nbsp; YOUR DIGITAL WORLD</div></div>${body}`;
}

function card(title,desc,span='span-4',extra=''){
  return `<div class="card ${span}"><h2>${title}</h2>${desc?`<p>${desc}</p>`:''}${extra}</div>`;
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
      logout.textContent='Uitloggen';

      logout.addEventListener('click',async()=>{
        const {error}=await supabaseClient.auth.signOut();

        if(error){
          notify(error.message);
          return;
        }

        currentUser=null;
        if(typeof stopMsgWatch==='function') stopMsgWatch();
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
  if(page!=='focus'){ focusMixOpen=false; document.body.classList.remove('focus-mix-open'); try{ focusMixStopAll(); }catch(e){} }
  try{ document.body.classList.remove('vyne-focus'); var fbtn=document.getElementById('startTimer'); if(fbtn) fbtn.textContent='Start focus'; }catch(e){}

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

    const openTasks=saved('tasks',[]).filter(t=>!t.done).slice(0,4);
    const displayName=currentProfile?.username||currentUser?.user_metadata?.username||currentUser?.email?.split('@')[0]||'VYNE';
    let studyDecks=[],studyTotal=0,studyLearned=0,studyWeak=0;
    try{
      if(typeof srsDecks==='function'){
        studyDecks=srsDecks();
        studyDecks.forEach(d=>{
          const st=typeof srsStats==='function'?srsStats(d):{total:0,learned:0,weak:0};
          studyTotal+=st.total||0;
          studyLearned+=st.learned||0;
          studyWeak+=st.weak||0;
        });
      }
    }catch(e){}
    const studyPct=studyTotal?Math.round(studyLearned/studyTotal*100):0;
    const nowHour=new Date().getHours();
    const greet=nowHour<12?'Goedemorgen':nowHour<18?'Goedemiddag':'Goedenavond';
    const arcadeCount=saved('scores',[]).length;

    shell(
      'VYNE',
      'Overview',
      '',
      `<div class="home-capsule">

        <div class="home-top-row">
        <button class="home-greet" data-page="profile">
          <span class="greet-ic"><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='M20 4c-8 0-14 4-14 11a5 5 0 0 0 5 5c7 0 9-7 9-16Z'/><path d='M4 21c2-5 5-8 10-10'/></svg></span>
          <span class="greet-txt"><strong>${greet}, ${esc(displayName)}</strong><span>${studyTotal ? studyPct+'% van je kaarten geleerd' : 'Start je eerste study-lijst'}</span></span>
          <span class="greet-go">→</span>
        </button>
        <button class="home-focus-pill" id="startFocusCapsule" aria-label="Start Focus capsule"><span class="focus-pill-ic"><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><circle cx='12' cy='13' r='8'/><path d='M12 9v4l2.6 1.6'/><path d='M9 2h6'/></svg></span><span class="focus-pill-txt"><strong>Focus</strong><small>25:00</small></span></button>
        </div>

        <div class="home-two">

          <section class="card home-study">
            <div class="home-card-head"><h2>Study</h2><span class="home-tag">${studyPct}%</span></div>
            <div class="study-ring-wrap">
              <div class="study-ring" style="--p:${studyPct}">
                <div class="study-ring-in"><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'><path d='m2 10 10-5 10 5-10 5-10-5Z'/><path d='M6 12.2V17c2.8 2.1 9.2 2.1 12 0v-4.8'/><path d='M22 10v5'/></svg></div>
              </div>
            </div>
            <div class="study-ring-line"><i style="width:${studyPct}%"></i></div>
            <p class="home-note">${studyTotal ? studyLearned+' van '+studyTotal+' kaarten geleerd' : 'Nog geen lijsten — maak er een aan.'}</p>
            <button class="btn home-wide-btn" data-page="study"><span>Naar Study</span><span>→</span></button>
          </section>

          <section class="card home-tasks">
            <div class="home-card-head"><h2>Tasks</h2><span class="home-tag">${openTasks.length}</span></div>
            <div class="home-task-list">
              ${openTasks.length ? openTasks.map(t=>`<button class="home-task" data-page="tasks"><span class="home-check"></span><span class="home-task-text">${esc(t.text)}</span><span class="home-chev">›</span></button>`).join('') : `<div class="home-empty"><span class="home-check done">✓</span><span>Geen open taken</span></div>`}
            </div>
            <button class="home-link" data-page="tasks"><span>Alle taken</span><span>→</span></button>
          </section>

        </div>

        <section class="card home-arcade">
          <div class="home-card-head"><h2>Arcade</h2><button class="home-link" data-page="arcade"><span>${arcadeCount ? arcadeCount+' potjes' : 'Open Arcade'}</span><span>→</span></button></div>
          <div class="arc-row">
            <button class="arc-btn" data-page="arcade" aria-label="Games"><span class="arc-ic"><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'><path d='M7 8h10a5 5 0 0 1 4.6 6.9l-1.2 3a2.5 2.5 0 0 1-4.4.6L14.5 16h-5L8 18.5a2.5 2.5 0 0 1-4.4-.6l-1.2-3A5 5 0 0 1 7 8Z'/><path d='M8 11v4M6 13h4'/><circle cx='16' cy='12' r='.7' fill='currentColor'/><circle cx='18' cy='14' r='.7' fill='currentColor'/></svg></span><span>Games</span></button>
            <button class="arc-btn" data-page="arcade" aria-label="Puzzels"><span class="arc-ic"><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'><path d='M9 4a2 2 0 1 1 4 0v2h3a2 2 0 0 1 2 2v3h-2a2 2 0 1 0 0 4h2v3a2 2 0 0 1-2 2h-3v-2a2 2 0 1 0-4 0v2H6a2 2 0 0 1-2-2v-3h2a2 2 0 1 0 0-4H4V8a2 2 0 0 1 2-2h3V4Z'/></svg></span><span>Puzzels</span></button>
            <button class="arc-btn" data-page="arcade" aria-label="Records"><span class="arc-ic"><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'><circle cx='12' cy='12' r='8'/><circle cx='12' cy='12' r='4'/><circle cx='12' cy='12' r='1' fill='currentColor'/></svg></span><span>Records</span></button>
          </div>
        </section>

        ${typeof vqHomeCard==='function'?vqHomeCard():''}
      </div>`
    );
  }else if(page==='wrapped'){

    if(typeof vqWrappedPage==='function') vqWrappedPage();

  }else if(page==='profile'){

    renderProfile();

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
        <input class="input" id="gameSearch" placeholder="Zoek een game...">
        <button class="btn" data-page="versus" style="flex:0 0 auto">Samen spelen</button>
      </div>
      <div class="game-grid" id="gameGrid">${gameCards()}</div>
      ${typeof achSectionHTML==='function'?achSectionHTML():''}`
    );

  }else if(page==='leaderboard'){

    let allScores=saved('scores',[]).slice().sort((a,b)=>b.score-a.score);
    let scores=allScores.slice(0,10);
    const lbName=currentProfile?.username||currentUser?.user_metadata?.username||currentUser?.email?.split('@')[0]||'VYNE';

    shell(
      'VYNE / ARCADE',
      'Leaderboards',
      '',
      `<div class="card">
        <h2>Top 10 all time</h2>
        <p class="muted" style="margin-bottom:12px">De 10 hoogste scores ooit.</p>
        ${scores.length
          ?scores.map((s,i)=>`
            <div class="feature-row">
              <div>
                <strong>#${i+1} ${esc(s.game)}</strong>
                <small>@${esc(lbName)}</small>
              </div>
              <span class="arrow">${esc(s.score)} pts</span>
            </div>
          `).join('')
          :'<div class="empty">Nog geen scores. Speel een potje.</div>'
        }
      </div>`
    );

  }else if(page==='notes'){

    let notes=saved('notes',[]);

    shell(
      'VYNE / PRODUCTIVITY',
      'Notes',
      'Je notities synchroniseren met je account.',
      `<div class="grid">

        <div class="card span-8">
          <input class="input" id="noteTitle" placeholder="Titel">
          <textarea id="noteBody" placeholder="Typ iets..."></textarea>
          <div class="actions">
            <button class="btn" id="saveNote">Opslaan</button>
          </div>
        </div>

        <div class="card span-4">
          <h2>Mijn notities</h2>
          ${notes.length
            ?notes.map((n,i)=>`
              <div class="feature-row note-row">
                <div class="note-main">
                  <strong>${esc(n.title)}</strong>
                  <small>${esc((n.body||'').slice(0,55))}</small>
                </div>
                <button type="button" class="row-del" data-note-del="${i}" aria-label="Notitie verwijderen" title="Notitie verwijderen">Verwijder</button>
              </div>
            `).join('')
            :'<div class="empty">Nog geen notities.</div>'
          }
        </div>

      </div>`
    );

  }else if(page==='tasks'){

    let tasks=saved('tasks',[]);

    shell(
      'VYNE / PRODUCTIVITY',
      'Tasks',
      'Je taken synchroniseren met je account.',
      `<div class="card">
        <div class="row">
          <input class="input" id="taskInput" placeholder="Nieuwe taak...">
          <input class="input" id="taskDue" type="date" aria-label="Datum" style="flex:0 0 auto;width:auto;max-width:150px;color-scheme:dark">
          <button class="btn" id="addTask" style="flex:0 0 auto">Toevoegen</button>
        </div>

        <div id="taskList">
          ${tasks.map((t,i)=>`
            <div class="task ${t.done?'done':''}">
              <input type="checkbox" id="taskCheck${i}" data-task="${i}" ${t.done?'checked':''}>
              <label class="task-main" for="taskCheck${i}"><span>${esc(t.text)}</span>${taskDueChip(t)}</label>
              <button type="button" class="row-del" data-task-del="${i}" aria-label="Taak verwijderen" title="Taak verwijderen">Verwijder</button>
            </div>
          `).join('')||'<div class="empty">Nog geen taken.</div>'}
        </div>
      </div>`
    );

  }else if(page==='summary'){

    shell(
      'VYNE / STUDY',
      'Summary Dropper',
      '',
      `<div class="card">
        <textarea id="summaryText" placeholder="Plak je samenvatting hier..." style="min-height:200px"></textarea>
        <div class="actions">
          <button class="btn" id="makeQuestions">Maak oefenvragen</button>
        </div>
        <div id="summaryOutput" style="margin-top:16px"></div>
      </div>`
    );

  }else if(page==='focus'){

    shell(
      'VYNE / PRODUCTIVITY',
      'Focus mode',
      '',
      `<div class="focus-capsule">
        <div class="focus-ring" id="focusRing" style="--p:100">
          <div class="focus-ring-in">
            <div class="focus-kicker">FOCUS</div>
            <div class="focus-time" id="timer">25:00</div>
            <div class="focus-sub" id="focusSub">25 min stilte</div>
          </div>
        </div>
        <div class="focus-durations" id="focusDurations">
          <button type="button" class="focus-duration active" data-focus-min="25">25 min</button>
          <button type="button" class="focus-duration" data-focus-min="15">15 min</button>
          <button type="button" class="focus-duration" data-focus-min="5">5 min</button>
        </div>
        <div class="focus-mixwrap">
          <button type="button" class="focus-mix-toggle" id="focusMixToggle" aria-expanded="false">
            <span class="focus-mix-dot"></span><span>Geluid mengen</span><b id="focusMixCount">uit</b>
          </button>
          <div class="focus-mix" id="focusMix" hidden>
            <div class="focus-mix-head">
              <span class="focus-mix-title">AMBIENT CHAOS</span>
              <button type="button" class="focus-mix-clear" id="focusMixClear">Alles uit</button>
            </div>
            <div class="focus-mix-list" id="focusMixList"></div>
            <p class="focus-mix-hint">Schuif om te mengen. Elk geluid heeft zijn eigen volume en blijft spelen tijdens je focus.</p>
          </div>
        </div>
        <div class="focus-actions">
          <button class="btn focus-start" id="startTimer">Start focus</button>
          <button class="btn secondary" id="resetTimer">Reset</button>
        </div>
        <p class="focus-note">Eén tik, alleen jij en de klok.</p>
      </div>`
    );
    try{focusRender();}catch(e){}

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

  }else if(page==='settings'){

    renderSettings();

  }else{

    shell(
      'VYNE / WORKSPACE',
      titles[page]||'Workspace',
      '',
      `<div class="card">
        <div class="empty">
          Nog niets hier.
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
    ['Word Challenge','Raad het 5-letterwoord in 6 beurten','Aa','word'],
    ['Breakout','Breek alle blokken','▤','breakout'],
    ['VYNE Bird','Fladder door de buizen','◆','bird'],
    ['Schaak','Tegen de computer','♞','chess'],
    ['Sudoku','Lossen op drie niveaus','9','sudoku'],
    ['VYNE Racing','Ontwijk het verkeer','\ud83c\udfce','racing'],
    ['Astro Run','Vlieg door de astero\u00efden','\ud83d\ude80','astro'],
    ['VYNE Penalty Cup','5 strafschoppen, mik op je hoek','\u26bd','penalty']
  ].map(g=>`
    <div class="card game-card" data-name="${g[0].toLowerCase()}">
      <div class="game-art">${g[2]}</div>
      <div class="game-info">
        <h3>${g[0]}</h3>
        <p>${g[1]}</p>
        <button class="btn secondary" data-game="${g[3]}">Speel ↗</button>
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

function renderProfile(){
  const p=(typeof currentProfile!=='undefined'&&currentProfile)?currentProfile:{};
  const email=(typeof currentUser!=='undefined'&&currentUser&&currentUser.email)||'';
  const name=p.username||(typeof currentUser!=='undefined'&&currentUser&&currentUser.user_metadata&&currentUser.user_metadata.username)||(email?email.split('@')[0]:'')||'VYNE';
  const role=p.role||'member';
  const roleText=role==='founder'?'FOUNDER':role==='cofounder'?'CO-FOUNDER':'MEMBER';
  const roleCol=role==='founder'?'#f2cf6b':role==='cofounder'?'#cfd8e3':'#8aa2b3';
  const avatar=p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="" style="width:100%;height:100%;object-fit:cover;display:block">':esc(String(name).charAt(0).toUpperCase());
  const st=typeof achState==='function'?achState():{unlocked:{},games:0,played:[],study:0};
  const achList=typeof ACH_LIST!=='undefined'?ACH_LIST:[];
  const unlocked=Object.keys(st.unlocked||{}).length;
  const scores=saved('scores',[]);
  const tasks=saved('tasks',[]);
  const notes=saved('notes',[]);
  const doneTasks=tasks.filter(function(t){return t.done;}).length;
  const xp=(st.games||0)*10+(st.study||0)*2+doneTasks*15+notes.length*10+unlocked*25+(typeof vqXP==='function'?vqXP():0);
  const lvl=Math.floor(xp/100)+1;
  const toNext=xp%100;
  const joined=p.created_at?new Date(p.created_at).toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'}):'';
  const badges=achList.map(function(a){
    const on=!!(st.unlocked&&st.unlocked[a.id]);
    return '<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid '+(on?'rgba(118,227,192,.5)':'var(--line)')+';border-radius:14px;background:'+(on?'rgba(118,227,192,.08)':'rgba(255,255,255,.02)')+';opacity:'+(on?'1':'.55')+'">'+
      '<div style="width:38px;height:38px;border-radius:11px;display:grid;place-items:center;font-size:18px;background:'+(on?'rgba(118,227,192,.18)':'rgba(255,255,255,.05)')+';color:'+(on?'#76e3c0':'#8294a8')+'">'+a.icon+'</div>'+
      '<div style="min-width:0"><strong style="display:block;font-size:13px">'+esc(a.name)+'</strong><small class="muted" style="font-size:11px">'+esc(a.desc)+'</small></div>'+
      '<span style="margin-left:auto;font-size:10px;font-weight:800;letter-spacing:1px;color:'+(on?'#76e3c0':'#8294a8')+'">'+(on?'VRIJ':'LOCKED')+'</span></div>';
  }).join('');
  const best={};
  scores.forEach(function(s){const g=String(s.game||'Onbekend');if(!(g in best)||Number(s.score)>Number(best[g]))best[g]=Number(s.score);});
  const bestRows=Object.keys(best).sort(function(a,b){return best[b]-best[a];}).slice(0,5).map(function(g){return '<div class="feature-row"><strong>'+esc(g)+'</strong><span class="arrow">'+esc(best[g])+'</span></div>';}).join('');
  const roleBadge='<span style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:1.5px;color:'+roleCol+';border:1px solid '+roleCol+'66;background:'+roleCol+'14">'+roleText+'</span>';
  const stat=function(label,val,sub){return '<div style="padding:14px;border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.02)"><div class="eyebrow">'+label+'</div><div class="stat" style="font-size:28px;margin:4px 0">'+val+'</div><small class="muted">'+sub+'</small></div>';};
  shell('VYNE / PROFIEL','Profiel','',
    '<div class="grid">'+
      '<div class="card span-8" style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">'+
        '<div class="avatar" style="width:84px;height:84px;font-size:32px;border-radius:24px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex:0 0 auto">'+avatar+'</div>'+
        '<div style="flex:1;min-width:180px">'+
          '<div class="eyebrow">'+roleText+'</div>'+
          '<h2 style="margin:6px 0 4px">@'+esc(name)+'</h2>'+
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+roleBadge+(email?'<span class="muted" style="font-size:12px">'+esc(email)+'</span>':'')+'</div>'+
          (joined?'<p class="muted" style="font-size:12px;margin-top:8px">Lid sinds '+esc(joined)+'</p>':'')+
        '</div>'+
        '<div class="actions" style="margin:0"><button class="btn secondary" data-page="settings">Bewerken</button></div>'+
      '</div>'+
      '<div class="card span-4" style="display:flex;flex-direction:column;justify-content:center">'+
        '<div class="eyebrow">LEVEL '+lvl+'</div>'+
        '<div style="font-size:30px;font-weight:800;line-height:1.1">'+xp+' XP</div>'+
        '<div style="height:8px;border-radius:99px;background:rgba(255,255,255,.07);margin:12px 0 6px;overflow:hidden"><div style="height:100%;width:'+toNext+'%;background:#76e3c0;border-radius:99px"></div></div>'+
        '<small class="muted">'+(100-toNext)+' XP tot level '+(lvl+1)+'</small>'+
      '</div>'+
      '<div class="card span-12" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px">'+
        stat('BADGES',unlocked+'/'+achList.length,'vrijgespeeld')+
        stat('GAMES',st.games||0,'gespeeld')+
        stat('STUDY',st.study||0,'kaarten goed')+
        stat('TAKEN',doneTasks,'afgevinkt')+(typeof vqStreak==='function'?stat('STREAK',vqStreak()+' d','op rij'):'')+
      '</div>'+
      '<div class="card span-12"><div class="section-title">Badges</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-top:12px">'+(badges||'<div class="empty">Nog geen badges.</div>')+'</div></div>'+
      '<div class="card span-12" style="border-color:rgba(242,207,107,.28);background:linear-gradient(135deg,rgba(242,207,107,.08),rgba(255,255,255,.02))"><div class="eyebrow" style="color:#f2cf6b">VYNE WRAPPED</div><h2>Je maand in cijfers</h2><p class="muted" style="font-size:12px">Bekijk je maandoverzicht en deel je kaart.</p><div class="actions"><button class="btn secondary" data-page="wrapped" style="border-color:rgba(242,207,107,.45);color:#f2cf6b">Open Wrapped</button></div></div>'+'<div class="card span-6"><div class="eyebrow">BESTE SCORES</div><h2 style="margin-bottom:8px">Highscores</h2>'+(bestRows||'<div class="empty">Nog geen scores. Speel een potje.</div>')+'<div class="actions"><button class="btn secondary" data-page="arcade">Naar Arcade</button></div></div>'+
      '<div class="card span-6"><div class="eyebrow">NOTITIES</div><h2>'+notes.length+' opgeslagen</h2><p class="muted" style="font-size:12px">Je notities, taken en games tellen mee voor je XP.</p><div class="actions"><button class="btn secondary" data-page="notes">Naar Notes</button></div></div>'+
    '</div>');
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
      title:title.value||'Zonder titel',
      body:body.value
    });

    store('notes',a);
    notify('Notitie opgeslagen');
    render('notes');
    return;
  }

  if(action.id==='addTask'){
    const input=document.getElementById('taskInput');
    const v=input?.value.trim();

    if(v){
      const a=saved('tasks',[]);
      const dueEl=document.getElementById('taskDue');
      const due=dueEl&&/^\d{4}-\d{2}-\d{2}$/.test(dueEl.value)?dueEl.value:'';
      const item={text:v,done:false};
      if(due) item.due=due;
      a.push(item);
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

  if(action.matches('[data-task-del]')){
    const a=saved('tasks',[]);
    const i=Number(action.dataset.taskDel);

    if(a[i]){
      a.splice(i,1);
      store('tasks',a);
      notify('Taak verwijderd');
      render('tasks');
    }

    return;
  }

  if(action.matches('[data-note-del]')){
    const a=saved('notes',[]);
    const i=Number(action.dataset.noteDel);

    if(a[i]){
      a.splice(i,1);
      store('notes',a);
      notify('Notitie verwijderd');
      render('notes');
    }

    return;
  }

  if(action.id==='makeQuestions'){
    const input=document.getElementById('summaryText');
    const out=document.getElementById('summaryOutput');
    if(!input||!out) return;

    const t=input.value.trim();
    if(!t){ notify('Plak eerst een samenvatting'); return; }

    out.innerHTML='<p class="muted">Vragen maken...</p>';

    const prompt='Maak 5 oefenvragen met korte antwoorden op basis van deze samenvatting. Gebruik alleen de stof hieronder. Antwoord in het Nederlands. Geef alleen geldige JSON terug in dit formaat: [{"vraag":"...","antwoord":"..."}].\n\nSAMENVATTING:\n'+t.slice(0,3500);

    (async () => {
      let list=[];
      try{
        const raw=await aiRequest([{ role:'user', content:prompt }]);
        const txt=String(raw).replace(/```json/g,'').replace(/```/g,'').trim();
        const a=txt.indexOf('['), b=txt.lastIndexOf(']');
        if(a>=0 && b>a) list=JSON.parse(txt.slice(a,b+1));
      }catch(err){
        out.innerHTML='<p class="muted">Vragen maken lukte niet: '+esc(err.message||'fout')+'</p>';
        return;
      }

      list=Array.isArray(list)?list.filter(x=>x&&x.vraag&&x.antwoord).slice(0,8):[];
      if(!list.length){
        out.innerHTML='<p class="muted">Geen vragen teruggekregen. Probeer het nog eens.</p>';
        return;
      }

      out.innerHTML='<div class="section-title">Oefenvragen</div>'+list.map((q,i)=>`
        <div class="card" style="margin-bottom:10px;padding:14px">
          <strong>${i+1}. ${esc(q.vraag)}</strong>
          <div class="muted sum-answer" hidden style="margin-top:8px">${esc(q.antwoord)}</div>
          <div class="actions" style="margin-top:8px"><button class="btn secondary" data-sum-toggle="${i}">Toon antwoord</button></div>
        </div>`).join('');

      out.querySelectorAll('[data-sum-toggle]').forEach(btn => {
        btn.onclick = () => {
          const ans = btn.closest('.card').querySelector('.sum-answer');
          if(!ans) return;
          ans.hidden = !ans.hidden;
          btn.textContent = ans.hidden ? 'Toon antwoord' : 'Verberg antwoord';
        };
      });
    })();

    return;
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

let focusInt=null,remain=1500, focusTotal=1500, focusStyleDone=false;
function focusStyle(){}
function focusFmt(sec){ return String(Math.floor(Math.max(0,sec)/60)).padStart(2,'0')+':'+String(Math.max(0,sec)%60).padStart(2,'0'); }
function focusRender(){
  var el=document.getElementById('timer');
  if(el) el.textContent=focusFmt(remain);
  var ring=document.getElementById('focusRing');
  if(ring) ring.style.setProperty('--p',String(focusTotal?Math.max(0,Math.min(100,remain/focusTotal*100)):100));
  var sub=document.getElementById('focusSub');
  if(sub) sub.textContent=focusInt?'Blijf erbij.':(Math.round(focusTotal/60)+' min stilte');
  document.querySelectorAll('[data-focus-min]').forEach(function(b){ b.classList.toggle('active', Number(b.dataset.focusMin)*60===focusTotal); });
  var sb=document.getElementById('startTimer');
  if(sb) sb.textContent=focusInt?'Stop':'Start focus';
  try{ focusMixSync(); }catch(e){}
}
function focusSetDuration(min){
  min=Number(min)||25;
  if(focusInt) return;
  focusTotal=min*60;
  remain=focusTotal;
  focusRender();
}
function focusStop(){
  if(focusInt){ clearInterval(focusInt); focusInt=null; }
  try{ focusMixStopAll(); }catch(e){}
  document.body.classList.remove('vyne-focus');
  focusRender();
}
function focusStart(){
  if(focusInt){ focusStop(); return; }
  focusStyle();
  if(remain<=0) remain=focusTotal;
  document.body.classList.add('vyne-focus');
  try{ focusMixPlayAll(); }catch(e){}
  focusRender();
  focusInt=setInterval(function(){
    remain--;
    focusRender();
    if(remain<=0){
      clearInterval(focusInt);
      focusInt=null;
      document.body.classList.remove('vyne-focus');
      try{ focusMixStopAll(); }catch(e){}
      focusRender();
      notify('Focus sessie klaar');
    }
  },1000);
}
function launchFocusCapsule(min){
  min=Number(min)||25;
  if(typeof current!=='undefined' && current!=='focus') render('focus');
  if(focusInt){ clearInterval(focusInt); focusInt=null; }
  document.body.classList.remove('vyne-focus');
  focusSetDuration(min);
  focusStart();
}
/* FOCUS SOUNDS - Ambient Chaos mixer, alles gemaakt in de browser */

let focusMix = { ctx:null, master:null, layers:{} };
let focusMixOpen = false;
let focusMixVols = null;
let focusMixSaveTimer = null;

const FOCUS_MIX_DEFS = [
  { id:'rain',   name:'Regen',      icon:'\ud83c\udf27', build:fmBuildRain },
  { id:'cafe',   name:'Café',       icon:'\u2615', build:fmBuildCafe },
  { id:'lofi',   name:'Lofi',       icon:'\ud83c\udfa7', build:fmBuildLofi },
  { id:'wind',   name:'Wind',       icon:'\ud83c\udf2c', build:fmBuildWind },
  { id:'waves',  name:'Golven',     icon:'\ud83c\udf0a', build:fmBuildWaves },
  { id:'forest', name:'Bos',        icon:'\ud83c\udf32', build:fmBuildForest },
  { id:'night',  name:'Nacht',      icon:'\ud83c\udf19', build:fmBuildNight },
  { id:'fire',   name:'Kampvuur',   icon:'\ud83d\udd25', build:fmBuildFire },
  { id:'train',  name:'Trein',      icon:'\ud83d\ude86', build:fmBuildTrain },
  { id:'bell',   name:'Klok',       icon:'\ud83d\udd14', build:fmBuildBell },
  { id:'thunder',name:'Onweer',     icon:'\u26c8', build:fmBuildThunder },
  { id:'ufo',    name:'Ufo',        icon:'\ud83d\udef8', build:fmBuildUfo },
  { id:'siren',  name:'Sirene',     icon:'\ud83d\udea8', build:fmBuildSiren },
  { id:'bees',   name:'Bijenkorf',  icon:'\ud83d\udc1d', build:fmBuildBees }
];

function focusMixVolumes(){
  if (focusMixVols) return focusMixVols;
  let v = null;
  try { v = saved('focus_mix', null); } catch(e){ v = null; }
  if (!v || typeof v !== 'object'){
    v = {};
    let old = 'off';
    try { old = saved('focus_sound', 'off'); } catch(e){}
    if (old === 'rain' || old === 'cafe' || old === 'lofi') v[old] = 55;
  }
  focusMixVols = v;
  return v;
}
function focusMixCtx(){
  if (!focusMix.ctx){
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    focusMix.ctx = new AC();
    focusMix.master = focusMix.ctx.createGain();
    focusMix.master.gain.value = 1;
    focusMix.master.connect(focusMix.ctx.destination);
  }
  if (focusMix.ctx.state === 'suspended'){ try{ focusMix.ctx.resume(); }catch(e){} }
  return focusMix.ctx;
}
function fmNoise(ctx, seconds, brown){
  const len = Math.floor(ctx.sampleRate * (seconds || 3));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++){
    const w = Math.random() * 2 - 1;
    if (brown){ last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    else d[i] = w;
  }
  return buf;
}
function fmLoop(ctx, buf, L){
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true; src.start();
  L.nodes.push(src);
  return src;
}
function fmLfo(ctx, freq, depth, param, L){
  const o = ctx.createOscillator();
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = depth;
  o.connect(g); g.connect(param); o.start();
  L.nodes.push(o, g);
  return o;
}
function focusMixTeardown(id, L){
  L = L || focusMix.layers[id];
  if (!L) return;
  if (L.stopTimer){ clearTimeout(L.stopTimer); L.stopTimer = null; }
  L.timers.forEach(function(t){ try{ clearInterval(t); }catch(e){} try{ clearTimeout(t); }catch(e){} });
  L.nodes.forEach(function(nd){ try{ if (nd.stop) nd.stop(); }catch(e){} try{ if (nd.disconnect) nd.disconnect(); }catch(e){} });
  try{ L.gain.disconnect(); }catch(e){}
  if (focusMix.layers[id] === L) delete focusMix.layers[id];
}
function focusMixSet(id, vol, preview){
  vol = Math.round(Number(vol) || 0);
  if (vol < 0) vol = 0;
  if (vol > 100) vol = 100;
  const old = focusMix.layers[id];
  if (vol <= 0){
    if (old && focusMix.ctx){
      try{ old.gain.gain.setTargetAtTime(0, focusMix.ctx.currentTime, 0.05); }catch(e){}
      if (old.stopTimer) clearTimeout(old.stopTimer);
      old.stopTimer = setTimeout(function(){ focusMixTeardown(id, old); }, 350);
    }
    return;
  }
  if (!preview && !focusMix.ctx) return;
  const ctx = focusMixCtx();
  if (!ctx) return;
  let L = old;
  if (L && L.stopTimer){ clearTimeout(L.stopTimer); L.stopTimer = null; }
  if (!L){
    const def = FOCUS_MIX_DEFS.filter(function(d){ return d.id === id; })[0];
    if (!def) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(focusMix.master);
    L = focusMix.layers[id] = { gain: gain, nodes: [], timers: [], stopTimer: null };
    try { def.build(ctx, gain, L); }
    catch(e){ focusMixTeardown(id, L); if (typeof notify === 'function') notify('Geluid kon niet starten'); return; }
  }
  try{ L.gain.gain.setTargetAtTime(vol / 100, ctx.currentTime, 0.08); }catch(e){ L.gain.gain.value = vol / 100; }
}
function focusMixPlayAll(){
  const vols = focusMixVolumes();
  Object.keys(vols).forEach(function(id){
    const v = Number(vols[id]) || 0;
    if (v > 0) focusMixSet(id, v, true);
  });
}
function focusMixStopAll(){
  Object.keys(focusMix.layers).forEach(function(id){ focusMixTeardown(id); });
}
function focusMixCount(){
  const vols = focusMixVolumes();
  let c = 0;
  Object.keys(vols).forEach(function(id){ if (Number(vols[id]) > 0) c++; });
  return c;
}
function focusMixCountUpdate(){
  const el = document.getElementById('focusMixCount');
  if (el){ const c = focusMixCount(); el.textContent = c ? c + ' aan' : 'uit'; }
}
function focusMixRowsHTML(){
  const vols = focusMixVolumes();
  return FOCUS_MIX_DEFS.map(function(d){
    let v = Number(vols[d.id]) || 0;
    if (v < 0) v = 0;
    if (v > 100) v = 100;
    return '<label class="focus-mix-row' + (v > 0 ? ' on' : '') + '" data-focus-mix-row="' + d.id + '">' +
      '<span class="focus-mix-name"><i>' + d.icon + '</i>' + d.name + '</span>' +
      '<input type="range" min="0" max="100" step="1" value="' + v + '" data-focus-layer="' + d.id + '" aria-label="' + d.name + ' volume">' +
      '<b class="focus-mix-val">' + v + '</b></label>';
  }).join('');
}
function focusMixSync(){
  const list = document.getElementById('focusMixList');
  if (!list){
    document.body.classList.remove('focus-mix-open');
    return;
  }
  if (!list.children.length) list.innerHTML = focusMixRowsHTML();
  focusMixCountUpdate();
  const mix = document.getElementById('focusMix');
  if (mix) mix.hidden = !focusMixOpen;
  const tg = document.getElementById('focusMixToggle');
  if (tg) tg.setAttribute('aria-expanded', focusMixOpen ? 'true' : 'false');
  document.body.classList.toggle('focus-mix-open', !!focusMixOpen && current === 'focus');
}
function focusMixToggle(){
  focusMixOpen = !focusMixOpen;
  focusMixSync();
  if (focusMixOpen){
    const mix = document.getElementById('focusMix');
    if (mix && mix.scrollIntoView){ try{ mix.scrollIntoView({ block:'nearest', behavior:'smooth' }); }catch(e){} }
  }
}
function focusMixClear(){
  const vols = focusMixVolumes();
  Object.keys(vols).forEach(function(id){ vols[id] = 0; });
  try{ store('focus_mix', vols); }catch(e){}
  focusMixStopAll();
  const list = document.getElementById('focusMixList');
  if (list){
    list.querySelectorAll('[data-focus-layer]').forEach(function(r){
      r.value = 0;
      const row = r.closest ? r.closest('[data-focus-mix-row]') : null;
      if (row){ row.classList.remove('on'); const b = row.querySelector('.focus-mix-val'); if (b) b.textContent = '0'; }
    });
  }
  focusMixCountUpdate();
}

/* geluidslagen */

function fmBuildRain(ctx, out, L){
  const trim = ctx.createGain(); trim.gain.value = 0.9; trim.connect(out);
  const hiss = fmLoop(ctx, fmNoise(ctx, 4, false), L);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = 0.4;
  const hg = ctx.createGain(); hg.gain.value = 0.14;
  hiss.connect(hp); hp.connect(lp); lp.connect(hg); hg.connect(trim);
  fmLfo(ctx, 0.09, 0.035, hg.gain, L);
  const low = fmLoop(ctx, fmNoise(ctx, 4, true), L);
  const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 520;
  const lg = ctx.createGain(); lg.gain.value = 0.5;
  low.connect(lp2); lp2.connect(lg); lg.connect(trim);
  fmLfo(ctx, 0.05, 0.18, lg.gain, L);
  const drop = function(){
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    const g = ctx.createGain();
    o.frequency.setValueAtTime(1200 + Math.random() * 1800, t);
    o.frequency.exponentialRampToValueAtTime(600, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(trim); o.start(t); o.stop(t + 0.14);
  };
  L.timers.push(setInterval(drop, 900));
}
function fmBuildCafe(ctx, out, L){
  const mur = fmLoop(ctx, fmNoise(ctx, 5, true), L);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
  const mg = ctx.createGain(); mg.gain.value = 0.38;
  mur.connect(bp); bp.connect(mg); mg.connect(out);
  fmLfo(ctx, 0.23, 140, bp.frequency, L);
  fmLfo(ctx, 0.11, 0.09, mg.gain, L);
  const air = fmLoop(ctx, fmNoise(ctx, 3, false), L);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
  const ag = ctx.createGain(); ag.gain.value = 0.022;
  air.connect(hp); hp.connect(ag); ag.connect(out);
  const clink = function(){
    const t = ctx.currentTime;
    const base = 1900 + Math.random() * 1700;
    [1, 2.41].forEach(function(mult, idx){
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = base * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(idx ? 0.012 : 0.03, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
    });
  };
  L.timers.push(setInterval(clink, 5200));
}
function fmMidi(n){ return 440 * Math.pow(2, (n - 69) / 12); }
function fmBuildLofi(ctx, out, L){
  const trim = ctx.createGain(); trim.gain.value = 0.9; trim.connect(out);
  const len = Math.floor(ctx.sampleRate * 6);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++){
    d[i] = Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.45 : (Math.random() * 2 - 1) * 0.008;
  }
  const cr = fmLoop(ctx, buf, L);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
  const cg = ctx.createGain(); cg.gain.value = 0.12;
  cr.connect(hp); hp.connect(cg); cg.connect(trim);
  const chords = [
    [50, 53, 57, 60, 64],
    [43, 47, 50, 53, 57],
    [48, 52, 55, 59, 62],
    [45, 48, 52, 55, 59]
  ];
  let ci = 0;
  const pad = function(){
    const t = ctx.currentTime;
    const chord = chords[ci % chords.length]; ci++;
    chord.forEach(function(note, idx){
      const o = ctx.createOscillator(); o.type = idx === 0 ? 'sine' : 'triangle';
      o.frequency.value = fmMidi(note);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = fmMidi(note) * 2.003;
      const g = ctx.createGain();
      const peak = idx === 0 ? 0.12 : 0.05;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.5);
      g.gain.setValueAtTime(peak, t + 2.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
      const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 1400; filt.Q.value = 0.3;
      const g2 = ctx.createGain(); g2.gain.value = 0.3;
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(filt); filt.connect(trim);
      o.start(t); o2.start(t); o.stop(t + 4.3); o2.stop(t + 4.3);
    });
    const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = fmMidi(chord[0] - 12);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(0.11, t + 0.4);
    bg.gain.setValueAtTime(0.11, t + 2.0);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
    b.connect(bg); bg.connect(trim); b.start(t); b.stop(t + 3.9);
  };
  pad();
  L.timers.push(setInterval(pad, 3000));
}
function fmBuildWind(ctx, out, L){
  const src = fmLoop(ctx, fmNoise(ctx, 5, true), L);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
  const g = ctx.createGain(); g.gain.value = 0.28;
  src.connect(bp); bp.connect(g); g.connect(out);
  fmLfo(ctx, 0.06, 180, bp.frequency, L);
  fmLfo(ctx, 0.11, 0.1, g.gain, L);
  const src2 = fmLoop(ctx, fmNoise(ctx, 4, false), L);
  const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 900; bp2.Q.value = 6;
  const g2 = ctx.createGain(); g2.gain.value = 0.06;
  src2.connect(bp2); bp2.connect(g2); g2.connect(out);
  fmLfo(ctx, 0.04, 350, bp2.frequency, L);
  fmLfo(ctx, 0.09, 0.03, g2.gain, L);
}
function fmBuildWaves(ctx, out, L){
  const low = fmLoop(ctx, fmNoise(ctx, 5, true), L);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 800;
  const g = ctx.createGain(); g.gain.value = 0.16;
  low.connect(lp); lp.connect(g); g.connect(out);
  fmLfo(ctx, 0.09, 0.11, g.gain, L);
  const surf = fmLoop(ctx, fmNoise(ctx, 4, false), L);
  const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 3200;
  const g2 = ctx.createGain(); g2.gain.value = 0.035;
  surf.connect(lp2); lp2.connect(g2); g2.connect(out);
  fmLfo(ctx, 0.09, 0.025, g2.gain, L);
}
function fmBuildForest(ctx, out, L){
  const leaf = fmLoop(ctx, fmNoise(ctx, 4, false), L);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
  const lg = ctx.createGain(); lg.gain.value = 0.028;
  leaf.connect(hp); hp.connect(lg); lg.connect(out);
  const breeze = fmLoop(ctx, fmNoise(ctx, 4, true), L);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
  const bg = ctx.createGain(); bg.gain.value = 0.1;
  breeze.connect(lp); lp.connect(bg); bg.connect(out);
  const chirp = function(){
    const t = ctx.currentTime;
    const notes = 1 + Math.floor(Math.random() * 3);
    for (let n = 0; n < notes; n++){
      const t0 = t + n * 0.095;
      const o = ctx.createOscillator(); o.type = 'sine';
      const base = 2200 + Math.random() * 1800;
      o.frequency.setValueAtTime(base, t0);
      o.frequency.exponentialRampToValueAtTime(base * (Math.random() < 0.5 ? 1.35 : 0.72), t0 + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.03, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.14);
    }
  };
  L.timers.push(setInterval(function(){ if (Math.random() < 0.7) chirp(); }, 700));
}
function fmBuildNight(ctx, out, L){
  const breeze = fmLoop(ctx, fmNoise(ctx, 4, true), L);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
  const bg = ctx.createGain(); bg.gain.value = 0.06;
  breeze.connect(lp); lp.connect(bg); bg.connect(out);
  for (let i = 0; i < 3; i++){
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 3900 + i * 470;
    const g = ctx.createGain(); g.gain.value = 0.0035;
    o.connect(g); g.connect(out); o.start();
    L.nodes.push(o, g);
    fmLfo(ctx, 34 + i * 6, 0.0035, g.gain, L);
  }
}
function fmBuildFire(ctx, out, L){
  const low = fmLoop(ctx, fmNoise(ctx, 4, true), L);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
  const lg = ctx.createGain(); lg.gain.value = 0.22;
  low.connect(lp); lp.connect(lg); lg.connect(out);
  fmLfo(ctx, 0.3, 0.05, lg.gain, L);
  const clen = Math.floor(ctx.sampleRate * 0.05);
  const crack = ctx.createBuffer(1, clen, ctx.sampleRate);
  const cd = crack.getChannelData(0);
  for (let i = 0; i < clen; i++) cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clen, 2);
  const pop = function(big){
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = crack; src.playbackRate.value = 0.6 + Math.random() * 1.6;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = big ? 300 : 700;
    const g = ctx.createGain();
    const amp = big ? 0.22 : 0.04 + Math.random() * 0.1;
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.12 : 0.04));
    src.connect(hp); hp.connect(g); g.connect(out); src.start(t); src.stop(t + 0.2);
  };
  L.timers.push(setInterval(function(){ pop(false); if (Math.random() < 0.08) pop(true); }, 110));
}
function fmBuildTrain(ctx, out, L){
  const low = fmLoop(ctx, fmNoise(ctx, 4, true), L);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const lg = ctx.createGain(); lg.gain.value = 0.28;
  low.connect(lp); lp.connect(lg); lg.connect(out);
  const clen = Math.floor(ctx.sampleRate * 0.05);
  const clackBuf = ctx.createBuffer(1, clen, ctx.sampleRate);
  const cd = clackBuf.getChannelData(0);
  for (let i = 0; i < clen; i++) cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clen, 1.5);
  const clack = function(amp){
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = clackBuf; src.playbackRate.value = 0.8 + Math.random() * 0.3;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 230; bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(bp); bp.connect(g); g.connect(out); src.start(t); src.stop(t + 0.12);
  };
  L.timers.push(setInterval(function(){
    clack(0.24);
    setTimeout(function(){ clack(0.17); }, 140);
  }, 850));
}
function fmBuildBell(ctx, out, L){
  const f = 220;
  const partials = [[1, 0.12], [2.01, 0.055], [2.42, 0.04], [3.03, 0.028], [4.15, 0.018]];
  const toll = function(){
    const t = ctx.currentTime;
    partials.forEach(function(p, i){
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * p[0];
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(p[1], t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5 - i * 0.3);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 4.7);
    });
  };
  toll();
  L.timers.push(setInterval(toll, 14000));
}
function fmBuildThunder(ctx, out, L){
  const buf = fmNoise(ctx, 4, true);
  const rumble = function(){
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = 0.8 + Math.random() * 0.3;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 120 + Math.random() * 60;
    const g = ctx.createGain();
    const dur = 3 + Math.random() * 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp); lp.connect(g); g.connect(out); src.start(t); src.stop(t + dur + 0.1);
  };
  rumble();
  L.timers.push(setInterval(rumble, 9000));
}
function fmBuildUfo(ctx, out, L){
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(out);
  const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 260;
  const g1 = ctx.createGain(); g1.gain.value = 0.05;
  o1.connect(g1); g1.connect(lp); o1.start();
  L.nodes.push(o1, g1);
  fmLfo(ctx, 0.45, 110, o1.frequency, L);
  fmLfo(ctx, 7, 0.025, g1.gain, L);
  const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 330;
  const g2 = ctx.createGain(); g2.gain.value = 0.018;
  o2.connect(g2); g2.connect(lp); o2.start();
  L.nodes.push(o2, g2);
  fmLfo(ctx, 0.27, 80, o2.frequency, L);
}
function fmBuildSiren(ctx, out, L){
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 560;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
  const g = ctx.createGain(); g.gain.value = 0.045;
  o.connect(lp); lp.connect(g); g.connect(out); o.start();
  L.nodes.push(o, g);
  fmLfo(ctx, 0.22, 180, o.frequency, L);
  fmLfo(ctx, 0.5, 0.012, g.gain, L);
}
function fmBuildBees(ctx, out, L){
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 155;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 2;
  const g = ctx.createGain(); g.gain.value = 0.05;
  o.connect(lp); lp.connect(g); g.connect(out); o.start();
  L.nodes.push(o, g);
  fmLfo(ctx, 3.1, 18, o.frequency, L);
  fmLfo(ctx, 11, 0.02, g.gain, L);
  const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 196;
  const g2 = ctx.createGain(); g2.gain.value = 0.022;
  o2.connect(g2); g2.connect(out); o2.start();
  L.nodes.push(o2, g2);
  fmLfo(ctx, 2.3, 14, o2.frequency, L);
}

document.addEventListener('input', function(e){
  const r = e.target;
  if (!r || !r.dataset || !r.dataset.focusLayer) return;
  const id = r.dataset.focusLayer;
  const vol = Math.round(Number(r.value) || 0);
  const vols = focusMixVolumes();
  vols[id] = vol;
  const row = r.closest ? r.closest('[data-focus-mix-row]') : null;
  if (row){
    row.classList.toggle('on', vol > 0);
    const b = row.querySelector('.focus-mix-val');
    if (b) b.textContent = String(vol);
  }
  focusMixSet(id, vol, true);
  focusMixCountUpdate();
  clearTimeout(focusMixSaveTimer);
  focusMixSaveTimer = setTimeout(function(){ try{ store('focus_mix', focusMixVolumes()); }catch(e){} }, 300);
});
document.addEventListener('change', function(e){
  const r = e.target;
  if (r && r.dataset && r.dataset.focusLayer){
    clearTimeout(focusMixSaveTimer);
    try{ store('focus_mix', focusMixVolumes()); }catch(e){}
  }
});

document.addEventListener('click',function(e){
  var target=e.target;
  var fmix=target.closest && target.closest('#focusMixToggle');
  if(fmix){ focusMixToggle(); return; }
  var fclear=target.closest && target.closest('#focusMixClear');
  if(fclear){ focusMixClear(); return; }
  if(target.closest && target.closest('#startFocusCapsule')){ launchFocusCapsule(25); return; }
  if(target.id==='startTimer'){ focusStart(); return; }
  if(target.id==='resetTimer'){
    if(focusInt){ clearInterval(focusInt); focusInt=null; }
    document.body.classList.remove('vyne-focus');
    try{ focusMixStopAll(); }catch(e){}
    focusTotal=1500; remain=1500; focusRender();
    return;
  }
  var dur=target.closest && target.closest('[data-focus-min]');
  if(dur){
    if(focusInt){ clearInterval(focusInt); focusInt=null; document.body.classList.remove('vyne-focus'); }
    focusSetDuration(Number(dur.dataset.focusMin));
    return;
  }
});
/* ARCADE */

function record(name,score){
  let a=saved('scores',[]);
  a.push({game:name,score});
  store('scores',a);
  notify('Score opgeslagen');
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
    astro:'Astro Run',
    penalty:'VYNE Penalty Cup'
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
    '',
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
  else if(type==='penalty'&&typeof penaltyGame==='function')penaltyGame(m);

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

/* WORD CHALLENGE - Wordle in het Nederlands */

let wordState = null;

function wordEvaluate(guess, answer){
  const res = ['gone','gone','gone','gone','gone'];
  const counts = {};
  for (let i = 0; i < 5; i++){ counts[answer.charAt(i)] = (counts[answer.charAt(i)] || 0) + 1; }
  for (let i = 0; i < 5; i++){
    if (guess.charAt(i) === answer.charAt(i)){ res[i] = 'good'; counts[guess.charAt(i)]--; }
  }
  for (let i = 0; i < 5; i++){
    const c = guess.charAt(i);
    if (res[i] !== 'good' && counts[c] > 0){ res[i] = 'close'; counts[c]--; }
  }
  return res;
}

function wordTrackKeys(st, guess, marks){
  st.keyBest = st.keyBest || {};
  const rank = { gone:1, close:2, good:3 };
  for (let i = 0; i < 5; i++){
    const c = guess.charAt(i);
    if (!st.keyBest[c] || rank[marks[i]] > rank[st.keyBest[c]]) st.keyBest[c] = marks[i];
  }
}

function wordRender(){
  const st = wordState;
  const grid = document.getElementById('wordGrid');
  if (!st || !grid) return;
  let html = '';
  for (let r = 0; r < 6; r++){
    const row = st.rows[r];
    let letters = '';
    if (row){ letters = row.guess; }
    else if (r === st.rows.length && !st.done){ letters = st.cur; }
    html += '<div class="word-row">';
    for (let c = 0; c < 5; c++){
      const ch = letters.charAt(c) || '';
      let cls = 'word-tile';
      if (ch) cls += ' filled';
      if (row && row.marks[c]) cls += ' ' + row.marks[c];
      if (!row && r === st.rows.length && ch) cls += ' pop';
      html += '<div class="' + cls + '">' + ch + '</div>';
    }
    html += '</div>';
  }
  grid.innerHTML = html;
  const keys = document.getElementById('wordKeys');
  if (keys){
    keys.querySelectorAll('[data-word-key]').forEach(function(b){
      const k = b.dataset.wordKey;
      b.classList.remove('good', 'close', 'gone');
      if (st.keyBest && st.keyBest[k]) b.classList.add(st.keyBest[k]);
    });
  }
  const msg = document.getElementById('wordMsg');
  if (msg){ msg.textContent = st.msg || ''; msg.className = 'word-msg' + (st.msgBad ? ' bad' : ''); }
  const nw = document.getElementById('wordNew');
  if (nw) nw.style.display = st.done ? 'inline-flex' : 'none';
}

function wordSubmit(){
  const st = wordState;
  if (!st || st.done) return;
  if (st.cur.length < 5){ st.msg = 'Vul 5 letters in.'; st.msgBad = true; wordRender(); return; }
  const guess = st.cur;
  const marks = wordEvaluate(guess, st.answer);
  st.rows.push({ guess: guess, marks: marks });
  st.cur = '';
  wordTrackKeys(st, guess, marks);
  if (guess === st.answer){
    st.done = true;
    const tries = st.rows.length;
    st.won = true;
    st.msg = tries === 1 ? 'Eerste poging, bazen!' : 'Goed! In ' + tries + ' beurten.';
    st.msgBad = false;
    wordRender();
    const score = Math.max(10, 60 - tries * 10);
    try{ record('Word Challenge', score); }catch(e){}
    if (typeof notify === 'function') notify('Goed! +' + score + ' punten');
  } else if (st.rows.length >= 6){
    st.done = true;
    st.won = false;
    st.msg = 'Helaas, het woord was ' + st.answer + '.';
    st.msgBad = true;
    wordRender();
    if (typeof notify === 'function') notify('Het woord was ' + st.answer);
  } else {
    st.msg = '';
    wordRender();
  }
}

function wordKey(key){
  const st = wordState;
  if (!st || st.done) return;
  if (key === 'ENTER'){ wordSubmit(); return; }
  if (key === 'BACK'){ st.cur = st.cur.slice(0, -1); st.msg = ''; st.msgBad = false; wordRender(); return; }
  if (key && key.length === 1 && /[A-Z]/.test(key) && st.cur.length < 5){
    st.cur += key; st.msg = ''; st.msgBad = false; wordRender();
  }
}

function wordKeyDown(e){
  const st = wordState;
  if (!st || !document.getElementById('wordGrid')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target && e.target.tagName ? e.target.tagName : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'Enter'){ e.preventDefault(); wordSubmit(); return; }
  if (e.key === 'Backspace'){ e.preventDefault(); wordKey('BACK'); return; }
  if (/^[a-zA-Z]$/.test(e.key)){ e.preventDefault(); wordKey(e.key.toUpperCase()); }
}
document.addEventListener('keydown', wordKeyDown);

function wordGame(m){
  const words = ["AARDE","APPEL","ACTIE","ALARM","ALLES","ANDER","ANGST","APART","ARMEN","AVOND","AUTOS","BANEN","BEREN","BEZET","BLOED","BLOEM","BOMEN","BONEN","BOTER","BRAND","BRIEF","BROEK","BROOD","BRUIN","BUREN","CHAOS","DADEL","DAGEN","DAKEN","DECOR","DEKEN","DELEN","DRAAD","DRANK","DROOM","DRUIF","DUVEN","DUWEN","EERST","EINDE","ENGEL","ENKEL","ERGER","FAKIR","FIETS","FLINK","FRUIT","GAVEN","GEBED","GELUK","GEVEL","GEZIN","GROEN","GROND","GROEP","GROOT","HAVEN","HELEN","HEMEL","HOOFD","HOPEN","HOTEL","HUMOR","IJZER","JAGEN","KADER","KAART","KAMER","KATEN","KEREN","KETEN","KEUZE","KLEIN","KLEUR","KOMEN","KOPEN","KOPER","KOPJE","KRANT","KROON","KUNST","LADEN","LATEN","LEDEN","LEKEN","LEVEN","LICHT","LIJST","LOPEN","LUCHT","MAAND","MAGIE","MAKEN","MALEN","MARKT","MEEUW","METEN","MOLEN","NACHT","NAGEL","NIEUW","ONDER","PADEN","PLANT","PLEIN","POORT","PRIJS","PRINS","RAKET","REGEN","REKEN","SAMEN","SCHIP","SNOEP","SPIER","SPOOR","SPORT","STAAN","STEEN","STERK","STOEL","STORM","STRAF","TAFEL","TANTE","TEKEN","TERUG","TOETS","TOREN","TREIN","TROTS","VADER","VLIEG","VLOER","VOGEL","VORIG","VRAAG","WACHT","WATER","WEGEN","WEIDE","WETEN","WOEST","WOORD","ZADEL","ZAKEN","ZEGEN","ZEVEN","ZOMER","ZWART"];
  const answer = words[Math.floor(Math.random() * words.length)];
  wordState = { answer: answer, rows: [], cur: '', done: false, won: false, msg: '', msgBad: false, keyBest: {} };
  const keyRow = function(keys){
    return '<div class="word-keyrow">' + keys.map(function(k){
      if (k === 'ENTER') return '<button type="button" class="word-key wide" data-word-key="ENTER">Enter</button>';
      if (k === 'BACK') return '<button type="button" class="word-key wide" data-word-key="BACK">\u232b</button>';
      return '<button type="button" class="word-key" data-word-key="' + k + '">' + k + '</button>';
    }).join('') + '</div>';
  };
  m.innerHTML =
    '<div class="word-wrap">' +
      '<p style="margin:0;font-size:13px;color:#9fb4c6">Raad het woord van 5 letters in 6 beurten.</p>' +
      '<div class="word-grid" id="wordGrid" aria-label="Woordrooster"></div>' +
      '<p class="word-msg" id="wordMsg"></p>' +
      '<div class="word-keys" id="wordKeys">' +
        keyRow(['Q','W','E','R','T','Y','U','I','O','P']) +
        keyRow(['A','S','D','F','G','H','J','K','L']) +
        keyRow(['ENTER','Z','X','C','V','B','N','M','BACK']) +
      '</div>' +
      '<button class="btn word-new" id="wordNew" style="display:none">Nieuw woord</button>' +
    '</div>';
  m.onclick = function(ev){
    const k = ev.target.closest && ev.target.closest('[data-word-key]');
    if (k){ wordKey(k.dataset.wordKey); return; }
    const nw = ev.target.closest && ev.target.closest('#wordNew');
    if (nw){ wordGame(m); return; }
  };
  wordRender();
}

/* START VYNE */

initAuth();
