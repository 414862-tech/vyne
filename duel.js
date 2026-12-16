/* ============================================================
   VYNE DUEL - 1v1 via roomcode: Pong en Schaak
   ============================================================ */

function duelGame(m, kind){
  kind = kind === 'chess' ? 'chess' : 'pong';
  const sb = (typeof supabaseClient !== 'undefined' && supabaseClient) ? supabaseClient : null;

  m.innerHTML = `
    <div class="arcade-hud" style="justify-content:center">
      <button class="arcade-chip act" id="duelBot">1v bot</button>
      <button class="arcade-chip act" data-duel-kind="${kind}" style="border-color:#76e3c0;color:#76e3c0">1v 1</button>
    </div>
    <div id="duelLobby" style="margin-top:12px">
      <p>Speel live tegen een vriend. Maak een room en stuur de code, of vul de code van je vriend in.</p>
      <div class="actions" style="justify-content:center">
        <button class="btn" id="duelMake">Maak room</button>
      </div>
      <div class="row" style="margin-top:12px;max-width:320px;margin-left:auto;margin-right:auto">
        <input class="input" id="duelCode" maxlength="4" placeholder="CODE" style="text-transform:uppercase;text-align:center;letter-spacing:4px;font-weight:700">
        <button class="btn secondary" id="duelJoin" style="flex:0 0 auto">Join</button>
      </div>
      <p class="muted" id="duelMsg" style="margin-top:10px;font-size:12px"></p>
    </div>
    <div id="duelArena" style="display:none">
      <div class="arcade-hud">
        <span class="arcade-chip" id="duelScore">0 - 0</span>
        <span class="arcade-chip" id="duelCodeTag">code</span>
        <span class="arcade-chip" id="duelRole">host</span>
        <button class="arcade-chip act" id="duelLeave">Stop</button>
      </div>
      <div id="duelBoardWrap"></div>
    </div>
  `;

  const msg = document.getElementById('duelMsg');
  const wrap = document.getElementById('duelBoardWrap');

  if (!sb){
    if (msg) msg.textContent = 'Log eerst in, dan kan de roomverbinding open.';
    return;
  }

  let ch = null, role = null, over = false, opponent = false;
  let canvas = null, ctx = null, raf = null;
  let lastSend = 0, lastPadSend = 0;

  const W = 480, H = 300, PH = 58, PW = 9;
  const st = { bx: W / 2, by: H / 2, vx: 4.2, vy: 2.4, p1: H / 2 - PH / 2, p2: H / 2 - PH / 2, s1: 0, s2: 0 };
  const cs = { b: null, turn: 'w', last: null, over: false, sel: null };

  function scoreTag(){
    const el = document.getElementById('duelScore');
    if (!el) return;
    if (kind === 'pong') el.textContent = (role === 'host' ? st.s1 : st.s2) + ' - ' + (role === 'host' ? st.s2 : st.s1);
    else el.textContent = role === 'host' ? 'jij wit' : 'jij zwart';
  }

  function ui(){
    const lobby = document.getElementById('duelLobby');
    const arena = document.getElementById('duelArena');
    if (lobby) lobby.style.display = 'none';
    if (arena) arena.style.display = 'block';
    const tag = document.getElementById('duelRole');
    if (tag) tag.textContent = role === 'host' ? 'host' : 'guest';
    scoreTag();
  }

  /* ---------------- PONG ---------------- */

  function drawPong(){
    if (!ctx) return;
    ctx.fillStyle = '#0c1d2b';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#294158';
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#dfffee';
    ctx.fillRect(10, st.p1, PW, PH);
    ctx.fillStyle = '#76e3c0';
    ctx.fillRect(W - 10 - PW, st.p2, PW, PH);
    ctx.beginPath();
    ctx.arc(st.bx, st.by, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#dfffee';
    ctx.fill();
  }

  function resetBall(dir){
    st.bx = W / 2; st.by = H / 2;
    st.vx = 4.2 * dir;
    st.vy = (Math.random() < 0.5 ? 1 : -1) * (1.8 + Math.random());
    drawPong();
  }

  function tickHostPong(){
    if (over) return;
    st.bx += st.vx;
    st.by += st.vy;

    if (st.by < 8){ st.by = 8; st.vy = Math.abs(st.vy); }
    if (st.by > H - 8){ st.by = H - 8; st.vy = -Math.abs(st.vy); }

    if (st.bx < 10 + PW + 6 && st.by > st.p1 && st.by < st.p1 + PH){
      st.bx = 10 + PW + 6;
      st.vx = Math.abs(st.vx) * 1.03;
      st.vy += ((st.by - (st.p1 + PH / 2)) / PH) * 2.2;
    }
    if (st.bx > W - 10 - PW - 6 && st.by > st.p2 && st.by < st.p2 + PH){
      st.bx = W - 10 - PW - 6;
      st.vx = -Math.abs(st.vx) * 1.03;
      st.vy += ((st.by - (st.p2 + PH / 2)) / PH) * 2.2;
    }

    if (st.bx < 0){
      st.s2++; scoreTag(); send('state', st);
      if (st.s2 >= 7) return endPong();
      resetBall(1);
    }
    if (st.bx > W){
      st.s1++; scoreTag(); send('state', st);
      if (st.s1 >= 7) return endPong();
      resetBall(-1);
    }

    st.vy = Math.max(-5.5, Math.min(5.5, st.vy));
    drawPong();
  }

  function endPong(){
    over = true;
    const won = role === 'host' ? st.s1 > st.s2 : st.s2 > st.s1;
    if (typeof notify === 'function') notify(won ? 'Je wint het duel' : 'Je verliest het duel');
    if (typeof record === 'function') record('VYNE Duel', won ? 10 : 2);
  }

  function buildPong(){
    wrap.innerHTML = '<canvas id="duelC" width="480" height="300" style="width:100%;max-width:480px;background:#071320;border-radius:12px;touch-action:none;display:block;margin:10px auto"></canvas>' +
      '<p class="muted" style="font-size:11px;margin:6px 0 0">Sleep met je vinger of gebruik de pijltjes. Eerste bij 7 wint.</p>';

    canvas = document.getElementById('duelC');
    ctx = canvas ? canvas.getContext('2d') : null;
    if (!canvas) return;

    const moveTo = clientY => {
      const r = canvas.getBoundingClientRect();
      let y = (clientY - r.top) * (H / r.height) - PH / 2;
      y = Math.max(0, Math.min(H - PH, y));
      if (role === 'host'){ st.p1 = y; drawPong(); }
      else {
        st.p2 = y; drawPong();
        const now = performance.now();
        if (now - lastPadSend > 40){ send('pad', { y: y }); lastPadSend = now; }
      }
    };

    const drag = e => {
      if (e.cancelable) e.preventDefault();
      const t = e.touches ? e.touches[0] : e;
      moveTo(t.clientY);
    };

    canvas.addEventListener('pointerdown', drag);
    canvas.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') drag(e); });
    canvas.addEventListener('touchstart', drag, { passive: false });
    canvas.addEventListener('touchmove', drag, { passive: false });
  }

  /* ---------------- SCHAAK ---------------- */

  function drawChess(){
    const board = document.getElementById('duelChess');
    const status = document.getElementById('duelChessStatus');
    if (!board) return;

    const my = role === 'host' ? 'w' : 'b';
    const selMoves = cs.sel != null ? chLegal(cs.b, cs.sel) : [];
    let html = '';

    for (let i = 0; i < 64; i++){
      const r = Math.floor(i / 8), f = i % 8;
      let cls = 'sq ' + (((r + f) % 2) ? 'dark' : 'light');
      if (cs.sel === i) cls += ' sel';
      if (cs.last && (cs.last[0] === i || cs.last[1] === i)) cls += ' last';
      if (selMoves.indexOf(i) >= 0) cls += ' dot';
      const p = cs.b[i];
      const pc = p ? '<span class="pc ' + (p[0] === 'w' ? 'pw' : 'pb') + '">' + CH_G[p[1]] + '</span>' : '';
      html += '<div class="' + cls + '" data-i="' + i + '">' + pc + '</div>';
    }
    board.innerHTML = html;

    if (status){
      if (cs.over) status.textContent = cs.over;
      else {
        const chk = chInCheck(cs.b, cs.turn);
        status.textContent = (cs.turn === my ? 'Jij' : 'Tegenstander') + ' aan zet' + (chk ? ' - schaak!' : '');
      }
    }
  }

  function buildChess(){
    wrap.innerHTML = '<div class="chess-head"><div id="duelChessStatus" class="ch-status">Wachten...</div></div>' +
      '<div class="chess-grid" id="duelChess"></div>' +
      '<p class="muted" style="font-size:11px;margin:6px 0 0">Tik een stuk en dan een vakje. Jij speelt ' +
      (role === 'host' ? 'wit' : 'zwart') + '.</p>';

    const board = document.getElementById('duelChess');
    if (!board) return;

    board.addEventListener('click', e => {
      const sq = e.target.closest('.sq');
      if (!sq || cs.over) return;
      const my = role === 'host' ? 'w' : 'b';
      if (cs.turn !== my) return;

      const i = Number(sq.dataset.i);
      const p = cs.b[i];

      if (cs.sel != null){
        if (chLegal(cs.b, cs.sel).indexOf(i) >= 0){
          const from = cs.sel;
          cs.b = chApply(cs.b, from, i);
          cs.last = [from, i];
          cs.sel = null;
          cs.turn = my === 'w' ? 'b' : 'w';

          if (!chAll(cs.b, cs.turn).length){
            cs.over = chInCheck(cs.b, cs.turn) ? (cs.turn === 'w' ? 'Mat. Zwart wint.' : 'Mat. Wit wint.') : 'Pat. Gelijkspel.';
          }

          drawChess();
          send('chess', { b: cs.b, turn: cs.turn, last: cs.last, over: cs.over });
          if (cs.over && typeof notify === 'function') notify(cs.over);
          return;
        }
        if (p && p[0] === my){ cs.sel = i; drawChess(); return; }
        cs.sel = null; drawChess(); return;
      }

      if (p && p[0] === my){ cs.sel = i; drawChess(); }
    });
  }

  /* ---------------- verbinding ---------------- */

  function send(event, payload){
    if (ch) ch.send({ type: 'broadcast', event: event, payload: payload || {} });
  }

  function loop(){
    if (!document.getElementById('duelArena')){ return; }
    if (role === 'host' && kind === 'pong'){
      tickHostPong();
      const now = performance.now();
      if (now - lastSend > 55){ send('state', st); lastSend = now; }
    }
    raf = requestAnimationFrame(loop);
  }

  function startHosting(){
    role = 'host';
    over = false;
    ui();
    if (kind === 'pong'){
      st.s1 = 0; st.s2 = 0; st.p1 = H / 2 - PH / 2; st.p2 = H / 2 - PH / 2;
      buildPong(); resetBall(Math.random() < 0.5 ? 1 : -1); loop();
    } else {
      cs.b = chStart(); cs.turn = 'w'; cs.last = null; cs.over = false; cs.sel = null;
      buildChess(); drawChess();
    }
  }

  function startGuest(){
    role = 'guest';
    over = false;
    ui();
    if (kind === 'pong'){ buildPong(); drawPong(); }
    else { cs.b = chStart(); buildChess(); drawChess(); }
  }

  function joinChannel(roomCode, asHost){
    if (ch) sb.removeChannel(ch);
    opponent = false;
    const tag = document.getElementById('duelCodeTag');
    if (tag) tag.textContent = roomCode;
    ch = sb.channel('vyne-duel-' + kind + '-' + roomCode, { config: { broadcast: { self: false } } });

    ch.on('broadcast', { event: 'full' }, () => {
      if (role !== 'guest') return;
      if (ch) sb.removeChannel(ch);
      ch = null;
      const arena = document.getElementById('duelArena');
      const lobby = document.getElementById('duelLobby');
      if (arena) arena.style.display = 'none';
      if (lobby) lobby.style.display = 'block';
      if (msg) msg.textContent = 'Deze kamer is vol. Vraag een nieuwe code.';
    });

    ch.on('broadcast', { event: 'state' }, ({ payload }) => {
      if (role !== 'guest' || !payload) return;
      st.bx = payload.bx; st.by = payload.by;
      st.p1 = payload.p1; st.p2 = payload.p2;
      st.s1 = payload.s1; st.s2 = payload.s2;
      scoreTag(); drawPong();
    });

    ch.on('broadcast', { event: 'pad' }, ({ payload }) => {
      if (role !== 'host' || !payload) return;
      st.p2 = Math.max(0, Math.min(H - PH, payload.y));
    });

    ch.on('broadcast', { event: 'chess' }, ({ payload }) => {
      if (!payload) return;
      cs.b = payload.b;
      cs.turn = payload.turn;
      cs.last = payload.last;
      cs.over = payload.over;
      cs.sel = null;
      drawChess();
      if (cs.over && typeof notify === 'function') notify(cs.over);
    });

    ch.on('broadcast', { event: 'hello' }, () => {
      if (role !== 'host') return;

      if (opponent){ send('full'); return; }
      opponent = true;

      if (typeof notify === 'function') notify('Tegenstander is binnen');
      if (kind === 'pong') send('state', st);
      else send('chess', { b: cs.b, turn: cs.turn, last: cs.last, over: cs.over });
    });

    ch.subscribe(status => {
      if (status === 'SUBSCRIBED'){
        if (asHost) startHosting();
        else { startGuest(); send('hello'); }
      }
    });
  }

  function randomCode(){
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  m.addEventListener('click', e => {
    if (e.target.id === 'duelBot'){
      if (ch) sb.removeChannel(ch);
      ch = null;
      if (typeof startGame === 'function') startGame(kind);
      return;
    }

    if (e.target.id === 'duelMake'){
      const room = randomCode();
      if (msg) msg.textContent = 'Roomcode: ' + room + ' - stuur die naar je vriend.';
      joinChannel(room, true);
      return;
    }

    if (e.target.id === 'duelJoin'){
      const inp = document.getElementById('duelCode');
      const room = String(inp ? inp.value : '').trim().toUpperCase();
      if (room.length < 4){ if (msg) msg.textContent = 'Vul een code van 4 tekens in.'; return; }
      joinChannel(room, false);
      return;
    }

    if (e.target.id === 'duelLeave'){
      if (ch) sb.removeChannel(ch);
      ch = null;
      if (typeof startGame === 'function') startGame(kind);
      return;
    }
  });
}
