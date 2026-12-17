/* ============================================================
   VYNE ARCADE — Pong, Space Invaders, Block Drop, VYNE Dash
   ============================================================ */

const GAME_INK = '#0c1d2b';
const GAME_LINE = '#294158';
const GAME_MINT = '#76e3c0';
const GAME_TEXT = '#dfffee';

function aliveCanvas(id){
  return document.getElementById(id);
}

function loopWhile(canvas, step){
  let raf = null;
  let last = performance.now();

  function frame(now){
    if(!document.body.contains(canvas)){ cancelAnimationFrame(raf); return; }
    const dt = Math.min(40, now - last);
    last = now;
    step(dt);
    raf = requestAnimationFrame(frame);
  }

  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

/* ---------------- PONG ---------------- */

function pongGame(m){
  m.innerHTML = `
    <p>Eerste bij 7 punten. Pijltjes of sleep met je vinger.</p>
    <canvas id="pongC" width="480" height="300" style="width:100%;max-width:480px;background:${GAME_INK};border-radius:12px"></canvas>
    <div class="game-controls">
      <button class="btn secondary" data-pong="up">↑</button>
      <button class="btn secondary" data-pong="down">↓</button>
      <button class="btn" id="pongRestart">Restart</button>
    </div>
    <p id="pongScore">0 - 0</p>
  `;

  const c = aliveCanvas('pongC');
  const ctx = c.getContext('2d');
  const H = 300, W = 480;

  let player = 130, ai = 130;
  let ball = { x: W / 2, y: H / 2, vx: 4.2, vy: 2.6 };
  let ps = 0, as = 0, move = 0, holdUntil = 0;

  function resetBall(dir){
    ball = { x: W / 2, y: H / 2, vx: 4.2 * dir, vy: Math.random() * 3 - 1.5 };
  }

  function draw(){
    ctx.fillStyle = GAME_INK;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = GAME_LINE;
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = GAME_TEXT;
    ctx.fillRect(12, player, 9, 58);
    ctx.fillStyle = GAME_MINT;
    ctx.fillRect(W - 21, ai, 9, 58);

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = GAME_TEXT;
    ctx.fill();

    const el = document.getElementById('pongScore');
    if(el) el.textContent = ps + ' - ' + as;
  }

  function step(dt){
    const k = dt / 16;

    if(move && performance.now() > holdUntil) move = 0;
    player += move * 6 * k;
    player = Math.max(0, Math.min(H - 58, player));

    ai += Math.sign(ball.y - (ai + 29)) * 3.4 * k;
    ai = Math.max(0, Math.min(H - 58, ai));

    ball.x += ball.vx * k;
    ball.y += ball.vy * k;

    if(ball.y < 6 || ball.y > H - 6){ ball.vy *= -1; ball.y = Math.max(6, Math.min(H - 6, ball.y)); }

    if(ball.x < 27 && ball.y > player && ball.y < player + 58){
      ball.vx = Math.abs(ball.vx) * 1.03;
      ball.vy += ((ball.y - (player + 29)) / 29) * 2.2;
    }

    if(ball.x > W - 27 && ball.y > ai && ball.y < ai + 58){
      ball.vx = -Math.abs(ball.vx) * 1.03;
      ball.vy += ((ball.y - (ai + 29)) / 29) * 2.2;
    }

    if(ball.x < 0){ as++; resetBall(1); }
    if(ball.x > W){ ps++; resetBall(-1); }

    if(ps >= 7 || as >= 7){
      record('Pong', ps * 10);
      ps = 0; as = 0;
      resetBall(Math.random() < 0.5 ? 1 : -1);
      notify('Pong klaar');
    }

    draw();
  }

  const stop = loopWhile(c, step);

  function nudge(dir){
    player = Math.max(0, Math.min(H - 58, player + dir * 44));
    move = 0;
  }

  m.addEventListener('click', e => {
    const b = e.target.closest('[data-pong]');
    if(b){ nudge(b.dataset.pong === 'up' ? -1 : 1); return; }
    if(e.target.id === 'pongRestart'){ ps = 0; as = 0; resetBall(-1); }
  });

  m.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-pong]');
    if(b){
      move = b.dataset.pong === 'up' ? -1 : 1;
      holdUntil = performance.now() + 420;
      return;
    }
    const r = c.getBoundingClientRect();
    player = (e.clientY - r.top) * (H / r.height) - 29;
    player = Math.max(0, Math.min(H - 58, player));
  });

  const stopMove = () => { move = 0; };
  m.addEventListener('pointerup', stopMove);
  m.addEventListener('pointercancel', stopMove);
  m.addEventListener('pointerleave', stopMove);
  m.addEventListener('touchend', stopMove);
  m.addEventListener('touchcancel', stopMove);
  document.addEventListener('pointerup', stopMove);
  document.addEventListener('touchend', stopMove);

  const key = e => {
    if(!document.getElementById('pongC')){ document.removeEventListener('keydown', key); return; }
    if(e.key === 'ArrowUp') { move = -1; holdUntil = performance.now() + 1e6; e.preventDefault(); }
    if(e.key === 'ArrowDown') { move = 1; holdUntil = performance.now() + 1e6; e.preventDefault(); }
  };

  const up = e => {
    if(e.key === 'ArrowUp' || e.key === 'ArrowDown') move = 0;
    if(!document.getElementById('pongC')) document.removeEventListener('keyup', up);
  };

  document.addEventListener('keydown', key);
  document.addEventListener('keyup', up);
  draw();
}

/* ---------------- SPACE INVADERS ---------------- */

