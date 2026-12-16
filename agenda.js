/* ============================================================
   VYNE AGENDA - Magister rooster in de agenda
   ============================================================ */

const AGENDA_KEY = 'timetable';
const AGENDA_DAYS = ['ma', 'di', 'wo', 'do', 'vr'];
const AGENDA_LABEL = { ma: 'Maandag', di: 'Dinsdag', wo: 'Woensdag', do: 'Donderdag', vr: 'Vrijdag' };

function agendaSeed(){
  return { ma: [], di: [], wo: [], do: [], vr: [] };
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



function agendaDayDate(day){
  const idx = AGENDA_DAYS.indexOf(day);
  if (idx < 0) return '';
  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + idx - dow);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function agendaNow(day){
  const list = agendaGet()[day] || [];
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i < list.length; i++){
    const s = agendaMins(list[i].start);
    const e = agendaMins(list[i].end);
    if (mins >= s && mins < e) return list[i];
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
    subject = subject.replace(/\s{2,}/g, ' ')
      .replace(/^[^A-Za-z\u00c0-\u00ff0-9]+/, '')
      .replace(/[^A-Za-z\u00c0-\u00ff0-9)]+$/, '')
      .replace(/\s{2,}/g, ' ');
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

function agendaParseMerged(text){
  const buf = [];

  String(text || '').split(/\r?\n/).forEach(function(raw){
    const line = raw.trim();
    if (!line) return;
    if (!/[a-zA-Z]{2,}/.test(line) && !/\d{1,2}[:.]\d{2}/.test(line)) return;

    const last = buf[buf.length - 1];
    const timeLine = /\d{1,2}[:.]\d{2}/.test(line);
    if (timeLine && last && !/\d{1,2}[:.]\d{2}/.test(last)){
      buf[buf.length - 1] = last + ' ' + line;
    } else {
      buf.push(line);
    }
  });

  return agendaParse(buf.join('\n'));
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

function agendaGray(c){
  const x = c.getContext('2d');
  const d = x.getImageData(0, 0, c.width, c.height);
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
  return c;
}

function agendaVideoFrames(file, count){
  return new Promise(function(resolve, reject){
    const v = document.createElement('video');
    v.muted = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.preload = 'auto';

    const url = URL.createObjectURL(file);
    v.src = url;

    v.onerror = function(){
      URL.revokeObjectURL(url);
      reject(new Error('Filmpje niet te openen'));
    };

    v.onloadedmetadata = function(){
      const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 8;
      const n = Math.min(count || 10, 10);
      const frames = [];

      const next = function(i){
        if (i >= n){
          URL.revokeObjectURL(url);
          resolve(frames);
          return;
        }
        const t = Math.min(dur * (i + 0.5) / n, Math.max(dur - 0.1, 0));
        const onSeek = function(){
          v.removeEventListener('seeked', onSeek);
          const scale = Math.min(2.5, Math.max(1.5, 1400 / Math.max(v.videoWidth || 1, 1)));
          const c = document.createElement('canvas');
          c.width = Math.round((v.videoWidth || 720) * scale);
          c.height = Math.round((v.videoHeight || 1280) * scale);
          c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
          frames.push(agendaGray(c));
          next(i + 1);
        };
        v.addEventListener('seeked', onSeek);
        try { v.currentTime = t; } catch (e){ next(i + 1); }
      };

      next(0);
    };
  });
}

function agendaVideoSets(file){
  return agendaLoadTess().then(function(T){
    return T.createWorker('nld').then(function(worker){
      return agendaVideoFrames(file, 10).then(function(frames){
        const sets = [];
        const st = document.getElementById('agendaOcrStatus');

        const step = function(i){
          if (i >= frames.length){
            worker.terminate();
            return sets;
          }
          if (st) st.textContent = 'Filmpje lezen... frame ' + (i + 1) + ' van ' + frames.length;
          return worker.recognize(frames[i]).then(function(out){
            const txt = String((out && out.data && out.data.text) || '');
            const lessons = agendaParseMerged(txt).filter(function(l){
              return l.start && /[A-Za-z\u00c0-\u00ff]{2,}/.test(l.subject);
            });
            if (lessons.length >= 3){
              const sig = lessons.map(function(l){ return (l.start || '') + (l.subject || ''); }).join('|');
              const dup = sets.some(function(x){ return x.sig === sig; });
              if (!dup) sets.push({ sig: sig, lessons: lessons });
            }
            return step(i + 1);
          });
        };

        return step(0);
      });
    });
  });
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
      URL.revokeObjectURL(url);
      resolve(agendaGray(c));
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

function agendaVideoRun(file){
  const st = document.getElementById('agendaOcrStatus');
  const set = function(m){ if (st) st.textContent = m; };
  set('Filmpje openen...');

  agendaVideoSets(file).then(function(sets){
    if (!sets.length){
      set('Geen rooster herkend in het filmpje. Neem op dat je door de dagen scrolt, zonder iets anders in beeld.');
      return;
    }

    const all = agendaGet();
    const days = AGENDA_DAYS.slice(0, Math.min(AGENDA_DAYS.length, sets.length));
    days.forEach(function(d, i){
      all[d] = sets[i].lessons.map(function(l, idx){
        return { n: String(idx + 1), subject: l.subject, start: l.start, end: l.end, room: l.room };
      });
    });

    agendaSet(all);
    agendaRender();

    let total = 0;
    days.forEach(function(d){ total += all[d].length; });
    if (typeof notify === 'function') notify(total + ' lessen over ' + days.length + ' dagen uit je filmpje');
  }).catch(function(err){
    set('Filmpje uitlezen mislukt: ' + (err && err.message ? err.message : 'onbekend'));
  });
}

function agendaRender(){
  const mount = document.getElementById('agendaMount');
  if (!mount) return;
  const t = agendaGet();
  const today = agendaToday();
  const list = t[agendaDay] || [];
  const nowLesson = agendaNow(agendaDay);
  const hasAny = AGENDA_DAYS.some(function(d){ return (t[d] || []).length > 0; });

  const tabs = AGENDA_DAYS.map(function(d){
    const active = d === agendaDay ? ' style="border-color:#76e3c0;color:#76e3c0"' : '';
    const isToday = d === today ? ' •' : '';
    return '<button class="arcade-chip act" data-agenda-day="' + d + '"' + active + '>' + d.toUpperCase() + isToday + '</button>';
  }).join('');

  const rows = list.length ? list.map(function(l){
    const isNow = !!nowLesson && nowLesson.n === l.n && nowLesson.start === l.start;
    return '<div class="task" style="' + (isNow ? 'border-left:3px solid #76e3c0;padding-left:12px' : '') + '">' +
      '<b style="width:22px;color:#7f95a9">' + (l.n || '') + '</b>' +
      '<div style="flex:1"><strong>' + l.subject + '</strong>' +
      '<div class="muted" style="font-size:11px">' + (l.start || '--:--') + ' - ' + (l.end || '--:--') + (l.room ? ' · lokaal ' + l.room : '') + '</div></div>' +
      (isNow ? '<span class="pill">nu</span>' : '') +
    '</div>';
  }).join('') : '<div class="empty">Geen lessen op ' + AGENDA_LABEL[agendaDay] + '.</div>';

  const top = hasAny
    ? '<div class="card" style="padding:20px">' +
        '<div class="arcade-hud" style="justify-content:flex-start">' + tabs + '</div>' +
        '<p class="muted" style="margin:8px 0 0;font-size:11px">' + (agendaDayDate(agendaDay) || '') + '</p>' +
        (nowLesson ? '<p style="margin:6px 0 0;color:#b7f7e3">Nu: ' + nowLesson.subject + ' tot ' + nowLesson.end + '</p>' : '') +
        '<div style="margin-top:16px">' + rows + '</div>' +
      '</div>'
    : '<div class="card" style="padding:20px">' +
        '<h3 class="section-title" style="margin-top:0">Zet je eigen rooster</h3>' +
        '<p class="muted" style="font-size:12px;margin:0 0 12px">Iedereen vult zijn eigen rooster in. Upload een filmpje waarin je door je Magister-week scrolt, of een screenshot, of plak de tekst. Daarna staat je rooster in je account en op elk toestel.</p>' +
        '<p class="muted" style="font-size:11px;margin:0">1. Filmpje van je week · 2. Filmpje uitlezen · 3. Klaar</p>' +
      '</div>';

  mount.innerHTML = top +
    '<h3 class="section-title">Hele week importeren</h3>' +
    '<div class="card" style="padding:18px">' +
      '<p style="font-size:12px">Kopieer je hele week uit Magister en plak hem hier. Dagkoppen als maandag of ma 15 dec worden herkend, en lesregels met een tijd ook.</p>' +
      '<textarea id="agendaWeek" placeholder="maandag&#10;1. Nederlands 08:30 - 09:15 027&#10;2. Frans 09:15 - 10:00 114&#10;dinsdag&#10;1. Wiskunde 08:30 - 09:15 012"></textarea>' +
      '<div class="actions">' +
        '<button class="btn" id="agendaWeekImport">Importeer hele week</button>' +
        '<button class="btn secondary" id="agendaShot">Screenshot uitlezen</button>' +
        '<button class="btn secondary" id="agendaVid">Filmpje uitlezen</button>' +
      '</div>' +
      '<input id="agendaShotInput" type="file" accept="image/*" style="display:none">' +
      '<input id="agendaVidInput" type="file" accept="video/*" style="display:none">' +
      '<p id="agendaOcrStatus" class="muted" style="font-size:11px;margin:8px 0 0"></p>' +
    '</div>' +

    '<h3 class="section-title">Eén dag importeren</h3>' +
    '<div class="card" style="padding:18px">' +
      '<p style="font-size:12px">Kopieer één dag uit Magister en plak hem hier. Regels met een tijd en vak worden herkend, bijvoorbeeld 08:30 - 09:15 Natuurkunde 245.</p>' +
      '<textarea id="agendaText" placeholder="1. Natuurkunde 08:30 - 09:15 245&#10;2. Frans 09:15 - 10:00 114"></textarea>' +
      '<div class="actions">' +
        '<button class="btn" id="agendaImport">Importeer in ' + AGENDA_LABEL[agendaDay] + '</button>' +
        '<button class="btn secondary" id="agendaReset">Rooster wissen</button>' +
      '</div>' +
    '</div>';

  const vidInput = document.getElementById('agendaVidInput');
  if (vidInput){
    vidInput.onchange = function(){
      const f = vidInput.files && vidInput.files[0];
      if (!f) return;
      agendaVideoRun(f);
      vidInput.value = '';
    };
  }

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

  if (t.id === 'agendaVid'){
    const inp = document.getElementById('agendaVidInput');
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
    if (!confirm('Je hele rooster wissen?')) return;
    agendaSet(agendaSeed());
    agendaRender();
    if (typeof notify === 'function') notify('Rooster gewist');
  }
});
