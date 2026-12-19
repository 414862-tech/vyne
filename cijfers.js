/* ============================================================
   VYNE CIJFERS - cijfer-tracker per vak
   ============================================================ */

var CIJFER_DEFAULT_SUBJECTS = ['Wiskunde','Nederlands','Engels','Frans','Duits','Biologie','NaSk','Geschiedenis','Aardrijkskunde','Economie','Maatschappijleer','Levensbeschouwing','Kunst','LO'];

function cijfersEsc(s){
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function cijfersList(){
  var l = saved('grades', []);
  return Array.isArray(l) ? l : [];
}
function cijfersSave(list){ store('grades', list); }
function cijfersFmt(n){
  return (Math.round(Number(n) * 10) / 10).toFixed(1).replace('.', ',');
}
function cijfersStats(list){
  var groups = {};
  (list || []).forEach(function(g){
    var key = String(g && g.subject || '').trim().toLowerCase();
    if (!key) return;
    if (!groups[key]) groups[key] = { name: String(g.subject).trim(), items: [] };
    groups[key].items.push(g);
  });
  var subjects = Object.keys(groups).map(function(k){
    var items = groups[k].items.slice().sort(function(a, b){ return (b.date || 0) - (a.date || 0); });
    var sum = 0, weight = 0;
    items.forEach(function(g){
      var w = Number(g.weight) || 1;
      sum += Number(g.grade) * w;
      weight += w;
    });
    return { name: groups[k].name, items: items, sum: sum, weight: weight, avg: weight ? sum / weight : 0, count: items.length };
  }).sort(function(a, b){ return a.name.localeCompare(b.name, 'nl'); });
  var totalSum = 0, totalWeight = 0;
  (list || []).forEach(function(g){
    var w = Number(g.weight) || 1;
    totalSum += Number(g.grade) * w;
    totalWeight += w;
  });
  return { subjects: subjects, avg: totalWeight ? totalSum / totalWeight : 0, count: (list || []).length };
}
function cijfersNeed(sub, target, newWeight){
  var w = Number(newWeight) || 1;
  var need = (target * (sub.weight + w) - sub.sum) / w;
  if (need > 10) return { ok: false, text: 'niet haalbaar' };
  if (need <= 1) return { ok: true, text: '1,0 of lager' };
  var rounded = Math.ceil(need * 10 - 0.000001) / 10;
  if (rounded > 10) return { ok: false, text: 'niet haalbaar' };
  return { ok: true, text: cijfersFmt(rounded) };
}

function cijfersPage(){
  shell(
    'VYNE / SCHOOL',
    'Cijfers',
    'Houd je cijfers per vak bij, zie je gemiddelde en wat je nog nodig hebt.',
    '<div id="cijfersMount"></div>'
  );
  cijfersRender();
}

function cijfersRender(){
  var mount = document.getElementById('cijfersMount');
  if (!mount) return;
  var list = cijfersList();
  var st = cijfersStats(list);

  var options = CIJFER_DEFAULT_SUBJECTS.slice();
  st.subjects.forEach(function(s){ if (options.indexOf(s.name) < 0) options.push(s.name); });

  var hero =
    '<div class="card cijfers-hero">' +
      '<div>' +
        '<div class="eyebrow">JOUW GEMIDDELDE</div>' +
        '<div class="cijfers-big">' + (st.count ? cijfersFmt(st.avg) : '–') + '</div>' +
        '<p class="cijfers-sub">' + (st.count ? st.count + ' cijfer' + (st.count === 1 ? '' : 's') + ' over ' + st.subjects.length + ' vak' + (st.subjects.length === 1 ? '' : 'ken') + ' · gewogen op weging' : 'Nog geen cijfers toegevoegd') + '</p>' +
      '</div>' +
      '<div class="cijfers-hero-ic">◈</div>' +
    '</div>';

  var form =
    '<div class="card cijfers-form-card">' +
      '<div class="eyebrow">CIJFER TOEVOEGEN</div>' +
      '<h3 class="cijfers-form-title">Nieuw cijfer</h3>' +
      '<div class="cijfers-form">' +
        '<label class="cijfers-field"><span>Vak</span><input class="input" id="cijferVak" list="cijferVakken" placeholder="Bijv. Wiskunde" autocomplete="off"></label>' +
        '<label class="cijfers-field cijfers-field-small"><span>Cijfer</span><input class="input" id="cijferWaarde" inputmode="decimal" placeholder="7,5" autocomplete="off"></label>' +
        '<label class="cijfers-field cijfers-field-small"><span>Weging</span><select class="input" id="cijferWeeg"><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option></select></label>' +
        '<label class="cijfers-field cijfers-field-wide"><span>Omschrijving (optioneel)</span><input class="input" id="cijferNote" placeholder="Bijv. SO hoofdstuk 3" autocomplete="off"></label>' +
      '</div>' +
      '<datalist id="cijferVakken">' + options.map(function(o){ return '<option value="' + cijfersEsc(o) + '"></option>'; }).join('') + '</datalist>' +
      '<div class="actions cijfers-form-actions"><button class="btn" id="cijferAdd">Cijfer opslaan</button></div>' +
      '<p class="muted cijfers-hint">Cijfer tussen 1,0 en 10,0. Weging staat standaard op 1×.</p>' +
    '</div>';

  var cards = '';
  if (!st.subjects.length){
    cards = '<div class="card cijfers-empty"><div class="eyebrow">NOG LEEG</div><p>Nog geen cijfers. Voeg hierboven je eerste cijfer toe.</p></div>';
  } else {
    cards = '<div class="cijfers-grid">' + st.subjects.map(function(s){
      var need7 = cijfersNeed(s, 7, 1);
      var need8 = cijfersNeed(s, 8, 1);
      var rows = s.items.map(function(g){
        var val = Number(g.grade);
        var tone = val >= 7 ? 'good' : (val >= 5.5 ? 'mid' : 'low');
        var dt = g.date ? new Date(g.date).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) : '';
        return '<li class="cijfer-row">' +
          '<span class="cijfer-pill ' + tone + '">' + cijfersFmt(val) + '</span>' +
          '<span class="cijfer-row-info"><b>' + cijfersEsc(g.note || 'Cijfer') + '</b><small>weging ' + (Number(g.weight) || 1) + '×' + (dt ? ' · ' + dt : '') + '</small></span>' +
          '<button type="button" class="cijfer-del" data-cijfer-del="' + cijfersEsc(g.id) + '" title="Cijfer verwijderen" aria-label="Cijfer verwijderen">×</button>' +
        '</li>';
      }).join('');
      return '<article class="card cijfer-vak">' +
        '<div class="cijfer-vak-head">' +
          '<div><h3>' + cijfersEsc(s.name) + '</h3><p>' + s.count + ' cijfer' + (s.count === 1 ? '' : 's') + ' · weging ' + s.weight + '×</p></div>' +
          '<div class="cijfer-vak-avg"><strong>' + cijfersFmt(s.avg) + '</strong><span>gemiddelde</span></div>' +
        '</div>' +
        '<ul class="cijfers-list">' + rows + '</ul>' +
        '<div class="cijfers-needs">' +
          '<div class="cijfer-need' + (need7.ok ? '' : ' off') + '"><span>Nodig voor 7</span><b>' + need7.text + '</b></div>' +
          '<div class="cijfer-need' + (need8.ok ? '' : ' off') + '"><span>Nodig voor 8</span><b>' + need8.text + '</b></div>' +
        '</div>' +
      '</article>';
    }).join('') + '</div>';
  }

  mount.innerHTML =
    hero + cijfersImportHTML() + form +
    '<p class="cijfers-explain">Nodig = het cijfer dat je moet halen op één volgende toets met weging 1× om gemiddeld op een 7 of 8 uit te komen.</p>' +
    cards;
  cijfersRenderPending();
}

