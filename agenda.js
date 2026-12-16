/* ============================================================
   VYNE AGENDA - Magister rooster in de agenda
   ============================================================ */

const AGENDA_KEY = 'timetable';
const AGENDA_DAYS = ['ma', 'di', 'wo', 'do', 'vr'];
const AGENDA_LABEL = { ma: 'Maandag', di: 'Dinsdag', wo: 'Woensdag', do: 'Donderdag', vr: 'Vrijdag' };

function agendaSeed(){
  const L = function(n, subject, start, end, room){
    return { n: n, subject: subject, start: start, end: end, room: room || '' };
  };
  return {
    ma: [
      L(1, 'Natuurkunde', '08:30', '09:15', '245'),
      L(2, 'Frans', '09:15', '10:00', '114'),
      L(3, 'MPD - Tekenen', '10:10', '10:55', '045'),
      L(4, 'Engels', '10:55', '11:40', '026'),
      L(5, 'Geschiedenis', '12:10', '12:55', '129'),
      L(6, 'Biologie', '12:55', '13:40', '122'),
      L(7, 'Aardrijkskunde', '13:50', '14:35', '021'),
      L(8, 'Mentoruur', '14:35', '15:20', '011')
    ],
    di: [
      L(1, 'Media, performance & design', '08:30', '09:15', '042'),
      L(2, 'Media, performance & design', '09:15', '10:00', '042'),
      L(3, 'Duits', '10:10', '10:55', '114'),
      L(4, 'Nederlands', '10:55', '11:40', '027'),
      L(5, 'Levensbeschouwelijke vorming', '12:10', '12:55', '129'),
      L(6, 'Wiskunde', '12:55', '13:40', '021'),
      L(7, 'Grieks', '13:50', '14:35', '011')
    ],
    wo: [
      L(2, 'Duits', '09:15', '10:00', '114'),
      L(3, 'Lichamelijke opvoeding', '10:10', '10:55', '051'),
      L(4, 'Biologie', '10:55', '11:40', ''),
      L(5, 'Aardrijkskunde', '12:10', '12:55', '026'),
      L(6, 'Natuurkunde', '12:55', '13:40', '245'),
      L(7, 'Frans', '13:50', '14:35', '030')
    ],
    do: [
      L(1, 'Geschiedenis', '08:30', '09:15', '014'),
      L(2, 'Mentoruur', '09:15', '10:00', '011'),
      L(3, 'MPD - Muziek', '10:10', '10:55', ''),
      L(4, 'Nederlands', '10:55', '11:40', '027'),
      L(5, 'Latijn', '12:10', '12:55', '123'),
      L(6, 'Wiskunde', '12:55', '13:40', '012'),
      L(7, 'Engels', '13:50', '14:35', '026'),
      L(8, 'Lichamelijke opvoeding', '14:35', '15:20', '051')
    ],
    vr: []
  };
}

function agendaGet(){
  let t = null;
  try { t = typeof saved === 'function' ? saved(AGENDA_KEY, null) : null; } catch (e){ t = null; }
  if (!t || typeof t !== 'object') t = agendaSeed();
  AGENDA_DAYS.forEach(function(d){ if (!Array.isArray(t[d])) t[d] = []; });
  return t;
}

function agendaSet(t){
  if (typeof store === 'function') store(AGENDA_KEY, t);
}

function agendaToday(){
  const i = new Date().getDay();
  return i === 0 ? null : AGENDA_DAYS[i - 1] || null;
}

const UIT_KEY = 'agenda_uit';

function agendaDayDate(day){
  const idx = AGENDA_DAYS.indexOf(day);
  if (idx < 0) return '';
  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + idx - dow);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function agendaOutMap(){
  return (typeof saved === 'function' ? saved(UIT_KEY, {}) : {}) || {};
}

function agendaKey(day, l){
  return agendaDayDate(day) + '|' + (l.start || '') + '|' + (l.end || '') + '|' + (l.subject || '');
}

