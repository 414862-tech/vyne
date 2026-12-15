/* ============================================================
   VYNE MUSIC — echte embeds van Spotify en YouTube
   ============================================================ */

function parseMusicLink(url){
  const u = String(url || '').trim();
  if(!u) return null;

  let m = u.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|artist)\/([a-zA-Z0-9]+)/);
  if(m){
    return {
      kind: 'spotify',
      type: m[1],
      id: m[2],
      embed: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2],
      label: 'Spotify ' + m[1]
    };
  }

  m = u.match(/spotify:(track|album|playlist|artist):([a-zA-Z0-9]+)/);
  if(m){
    return {
      kind: 'spotify',
      type: m[1],
      id: m[2],
      embed: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2],
      label: 'Spotify ' + m[1]
    };
  }

  m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{6,})/);
  if(m){
    return {
      kind: 'youtube',
      type: 'video',
      id: m[1],
      embed: 'https://www.youtube.com/embed/' + m[1],
      label: 'YouTube video'
    };
  }

  m = u.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if(m && u.includes('youtube')){
    return {
      kind: 'youtube',
      type: 'playlist',
      id: m[1],
      embed: 'https://www.youtube.com/embed/videoseries?list=' + m[1],
      label: 'YouTube playlist'
    };
  }

  return null;
}

function musicLibrary(){
  return saved('musicLibrary', []);
}

function saveMusic(url){
  const parsed = parseMusicLink(url);

  if(!parsed){
    notify('Plak een Spotify- of YouTube-link');
    return;
  }

  const list = musicLibrary();
  const id = parsed.embed.replace(/[^a-zA-Z0-9]/g, '');

  if(list.some(x => x.id === id)){
    notify('Deze staat er al');
    return;
  }

  list.unshift({
    id,
    title: parsed.label + ' · ' + parsed.id.slice(0, 8),
    embed: parsed.embed,
    kind: parsed.kind,
    added: new Date().toISOString()
  });

  store('musicLibrary', list.slice(0, 30));
  notify('Toegevoegd aan je music');
  render('music');
}

function removeMusic(id){
  store('musicLibrary', musicLibrary().filter(x => x.id !== id));
  render('music');
}

function renderMusic(){
  const list = musicLibrary();

  shell(
    'VYNE / MUSIC',
    'Music',
    'Plak een Spotify- of YouTube-link en speel hem hier af.',
    `<div class="card">
      <div class="row">
        <input class="input" id="musicUrl" placeholder="https://open.spotify.com/playlist/... of https://youtu.be/...">
        <button class="btn" id="addMusic" style="flex:0 0 auto">Add</button>
      </div>
      <p class="muted" style="margin-top:10px">
        Werkt met Spotify playlists, albums en tracks, en met YouTube video's en playlists.
      </p>
    </div>

    ${list.length ? list.map(track => `
      <div class="card" style="margin-top:16px">
        <div class="row">
          <div class="eyebrow" style="flex:1">${esc(track.kind.toUpperCase())}</div>
          <button class="btn secondary" data-remove-music="${esc(track.id)}" style="flex:0 0 auto">Remove</button>
        </div>
        <h2 style="margin:8px 0 12px">${esc(track.title)}</h2>
        <iframe
          src="${esc(track.embed)}"
          width="100%"
          height="${track.kind === 'spotify' ? 152 : 240}"
          style="border:0;border-radius:14px;background:#0c1d2b"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>`).join('') : '<div class="card" style="margin-top:16px"><div class="empty">Nog niks toegevoegd. Plak je eerste link.</div></div>'}
    `
  );
}

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if(!t) return;

  if(t.closest('#addMusic')){
    saveMusic(document.getElementById('musicUrl')?.value);
    return;
  }

  const rm = t.closest('[data-remove-music]');
  if(rm) removeMusic(rm.dataset.removeMusic);
});

document.addEventListener('keydown', e => {
  if(e.key === 'Enter' && e.target?.id === 'musicUrl'){
    saveMusic(e.target.value);
  }
});