function invadersGame(m){
  m.innerHTML = `
    <p>Pijltjes om te bewegen, spatie om te schieten.</p>
    <canvas id="invC" width="480" height="360" style="width:100%;max-width:480px;background:${GAME_INK};border-radius:12px"></canvas>
    <div class="game-controls">
      <button class="btn secondary" data-inv="left">←</button>
      <button class="btn secondary" data-inv="right">→</button>
      <button class="btn" data-inv="fire">Fire</button>
    </div>
    <p id="invScore">Score: 0 · Lives: 3</p>
  `;

  const c = aliveCanvas('invC');
  const ctx = c.getContext('2d');
  const W = 480, H = 360;

  let shipX = W / 2, dirX = 0, score = 0, lives = 3, over = false;
  let bullets = [], bombs = [], invDir = 1, invSpeed = 0.35;
  let invaders = [];

  for(let r = 0; r < 4; r++){
    for(let col = 0; col < 8; col++){
      invaders.push({ x: 60 + col * 48, y: 50 + r * 38, alive: true });
    }
  }

  function shot(){
    bullets.push({ x: shipX, y: H - 44 });
  }

  function step(dt){
    if(over) return;
    const k = dt / 16;

    if(!invaders.some(i => i.alive)){
      invaders.forEach(i => { i.alive = true; });
      invaders.forEach((i, idx) => { i.x = 60 + (idx % 8) * 48; i.y = 50 + Math.floor(idx / 8) * 38; });
      invSpeed += 0.12;
      score += 50;
    }

    shipX = Math.max(22, Math.min(W - 22, shipX + dirX * 5 * k));

    const alive = invaders.filter(i => i.alive);
    let edge = false;

    alive.forEach(i => {
      i.x += invSpeed * invDir * k;
      if(i.x < 26 || i.x > W - 26) edge = true;
    });

    if(edge){
      invDir *= -1;
      alive.forEach(i => { i.y += 14; });
    }

    if(Math.random() < 0.012){
      const s = alive[Math.floor(Math.random() * alive.length)];
      if(s) bombs.push({ x: s.x, y: s.y + 12 });
    }

    bullets.forEach(b => { b.y -= 8 * k; });
    bullets = bullets.filter(b => b.y > -10);

    bombs.forEach(b => { b.y += 3.4 * k; });
    bombs = bombs.filter(b => b.y < H + 10);

    bullets.forEach(b => {
      alive.forEach(i => {
        if(i.alive && Math.hypot(i.x - b.x, i.y - b.y) < 16){
          i.alive = false;
          b.y = -20;
          score += 10;
        }
      });
    });

    bombs.forEach(b => {
      if(Math.hypot(b.x - shipX, b.y - (H - 30)) < 18){
        b.y = H + 20;
        lives--;
        if(lives <= 0) endGame();
      }
    });

    if(alive.some(i => i.y > H - 70)) endGame();

    draw();
  }

  function endGame(){
    if(over) return;
    over = true;
    record('Space Invaders', score);
    notify('Game over · ' + score + ' punten');
  }

  function draw(){
    ctx.fillStyle = GAME_INK;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = GAME_MINT;
    invaders.filter(i => i.alive).forEach(i => {
      ctx.fillRect(i.x - 11, i.y - 8, 22, 16);
    });

    ctx.fillStyle = GAME_TEXT;
    ctx.fillRect(shipX - 14, H - 36, 28, 12);

    ctx.fillStyle = '#e8c877';
    bullets.forEach(b => ctx.fillRect(b.x - 1.5, b.y, 3, 10));

    ctx.fillStyle = '#ff8a7a';
    bombs.forEach(b => ctx.fillRect(b.x - 2, b.y, 4, 9));

    const el = document.getElementById('invScore');
    if(el) el.textContent = 'Score: ' + score + ' · Lives: ' + lives;
  }

  const stop = loopWhile(c, step);

  m.addEventListener('click', e => {
    const b = e.target.closest('[data-inv]');
    if(!b) return;
    if(b.dataset.inv === 'left') dirX = -1;
    if(b.dataset.inv === 'right') dirX = 1;
    if(b.dataset.inv === 'fire') shot();
  });

  m.addEventListener('pointerup', () => { dirX = 0; });

  const key = e => {
    if(!document.getElementById('invC')){ document.removeEventListener('keydown', key); return; }
    if(e.key === 'ArrowLeft'){ dirX = -1; e.preventDefault(); }
    if(e.key === 'ArrowRight'){ dirX = 1; e.preventDefault(); }
    if(e.key === ' '){ shot(); e.preventDefault(); }
  };

  const up = e => {
    if(e.key === 'ArrowLeft' || e.key === 'ArrowRight') dirX = 0;
    if(!document.getElementById('invC')) document.removeEventListener('keyup', up);
  };

  document.addEventListener('keydown', key);
  document.addEventListener('keyup', up);
  draw();
}

/* ---------------- BLOCK DROP ---------------- */