function cijfersAdd(){
  var vakEl = document.getElementById('cijferVak');
  var valEl = document.getElementById('cijferWaarde');
  var weegEl = document.getElementById('cijferWeeg');
  var noteEl = document.getElementById('cijferNote');
  var subject = String(vakEl ? vakEl.value : '').trim();
  if (!subject){
    if (typeof notify === 'function') notify('Vul een vak in');
    if (vakEl) vakEl.focus();
    return;
  }
  var raw = String(valEl ? valEl.value : '').trim().replace(',', '.');
  var grade = Number(raw);
  if (!raw || !isFinite(grade) || grade < 1 || grade > 10){
    if (typeof notify === 'function') notify('Vul een cijfer tussen 1,0 en 10,0 in');
    if (valEl) valEl.focus();
    return;
  }
  grade = Math.round(grade * 10) / 10;
  var weight = Number(weegEl ? weegEl.value : 1) || 1;
  if (weight < 1 || weight > 4) weight = 1;
  var note = String(noteEl ? noteEl.value : '').trim();
  var list = cijfersList();
  var existing = null;
  list.forEach(function(g){
    if (!existing && String(g.subject || '').trim().toLowerCase() === subject.toLowerCase()) existing = String(g.subject).trim();
  });
  if (existing) subject = existing;
  list.push({
    id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    subject: subject,
    grade: grade,
    weight: weight,
    note: note,
    date: Date.now()
  });
  cijfersSave(list);
  if (valEl) valEl.value = '';
  if (noteEl) noteEl.value = '';
  cijfersRender();
  if (typeof notify === 'function') notify('Cijfer opgeslagen');
  var again = document.getElementById('cijferWaarde');
  if (again && window.innerWidth > 620){ try{ again.focus(); }catch(e){} }
}

