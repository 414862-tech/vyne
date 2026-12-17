/* ============================================================
   VYNE STUDY - lijsten, spaced repetition, typen en gemengd leren
   Build 004
   ============================================================ */

const SRS_KEY = 'study_decks';
const SRS_MIN = 60000;
const SRS_DAY = 86400000;

function srsDecks(){
  return (typeof saved === 'function' ? saved(SRS_KEY, []) : []) || [];
}
function srsSave(list){
  if (typeof store === 'function') store(SRS_KEY, list);
}
function srsUid(){ return Math.random().toString(36).slice(2, 9); }

function srsEsc(s){
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function srsNorm(s){
  var t = String(s == null ? '' : s).toLowerCase().trim();
  try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch(e){}
  t = t.replace(/[.,!?;:'"()\[\]\u00bf\u00a1\u00ab\u00bb]/g, ' ').replace(/\s+/g, ' ').trim();
  return t;
}

function srsStrip(t){
  return t.replace(/^(de|het|een|le|la|les|un|une|der|die|das|el|los|las)\s+/, '');
}

function srsVariants(answer){
  return String(answer == null ? '' : answer)
    .split(/\s*[\/;]\s*|\s+of\s+/i)
    .map(srsNorm)
    .filter(function(x){ return x; });
}

function srsMatch(input, answer){
  var guess = srsNorm(input);
  if (!guess) return false;
  var alts = srsVariants(answer);
  if (!alts.length) return false;
  var g = guess.replace(/\s+/g, '');
  var gs = srsStrip(guess).replace(/\s+/g, '');
  return alts.some(function(a){
    var x = a.replace(/\s+/g, '');
    var xs = srsStrip(a).replace(/\s+/g, '');
    return x === g || xs === gs || xs === g || x === gs;
  });
}

function srsParse(text){
  const out = [];
  String(text || '').split(/\r?\n/).forEach(function(line){
    const raw = line.trim();
    if (!raw || raw.charAt(0) === '#') return;
    let parts = raw.split(/\t|\s+[-\u2013\u2014]\s+|;|\|/);
    if (parts.length < 2) parts = raw.split(':');
    if (parts.length < 2) return;
    const q = parts[0].trim();
    const a = parts.slice(1).join(', ').trim();
    if (!q || !a) return;
    out.push({ id: srsUid(), q: q, a: a, ease: 2.5, ivl: 0, reps: 0, lapses: 0, due: Date.now() });
  });
  return out;
}

function srsDueCount(deck){
  const now = Date.now();
  return deck.cards.filter(function(c){ return (c.due || 0) <= now; }).length;
}

function srsStats(deck){
  const now = Date.now();
  const total = deck.cards.length;
  const due = deck.cards.filter(function(c){ return (c.due || 0) <= now; }).length;
  const learned = deck.cards.filter(function(c){ return (c.ivl || 0) > 0 || (c.due || 0) > now; }).length;
  return { total: total, due: due, learned: learned, pct: total ? Math.round(learned / total * 100) : 0 };
}

function srsGrade(card, good){
  if (good){
    card.reps = (card.reps || 0) + 1;
    card.ivl = card.ivl ? Math.min(120, Math.round(card.ivl * (card.ease || 2.5))) : 1;
    card.ease = Math.min(3, (card.ease || 2.5) + 0.05);
    card.due = Date.now() + card.ivl * SRS_DAY;
  } else {
    card.lapses = (card.lapses || 0) + 1;
    card.ease = Math.max(1.3, (card.ease || 2.5) - 0.2);
    card.ivl = 0;
    card.reps = 0;
    card.due = Date.now() + 10 * SRS_MIN;
  }
}

var srsSession = null;

function studyPage(){
  shell(
    'VYNE / STUDY',
    'Study',
    'Kies een lijst en leer gemengd, met kaarten of door te typen.',
    '<div id="studyMount"></div>'
  );
  studyRenderDecks();
}

function studyRenderDecks(){
  const mount = document.getElementById('studyMount');
  if (!mount) return;
  const list = srsDecks();

  const decks = list.map(function(d){
    const st = srsStats(d);
    const initial = String(d.name || '?').trim().charAt(0).toUpperCase() || '?';
    return '<article class="deck">' +
      '<div class="deck-head">' +
        '<div class="deck-mark">' + srsEsc(initial) + '</div>' +
        '<div class="deck-info">' +
          '<h3>' + srsEsc(d.name) + '</h3>' +
          '<p>' + st.total + ' kaarten \u00b7 ' + st.due + ' te doen</p>' +
        '</div>' +
        '<button class="deck-del" data-srs-del="' + d.id + '" title="Lijst verwijderen">\u00d7</button>' +
      '</div>' +
      '<div class="deck-bar"><i style="width:' + st.pct + '%"></i></div>' +
      '<div class="deck-foot"><span>' + st.pct + '% geleerd</span><span>' + (st.due ? 'nog ' + st.due + ' te doen' : 'bijgewerkt') + '</span></div>' +
      '<div class="deck-actions">' +
        '<button class="btn" data-srs-start="' + d.id + '" data-mode="mix">Gemengd</button>' +
        '<button class="btn secondary" data-srs-start="' + d.id + '" data-mode="type">Typen</button>' +
        '<button class="btn ghost" data-srs-start="' + d.id + '" data-mode="cards">Kaarten</button>' +
        '<button class="btn ghost deck-all" data-srs-all="' + d.id + '" data-mode="mix">Alles</button>' +
      '</div>' +
    '</article>';
  }).join('');

  mount.innerHTML =
    '<div class="card" style="padding:18px">' +
      '<div class="eyebrow">IMPORT</div>' +
      '<h3 style="margin:6px 0 6px">Lijst toevoegen</h3>' +
      '<p style="font-size:12px">Per regel een woord en de vertaling, gescheiden door een tab, streepje of puntkomma. Daarna kies je per lijst: gemengd, typen of kaarten.</p>' +
      '<div class="row" style="margin-top:14px">' +
        '<input class="input" id="srsName" placeholder="Naam van de lijst, bijvoorbeeld Frans Unite 3">' +
        '<input class="input" id="srsUrl" placeholder="Of plak een StudyGo-link (optioneel)">' +
      '</div>' +
      '<textarea id="srsText" placeholder="le chien - de hond&#10;la maison - het huis"></textarea>' +
      '<div class="row" style="margin-top:12px;flex-wrap:wrap">' +
        '<label class="btn secondary" style="flex:0 0 auto;cursor:pointer;text-align:center">Bestand kiezen<input type="file" id="srsFile" accept=".txt,.csv,.tsv,text/plain,text/csv" hidden></label>' +
        '<button class="btn secondary" id="srsPaste">Plak uit klembord</button>' +
      '</div>' +
      '<div id="srsDrop" class="empty" style="margin-top:10px;padding:18px;font-size:12px">Sleep hier je txt- of csv-bestand</div>' +
      '<div class="actions">' +
        '<button class="btn" id="srsImport">Lijst opslaan</button>' +
        '<button class="btn secondary" id="srsClear">Velden leegmaken</button>' +
      '</div>' +
      '<p class="muted" style="font-size:11px;margin-top:12px">StudyGo heeft geen open API, dus importeren gaat via de tekst van je lijst. Komma is bewust geen scheidingsteken, zodat vertalingen met een komma heel blijven.</p>' +
    '</div>' +
    '<h3 class="section-title">Jouw lijsten</h3>' +
    '<div class="deck-grid">' +
      (decks || '<div class="empty">Nog geen lijsten. Plak er hierboven een.</div>') +
    '</div>';
}

function studyStart(deckId, mode, all){
  const list = srsDecks();
  const deck = list.filter(function(d){ return d.id === deckId; })[0];
  if (!deck) return;

  const now = Date.now();
  let queue = deck.cards.filter(function(c){ return all || (c.due || 0) <= now; });
  if (!queue.length) queue = deck.cards.slice();

  srsSession = {
    deckId: deckId,
    mode: mode || 'mix',
    queue: queue.map(function(c){ return c.id; }),
    right: 0,
    wrong: 0,
    seen: 0,
    kind: 'cards',
    checked: false
  };
  studyNext();
}

function studyNext(){
  if (!srsSession) return;
  const mount = document.getElementById('studyMount');
  if (!mount) return;

  const list = srsDecks();
  const deck = list.filter(function(d){ return d.id === srsSession.deckId; })[0];
  if (!deck){ srsSession = null; studyRenderDecks(); return; }

  if (!srsSession.queue.length){
    const total = srsSession.right + srsSession.wrong;
    const pct = total ? Math.round(srsSession.right / total * 100) : 0;
    const r = srsSession.right;
    const w = srsSession.wrong;
    const id = deck.id;
    const m = srsSession.mode;
    srsSession = null;
    srsSave(list);

    mount.innerHTML =
      '<div class="card" style="padding:28px;text-align:center">' +
        '<div class="eyebrow">SESSIE KLAAR</div>' +
        '<h2 style="margin:10px 0">' + r + ' goed \u00b7 ' + w + ' fout</h2>' +
        '<p>' + pct + '% goed. Foute kaarten komen automatisch terug in je volgende ronde.</p>' +
        '<div class="actions" style="justify-content:center">' +
          '<button class="btn" data-srs-back="1">Terug naar lijsten</button>' +
          '<button class="btn secondary" data-srs-start="' + id + '" data-mode="' + m + '">Nog een ronde</button>' +
        '</div>' +
      '</div>';
    return;
  }

  const cardId = srsSession.queue[0];
  const card = deck.cards.filter(function(c){ return c.id === cardId; })[0];
  if (!card){ srsSession.queue.shift(); studyNext(); return; }

  let kind = 'cards';
  if (srsSession.mode === 'type') kind = 'type';
  else if (srsSession.mode === 'mix') kind = (srsSession.seen % 2 === 0) ? 'type' : 'cards';
  srsSession.seen += 1;
  srsSession.kind = kind;
  srsSession.checked = false;

  const modeLabel = srsSession.mode === 'mix' ? 'Gemengd' : (srsSession.mode === 'type' ? 'Typen' : 'Kaarten');

  let body = '';
  if (kind === 'type'){
    body =
      '<div class="type-wrap">' +
        '<input class="input type-input" id="srsType" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Typ je antwoord">' +
        '<button class="btn" id="srsCheck">Check</button>' +
      '</div>' +
      '<p class="type-fb" id="srsFb"></p>';
  } else {
    body =
      '<div style="text-align:center;padding:18px 10px">' +
        '<p id="srsAnswer" hidden style="font-size:18px;color:#b7f7e3;margin-bottom:14px">' + srsEsc(card.a) + '</p>' +
      '</div>';
  }

  mount.innerHTML =
    '<div class="card" style="padding:22px">' +
      '<div class="arcade-hud" style="justify-content:flex-start">' +
        '<span class="arcade-chip">' + srsEsc(deck.name) + '</span>' +
        '<span class="arcade-chip">' + modeLabel + '</span>' +
        '<span class="arcade-chip">Goed <b>' + srsSession.right + '</b></span>' +
        '<span class="arcade-chip">Fout <b>' + srsSession.wrong + '</b></span>' +
        '<span class="arcade-chip">Nog <b>' + srsSession.queue.length + '</b></span>' +
      '</div>' +
      '<div style="text-align:center;padding:22px 10px 4px">' +
        '<div class="eyebrow">' + (kind === 'type' ? 'TYP HET ANTWOORD' : 'WAT IS HET ANTWOORD') + '</div>' +
        '<h2 style="font-size:26px;margin:12px 0 6px">' + srsEsc(card.q) + '</h2>' +
      '</div>' +
      body +
      '<div class="actions" style="justify-content:center">' +
        (kind === 'cards'
          ? '<button class="btn secondary" id="srsFlip">Toon antwoord</button>' +
            '<button class="btn ghost" data-srs-grade="0">Fout</button>' +
            '<button class="btn" data-srs-grade="1">Goed</button>'
          : '<button class="btn ghost" id="srsSkip">Weet ik niet</button>') +
        '<button class="btn ghost" id="srsStop">Stoppen</button>' +
      '</div>' +
      '<p class="muted" style="font-size:11px;text-align:center;margin-top:14px">Goed betekent later terug. Fout komt over tien minuten weer langs.</p>' +
    '</div>';

  const inp = document.getElementById('srsType');
  if (inp && window.innerWidth > 620){ try { inp.focus(); } catch(e){} }
}

function studyGrade(good){
  if (!srsSession) return;
  const list = srsDecks();
  const deck = list.filter(function(d){ return d.id === srsSession.deckId; })[0];
  if (!deck) return;

  const cardId = srsSession.queue[0];
  const card = deck.cards.filter(function(c){ return c.id === cardId; })[0];
  if (!card) return;

  srsGrade(card, !!good);
  srsSession.queue.shift();

  if (good){
    srsSession.right += 1;
  } else {
    srsSession.wrong += 1;
    const back = Math.min(srsSession.queue.length, 3);
    srsSession.queue.splice(back, 0, cardId);
  }

  srsSave(list);
  studyNext();
}

function srsCheck(){
  if (!srsSession) return;
  if (srsSession.kind !== 'type') return;

  const fb = document.getElementById('srsFb');
  const btn = document.getElementById('srsCheck');
  const input = document.getElementById('srsType');

  if (srsSession.checked){
    studyGrade(false);
    return;
  }

  const list = srsDecks();
  const deck = list.filter(function(d){ return d.id === srsSession.deckId; })[0];
  if (!deck) return;
  const card = deck.cards.filter(function(c){ return c.id === srsSession.queue[0]; })[0];
  if (!card) return;

  const val = input ? input.value : '';

  if (srsMatch(val, card.a)){
    srsSession.checked = true;
    if (input){ input.disabled = true; input.classList.add('good'); }
    if (btn){ btn.disabled = true; btn.textContent = 'Goed'; }
    if (fb){ fb.className = 'type-fb good'; fb.textContent = 'Goed'; }
    setTimeout(function(){ studyGrade(true); }, 650);
  } else {
    srsSession.checked = true;
    if (input && val.trim()) input.classList.add('bad');
    if (fb){ fb.className = 'type-fb bad'; fb.innerHTML = 'Nee, het is <b>' + srsEsc(card.a) + '</b>'; }
    if (btn) btn.textContent = 'Verder';
  }
}

function srsSkip(){
  if (!srsSession || srsSession.kind !== 'type' || srsSession.checked) return;
  const list = srsDecks();
  const deck = list.filter(function(d){ return d.id === srsSession.deckId; })[0];
  if (!deck) return;
  const card = deck.cards.filter(function(c){ return c.id === srsSession.queue[0]; })[0];
  if (!card) return;

  srsSession.checked = true;
  const fb = document.getElementById('srsFb');
  const btn = document.getElementById('srsCheck');
  const input = document.getElementById('srsType');
  if (input) input.disabled = true;
  if (fb){ fb.className = 'type-fb bad'; fb.innerHTML = 'Het antwoord is <b>' + srsEsc(card.a) + '</b>'; }
  if (btn){ btn.disabled = false; btn.textContent = 'Verder'; }
}

document.addEventListener('click', function(e){
  const t = e.target;
  if (!t || !t.dataset) return;

  if (t.id === 'srsImport'){
    const nameEl = document.getElementById('srsName');
    const textEl = document.getElementById('srsText');
    const name = nameEl ? nameEl.value : '';
    const text = textEl ? textEl.value : '';
    const cards = srsParse(text);

    if (!cards.length){
      if (typeof notify === 'function') notify('Geen kaarten gevonden, check het formaat');
      return;
    }

    const list = srsDecks();
    list.unshift({ id: srsUid(), name: name.trim() || ('Lijst ' + (list.length + 1)), cards: cards, created: Date.now() });
    srsSave(list);
    studyRenderDecks();
    if (typeof notify === 'function') notify(cards.length + ' kaarten opgeslagen');
    return;
  }

  if (t.id === 'srsClear'){
    ['srsName','srsUrl','srsText'].forEach(function(id){
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    return;
  }

  if (t.id === 'srsFlip'){
    const a = document.getElementById('srsAnswer');
    if (a) a.hidden = false;
    return;
  }

  if (t.id === 'srsCheck'){ srsCheck(); return; }
  if (t.id === 'srsSkip'){ srsSkip(); return; }
  if (t.id === 'srsStop'){
    const list = srsDecks();
    srsSave(list);
    srsSession = null;
    studyRenderDecks();
    return;
  }

  if (t.dataset.srsStart){ studyStart(t.dataset.srsStart, t.dataset.mode || 'mix', false); return; }
  if (t.dataset.srsAll){ studyStart(t.dataset.srsAll, t.dataset.mode || 'mix', true); return; }
  if (t.dataset.srsBack){ studyRenderDecks(); return; }

  if (t.dataset.srsDel){
    srsSave(srsDecks().filter(function(d){ return d.id !== t.dataset.srsDel; }));
    studyRenderDecks();
    return;
  }

  if (t.dataset.srsGrade !== undefined){
    studyGrade(t.dataset.srsGrade === '1');
  }
});

document.addEventListener('keydown', function(e){
  if (!srsSession) return;

  if (srsSession.kind === 'type'){
    if (e.key === 'Enter'){ e.preventDefault(); srsCheck(); }
    return;
  }

  if (e.key === ' ' || e.key === 'Enter'){
    const a = document.getElementById('srsAnswer');
    if (a && a.hidden){ a.hidden = false; e.preventDefault(); }
  }
  if (e.key === '1') studyGrade(false);
  if (e.key === '2') studyGrade(true);
});

function srsImportFile(file){
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(){
    const text = String(reader.result || '');
    const ta = document.getElementById('srsText');
    if (ta) ta.value = text;
    const cards = srsParse(text);
    if (typeof notify === 'function') notify(cards.length + ' regels gelezen uit ' + file.name);
    const nameEl = document.getElementById('srsName');
    if (nameEl && !nameEl.value.trim()) nameEl.value = file.name.replace(/\.[a-z0-9]+$/i, '');
  };
  reader.readAsText(file);
}

document.addEventListener('change', function(e){
  if (e.target && e.target.id === 'srsFile') srsImportFile(e.target.files && e.target.files[0]);
});

document.addEventListener('click', function(e){
  const t = e.target;
  if (!t) return;
  if (t.id === 'srsPaste'){
    if (navigator.clipboard && navigator.clipboard.readText){
      navigator.clipboard.readText().then(function(text){
        const ta = document.getElementById('srsText');
        if (ta) ta.value = text || '';
        const cards = srsParse(text || '');
        if (typeof notify === 'function') notify(cards.length + ' regels van klembord');
      }).catch(function(){
        if (typeof notify === 'function') notify('Klembord lezen mag niet, gebruik Ctrl+V');
      });
    } else if (typeof notify === 'function'){
      notify('Klembord niet beschikbaar, gebruik Ctrl+V');
    }
  }
});

document.addEventListener('dragover', function(e){
  const d = document.getElementById('srsDrop');
  if (d && e.target && (e.target.id === 'srsDrop' || d.contains(e.target))){
    e.preventDefault();
    d.style.borderColor = '#76e3c0';
  }
});

document.addEventListener('drop', function(e){
  const d = document.getElementById('srsDrop');
  if (d && e.target && (e.target.id === 'srsDrop' || d.contains(e.target))){
    e.preventDefault();
    d.style.borderColor = '';
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    srsImportFile(f);
  }
});