function blocksGame(m){
  m.innerHTML = `
    <p>Pijltjes om te bewegen, spatie om te draaien, ↓ om te laten vallen.</p>
    <canvas id="blkC" width="240" height="480" style="width:100%;max-width:240px;background:${GAME_INK};border-radius:12px"></canvas>
    <div class="game-controls">
      <button class="btn secondary" data-blk="left">←</button>
      <button class="btn secondary" data-blk="rotate">⟳</button>
      <button class="btn secondary" data-blk="right">→</button>
      <button class="btn" data-blk="down">↓</button>
    </div>
    <p id="blkScore">Score: 0</p>
  `;

  const c = aliveCanvas('blkC');
  const ctx = c.getContext('2d');
  const COLS = 10, ROWS = 20, S = 24;

  const shapes = [
    [[1, 1, 1, 1]],
    [[1, 1], [1, 1]],
    [[0, 1, 0], [1, 1, 1]],
    [[1, 0, 0], [1, 1, 1]],
    [[0, 0, 1], [1, 1, 1]],
    [[0, 1, 1], [1, 1, 0]],
    [[1, 1, 0], [0, 1, 1]]
  ];

  let grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  let piece = null, score = 0, dropTimer = 0, over = false;

  function newPiece(){
    const shape = shapes[Math.floor(Math.random() * shapes.length)].map(r => r.slice());
    piece = { x: Math.floor((COLS - shape[0].length) / 2), y: 0, shape };
    if(collide(piece.x, piece.y, piece.shape)) endGame();
  }

  function collide(px, py, shape){
    for(let y = 0; y < shape.length; y++){
      for(let x = 0; x < shape[y].length; x++){
        if(!shape[y][x]) continue;
        const nx = px + x, ny = py + y;
        if(nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if(ny >= 0 && grid[ny][nx]) return true;
      }
    }
    return false;
  }

  function merge(){
    piece.shape.forEach((row, y) => row.forEach((v, x) => {
      if(v && piece.y + y >= 0) grid[piece.y + y][piece.x + x] = 1;
    }));
  }

  function clearLines(){
    let cleared = 0;
    for(let y = ROWS - 1; y >= 0; y--){
      if(grid[y].every(v => v)){
        grid.splice(y, 1);
        grid.unshift(Array(COLS).fill(0));
        cleared++;
        y++;
      }
    }
    if(cleared){ score += [0, 100, 250, 450, 700][cleared] || 700; }
  }

  function move(dx, dy, rotate){
    if(!piece || over) return;

    let shape = piece.shape;
    if(rotate) shape = shape[0].map((_, i) => shape.map(r => r[i]).reverse());

    if(!collide(piece.x + dx, piece.y + dy, shape)){
      piece.x += dx;
      piece.y += dy;
      piece.shape = shape;
    }else if(dy){
      merge();
      clearLines();
      newPiece();
    }
  }

  function hardDrop(){
    while(piece && !collide(piece.x, piece.y + 1, piece.shape)) piece.y++;
    merge();
    clearLines();
    newPiece();
  }

  function endGame(){
    over = true;
    record('Block Drop', score);
    notify('Block Drop klaar · ' + score);
  }

  function draw(){
    ctx.fillStyle = GAME_INK;
    ctx.fillRect(0, 0, COLS * S, ROWS * S);

    for(let y = 0; y < ROWS; y++){
      for(let x = 0; x < COLS; x++){
        if(grid[y][x]){
          ctx.fillStyle = '#1b4a43';
          ctx.fillRect(x * S + 1, y * S + 1, S - 2, S - 2);
        }
      }
    }

    if(piece){
      piece.shape.forEach((row, y) => row.forEach((v, x) => {
        if(v){
          ctx.fillStyle = GAME_MINT;
          ctx.fillRect((piece.x + x) * S + 1, (piece.y + y) * S + 1, S - 2, S - 2);
        }
      }));
    }

    const el = document.getElementById('blkScore');
    if(el) el.textContent = 'Score: ' + score + (over ? ' · Game over' : '');
  }

  function step(dt){
    if(over) return;
    dropTimer += dt;
    if(dropTimer > 520){
      dropTimer = 0;
      move(0, 1, false);
    }
    draw();
  }

  const stop = loopWhile(c, step);

  m.addEventListener('click', e => {
    const b = e.target.closest('[data-blk]');
    if(!b) return;
    if(b.dataset.blk === 'left') move(-1, 0, false);
    if(b.dataset.blk === 'right') move(1, 0, false);
    if(b.dataset.blk === 'rotate') move(0, 0, true);
    if(b.dataset.blk === 'down') hardDrop();
  });

  const key = e => {
    if(!document.getElementById('blkC')){ document.removeEventListener('keydown', key); return; }
    if(e.key === 'ArrowLeft'){ move(-1, 0, false); e.preventDefault(); }
    if(e.key === 'ArrowRight'){ move(1, 0, false); e.preventDefault(); }
    if(e.key === 'ArrowUp'){ move(0, 0, true); e.preventDefault(); }
    if(e.key === 'ArrowDown' || e.key === ' '){ hardDrop(); e.preventDefault(); }
  };

  document.addEventListener('keydown', key);
  newPiece();
  draw();
}

/* ---------------- VYNE DASH ---------------- */

function dashGame(m){
  const prevBest = (saved('scores', []) || [])
    .filter(s => s.game === 'VYNE Dash')
    .reduce((a, b) => Math.max(a, Number(b.score) || 0), 0);

  m.innerHTML = `
    <div class="arcade-hud">
      <span class="arcade-chip">Score <b id="dashScore">0</b></span>
      <span class="arcade-chip">Best <b id="dashBest">${prevBest}</b></span>
      <button class="arcade-chip act" id="dashPause">Pause</button>
      <button class="arcade-chip act" id="dashRestart">Restart</button>
    </div>
    <canvas id="dashC" width="480" height="240" style="width:100%;max-width:480px;background:#071320;border-radius:12px;touch-action:manipulation"></canvas>
    <div class="game-controls">
      <button class="btn" data-dash="jump" style="width:100%;padding:16px;font-size:16px;position:sticky;bottom:14px;z-index:3">SPRING</button>
    </div>
    <p class="muted" style="margin:8px 0 0;font-size:11px">Tik op het scherm of op SPRING. Je hebt één extra sprong in de lucht.</p>
  `;

  const c = aliveCanvas('dashC');
  const ctx = c.getContext('2d');
  const W = 480, H = 240, GROUND = H - 36;

  const PW = 26, PH = 30, PX = 58;
  const GRAV = 2100, JUMP = 690, AIR = 610;

  let y = 0, vy = 0, jumps = 0, onGround = true;
  let holding = false, buffer = 0, coyote = 0;
  let speed = 300, dist = 0, obstacles = [], dust = [], over = false, paused = false;
  let spawnIn = 1.0, deathAt = 0, shown = -1, best = prevBest, isRecord = false;

  const stars = [];
  for (let i = 0; i < 46; i++){
    stars.push({ x: Math.random() * W, y: 14 + Math.random() * 128, r: 0.6 + Math.random() * 1.5, z: 0.12 + Math.random() * 0.5 });
  }

  function score(){ return Math.floor(dist / 12); }

  function puff(n){
    for (let i = 0; i < n; i++){
      dust.push({
        x: PX + Math.random() * PW,
        y: Math.random() * 6,
        vx: -speed * (0.15 + Math.random() * 0.3),
        vy: 20 + Math.random() * 90,
        life: 0.45 + Math.random() * 0.3,
        max: 0.75
      });
    }
  }

  function updateScore(force){
    const s = score();
    if (force || s !== shown){
      shown = s;
      const el = document.getElementById('dashScore');
      if (el) el.textContent = s;
    }
  }

  function labelPause(){
    const btn = document.getElementById('dashPause');
    if (btn) btn.textContent = paused ? 'Verder' : 'Pause';
  }

  let lastJump = 0;

  function jump(){
    if (over){ restart(); return; }

    if (paused){
      paused = false;
      labelPause();
    }

    const now = performance.now();
    if (now - lastJump < 90) return;
    lastJump = now;
    buffer = 0.14;
    holding = true;
  }

  function release(){
    holding = false;
    if (vy > 250) vy = 250;
  }

  function spawn(){
    const t = Math.random();
    const h = t < 0.45 ? 26 + Math.random() * 16 : (t < 0.8 ? 48 + Math.random() * 14 : 70 + Math.random() * 12);
    obstacles.push({ x: W + 24, w: 18 + Math.random() * 20, h });
  }

  function die(){
    over = true;
    deathAt = performance.now();
    const s = score();
    isRecord = s > best;
    if (isRecord){
      best = s;
      const el = document.getElementById('dashBest');
      if (el) el.textContent = best;
      record('VYNE Dash', s);
    }
    puff(14);
  }

  function reset(){
    y = 0; vy = 0; jumps = 0; onGround = true;
    holding = false; buffer = 0; coyote = 0;
    speed = 300; dist = 0; obstacles = []; dust = [];
    over = false; paused = false; spawnIn = 1.0; deathAt = 0; isRecord = false;
    labelPause();
    updateScore(true);
  }

  function step(ms){
    const dt = Math.min(ms, 34) / 1000;

    if (!over && !paused){
      if (buffer > 0) buffer -= dt;
      if (coyote > 0) coyote -= dt;

      if (buffer > 0 && (onGround || coyote > 0 || jumps < 2)){
        const air = !(onGround || coyote > 0);
        vy = air ? AIR : JUMP;
        jumps = air ? 2 : 1;
        onGround = false;
        coyote = 0;
        buffer = 0;
        puff(air ? 8 : 4);
      }

      vy -= GRAV * dt;
      y += vy * dt;

      if (y <= 0){
        if (!onGround && vy < -320) puff(10);
        y = 0; vy = 0; onGround = true; jumps = 0; coyote = 0.1;
      }

      speed = Math.min(620, speed + 8 * dt);
      dist += speed * dt;
      updateScore(false);

      spawnIn -= dt;
      if (spawnIn <= 0){
        spawn();
        spawnIn = Math.max(0.55, 1.05 - dist / 24000) + Math.random() * 0.35;
      }

      obstacles.forEach(o => { o.x -= speed * dt; });
      obstacles = obstacles.filter(o => o.x + o.w > -20);

      const bottom = y + 2;
      for (let i = 0; i < obstacles.length; i++){
        const o = obstacles[i];
        if (o.x < PX + PW - 3 && o.x + o.w > PX + 3 && bottom < o.h - 2){
          die();
          break;
        }
      }

      dust.forEach(d => { d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= 220 * dt; d.life -= dt; });
      dust = dust.filter(d => d.life > 0);
    }

    draw();
  }

  function draw(){
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#08131f');
    bg.addColorStop(1, '#0b2130');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    stars.forEach(s => {
      const sx = ((s.x - dist * s.z) % W + W) % W;
      ctx.globalAlpha = 0.22 + s.z * 0.5;
      ctx.fillStyle = '#dff7ee';
      ctx.beginPath();
      ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#0a1b28';
    ctx.fillRect(0, GROUND, W, H - GROUND);

    ctx.strokeStyle = '#2c7f6d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.lineTo(W, GROUND);
    ctx.stroke();

    const off = dist % 48;
    ctx.strokeStyle = '#173e34';
    ctx.lineWidth = 3;
    for (let x = -off; x < W; x += 48){
      ctx.beginPath();
      ctx.moveTo(x, GROUND + 13);
      ctx.lineTo(x + 22, GROUND + 13);
      ctx.stroke();
    }

    dust.forEach(d => {
      ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.6;
      ctx.fillStyle = '#76e3c0';
      ctx.fillRect(d.x, GROUND - d.y - 2, 3, 3);
    });
    ctx.globalAlpha = 1;

    obstacles.forEach(o => {
      const grad = ctx.createLinearGradient(0, GROUND - o.h, 0, GROUND);
      grad.addColorStop(0, '#e8c877');
      grad.addColorStop(1, '#a8763a');
      ctx.fillStyle = grad;
      ctx.fillRect(o.x, GROUND - o.h, o.w, o.h);
      ctx.fillStyle = '#fff3cf';
      ctx.fillRect(o.x, GROUND - o.h, o.w, 3);
    });

    const py = GROUND - PH - y;
    ctx.save();
    ctx.shadowColor = '#76e3c0aa';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#76e3c0';
    ctx.fillRect(PX, py, PW, PH);
    ctx.restore();

    ctx.fillStyle = '#06231c';
    ctx.fillRect(PX + 6, py + 9, 4, 5);
    ctx.fillRect(PX + 16, py + 9, 4, 5);

    if (over){
      ctx.fillStyle = 'rgba(4,12,20,.74)';
      ctx.fillRect(0, 0, W, H);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf4fb';
      ctx.font = 'bold 26px "Space Grotesk", sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 24);

      ctx.fillStyle = isRecord ? '#e8c877' : '#9fb6c8';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(isRecord ? 'Nieuw record · ' + score() : 'Score ' + score() + ' · best ' + best, W / 2, H / 2 + 6);

      ctx.fillStyle = '#76e3c0';
      ctx.font = '12px sans-serif';
      ctx.fillText('Tik of spatie om opnieuw te starten', W / 2, H / 2 + 34);
      ctx.textAlign = 'left';
    } else if (paused){
      ctx.fillStyle = 'rgba(4,12,20,.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf4fb';
      ctx.font = 'bold 22px "Space Grotesk", sans-serif';
      ctx.fillText('PAUSE', W / 2, H / 2);
      ctx.textAlign = 'left';
    }
  }

  const stop = loopWhile(c, step);

  function restart(){
    if (over && performance.now() - deathAt < 300) return;
    reset();
  }

  c.style.touchAction = 'none';
  c.style.userSelect = 'none';
  c.style.webkitUserSelect = 'none';
  c.style.webkitTapHighlightColor = 'transparent';

  const tap = e => {
    if (e && e.cancelable) e.preventDefault();
    if (over) restart(); else jump();
  };

  c.addEventListener('touchstart', tap, { passive: false });
  c.addEventListener('pointerdown', tap);

  const stage = (c.closest && c.closest('.game-stage')) || m;

  const stageTap = e => {
    const el = e.target;
    if (!el) return;
    if (el.closest && el.closest('#dashPause')){
      if (!over){ paused = !paused; labelPause(); }
      return;
    }
    if (el.closest && el.closest('#dashRestart')){ restart(); return; }
    if (e.cancelable) e.preventDefault();
    jump();
  };

  stage.addEventListener('touchstart', stageTap, { passive: false });
  stage.addEventListener('pointerdown', stageTap);
  c.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); release(); }, { passive: false });
  c.addEventListener('pointerup', () => release());
  c.addEventListener('pointercancel', () => release());

  m.addEventListener('touchstart', e => {
    const b = e.target.closest && e.target.closest('[data-dash]');
    if (b){ if (e.cancelable) e.preventDefault(); jump(); }
  }, { passive: false });

  m.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('[data-dash]');
    if (b){ jump(); return; }
    if (e.target.id === 'dashRestart'){ restart(); return; }
    if (e.target.id === 'dashPause'){ if (!over){ paused = !paused; labelPause(); } return; }
  });
  m.addEventListener('pointerup', () => release());

  const up = e => { if (e.key === ' ' || e.key === 'ArrowUp') release(); };

  const key = e => {
    if (!document.getElementById('dashC')){
      document.removeEventListener('keydown', key);
      document.removeEventListener('keyup', up);
      return;
    }
    if (e.key === ' ' || e.key === 'ArrowUp'){
      e.preventDefault();
      if (over) restart(); else jump();
    }
    if (e.key.toLowerCase() === 'p' && !over){ paused = !paused; labelPause(); }
  };

  document.addEventListener('keydown', key);
  document.addEventListener('keyup', up);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !over && !paused){ paused = true; labelPause(); }
  });

  draw();
}

