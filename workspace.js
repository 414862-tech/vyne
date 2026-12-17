/* ============================================================
   VYNE workspace modules - Dropzone, Files, Spaces, Command Center
   ============================================================ */
(function(){
  var MAX_FILE = 380*1024;
  var MAX_TOTAL = 2600*1024;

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
  function getFiles(){ return saved('files',[]) || []; }
  function setFiles(a){ store('files',a); }
  function getSpaces(){ return saved('spaces',[]) || []; }
  function setSpaces(a){ store('spaces',a); }
  function totalSize(a){ return a.reduce(function(s,f){ return s+(Number(f.size)||0); },0); }
  function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }

  function fileIcon(f){
    var t=(f.type||'');
    if(t.indexOf('image')===0) return '<img src="'+f.data+'" alt="" style="width:100%;height:100%;object-fit:cover">';
    if(t.indexOf('audio')===0) return '<span style="font-size:26px">♫</span>';
    if(t.indexOf('video')===0) return '<span style="font-size:26px">▶</span>';
    if(t.indexOf('pdf')>=0) return '<span style="font-size:26px">📄</span>';
    return '<span style="font-size:26px">▧</span>';
  }

  var wsQuery='', wsSort='new';

  function fileRow(f){
    return '<div class="card" style="display:flex;gap:12px;align-items:center;padding:12px">'+
      '<div style="width:52px;height:52px;flex:0 0 52px;border-radius:12px;overflow:hidden;background:#0c1e30;display:flex;align-items:center;justify-content:center;border:1px solid #1d3a52">'+fileIcon(f)+'</div>'+
      '<div style="flex:1;min-width:0">'+
        '<div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(f.name)+'</div>'+
        '<div class="muted" style="font-size:12px">'+fmtSize(f.size)+' · '+fmtDate(f.at)+'</div>'+
      '</div>'+
      '<a class="btn secondary" style="padding:8px 12px" href="'+f.data+'" download="'+esc(f.name)+'">Download</a>'+
      '<button class="btn ghost" style="padding:8px 12px" data-ren="'+f.id+'" title="Naam wijzigen">✎</button>'+
      '<button class="btn ghost" style="padding:8px 12px" data-del="'+f.id+'">✕</button>'+
    '</div>';
  }

  function renderList(el,limit){
    var all=getFiles(), a=all.slice();
    var q=(wsQuery||'').toLowerCase().trim();
    if(q) a=a.filter(function(f){ return (f.name||'').toLowerCase().indexOf(q)>=0; });
    if(wsSort==='name') a.sort(function(x,y){ return String(x.name).localeCompare(String(y.name)); });
    else if(wsSort==='size') a.sort(function(x,y){ return (Number(y.size)||0)-(Number(x.size)||0); });
    else a.sort(function(x,y){ return (Number(y.at)||0)-(Number(x.at)||0); });
    if(limit) a=a.slice(0,limit);
    if(!a.length){ el.innerHTML=all.length?'<div class="empty">Geen bestand gevonden voor "'+esc(q)+'".</div>':'<div class="empty">Nog geen bestanden. Sleep er een hierboven.</div>'; return; }
    el.innerHTML=a.map(fileRow).join('');
    el.querySelectorAll('[data-del]').forEach(function(b){
      b.onclick=function(){
        var id=b.getAttribute('data-del');
        setFiles(getFiles().filter(function(f){ return f.id!==id; }));
        notify('Bestand verwijderd');
        renderList(el,limit);
      };
    });
    el.querySelectorAll('[data-ren]').forEach(function(b){
      b.onclick=function(){
        var id=b.getAttribute('data-ren');
        var cur=getFiles().filter(function(f){ return f.id===id; })[0];
        if(!cur) return;
        var name=prompt('Nieuwe naam', cur.name);
        if(!name||!name.trim()) return;
        var files=getFiles().map(function(f){ if(f.id===id) f.name=name.trim(); return f; });
        setFiles(files);
        notify('Naam gewijzigd');
        renderList(el,limit);
      };
    });
  }

  function handleFiles(list,out){
    var files=getFiles();
    var arr=Array.prototype.slice.call(list);
    var added=0, skipped=0;
    var pending=arr.length;
    if(!pending) return;
    arr.forEach(function(file){
      if((Number(file.size)||0)>MAX_FILE || totalSize(files)+(Number(file.size)||0)>MAX_TOTAL){ skipped++; done(); return; }
      var reader=new FileReader();
      reader.onload=function(){
        files.push({id:uid(),name:file.name,size:file.size,type:file.type,at:Date.now(),data:reader.result});
        setFiles(files); added++; done();
      };
      reader.onerror=function(){ skipped++; done(); };
      reader.readAsDataURL(file);
    });
    function done(){
      pending--;
      if(pending>0) return;
      renderList(out,0);
      notify(added?(added+' bestand(en) opgeslagen'):'Te groot: max 380 KB per bestand');
      if(skipped && !added) notify('Bestand te groot. Max 380 KB per bestand.');
    }
  }

  window.renderDropzone=function(){
    shell('VYNE / WORKSPACE','Dropzone','Sleep bestanden hierheen of kies ze van je toestel. Ze landen in je bibliotheek en synchroniseren met je account.',
      '<div class="card span-12">'+
        '<div id="dz" style="border:1.5px dashed #2c4a63;border-radius:16px;padding:26px 18px;text-align:center;background:#0a1826">'+
          '<div class="eyebrow">UPLOAD</div>'+
          '<h2 style="margin:10px 0 6px">Sleep of tik om te kiezen</h2>'+
          '<p class="muted" style="margin:0 0 14px">Max 380 KB per bestand, alles blijft in je eigen account.</p>'+
          '<input type="file" id="dzInput" multiple style="display:none">'+
          '<button class="btn" id="dzPick">Bestanden kiezen</button>'+
        '</div>'+
        '<div style="margin-top:18px" id="dzOut"></div>'+
      '</div>');
    var dz=document.getElementById('dz'), input=document.getElementById('dzInput'), out=document.getElementById('dzOut');
    document.getElementById('dzPick').onclick=function(){ input.click(); };
    input.onchange=function(){ handleFiles(input.files,out); input.value=''; };
    dz.addEventListener('dragover',function(e){ e.preventDefault(); dz.style.borderColor='#76e3c0'; });
    dz.addEventListener('dragleave',function(){ dz.style.borderColor='#2c4a63'; });
    dz.addEventListener('drop',function(e){ e.preventDefault(); dz.style.borderColor='#2c4a63'; if(e.dataTransfer&&e.dataTransfer.files) handleFiles(e.dataTransfer.files,out); });
    renderList(out,6);
  };

  window.renderFiles=function(){
    var a=getFiles();
    var used=totalSize(a), pct=Math.min(100, Math.round(used/MAX_TOTAL*100));
    shell('VYNE / WORKSPACE','Files','',
      '<div class="card span-12">'+
        '<div class="actions" style="justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap">'+
          '<div><strong>'+a.length+' bestanden</strong><div class="muted" style="font-size:12px">'+fmtSize(used)+' van 2,5 MB gebruikt</div></div>'+
          '<div class="actions"><button class="btn secondary" id="filesUp">Uploaden</button><button class="btn ghost" id="filesClear">Alles wissen</button></div>'+
        '</div>'+
        '<div style="height:6px;background:#0a1826;border-radius:99px;overflow:hidden;margin-bottom:14px"><div style="height:100%;width:'+pct+'%;background:#76e3c0"></div></div>'+
        '<div class="row" style="margin-bottom:12px">'+
          '<input class="input" id="filesSearch" placeholder="Zoek op naam..." value="'+esc(wsQuery)+'">'+
          '<select class="input" id="filesSort" style="flex:0 0 150px">'+
            '<option value="new">Nieuwste</option><option value="name">Naam</option><option value="size">Grootste</option>'+
          '</select>'+
        '</div>'+
        '<div id="filesList"></div>'+
      '</div>'+
      '<input type="file" id="filesInput" multiple style="display:none">');
    var list=document.getElementById('filesList');
    renderList(list,0);
    var input=document.getElementById('filesInput');
    document.getElementById('filesUp').onclick=function(){ input.click(); };
    input.onchange=function(){ handleFiles(input.files,list); input.value=''; };
    document.getElementById('filesSearch').oninput=function(){ wsQuery=this.value; renderList(list,0); };
    var sortEl=document.getElementById('filesSort');
    sortEl.value=wsSort;
    sortEl.onchange=function(){ wsSort=this.value; renderList(list,0); };
    document.getElementById('filesClear').onclick=function(){
      if(!getFiles().length) return;
      if(confirm('Alle bestanden wissen?')){ setFiles([]); renderFiles(); notify('Bibliotheek leeg'); }
    };
  };

  var openSpace=null;

  window.renderSpaces=function(){
    var spaces=getSpaces();
    var body='';
    if(!openSpace){
      body='<div class="card span-12">'+
        '<div class="actions" style="gap:10px;flex-wrap:wrap">'+
          '<input class="input" id="spName" placeholder="Naam van je space" style="flex:1 1 180px">'+
          '<input class="input" id="spDesc" placeholder="Waar is het voor?" style="flex:2 1 240px">'+
          '<button class="btn" id="spAdd">Space maken</button>'+
        '</div></div>'+
        '<div class="grid span-12" id="spGrid" style="margin-top:14px"></div>';
    }else{
      var s=spaces.filter(function(x){ return x.id===openSpace; })[0];
      if(!s){ openSpace=null; return renderSpaces(); }
      body='<div class="card span-12">'+
        '<div class="actions" style="justify-content:space-between;align-items:center">'+
          '<div><div class="eyebrow">SPACE</div><h2 style="margin:6px 0 0">'+esc(s.emoji||'◫')+' '+esc(s.name)+'</h2></div>'+
          '<button class="btn secondary" id="spBack">Terug</button>'+
        '</div>'+
        '<div class="row" style="margin-top:10px"><input class="input" id="spEditName" value="'+esc(s.name)+'" placeholder="Naam"><input class="input" id="spEditDesc" value="'+esc(s.desc||'')+'" placeholder="Waar is het voor?"></div>'+
        '<textarea class="input" id="spNote" rows="12" style="width:100%;resize:vertical">'+esc(s.note||'')+'</textarea>'+
        '<div class="actions" style="margin-top:12px"><button class="btn" id="spSave">Opslaan</button><button class="btn ghost" id="spDel">Space wissen</button></div>'+
      '</div>';
    }
    shell('VYNE / WORKSPACE','Spaces','Losse ruimtes voor school, projecten en prive. Elke space heeft een eigen notitieveld.',body);

    if(!openSpace){
      var grid=document.getElementById('spGrid');
      if(!spaces.length) grid.innerHTML='<div class="empty">Nog geen spaces. Maak er hierboven een.</div>';
      else grid.innerHTML=spaces.map(function(s){
        return '<div class="card" data-open="'+s.id+'" style="cursor:pointer;padding:16px">'+
          '<div style="font-size:22px">'+esc(s.emoji||'◫')+'</div>'+
          '<h3 style="margin:8px 0 4px">'+esc(s.name)+'</h3>'+
          '<p class="muted" style="font-size:13px;margin:0">'+esc(s.desc||'Geen beschrijving')+'</p></div>';
      }).join('');
      grid.querySelectorAll('[data-open]').forEach(function(c){
        c.onclick=function(){ openSpace=c.getAttribute('data-open'); renderSpaces(); };
      });
      document.getElementById('spAdd').onclick=function(){
        var name=document.getElementById('spName').value.trim();
        var desc=document.getElementById('spDesc').value.trim();
        if(!name){ notify('Geef je space een naam'); return; }
        spaces.push({id:uid(),name:name,desc:desc,emoji:'◫',at:Date.now(),note:''});
        setSpaces(spaces); notify('Space gemaakt'); renderSpaces();
      };
    }else{
      document.getElementById('spBack').onclick=function(){ openSpace=null; renderSpaces(); };
      document.getElementById('spSave').onclick=function(){
        var nm=document.getElementById('spEditName').value.trim();
        if(!nm){ notify('Geef je space een naam'); return; }
        var s2=getSpaces();
        s2=s2.map(function(x){ if(x.id===openSpace){ x.note=document.getElementById('spNote').value; x.name=nm; x.desc=document.getElementById('spEditDesc').value.trim(); } return x; });
        setSpaces(s2); notify('Opgeslagen'); renderSpaces();
      };
      document.getElementById('spDel').onclick=function(){
        if(!confirm('Deze space wissen?')) return;
        setSpaces(getSpaces().filter(function(x){ return x.id!==openSpace; }));
        openSpace=null; notify('Space gewist'); renderSpaces();
      };
    }
  };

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
    ['focus','Focus','Timer voorfocus'],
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

  function commandIndex(){
    var items=PAGES.map(function(p){ return {label:p[1],hint:p[2],page:p[0],kind:'Pagina'}; });
    (saved('notes',[])||[]).forEach(function(n){
      var t=n.title||n.text||'Notitie';
      items.push({label:String(t).slice(0,60),hint:'Notitie',page:'notes',kind:'Notitie'});
    });
    (saved('tasks',[])||[]).forEach(function(t){
      var s=t.text||t.title||'Taak';
      items.push({label:String(s).slice(0,60),hint:t.done?'Afgevinkt':'Open taak',page:'tasks',kind:'Taak'});
    });
    getFiles().forEach(function(f){ items.push({label:f.name,hint:fmtSize(f.size),page:'files',kind:'Bestand'}); });
    getSpaces().forEach(function(s){ items.push({label:s.name,hint:s.desc||'Space',page:'spaces',kind:'Space'}); });
    return items;
  }

  window.renderCommand=function(){
    shell('VYNE / WORKSPACE','Command Center','Typ om alles te vinden: pagina, notitie, taak, bestand of space. Enter opent het eerste resultaat.',
      '<div class="card span-12">'+
        '<input class="input" id="cmdInput" placeholder="Zoek in VYNE..." style="width:100%;font-size:16px" autocomplete="off">'+
        '<div id="cmdOut" style="margin-top:14px"></div>'+
      '</div>');
    var input=document.getElementById('cmdInput'), out=document.getElementById('cmdOut');
    var all=commandIndex();
    function draw(q){
      q=(q||'').toLowerCase().trim();
      var res=q?all.filter(function(i){ return (i.label+' '+i.hint+' '+i.kind).toLowerCase().indexOf(q)>=0; }):all.filter(function(i){ return i.kind==='Pagina'; });
      res=res.slice(0,14);
      if(!res.length){ out.innerHTML='<div class="empty">Niets gevonden voor "'+esc(q)+'".</div>'; return; }
      out.innerHTML=res.map(function(i,idx){
        return '<button class="card" data-go="'+i.page+'" style="width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;margin-bottom:8px;cursor:pointer;'+(idx===0?'border-color:#2f6b60':'')+'">'+
          '<span><strong>'+esc(i.label)+'</strong><span class="muted" style="font-size:12px;display:block">'+esc(i.hint)+'</span></span>'+
          '<span class="pill" style="font-size:11px;padding:3px 9px">'+i.kind+'</span></button>';
      }).join('');
      out.querySelectorAll('[data-go]').forEach(function(b){
        b.onclick=function(){ location.hash=''; render(b.getAttribute('data-go')); };
      });
    }
    input.oninput=function(){ draw(input.value); };
    input.onkeydown=function(e){
      if(e.key==='Enter'){ var first=out.querySelector('[data-go]'); if(first) first.click(); }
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
