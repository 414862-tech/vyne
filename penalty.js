/* ============================================================
   VYNE PENALTY CUP — 5 strafschoppen, mik op een hoek, timing
   ============================================================ */
(function(){
  'use strict';

  const W = 720, H = 960, TAU = Math.PI * 2;
  const BALL_START = { x: 360, y: 786 };
  const COLS = [218, 360, 502];
  const ROWS = [286, 378];
  const RULES = { perfect: 0.09, goed: 0.20, matig: 0.32, period: 1.8 };
  const TARGETS = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) TARGETS.push({ col: c, row: r, x: COLS[c], y: ROWS[r] });

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function easeOut(p){ p = clamp(p, 0, 1); return 1 - Math.pow(1 - p, 3); }

  function timingGrade(pos){
    const d = Math.abs(pos - 0.5);
    if (d <= RULES.perfect) return 'perfect';
    if (d <= RULES.goed) return 'goed';
    if (d <= RULES.matig) return 'matig';
    return 'slecht';
  }

  function keeperLane(rnd, targetCol){
    const v = typeof rnd === 'function' ? rnd() : Math.random();
    if (targetCol === 1) {
      // centraal schot: keeper blijft vaker staan of springt op, maar duikt ook vaak genoeg
      if (v < 0.46) return 0;
      if (v < 0.73) return -1;
      return 1;
    }
    // schot in de hoek: keeper duikt bijna altijd naar een kant
    if (v < 0.46) return -1;
    if (v < 0.54) return 0;
    return 1;
  }

  /* Bepaalt uitslag, keeperduik en basispunten los van de timing-streak. */
  function resolvePenalty(target, pos, rnd){
    const grade = timingGrade(pos);
    let effCol = target.col;
    if (grade !== 'slecht' && grade === 'matig' && target.col !== 1) effCol = 1; // bal krult naar binnen
    const lane = keeperLane(rnd, effCol);
    let result;
    if (grade === 'slecht') {
      result = 'wide';
    } else {
      const same = lane === effCol - 1;
      if (grade === 'perfect' && target.row === 0 && effCol !== 1) result = 'goal'; // onhoudbare tophoek
      else if (same) result = 'save';
      else result = 'goal';
    }
    const topCorner = target.row === 0 && target.col !== 1 && effCol === target.col;
    const base = result === 'goal' ? 100 + (grade === 'perfect' ? 50 : grade === 'goed' ? 25 : 0) + (topCorner ? 25 : 0) : 0;
    return { grade: grade, result: result, keeperLane: lane, effCol: effCol, base: base };
  }

  function streakBonus(streak){
    return Math.max(0, Math.min(4, (Number(streak) || 0) - 1)) * 25;
  }

  function rr(c, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function makeBackground(){
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const b = off.getContext('2d');

    let g = b.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#040e19');
    g.addColorStop(0.42, '#071b28');
    g.addColorStop(1, '#06151e');
    b.fillStyle = g; b.fillRect(0, 0, W, H);

    function glow(x, y, rad, col){
      const rg = b.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = rg; b.beginPath(); b.arc(x, y, rad, 0, TAU); b.fill();
    }
    glow(76, 88, 250, 'rgba(118,227,192,.20)');
    glow(644, 88, 250, 'rgba(242,207,107,.17)');

    // lichtmasten
    b.fillStyle = 'rgba(210,255,244,.82)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      b.beginPath(); b.arc(44 + i * 18, 53 + j * 12, 3.4, 0, TAU); b.fill();
      b.beginPath(); b.arc(676 - i * 18, 53 + j * 12, 3.4, 0, TAU); b.fill();
    }

    // tribunes
    let sg = b.createLinearGradient(0, 40, 0, 206);
    sg.addColorStop(0, 'rgba(6,20,32,.2)');
    sg.addColorStop(0.35, '#0c2637');
    sg.addColorStop(1, '#081a28');
    b.fillStyle = sg; b.fillRect(0, 42, W, 164);

    let seed = 20261218;
    function rnd(){ seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    const crowd = ['rgba(118,227,192,.42)', 'rgba(242,207,107,.40)', 'rgba(214,240,255,.28)', 'rgba(132,176,222,.32)', 'rgba(255,255,255,.15)'];
    for (let row = 0; row < 13; row++) {
      const y = 57 + row * 8.6;
      for (let x = -8 + (row % 2) * 6; x < W + 8; x += 12) {
        if (rnd() < 0.72) {
          b.fillStyle = crowd[Math.floor(rnd() * crowd.length)];
          b.beginPath(); b.arc(x + rnd() * 4, y + rnd() * 2, 1.5 + rnd() * 1.5, 0, TAU); b.fill();
        }
      }
    }
    let fade = b.createLinearGradient(0, 130, 0, 206);
    fade.addColorStop(0, 'rgba(4,14,24,0)'); fade.addColorStop(1, 'rgba(4,14,24,.9)');
    b.fillStyle = fade; b.fillRect(0, 130, W, 76);

    // stadionbord
    b.fillStyle = 'rgba(4,16,26,.82)'; b.fillRect(0, 154, W, 40);
    b.strokeStyle = 'rgba(118,227,192,.25)'; b.lineWidth = 1.5;
    b.beginPath(); b.moveTo(0, 154); b.lineTo(W, 154); b.moveTo(0, 194); b.lineTo(W, 194); b.stroke();
    b.fillStyle = '#f2cf6b';
    b.font = '800 23px system-ui, -apple-system, Segoe UI, Arial, sans-serif';
    b.textAlign = 'center'; b.textBaseline = 'middle';
    b.fillText('VYNE PENALTY CUP', W / 2, 175);
    b.strokeStyle = 'rgba(242,207,107,.48)'; b.lineWidth = 2;
    b.beginPath(); b.moveTo(176, 175); b.lineTo(246, 175); b.moveTo(W - 246, 175); b.lineTo(W - 176, 175); b.stroke();

    // veld
    let pg = b.createLinearGradient(0, 446, 0, H);
    pg.addColorStop(0, '#0e3a3b'); pg.addColorStop(0.5, '#0b2c31'); pg.addColorStop(1, '#071b24');
    b.fillStyle = pg; b.fillRect(0, 446, W, H - 446);

    let y = 448, h = 8, alt = false;
    while (y < H) {
      if (alt) { b.fillStyle = 'rgba(255,255,255,.027)'; b.fillRect(0, y, W, h); }
      y += h; h *= 1.16; alt = !alt;
    }

    // belijning
    b.strokeStyle = 'rgba(213,255,241,.24)'; b.lineWidth = 4; b.lineCap = 'round';
    b.beginPath(); b.moveTo(0, 448); b.lineTo(W, 448); b.stroke();
    b.beginPath(); b.moveTo(68, 448); b.lineTo(5, 900); b.moveTo(652, 448); b.lineTo(715, 900); b.stroke();
    b.strokeStyle = 'rgba(213,255,241,.15)'; b.lineWidth = 3;
    b.beginPath(); b.moveTo(214, 448); b.lineTo(176, 580); b.lineTo(544, 580); b.lineTo(506, 448); b.stroke();
    // strafschopstip
    b.fillStyle = 'rgba(225,255,246,.58)';
    b.beginPath(); b.ellipse(360, 812, 21, 6, 0, 0, TAU); b.fill();

    // zijkanten van het net
    b.fillStyle = 'rgba(3,13,22,.34)';
    b.beginPath(); b.moveTo(144, 208); b.lineTo(108, 228); b.lineTo(108, 442); b.lineTo(144, 446); b.closePath(); b.fill();
    b.beginPath(); b.moveTo(576, 208); b.lineTo(612, 228); b.lineTo(612, 442); b.lineTo(576, 446); b.closePath(); b.fill();
    b.strokeStyle = 'rgba(200,255,237,.14)'; b.lineWidth = 1.1;
    for (let i = 1; i <= 5; i++) {
      const q = i / 6;
      const xl = lerp(144, 108, q), xr = lerp(576, 612, q);
      b.beginPath(); b.moveTo(xl, lerp(208, 228, q)); b.lineTo(xl, lerp(446, 442, q)); b.stroke();
      b.beginPath(); b.moveTo(xr, lerp(208, 228, q)); b.lineTo(xr, lerp(446, 442, q)); b.stroke();
    }

    // netvlak
    let ng = b.createLinearGradient(0, 206, 0, 446);
    ng.addColorStop(0, 'rgba(2,12,20,.64)'); ng.addColorStop(1, 'rgba(2,16,24,.38)');
    b.fillStyle = ng; b.fillRect(144, 206, 432, 240);
    b.strokeStyle = 'rgba(203,255,240,.16)'; b.lineWidth = 1.2;
    for (let x = 164; x < 576; x += 20) { b.beginPath(); b.moveTo(x, 208); b.lineTo(x, 446); b.stroke(); }
    for (let n = 226; n < 446; n += 18) { b.beginPath(); b.moveTo(144, n); b.lineTo(576, n); b.stroke(); }

    // doelpalen
    b.save();
    b.shadowColor = 'rgba(118,227,192,.55)'; b.shadowBlur = 24;
    b.fillStyle = '#e9fff7';
    rr(b, 130, 193, 15, 255, 6); b.fill();
    rr(b, 575, 193, 15, 255, 6); b.fill();
    rr(b, 130, 193, 460, 15, 6); b.fill();
    b.restore();
    b.strokeStyle = 'rgba(118,227,192,.42)'; b.lineWidth = 1.6;
    b.strokeRect(144, 208, 432, 238);

    return off;
  }

  function drawBall(c, x, y, r, rot){
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    const rg = c.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.1, 0, 0, r * 1.05);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.68, '#e8fff6'); rg.addColorStop(1, '#a3c7be');
    c.fillStyle = rg; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.fillStyle = '#0b1c2b';
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * TAU / 5;
      const px = Math.cos(a) * r * 0.34, py = Math.sin(a) * r * 0.34;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath(); c.fill();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * TAU / 5 + Math.PI / 5;
      c.beginPath(); c.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.17, 0, TAU); c.fill();
    }
    c.strokeStyle = 'rgba(7,24,35,.20)'; c.lineWidth = Math.max(1, r * 0.05); c.stroke();
    c.restore();
  }

  function drawKeeper(c, dir, p, now, ready, bias){
    const e = clamp(p, 0, 1);
    const idle = Math.sin(now / 560) * 2.2;
    // keeper staat niet stil: schuift heen en weer en veert op zijn benen
    const sway = ready ? Math.sin(now / 620) * 56 + Math.sin(now / 250) * 7 + (bias || 0) : 0;
    const bounce = ready ? Math.abs(Math.sin(now / 220)) * 11 : 0;
    const tilt = ready ? Math.sin(now / 620) * 0.085 : 0;

    // schaduw op het veld
    c.save();
    c.fillStyle = 'rgba(0,0,0,.32)';
    c.beginPath(); c.ellipse(360 + sway + dir * 120 * e, 448, 45 + 34 * e + (ready ? Math.abs(sway) * 0.08 : 0), 8, 0, 0, TAU); c.fill();
    c.restore();

    c.save();
    const spring = dir === 0 ? Math.sin(Math.PI * e) * 40 : Math.sin(Math.PI * e) * 14;
    c.translate(360 + sway + dir * 152 * e, 441 - bounce - spring + idle);
    if (dir !== 0) c.rotate(dir * 1.04 * e);
    else if (ready) c.rotate(tilt);

    // benen
    c.fillStyle = '#0a1a2a';
    rr(c, -19, -82, 15, 78, 6); c.fill();
    rr(c, 4, -82, 15, 78, 6); c.fill();
    // sokken / schoenen
    c.fillStyle = '#f2cf6b';
    rr(c, -21, -20, 19, 20, 5); c.fill();
    rr(c, 2, -20, 19, 20, 5); c.fill();
    c.fillStyle = '#06121d';
    c.fillRect(-22, -4, 21, 4); c.fillRect(1, -4, 21, 4);

    // shirt
    c.fillStyle = '#f2cf6b';
    rr(c, -29, -150, 58, 76, 16); c.fill();
    c.fillStyle = 'rgba(7,24,35,.88)';
    c.font = '800 30px system-ui, -apple-system, Segoe UI, Arial, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('1', 0, -102);

    // armen
    const handX = 46 + 8 * e + (ready ? Math.sin(now / 310) * 6 : 0);
    const handY = -112 - 74 * e - (ready ? Math.abs(Math.sin(now / 220)) * 15 : 0);
    c.strokeStyle = '#f2cf6b'; c.lineWidth = 15; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-22, -137); c.lineTo(-handX, handY); c.stroke();
    c.beginPath(); c.moveTo(22, -137); c.lineTo(handX, handY); c.stroke();
    // handschoenen
    c.fillStyle = '#76e3c0'; c.strokeStyle = '#0b1c2b'; c.lineWidth = 3;
    c.beginPath(); c.arc(-handX, handY, 10.5, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.arc(handX, handY, 10.5, 0, TAU); c.fill(); c.stroke();

    // hoofd
    c.fillStyle = '#c98f63';
    c.beginPath(); c.arc(0, -172, 21, 0, TAU); c.fill();
    c.fillStyle = '#132532';
    c.beginPath(); c.arc(0, -177, 21.5, Math.PI, TAU); c.fill();
    c.restore();
  }

  function ballAt(shot, t){
    const flight = 0.44;
    const end = shot.end;
    const p = clamp(t / flight, 0, 1);
    const e = 1 - Math.pow(1 - p, 2);
    if (shot.result === 'save' && t >= flight) {
      const q = clamp((t - flight) / 0.42, 0, 1);
      const side = shot.target.col === 1 ? (shot.keeperLane || 1) : (shot.target.col - 1);
      return { x: end.x + side * 130 * q, y: end.y + 170 * q * q, r: 12 + 15 * q, rot: t * 16 };
    }
    let x = lerp(BALL_START.x, end.x, e);
    let y = lerp(BALL_START.y, end.y, e);
    let r = lerp(24, 12, e);
    if (shot.result === 'goal' && t >= flight) {
      const q = clamp((t - flight) / 0.24, 0, 1);
      y += 12 * q;
    }
    return { x: x, y: y, r: r, rot: t * 15 };
  }

  function drawShotBall(c, shot, now){
    const t = shot.clock;
    if (t > 0.06) {
      const g1 = ballAt(shot, t - 0.045);
      c.save(); c.globalAlpha = 0.16; drawBall(c, g1.x, g1.y, g1.r, g1.rot); c.restore();
      const g2 = ballAt(shot, t - 0.09);
      c.save(); c.globalAlpha = 0.08; drawBall(c, g2.x, g2.y, g2.r, g2.rot); c.restore();
    }
    const b = ballAt(shot, t);
    drawBall(c, b.x, b.y, b.r, b.rot);
  }

  function penaltyGame(m){
    if (!m) return;

    m.innerHTML = `
      <style>
        .pen-wrap{max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:10px;width:100%;font-family:inherit}
        .pen-hud{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;padding:9px 14px;border-radius:16px;background:rgba(7,24,36,.78);border:1px solid rgba(118,227,192,.22);box-shadow:0 10px 30px rgba(0,0,0,.22)}
        .pen-hud > div:last-child{text-align:right}
        .pen-hud small{display:block;font-size:9px;letter-spacing:.14em;color:#8fb3b9;font-weight:800;margin-bottom:2px}
        .pen-hud b{font-size:19px;line-height:1.1;color:#eafff7;font-weight:800}
        .pen-streak-mini{display:block;font-size:9px;font-weight:800;color:#f2cf6b;letter-spacing:.06em;margin-top:1px;min-height:11px}
        .pen-dots{display:flex;gap:6px;align-items:center;justify-content:center}
        .pen-dot{width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.14);display:block;transition:background .2s,box-shadow .2s}
        .pen-dot.now{outline:2px solid rgba(242,207,107,.9);outline-offset:2px}
        .pen-dot.goal{background:#76e3c0;border-color:#76e3c0;box-shadow:0 0 10px rgba(118,227,192,.7)}
        .pen-dot.miss{background:#ff6b7a;border-color:#ff6b7a;box-shadow:0 0 8px rgba(255,107,122,.45)}
        .pen-board{position:relative;border-radius:20px;overflow:hidden;box-shadow:0 22px 60px rgba(0,0,0,.45);background:#071823;line-height:0}
        #penCanvas{width:100%;height:auto;display:block;touch-action:manipulation;-webkit-user-select:none;user-select:none;cursor:crosshair}
        .pen-panel{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:16px;background:rgba(7,24,36,.78);border:1px solid rgba(118,227,192,.18)}
        .pen-msg{text-align:center;font-size:13px;font-weight:700;color:#dfffee;min-height:18px;line-height:1.3}
        .pen-meter-wrap{opacity:.28;transition:opacity .2s;padding:0 4px}
        .pen-meter-wrap.on{opacity:1}
        .pen-meter{position:relative;height:18px;border-radius:999px;background:linear-gradient(180deg,#06141f,#0d2a37);border:1px solid rgba(118,227,192,.2);overflow:hidden}
        .pen-good{position:absolute;left:30%;width:40%;top:0;bottom:0;background:rgba(118,227,192,.18)}
        .pen-perfect{position:absolute;left:41%;width:18%;top:0;bottom:0;background:linear-gradient(180deg,rgba(118,227,192,.85),rgba(118,227,192,.45));box-shadow:0 0 16px rgba(118,227,192,.55)}
        .pen-knob{position:absolute;top:50%;left:50%;width:5px;height:30px;border-radius:4px;background:#ffffff;transform:translate(-50%,-50%);box-shadow:0 0 12px rgba(255,255,255,.8);will-change:left}
        .pen-knob.hot{background:#f2cf6b;box-shadow:0 0 14px rgba(242,207,107,.95)}
        .pen-meter-labels{display:flex;justify-content:space-between;font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:#7fa3a8;font-weight:800;margin-top:5px}
        .pen-meter-labels span:nth-child(2){color:#76e3c0}
        .pen-actions{display:flex;align-items:center;gap:10px;justify-content:center}
        .pen-actions .btn{min-width:150px}
        .pen-actions .btn:disabled{opacity:.42;cursor:default;filter:saturate(.35)}
        .pen-hint{font-size:10px;color:#7fa3a8;text-align:center;margin-top:-2px}
        .pen-result{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:22px 20px;text-align:center;background:radial-gradient(circle at 50% 30%,rgba(17,56,63,.92),rgba(4,14,24,.96) 70%);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);line-height:1.25;overflow:auto}
        .pen-result[hidden]{display:none}
        .pen-res-kicker{font-size:10px;font-weight:800;letter-spacing:.18em;color:#76e3c0}
        .pen-result h3{margin:0;font-size:clamp(24px,5.8vw,36px);font-weight:900;letter-spacing:.02em;color:#f2cf6b;text-shadow:0 0 24px rgba(242,207,107,.35)}
        .pen-result p{margin:0;font-size:13px;color:#cfe9e2}
        .pen-res-score{font-size:clamp(46px,12vw,72px);font-weight:900;line-height:1;color:#eafff7;letter-spacing:-.03em;margin:2px 0 0}
        .pen-res-score span{font-size:15px;font-weight:800;letter-spacing:.05em;color:#76e3c0;margin-left:5px}
        .pen-newbest{font-size:10px;font-weight:900;letter-spacing:.14em;color:#06141f;background:#f2cf6b;padding:5px 10px;border-radius:999px;box-shadow:0 0 18px rgba(242,207,107,.45)}
        .pen-res-stats{display:flex;gap:8px;margin:6px 0 8px;width:100%;max-width:340px}
        .pen-res-stats > div{flex:1;padding:8px 6px;border-radius:12px;background:rgba(8,26,38,.72);border:1px solid rgba(118,227,192,.18)}
        .pen-res-stats small{display:block;font-size:8px;letter-spacing:.1em;color:#8fb3b9;font-weight:800;margin-bottom:3px}
        .pen-res-stats b{font-size:17px;color:#eafff7}
        .pen-again{min-width:170px}
        @media (max-width:420px){.pen-hud{padding:8px 10px}.pen-hud b{font-size:17px}.pen-panel{padding:9px 10px}.pen-actions .btn{min-width:130px}}
      </style>
      <div class="pen-wrap">
        <div class="pen-hud">
          <div><small>SCHOT</small><b id="penShot">1 / 5</b></div>
          <div class="pen-dots" id="penDots" aria-hidden="true"></div>
          <div><small>SCORE</small><b id="penScore">0</b><span id="penStreakMini" class="pen-streak-mini"></span></div>
        </div>
        <div class="pen-board">
          <canvas id="penCanvas" width="${W}" height="${H}" aria-label="VYNE Penalty Cup: kies een hoek in het doel en schiet op het juiste moment"></canvas>
          <div class="pen-result" id="penResult" hidden></div>
        </div>
        <div class="pen-panel">
          <div class="pen-msg" id="penMsg">Kies een hoek in het doel</div>
          <div class="pen-meter-wrap" id="penMeterWrap" aria-hidden="true">
            <div class="pen-meter"><div class="pen-good"></div><div class="pen-perfect"></div><div class="pen-knob" id="penKnob"></div></div>
            <div class="pen-meter-labels"><span>Te vroeg</span><span>Perfect</span><span>Te laat</span></div>
          </div>
          <div class="pen-actions">
            <button class="btn" id="penShoot" type="button" disabled>Kies een hoek</button>
          </div>
          <div class="pen-hint">Tik op een ring in het doel en schiet in het groen. Toetsen 1–6 en spatie werken ook.</div>
        </div>
      </div>`;

    const canvas = document.getElementById('penCanvas');
    const ctx = canvas.getContext('2d');
    const resultEl = document.getElementById('penResult');
    const msgEl = document.getElementById('penMsg');
    const shotEl = document.getElementById('penShot');
    const scoreEl = document.getElementById('penScore');
    const dotsEl = document.getElementById('penDots');
    const meterWrap = document.getElementById('penMeterWrap');
    const knob = document.getElementById('penKnob');
    const shootBtn = document.getElementById('penShoot');
    const bg = makeBackground();

    if (!canvas || !ctx) return;

    const state = {
      phase: 'aim', round: 1, score: 0, goals: 0, streak: 0, bestStreak: 0,
      shots: [], selected: null, hover: -1, powerClock: 0, powerPos: 0.5,
      shot: null, shotClock: 0, prevBest: 0, newBest: false, recorded: false
    };

    function getBest(){
      try {
        const arr = (typeof saved === 'function' ? saved('scores', []) : []) || [];
        return arr.filter(function(x){ return x && x.game === 'VYNE Penalty Cup'; }).reduce(function(mx, x){
          const v = Number(x.score) || 0; return v > mx ? v : mx;
        }, 0);
      } catch (e) { return 0; }
    }

    function setMsg(txt){ if (msgEl) msgEl.textContent = txt; }

    function updateHUD(){
      if (shotEl) shotEl.textContent = Math.min(state.round, 5) + ' / 5';
      if (scoreEl) scoreEl.textContent = String(state.score);
      if (dotsEl) {
        let html = '';
        for (let i = 0; i < 5; i++) {
          let cls = 'pen-dot';
          if (state.shots[i]) cls += state.shots[i].result === 'goal' ? ' goal' : ' miss';
          else if (i === state.round - 1 && state.phase !== 'over') cls += ' now';
          html += '<span class="' + cls + '"></span>';
        }
        dotsEl.innerHTML = html;
      }
      const streakEl = document.getElementById('penStreakMini');
      if (streakEl) streakEl.textContent = state.streak > 1 ? 'STREAK x' + state.streak : '';
    }

    function updateUI(){
      updateHUD();
      const on = state.phase === 'power';
      if (meterWrap) meterWrap.classList.toggle('on', on);
      if (shootBtn) {
        shootBtn.disabled = !on;
        shootBtn.textContent = state.phase === 'aim' ? 'Kies een hoek' : state.phase === 'power' ? 'Schiet!' : state.phase === 'over' ? 'Einde potje' : 'Onderweg…';
      }
    }

    function updateKnob(){
      if (!knob) return;
      knob.style.left = (state.powerPos * 100).toFixed(1) + '%';
      knob.classList.toggle('hot', Math.abs(state.powerPos - 0.5) <= RULES.perfect);
    }

    function resetGame(){
      state.phase = 'aim'; state.round = 1; state.score = 0; state.goals = 0; state.streak = 0; state.bestStreak = 0;
      state.shots = []; state.selected = null; state.hover = -1; state.powerClock = 0; state.powerPos = 0.5;
      state.shot = null; state.shotClock = 0; state.newBest = false; state.recorded = false;
      state.prevBest = getBest();
      if (resultEl) { resultEl.hidden = true; resultEl.innerHTML = ''; }
      setMsg('Kies een hoek in het doel');
      updateKnob();
      updateUI();
    }

    function chooseTarget(idx){
      if (state.phase !== 'aim' || !TARGETS[idx]) return;
      state.selected = TARGETS[idx];
      state.phase = 'power';
      state.powerClock = 0; state.powerPos = 0;
      setMsg('Tik of druk op Schiet in het groen');
      updateKnob(); updateUI();
    }

    function resultMessage(s){
      if (s.result === 'goal') {
        const top = s.target.row === 0 && s.target.col !== 1 && s.effCol !== 1;
        if (s.grade === 'perfect' && top) return 'TOP HOEK! PERFECT · +' + s.points + ' pts';
        if (s.grade === 'perfect') return 'PERFECT! +' + s.points + ' pts';
        return 'DOELPUNT! +' + s.points + ' pts';
      }
      if (s.result === 'save') return 'GESTOPT! De keeper had \'m.';
      return s.grade === 'slecht' ? 'NAAST! Te veel timing gemist.' : 'NAAST!';
    }

    function applyShot(s){
      if (s.applied) return;
      s.applied = true;
      if (s.result === 'goal') {
        state.streak = s.startStreak + 1;
        s.bonus = streakBonus(state.streak);
        s.points = s.base + s.bonus;
        s.streakAfter = state.streak;
        state.goals += 1; state.score += s.points;
        if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      } else {
        state.streak = 0; s.bonus = 0; s.points = 0; s.streakAfter = 0;
      }
      state.shots.push(s);
      updateHUD();
      setMsg(resultMessage(s));
    }

    function shoot(){
      if (state.phase !== 'power' || !state.selected) return;
      const out = resolvePenalty(state.selected, state.powerPos, Math.random);
      const t = state.selected;
      let end;
      if (out.result === 'wide') {
        end = t.col === 1 ? { x: 360, y: 126 } : { x: t.col === 0 ? 64 : 656, y: t.y + 26 };
      } else {
        end = { x: t.x, y: t.y };
      }
      const shot = {
        target: t, pos: state.powerPos, grade: out.grade, result: out.result, keeperLane: out.keeperLane,
        effCol: out.effCol, base: out.base, points: 0, bonus: 0, startStreak: state.streak,
        end: end, clock: 0, shotClock: 0, applied: false, streakAfter: 0
      };
      state.shot = shot; state.phase = 'shot'; state.shotClock = 0;
      setMsg('Schiet!');
      updateUI();
    }

    function showSummary(){
      const total = state.score;
      const perfect = state.shots.filter(function(s){ return s.grade === 'perfect'; }).length;
      let title, sub;
      if (state.goals === 5) { title = 'PERFECTE REEKS'; sub = '5 van de 5 benut. IJskoud.'; }
      else if (state.goals === 4) { title = 'TOPKLASSE'; sub = '4 van de 5 benut. Bijna foutloos.'; }
      else if (state.goals === 3) { title = 'SOLIDE'; sub = '3 van de 5 benut.'; }
      else if (state.goals === 2) { title = 'LEKKER BEZIG'; sub = '2 van de 5 benut.'; }
      else if (state.goals === 1) { title = 'EERSTE RAAK'; sub = '1 van de 5 benut.'; }
      else { title = 'VOLGENDE KEER RAAK'; sub = 'Geen doelpunten deze ronde.'; }
      if (!resultEl) return;
      resultEl.innerHTML =
        '<div class="pen-res-kicker">VYNE PENALTY CUP</div>' +
        '<h3>' + title + '</h3>' +
        '<p>' + sub + '</p>' +
        '<div class="pen-res-score">' + total + '<span>pts</span></div>' +
        (state.newBest ? '<div class="pen-newbest">NIEUW RECORD</div>' : '') +
        '<div class="pen-res-stats">' +
          '<div><small>DOELPUNTEN</small><b>' + state.goals + '/5</b></div>' +
          '<div><small>PERFECT</small><b>' + perfect + '</b></div>' +
          '<div><small>BESTE REEKS</small><b>x' + state.bestStreak + '</b></div>' +
        '</div>' +
        '<button class="btn pen-again" id="penAgain" type="button">Opnieuw spelen</button>';
      resultEl.hidden = false;
    }

    function endGame(){
      state.phase = 'over'; state.selected = null; state.hover = -1; state.shot = null;
      updateUI(); updateHUD();
      const total = state.score;
      state.newBest = total > (state.prevBest || 0) && total > 0;
      if (!state.recorded) {
        state.recorded = true;
        try { if (typeof record === 'function') record('VYNE Penalty Cup', total); } catch (e) {}
      }
      showSummary();
    }

    function advance(){
      if (state.phase !== 'shot' || !state.shot || !state.shot.applied) return;
      if (state.round >= 5) { endGame(); return; }
      state.round += 1;
      state.phase = 'aim'; state.selected = null; state.hover = -1;
      state.powerClock = 0; state.powerPos = 0.5; state.shot = null; state.shotClock = 0;
      setMsg('Kies een hoek in het doel');
      updateKnob(); updateUI();
    }

    function getPoint(e){
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
    }

    function nearestTarget(x, y, maxDist){
      let best = -1, bd = maxDist * maxDist;
      for (let i = 0; i < TARGETS.length; i++) {
        const dx = x - TARGETS[i].x, dy = y - TARGETS[i].y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }

    canvas.addEventListener('pointerdown', function(e){
      e.preventDefault();
      if (state.phase === 'aim') {
        const p = getPoint(e);
        const idx = nearestTarget(p.x, p.y, 100);
        if (idx >= 0) chooseTarget(idx);
        else setMsg('Tik op een ring in het doel');
      } else if (state.phase === 'power') {
        shoot();
      } else if (state.phase === 'shot' && state.shot && state.shot.applied && state.shotClock > 0.95) {
        advance();
      }
    });

    canvas.addEventListener('pointermove', function(e){
      if (state.phase !== 'aim' || e.pointerType !== 'mouse') return;
      const p = getPoint(e);
      state.hover = nearestTarget(p.x, p.y, 75);
    });
    canvas.addEventListener('pointerleave', function(){ state.hover = -1; });

    shootBtn.addEventListener('click', function(){ if (state.phase === 'power') shoot(); });

    m.addEventListener('click', function(e){
      const again = e.target.closest && e.target.closest('#penAgain');
      if (again) { e.preventDefault(); resetGame(); }
    });

    function onKey(e){
      if (!document.body.contains(canvas)) { window.removeEventListener('keydown', onKey); return; }
      if (state.phase === 'aim' && e.key >= '1' && e.key <= '6') { e.preventDefault(); chooseTarget(Number(e.key) - 1); }
      else if (state.phase === 'power' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); shoot(); }
      else if (state.phase === 'shot' && state.shot && state.shot.applied && (e.key === ' ' || e.key === 'Enter') && state.shotClock > 0.95) { e.preventDefault(); advance(); }
      else if (state.phase === 'over' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); resetGame(); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); resetGame(); }
    }
    window.addEventListener('keydown', onKey);

    function drawAimTargets(now){
      for (let i = 0; i < TARGETS.length; i++) {
        const t = TARGETS[i], hov = state.hover === i;
        const pulse = Math.sin(now / 380 + i * 0.9) * 2.2;
        ctx.save(); ctx.translate(t.x, t.y);
        ctx.strokeStyle = hov ? '#f2cf6b' : 'rgba(223,255,244,.62)';
        ctx.lineWidth = hov ? 4 : 2.4;
        ctx.shadowColor = hov ? 'rgba(242,207,107,.75)' : 'rgba(118,227,192,.55)';
        ctx.shadowBlur = hov ? 18 : 8;
        ctx.fillStyle = hov ? 'rgba(242,207,107,.17)' : 'rgba(118,227,192,.10)';
        ctx.beginPath(); ctx.arc(0, 0, 29 + pulse + (hov ? 2 : 0), 0, TAU); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = hov ? '#f2cf6b' : 'rgba(223,255,244,.85)';
        ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, TAU); ctx.fill();
        ctx.strokeStyle = hov ? 'rgba(242,207,107,.9)' : 'rgba(223,255,244,.48)'; ctx.lineWidth = 2;
        for (let a = 0; a < 4; a++) {
          ctx.save(); ctx.rotate(a * Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(0, -35 - pulse); ctx.lineTo(0, -42 - pulse); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    function drawSelected(now){
      const t = state.selected; if (!t) return;
      const pulse = Math.sin(now / 150) * 2.6;
      ctx.save(); ctx.translate(t.x, t.y);
      ctx.strokeStyle = '#f2cf6b'; ctx.lineWidth = 3.4;
      ctx.shadowColor = 'rgba(242,207,107,.8)'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(0, 0, 34 + pulse, 0, TAU); ctx.stroke();
      ctx.shadowBlur = 0;
      for (let a = 0; a < 4; a++) {
        ctx.save(); ctx.rotate(a * Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, -44 - pulse); ctx.lineTo(0, -55 - pulse); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      if (state.phase === 'power') {
        ctx.save(); ctx.setLineDash([5, 13]); ctx.strokeStyle = 'rgba(242,207,107,.32)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(BALL_START.x, BALL_START.y - 26); ctx.lineTo(t.x, t.y + 24); ctx.stroke(); ctx.restore();
      }
    }

    function drawEffects(s){
      const age = s.clock - 0.46;
      if (age < 0 || age > 0.75) return;
      const q = clamp(age / 0.75, 0, 1);
      if (s.result === 'goal') {
        ctx.save(); ctx.translate(s.end.x, s.end.y);
        ctx.strokeStyle = 'rgba(118,227,192,' + (0.62 * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(0, 0, 34 + 80 * q, 0, TAU); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12 + 0.2, rad = 22 + 94 * q;
          ctx.fillStyle = i % 2 ? 'rgba(242,207,107,' + (0.95 * (1 - q)).toFixed(3) + ')' : 'rgba(118,227,192,' + (0.95 * (1 - q)).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, 3.4 * (1 - q) + 1, 0, TAU); ctx.fill();
        }
        ctx.restore();
      } else if (s.result === 'save') {
        ctx.save(); ctx.translate(s.end.x, s.end.y);
        ctx.strokeStyle = 'rgba(223,255,244,' + (0.75 * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(0, 0, 14 + 56 * q, 0, TAU); ctx.stroke(); ctx.restore();
      }
    }

    function draw(now){
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(bg, 0, 0);

      let dir = 0, kp = 0;
      if (state.shot) {
        dir = state.shot.keeperLane || 0;
        kp = easeOut(clamp(state.shotClock / 0.42, 0, 1));
      }
      const ready = !state.shot && (state.phase === 'aim' || state.phase === 'power');
      const bias = state.phase === 'power' && state.selected ? (state.selected.col - 1) * 24 : 0;
      drawKeeper(ctx, dir, kp, now, ready, bias);

      if (state.shot) drawShotBall(ctx, state.shot, now);
      else drawBall(ctx, BALL_START.x, BALL_START.y, 24, 0);

      if (state.phase === 'aim') drawAimTargets(now);
      else if (state.selected) drawSelected(now);

      if (state.shot && state.shot.applied) drawEffects(state.shot);
    }

    let last = performance.now();
    function frame(now){
      if (!document.body.contains(canvas)) { window.removeEventListener('keydown', onKey); return; }
      const dt = Math.min(50, now - last); last = now;
      if (state.phase === 'power') {
        state.powerClock += dt / 1000;
        const u = (state.powerClock % RULES.period) / RULES.period;
        state.powerPos = u < 0.5 ? u * 2 : 2 - u * 2;
        updateKnob();
      } else if (state.phase === 'shot' && state.shot) {
        state.shotClock += dt / 1000;
        state.shot.clock = state.shotClock;
        if (state.shotClock >= 0.5 && !state.shot.applied) {
          applyShot(state.shot);
          state.shot.holdUntil = state.shot.result === 'goal' ? 1.7 : 1.5;
        }
        if (state.shot.applied && state.shotClock >= (state.shot.holdUntil || 1.5)) advance();
      }
      draw(now);
      requestAnimationFrame(frame);
    }

    resetGame();
    requestAnimationFrame(frame);
  }

  // voor geautomatiseerde tests/unittests
  window.__vynePenaltyRules = { timingGrade: timingGrade, keeperLane: keeperLane, resolvePenalty: resolvePenalty, streakBonus: streakBonus, RULES: RULES, TARGETS: TARGETS };
  window.penaltyGame = penaltyGame;
})();