/* ---------------- BREAKOUT ---------------- */

function breakoutGame(m){
  m.innerHTML = `
    <p>Breek alle blokken. Muis, vinger of pijltjes.</p>
    <div class="arcade-hud">
      <span class="arcade-chip">Score <b id="boScore">0</b></span>
      <span class="arcade-chip">Levens <b id="boLives">3</b></span>
      <button class="arcade-chip act" id="boRestart">Restart</button>
    </div>
    <canvas id="boC" width="480" height="320"></canvas>
    <div class="game-controls">
      <button class="btn secondary" data-bo="left">←</button>
      <button class="btn secondary" data-bo="right">→</button>
      <button class="btn" data-bo="launch">Launch</button>
    </div>
  `;

  const c = aliveCanvas('boC');
  const ctx = c.getContext('2d');
  const W = 480, H = 320;
  const COLS = 9, ROWS = 5, BW = 44, BH = 18, PAD = 6, TOP = 46;
  const palette = ['#76e3c0', '#8af0ce', '#4fbfa1', '#2f8f78', '#e8c877'];

  let paddle = { x: W / 2 - 42, w: 84, h: 10 };
  let ball = { x: W / 2, y: H - 40, vx: 0, vy: 0, stuck: true };
  let bricks = [], score = 0, lives = 3, left = false, right = false, over = false;

  function buildBricks(){
    bricks = [];
    for (let r = 0; r < ROWS; r++){
      for (let k = 0; k < COLS; k++){
        bricks.push({ x: 16 + k * (BW + PAD), y: TOP + r * (BH + PAD), w: BW, h: BH, row: r, alive: true });
      }
    }
  }

  function launch(){
    if (!ball.stuck || over) return;
    ball.stuck = false;
    ball.vx = 3.4;
    ball.vy = -4.2;
  }

  function resetBall(){
    ball = { x: paddle.x + paddle.w / 2, y: H - 44, vx: 0, vy: 0, stuck: true };
  }

  function paint(){
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1a29');
    bg.addColorStop(1, '#07131f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    bricks.forEach(b => {
      if (!b.alive) return;
      const col = palette[b.row % palette.length];
      const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(20,50,60,.85)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 5) : ctx.rect(b.x, b.y, b.w, b.h);
      ctx.fill();
    });

    ctx.save();
    ctx.shadowColor = GAME_MINT;
    ctx.shadowBlur = 14;
    ctx.fillStyle = GAME_MINT;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(paddle.x, H - 26, paddle.w, paddle.h, 6) : ctx.rect(paddle.x, H - 26, paddle.w, paddle.h);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f2fffa';
    ctx.fill();
    ctx.restore();

    const s = document.getElementById('boScore');
    if (s) s.textContent = String(score);
    const l = document.getElementById('boLives');
    if (l) l.textContent = String(lives);
  }

  function endIfDone(){
    if (over) return;
    if (bricks.every(b => !b.alive)){
      over = true;
      if (typeof record === 'function') record('Breakout', score);
      paint();
      ctx.fillStyle = 'rgba(6,20,28,.82)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = GAME_MINT;
      ctx.font = '700 22px Space Grotesk, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Alles vrij! Score ' + score, W / 2, H / 2);
    }
  }

  function step(dt){
    const k = dt / 16;
    if (over){ paint(); return; }

    if (left) paddle.x -= 7 * k;
    if (right) paddle.x += 7 * k;
    paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));
    if (ball.stuck){ ball.x = paddle.x + paddle.w / 2; ball.y = H - 44; }

    if (!ball.stuck){
      ball.x += ball.vx * k;
      ball.y += ball.vy * k;

      if (ball.x < 7){ ball.x = 7; ball.vx *= -1; }
      if (ball.x > W - 7){ ball.x = W - 7; ball.vx *= -1; }
      if (ball.y < 7){ ball.y = 7; ball.vy *= -1; }

      if (ball.y > H - 32 && ball.y < H - 16 && ball.x > paddle.x - 6 && ball.x < paddle.x + paddle.w + 6 && ball.vy > 0){
        ball.vy = -Math.abs(ball.vy);
        const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
        ball.vx = hit * 5.2;
      }

      bricks.forEach(b => {
        if (!b.alive) return;
        if (ball.x > b.x - 5 && ball.x < b.x + b.w + 5 && ball.y > b.y - 5 && ball.y < b.y + b.h + 5){
          b.alive = false;
          score += 10;
          ball.vy *= -1;
        }
      });

      if (ball.y > H + 10){
        lives -= 1;
        if (lives <= 0){
          over = true;
          if (typeof record === 'function') record('Breakout', score);
        } else {
          resetBall();
        }
      }
    }

    paint();
    endIfDone();
  }

  buildBricks();
  resetBall();
  const stop = loopWhile(c, step);

  const move = e => {
    const r = c.getBoundingClientRect();
    const x = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) / r.width * W;
    paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
  };
  c.addEventListener('mousemove', move);
  c.addEventListener('touchmove', e => { e.preventDefault(); move(e); }, { passive: false });
  c.addEventListener('click', launch);

  const down = e => {
    const b = e.target.closest('[data-bo]');
    if (!b) return;
    const a = b.dataset.bo;
    if (a === 'left') left = true;
    if (a === 'right') right = true;
    if (a === 'launch') launch();
  };
  const up = e => {
    const b = e.target.closest('[data-bo]');
    if (!b) return;
    if (b.dataset.bo === 'left') left = false;
    if (b.dataset.bo === 'right') right = false;
  };
  m.addEventListener('pointerdown', down);
  m.addEventListener('pointerup', up);

  const key = e => {
    if (e.key === 'ArrowLeft'){ left = true; e.preventDefault(); }
    if (e.key === 'ArrowRight'){ right = true; e.preventDefault(); }
    if (e.key === ' ' || e.key === 'Enter'){ launch(); e.preventDefault(); }
  };
  const keyUp = e => {
    if (e.key === 'ArrowLeft') left = false;
    if (e.key === 'ArrowRight') right = false;
  };
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', keyUp);

  const restart = e => {
    if (e.target.id !== 'boRestart') return;
    score = 0; lives = 3; over = false;
    buildBricks(); resetBall();
  };
  m.addEventListener('click', restart);

  return () => {
    stop();
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', keyUp);
  };
}

