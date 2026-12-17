/* ============================================================
   VYNE ACHIEVEMENTS - badges die je verdient met spelen en leren
   ============================================================ */

const ACH_LIST = [
  { id: 'first',   name: 'Eerste stap',    desc: 'Speel je eerste game',            icon: '\u25b6' },
  { id: 'gamer',   name: 'Gamer',          desc: 'Speel 5 games',                   icon: '\u25c8' },
  { id: 'allround',name: 'Allrounder',     desc: 'Speel 5 verschillende games',     icon: '\u2731' },
  { id: 'dash50',  name: 'Dasher',         desc: 'Haal 50 in VYNE Dash',            icon: '\u25c7' },
  { id: 'racer',   name: 'Snelwegkoning',  desc: 'Haal 30 in VYNE Racing',          icon: '\u2691' },
  { id: 'astro',   name: 'Astronaut',      desc: 'Haal 30 in Astro Run',            icon: '\u2726' },
  { id: 'pixel',   name: 'Pixelheld',      desc: 'Pak 15 gems in Pixel Quest',      icon: '\u25a3' },
  { id: 'study',   name: 'Studiebaas',     desc: '50 kaarten goed in Study',        icon: '\u25a4' },
  { id: 'founder', name: 'Founder',        desc: 'Jij bouwt VYNE',                  icon: '\u2605' }
];

function achDefault(){
  return { unlocked: {}, games: 0, played: [], study: 0 };
}

function achState(){
  let st = null;
  try { st = saved('achievements', null); } catch(e){ st = null; }
  if (!st || typeof st !== 'object') st = achDefault();
  if (!st.unlocked) st.unlocked = {};
  if (!st.played || !st.played.length) st.played = [];
  if (typeof st.games !== 'number') st.games = 0;
  if (typeof st.study !== 'number') st.study = 0;
  return st;
}

function achSave(st){
  try { store('achievements', st); } catch(e){}
}

function achGrant(id, st){
  const meta = ACH_LIST.filter(function(a){ return a.id === id; })[0];
  if (!meta) return false;
  if (st.unlocked[id]) return false;
  st.unlocked[id] = Date.now();
  achSave(st);
  if (typeof notify === 'function') notify('Badge vrijgespeeld: ' + meta.name);
  return true;
}

function achOnScore(game, score){
  const st = achState();
  st.games += 1;
  const g = String(game || '');
  if (st.played.indexOf(g) === -1) st.played.push(g);
  achSave(st);

  if (st.games >= 1) achGrant('first', st);
  if (st.games >= 5) achGrant('gamer', st);
  if (st.played.length >= 5) achGrant('allround', st);

  const s = Number(score) || 0;
  if (g === 'VYNE Dash' && s >= 50) achGrant('dash50', st);
  if (g === 'VYNE Racing' && s >= 30) achGrant('racer', st);
  if (g === 'Astro Run' && s >= 30) achGrant('astro', st);
  if (g === 'Pixel Quest' && s >= 15) achGrant('pixel', st);
}

function achOnStudy(){
  const st = achState();
  st.study += 1;
  achSave(st);
  if (st.study >= 50) achGrant('study', st);
}

function achCheckFounder(){
  try {
    if (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.role === 'founder'){
      const st = achState();
      achGrant('founder', st);
      return true;
    }
  } catch(e){}
  return false;
}

function achSectionHTML(){
  const st = achState();
  const done = Object.keys(st.unlocked).length;
  const cards = ACH_LIST.map(function(a){
    const on = !!st.unlocked[a.id];
    return '<div class="ach' + (on ? ' on' : '') + '">' +
      '<div class="ach-icon">' + a.icon + '</div>' +
      '<div class="ach-body"><strong>' + a.name + '</strong><small>' + a.desc + '</small></div>' +
      '<span class="ach-state">' + (on ? 'Vrij' : 'Locked') + '</span>' +
    '</div>';
  }).join('');

  return '<h3 class="section-title">Badges</h3>' +
    '<p class="muted" style="font-size:12px;margin:-6px 0 14px">' + done + ' van ' + ACH_LIST.length + ' vrijgespeeld \u00b7 ' + st.games + ' games gespeeld</p>' +
    '<div class="ach-grid">' + cards + '</div>';
}

/* score-hook: elke game die record() aanroept, telt mee */
(function(){
  try {
    if (typeof window.record === 'function' && !window.record.__vyneAch){
      const orig = window.record;
      const wrapped = function(game, score){
        const out = orig.apply(this, arguments);
        try { achOnScore(game, score); } catch(e){}
        return out;
      };
      wrapped.__vyneAch = true;
      window.record = wrapped;
    }
  } catch(e){}
})();

(function(){
  let tries = 0;
  const t = setInterval(function(){
    tries += 1;
    if (achCheckFounder() || tries > 20) clearInterval(t);
  }, 1500);
})();

document.addEventListener('visibilitychange', function(){
  if (!document.hidden) achCheckFounder();
});
