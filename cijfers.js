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
    hero + form +
    '<p class="cijfers-explain">Nodig = het cijfer dat je moet halen op één volgende toets met weging 1× om gemiddeld op een 7 of 8 uit te komen.</p>' +
    cards;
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

document.addEventListener('click', function(e){
  var t = e.target;
  if (!t) return;
  var add = t.closest && t.closest('#cijferAdd');
  if (add){ cijfersAdd(); return; }
  var del = t.closest && t.closest('[data-cijfer-del]');
  if (del){ cijfersDelete(del.dataset.cijferDel); return; }
});
document.addEventListener('keydown', function(e){
  if (e.key !== 'Enter') return;
  var id = e.target && e.target.id;
  if (id === 'cijferVak' || id === 'cijferWaarde' || id === 'cijferNote' || id === 'cijferWeeg'){
    e.preventDefault();
    cijfersAdd();
  }
});