function agendaIsOut(day, l){
  return !!agendaOutMap()[agendaKey(day, l)];
}

function agendaToggleOut(day, l){
  const all = agendaOutMap();
  const k = agendaKey(day, l);
  const was = !!all[k];

  if (was) delete all[k];
  else all[k] = 1;

  if (typeof store === 'function') store(UIT_KEY, all);
  if (typeof notify === 'function') notify(was ? l.subject + ' staat er weer in' : l.subject + ' valt uit');

  agendaRender();
}

function agendaNow(day){
  const list = agendaGet()[day] || [];
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i < list.length; i++){
    const s = agendaMins(list[i].start);
    const e = agendaMins(list[i].end);
    if (mins >= s && mins < e && !agendaIsOut(day, list[i])) return list[i];
  }
  return null;
}

function agendaMins(hhmm){
  const p = String(hhmm || '0:0').split(':');
  return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0);
}

function agendaParse(text){
  const out = [];
  String(text || '').split(/\r?\n/).forEach(function(line){
    const raw = line.replace(/\u2022/g, ' ').trim();
    if (!raw) return;
    const times = raw.match(/(\d{1,2}[:.]\d{2})\s*[-–to]+\s*(\d{1,2}[:.]\d{2})/);
    let subject = raw;
    let start = '', end = '';
    if (times){
      start = times[1].replace('.', ':');
      end = times[2].replace('.', ':');
      subject = raw.replace(times[0], ' ');
    }
    let n = '';
    const num = subject.match(/^\s*(\d{1,2})\s*[.)]?\s+/);
    if (num){ n = num[1]; subject = subject.replace(num[0], ''); }
    let room = '';
    const roomMatch = subject.match(/([A-Z]?\d{2,4})\s*$/);
    if (roomMatch && roomMatch[1].length >= 2){ room = roomMatch[1]; subject = subject.replace(roomMatch[0], ''); }
    subject = subject.replace(/\s{2,}/g, ' ').replace(/^[-\s]+|[-\s]+$/g, '');
    if (!subject) return;
    out.push({ n: n || String(out.length + 1), subject: subject, start: start, end: end, room: room });
  });
  return out;
}

const AGENDA_DAY_WORDS = {
  maandag: 'ma', ma: 'ma',
  dinsdag: 'di', di: 'di',
  woensdag: 'wo', wo: 'wo',
  donderdag: 'do', do: 'do',
  vrijdag: 'vr', vr: 'vr'
};

function agendaDayHead(line){
  const m = String(line || '').trim().toLowerCase().match(/^(maandag|dinsdag|woensdag|donderdag|vrijdag|ma|di|wo|do|vr)\b[\s,.:-]*/);
  if (!m) return null;
  return { day: AGENDA_DAY_WORDS[m[1]], rest: String(line).trim().slice(m[0].length) };
}