function cijfersDelete(id){
  var list = cijfersList().filter(function(g){ return String(g.id) !== String(id); });
  cijfersSave(list);
  cijfersRender();
  if (typeof notify === 'function') notify('Cijfer verwijderd');
}


/* ============================================================
   Cijfers uit screenshot of filmpje (OCR in de browser)
   ============================================================ */

var cijferPending = [];
var cijferOcrBusy = false;

var CIJFER_SUBJECT_ALIASES = {
  'wiskunde a': 'Wiskunde A', 'wiskunde b': 'Wiskunde B', 'wiskunde c': 'Wiskunde C', 'wiskunde d': 'Wiskunde D', 'wiskunde': 'Wiskunde',
  'nederlands': 'Nederlands', 'engels': 'Engels', 'frans': 'Frans', 'duits': 'Duits', 'spaans': 'Spaans', 'chinees': 'Chinees',
  'biologie': 'Biologie', 'natuurkunde': 'Natuurkunde', 'scheikunde': 'Scheikunde', 'nask': 'NaSk', 'natuurkunde/scheikunde': 'NaSk',
  'geschiedenis': 'Geschiedenis', 'aardrijkskunde': 'Aardrijkskunde', 'economie': 'Economie', 'bedrijfseconomie': 'Bedrijfseconomie',
  'maatschappijleer': 'Maatschappijleer', 'maatschappijwetenschappen': 'Maatschappijwetenschappen', 'levensbeschouwing': 'Levensbeschouwing',
  'godsdienst': 'Godsdienst', 'kunst': 'Kunst', 'tekenen': 'Tekenen', 'muziek': 'Muziek', 'drama': 'Drama',
  'lichamelijke opvoeding': 'LO', 'bewegingsonderwijs': 'LO', 'informatica': 'Informatica', 'filosofie': 'Filosofie',
  'latijn': 'Latijn', 'grieks': 'Grieks', 'nlt': 'NLT', 'm&o': 'M&O', 'management en organisatie': 'M&O'
};

var CIJFER_NOISE = /\b(gemiddelde|gemiddeld|rapport|overzicht|cijferlijst|cijfers|resultaat|resultaten|totaal|weging|omschrijving|datum|docent|afgerond|periode|schooljaar|kwartaal|week|maand|jaar|vak|vakken|kies|selecteer|filter|zoek|print|download|terug|magister|agenda|rooster|studiewijzer|bronnen|opdrachten|inleveren|home|profiel|instellingen)\b/i;