/* ---------------- VYNE BIRD ---------------- */

function birdGame(m){
  m.innerHTML = `
    <p>Tik of spatie om te fladderen. Ontwijk de buizen.</p>
    <div class="arcade-hud">
      <span class="arcade-chip">Score <b id="bdScore">0</b></span>
      <span class="arcade-chip">Best <b id="bdBest">0</b></span>
      <button class="arcade-chip act" id="bdRestart">Restart</button>
    </div>
    <canvas id="bdC" width="420" height="480"></canvas>
    <div class="game-controls">
      <button class="btn" data-bd="flap">Flap ↑</button>
    </div>
  `;

  const c = aliveCanvas('bdC');
  const ctx = c.getContext('2d');
  const W = 420, H = 480;
  const GAP = 150, PIPE_W = 62, SPEED = 2.4, GRAV = 0.42, FLAP = -7.2;

  let y = H / 2, vy = 0, score = 0, over = false, started = false;
  let pipes = [], spawn = 0, best = Number(localStorage.getItem('vyne_best_bird') || 0);
  const stars = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + .4 }));

  const bestEl = () => document.getElementById('bdBest');
  if (bestEl()) bestEl().textContent = String(best);

  function reset(){
    y = H / 2; vy = 0; score = 0; over = false; started = false;
    pipes = []; spawn = 0;
  }

  function flap(){
    if (over){ return; }
    started = true;
    vy = FLAP;
  }

  function paint(){
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0d2135');
    sky.addColorStop(.65, '#0a1a29');
    sky.addColorStop(1, '#07131f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(180,255,224,.28)';
    stars.forEach(s => { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); });

    pipes.forEach(p => {
      const g = ctx.createLinearGradient(p.x, 0, p.x + PIPE_W, 0);
      g.addColorStop(0, '#1f6b57');
      g.addColorStop(.5, '#76e3c0');
      g.addColorStop(1, '#1f6b57');
      ctx.fillStyle = g;
      ctx.fillRect(p.x, 0, PIPE_W, p.top);
      ctx.fillRect(p.x, p.top + GAP, PIPE_W, H - p.top - GAP);
    });

    ctx.save();
    ctx.shadowColor = '#e8c877';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(110, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#f5d98a';
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#0a1a29';
    ctx.beginPath();
    ctx.arc(114, y - 3, 2.4, 0, Math.PI * 2);
    ctx.fill();

    const s = document.getElementById('bdScore');
    if (s) s.textContent = String(score);

    if (!started){
      ctx.fillStyle = '#dfffee';
      ctx.font = '600 15px DM Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Tik om te starten', W / 2, H / 2 + 70);
    }

    if (over){
      ctx.fillStyle = 'rgba(6,18,26,.82)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = GAME_MINT;
      ctx.font = '700 22px Space Grotesk, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Game over', W / 2, H / 2 - 12);
      ctx.fillStyle = '#dfffee';
      ctx.font = '600 15px DM Sans, sans-serif';
      ctx.fillText('Score ' + score + ' · best ' + best, W / 2, H / 2 + 18);
    }
  }

  function step(dt){
    const k = dt / 16;
    if (!over && started){
      vy += GRAV * k;
      y += vy * k;

      spawn -= k;
      if (spawn <= 0){
        const top = 70 + Math.random() * (H - GAP - 190);
        pipes.push({ x: W + 10, top, scored: false });
        spawn = 88;
      }

      pipes.forEach(p => {
        p.x -= SPEED * k;
        if (!p.scored && p.x + PIPE_W < 110){ p.scored = true; score += 1; }
      });
      pipes = pipes.filter(p => p.x > -PIPE_W - 5);

      if (y > H - 16 || y < 12){
        over = true;
      }
      pipes.forEach(p => {
        if (110 + 11 > p.x && 110 - 11 < p.x + PIPE_W){
          if (y - 11 < p.top || y + 11 > p.top + GAP) over = true;
        }
      });

      if (over){
        if (score > best){
          best = score;
          localStorage.setItem('vyne_best_bird', String(best));
          if (bestEl()) bestEl().textContent = String(best);
        }
        if (typeof record === 'function') record('VYNE Bird', score);
      }
    }
    paint();
  }

  const stop = loopWhile(c, step);

  c.addEventListener('click', flap);
  c.addEventListener('touchstart', e => { e.preventDefault(); flap(); }, { passive: false });
  m.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-bd]')) flap();
    if (e.target.id === 'bdRestart') reset();
  });
  const key = e => {
    if (e.code === 'Space' || e.key === 'ArrowUp'){ flap(); e.preventDefault(); }
  };
  window.addEventListener('keydown', key);

  return () => {
    stop();
    window.removeEventListener('keydown', key);
  };
}