function agendaParseWeek(text){
  const out = { ma: [], di: [], wo: [], do: [], vr: [] };
  let current = null;
  let buffer = [];

  function flush(){
    if (current && buffer.length){
      out[current] = out[current].concat(agendaParse(buffer.join('\n')));
    }
    buffer = [];
  }

  String(text || '').split(/\r?\n/).forEach(function(raw){
    const line = raw.trim();
    if (!line) return;

    const head = agendaDayHead(line);
    const hasTime = /\d{1,2}[:.]\d{2}/.test(line);

    if (head && !/\d{1,2}[:.]\d{2}/.test(head.rest)){
      flush();
      current = head.day;
      return;
    }

    if (head && hasTime){
      flush();
      current = head.day;
      const parsed = agendaParse(head.rest);
      if (parsed.length) out[current] = out[current].concat(parsed);
      return;
    }

    if (current){
      // ruis uit screenshots (losse tekens, statusbalk) overslaan
      if (!/[a-zA-Z]{2,}/.test(line) && !/\d{1,2}[:.]\d{2}/.test(line)) return;

      // OCR zet vak en tijd vaak op twee regels: plak ze aan elkaar
      const last = buffer[buffer.length - 1];
      const timeLine = /\d{1,2}[:.]\d{2}/.test(line);
      if (timeLine && last && !/\d{1,2}[:.]\d{2}/.test(last)){
        buffer[buffer.length - 1] = last + ' ' + line;
      } else {
        buffer.push(line);
      }
    }
  });

  flush();

  const empty = ['ma', 'di', 'wo', 'do', 'vr'].every(function(d){ return !out[d].length; });

  // screenshot van één dag heeft geen dagkop: gebruik de dag die open staat
  if (empty){
    const fallbackDay = agendaDay || agendaToday();
    if (fallbackDay) out[fallbackDay] = agendaParse(String(text || ''));
  }

  ['ma', 'di', 'wo', 'do', 'vr'].forEach(function(d){
    out[d] = out[d].filter(function(l){ return l && l.start; });
    out[d].forEach(function(l, i){ l.n = String(i + 1); });
  });

  return out;
}

let agendaDay = null;
let agendaTick = null;

function agendaPage(){
  if (!agendaDay) agendaDay = agendaToday() || 'ma';

  shell(
    'VYNE / AGENDA',
    'Agenda',
    'Je Magister-rooster per dag, met de les van nu gemarkeerd.',
    '<div id="agendaMount"></div>'
  );

  agendaRender();

  clearInterval(agendaTick);
  agendaTick = setInterval(function(){
    if (current !== 'calendar' || !document.getElementById('agendaMount')){
      clearInterval(agendaTick);
      agendaTick = null;
      return;
    }
    const box = document.getElementById('agendaText');
    if (document.activeElement && document.activeElement.id === 'agendaText') return;
    if (box && box.value.trim()) return;
    agendaRender();
  }, 30000);
}

function agendaApplyWeek(text){
  const week = agendaParseWeek(text);
  let total = 0;
  let days = 0;
  AGENDA_DAYS.forEach(function(d){
    if (week[d].length){ days++; total += week[d].length; }
  });
  if (!total) return { total: 0, days: 0 };
  const all = agendaGet();
  AGENDA_DAYS.forEach(function(d){ if (week[d].length) all[d] = week[d]; });
  agendaSet(all);
  agendaRender();
  return { total: total, days: days };
}

let agendaTess = null;

function agendaLoadTess(){
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (agendaTess) return agendaTess;
  agendaTess = new Promise(function(resolve, reject){
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    sc.onload = function(){
      if (window.Tesseract) resolve(window.Tesseract);
      else reject(new Error('OCR niet geladen'));
    };
    sc.onerror = function(){ reject(new Error('OCR niet geladen')); };
    document.head.appendChild(sc);
  });
  return agendaTess;
}

function agendaPrepImage(file){
  return new Promise(function(resolve, reject){
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = function(){
      const scale = Math.min(3, Math.max(1, 1500 / Math.max(img.width, 1)));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h);
      const px = d.data;

      let sum = 0;
      let n = 0;
      for (let i = 0; i < px.length; i += 164){
        sum += (px[i] + px[i + 1] + px[i + 2]) / 3;
        n++;
      }
      const invert = (sum / Math.max(n, 1)) < 110;

      for (let i = 0; i < px.length; i += 4){
        let g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        if (invert) g = 255 - g;
        px[i] = px[i + 1] = px[i + 2] = g;
      }

      x.putImageData(d, 0, 0);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = function(){
      URL.revokeObjectURL(url);
      reject(new Error('Afbeelding niet te openen'));
    };
    img.src = url;
  });
}

