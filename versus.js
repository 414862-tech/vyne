/* ============================================================
   VYNE SAMEN SPELEN - zelfde potje, live scorevergelijking
   ============================================================ */

var vsRoom = null;

const VS_GAMES = [
  { key: 'dash',   name: 'VYNE Dash',    icon: '\u25c7', desc: 'Spring zo ver als je kan' },
  { key: 'racing', name: 'VYNE Racing',  icon: '\u2691', desc: 'Ontwijk het verkeer' },
  { key: 'astro',  name: 'Astro Run',    icon: '\u2726', desc: 'Vlieg door de astero\u00efden' },
  { key: 'snake',  name: 'Snake',        icon: '\u25cb', desc: 'Eet zoveel mogelijk punten' },
  { key: '2048',   name: '2048',         icon: '\u25a6', desc: 'Haal de hoogste tegel' },
  { key: 'memory', name: 'Memory',       icon: '\u25c8', desc: 'Vind de paren het snelst' },
  { key: 'breakout', name: 'Breakout',   icon: '\u25a4', desc: 'Breek alle blokken' },
  { key: 'bird',   name: 'VYNE Bird',    icon: '\u25c6', desc: 'Fladder tussen de buizen' },
  { key: 'invaders', name: 'Space Invaders', icon: '\u25a3', desc: 'Verdedig je basis' },
  { key: 'blocks', name: 'Block Drop',   icon: '\u25a6', desc: 'Stapel de blokken' },
  { key: 'word',   name: 'Word Challenge', icon: 'Aa', desc: 'Raad het woord' }
];

function vsName(kind){
  const g = VS_GAMES.filter(function(x){ return x.key === kind; })[0];
  return g ? g.name : kind;
}

function versusPage(){
  const cards = VS_GAMES.map(function(g){
    return '<div class="card">' +
      '<div class="eyebrow">DUEL OP AFSTAND</div>' +
      '<h2 style="margin:6px 0 4px">' + g.name + '</h2>' +
      '<p style="font-size:12px">' + g.desc + '</p>' +
      '<div class="actions"><button class="btn" data-versus="' + g.key + '">Room maken of joinen</button></div>' +
    '</div>';
  }).join('');

  shell(
    'VYNE / SAMEN',
    'Samen spelen',
    'Jij en je vriend spelen hetzelfde potje. De hoogste score wint.',
    '<div class="grid" style="gap:14px">' + cards + '</div>' +
    '<div id="vsHost" style="margin-top:18px"></div>' +
    '<p class="muted" style="font-size:12px;margin-top:16px">Pong en schaak speel je echt tegen elkaar via 1v 1 in de arcade.</p>'
  );
}

