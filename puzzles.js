/* ============================================================
   VYNE — Schaak en Sudoku
   ============================================================ */

var CH_G = {K:"\u265A",Q:"\u265B",R:"\u265C",B:"\u265D",N:"\u265E",P:"\u265F"};
var CH_VAL = {P:100,N:320,B:330,R:500,Q:900,K:0};

function chStart(){
  var b = new Array(64).fill(null);
  var back = ["R","N","B","Q","K","B","N","R"];
  for(var i=0;i<8;i++){ b[i]="b"+back[i]; b[8+i]="bP"; b[48+i]="wP"; b[56+i]="w"+back[i]; }
  return b;
}

function chMoves(b,i){
  var p = b[i]; if(!p) return [];
  var c = p[0], t = p[1], r = Math.floor(i/8), f = i%8, out = [];
  function push(nr,nf){
    if(nr<0||nr>7||nf<0||nf>7) return false;
    var j = nr*8+nf, q = b[j];
    if(q && q[0]===c) return false;
    out.push(j);
    return !q;
  }
  if(t==="P"){
    var dir = c==="w" ? -1 : 1, start = c==="w" ? 6 : 1;
    var nr = r + dir;
    if(nr>=0 && nr<=7 && !b[nr*8+f]){
      out.push(nr*8+f);
      if(r===start && !b[(r+2*dir)*8+f]) out.push((r+2*dir)*8+f);
    }
    [[dir,-1],[dir,1]].forEach(function(d){
      var rr = r+d[0], ff = f+d[1];
      if(rr<0||rr>7||ff<0||ff>7) return;
      var j = rr*8+ff;
      if(b[j] && b[j][0]!==c) out.push(j);
    });
  } else if(t==="N"){
    [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(function(d){ push(r+d[0],f+d[1]); });
  } else if(t==="B" || t==="R" || t==="Q"){
    var dirs = [];
    if(t==="B"||t==="Q") dirs = dirs.concat([[1,1],[1,-1],[-1,1],[-1,-1]]);
    if(t==="R"||t==="Q") dirs = dirs.concat([[1,0],[-1,0],[0,1],[0,-1]]);
    dirs.forEach(function(d){
      var rr = r+d[0], ff = f+d[1];
      while(push(rr,ff)){ rr += d[0]; ff += d[1]; }
    });
  } else if(t==="K"){
    [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){ push(r+d[0],f+d[1]); });
  }
  return out;
}

function chInCheck(b,c){
  var k = b.indexOf(c+"K");
  if(k<0) return false;
  var o = c==="w" ? "b" : "w";
  for(var i=0;i<64;i++){
    if(b[i] && b[i][0]===o && chMoves(b,i).indexOf(k)>=0) return true;
  }
  return false;
}

function chApply(b,i,j){
  var nb = b.slice();
  nb[j] = nb[i];
  nb[i] = null;
  if(nb[j] && nb[j][1]==="P" && (j<8 || j>=56)) nb[j] = nb[j][0] + "Q";
  return nb;
}

function chLegal(b,i){
  var p = b[i]; if(!p) return [];
  var c = p[0];
  return chMoves(b,i).filter(function(j){
    return !chInCheck(chApply(b,i,j), c);
  });
}

function chAll(b,c){
  var out = [];
  for(var i=0;i<64;i++){
    if(b[i] && b[i][0]===c){
      chLegal(b,i).forEach(function(j){ out.push([i,j]); });
    }
  }
  return out;
}

function chEval(b){
  var s = 0;
  for(var i=0;i<64;i++){
    var p = b[i]; if(!p) continue;
    var v = CH_VAL[p[1]];
    if(p[1]!=="K"){
      var r = Math.floor(i/8), f = i%8;
      var centre = 3.5 - Math.abs(3.5-r) + (3.5 - Math.abs(3.5-f));
      v += Math.round(centre * 1.6);
    }
    s += (p[0]==="w" ? v : -v);
  }
  return s;
}

