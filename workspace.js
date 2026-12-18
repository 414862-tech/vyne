/* ============================================================
   VYNE workspace modules - Dropzone, Files, Spaces, Command Center
   v3: previews, filters, space-hubs met bestanden en taken,
   quick actions en toetsenbordnavigatie.
   ============================================================ */
(function(){
  var MAX_FILE = 380*1024;
  var MAX_TOTAL = 2600*1024;
  var EMOJIS = ['📚','🏫','🎯','🎮','💼','🧠','🎨','⚽','🏠','🔬','🎵','🚀'];

  function esc(s){
    return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function fmtSize(n){
    n=Number(n)||0;
    if(n<1024) return n+' B';
    if(n<1024*1024) return Math.round(n/1024)+' KB';
    return (n/1048576).toFixed(1)+' MB';
  }
  function fmtDate(t){
    try{ return new Date(t).toLocaleDateString('nl-NL',{day:'numeric',month:'short'}); }catch(e){ return ''; }
  }
  function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
  function getFiles(){ return saved('files',[]) || []; }
  function setFiles(a){ store('files',a); }
  function getSpaces(){ return saved('spaces',[]) || []; }
  function setSpaces(a){ store('spaces',a); }
  function getTasks(){ return saved('tasks',[]) || []; }
  function setTasks(a){ store('tasks',a); }
  function totalSize(a){ return a.reduce(function(s,f){ return s+(Number(f.size)||0); },0); }
  function spaceById(id){ return getSpaces().filter(function(x){ return x.id===id; })[0] || null; }

  function kindOf(f){
    var t=String(f.type||'').toLowerCase();
    if(t.indexOf('image/')===0) return 'image';
    if(t.indexOf('audio/')===0) return 'audio';
    if(t.indexOf('video/')===0) return 'video';
    if(t.indexOf('pdf')>=0) return 'pdf';
    if(t.indexOf('text/')===0 || /\.(txt|md|csv|json|js|css|html?|log|xml|yml|yaml)$/.test(String(f.name||'').toLowerCase())) return 'text';
    return 'other';
  }
  var KIND_LABEL={image:'Afbeelding',audio:'Audio',video:'Video',pdf:'PDF',text:'Tekst',other:'Bestand'};
  var KIND_ICON={audio:'♫',video:'▶',pdf:'PDF',text:'TXT',other:'▪'};

  function thumb(f){
    var k=kindOf(f);
    if(k==='image') return '<img src="'+(f.data||'')+'" alt="" style="width:100%;height:100%;object-fit:cover">';
    return '<span style="font-size:'+(k==='pdf'?'11px':'24px')+';font-weight:800;letter-spacing:.5px;color:#8fb3c9">'+(KIND_ICON[k]||'▪')+'</span>';
  }

  function fileText(f){
    try{
      var d=String(f.data||''); var i=d.indexOf(',');
      if(i<0) return '';
      var meta=d.slice(0,i), body=d.slice(i+1);
      if(meta.indexOf(';base64')>=0){
        var bin=atob(body);
        if(typeof TextDecoder!=='undefined'){
          var bytes=new Uint8Array(bin.length);
          for(var k=0;k<bin.length;k++) bytes[k]=bin.charCodeAt(k);
          return new TextDecoder('utf-8').decode(bytes);
        }
        return bin;
      }
      return decodeURIComponent(body);
    }catch(e){ return ''; }
  }

  function fileRow(f){
    var sp=spaceById(f.spaceId);
    return '<div class="card" style="display:flex;gap:12px;align-items:center;padding:12px">'+
      '<div data-ws-open="'+esc(f.id)+'" style="width:52px;height:52px;flex:0 0 52px;border-radius:12px;overflow:hidden;background:#0c1e30;display:flex;align-items:center;justify-content:center;border:1px solid #1d3a52;cursor:pointer">'+thumb(f)+'</div>'+
      '<div data-ws-open="'+esc(f.id)+'" style="flex:1;min-width:0;cursor:pointer">'+
        '<div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(f.name)+'</div>'+
        '<div class="muted" style="font-size:12px">'+KIND_LABEL[kindOf(f)]+' · '+fmtSize(f.size)+' · '+fmtDate(f.at)+(sp?' · '+esc(sp.name):'')+'</div>'+
      '</div>'+
      '<a class="btn secondary" style="padding:8px 12px" href="'+(f.data||'#')+'" download="'+esc(f.name)+'">Download</a>'+
      '<button class="btn ghost" style="padding:8px 12px" data-ws-ren="'+esc(f.id)+'" title="Naam wijzigen">✎</button>'+
      '<button class="btn ghost" style="padding:8px 12px" data-ws-del="'+esc(f.id)+'" title="Verwijderen">✕</button>'+
    '</div>';
  }

  /* ---------- Files state ---------- */

  var wsQuery='', wsSort='new', wsKind='all', wsSpace='all', wsPreviewId=null;

  function filteredFiles(){
    var a=getFiles().slice();
    var q=(wsQuery||'').toLowerCase().trim();
    if(q) a=a.filter(function(f){ return String(f.name||'').toLowerCase().indexOf(q)>=0; });
    if(wsKind && wsKind!=='all') a=a.filter(function(f){ return kindOf(f)===wsKind; });
    if(wsSpace && wsSpace!=='all'){
      if(wsSpace==='none') a=a.filter(function(f){ return !f.spaceId; });
      else a=a.filter(function(f){ return f.spaceId===wsSpace; });
    }
    if(wsSort==='name') a.sort(function(x,y){ return String(x.name).localeCompare(String(y.name)); });
    else if(wsSort==='size') a.sort(function(x,y){ return (Number(y.size)||0)-(Number(x.size)||0); });
    else a.sort(function(x,y){ return (Number(y.at)||0)-(Number(x.at)||0); });
    return a;
  }

  function renderList(el,limit){
    var all=getFiles(), a=filteredFiles();
    if(limit) a=a.slice(0,limit);
    if(!a.length){
      var filtered=(wsQuery||'').trim() || wsKind!=='all' || wsSpace!=='all';
      el.innerHTML=all.length?'<div class="empty">Geen bestanden die passen bij je filter.</div>':'<div class="empty">Nog geen bestanden. Sleep er een hierboven of klik op Uploaden.</div>';
      return;
    }
    el.innerHTML=a.map(fileRow).join('');
  }

  /* ---------- Uploaden ---------- */

  var dzResults=[];

  function paintResults(out){
    if(!out) return;
    if(!dzResults.length){ out.innerHTML=''; return; }
    out.innerHTML='<div class="eyebrow" style="margin-bottom:6px">UPLOAD</div>'+dzResults.map(function(r){
      var col = r.state==='opgeslagen' ? '#76e3c0' : (r.state==='laden...' ? '#e8c877' : '#e07a7a');
      return '<div class="feature-row" style="padding:8px 0"><div style="min-width:0"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(r.name)+'</strong><small>'+esc(r.note||'')+'</small></div><span class="pill" style="color:'+col+';white-space:nowrap">'+esc(r.state)+'</span></div>';
    }).join('');
  }

  function handleFiles(list,out,onDone){
    var arr=Array.prototype.slice.call(list||[]);
    if(!arr.length) return;
    var sel=document.getElementById('dzSpace');
    var spaceId=sel?sel.value:'';
    var files=getFiles();
    dzResults=arr.map(function(f){ return {name:f.name,size:f.size,state:'wacht',note:fmtSize(f.size)}; });
    paintResults(out);
    var i=0;
    function next(){
      if(i>=arr.length){ finish(); return; }
      var file=arr[i], r=dzResults[i];
      if((Number(file.size)||0)>MAX_FILE){ r.state='te groot'; r.note='Max 380 KB per bestand'; i++; paintResults(out); return next(); }
      if(totalSize(files)+(Number(file.size)||0)>MAX_TOTAL){ r.state='opslag vol'; r.note='Nog '+fmtSize(Math.max(0,MAX_TOTAL-totalSize(files)))+' vrij'; i++; paintResults(out); return next(); }
      r.state='laden...'; paintResults(out);
      var reader=new FileReader();
      reader.onload=function(){
        files.push({id:uid(),name:file.name,size:file.size,type:file.type,at:Date.now(),data:reader.result,spaceId:spaceId||null});
        setFiles(files);
        var sp=spaceById(spaceId);
        r.state='opgeslagen'; r.note=fmtSize(file.size)+(sp?' · '+sp.name:'');
        i++; paintResults(out); next();
      };
      reader.onerror=function(){ r.state='mislukt'; r.note='Kon bestand niet lezen'; i++; paintResults(out); next(); };
      reader.readAsDataURL(file);
    }
    next();
    function finish(){
      var ok=dzResults.filter(function(r){ return r.state==='opgeslagen'; }).length;
      var bad=dzResults.length-ok;
      var freeEl=document.getElementById('dzFree');
      if(freeEl) freeEl.textContent=fmtSize(Math.max(0,MAX_TOTAL-totalSize(getFiles())));
      notify(ok ? (ok+' bestand'+(ok===1?'':'en')+' opgeslagen'+(bad?' · '+bad+' overgeslagen':'')) : 'Niets opgeslagen: te groot of opslag vol');
      renderRecent();
      if(typeof onDone==='function') onDone();
    }
  }

  function renderRecent(){
    var box=document.getElementById('dzRecent');
    if(!box) return;
    var a=getFiles().slice().sort(function(x,y){ return (Number(y.at)||0)-(Number(x.at)||0); }).slice(0,5);
    box.innerHTML=a.length?a.map(fileRow).join(''):'<div class="empty">Nog geen bestanden. Upload er een hierboven.</div>';
  }

  window.renderDropzone=function(){
    dzResults=[];
    var spaces=getSpaces();
    var free=Math.max(0,MAX_TOTAL-totalSize(getFiles()));
    shell('VYNE / WORKSPACE','Dropzone','Sleep bestanden hierheen of kies ze van je toestel. Ze landen in je bibliotheek en synchroniseren met je account.',
      '<div class="card span-12">'+
        '<div id="dz" style="border:1.5px dashed #2c4a63;border-radius:16px;padding:26px 18px;text-align:center;background:#0a1826">'+
          '<div class="eyebrow">UPLOAD</div>'+
          '<h2 style="margin:10px 0 6px">Sleep of tik om te kiezen</h2>'+
          '<p class="muted" style="margin:0 0 14px">Max 380 KB per bestand · nog <span id="dzFree">'+fmtSize(free)+'</span> vrij van 2,5 MB.</p>'+
          '<input type="file" id="dzInput" multiple style="display:none">'+
          '<button class="btn" id="dzPick">Bestanden kiezen</button>'+
        '</div>'+
        (spaces.length?'<div class="row" style="margin-top:12px"><select class="input" id="dzSpace"><option value="">Nergens aan koppelen</option>'+spaces.map(function(s){ return '<option value="'+esc(s.id)+'">'+esc(spaceEmoji(s)+' '+s.name)+'</option>'; }).join('')+'</select></div>':'')+
        '<div id="dzOut" style="margin-top:14px"></div>'+
      '</div>'+
      '<div class="card span-12" style="margin-top:14px">'+
        '<div class="actions" style="justify-content:space-between;align-items:center"><div class="eyebrow">RECENT</div><button class="btn secondary" data-page="files">Naar Files</button></div>'+
        '<div id="dzRecent" style="margin-top:10px"></div>'+
      '</div>');
    var dz=document.getElementById('dz'), input=document.getElementById('dzInput'), out=document.getElementById('dzOut');
    document.getElementById('dzPick').onclick=function(){ input.click(); };
    input.onchange=function(){ handleFiles(input.files,out); input.value=''; };
    dz.addEventListener('dragover',function(e){ e.preventDefault(); dz.style.borderColor='#76e3c0'; });
    dz.addEventListener('dragleave',function(){ dz.style.borderColor='#2c4a63'; });
    dz.addEventListener('drop',function(e){ e.preventDefault(); dz.style.borderColor='#2c4a63'; if(e.dataTransfer&&e.dataTransfer.files) handleFiles(e.dataTransfer.files,out); });
    renderRecent();
  };

  /* ---------- Files ---------- */

  window.renderFiles=function(){
    if(wsPreviewId){ renderFileDetail(wsPreviewId); return; }
    var a=getFiles();
    var used=totalSize(a), pct=Math.min(100,Math.round(used/MAX_TOTAL*100)), free=Math.max(0,MAX_TOTAL-used);
    var spaces=getSpaces();
    shell('VYNE / WORKSPACE','Files','',
      '<div class="card span-12">'+
        '<div class="actions" style="justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap">'+
          '<div><strong>'+a.length+' bestand'+(a.length===1?'':'en')+'</strong><div class="muted" style="font-size:12px">'+fmtSize(used)+' van 2,5 MB gebruikt · nog '+fmtSize(free)+' vrij</div></div>'+
          '<div class="actions"><button class="btn secondary" id="filesUp">Uploaden</button><button class="btn secondary" data-page="dropzone">Dropzone</button><button class="btn ghost" id="filesClear">Alles wissen</button></div>'+
        '</div>'+
        '<div style="height:6px;background:#0a1826;border-radius:99px;overflow:hidden;margin-bottom:14px"><div style="height:100%;width:'+pct+'%;background:'+(pct>90?'#e07a7a':'#76e3c0')+'"></div></div>'+
        '<div class="row" style="margin-bottom:10px">'+
          '<input class="input" id="filesSearch" placeholder="Zoek op naam..." value="'+esc(wsQuery)+'">'+
          '<select class="input" id="filesSort" style="flex:0 0 150px">'+
            '<option value="new">Nieuwste</option><option value="name">Naam</option><option value="size">Grootste</option>'+
          '</select>'+
        '</div>'+
        '<div class="row" style="margin-bottom:12px">'+
          '<select class="input" id="filesKind" style="flex:1 1 140px">'+
            '<option value="all">Alle types</option><option value="image">Afbeeldingen</option><option value="text">Tekst</option><option value="pdf">PDF</option><option value="audio">Audio</option><option value="video">Video</option><option value="other">Overig</option>'+
          '</select>'+
          '<select class="input" id="filesSpace" style="flex:1 1 160px">'+
            '<option value="all">Alle spaces</option><option value="none">Zonder space</option>'+
            spaces.map(function(s){ return '<option value="'+esc(s.id)+'">'+esc(spaceEmoji(s)+' '+s.name)+'</option>'; }).join('')+
          '</select>'+
        '</div>'+
        '<div id="filesList"></div>'+
      '</div>'+
      '<input type="file" id="filesInput" multiple style="display:none">');
    var list=document.getElementById('filesList');
    renderList(list,0);
    var input=document.getElementById('filesInput');
    document.getElementById('filesUp').onclick=function(){ input.click(); };
    input.onchange=function(){ handleFiles(input.files,list,function(){ render('files'); }); input.value=''; };
    var search=document.getElementById('filesSearch');
    search.oninput=function(){ wsQuery=this.value; renderList(list,0); };
    var sortEl=document.getElementById('filesSort');
    sortEl.value=wsSort;
    sortEl.onchange=function(){ wsSort=this.value; renderList(list,0); };
    var kindEl=document.getElementById('filesKind');
    kindEl.value=wsKind;
    kindEl.onchange=function(){ wsKind=this.value; renderList(list,0); };
    var spaceEl=document.getElementById('filesSpace');
    spaceEl.value=wsSpace;
    if(spaceEl.value!==wsSpace) spaceEl.value='all';
    spaceEl.onchange=function(){ wsSpace=this.value; renderList(list,0); };
    document.getElementById('filesClear').onclick=function(){
      if(!getFiles().length) return;
      if(confirm('Alle bestanden wissen? Dit kan niet terug.')){ setFiles([]); render('files'); notify('Bibliotheek leeg'); }
    };
  };

  function renderFileDetail(id){
    var f=getFiles().filter(function(x){ return x.id===id; })[0];
    if(!f){ wsPreviewId=null; renderFiles(); return; }
    var k=kindOf(f), preview='';
    if(k==='image') preview='<div style="background:#0a1826;border:1px solid #1d3a52;border-radius:12px;padding:12px;text-align:center"><img src="'+(f.data||'')+'" alt="" style="max-width:100%;max-height:440px;border-radius:8px;display:inline-block"></div>';
    else if(k==='audio') preview='<audio controls src="'+(f.data||'')+'" style="width:100%"></audio>';
    else if(k==='video') preview='<video controls src="'+(f.data||'')+'" style="width:100%;border-radius:12px"></video>';
    else if(k==='text'){
      var t=fileText(f);
      preview='<pre style="white-space:pre-wrap;word-break:break-word;max-height:420px;overflow:auto;background:#0a1826;border:1px solid #1d3a52;border-radius:12px;padding:12px;font-size:12px;margin:0">'+esc(t.slice(0,8000))+(t.length>8000?'\n…':'')+'</pre>';
    }
    else preview='<div class="empty">Geen voorbeeld voor dit type. Download het bestand om het te openen.</div>';
    var spaces=getSpaces();
    shell('VYNE / WORKSPACE','Files','',
      '<div class="card span-12">'+
        '<div class="actions" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">'+
          '<button class="btn secondary" id="fdBack">← Terug naar Files</button>'+
          '<div class="actions"><a class="btn secondary" href="'+(f.data||'#')+'" download="'+esc(f.name)+'">Download</a><button class="btn ghost" id="fdRen">Naam wijzigen</button><button class="btn ghost" id="fdDel">Verwijderen</button></div>'+
        '</div>'+
        '<h2 style="margin:0 0 4px;word-break:break-word">'+esc(f.name)+'</h2>'+
        '<div class="muted" style="font-size:12px;margin-bottom:12px">'+KIND_LABEL[k]+' · '+fmtSize(f.size)+' · '+fmtDate(f.at)+'</div>'+
        preview+
        '<div class="row" style="margin-top:14px;align-items:center">'+
          '<div class="muted" style="flex:0 0 auto;font-size:12px">SPACE</div>'+
          '<select class="input" id="fdSpace">'+
            '<option value="">Zonder space</option>'+
            spaces.map(function(s){ return '<option value="'+esc(s.id)+'">'+esc(spaceEmoji(s)+' '+s.name)+'</option>'; }).join('')+
          '</select>'+
        '</div>'+
      '</div>');
    document.getElementById('fdBack').onclick=function(){ wsPreviewId=null; render('files'); };
    document.getElementById('fdRen').onclick=function(){
      var name=prompt('Nieuwe naam', f.name);
      if(!name||!name.trim()) return;
      setFiles(getFiles().map(function(x){ if(x.id===f.id) x.name=name.trim(); return x; }));
      notify('Naam gewijzigd'); render('files');
    };
    document.getElementById('fdDel').onclick=function(){
      if(!confirm('Bestand "'+f.name+'" verwijderen?')) return;
      setFiles(getFiles().filter(function(x){ return x.id!==f.id; }));
      wsPreviewId=null; notify('Bestand verwijderd'); render('files');
    };
    var sel=document.getElementById('fdSpace');
    sel.value=f.spaceId||'';
    sel.onchange=function(){
      var v=sel.value||null;
      setFiles(getFiles().map(function(x){ if(x.id===f.id) x.spaceId=v; return x; }));
      notify(v?'Aan space gekoppeld':'Space losgekoppeld');
      renderFileDetail(f.id);
    };
  }

  /* ---------- gedeelde klik-acties voor bestandsrijen ---------- */

  document.addEventListener('click',function(e){
    var t=e.target instanceof Element?e.target:null;
    if(!t) return;
    var op=t.closest('[data-ws-open]');
    if(op && !op.closest('[data-ws-ren],[data-ws-del]')){
      wsPreviewId=op.getAttribute('data-ws-open');
      render('files');
      return;
    }
    var rn=t.closest('[data-ws-ren]');
    if(rn){
      var rid=rn.getAttribute('data-ws-ren');
      var cur=getFiles().filter(function(f){ return f.id===rid; })[0];
      if(!cur) return;
      var nm=prompt('Nieuwe naam', cur.name);
      if(!nm||!nm.trim()) return;
      setFiles(getFiles().map(function(f){ if(f.id===rid) f.name=nm.trim(); return f; }));
      notify('Naam gewijzigd');
      if(typeof current!=='undefined' && current==='dropzone') render('dropzone'); else render('files');
      return;
    }
    var dl=t.closest('[data-ws-del]');
    if(dl){
      var did=dl.getAttribute('data-ws-del');
      var cf=getFiles().filter(function(f){ return f.id===did; })[0];
      if(!cf) return;
      if(!confirm('Bestand "'+cf.name+'" verwijderen?')) return;
      setFiles(getFiles().filter(function(f){ return f.id!==did; }));
      if(wsPreviewId===did) wsPreviewId=null;
      notify('Bestand verwijderd');
      if(typeof current!=='undefined' && current==='dropzone') render('dropzone'); else render('files');
      return;
    }
  });

  /* ---------- Spaces ---------- */

  var openSpace=null;
  var spEmoji='📚';
  var spEditEmoji='';

  function spaceEmoji(s){
    var e=String((s&&s.emoji)||'');
    if(!e || /[ÃÂâ]/.test(e)) return '◫';
    return e;
  }
  function spaceStats(id){
    return {
      files: getFiles().filter(function(f){ return f.spaceId===id; }).length,
      tasks: getTasks().filter(function(t){ return t.spaceId===id && !t.done; }).length
    };
  }
  function emojiPickerHTML(selected, attr){
    return '<div class="actions" style="flex-wrap:wrap;gap:6px">'+EMOJIS.map(function(e){
      var on=e===selected;
      return '<button type="button" class="btn '+(on?'':'ghost')+'" '+attr+'="'+e+'" style="padding:6px 10px;font-size:16px'+(on?';border-color:#76e3c0':'')+'">'+e+'</button>';
    }).join('')+'</div>';
  }
  function paintEmojiPicker(attr, selected){
    document.querySelectorAll('['+attr+']').forEach(function(b){
      var on=b.getAttribute(attr)===selected;
      b.classList.toggle('ghost',!on);
      b.style.borderColor=on?'#76e3c0':'';
    });
  }

  window.renderSpaces=function(){
    var spaces=getSpaces();
    var body='';
    if(!openSpace){
      body='<div class="card span-12">'+
        '<div class="eyebrow">NIEUWE SPACE</div>'+
        '<div class="row" style="margin-top:10px;gap:10px;flex-wrap:wrap">'+
          '<input class="input" id="spName" placeholder="Naam van je space" style="flex:1 1 180px">'+
          '<input class="input" id="spDesc" placeholder="Waar is het voor?" style="flex:2 1 240px">'+
        '</div>'+
        '<div style="margin-top:10px">'+emojiPickerHTML(spEmoji,'data-sp-emo')+'</div>'+
        '<div class="actions" style="margin-top:12px"><button class="btn" id="spAdd">Space maken</button></div>'+
      '</div>'+
      '<div class="grid span-12" id="spGrid" style="margin-top:14px"></div>';
    }else{
      var s=spaceById(openSpace);
      if(!s){ openSpace=null; return renderSpaces(); }
      spEditEmoji=spaceEmoji(s);
      var files=getFiles().filter(function(f){ return f.spaceId===s.id; });
      var others=getFiles().filter(function(f){ return f.spaceId!==s.id; });
      var tasks=getTasks().map(function(t,i){ return {t:t,i:i}; }).filter(function(x){ return x.t.spaceId===s.id; });
      body='<div class="grid">'+
        '<div class="card span-12">'+
          '<div class="actions" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">'+
            '<div><div class="eyebrow">SPACE</div><h2 style="margin:6px 0 0">'+esc(spaceEmoji(s))+' '+esc(s.name)+'</h2></div>'+
            '<button class="btn secondary" id="spBack">← Alle spaces</button>'+
          '</div>'+
          '<div style="margin-top:12px">'+emojiPickerHTML(spEditEmoji,'data-sp-ee')+'</div>'+
          '<div class="row" style="margin-top:10px"><input class="input" id="spEditName" value="'+esc(s.name)+'" placeholder="Naam"><input class="input" id="spEditDesc" value="'+esc(s.desc||'')+'" placeholder="Waar is het voor?"></div>'+
          '<textarea class="input" id="spNote" rows="10" style="width:100%;resize:vertical;margin-top:10px" placeholder="Notities, ideeen, links...">'+esc(s.note||'')+'</textarea>'+
          '<div class="actions" style="margin-top:12px"><button class="btn" id="spSave">Opslaan</button><button class="btn ghost" id="spDel">Space wissen</button></div>'+
        '</div>'+
        '<div class="card span-6" style="margin-top:14px">'+
          '<div class="eyebrow">BESTANDEN IN DEZE SPACE</div>'+
          (files.length?files.map(function(f){
            return '<div class="feature-row" style="padding:8px 0"><div style="min-width:0"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(f.name)+'</strong><small>'+fmtSize(f.size)+'</small></div><button class="btn ghost" style="padding:5px 9px" data-sp-unfile="'+esc(f.id)+'">Losmaken</button></div>';
          }).join(''):'<div class="empty">Nog geen bestanden in deze space.</div>')+
          (others.length?'<div class="row" style="margin-top:10px"><select class="input" id="spFilePick">'+others.map(function(f){ return '<option value="'+esc(f.id)+'">'+esc(f.name)+'</option>'; }).join('')+'</select><button class="btn secondary" id="spFileAdd" style="flex:0 0 auto">Koppelen</button></div>':'')+
        '</div>'+
        '<div class="card span-6" style="margin-top:14px">'+
          '<div class="eyebrow">TAKEN IN DEZE SPACE</div>'+
          (tasks.length?tasks.map(function(x){
            return '<label class="task '+(x.t.done?'done':'')+'"><input type="checkbox" data-sp-task="'+x.i+'" '+(x.t.done?'checked':'')+'><span>'+esc(x.t.text)+'</span></label>';
          }).join(''):'<div class="empty">Nog geen taken in deze space.</div>')+
          '<div class="row" style="margin-top:10px"><input class="input" id="spTaskInput" placeholder="Nieuwe taak..."><button class="btn" id="spTaskAdd" style="flex:0 0 auto">Toevoegen</button></div>'+
        '</div>'+
      '</div>';
    }
    shell('VYNE / WORKSPACE','Spaces','Losse ruimtes voor school, projecten en prive. Elke space heeft een eigen notitieveld, bestanden en taken.',body);

    if(!openSpace){
      var grid=document.getElementById('spGrid');
      if(!spaces.length) grid.innerHTML='<div class="empty">Nog geen spaces. Maak er hierboven een.</div>';
      else grid.innerHTML=spaces.map(function(s){
        var st=spaceStats(s.id);
        var last=s.note?String(s.note).replace(/\s+/g,' ').slice(0,70):(s.desc||'Geen beschrijving');
        return '<div class="card" data-sp-open="'+esc(s.id)+'" style="cursor:pointer;padding:16px">'+
          '<div style="font-size:24px">'+esc(spaceEmoji(s))+'</div>'+
          '<h3 style="margin:8px 0 4px">'+esc(s.name)+'</h3>'+
          '<p class="muted" style="font-size:13px;margin:0 0 8px">'+esc(last)+'</p>'+
          '<div class="muted" style="font-size:11px">'+st.files+' bestand'+(st.files===1?'':'en')+' · '+st.tasks+' open taak'+(st.tasks===1?'':'en')+'</div>'+
        '</div>';
      }).join('');
      grid.querySelectorAll('[data-sp-open]').forEach(function(c){
        c.onclick=function(){ openSpace=c.getAttribute('data-sp-open'); renderSpaces(); };
      });
      document.querySelectorAll('[data-sp-emo]').forEach(function(b){
        b.onclick=function(){ spEmoji=b.getAttribute('data-sp-emo'); paintEmojiPicker('data-sp-emo', spEmoji); };
      });
      document.getElementById('spAdd').onclick=function(){
        var name=document.getElementById('spName').value.trim();
        var desc=document.getElementById('spDesc').value.trim();
        if(!name){ notify('Geef je space een naam'); return; }
        var list=getSpaces();
        list.push({id:uid(),name:name,desc:desc,emoji:spEmoji,at:Date.now(),note:''});
        setSpaces(list); notify('Space gemaakt'); renderSpaces();
      };
    }else{
      var sid=openSpace;
      document.getElementById('spBack').onclick=function(){ openSpace=null; renderSpaces(); };
      document.querySelectorAll('[data-sp-ee]').forEach(function(b){
        b.onclick=function(){ spEditEmoji=b.getAttribute('data-sp-ee'); paintEmojiPicker('data-sp-ee', spEditEmoji); };
      });
      document.getElementById('spSave').onclick=function(){
        var nm=document.getElementById('spEditName').value.trim();
        if(!nm){ notify('Geef je space een naam'); return; }
        var note=document.getElementById('spNote').value;
        var desc=document.getElementById('spEditDesc').value.trim();
        setSpaces(getSpaces().map(function(x){ if(x.id===sid){ x.note=note; x.name=nm; x.desc=desc; x.emoji=spEditEmoji; } return x; }));
        notify('Space opgeslagen'); renderSpaces();
      };
      document.getElementById('spDel').onclick=function(){
        if(!confirm('Deze space wissen? Bestanden en taken blijven bestaan, maar raken hun koppeling kwijt.')) return;
        setSpaces(getSpaces().filter(function(x){ return x.id!==sid; }));
        setFiles(getFiles().map(function(f){ if(f.spaceId===sid) f.spaceId=null; return f; }));
        setTasks(getTasks().map(function(t){ if(t.spaceId===sid) t.spaceId=null; return t; }));
        openSpace=null; notify('Space gewist'); renderSpaces();
      };
      var filePick=document.getElementById('spFilePick');
      var fileAdd=document.getElementById('spFileAdd');
      if(fileAdd) fileAdd.onclick=function(){
        var fid=filePick.value; if(!fid) return;
        setFiles(getFiles().map(function(f){ if(f.id===fid) f.spaceId=sid; return f; }));
        notify('Bestand gekoppeld'); renderSpaces();
      };
      document.querySelectorAll('[data-sp-unfile]').forEach(function(b){
        b.onclick=function(){
          var fid=b.getAttribute('data-sp-unfile');
          setFiles(getFiles().map(function(f){ if(f.id===fid) f.spaceId=null; return f; }));
          notify('Bestand losgemaakt'); renderSpaces();
        };
      });
      document.querySelectorAll('[data-sp-task]').forEach(function(c){
        c.onchange=function(){
          var idx=Number(c.getAttribute('data-sp-task'));
          var list=getTasks();
          if(!list[idx]) return;
          list[idx].done=!!c.checked;
          setTasks(list); renderSpaces();
        };
      });
      var taskInput=document.getElementById('spTaskInput');
      function addSpaceTask(){
        var v=taskInput.value.trim();
        if(!v) return;
        var list=getTasks();
        list.push({text:v,done:false,spaceId:sid});
        setTasks(list); renderSpaces(); notify('Taak toegevoegd');
      }
      document.getElementById('spTaskAdd').onclick=addSpaceTask;
      taskInput.onkeydown=function(e){ if(e.key==='Enter'){ e.preventDefault(); addSpaceTask(); } };
    }
  };

  /* ---------- Command Center ---------- */

  var PAGES=[
    ['home','Overview','Je dashboard met alles in een oogopslag'],
    ['ai','AI Chat','Stel vragen aan VYNE AI'],
    ['voice','AI Voice','Spraak met de assistent'],
    ['study','Study','Studielijsten en overhoren'],
    ['flashcards','Flashcards','Kaarten om te leren'],
    ['summary','Summary Dropper','Samenvatting maken van je tekst'],
    ['notes','Notes','Notities'],
    ['tasks','Tasks','Taken en afvinken'],
    ['calendar','Agenda','Je rooster en lessen'],
    ['focus','Focus','Timer voor focus'],
    ['music','Music','Muziekbibliotheek'],
    ['social','Friends & chats','Chats met vrienden'],
    ['groups','Groups','Groepschats'],
    ['arcade','Arcade','Alle games'],
    ['leaderboard','Leaderboards','Scores'],
    ['dropzone','Dropzone','Bestanden uploaden'],
    ['files','Files','Je bestanden'],
    ['spaces','Spaces','Ruimtes voor school en projecten'],
    ['command','Command Center','Alles vinden'],
    ['settings','Settings','Profiel en account']
  ];

  var CMD_ACTIONS=[
    {label:'Nieuwe taak toevoegen', hint:'Naar Tasks', page:'tasks'},
    {label:'Nieuwe notitie schrijven', hint:'Naar Notes', page:'notes'},
    {label:'Bestanden uploaden', hint:'Naar de Dropzone', page:'dropzone'},
    {label:'Nieuwe space maken', hint:'Naar Spaces', page:'spaces'},
    {label:'Flashcards maken of leren', hint:'Naar Study', page:'study'},
    {label:'Focus starten', hint:'25 minuten timer', page:'focus'},
    {label:'Vraag aan VYNE AI', hint:'Open de AI-chat', page:'ai'}
  ];

  function commandIndex(){
    var items=[];
    CMD_ACTIONS.forEach(function(a){ items.push({label:a.label,hint:a.hint,page:a.page,kind:'Actie'}); });
    PAGES.forEach(function(p){ items.push({label:p[1],hint:p[2],page:p[0],kind:'Pagina'}); });
    (saved('notes',[])||[]).forEach(function(n){
      var t=n.title||n.body||'Notitie';
      items.push({label:String(t).slice(0,60),hint:'Notitie · '+String(n.body||'').replace(/\s+/g,' ').slice(0,50),page:'notes',kind:'Notitie'});
    });
    (saved('tasks',[])||[]).forEach(function(t){
      var s=t.text||t.title||'Taak';
      items.push({label:String(s).slice(0,60),hint:t.done?'Afgevinkt':'Open taak',page:'tasks',kind:'Taak'});
    });
    getFiles().forEach(function(f){ items.push({label:f.name,hint:KIND_LABEL[kindOf(f)]+' · '+fmtSize(f.size),page:'files',kind:'Bestand',fileId:f.id}); });
    getSpaces().forEach(function(s){ items.push({label:s.name,hint:s.desc||'Space',page:'spaces',kind:'Space',spaceId:s.id}); });
    try{
      if(typeof agendaGet==='function'){
        var ag=agendaGet()||{};
        Object.keys(ag).forEach(function(day){
          (ag[day]||[]).forEach(function(l){
            var dl=(typeof AGENDA_LABEL!=='undefined'&&AGENDA_LABEL[day])||day;
            items.push({label:l.subject+(l.room?' · '+l.room:''),hint:'Les · '+dl+' '+l.start,page:'calendar',kind:'Les'});
          });
        });
      }
    }catch(e){}
    return items;
  }

  window.renderCommand=function(){
    shell('VYNE / WORKSPACE','Command Center','Typ om alles te vinden of direct iets te doen. Ctrl+K of Cmd+K opent dit vanaf elke pagina.',
      '<div class="card span-12">'+
        '<input class="input" id="cmdInput" placeholder="Zoek pagina, actie, notitie, taak, bestand, space of les..." style="width:100%;font-size:16px" autocomplete="off">'+
        '<div class="muted" style="font-size:11px;margin-top:8px">↑ ↓ kiezen · Enter openen · Ctrl+K vanaf elke pagina</div>'+
        '<div id="cmdOut" style="margin-top:14px"></div>'+
      '</div>');
    var input=document.getElementById('cmdInput'), out=document.getElementById('cmdOut');
    var all=commandIndex(), cur=[], sel=0;

    function openItem(i){
      if(!i) return;
      if(i.ai){ try{ localStorage.setItem('vyne_ai_prefill', i.ai); }catch(e){} render('ai'); return; }
      if(i.spaceId) openSpace=i.spaceId;
      if(i.fileId) wsPreviewId=i.fileId;
      render(i.page);
    }

    function paint(){
      if(!cur.length){
        out.innerHTML='<div class="empty">Niets gevonden voor "'+esc(input.value.trim())+'".</div>';
        return;
      }
      out.innerHTML=cur.map(function(i,idx){
        var on=idx===sel;
        return '<button class="card" data-cmd-i="'+idx+'" style="width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;margin-bottom:8px;cursor:pointer;'+(on?'border-color:#76e3c0;background:#0e2530':'')+'">'+
          '<span style="min-width:0"><strong style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(i.label)+'</strong><span class="muted" style="font-size:12px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(i.hint||'')+'</span></span>'+
          '<span class="pill" style="font-size:11px;padding:3px 9px;flex:0 0 auto">'+esc(i.kind)+'</span></button>';
      }).join('');
      out.querySelectorAll('[data-cmd-i]').forEach(function(b){
        b.onclick=function(){ openItem(cur[Number(b.getAttribute('data-cmd-i'))]); };
      });
    }

    function draw(q){
      var s=String(q||'').toLowerCase().trim();
      if(!s){
        cur=all.filter(function(i){ return i.kind==='Actie'; }).concat(all.filter(function(i){ return i.kind==='Pagina'; })).slice(0,18);
      }else{
        cur=all.filter(function(i){ return (i.label+' '+i.hint+' '+i.kind).toLowerCase().indexOf(s)>=0; }).slice(0,16);
        if(!cur.length){
          cur=[{label:'Vraag aan VYNE AI: "'+q.trim()+'"',hint:'AI krijgt toegang tot je taken, notities, rooster en bestanden',kind:'AI',ai:q.trim()}];
        }
      }
      sel=0; paint();
    }

    input.oninput=function(){ draw(input.value); };
    input.onkeydown=function(e){
      if(e.key==='ArrowDown'){ e.preventDefault(); if(!cur.length) return; sel=(sel+1)%cur.length; paint(); }
      else if(e.key==='ArrowUp'){ e.preventDefault(); if(!cur.length) return; sel=(sel-1+cur.length)%cur.length; paint(); }
      else if(e.key==='Enter'){ e.preventDefault(); openItem(cur[sel]); }
    };
    draw('');
    setTimeout(function(){ input.focus(); },60);
  };

  document.addEventListener('keydown',function(e){
    if((e.metaKey||e.ctrlKey) && (e.key==='k'||e.key==='K')){
      e.preventDefault();
      if(typeof render==='function') render('command');
    }
  });
})();
