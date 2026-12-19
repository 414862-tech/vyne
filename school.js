/* ============================================================
   VYNE SCHOOL - rooster en cijfers op een plek
   ============================================================ */

var schoolTab = '';
var schoolTick = null;

function schoolSavedTab(){
  try {
    var t = localStorage.getItem('vyne_school_tab');
    if (t === 'cijfers' || t === 'rooster') return t;
  } catch (e) {}
  return 'rooster';
}
function schoolRememberTab(tab){
  try { localStorage.setItem('vyne_school_tab', tab); } catch (e) {}
}

function schoolPage(tab){
  if (tab === 'rooster' || tab === 'cijfers') schoolTab = tab;
  else if (schoolTab !== 'rooster' && schoolTab !== 'cijfers') schoolTab = schoolSavedTab();
  schoolRememberTab(schoolTab);

  var rb = '<button type="button" class="school-tab' + (schoolTab === 'rooster' ? ' active' : '') + '" data-school-tab="rooster" role="tab" aria-selected="' + (schoolTab === 'rooster' ? 'true' : 'false') + '"><span>◷</span> Rooster</button>';
  var cb = '<button type="button" class="school-tab' + (schoolTab === 'cijfers' ? ' active' : '') + '" data-school-tab="cijfers" role="tab" aria-selected="' + (schoolTab === 'cijfers' ? 'true' : 'false') + '"><span>◈</span> Cijfers</button>';

  shell(
    'VYNE / SCHOOL',
    'School',
    'Je rooster en cijfers op één plek.',
    '<div class="school-tabs" role="tablist" aria-label="School">' + rb + cb + '</div>' +
    '<div id="schoolPaneRooster" class="school-pane"><div id="agendaMount"></div></div>' +
    '<div id="schoolPaneCijfers" class="school-pane"><div id="cijfersMount"></div></div>'
  );

  schoolRender();
  schoolStartTick();
}

function schoolRender(){
  var rp = document.getElementById('schoolPaneRooster');
  var cp = document.getElementById('schoolPaneCijfers');
  if (!rp || !cp) return;

  rp.style.display = schoolTab === 'rooster' ? '' : 'none';
  cp.style.display = schoolTab === 'cijfers' ? '' : 'none';

  document.querySelectorAll('[data-school-tab]').forEach(function(b){
    var on = b.dataset.schoolTab === schoolTab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });

  if (schoolTab === 'rooster'){
    try { if (!agendaDay) agendaDay = agendaToday() || 'ma'; } catch (e) {}
    if (typeof agendaRender === 'function') agendaRender();
  } else {
    if (typeof cijfersRender === 'function') cijfersRender();
  }
}

function schoolStartTick(){
  clearInterval(schoolTick);
  schoolTick = setInterval(function(){
    if (current !== 'school' || !document.getElementById('agendaMount')){
      clearInterval(schoolTick);
      schoolTick = null;
      return;
    }
    if (schoolTab !== 'rooster') return;
    var a = document.activeElement;
    if (a && a.closest && a.closest('#agendaMount') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    if (typeof agendaRender === 'function') agendaRender();
  }, 30000);
}

document.addEventListener('click', function(e){
  var b = e.target && e.target.closest && e.target.closest('[data-school-tab]');
  if (!b) return;
  var t = b.dataset.schoolTab === 'cijfers' ? 'cijfers' : 'rooster';
  schoolTab = t;
  schoolRememberTab(schoolTab);
  schoolRender();
});