function chSearch(b,depth,alpha,beta,c){
  if(depth===0) return chEval(b);
  var mv = chAll(b,c);
  if(!mv.length) return chInCheck(b,c) ? (c==="w" ? -99000 : 99000) : 0;
  mv.sort(function(a,z){
    var x = b[a[1]] ? CH_VAL[b[a[1]][1]] : 0;
    var y = b[z[1]] ? CH_VAL[b[z[1]][1]] : 0;
    return y - x;
  });
  if(depth===1){
    var caps = mv.filter(function(pair){ var t = b[pair[1]]; return t && t[1]!=="K"; });
    if(caps.length) mv = caps;
  }
  var best = c==="w" ? -1e6 : 1e6;
  for(var x=0;x<mv.length;x++){
    var sc = chSearch(chApply(b,mv[x][0],mv[x][1]), depth-1, alpha, beta, c==="w"?"b":"w");
    if(c==="w"){ if(sc>best) best=sc; if(best>alpha) alpha=best; }
    else { if(sc<best) best=sc; if(best<beta) beta=best; }
    if(beta<=alpha) break;
  }
  return best;
}

function chBestMove(b,c){
  var mv = chAll(b,c), best = null, bestSc = c==="w" ? -1e7 : 1e7;
  for(var x=0;x<mv.length;x++){
    var nb = chApply(b,mv[x][0],mv[x][1]);
    var sc = chSearch(nb, 2, -1e7, 1e7, c==="w"?"b":"w");
    if(c==="w"){ if(sc>bestSc){ bestSc=sc; best=mv[x]; } }
    else { if(sc<bestSc){ bestSc=sc; best=mv[x]; } }
  }
  return best;
}

/* ---------- Schaak UI ---------- */

function chessGame(m){
  var st = {b:chStart(), sel:null, turn:"w", last:null, hist:[], over:false};

  m.innerHTML = '<div class="chess-head"><div id="chStatus" class="ch-status">Jij bent wit</div>' +
    '<button class="btn secondary" id="chNew">Nieuw potje</button></div>' +
    '<div class="chess-grid" id="chBoard"></div>' +
    '<p class="muted small">Tik op een stuk en dan op het vakje. De computer speelt zwart.</p>';

  var board = document.getElementById("chBoard");
  var status = document.getElementById("chStatus");

  function draw(){
    var selMoves = st.sel!=null ? chLegal(st.b, st.sel) : [];
    var html = "";
    for(var i=0;i<64;i++){
      var r = Math.floor(i/8), f = i%8;
      var cls = "sq " + (((r+f)%2) ? "dark" : "light");
      if(st.sel===i) cls += " sel";
      if(st.last && (st.last[0]===i || st.last[1]===i)) cls += " last";
      if(selMoves.indexOf(i)>=0) cls += " dot";
      var p = st.b[i];
      var pc = p ? '<span class="pc ' + (p[0]==="w" ? "pw" : "pb") + '">' + CH_G[p[1]] + '</span>' : "";
      html += '<div class="' + cls + '" data-i="' + i + '">' + pc + '</div>';
    }
    board.innerHTML = html;
    status.textContent = chStatusText();
  }

  function chStatusText(){
    if(st.over) return st.over;
    var c = st.turn;
    var chk = chInCheck(st.b, c);
    if(!chAll(st.b,c).length) return chk ? (c==="w" ? "Mat. Zwart wint." : "Mat. Jij wint.") : "Pat. Gelijkspel.";
    var who = c==="w" ? "Jij" : "Zwart";
    return who + " aan zet" + (chk ? " \u2014 schaak!" : "");
  }

  function endCheck(){
    if(!chAll(st.b, st.turn).length){
      st.over = chInCheck(st.b, st.turn) ? (st.turn==="w" ? "Mat. Zwart wint." : "Mat. Jij wint.") : "Pat. Gelijkspel.";
      return true;
    }
    return false;
  }

  function aiTurn(){
    if(st.over) return;
    var mv = chBestMove(st.b, "b");
    if(!mv){ endCheck(); draw(); return; }
    st.hist.push({b:st.b.slice(), last:st.last, turn:st.turn});
    st.b = chApply(st.b, mv[0], mv[1]);
    st.last = mv;
    st.turn = "w";
    if(!endCheck()) st.over = false;
    draw();
  }

  board.addEventListener("click", function(e){
    var sq = e.target.closest(".sq");
    if(!sq || st.over || st.turn!=="w") return;
    var i = Number(sq.dataset.i);
    var p = st.b[i];
    if(st.sel!=null){
      if(chLegal(st.b, st.sel).indexOf(i)>=0){
        st.hist.push({b:st.b.slice(), last:st.last, turn:st.turn});
        var from = st.sel;
        st.b = chApply(st.b, from, i);
        st.last = [from, i];
        st.sel = null;
        st.turn = "b";
        draw();
        if(endCheck()){ draw(); return; }
        if(status) status.textContent = "Zwart denkt...";
        setTimeout(aiTurn, 260);
        return;
      }
      if(p && p[0]==="w"){ st.sel = i; draw(); return; }
      st.sel = null; draw(); return;
    }
    if(p && p[0]==="w"){ st.sel = i; draw(); }
  });

  m.addEventListener("click", function(e){
    if(e.target.id==="chNew"){
      st.b = chStart(); st.sel = null; st.turn = "w"; st.last = null; st.hist = []; st.over = false;
      draw();
    }
  });

  draw();
}