function agendaOcrFile(file){
  return agendaPrepImage(file).then(function(canvas){
    return agendaLoadTess().then(function(T){
      return T.createWorker('nld').then(function(worker){
        return worker.recognize(canvas).then(function(out){
          worker.terminate();
          return String((out && out.data && out.data.text) || '');
        });
      });
    });
  });
}

function agendaOcrRun(file){
  const st = document.getElementById('agendaOcrStatus');
  const set = function(m){ if (st) st.textContent = m; };
  set('Screenshot lezen... dit duurt ongeveer 10 seconden');

  agendaOcrFile(file).then(function(text){
    const ta = document.getElementById('agendaWeek');
    if (ta) ta.value = text;
    const r = agendaApplyWeek(text);
    if (!r.total){
      set('Geen lessen herkend. Maak een scherpere screenshot of plak de tekst.');
      return;
    }
    if (typeof notify === 'function') notify(r.total + ' lessen over ' + r.days + ' dagen uit je screenshot');
  }).catch(function(err){
    set('Uitlezen mislukt: ' + (err && err.message ? err.message : 'onbekend') + '. Plak de tekst dan even.');
  });
}

function agendaRender(){
  const mount = document.getElementById('agendaMount');
  if (!mount) return;
  const t = agendaGet();
  const today = agendaToday();
  const list = t[agendaDay] || [];
  const nowLesson = agendaNow(agendaDay);

  const tabs = AGENDA_DAYS.map(function(d){
    const active = d === agendaDay ? ' style="border-color:#76e3c0;color:#76e3c0"' : '';
    const isToday = d === today ? ' •' : '';
    return '<button class="arcade-chip act" data-agenda-day="' + d + '"' + active + '>' + d.toUpperCase() + isToday + '</button>';
  }).join('');

  let outCount = 0;

  const rows = list.length ? list.map(function(l, idx){
    const out = agendaIsOut(agendaDay, l);
    if (out) outCount++;
    const isNow = !out && nowLesson && nowLesson.n === l.n && nowLesson.start === l.start;
    return '<div class="task" style="' + (isNow ? 'border-left:3px solid #76e3c0;padding-left:12px' : '') + '">' +
      '<b style="width:22px;color:#7f95a9">' + (l.n || '') + '</b>' +
      '<div style="flex:1"><strong style="' + (out ? 'text-decoration:line-through;color:#7f95a9' : '') + '">' + l.subject + '</strong>' +
      '<div class="muted" style="font-size:11px">' + (l.start || '--:--') + ' - ' + (l.end || '--:--') + (l.room ? ' · lokaal ' + l.room : '') + '</div></div>' +
      (out ? '<span class="pill" style="border-color:#5a3c3c;color:#ffb4a9">uit</span>' : (isNow ? '<span class="pill">nu</span>' : '')) +
      '<button class="arcade-chip act" data-agenda-out="' + idx + '" style="flex:0 0 auto;margin-left:8px">' + (out ? 'terug' : 'viel uit') + '</button>' +
    '</div>';
  }).join('') : '<div class="empty">Nog geen lessen voor ' + AGENDA_LABEL[agendaDay] + '. Plak hieronder je dag uit Magister.</div>';

  mount.innerHTML =
    '<div class="card" style="padding:20px">' +
      '<div class="arcade-hud" style="justify-content:flex-start">' + tabs + '</div>' +
      '<p class="muted" style="margin:8px 0 0;font-size:11px">' +
        (agendaDayDate(agendaDay) || '') +
        (outCount ? ' · ' + outCount + (outCount === 1 ? ' les valt uit' : ' lessen vallen uit') : ' · geen uitgevallen lessen') +
      '</p>' +
      (nowLesson ? '<p style="margin:6px 0 0;color:#b7f7e3">Nu: ' + nowLesson.subject + ' tot ' + nowLesson.end + '</p>' : '') +
      '<div style="margin-top:16px">' + rows + '</div>' +
    '</div>' +
    '<h3 class="section-title">Hele week importeren</h3>' +
    '<div class="card" style="padding:18px">' +
      '<p style="font-size:12px">Kopieer je hele week uit Magister en plak hem hier. Dagkoppen als maandag of ma 15 dec worden herkend, en lesregels met een tijd ook.</p>' +
      '<textarea id="agendaWeek" placeholder="maandag&#10;1. Nederlands 08:30 - 09:15 027&#10;2. Frans 09:15 - 10:00 114&#10;dinsdag&#10;1. Wiskunde 08:30 - 09:15 012"></textarea>' +
      '<div class="actions">' +
        '<button class="btn" id="agendaWeekImport">Importeer hele week</button>' +
        '<button class="btn secondary" id="agendaShot">Screenshot uitlezen</button>' +
      '</div>' +
      '<input id="agendaShotInput" type="file" accept="image/*" style="display:none">' +
      '<p id="agendaOcrStatus" class="muted" style="font-size:11px;margin:8px 0 0"></p>' +
    '</div>' +

    '<h3 class="section-title">Dag importeren</h3>' +
    '<div class="card" style="padding:18px">' +
      '<p style="font-size:12px">Kopieer je dag uit Magister en plak hem hier. Regels met een tijd en vak worden herkend, bijvoorbeeld 08:30 - 09:15 Natuurkunde 245. Valt er een les uit? Tik op <b>viel uit</b> bij die les; dat geldt alleen voor die datum.</p>' +
      '<textarea id="agendaText" placeholder="1. Natuurkunde 08:30 - 09:15 245&#10;2. Frans 09:15 - 10:00 114"></textarea>' +
      '<div class="actions">' +
        '<button class="btn" id="agendaImport">Importeer in ' + AGENDA_LABEL[agendaDay] + '</button>' +
        '<button class="btn secondary" id="agendaReset">Standaardrooster terug</button>' +
      '</div>' +
    '</div>';

  const shotInput = document.getElementById('agendaShotInput');
  if (shotInput){
    shotInput.onchange = function(){
      const f = shotInput.files && shotInput.files[0];
      if (!f) return;
      agendaOcrRun(f);
      shotInput.value = '';
    };
  }
}