/* ---------------- VYNE RACING ---------------- */

function racingGame(m){
  const best = (saved('scores', []) || []).filter(function(s){ return s.game === 'VYNE Racing'; })
    .reduce(function(a,b){ return Math.max(a, Number(b.score) || 0); }, 0);

  m.innerHTML =
    '<div class="arcade-hud">' +
      '<span class="arcade-chip">Score <b id="rcScore">0</b></span>' +
      '<span class="arcade-chip">Best <b id="rcBest">' + best + '</b></span>' +
      '<button class="arcade-chip act" id="rcRestart">Restart</button>' +
    '</div>' +
    '<canvas id="rcC" width="480" height="300" style="width:100%;max-width:480px;background:#07131e;border-radius:12px;touch-action:none;display:block;margin:0 auto"></canvas>' +
    '<div class="game-controls">' +
      '<button class="btn secondary" data-rc="left">\u2190</button>' +
      '<button class="btn secondary" data-rc="right">\u2192</button>' +
    '</div>' +
    '<p class="muted" style="margin:8px 0 0;font-size:11px">Sleep over de weg of gebruik de pijlen. Hoe langer je rijdt, hoe sneller het gaat.</p>';

  const c = aliveCanvas('rcC');
  const ctx = c.getContext('2d');
  const W = 480, H = 300;
  const ROAD_L = 60, ROAD_R = W - 60;

  let car = { x: W / 2 - 18, y: H - 74, w: 36, h: 54 };
  let targetX = car.x;
  let speed = 190, dist = 0, cars = [], over = false, spawnIn = 0.9, bestNow = best;

  function reset(){
    car.x = W / 2 - 18; targetX = car.x;
    speed = 190; dist = 0; cars = []; over = false; spawnIn = 0.9;
    const el = document.getElementById('rcScore'); if (el) el.textContent = '0';
  }

  function spawnCar(){
    const w = 32 + Math.random() * 10;
    const x = ROAD_L + 10 + Math.random() * (ROAD_R - ROAD_L - w - 20);
    cars.push({ x: x, y: -80, w: w, h: 50 + Math.random() * 14, hue: Math.random() < 0.5 ? '#e8785f' : '#e8c877' });
  }

  function die(){
    over = true;
    const s = Math.floor(dist / 10);
    if (s > bestNow){
      bestNow = s;
      const el = document.getElementById('rcBest'); if (el) el.textContent = bestNow;
      record('VYNE Racing', s);
    }
  }

  function step(ms){
    const dt = Math.min(ms, 34) / 1000;
    if (!over){
      const diff = targetX - car.x;
      car.x += Math.max(-460 * dt, Math.min(460 * dt, diff));
      car.x = Math.max(ROAD_L + 4, Math.min(ROAD_R - car.w - 4, car.x));

      speed = Math.min(520, speed + 12 * dt);
      dist += speed * dt;

      spawnIn -= dt;
      if (spawnIn <= 0){ spawnCar(); spawnIn = Math.max(0.42, 0.95 - dist / 9000) + Math.random() * 0.3; }

      for (let i = 0; i < cars.length; i++){
        cars[i].y += (speed + 90) * dt;
        const o = cars[i];
        if (o.x < car.x + car.w - 6 && o.x + o.w > car.x + 6 && o.y < car.y + car.h - 6 && o.y + o.h > car.y + 6){
          die(); break;
        }
      }
      cars = cars.filter(function(o){ return o.y < H + 90; });

      const el = document.getElementById('rcScore');
      if (el){ const s = Math.floor(dist / 10); if (el.textContent !== String(s)) el.textContent = s; }
    }

    ctx.fillStyle = '#07131e';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0d2333';
    ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H);

    const off = dist % 60;
    ctx.strokeStyle = '#25566b';
    ctx.lineWidth = 3;
    for (let y = -off; y < H; y += 60){
      for (let x = ROAD_L + 24; x < ROAD_R - 10; x += 84){
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 28); ctx.stroke();
      }
    }

    ctx.strokeStyle = '#76e3c0';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(ROAD_L, 0); ctx.lineTo(ROAD_L, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ROAD_R, 0); ctx.lineTo(ROAD_R, H); ctx.stroke();

    cars.forEach(function(o){
      ctx.fillStyle = o.hue;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#06231c';
      ctx.fillRect(o.x + 6, o.y + 10, o.w - 12, 7);
      ctx.fillRect(o.x + 6, o.y + o.h - 17, o.w - 12, 7);
    });

    ctx.save();
    ctx.shadowColor = '#76e3c0aa'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#76e3c0';
    ctx.fillRect(car.x, car.y, car.w, car.h);
    ctx.restore();
    ctx.fillStyle = '#06231c';
    ctx.fillRect(car.x + 7, car.y + 9, car.w - 14, 8);
    ctx.fillRect(car.x + 7, car.y + car.h - 18, car.w - 14, 8);

    if (over){
      ctx.fillStyle = 'rgba(4,12,20,.76)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf4fb';
      ctx.font = 'bold 26px "Space Grotesk", sans-serif';
      ctx.fillText('CRASH', W / 2, H / 2 - 18);
      ctx.fillStyle = '#9fb6c8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('Score ' + Math.floor(dist / 10) + ' \u00b7 best ' + bestNow, W / 2, H / 2 + 10);
      ctx.fillStyle = '#76e3c0';
      ctx.font = '12px sans-serif';
      ctx.fillText('Tik om opnieuw te starten', W / 2, H / 2 + 36);
      ctx.textAlign = 'left';
    }
  }

  let left = false, right = false;

  function toCanvasX(e){
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W / r.width);
    targetX = Math.max(ROAD_L + 4, Math.min(ROAD_R - car.w - 4, x - car.w / 2));
  }

  c.addEventListener('pointerdown', function(e){ e.preventDefault(); if (over){ reset(); return; } toCanvasX(e); });
  c.addEventListener('pointermove', function(e){ if (e.buttons > 0 || e.pointerType === 'touch') toCanvasX(e); });

  const stage = (c.closest && c.closest('.game-stage')) || m;
  stage.addEventListener('pointerdown', function(e){
    const b = e.target.closest && e.target.closest('[data-rc]');
    if (b){ left = b.dataset.rc === 'left'; right = b.dataset.rc === 'right'; }
  });
  stage.addEventListener('pointerup', function(){ left = false; right = false; });
  stage.addEventListener('click', function(e){
    if (e.target && e.target.id === 'rcRestart'){ reset(); return; }
    const b = e.target.closest && e.target.closest('[data-rc]');
    if (b){ targetX += (b.dataset.rc === 'left' ? -46 : 46); }
  });

  document.addEventListener('keydown', function(e){
    if (!document.getElementById('rcC')) return;
    if (e.key === 'ArrowLeft'){ left = true; e.preventDefault(); }
    if (e.key === 'ArrowRight'){ right = true; e.preventDefault(); }
    if (e.key === ' ' && over){ reset(); e.preventDefault(); }
  });
  document.addEventListener('keyup', function(e){
    if (e.key === 'ArrowLeft') left = false;
    if (e.key === 'ArrowRight') right = false;
  });

  const baseStep = step;
  loopWhile(c, function(ms){
    if (left) targetX -= ms * 0.55;
    if (right) targetX += ms * 0.55;
    targetX = Math.max(ROAD_L + 4, Math.min(ROAD_R - car.w - 4, targetX));
    baseStep(ms);
  });
}