/* ---------- Sudoku ---------- */

function sdShuffle(a){
  for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; }
  return a;
}

function sdOk(b,i,v){
  var r = Math.floor(i/9), c = i%9;
  for(var x=0;x<9;x++){
    if(b[r*9+x]===v) return false;
    if(b[x*9+c]===v) return false;
  }
  var br = Math.floor(r/3)*3, bc = Math.floor(c/3)*3;
  for(var y=0;y<3;y++) for(var z=0;z<3;z++){
    if(b[(br+y)*9 + bc+z]===v) return false;
  }
  return true;
}

function sdFill(b){
  var i = b.indexOf(0);
  if(i<0) return true;
  var vals = sdShuffle([1,2,3,4,5,6,7,8,9]);
  for(var k=0;k<9;k++){
    if(sdOk(b,i,vals[k])){
      b[i] = vals[k];
      if(sdFill(b)) return true;
      b[i] = 0;
    }
  }
  return false;
}

function sdCount(b,limit){
  var i = b.indexOf(0);
  if(i<0) return 1;
  var total = 0;
  for(var v=1;v<=9;v++){
    if(sdOk(b,i,v)){
      b[i] = v;
      total += sdCount(b, limit-total);
      b[i] = 0;
      if(total>=limit) break;
    }
  }
  return total;
}

function sdMake(clues){
  var sol = new Array(81).fill(0);
  sdFill(sol);
  var puzzle = sol.slice();
  var order = sdShuffle(Array.from({length:81}, function(_,i){ return i; }));
  var removed = 0;
  for(var k=0;k<order.length && (81-removed)>clues; k++){
    var i = order[k];
    var keep = puzzle[i];
    puzzle[i] = 0;
    var test = puzzle.slice();
    if(sdCount(test, 2) !== 1){ puzzle[i] = keep; } else { removed++; }
  }
  return {sol:sol, puzzle:puzzle};
}