function cijferNormalizeLine(s){
  return String(s || '').replace(/[|¦]/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}
function cijferEscapeRe(s){
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function cijferFindSubject(line){
  var low = cijferNormalizeLine(line).toLowerCase();
  var names = Object.keys(CIJFER_SUBJECT_ALIASES).sort(function(a, b){ return b.length - a.length; });
  for (var n = 0; n < names.length; n++){
    var name = names[n], from = 0, idx;
    while ((idx = low.indexOf(name, from)) >= 0){
      var before = idx === 0 ? ' ' : low.charAt(idx - 1);
      var after = idx + name.length >= low.length ? ' ' : low.charAt(idx + name.length);
      if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)){
        return { name: CIJFER_SUBJECT_ALIASES[name], index: idx };
      }
      from = idx + name.length;
    }
  }
  return null;
}
function cijferGradeTokens(line){
  var re = /(^|[^0-9A-Za-z.,:\/\-\u2013])(10(?:[.,]0)?|[1-9](?:[.,]\d)?)(?!\d)(?![.,]\d)(?![A-Za-z×%])(?![:\-\u2013\/])/g;
  var out = [], m;
  while ((m = re.exec(line))){
    var raw = m[2];
    var val = Number(raw.replace(',', '.'));
    if (val >= 1 && val <= 10) out.push({ value: Math.round(val * 10) / 10, raw: raw, index: m.index + m[1].length });
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}
function cijferWeightFrom(line){
  var m = line.match(/(?:weging|gew\.?|weegt)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*(?:x|×)?/i);
  if (m){
    var w = Number(m[1].replace(',', '.'));
    if (w >= 1 && w <= 4) return w;
  }
  m = line.match(/\b([1-4](?:[.,]\d{1,2})?)\s*(?:x|×)(?![A-Za-z0-9])/i);
  if (m){
    var w2 = Number(m[1].replace(',', '.'));
    if (w2 >= 1 && w2 <= 4) return w2;
  }
  return 0;
}
function cijferStripWeight(line){
  return line
    .replace(/(?:weging|gew\.?|weegt)\s*[:\-]?\s*\d+(?:[.,]\d+)?\s*(?:x|×)?/ig, ' ')
    .replace(/\b[1-4](?:[.,]\d{1,2})?\s*(?:x|×)(?![A-Za-z0-9])/ig, ' ');
}
function cijferInferWeight(line, token){
  var after = line.slice(token.index + token.raw.length);
  var m = after.match(/^\s*(?:weging\s*)?([1-4])(?:[.,]0{1,2})?(?:\s*[x×])?(?=\s|$)/i);
  if (!m) return 0;
  var w = Number(m[1]);
  return w >= 1 && w <= 4 ? w : 0;
}
function cijferNoteFromLine(line, token, subject){
  var rest = line.slice(0, token.index) + ' ' + line.slice(token.index + token.raw.length);
  if (subject) rest = rest.replace(new RegExp(cijferEscapeRe(subject), 'ig'), ' ');
  rest = rest
    .replace(/(?:weging|gew\.?|weegt)\s*[:\-]?\s*\d+(?:[.,]\d+)?\s*(?:x|×)?/ig, ' ')
    .replace(/\b[1-4](?:[.,]\d{1,2})?\s*(?:x|×)(?![A-Za-z0-9])/ig, ' ')
    .replace(/\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, ' ')
    .replace(/\b\d{1,2}\s+(?:jan|feb|mrt|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*\.?\s*\d{0,4}\b/ig, ' ')
    .replace(/^\s*\d+(?:[.,]\d+)?(?:\s*[x×])?\s+/,' ')
    .replace(/\b(cijfer|datum|omschrijving|weging)\b/ig, ' ')
    .replace(/^[\s:;,\-–|]+|[\s:;,\-–|]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (rest.length > 60) rest = rest.slice(0, 57).trim() + '...';
  return rest;
}
function cijfersDedupe(items, loose){
  var out = [], seen = {};
  (items || []).forEach(function(it){
    var subject = String(it.subject || '').trim();
    var grade = Number(it.grade);
    if (!subject || !isFinite(grade)) return;
    var note = String(it.note || '').trim();
    var weight = Number(it.weight) || 1;
    var key = subject.toLowerCase() + '|' + cijfersFmt(grade) + '|' + (loose ? '' : note.toLowerCase());
    var ex = seen[key];
    if (ex){
      if (note.length > String(ex.note || '').length) ex.note = note;
      if ((!ex.weight || ex.weight === 1) && weight !== 1) ex.weight = weight;
    } else {
      var copy = { subject: subject, grade: Math.round(grade * 10) / 10, weight: weight, note: note };
      seen[key] = copy;
      out.push(copy);
    }
  });
  return out;
}
function cijfersParseOcr(text){
  var lines = String(text || '').split(/\r?\n/).map(cijferNormalizeLine).filter(function(l){ return l.length > 0; });
  var out = [], current = '';
  lines.forEach(function(line){
    var weightHint = cijferWeightFrom(line);
    var cleaned = cijferStripWeight(line);
    var subj = cijferFindSubject(cleaned);
    var tokens = cijferGradeTokens(cleaned);
    if (subj){
      current = subj.name;
      if (!tokens.length) return;
      var pick = null, best = 1e9;
      tokens.forEach(function(tk){
        var d = Math.abs(tk.index - subj.index);
        if (d < best){ best = d; pick = tk; }
      });
      if (!pick) return;
      var w = weightHint || cijferInferWeight(cleaned, pick) || 1;
      out.push({ subject: subj.name, grade: pick.value, weight: w, note: cijferNoteFromLine(cleaned, pick, subj.name) });
      return;
    }
    if (!current) return;
    if (CIJFER_NOISE.test(line)) return;
    if (!tokens.length) return;
    var dec = null;
    for (var i = 0; i < tokens.length; i++){
      if (/[.,]/.test(tokens[i].raw)){ dec = tokens[i]; break; }
    }
    var pick2 = dec || tokens[0];
    var w2 = weightHint || cijferInferWeight(cleaned, pick2) || 1;
    out.push({ subject: current, grade: pick2.value, weight: w2, note: cijferNoteFromLine(cleaned, pick2, current) });
  });
  return cijfersDedupe(out, false);
}

function cijfersImportHTML(){
  return '<div class="card cijfers-import-card">' +
    '<div class="cijfers-import-head">' +
      '<div><div class="eyebrow">SNEL TOEVOEGEN</div><h3 class="cijfers-form-title">Uit screenshot of filmpje</h3></div>' +
      '<div class="cijfers-import-ic">⇧</div>' +
    '</div>' +
    '<p class="cijfers-import-text">Upload een screenshot of schermopname van je Magister-cijfers. VYNE leest de vakken en cijfers en zet ze klaar. Jij checkt ze hieronder nog even.</p>' +
    '<div class="cijfers-import-btns">' +
      '<button type="button" class="btn" id="cijferShotBtn">Screenshot kiezen</button>' +
      '<button type="button" class="btn secondary" id="cijferVidBtn">Filmpje kiezen</button>' +
    '</div>' +
    '<input id="cijferShotInput" type="file" accept="image/*" style="display:none">' +
    '<input id="cijferVidInput" type="file" accept="video/*" style="display:none">' +
    '<p class="cijfers-ocr-status" id="cijferOcrStatus"></p>' +
    '<div id="cijferImportPreview"></div>' +
  '</div>';
}
function cijfersSetStatus(msg){
  var el = document.getElementById('cijferOcrStatus');
  if (el){ el.textContent = msg || ''; el.style.display = msg ? 'block' : 'none'; }
}
function cijfersRenderPending(){
  var box = document.getElementById('cijferImportPreview');
  if (!box) return;
  if (!cijferPending.length){ box.innerHTML = ''; return; }
  var rows = cijferPending.map(function(p, i){
    var opts = '';
    for (var w = 1; w <= 4; w++) opts += '<option value="' + w + '"' + (Number(p.weight) === w ? ' selected' : '') + '>' + w + '×</option>';
    return '<div class="cijfers-pending-row" data-pending-row="' + i + '">' +
      '<label class="cijfers-pcheck" title="Toch niet toevoegen"><input type="checkbox" data-pending-check checked><span></span></label>' +
      '<label class="cijfers-pfield pf-subject"><small>Vak</small><input class="input" data-pending-subject value="' + cijfersEsc(p.subject) + '"></label>' +
      '<label class="cijfers-pfield pf-grade"><small>Cijfer</small><input class="input" data-pending-grade inputmode="decimal" value="' + cijfersEsc(cijfersFmt(p.grade)) + '"></label>' +
      '<label class="cijfers-pfield pf-weight"><small>Weging</small><select class="input" data-pending-weight>' + opts + '</select></label>' +
      '<label class="cijfers-pfield pf-note"><small>Omschrijving</small><input class="input" data-pending-note value="' + cijfersEsc(p.note || '') + '" placeholder="Mag leeg"></label>' +
      '<button type="button" class="cijfer-del cijfers-pdel" data-pending-del="' + i + '" title="Verwijderen" aria-label="Verwijderen">×</button>' +
    '</div>';
  }).join('');
  box.innerHTML = '<div class="cijfers-pending">' +
    '<div class="cijfers-pending-head"><strong>' + cijferPending.length + ' cijfer' + (cijferPending.length === 1 ? '' : 's') + ' gevonden</strong><span>Check ze even en pas aan waar nodig.</span></div>' +
    rows +
    '<div class="cijfers-pending-actions"><button type="button" class="btn" id="cijferImportAdd">Cijfers toevoegen</button><button type="button" class="btn ghost" id="cijferImportClear">Wissen</button></div>' +
  '</div>';
}
function cijfersImportPending(){
  var rows = document.querySelectorAll('[data-pending-row]');
  if (!rows.length) return;
  var existing = cijfersList();
  var added = 0, skipped = 0, invalid = 0;
  rows.forEach(function(row){
    var check = row.querySelector('[data-pending-check]');
    if (check && !check.checked) return;
    var subject = String((row.querySelector('[data-pending-subject]') || {}).value || '').trim();
    var raw = String((row.querySelector('[data-pending-grade]') || {}).value || '').trim().replace(',', '.');
    var grade = Number(raw);
    if (!subject || !raw || !isFinite(grade) || grade < 1 || grade > 10){ invalid++; return; }
    grade = Math.round(grade * 10) / 10;
    var weight = Number((row.querySelector('[data-pending-weight]') || {}).value || 1) || 1;
    if (weight < 1 || weight > 4) weight = 1;
    var note = String((row.querySelector('[data-pending-note]') || {}).value || '').trim().slice(0, 80);
    var canonical = subject;
    existing.forEach(function(g){
      if (String(g.subject || '').trim().toLowerCase() === subject.toLowerCase()) canonical = String(g.subject).trim();
    });
    var dup = existing.some(function(g){
      return String(g.subject || '').trim().toLowerCase() === canonical.toLowerCase() &&
        Math.abs(Number(g.grade) - grade) < 0.001 &&
        (Number(g.weight) || 1) === weight &&
        String(g.note || '').trim().toLowerCase() === note.toLowerCase();
    });
    if (dup){ skipped++; return; }
    existing.push({
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      subject: canonical, grade: grade, weight: weight, note: note, date: Date.now()
    });
    added++;
  });
  if (added){
    cijfersSave(existing);
    cijferPending = [];
    cijfersRender();
    if (typeof notify === 'function') notify(added + ' cijfer' + (added === 1 ? '' : 's') + ' toegevoegd' + (skipped ? ' · ' + skipped + ' stond' + (skipped === 1 ? '' : 'en') + ' er al' : ''));
  } else if (skipped){
    cijferPending = [];
    cijfersRender();
    if (typeof notify === 'function') notify('Deze cijfers stonden er al');
  } else if (invalid){
    if (typeof notify === 'function') notify('Check de cijfers: vul een vak en cijfer tussen 1,0 en 10,0 in');
  }
}

function cijfersScanImage(file){
  cijfersSetStatus('Screenshot openen...');
  return agendaPrepImage(file).then(function(canvas){
    cijfersSetStatus('Screenshot lezen... dit duurt ongeveer 10 seconden');
    return agendaLoadTess().then(function(T){
      return T.createWorker('nld').then(function(worker){
        return worker.recognize(canvas).then(function(out){
          try { worker.terminate(); } catch (e) {}
          return cijfersParseOcr(out && out.data && out.data.text);
        }, function(err){
          try { worker.terminate(); } catch (e) {}
          throw err;
        });
      });
    });
  });
}
function cijfersScanVideo(file){
  cijfersSetStatus('Filmpje openen...');
  return agendaVideoFrames(file, 10).then(function(frames){
    if (!frames || !frames.length) throw new Error('Geen frames');
    return agendaLoadTess().then(function(T){
      return T.createWorker('nld').then(function(worker){
        var all = [];
        var step = function(i){
          if (i >= frames.length){
            try { worker.terminate(); } catch (e) {}
            return cijfersDedupe(all, true);
          }
          cijfersSetStatus('Filmpje lezen... frame ' + (i + 1) + ' van ' + frames.length);
          return worker.recognize(frames[i]).then(function(out){
            var found = cijfersParseOcr(out && out.data && out.data.text);
            found.forEach(function(it){ all.push(it); });
            return step(i + 1);
          }, function(err){
            try { worker.terminate(); } catch (e) {}
            throw err;
          });
        };
        return step(0);
      });
    });
  });
}
function cijfersScanFile(file, isVideo){
  if (cijferOcrBusy){
    if (typeof notify === 'function') notify('Rustig, ik ben nog bezig met lezen');
    return;
  }
  cijferOcrBusy = true;
  cijferPending = [];
  cijfersRenderPending();
  cijfersSetStatus(isVideo ? 'Filmpje openen...' : 'Screenshot openen...');
  var job = isVideo ? cijfersScanVideo(file) : cijfersScanImage(file);
  job.then(function(found){
    cijferOcrBusy = false;
    cijferPending = found || [];
    cijfersRenderPending();
    if (!cijferPending.length){
      cijfersSetStatus('Geen cijfers herkend. Maak een scherpere screenshot of film rustig van boven naar beneden.');
    } else {
      cijfersSetStatus('');
      if (typeof notify === 'function') notify(cijferPending.length + ' cijfer' + (cijferPending.length === 1 ? '' : 's') + ' herkend — check ze even');
    }
  }).catch(function(err){
    cijferOcrBusy = false;
    cijfersSetStatus('Uitlezen mislukt: ' + (err && err.message ? err.message : 'onbekend') + '. Vul ze dan hieronder met de hand in.');
  });
}

document.addEventListener('click', function(e){
  var t = e.target;
  if (!t) return;
  var add = t.closest && t.closest('#cijferAdd');
  if (add){ cijfersAdd(); return; }
  var shot = t.closest && t.closest('#cijferShotBtn');
  if (shot){ var si = document.getElementById('cijferShotInput'); if (si) si.click(); return; }
  var vid = t.closest && t.closest('#cijferVidBtn');
  if (vid){ var vi = document.getElementById('cijferVidInput'); if (vi) vi.click(); return; }
  var imp = t.closest && t.closest('#cijferImportAdd');
  if (imp){ cijfersImportPending(); return; }
  var clr = t.closest && t.closest('#cijferImportClear');
  if (clr){ cijferPending = []; cijfersRenderPending(); cijfersSetStatus(''); return; }
  var pdel = t.closest && t.closest('[data-pending-del]');
  if (pdel){ var pi = Number(pdel.dataset.pendingDel); if (pi >= 0){ cijferPending.splice(pi, 1); cijfersRenderPending(); } return; }
  var del = t.closest && t.closest('[data-cijfer-del]');
  if (del){ cijfersDelete(del.dataset.cijferDel); return; }
});
document.addEventListener('change', function(e){
  var el = e.target;
  if (!el) return;
  if (el.id === 'cijferShotInput'){
    var f = el.files && el.files[0];
    el.value = '';
    if (f) cijfersScanFile(f, false);
    return;
  }
  if (el.id === 'cijferVidInput'){
    var f2 = el.files && el.files[0];
    el.value = '';
    if (f2) cijfersScanFile(f2, true);
  }
});
document.addEventListener('keydown', function(e){
  if (e.key !== 'Enter') return;
  var id = e.target && e.target.id;
  if (id === 'cijferVak' || id === 'cijferWaarde' || id === 'cijferNote' || id === 'cijferWeeg'){
    e.preventDefault();
    cijfersAdd();
  }
});
