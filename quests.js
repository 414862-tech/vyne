/* ============================================================
   VYNE QUESTS - dagelijkse opdrachten, streak en maand-Wrapped
   ============================================================ */
(function(){
  'use strict';

  var POOL = {
    games2:  { id:'games2',  icon:'\u25b6', title:'Speel 2 potjes',       sub:'Arcade', metric:'games', target:2,  xp:30 },
    games5:  { id:'games5',  icon:'\u25c8', title:'Speel 5 potjes',       sub:'Arcade', metric:'games', target:5,  xp:60 },
    study10: { id:'study10', icon:'\u25a4', title:'Leer 10 kaarten goed', sub:'Study',  metric:'study', target:10, xp:30 },
    study25: { id:'study25', icon:'\u2731', title:'Leer 25 kaarten goed', sub:'Study',  metric:'study', target:25, xp:60 },
    task1:   { id:'task1',   icon:'\u2713', title:'Vink een taak af',     sub:'Tasks',  metric:'tasks', target:1,  xp:20 },
    note1:   { id:'note1',   icon:'\u270e', title:'Maak een notitie',     sub:'Notes',  metric:'notes', target:1,  xp:20 },
    ai1:     { id:'ai1',     icon:'\u2726', title:'Stel een vraag aan AI',sub:'AI Chat',metric:'ai',    target:1,  xp:20 }
  };
  var SETS = [
    ['games2','study10','task1'],
    ['games2','note1','ai1'],
    ['study10','task1','note1'],
    ['games5','study10','ai1'],
    ['games2','study25','task1'],
    ['study10','note1','task1'],
    ['games2','study10','ai1']
  ];

  function pad(n){ return String(n).length < 2 ? '0' + n : String(n); }
  function dkey(d){ d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
  function dnum(key){ var p = key.split('-'); return Math.floor(new Date(Number(p[0]), Number(p[1])-1, Number(p[2]), 12, 0, 0).getTime() / 86400000); }
  function yesterdayKey(){ var y = new Date(); y.setDate(y.getDate()-1); return dkey(y); }
  function escv(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  function defaultState(){ return { date:'', streak:0, best:0, last:'', done:{}, xp:0 }; }

  function qs(){
    var s = null;
    try { s = saved('quests', null); } catch(e){ s = null; }
    if(!s || typeof s !== 'object') s = defaultState();
    if(!s.done || typeof s.done !== 'object') s.done = {};
    if(typeof s.streak !== 'number') s.streak = 0;
    if(typeof s.best !== 'number') s.best = 0;
    if(typeof s.xp !== 'number') s.xp = 0;
    if(typeof s.last !== 'string') s.last = '';
    var t = dkey();
    if(s.date !== t){ s.date = t; s.done = {}; try{ store('quests', s); }catch(e){} }
    return s;
  }

  function questsFor(key){
    var i = ((dnum(key) % SETS.length) + SETS.length) % SETS.length;
    return SETS[i].map(function(id){ return POOL[id]; });
  }

  function effStreak(s){
    s = s || qs();
    if(!s.last) return 0;
    if(s.last === dkey() || s.last === yesterdayKey()) return s.streak || 0;
    return 0;
  }

  function actAll(){
    var a = null;
    try { a = saved('activity', null); } catch(e){ a = null; }
    if(!a || typeof a !== 'object' || Array.isArray(a)) a = {};
    return a;
  }
  function saveAct(a){ try{ store('activity', a); }catch(e){} }

  function log(metric, data){
    try {
      var s = qs();
      var t = dkey();
      var a = actAll();
      var d = a[t];
      if(!d || typeof d !== 'object') d = { games:0, study:0, tasks:0, notes:0, ai:0, xp:0, best:0, bestGame:'', byGame:{} };
      d[metric] = (Number(d[metric]) || 0) + 1;

      if(metric === 'games'){
        var g = String((data && data.game) || 'Onbekend');
        var sc = Number(data && data.score) || 0;
        if(!d.byGame || typeof d.byGame !== 'object') d.byGame = {};
        d.byGame[g] = (Number(d.byGame[g]) || 0) + 1;
        if(sc > (Number(d.best) || 0)){ d.best = sc; d.bestGame = g; }
      }

      if(s.last !== t){
        if(s.last === yesterdayKey()) s.streak = (Number(s.streak) || 0) + 1;
        else s.streak = 1;
        s.last = t;
        if(s.streak > (Number(s.best) || 0)) s.best = s.streak;
      }
      d.streak = s.streak;

      var list = questsFor(t);
      var gain = 0;
      list.forEach(function(q){
        if(q.metric === metric && !s.done[q.id] && (Number(d[metric]) || 0) >= q.target){
          s.done[q.id] = Date.now();
          s.xp = (Number(s.xp) || 0) + q.xp;
          gain += q.xp;
        }
      });

      d.xp = (Number(d.xp) || 0) + gain;
      a[t] = d;
      saveAct(a);
      try{ store('quests', s); }catch(e){}

      if(gain > 0 && typeof notify === 'function') notify('Quest klaar! +' + gain + ' XP');
    } catch(e){ console.warn('VYNE quests:', e); }
  }

  /* ---------- hooks op bestaande modules ---------- */
  function hookRecord(){
    try {
      if(typeof window.record === 'function' && !window.record.__vq){
        var orig = window.record;
        var wrapped = function(game, score){
          var out = orig.apply(this, arguments);
          try { log('games', { game: game, score: score }); } catch(e){}
          return out;
        };
        wrapped.__vyneAch = orig.__vyneAch;
        wrapped.__vq = true;
        window.record = wrapped;
      }
    } catch(e){}
  }
  function hookStudy(){
    try {
      if(typeof window.achOnStudy === 'function' && !window.achOnStudy.__vq){
        var orig = window.achOnStudy;
        var wrapped = function(){
          var out = orig.apply(this, arguments);
          try { log('study'); } catch(e){}
          return out;
        };
        wrapped.__vq = true;
        window.achOnStudy = wrapped;
      }
    } catch(e){}
  }
  function hookAI(){
    try {
      if(typeof window.aiRequest === 'function' && !window.aiRequest.__vq){
        var orig = window.aiRequest;
        var wrapped = async function(){
          var out = await orig.apply(this, arguments);
          try { log('ai'); } catch(e){}
          return out;
        };
        wrapped.__vq = true;
        window.aiRequest = wrapped;
      }
    } catch(e){}
  }
  function hookTasksNotes(){
    // taken: checkbox wordt bij click al omgezet voordat de click-listeners lopen
    document.addEventListener('click', function(e){
      var t = e.target;
      if(!t || !t.matches) return;
      if(t.matches('input[data-task]') && t.checked){ log('tasks'); return; }
      var save = t.closest ? t.closest('#saveNote') : null;
      if(save){ log('notes'); return; }
      var nav = t.closest ? t.closest('[data-vq-nav]') : null;
      if(nav){
        e.preventDefault();
        var step = Number(nav.getAttribute('data-vq-nav')) || 0;
        vqOffset = Math.min(0, vqOffset + step);
        wrappedPage();
        return;
      }
      var sh = t.closest ? t.closest('#vqShare') : null;
      if(sh){ e.preventDefault(); shareCard(); return; }
    }, true);
  }

  /* ---------- UI: dashboardkaart ---------- */
  function homeCard(){
    var s = qs();
    var all = actAll();
    var d = all[dkey()] || { games:0, study:0, tasks:0, notes:0, ai:0 };
    var list = questsFor(dkey());
    var streak = effStreak(s);
    var doneCount = list.filter(function(q){ return !!s.done[q.id]; }).length;

    var rows = list.map(function(q){
      var done = !!s.done[q.id];
      var v = Math.min(Number(d[q.metric]) || 0, q.target);
      var pct = Math.round(v / q.target * 100);
      var col = done ? '#76e3c0' : '#f2cf6b';
      return '<div style="padding:13px 14px;border:1px solid ' + (done ? 'rgba(118,227,192,.45)' : 'var(--line)') + ';border-radius:14px;background:' + (done ? 'rgba(118,227,192,.08)' : 'rgba(255,255,255,.02)') + '">' +
        '<div style="display:flex;align-items:center;gap:10px">' +
          '<div style="width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:' + (done ? 'rgba(118,227,192,.16)' : 'rgba(242,207,107,.12)') + ';color:' + col + ';font-size:16px;flex:0 0 auto">' + q.icon + '</div>' +
          '<div style="min-width:0;flex:1"><strong style="display:block;font-size:13px">' + escv(q.title) + '</strong>' +
          '<small class="muted" style="font-size:11px">' + (done ? 'Klaar \u00b7 +' + q.xp + ' XP' : escv(v + ' / ' + q.target + ' \u00b7 +' + q.xp + ' XP')) + '</small></div>' +
          '<span style="font-size:10px;font-weight:800;letter-spacing:1px;color:' + col + '">' + (done ? 'VRIJ' : pct + '%') + '</span>' +
        '</div>' +
        '<div style="height:6px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden;margin-top:10px"><div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,#76e3c0,#f2cf6b);border-radius:99px"></div></div>' +
      '</div>';
    }).join('');

    return '<div class="card span-12">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
        '<div><div class="eyebrow">DAILY QUESTS</div><h2 style="margin:4px 0 0">' + doneCount + ' / ' + list.length + ' vandaag klaar</h2></div>' +
        '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<span style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;border:1px solid rgba(242,207,107,.35);background:rgba(242,207,107,.08);color:#f2cf6b;font-weight:800;font-size:13px">\u25c6 ' + streak + ' dag' + (streak === 1 ? '' : 'en') + ' streak</span>' +
          '<button class="btn secondary" data-page="wrapped" style="border-color:rgba(242,207,107,.45);color:#f2cf6b;margin:0">Wrapped</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:14px">' + rows + '</div>' +
      (doneCount === list.length ? '<p class="muted" style="font-size:12px;margin:12px 0 0">Alles af voor vandaag. Morgen staan er drie nieuwe klaar.</p>' : '') +
    '</div>';
  }

  /* ---------- UI: Wrapped ---------- */
  function monthKey(off){
    var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + off);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }
  function monthLabel(mk){
    var p = mk.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, 1);
    var lbl = '';
    try { lbl = d.toLocaleDateString('nl-NL', { month:'long', year:'numeric' }); } catch(e){ lbl = mk; }
    return lbl;
  }
  function monthStats(mk){
    var a = actAll();
    var keys = Object.keys(a).filter(function(k){ return k.indexOf(mk + '-') === 0 && a[k]; });
    var t = { games:0, study:0, tasks:0, notes:0, ai:0, xp:0, activeDays:0, best:0, bestGame:'', maxStreak:0, topGame:'', topCount:0, byGame:{} };
    keys.forEach(function(k){
      var d = a[k] || {};
      var g = Number(d.games) || 0, st = Number(d.study) || 0, ta = Number(d.tasks) || 0, no = Number(d.notes) || 0, ai = Number(d.ai) || 0;
      if(g + st + ta + no + ai > 0) t.activeDays++;
      t.games += g; t.study += st; t.tasks += ta; t.notes += no; t.ai += ai;
      t.xp += Number(d.xp) || 0;
      if((Number(d.best) || 0) > t.best){ t.best = Number(d.best); t.bestGame = d.bestGame || ''; }
      if((Number(d.streak) || 0) > t.maxStreak) t.maxStreak = Number(d.streak);
      if(d.byGame && typeof d.byGame === 'object'){
        Object.keys(d.byGame).forEach(function(nm){
          t.byGame[nm] = (Number(t.byGame[nm]) || 0) + (Number(d.byGame[nm]) || 0);
          if(t.byGame[nm] > t.topCount){ t.topCount = t.byGame[nm]; t.topGame = nm; }
        });
      }
    });
    return t;
  }
  function personaFor(t){
    if(!t.activeDays) return { name:'Nog geen data', desc:'Speel een potje of leer een paar kaarten om je Wrapped te vullen.' };
    if(t.study >= t.games * 3 && t.study > 0) return { name:'Study Beast', desc:'Je leert meer dan je speelt. Die kaarten zitten goed.' };
    if(t.games >= t.study * 2 && t.games >= 5) return { name:'Arcade Koning', desc:'De arcade is jouw domein deze maand.' };
    if(t.tasks + t.notes >= Math.max(3, t.games)) return { name:'Productiviteitsbaas', desc:'Taken afvinken en notities maken: jij houdt het bij.' };
    if(t.ai >= 3) return { name:'AI Brein', desc:'Je gebruikt VYNE AI flink als hulpmiddel.' };
    return { name:'VYNE Allrounder', desc:'Van alles wat: spelen, leren en bijhouden.' };
  }
  function userName(){
    try { if(typeof currentProfile !== 'undefined' && currentProfile && currentProfile.username) return currentProfile.username; } catch(e){}
    try { if(typeof currentUser !== 'undefined' && currentUser){ return (currentUser.user_metadata && currentUser.user_metadata.username) || String(currentUser.email || '').split('@')[0] || 'VYNE'; } } catch(e){}
    return 'VYNE';
  }
  function cap(s){ s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

  var vqOffset = 0;

  function wrappedPage(){
    var mk = monthKey(vqOffset);
    var t = monthStats(mk);
    var lbl = monthLabel(mk);
    var nm = userName();
    var per = personaFor(t);
    var isCurrent = vqOffset === 0;

    window.__vqWrapped = { mk: mk, label: lbl, name: nm, t: t, persona: per.name };

    var cells = [
      [t.xp, 'XP via quests'],
      [t.games, 'potjes gespeeld'],
      [t.study, 'kaarten goed'],
      [t.tasks, 'taken afgevinkt'],
      [t.notes, 'notities'],
      [t.ai, 'AI-vragen'],
      [t.activeDays, 'actieve dagen'],
      [t.maxStreak, 'beste streak']
    ].map(function(c){
      return '<div style="padding:18px;border:1px solid var(--line);border-radius:18px;background:rgba(255,255,255,.025)">' +
        '<div style="font-size:38px;font-weight:800;line-height:1;letter-spacing:-1px">' + escv(c[0]) + '</div>' +
        '<div class="muted" style="font-size:12px;margin-top:6px">' + escv(c[1]) + '</div></div>';
    }).join('');

    var topLine = t.topGame ? '<p class="muted" style="font-size:12px;margin:14px 0 0">Topgame: <b style="color:#e9f1f7">' + escv(t.topGame) + '</b> \u00b7 ' + t.topCount + 'x gespeeld' + (t.bestGame ? ' \u00b7 hoogste score ' + escv(t.best) + ' in ' + escv(t.bestGame) : '') + '</p>' : '';

    var html = '<div style="position:relative;overflow:hidden;border-radius:26px;padding:28px;border:1px solid rgba(242,207,107,.28);background:radial-gradient(120% 120% at 88% 10%,rgba(242,207,107,.25),transparent 55%),linear-gradient(135deg,#07101d 0%,#0c1e34 55%,#1a2b42 100%)">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">' +
        '<div>' +
          '<div class="eyebrow" style="color:#76e3c0;letter-spacing:3px">VYNE WRAPPED</div>' +
          '<div style="font-size:46px;font-weight:800;letter-spacing:-1.5px;line-height:1.05;margin-top:10px;color:#f2cf6b">' + escv(cap(lbl)) + '</div>' +
          '<div class="muted" style="margin-top:8px;font-size:13px">@' + escv(nm) + ' \u00b7 jouw maand in cijfers</div>' +
        '</div>' +
        '<div style="display:flex;gap:6px">' +
          '<button class="btn secondary" data-vq-nav="-1" style="padding:8px 14px;margin:0">\u2039</button>' +
          '<button class="btn secondary" data-vq-nav="1" style="padding:8px 14px;margin:0' + (isCurrent ? ';opacity:.3;cursor:default' : '') + '"' + (isCurrent ? ' disabled' : '') + '>\u203a</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:inline-flex;align-items:center;gap:8px;margin-top:22px;padding:8px 16px;border-radius:999px;border:1px solid rgba(242,207,107,.4);background:rgba(242,207,107,.1);color:#f2cf6b;font-weight:800;font-size:13px">\u2605 ' + escv(per.name) + '</div>' +
      '<p class="muted" style="margin:10px 0 0;font-size:13px;max-width:520px">' + escv(per.desc) + '</p>' +
      topLine +
    '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:16px">' + cells + '</div>' +
    '<div class="card" style="margin-top:16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
      '<button class="btn" id="vqShare" style="margin:0">Deel je Wrapped-kaart</button>' +
      '<span class="muted" style="font-size:12px">Maakt een vierkante VYNE-kaart van 1080 \u00d7 1350 px met je naam en je cijfers van deze maand.</span>' +
    '</div>' +
    '<p class="muted" style="font-size:12px;margin-top:14px">Wrapped telt vanaf het moment dat je quests voor het eerst bijhoudt. Elke maand krijg je een nieuwe kaart.</p>';

    shell('VYNE / WRAPPED', 'Wrapped', '', html);
  }

  function roundRectPath(x, rx, ry, w, h, r){
    x.beginPath();
    x.moveTo(rx + r, ry);
    x.lineTo(rx + w - r, ry);
    x.quadraticCurveTo(rx + w, ry, rx + w, ry + r);
    x.lineTo(rx + w, ry + h - r);
    x.quadraticCurveTo(rx + w, ry + h, rx + w - r, ry + h);
    x.lineTo(rx + r, ry + h);
    x.quadraticCurveTo(rx, ry + h, rx, ry + h - r);
    x.lineTo(rx, ry + r);
    x.quadraticCurveTo(rx, ry, rx + r, ry);
    x.closePath();
  }

  function shareCard(){
    var w = window.__vqWrapped;
    if(!w) return;
    try {
      var c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
      var x = c.getContext('2d');
      var g = x.createLinearGradient(0, 0, 1080, 1350);
      g.addColorStop(0, '#06101d'); g.addColorStop(0.55, '#0c1e34'); g.addColorStop(1, '#182a40');
      x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);

      var rg = x.createRadialGradient(900, 160, 10, 900, 160, 700);
      rg.addColorStop(0, 'rgba(242,207,107,.38)'); rg.addColorStop(1, 'rgba(242,207,107,0)');
      x.fillStyle = rg; x.fillRect(0, 0, 1080, 1350);
      var mg = x.createRadialGradient(60, 1280, 10, 60, 1280, 600);
      mg.addColorStop(0, 'rgba(118,227,192,.15)'); mg.addColorStop(1, 'rgba(118,227,192,0)');
      x.fillStyle = mg; x.fillRect(0, 0, 1080, 1350);

      x.fillStyle = '#76e3c0'; x.font = '800 32px Arial, sans-serif'; x.fillText('V Y N E', 80, 118);
      x.fillStyle = 'rgba(255,255,255,.5)'; x.font = '600 22px Arial, sans-serif'; x.fillText('Y O U R   D I G I T A L   W O R L D', 80, 156);

      x.fillStyle = '#f2cf6b'; x.font = '800 26px Arial, sans-serif'; x.fillText('W R A P P E D', 80, 300);
      x.fillStyle = '#ffffff'; x.font = '800 104px Arial, sans-serif'; x.fillText(String(w.label).toUpperCase(), 76, 408);
      x.fillStyle = '#e9f1f7'; x.font = '700 52px Arial, sans-serif'; x.fillText('@' + w.name, 80, 500);

      x.font = '700 30px Arial, sans-serif';
      var pw = x.measureText('\u2605 ' + w.persona).width + 56;
      x.fillStyle = 'rgba(242,207,107,.14)'; roundRectPath(x, 80, 548, pw, 60, 30); x.fill();
      x.strokeStyle = 'rgba(242,207,107,.45)'; x.lineWidth = 2; roundRectPath(x, 80, 548, pw, 60, 30); x.stroke();
      x.fillStyle = '#f2cf6b'; x.fillText('\u2605 ' + w.persona, 108, 588);

      var items = [[w.t.xp, 'XP'], [w.t.games, 'potjes'], [w.t.study, 'kaarten goed'], [w.t.tasks, 'taken af'], [w.t.notes, 'notities'], [w.t.ai, 'AI-vragen'], [w.t.activeDays, 'actieve dagen'], [w.t.maxStreak, 'beste streak']];
      var x0 = 80, y0 = 670, cw = 460, ch = 130;
      for(var i = 0; i < items.length; i++){
        var col = i % 2, row = Math.floor(i / 2);
        var cx = x0 + col * cw, cy = y0 + row * ch;
        x.fillStyle = 'rgba(255,255,255,.035)'; roundRectPath(x, cx, cy, 430, 112, 20); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.09)'; x.lineWidth = 2; roundRectPath(x, cx, cy, 430, 112, 20); x.stroke();
        x.fillStyle = '#ffffff'; x.font = '800 54px Arial, sans-serif'; x.fillText(String(items[i][0]), cx + 24, cy + 64);
        x.fillStyle = 'rgba(255,255,255,.5)'; x.font = '600 24px Arial, sans-serif'; x.fillText(items[i][1], cx + 24, cy + 98);
      }

      if(w.t.topGame){
        x.fillStyle = 'rgba(255,255,255,.7)'; x.font = '600 28px Arial, sans-serif';
        x.fillText('Topgame: ' + w.t.topGame + ' \u00b7 ' + w.t.topCount + 'x gespeeld', 80, 1212);
      }
      x.fillStyle = 'rgba(255,255,255,.38)'; x.font = '600 24px Arial, sans-serif'; x.fillText('vyne12.vercel.app', 80, 1300);

      c.toBlob(function(blob){
        if(!blob){ if(typeof notify === 'function') notify('Kaart maken mislukt'); return; }
        try {
          var file = new File([blob], 'vyne-wrapped-' + w.mk + '.png', { type: 'image/png' });
          if(navigator.canShare && navigator.canShare({ files: [file] })){
            navigator.share({ files: [file], title: 'VYNE Wrapped ' + w.label, text: 'Mijn VYNE Wrapped van ' + w.label }).catch(function(){});
            return;
          }
        } catch(e){}
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'vyne-wrapped-' + w.mk + '.png';
        document.body.appendChild(a); a.click();
        setTimeout(function(){ URL.revokeObjectURL(a.href); if(a.parentNode) a.parentNode.removeChild(a); }, 1500);
        if(typeof notify === 'function') notify('Wrapped-kaart gedownload');
      }, 'image/png');
    } catch(e){ console.warn('VYNE wrapped share:', e); if(typeof notify === 'function') notify('Kaart maken mislukt'); }
  }

  /* ---------- expose + start ---------- */
  window.vqHomeCard = homeCard;
  window.vqWrappedPage = wrappedPage;
  window.vqXP = function(){ try { return Number(qs().xp) || 0; } catch(e){ return 0; } };
  window.vqStreak = function(){ try { return effStreak(qs()); } catch(e){ return 0; } };
  window.vqLog = log;

  hookRecord(); hookStudy(); hookAI(); hookTasksNotes();
  try { qs(); } catch(e){}

  // vang net: als scripts later klaar zijn, alsnog haken
  var tries = 0;
  var t = setInterval(function(){ tries++; hookRecord(); hookStudy(); hookAI(); if(tries > 25) clearInterval(t); }, 1200);
})();
