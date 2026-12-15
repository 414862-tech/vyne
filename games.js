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
  let ps = 0, as = 0, move = 0;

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

  m.addEventListener('click', e => {
    const b = e.target.closest('[data-pong]');
    if(b) move = b.dataset.pong === 'up' ? -1 : 1;
    if(e.target.id === 'pongRestart'){ ps = 0; as = 0; resetBall(-1); }
  });

  m.addEventListener('pointerdown', e => {
    if(e.target.closest('[data-pong]')) return;
    const r = c.getBoundingClientRect();
    player = (e.clientY - r.top) * (H / r.height) - 29;
    player = Math.max(0, Math.min(H - 58, player));
  });

  const key = e => {
    if(!document.getElementById('pongC')){ document.removeEventListener('keydown', key); return; }
    if(e.key === 'ArrowUp') { move = -1; e.preventDefault(); }
    if(e.key === 'ArrowDown') { move = 1; e.preventDefault(); }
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
  m.innerHTML = `
    <p>Spatie of tik om te springen. Ontwijk de blokken.</p>
    <canvas id="dashC" width="480" height="220" style="width:100%;max-width:480px;background:${GAME_INK};border-radius:12px"></canvas>
    <div class="game-controls">
      <button class="btn" data-dash="jump">Jump</button>
    </div>
    <p id="dashScore">Score: 0</p>
  `;

  const c = aliveCanvas('dashC');
  const ctx = c.getContext('2d');
  const W = 480, H = 220;

  let y = 0, vy = 0, jumping = false;
  let speed = 4.2, dist = 0, obstacles = [], over = false, spawn = 0;

  function jump(){
    if(over) return;
    if(!jumping){ vy = -8.6; jumping = true; }
  }

  function step(dt){
    if(over) return;
    const k = dt / 16;

    vy += 0.55 * k;
    y += vy * k;

    if(y > 0){ y = 0; vy = 0; jumping = false; }

    speed += 0.0007 * dt;
    dist += speed * k;
    spawn += dt;

    if(spawn > Math.max(620, 1100 - dist / 30)){
      spawn = 0;
      obstacles.push({ x: W + 20, w: 18 + Math.random() * 14, h: 26 + Math.random() * 26 });
    }

    obstacles.forEach(o => { o.x -= speed * k; });
    obstacles = obstacles.filter(o => o.x + o.w > -10);

    const baseY = H - 44;

    obstacles.forEach(o => {
      const ox = o.x, oy = baseY - o.h;
      if(ox < 66 && ox + o.w > 38 && y + 32 > oy){
        over = true;
        record('VYNE Dash', Math.floor(dist / 10));
        notify('Dash klaar · ' + Math.floor(dist / 10));
      }
    });

    draw();
  }

  function draw(){
    ctx.fillStyle = GAME_INK;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = GAME_LINE;
    ctx.beginPath(); ctx.moveTo(0, H - 44); ctx.lineTo(W, H - 44); ctx.stroke();

    ctx.fillStyle = GAME_MINT;
    ctx.fillRect(38, H - 44 - 32 + y, 28, 32);

    ctx.fillStyle = GAME_TEXT;
    obstacles.forEach(o => ctx.fillRect(o.x, H - 44 - o.h, o.w, o.h));

    ctx.fillStyle = '#7d97a6';
    ctx.font = '12px sans-serif';
    ctx.fillText('SCORE ' + Math.floor(dist / 10), 14, 22);

    if(over){
      ctx.fillStyle = '#ffb4a9';
      ctx.fillText('GAME OVER — tap jump om opnieuw', 130, 100);
    }
  }

  const stop = loopWhile(c, step);

  function restart(){
    over = false; y = 0; vy = 0; jumping = false;
    speed = 4.2; dist = 0; obstacles = []; spawn = 0;
  }

  m.addEventListener('click', e => {
    if(over) { restart(); return; }
    if(e.target.closest('[data-dash]')) jump();
  });

  m.addEventListener('pointerdown', e => {
    if(!over && !e.target.closest('button')) jump();
  });

  const key = e => {
    if(!document.getElementById('dashC')){ document.removeEventListener('keydown', key); return; }
    if(e.key === ' ' || e.key === 'ArrowUp'){
      e.preventDefault();
      if(over) restart(); else jump();
    }
  };

  document.addEventListener('keydown', key);
  draw();
}