function versusGame(host, kind){
  if (!host) return;
  if (vsRoom && vsRoom.ch && typeof supabaseClient !== 'undefined' && supabaseClient){
    try { supabaseClient.removeChannel(vsRoom.ch); } catch(e){}
  }
  vsRoom = null;

  const sb = (typeof supabaseClient !== 'undefined' && supabaseClient) ? supabaseClient : null;

  host.innerHTML =
    '<div class="card">' +
      '<div class="eyebrow">SAMEN · ' + vsName(kind).toUpperCase() + '</div>' +
      '<div id="vsLobby">' +
        '<p style="font-size:12px">Maak een room als jij begint, of vul de code van je vriend in.</p>' +
        '<div class="actions"><button class="btn" id="vsMake">Maak room</button></div>' +
        '<div class="row" style="margin-top:12px;max-width:340px">' +
          '<input class="input" id="vsCode" maxlength="4" placeholder="CODE" style="text-transform:uppercase;text-align:center;letter-spacing:4px;font-weight:700">' +
          '<button class="btn secondary" id="vsJoin" style="flex:0 0 auto">Join</button>' +
        '</div>' +
        '<p class="muted" id="vsMsg" style="margin-top:10px;font-size:12px"></p>' +
      '</div>' +
      '<div id="vsArena" style="display:none">' +
        '<div class="arcade-hud" style="justify-content:center">' +
          '<span class="arcade-chip">Jij <b id="vsMe">0</b></span>' +
          '<span class="arcade-chip">Vriend <b id="vsThem">0</b></span>' +
          '<span class="arcade-chip" id="vsCodeTag">code</span>' +
          '<button class="arcade-chip act" id="vsStop">Stop</button>' +
        '</div>' +
        '<p class="muted" id="vsStatus" style="text-align:center;font-size:12px;margin:6px 0 12px">Speel jullie run en de scores komen hier.</p>' +
        '<div class="actions" style="justify-content:center;margin:0 0 12px">' +
          '<button class="btn" id="vsPlay">Speel mijn run</button>' +
        '</div>' +
        '<div id="vsMount"></div>' +
      '</div>' +
    '</div>';

  const msg = host.querySelector('#vsMsg');

  if (!sb){
    if (msg) msg.textContent = 'Log eerst in, dan kan de roomverbinding open.';
    return;
  }

  function setScore(){
    const me = document.getElementById('vsMe');
    const th = document.getElementById('vsThem');
    if (me && vsRoom) me.textContent = vsRoom.my;
    if (th && vsRoom) th.textContent = vsRoom.theirs;
  }

  function status(text){
    const el = document.getElementById('vsStatus');
    if (el) el.textContent = text;
  }

  function judge(){
    if (!vsRoom) return;
    if (!vsRoom.myDone || !vsRoom.theirsDone) return;
    if (vsRoom.my > vsRoom.theirs) status('Jij wint met ' + vsRoom.my + ' tegen ' + vsRoom.theirs);
    else if (vsRoom.my < vsRoom.theirs) status('Je vriend wint met ' + vsRoom.theirs + ' tegen ' + vsRoom.my);
    else status('Gelijkspel op ' + vsRoom.my);
  }

  function openRoom(code, asHost){
    const tag = document.getElementById('vsCodeTag');
    if (tag) tag.textContent = code;

    vsRoom = { kind: kind, code: code, role: asHost ? 'host' : 'guest', my: 0, theirs: 0, myDone: false, theirsDone: false, ch: null };

    const ch = sb.channel('vyne-versus-' + kind + '-' + code, { config: { broadcast: { self: false } } });
    vsRoom.ch = ch;

    ch.on('broadcast', { event: 'score' }, function(payload){
      if (!vsRoom || !payload) return;
      vsRoom.theirs = Math.max(vsRoom.theirs, Number(payload.score) || 0);
      vsRoom.theirsDone = true;
      setScore(); judge();
    });

    ch.on('broadcast', { event: 'hello' }, function(){
      if (!vsRoom || vsRoom.role !== 'host') return;
      status('Tegenstander is binnen. Speel jullie run.');
    });

    ch.subscribe(function(st){
      if (st === 'SUBSCRIBED'){
        const lobby = document.getElementById('vsLobby');
        const arena = document.getElementById('vsArena');
        if (lobby) lobby.style.display = 'none';
        if (arena) arena.style.display = 'block';
        status('Room ' + code + ' open. Stuur de code naar je vriend.');
      }
    });
  }

  host.addEventListener('click', function(e){
    const t = e.target;
    if (!t) return;

    if (t.id === 'vsMake'){
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      openRoom(code, true);
      return;
    }

    if (t.id === 'vsJoin'){
      const inp = document.getElementById('vsCode');
      const code = String(inp ? inp.value : '').trim().toUpperCase();
      if (code.length < 4){ if (msg) msg.textContent = 'Vul een code van 4 tekens in.'; return; }
      openRoom(code, false);
      return;
    }

    if (t.id === 'vsPlay'){
      const mount = document.getElementById('vsMount');
      if (!mount) return;
      mount.innerHTML = '';
      if (kind === 'dash' && typeof dashGame === 'function') dashGame(mount);
      else if (kind === 'racing' && typeof racingGame === 'function') racingGame(mount);
      else if (kind === 'astro' && typeof astroGame === 'function') astroGame(mount);
      else if (kind === 'snake' && typeof snakeGame === 'function') snakeGame(mount);
      else if (kind === '2048' && typeof game2048 === 'function') game2048(mount);
      else if (kind === 'memory' && typeof memoryGame === 'function') memoryGame(mount);
      else if (kind === 'breakout' && typeof breakoutGame === 'function') breakoutGame(mount);
      else if (kind === 'bird' && typeof birdGame === 'function') birdGame(mount);
      else if (kind === 'invaders' && typeof invadersGame === 'function') invadersGame(mount);
      else if (kind === 'blocks' && typeof blocksGame === 'function') blocksGame(mount);
      else if (kind === 'word' && typeof wordGame === 'function') wordGame(mount);
      status('Jouw run loopt. Score komt automatisch binnen.');
      return;
    }

    if (t.id === 'vsStop'){
      if (vsRoom && vsRoom.ch){ try { sb.removeChannel(vsRoom.ch); } catch(err){} }
      vsRoom = null;
      versusPage();
    }
  });
}

/* score-hook voor de versus-modus */
(function(){
  try {
    if (typeof window.record === 'function' && !window.record.__vyneVs){
      const orig = window.record;
      const wrapped = function(game, score){
        const out = orig.apply(this, arguments);
        try {
          if (vsRoom && vsRoom.ch && String(game) === vsName(vsRoom.kind)){
            vsRoom.my = Math.max(vsRoom.my, Number(score) || 0);
            vsRoom.myDone = true;
            const me = document.getElementById('vsMe');
            if (me) me.textContent = vsRoom.my;
            vsRoom.ch.send({ type: 'broadcast', event: 'score', payload: { score: Number(score) || 0 } });
          }
        } catch(e){}
        return out;
      };
      wrapped.__vyneVs = true;
      window.record = wrapped;
    }
  } catch(e){}
})();