document.addEventListener('click', function(e){
  const t = e.target;
  if (!t || !t.dataset) return;

  if (t.dataset.agendaOut !== undefined){
    const lesson = (agendaGet()[agendaDay] || [])[Number(t.dataset.agendaOut)];
    if (lesson) agendaToggleOut(agendaDay, lesson);
    return;
  }

  if (t.dataset.agendaDay){
    agendaDay = t.dataset.agendaDay;
    agendaRender();
    return;
  }

  if (t.id === 'agendaShot'){
    const inp = document.getElementById('agendaShotInput');
    if (inp) inp.click();
    return;
  }

  if (t.id === 'agendaWeekImport'){
    const ta = document.getElementById('agendaWeek');
    const r = agendaApplyWeek(ta ? ta.value : '');
    if (!r.total){
      if (typeof notify === 'function') notify('Geen lessen herkend. Zet de dagen erboven.');
      return;
    }
    if (typeof notify === 'function') notify(r.total + ' lessen over ' + r.days + ' dagen ingeladen');
    return;
  }

  if (t.id === 'agendaImport'){
    const ta = document.getElementById('agendaText');
    const parsed = agendaParse(ta ? ta.value : '');
    if (!parsed.length){
      if (typeof notify === 'function') notify('Geen lessen herkend in de tekst');
      return;
    }
    const all = agendaGet();
    all[agendaDay] = parsed;
    agendaSet(all);
    agendaRender();
    if (typeof notify === 'function') notify(parsed.length + ' lessen in ' + AGENDA_LABEL[agendaDay]);
    return;
  }

  if (t.id === 'agendaReset'){
    const seed = agendaSeed();
    agendaSet(seed);
    agendaRender();
    if (typeof notify === 'function') notify('Standaardrooster teruggezet');
  }
});