/* ---------------- PIXEL QUEST ---------------- */

function pixelGame(m){
  const best = (saved('scores', []) || []).filter(function(s){ return s.game === 'Pixel Quest'; })
    .reduce(function(a,b){ return Math.max(a, Number(b.score) || 0); }, 0);

  m.innerHTML =
    '<div class="arcade-hud">' +
      '<span class="arcade-chip">Gems <b id="pxScore">0</b></span>' +
      '<span class="arcade-chip">Best <b id="pxBest">' + best + '</b></span>' +
      '<button class="arcade-chip act" id="pxRestart">Restart</button>' +
    '</div>' +
    '<canvas id="pxC" width="480" height="300" style="width:100%;max-width:480px;background:#08131f;border-radius:12px;touch-action:none;display:block;margin:0 auto"></canvas>' +
    '<div class="game-controls">' +
      '<button class="btn secondary" data-px="up">\u2191</button>' +
      '<button class="btn secondary" data-px="left">\u2190</button>' +
      '<button class="btn secondary" data-px="down">\u2193</button>' +
      '<button class="btn secondary" data-px="right">\u2192</button>' +
    '</div>' +
    '<p class="muted" style="margin:8px 0 0;font-size:11px">Pak alle gems, mijd de spoken. Pijltjes, swipen of de knoppen.</p>';

  const c = aliveCanvas('pxC');
  const ctx = c.getContext('2d');
  const CELL = 30, COLS = 16, ROWS = 10;
  const W = COLS * CELL, H = ROWS * CELL;

  let player = { x: 8, y: 5 };
  let gems = [], ghosts = [], score = 0, over = false, bestNow = best, tick = 0;

  function freeCell(){
    for (let i = 0; i < 200; i++){
      const x = Math.floor(Math.random() * COLS), y = Math.floor(Math.random() * ROWS);
      if (x === player.x && y === player.y) continue;
      if (gems.some(function(g){ return g.x === x && g.y === y; })) continue;
      if (ghosts.some(function(g){ return g.x === x && g.y === y; })) continue;
      return { x: x, y: y };
    }
    return { x: 0, y: 0 };
  }

  function spawnGems(n){
    for (let i = 0; i < n; i++) gems.push(freeCell());
  }

  function reset(){
    player = { x: 8, y: 5 };
    gems = []; ghosts = [];
    score = 0; over = false; tick = 0;
    spawnGems(8);
    ghosts.push(freeCell(), freeCell());
    const el = document.getElementById('pxScore'); if (el) el.textContent = '0';
  }

  function move(dx, dy){
    if (over) return;
    const nx = Math.max(0, Math.min(COLS - 1, player.x + dx));
    const ny = Math.max(0, Math.min(ROWS - 1, player.y + dy));
    player.x = nx; player.y = ny;

    const hitGem = gems.findIndex(function(g){ return g.x === player.x && g.y === player.y; });
    if (hitGem >= 0){
      gems.splice(hitGem, 1);
      score += 1;
      const el = document.getElementById('pxScore'); if (el) el.textContent = score;
      if (!gems.length) spawnGems(8);
    }

    if (ghosts.some(function(g){ return g.x === player.x && g.y === player.y; })) die();
  }

  function die(){
    if (over) return;
    over = true;
    if (score > bestNow){
      bestNow = score;
      const el = document.getElementById('pxBest'); if (el) el.textContent = bestNow;
      record('Pixel Quest', score);
    }
  }

  function stepGhosts(){
    ghosts.forEach(function(g){
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      const d = dirs[Math.floor(Math.random() * 4)];
      g.x = Math.max(0, Math.min(COLS - 1, g.x + d[0]));
      g.y = Math.max(0, Math.min(ROWS - 1, g.y + d[1]));
      if (g.x === player.x && g.y === player.y) die();
    });
  }

  function draw(){
    ctx.fillStyle = '#08131f';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#123047';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++){ ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, H); ctx.stroke(); }
    for (let y = 0; y <= ROWS; y++){ ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(W, y * CELL); ctx.stroke(); }

    gems.forEach(function(g){
      ctx.fillStyle = '#e8c877';
      const cx = g.x * CELL + CELL / 2, cy = g.y * CELL + CELL / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy + 8); ctx.lineTo(cx - 8, cy);
      ctx.closePath(); ctx.fill();
    });

    ghosts.forEach(function(g){
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.arc(g.x * CELL + CELL / 2, g.y * CELL + CELL / 2 - 3, 10, Math.PI, 0);
      ctx.lineTo(g.x * CELL + CELL - 5, g.y * CELL + CELL - 5);
      ctx.lineTo(g.x * CELL + 5, g.y * CELL + CELL - 5);
      ctx.closePath(); ctx.fill();
    });

    ctx.save();
    ctx.shadowColor = '#76e3c0aa'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#76e3c0';
    ctx.fillRect(player.x * CELL + 5, player.y * CELL + 5, CELL - 10, CELL - 10);
    ctx.restore();

    if (over){
      ctx.fillStyle = 'rgba(4,12,20,.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf4fb';
      ctx.font = 'bold 24px "Space Grotesk", sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 16);
      ctx.fillStyle = '#9fb6c8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(score + ' gems \u00b7 best ' + bestNow, W / 2, H / 2 + 12);
      ctx.fillStyle = '#76e3c0';
      ctx.font = '12px sans-serif';
      ctx.fillText('Tik om opnieuw te starten', W / 2, H / 2 + 38);
      ctx.textAlign = 'left';
    }
  }

  function step(ms){
    tick += ms;
    if (!over && tick > 420){ tick = 0; stepGhosts(); }
    draw();
  }

  let sx = 0, sy = 0;

  c.addEventListener('pointerdown', function(e){
    e.preventDefault();
    if (over){ reset(); return; }
    sx = e.clientX; sy = e.clientY;
  });

  c.addEventListener('pointerup', function(e){
    if (over) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1, 0);
    else move(0, dy > 0 ? 1 : -1);
  });

  const stage = (c.closest && c.closest('.game-stage')) || m;
  stage.addEventListener('click', function(e){
    const b = e.target.closest && e.target.closest('[data-px]');
    if (e.target && e.target.id === 'pxRestart'){ reset(); return; }
    if (!b) return;
    const dir = b.dataset.px;
    if (dir === 'up') move(0, -1);
    if (dir === 'down') move(0, 1);
    if (dir === 'left') move(-1, 0);
    if (dir === 'right') move(1, 0);
  });

  document.addEventListener('keydown', function(e){
    if (!document.getElementById('pxC')) return;
    if (e.key === 'ArrowUp' || e.key === 'w'){ move(0, -1); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 's'){ move(0, 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'a'){ move(-1, 0); e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd'){ move(1, 0); e.preventDefault(); }
    if (e.key === ' ' && over){ reset(); e.preventDefault(); }
  });

  reset();
  loopWhile(c, step);
}

/* ---------------- ASTRO RUN ---------------- */

function astroGame(m){
  const best = (saved('scores', []) || []).filter(function(s){ return s.game === 'Astro Run'; })
    .reduce(function(a,b){ return Math.max(a, Number(b.score) || 0); }, 0);

  m.innerHTML =
    '<div class="arcade-hud">' +
      '<span class="arcade-chip">Score <b id="asScore">0</b></span>' +
      '<span class="arcade-chip">Best <b id="asBest">' + best + '</b></span>' +
      '<button class="arcade-chip act" id="asRestart">Restart</button>' +
    '</div>' +
    '<canvas id="asC" width="480" height="300" style="width:100%;max-width:480px;background:#060f1a;border-radius:12px;touch-action:none;display:block;margin:0 auto"></canvas>' +
    '<div class="game-controls">' +
      '<button class="btn" data-as="thrust" style="width:100%;padding:15px;font-size:15px">STIJG</button>' +
    '</div>' +
    '<p class="muted" style="margin:8px 0 0;font-size:11px">Houd vast om te stijgen, laat los om te zakken. Mijd de astero\u00efden.</p>';

  const c = aliveCanvas('asC');
  const ctx = c.getContext('2d');
  const W = 480, H = 300;

  let ship = { y: H / 2, vy: 0, r: 13 };
  let rocks = [], dist = 0, speed = 170, over = false, spawnIn = 0.8, thrust = false, bestNow = best;

  function reset(){
    ship = { y: H / 2, vy: 0, r: 13 };
    rocks = []; dist = 0; speed = 170; over = false; spawnIn = 0.8; thrust = false;
    const el = document.getElementById('asScore'); if (el) el.textContent = '0';
  }

  function spawnRock(){
    const gapY = 40 + Math.random() * (H - 140);
    const gap = 96;
    rocks.push({ x: W + 30, gapY: gapY, gap: gap, w: 30 + Math.random() * 16, passed: false });
  }

  function die(){
    if (over) return;
    over = true;
    const s = Math.floor(dist / 12);
    if (s > bestNow){
      bestNow = s;
      const el = document.getElementById('asBest'); if (el) el.textContent = bestNow;
      record('Astro Run', s);
    }
  }

  function step(ms){
    const dt = Math.min(ms, 34) / 1000;

    if (!over){
      ship.vy += (thrust ? -1900 : 1250) * dt;
      ship.vy = Math.max(-420, Math.min(420, ship.vy));
      ship.y += ship.vy * dt;
      if (ship.y < ship.r + 6){ ship.y = ship.r + 6; if (ship.vy < 0) ship.vy = 0; }
      if (ship.y > H - ship.r - 6){ ship.y = H - ship.r - 6; if (ship.vy > 0) ship.vy = 0; }

      speed = Math.min(430, speed + 9 * dt);
      dist += speed * dt;

      spawnIn -= dt;
      if (spawnIn <= 0){ spawnRock(); spawnIn = Math.max(0.55, 1.0 - dist / 12000) + Math.random() * 0.3; }

      for (let i = 0; i < rocks.length; i++){
        const o = rocks[i];
        o.x -= speed * dt;
        const inX = o.x < 70 + ship.r && o.x + o.w > 70 - ship.r;
        if (inX){
          const top = o.gapY - o.gap / 2;
          const bottom = o.gapY + o.gap / 2;
          if (ship.y - ship.r < top || ship.y + ship.r > bottom){ die(); break; }
        }
      }
      rocks = rocks.filter(function(o){ return o.x + o.w > -30; });

      const el = document.getElementById('asScore');
      if (el){ const s = Math.floor(dist / 12); if (el.textContent !== String(s)) el.textContent = s; }
    }

    ctx.fillStyle = '#060f1a';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#dff7ee';
    for (let i = 0; i < 40; i++){
      const sx = ((i * 97 - dist * 0.25) % W + W) % W;
      const sy = (i * 53) % H;
      ctx.globalAlpha = 0.15 + (i % 3) * 0.12;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    rocks.forEach(function(o){
      ctx.fillStyle = '#2b4a63';
      ctx.fillRect(o.x, 0, o.w, o.gapY - o.gap / 2);
      ctx.fillRect(o.x, o.gapY + o.gap / 2, o.w, H - (o.gapY + o.gap / 2));
      ctx.fillStyle = '#76e3c0';
      ctx.fillRect(o.x, o.gapY - o.gap / 2 - 4, o.w, 4);
      ctx.fillRect(o.x, o.gapY + o.gap / 2, o.w, 4);
    });

    ctx.save();
    ctx.shadowColor = '#76e3c0aa'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#76e3c0';
    ctx.beginPath();
    ctx.moveTo(70 + ship.r, ship.y);
    ctx.lineTo(70 - ship.r, ship.y - ship.r);
    ctx.lineTo(70 - ship.r + 5, ship.y);
    ctx.lineTo(70 - ship.r, ship.y + ship.r);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    if (over){
      ctx.fillStyle = 'rgba(3,10,18,.8)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf4fb';
      ctx.font = 'bold 24px "Space Grotesk", sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 16);
      ctx.fillStyle = '#9fb6c8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('Score ' + Math.floor(dist / 12) + ' \u00b7 best ' + bestNow, W / 2, H / 2 + 12);
      ctx.fillStyle = '#76e3c0';
      ctx.font = '12px sans-serif';
      ctx.fillText('Tik om opnieuw te starten', W / 2, H / 2 + 38);
      ctx.textAlign = 'left';
    }
  }

  c.addEventListener('pointerdown', function(e){ e.preventDefault(); if (over){ reset(); return; } thrust = true; });
  c.addEventListener('pointerup', function(){ thrust = false; });
  c.addEventListener('pointercancel', function(){ thrust = false; });
  c.addEventListener('pointerleave', function(){ thrust = false; });

  const stage = (c.closest && c.closest('.game-stage')) || m;
  stage.addEventListener('pointerdown', function(e){
    const b = e.target.closest && e.target.closest('[data-as]');
    if (b){ thrust = true; if (e.cancelable) e.preventDefault(); }
  });
  stage.addEventListener('pointerup', function(){ thrust = false; });
  stage.addEventListener('click', function(e){
    if (e.target && e.target.id === 'asRestart') reset();
  });

  document.addEventListener('keydown', function(e){
    if (!document.getElementById('asC')) return;
    if (e.key === ' ' || e.key === 'ArrowUp'){ e.preventDefault(); if (over) reset(); else thrust = true; }
  });
  document.addEventListener('keyup', function(e){
    if (e.key === ' ' || e.key === 'ArrowUp') thrust = false;
  });

  loopWhile(c, step);
}
