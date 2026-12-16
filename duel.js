/* ============================================================
   VYNE DUEL — samen Pong spelen met een roomcode (Supabase Realtime)
   ============================================================ */

function duelGame(m){
  const sb = (typeof supabaseClient !== 'undefined' && supabaseClient) ? supabaseClient : null;

  m.innerHTML = `
    <div id="duelLobby">
      <p>Speel live Pong tegen een vriend. Maak een room en stuur de code, of vul de code van je vriend in.</p>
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
        <span class="arcade-chip">Jij <b id="duelMe">0</b></span>
        <span class="arcade-chip">Hun <b id="duelThem">0</b></span>
        <span class="arcade-chip" id="duelRole">host</span>
        <button class="arcade-chip act" id="duelLeave">Stop</button>
      </div>
      <canvas id="duelC" width="480" height="300" style="width:100%;max-width:480px;background:#071320;border-radius:12px;touch-action:none;display:block;margin:10px auto"></canvas>
      <p class="muted" style="font-size:11px;margin:6px 0 0">Sleep met je vinger of gebruik de pijltjes. Eerste bij 7 wint.</p>
    </div>
  `;

  const msg = document.getElementById('duelMsg');

  if (!sb){
    if (msg) msg.textContent = 'Log eerst in, dan kan de roomverbinding open.';
    return;
  }

  const W = 480, H = 300, PH = 58, PW = 9;
  let ch = null;
  let role = null;
  let code = '';
  let over = false;

  const st = {
    bx: W / 2, by: H / 2, vx: 4.2, vy: 2.4,
    p1: H / 2 - PH / 2, p2: H / 2 - PH / 2,
    s1: 0, s2: 0
  };

  let canvas = null, ctx = null, raf = null, lastSend = 0, lastPadSend = 0;

  function ui(){
    const lobby = document.getElementById('duelLobby');
    const arena = document.getElementById('duelArena');
    if (lobby) lobby.style.display = 'none';
    if (arena) arena.style.display = 'block';
    const tag = document.getElementById('duelRole');
    if (tag) tag.textContent = role === 'host' ? 'host' : 'guest';
  }

  function scores(){
    const a = document.getElementById('duelMe');
    const b = document.getElementById('duelThem');
    if (a) a.textContent = role === 'host' ? st.s1 : st.s2;
    if (b) b.textContent = role === 'host' ? st.s2 : st.s1;
  }

  function draw(){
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
    draw();
  }

  function tickHost(dt){
    if (over) return;
    st.bx += st.vx * dt * 60 / 16;
    st.by += st.vy * dt * 60 / 16;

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
      st.s2++; scores(); send('state');
      if (st.s2 >= 7) return finish();
      resetBall(1);
    }
    if (st.bx > W){
      st.s1++; scores(); send('state');
      if (st.s1 >= 7) return finish();
      resetBall(-1);
    }

    st.vy = Math.max(-5.5, Math.min(5.5, st.vy));
    draw();
  }

  function finish(){
    over = true;
    const won = role === 'host' ? st.s1 > st.s2 : st.s2 > st.s1;
    if (typeof notify === 'function') notify(won ? 'Je wint het duel' : 'Je verliest het duel');
    if (typeof record === 'function') record('VYNE Duel', won ? 10 : 2);
  }

  function send(event, payload){
    if (ch) ch.send({ type: 'broadcast', event: event, payload: payload || {} });
  }

  function loop(){
    if (!document.getElementById('duelC')){ cancelAnimationFrame(raf); if (ch) sb.removeChannel(ch); return; }
    const now = performance.now();
    if (role === 'host'){
      tickHost(16);
      if (now - lastSend > 55){ send('state', st); lastSend = now; }
    }
    raf = requestAnimationFrame(loop);
  }

  function startHosting(){
    role = 'host';
    over = false;
    st.s1 = 0; st.s2 = 0; st.p1 = H / 2 - PH / 2; st.p2 = H / 2 - PH / 2;
    resetBall(Math.random() < 0.5 ? 1 : -1);
    ui(); scores();
    loop();
  }

  function startGuest(){
    role = 'guest';
    over = false;
    ui(); scores();
    loop();
  }

  function joinChannel(roomCode, asHost){
    code = roomCode;
    if (ch) sb.removeChannel(ch);
    ch = sb.channel('vyne-duel-' + code, { config: { broadcast: { self: false } } });

    ch.on('broadcast', { event: 'state' }, ({ payload }) => {
      if (role !== 'guest' || !payload) return;
      st.bx = payload.bx; st.by = payload.by;
      st.p1 = payload.p1; st.p2 = payload.p2;
      st.s1 = payload.s1; st.s2 = payload.s2;
      scores(); draw();
    });

    ch.on('broadcast', { event: 'pad' }, ({ payload }) => {
      if (role !== 'host' || !payload) return;
      st.p2 = Math.max(0, Math.min(H - PH, payload.y));
    });

    ch.on('broadcast', { event: 'hello' }, () => {
      if (role === 'host' && typeof notify === 'function') notify('Iemand is binnen');
      if (role === 'host') send('state', st);
    });

    ch.subscribe(status => {
      if (status === 'SUBSCRIBED'){
        if (asHost) startHosting(); else { startGuest(); send('hello'); }
      }
    });
  }

  function bindControls(){
    canvas = document.getElementById('duelC');
    ctx = canvas ? canvas.getContext('2d') : null;
    if (!canvas) return;

    const moveTo = clientY => {
      const r = canvas.getBoundingClientRect();
      let y = (clientY - r.top) * (H / r.height) - PH / 2;
      y = Math.max(0, Math.min(H - PH, y));
      if (role === 'host'){
        st.p1 = y; draw();
      } else {
        st.p2 = y; draw();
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

    const key = e => {
      if (!document.getElementById('duelC')){ document.removeEventListener('keydown', key); return; }
      const step = 26;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? -step : step;
      if (role === 'host') st.p1 = Math.max(0, Math.min(H - PH, st.p1 + dir));
      else {
        st.p2 = Math.max(0, Math.min(H - PH, st.p2 + dir));
        send('pad', { y: st.p2 });
      }
      draw();
    };
    document.addEventListener('keydown', key);
  }

  function randomCode(){
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  m.addEventListener('click', e => {
    if (e.target.id === 'duelMake'){
      const room = randomCode();
      if (msg) msg.textContent = 'Roomcode: ' + room + ' — stuur die naar je vriend.';
      bindControls();
      joinChannel(room, true);
      return;
    }

    if (e.target.id === 'duelJoin'){
      const inp = document.getElementById('duelCode');
      const room = String(inp ? inp.value : '').trim().toUpperCase();
      if (room.length < 4){ if (msg) msg.textContent = 'Vul een code van 4 tekens in.'; return; }
      bindControls();
      joinChannel(room, false);
      return;
    }

    if (e.target.id === 'duelLeave'){
      if (ch) sb.removeChannel(ch);
      ch = null;
      location.hash = '#arcade';
      if (typeof showWorkspace === 'function') showWorkspace();
      return;
    }
  });
}