function sudokuGame(m){
  var diff = {makkelijk:44, normaal:36, moeilijk:29};
  var level = "normaal";
  var made = sdMake(diff[level]);
  var st = {sol:made.sol, given:made.puzzle.slice(), val:made.puzzle.slice(), sel:null, start:Date.now(), done:false, fouten:0};

  m.innerHTML = '<div class="sd-head"><div class="sd-status" id="sdStatus">Normaal</div>' +
    '<div class="sd-tools"><button class="btn secondary" data-sd="wis">Wis</button>' +
    '<button class="btn secondary" data-sd="nieuw">Nieuw</button></div></div>' +
    '<div class="sd-diff" id="sdDiff">' +
      '<button class="arcade-chip" data-diff="makkelijk">Makkelijk</button>' +
      '<button class="arcade-chip on" data-diff="normaal">Normaal</button>' +
      '<button class="arcade-chip" data-diff="moeilijk">Moeilijk</button>' +
    '</div>' +
    '<div class="sudoku-grid" id="sdGrid"></div>' +
    '<div class="sd-pad" id="sdPad"></div>' +
    '<p class="muted small">Tik een vakje en dan een cijfer. Fouten worden oranje.</p>';

  var grid = document.getElementById("sdGrid");
  var pad = document.getElementById("sdPad");
  var status = document.getElementById("sdStatus");

  function draw(){
    var html = "";
    var selVal = st.sel!=null ? st.val[st.sel] : 0;
    for(var i=0;i<81;i++){
      var r = Math.floor(i/9), c = i%9;
      var v = st.val[i];
      var cls = "cell";
      if(st.given[i]) cls += " given";
      if(st.sel===i) cls += " sel";
      if(selVal && v===selVal && st.sel!==i) cls += " same";
      if(v && st.sol[i]!==v) cls += " err";
      if(c%3===2 && c!==8) cls += " br";
      if(r%3===2 && r!==8) cls += " bb";
      html += '<div class="' + cls + '" data-i="' + i + '">' + (v || "") + '</div>';
    }
    grid.innerHTML = html;
    var padHtml = "";
    for(var n=1;n<=9;n++) padHtml += '<button class="sd-key" data-n="' + n + '">' + n + '</button>';
    pad.innerHTML = padHtml;
    var left = st.val.filter(function(x){ return !x; }).length;
    status.textContent = st.done ? "Klaar in " + clock() : level + " \u00b7 " + left + " open";
  }

  function clock(){
    var s = Math.floor((Date.now() - st.start)/1000);
    return Math.floor(s/60) + ":" + String(s%60).padStart(2,"0");
  }

  function place(n){
    if(st.done || st.sel==null || st.given[st.sel]) return;
    st.val[st.sel] = n;
    if(n && st.sol[st.sel]!==n) st.fouten++;
    if(st.val.every(function(x,i){ return x===st.sol[i]; })){
      st.done = true;
      if(typeof record === "function") record("Sudoku", Math.max(1, 900 - Math.floor((Date.now()-st.start)/1000)));
      if(typeof notify === "function") notify("Sudoku opgelost");
    }
    draw();
  }

  grid.addEventListener("click", function(e){
    var cell = e.target.closest(".cell");
    if(!cell) return;
    st.sel = Number(cell.dataset.i);
    draw();
  });

  pad.addEventListener("click", function(e){
    var b = e.target.closest(".sd-key");
    if(!b) return;
    place(Number(b.dataset.n));
  });

  m.addEventListener("click", function(e){
    var d = e.target.closest("[data-diff]");
    if(d){
      level = d.dataset.diff;
      made = sdMake(diff[level]);
      st = {sol:made.sol, given:made.puzzle.slice(), val:made.puzzle.slice(), sel:null, start:Date.now(), done:false, fouten:0};
      m.querySelectorAll("[data-diff]").forEach(function(x){ x.classList.toggle("on", x.dataset.diff===level); });
      draw();
      return;
    }
    if(e.target.closest('[data-sd="wis"]')){
      if(st.sel!=null && !st.given[st.sel]){ st.val[st.sel] = 0; draw(); }
      return;
    }
    if(e.target.closest('[data-sd="nieuw"]')){
      made = sdMake(diff[level]);
      st = {sol:made.sol, given:made.puzzle.slice(), val:made.puzzle.slice(), sel:null, start:Date.now(), done:false, fouten:0};
      draw();
    }
  });

  window.addEventListener("keydown", function(e){
    if(!document.body.contains(grid)) return;
    if(/^[1-9]$/.test(e.key)) place(Number(e.key));
    if(e.key==="Backspace" || e.key==="0"){
      if(st.sel!=null && !st.given[st.sel]){ st.val[st.sel] = 0; draw(); }
    }
  });

  draw();
}
