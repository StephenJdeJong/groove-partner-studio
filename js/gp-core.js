// =====================================================================
//  GROOVE PARTNER v2  ·  Scripter-script voor Logic Pro (10.5 of nieuwer)
//  Bijpassende sporen voor house, techno, ambient en electro.
//
//  Dit bestand is een exacte kopie van de generator in de Scripter,
//  zodat wat je in de studio hoort hetzelfde is als in Logic.
// =====================================================================

var PPQ = 480, STEP = 120, BAR = 1920;
var NAMES = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];

// ---------- toonladders ----------
var SCALES = {
  minor:      {label:'Mineur (aeolisch)',   iv:[0,2,3,5,7,8,10]},
  dorian:     {label:'Dorisch',             iv:[0,2,3,5,7,9,10]},
  phrygian:   {label:'Frygisch',            iv:[0,1,3,5,7,8,10]},
  phrygdom:   {label:'Frygisch dominant',   iv:[0,1,4,5,7,8,10]},
  harmminor:  {label:'Harmonisch mineur',   iv:[0,2,3,5,7,8,11]},
  melminor:   {label:'Melodisch mineur',    iv:[0,2,3,5,7,9,11]},
  minpenta:   {label:'Pentatonisch mineur', iv:[0,2,3,5,7,8,10], mel:[0,3,5,7,10]},
  major:      {label:'Majeur (ionisch)',    iv:[0,2,4,5,7,9,11]},
  mixolydian: {label:'Mixolydisch',         iv:[0,2,4,5,7,9,10]},
  lydian:     {label:'Lydisch',             iv:[0,2,4,6,7,9,11]},
  majpenta:   {label:'Pentatonisch majeur', iv:[0,2,4,5,7,9,11], mel:[0,2,4,7,9]}
};
var SCALE_KEYS = Object.keys(SCALES);

// ---------- stijlen ----------
var P_MIN = [[0,5,2,6],[0,3,6,2],[0,6,5,6],[0,3,0,3],[0,5,3,4],[0,2,5,6]];
var P_MEL = [[0,5,2,6],[5,6,0,0],[0,5,3,6],[0,2,5,6],[0,6,5,3]];
var PAT_DEEP = ['..x..x....x..x..','x..x..x...x.x...','..x...x...x...x.','...x..x....x..x.','x..x...x..x..x..'];
var PAT_DUB  = ['..x.............','..x........x....','.....x.......x..'];
function St(o){
  return Object.assign({swing:56, scale:'minor', chord:'ninth', voicing:'rootless', kick:'four', hats:'open8', clap:'24',
    ride:0, perc:'conga', bass:['off'], stab:['..x...x...x...x.'], stabDur:[1.5], stabCenter:63, padCenter:65,
    arpRate:[120,240], arpDir:['up','updown','motif','motif'], leadK:0,
    parts:{drums:1,perc:1,bass:1,stabs:1,pad:0,arp:0,lead:0}}, o);
}
var STYLES = {
  deep:      St({label:'House · Deep house (90s)', bpm:122, swing:58, progs:P_MIN, bass:['off','push','synco'], stab:PAT_DEEP, stabDur:[1.5,2]}),
  jazzy:     St({label:'House · Jazzy deep house', bpm:120, scale:'dorian', swing:60, progs:[[0,3],[0,3,0,6],[0,1,0,3],[0,6,3,0]], bass:['synco','push'], stab:PAT_DEEP, stabDur:[1,1.5]}),
  chicago:   St({label:'House · Chicago house', bpm:124, progs:[[0,3],[0,5,6,0],[0,6],[0,3,4,3]], chord:'seventh', voicing:'close', bass:['synco','off'], stab:['x..x..x...x..x..','..x..x..x..x....','x.x...x.x...x...'], stabDur:[1,1.5]}),
  acidhouse: St({label:'House · Acid house', bpm:123, progs:[[0],[0,0,6,6]], chord:'seventh', voicing:'close', bass:['acid'], stab:['..x.............','x.......x.......'], stabDur:[1], parts:{drums:1,perc:1,bass:1,stabs:0,pad:0,arp:0,lead:0}}),
  melodic:   St({label:'House · Melodische house', bpm:122, swing:52, progs:P_MEL, bass:['gallop','off','roll'], hats:'mel', perc:'shaker', stab:['x.......x.......','x.....x...x.....'], stabDur:[6], arpRate:[120], parts:{drums:1,perc:0,bass:1,stabs:0,pad:1,arp:1,lead:1}}),
  prog:      St({label:'House · Progressive house', bpm:123, swing:50, progs:[[0,5,2,6],[5,6,0,0],[0,6,2,5],[3,4,0,0]], bass:['roll','gallop'], hats:'mel', perc:'shaker', stab:['..x...x...x...x.','x..x..x...x.....'], stabDur:[1], arpRate:[120], arpDir:['updown','motif'], parts:{drums:1,perc:1,bass:1,stabs:0,pad:1,arp:1,lead:0}}),
  lofi:      St({label:'House · Lo-fi house', bpm:118, scale:'major', swing:62, progs:[[3,2,1,0],[1,4,0,0],[0,5,3,4],[3,4,2,5]], hats:'off8closed', bass:['synco','off'], stab:['x.......x.......','x..x....x..x....','..x.......x.....'], stabDur:[3,4], parts:{drums:1,perc:1,bass:1,stabs:1,pad:1,arp:0,lead:0}}),
  detroit:   St({label:'Techno · Detroit techno', bpm:130, swing:54, progs:[[0,5],[0,6,5,6],[0,2,5,4],[0,3,4,3]], voicing:'spread', ride:1, bass:['synco','roll'], stab:['..x..x....x..x..','x..x..x...x.....','..x...x.x.....x.'], stabDur:[1,1.5], parts:{drums:1,perc:1,bass:1,stabs:1,pad:1,arp:0,lead:0}}),
  dub:       St({label:'Techno · Dub techno', bpm:124, swing:54, progs:[[0],[0,0,0,6],[0,0,3,3]], chord:'seventh', voicing:'close', clap:'rim', hats:'off8closed', perc:'euclid', bass:['sub','off'], stab:PAT_DUB, stabDur:[1], stabCenter:60, padCenter:62, parts:{drums:1,perc:1,bass:1,stabs:1,pad:1,arp:0,lead:0}}),
  hypno:     St({label:'Techno · Hypnotische techno', bpm:128, swing:54, progs:[[0],[0,0,0,6],[0,0,5,5]], voicing:'close', ride:1, perc:'euclid', bass:['roll','off'], stab:PAT_DUB, stabDur:[1], stabCenter:60, padCenter:62, parts:{drums:1,perc:1,bass:1,stabs:1,pad:1,arp:0,lead:0}}),
  minimal:   St({label:'Techno · Minimal techno', bpm:126, progs:[[0],[0,0,0,6]], chord:'seventh', voicing:'close', hats:'off8closed', perc:'euclid', bass:['roll','synco'], stab:['...x......x.....','..x.....x.......'], stabDur:[0.5], arpRate:[120], parts:{drums:1,perc:1,bass:1,stabs:1,pad:0,arp:1,lead:0}}),
  hard:      St({label:'Techno · Hardgroove', bpm:136, progs:[[0],[0,0,0,6],[0,0,6,0]], voicing:'close', ride:1, perc:'toms', bass:['offFifth','roll','off'], stab:['..x...x...x...x.','..x.....x.x.....','...x......x.....'], stabDur:[0.75], stabCenter:64}),
  acidtechno:St({label:'Techno · Acid techno', bpm:138, swing:52, progs:[[0]], chord:'triad', voicing:'close', ride:1, perc:'toms', bass:['acid'], stab:['..x...x...x...x.'], stabDur:[0.5], parts:{drums:1,perc:1,bass:1,stabs:0,pad:0,arp:0,lead:0}}),
  meltechno: St({label:'Techno · Melodische techno', bpm:124, swing:50, progs:[[0,5,2,6],[0,6,5,6],[0,0,5,5],[0,3,5,4]], hats:'mel', perc:'shaker', bass:['roll'], stab:['x.......x.......'], stabDur:[6], arpRate:[120], arpDir:['updown','motif'], parts:{drums:1,perc:0,bass:1,stabs:0,pad:1,arp:1,lead:1}}),
  industrial:St({label:'Techno · Industrial techno', bpm:140, scale:'phrygian', swing:50, progs:[[0],[0,0,1,0]], chord:'triad', voicing:'close', hats:'closed16', ride:1, perc:'toms', bass:['roll','offFifth'], stab:['..x...x...x...x.','x..x..x..x..x...'], stabDur:[0.5], stabCenter:60}),
  ambient:   St({label:'Ambient · Ambient (zonder beat)', bpm:90, swing:50, progs:[[0,5],[0,3],[5,3,0,0],[0,2],[0,6,5,3]], kick:'none', clap:'none', hats:'none', perc:'none', bass:['sub'], stab:['x...............'], stabDur:[12], padCenter:62, arpRate:[240,480], arpDir:['motif','updown'], leadK:-2, parts:{drums:0,perc:0,bass:1,stabs:0,pad:1,arp:1,lead:1}}),
  ambtechno: St({label:'Ambient · Ambient techno', bpm:116, swing:54, progs:[[0,5],[0,0,6,6],[0,3]], kick:'soft', clap:'rim', hats:'off8closed', perc:'shaker', bass:['sub','off'], stab:PAT_DUB, stabDur:[1], arpRate:[240], parts:{drums:1,perc:0,bass:1,stabs:1,pad:1,arp:1,lead:0}}),
  electro:   St({label:'Electro · Electro (Detroit)', bpm:130, swing:52, progs:[[0],[0,0,6,5],[0,5]], chord:'seventh', voicing:'close', kick:'electro', clap:'snare24', hats:'closed16', perc:'euclid', bass:['electro'], stab:['..x.......x.....','x.....x.........'], stabDur:[1], arpRate:[120], parts:{drums:1,perc:1,bass:1,stabs:1,pad:0,arp:1,lead:0}})
};
var STYLE_KEYS = Object.keys(STYLES);

var DRUM_MAPS = {
  rd8: {kick:36,clap:39,snare:40,rim:37,ch:42,oh:46,ride:51,tomLo:45,tomMid:47,tomHi:50,congaHi:50,congaMute:47,congaLo:45,shaker:42,cowbell:56},
  gm:  {kick:36,clap:39,snare:38,rim:37,ch:42,oh:46,ride:51,tomLo:45,tomMid:47,tomHi:50,congaHi:63,congaMute:62,congaLo:64,shaker:70,cowbell:56}
};

// ---------- hulpfuncties ----------
function rng(seed){ var a=seed>>>0; return function(){ a=(a+0x6D2B79F5)>>>0; var t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
function pick(r,a){ return a[Math.floor(r()*a.length)]; }
function chance(r,p){ return r()<p; }
function jit(r,n){ return Math.round((r()*2-1)*n); }
function clampV(v){ return Math.max(1,Math.min(127,Math.round(v))); }
function mod12(x){ return ((x%12)+12)%12; }
function shuffle(r,a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(r()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function nt(t,d,n,v,k){ return {t:Math.round(t), d:Math.max(10,Math.round(d)), n:n, v:clampV(v), k:k}; }
function euclid(k,n,rot){ var out=[]; for(var i=0;i<n;i++) out.push(((i+rot)*k)%n < k); return out; }
function degSemis(scale,d){ var iv=SCALES[scale].iv, o=Math.floor(d/7); return iv[((d%7)+7)%7]+12*o; }

// ---------- akkoorden ----------
function chordInfo(key,scale,deg,type){
  var t=[0,2,4,6,8].map(function(k){ return key+degSemis(scale,deg+k); });
  var rel=t.map(function(x){ return x-t[0]; }), root=mod12(t[0]);
  var minor=rel[1]===3, dim=minor&&rel[2]===6, aug=!minor&&rel[2]===8, maj7=rel[3]===11, has9=rel[4]-12===2;
  var tri = dim?'dim':aug?'aug':minor?'m':'';
  var sev = dim?'m7♭5':minor?(maj7?'m(maj7)':'m7'):(maj7?'maj7':(aug?'aug7':'7'));
  var nin = minor?(maj7?'m(maj9)':'m9'):(maj7?'maj9':'9');
  var pcs, name;
  if(type==='triad'){ pcs=t.slice(0,3); name=NAMES[root]+tri; }
  else if(type==='seventh'){ pcs=t.slice(0,4); name=NAMES[root]+sev; }
  else if(type==='quartal'){ pcs=[0,3,6,9].map(function(k){ return key+degSemis(scale,deg+k); }); name=NAMES[root]+' kwarten'; }
  else { pcs=t.slice(0,4).concat(has9&&!dim?[t[4]]:[]); name=NAMES[root]+(has9&&!dim?nin:sev); }
  return {root:root, pcs:pcs.map(mod12), name:name};
}

var TEMPLATES = [
  {q:'',iv:[0,4,7]},{q:'m',iv:[0,3,7]},{q:'7',iv:[0,4,7,10]},{q:'m7',iv:[0,3,7,10]},{q:'maj7',iv:[0,4,7,11]},
  {q:'m9',iv:[0,3,7,10,2]},{q:'maj9',iv:[0,4,7,11,2]},{q:'sus2',iv:[0,2,7]},{q:'sus4',iv:[0,5,7]},{q:'dim',iv:[0,3,6]},{q:'m7♭5',iv:[0,3,6,10]}
];
// herkent een akkoord uit de noten die nu worden vastgehouden
function chordFromNotes(pitches){
  if(!pitches.length) return null;
  var low=Math.min.apply(null,pitches), set={};
  pitches.forEach(function(p){ set[mod12(p)]=1; });
  var pcs=Object.keys(set).map(Number);
  if(pcs.length===1) return {root:pcs[0], pcs:[pcs[0],mod12(pcs[0]+7)], name:NAMES[pcs[0]]+'5'};
  var best=null, bs=-99;
  for(var r=0;r<12;r++) for(var i=0;i<TEMPLATES.length;i++){
    var tp=TEMPLATES[i], hit=0;
    tp.iv.forEach(function(x){ if(set[mod12(r+x)]) hit++; });
    var extra=pcs.length-hit, miss=tp.iv.length-hit;
    var s=hit*2-extra*1.5-miss*1.2+(mod12(low)===r?1.5:0)+(set[r]?0.5:0);
    if(s>bs){ bs=s; best={root:r, tp:tp}; }
  }
  var root=best.root;
  var out=pcs.slice().sort(function(a,b){ return mod12(a-root)-mod12(b-root); });
  if(out[0]!==root) out.unshift(root);
  return {root:root, pcs:out, name:NAMES[root]+best.tp.q};
}

var KK_MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
var KK_MIN=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
function corr(a,b){ var n=a.length, ma=0, mb=0, s=0, sa=0, sb=0, i; for(i=0;i<n;i++){ma+=a[i];mb+=b[i];} ma/=n; mb/=n;
  for(i=0;i<n;i++){ var da=a[i]-ma, db=b[i]-mb; s+=da*db; sa+=da*da; sb+=db*db; } return s/Math.sqrt(sa*sb||1); }
function keyFromHist(h){
  var best={s:-9}, second={s:-9};
  for(var k=0;k<12;k++){ var rot=[]; for(var i=0;i<12;i++) rot.push(h[(i+k)%12]);
    [['major',KK_MAJ],['minor',KK_MIN]].forEach(function(m){ var s=corr(rot,m[1]); var c={key:k,mode:m[0],s:s};
      if(s>best.s){ second=best; best=c; } else if(s>second.s) second=c; }); }
  best.conf=best.s-second.s; return best;
}

function voice(pcs,center,prev){
  var n=pcs.length, best=null, bc=1e9;
  var target = prev ? prev.reduce(function(a,b){return a+b;},0)/prev.length*0.6+center*0.4 : center;
  for(var s=0;s<n;s++){
    var order=pcs.slice(s).concat(pcs.slice(0,s)), notes=[], last=-99;
    order.forEach(function(pc){ var x=pc; while(x<=last) x+=12; notes.push(x); last=x; });
    var mean=notes.reduce(function(a,b){return a+b;},0)/n, k=Math.round((target-mean)/12);
    var v=notes.map(function(x){ return x+12*k; });
    var cost=Math.abs(v.reduce(function(a,b){return a+b;},0)/n-target)*1.2+(v[n-1]-v[0])*0.15;
    if(prev) cost+=v.reduce(function(c,x,i){ return c+Math.abs(x-prev[Math.min(i,prev.length-1)]); },0)/n;
    if(cost<bc){ bc=cost; best=v; }
  }
  return best;
}
function applyVoicing(ch,mode,center,prev){
  var pcs=ch.pcs.slice();
  if(mode==='rootless' && pcs.length>=4) pcs=pcs.slice(1);
  var v=voice(pcs,center,prev);
  if(mode==='spread' && v.length>=3){ v=v.slice(); v[1]+=12; v.sort(function(a,b){return a-b;}); }
  return v;
}

function buildChords(st){
  var out=[], b;
  if(st.follow){ for(b=0;b<st.bars;b++) out.push(st.follow); return out; }
  var r=rng(st.progSeed), prog=pick(r,STYLES[st.style].progs);
  for(b=0;b<st.bars;b++) out.push(chordInfo(st.key,st.scale,prog[b%prog.length],st.chord));
  return out;
}

// ---------- generatoren ----------
var EKICK=['x......x..x.....','x.....x...x...x.','x..x......x..x..','x.........x.x...'];
function isFill(c,b){ return c.fill>0 && (b+1)%c.fill===0; }

function genDrums(c,r){
  var N=[], D=c.dn, T=c.T, E=c.energy;
  function add(t,k,v,d){ N.push(nt(t,d||STEP,D[k],v,k)); }
  var ek=pick(r,EKICK);
  var hat16=[0,.1,.22,.38,.55,.7][E];
  var mask=[]; for(var i=0;i<16;i++) mask.push(i%2===1 && chance(r,hat16));
  var kx = E>=4 && T.kick==='four' && chance(r,.5) ? pick(r,[7,11,15]) : -1;
  var clapK = T.clap==='rim' ? 'rim' : T.clap==='snare24' ? 'snare' : 'clap';
  for(var b=0;b<c.bars;b++){
    var fill=isFill(c,b) && T.kick!=='none';
    for(var s=0;s<16;s++){
      var t=(b*16+s)*STEP;
      if(T.kick==='four' && s%4===0) add(t,'kick',112+jit(r,6));
      if(T.kick==='soft' && s%4===0) add(t,'kick',88+jit(r,6));
      if(T.kick==='electro' && ek[s]==='x') add(t,'kick',(s===0?115:100)+jit(r,6));
      if(s===kx && b%2===1) add(t,'kick',78);
      if(T.clap!=='none' && (s===4||s===12) && !(fill&&s===12)) add(t,clapK,98+jit(r,8));
      if(T.hats==='open8' && s%4===2) add(t,'oh',88+jit(r,8),STEP*2);
      if(T.hats==='off8closed' && s%4===2) add(t,'ch',94+jit(r,8));
      if(T.hats==='mel'){ if(s%4===2) add(t,'ch',92+jit(r,6)); else if(s%4===0 && s>0) add(t,'ch',58+jit(r,6)); if(s===14 && b%2===1) add(t,'oh',80,STEP*2); }
      if(T.hats==='closed16'){ add(t,'ch',(s%4===2?100:s%2?62:74)+jit(r,6)); if(s===14 && E>=3) add(t,'oh',84,STEP*2); }
      if(T.hats!=='none' && T.hats!=='closed16' && mask[s]) add(t,'ch',52+jit(r,10));
      if(T.ride && E>=2 && s%2===0) add(t,'ride',(s%4===2?84:62)+jit(r,6),STEP*2);
      if(fill && s>=12) add(t,'snare',70+(s-12)*12+jit(r,4));
    }
  }
  return N;
}

function genPerc(c,r){
  var N=[], D=c.dn, T=c.T, E=c.energy, b, s;
  function add(t,k,v){ N.push(nt(t,STEP,D[k],v,k)); }
  if(T.perc==='none') return N;
  if(T.perc==='toms'){
    var slots=shuffle(r,[1,2,3,5,6,7,9,10,11,13,14,15]).slice(0,4+E);
    var pat=slots.map(function(x){ return {s:x,k:pick(r,['tomLo','tomMid','tomHi','tomMid']),v:80+Math.floor(r()*35)}; });
    var rim=shuffle(r,[3,6,10,13]).slice(0,2);
    for(b=0;b<c.bars;b++){
      pat.forEach(function(p){ var x=(isFill(c,b)&&chance(r,.5))?(p.s+1)%16:p.s; add((b*16+x)*STEP,p.k,p.v); });
      if(E>=3) rim.forEach(function(x){ add((b*16+x)*STEP,'rim',90); });
      if(E>=2) for(s=1;s<16;s+=2) add((b*16+s)*STEP,'shaker',s%4===3?58:44);
    }
    return N;
  }
  if(T.perc==='euclid'){
    var e1=euclid(3+(E>3?2:0),16,Math.floor(r()*16)), e2=euclid(5,16,Math.floor(r()*16)), e3=euclid(3,8,Math.floor(r()*8));
    var k2=pick(r,['congaHi','tomMid','cowbell']);
    for(b=0;b<c.bars;b++) for(s=0;s<16;s++){
      var t=(b*16+s)*STEP;
      if(e1[s]) add(t,'rim',86+jit(r,8));
      if(E>=2 && e2[s] && s%4!==0) add(t,k2,70+jit(r,10));
      if(E>=4 && e3[s%8]) add(t,'shaker',56);
    }
    return N;
  }
  if(T.perc==='shaker'){
    var rs=shuffle(r,[3,7,11,14]).slice(0,1+Math.floor(E/2));
    for(b=0;b<c.bars;b++) for(s=0;s<16;s++){
      if(E>=2 || s%2===1) add((b*16+s)*STEP,'shaker',s%4===2?66:(s%2?52:40));
      if(rs.indexOf(s)>=0 && E>=3) add((b*16+s)*STEP,'rim',80);
    }
    return N;
  }
  var cslots=[3,6,7,10,11,14,15,2,9,13], k=3+Math.min(5,Math.floor(E*0.9));
  var cp=shuffle(r,cslots).slice(0,k).map(function(x){ return {s:x,k:pick(r,['congaHi','congaHi','congaMute','congaLo']),v:72+Math.floor(r()*40)}; });
  var vp=cp.map(function(p){ return {s:chance(r,.35)?(p.s+1)%16:p.s,k:p.k,v:p.v}; });
  var rims=shuffle(r,[3,7,10,11,13,14]).slice(0,2);
  for(b=0;b<c.bars;b++){
    (b%4===3?vp:cp).forEach(function(p){ add((b*16+p.s)*STEP,p.k,p.v); });
    if(E>=2) for(s=0;s<16;s++) if(s%2===1||E>=4) add((b*16+s)*STEP,'shaker',s%4===2?66:(s%2?50:40));
    if(chance(r,.3)) rims.forEach(function(x){ add((b*16+x)*STEP,'rim',84+jit(r,8)); });
    if(c.style==='deep' && E>=3 && b%2===1) add((b*16+14)*STEP,'cowbell',80);
  }
  return N;
}

function bassRoot(pc){ var x=pc+36; if(x>43) x-=12; return x; }
function genBass(c,r){
  var N=[], T=c.T, E=c.energy, mode=pick(r,T.bass);
  var SYN=['..x..x....x..x..','..x...xx..x...x.','...x..x...x..xx.','.x..x...x.x...x.'];
  var ELE=['x..x..x...x..x..','x.x...x.x..x....','..x.x...x..x.x..'];
  var syn=pick(r,SYN), ele=pick(r,ELE);
  var synN=[]; for(var i=0;i<16;i++) synN.push(pick(r,[0,0,0,1,2,3]));
  var acid=[]; for(i=0;i<16;i++) acid.push({on:chance(r,0.5+0.07*E)||i===0, tone:pick(r,[0,0,0,1,2,3,1]), acc:chance(r,.3), slide:chance(r,.2)});
  for(var b=0;b<c.bars;b++){
    var ch=c.chords[b], R=bassRoot(ch.root), nR=bassRoot(c.chords[(b+1)%c.bars].root);
    var tones=[R,R+12]; ch.pcs.forEach(function(pc){ var x=R+mod12(pc-ch.root); if(x!==R) tones.push(x); });
    tones=tones.filter(function(x,j){ return tones.indexOf(x)===j; });
    var fifth=tones.indexOf(R+7)>=0?R+7:(tones[2]||R+12);
    function at(s,n,v,d){ N.push(nt((b*16+s)*STEP,d,n,v)); }
    for(var s=0;s<16;s++){
      if(mode==='off' && s%4===2) at(s,(E>=3&&s===14&&b%2)?R+12:R,104+jit(r,6),STEP*1.6);
      if(mode==='push'){ if(s%4===2) at(s,R,104+jit(r,6),STEP*1.6); if(s===15) at(s,nR+(nR===R?12:0),86,STEP*0.9); }
      if(mode==='synco' && syn[s]==='x') at(s,tones[synN[s]%tones.length],96+jit(r,8),STEP*1.4);
      if(mode==='gallop'){ if(s%4===2) at(s,R,100,STEP*0.9); if(s%4===3) at(s,s===15?fifth:R+12,80,STEP*0.7); }
      if(mode==='roll' && s%4!==0) at(s,R,(s%4===2?104:76)+jit(r,4),STEP*0.8);
      if(mode==='offFifth' && s%4===2) at(s,(s===6||s===14)&&E>=2?fifth:R,104,STEP*1.2);
      if(mode==='electro' && ele[s]==='x') at(s,(s%8===6&&E>=2)?R+12:R,(s===0?112:96)+jit(r,6),STEP*0.9);
      if(mode==='acid' && acid[s].on) at(s,tones[acid[s].tone%tones.length],acid[s].acc?120:84,STEP*(acid[s].slide?1.15:0.8));
      if(mode==='sub' && s===0) at(0,R,96,BAR*0.95);
      if(mode==='sub' && s===10 && E>=3) at(s,fifth,70,STEP*5);
    }
  }
  return N;
}

function genStabs(c,r){
  var N=[], T=c.T, p1=pick(r,T.stab), p2=pick(r,T.stab), dur=pick(r,T.stabDur)*STEP, prev=null;
  for(var b=0;b<c.bars;b++){
    var v=applyVoicing(c.chords[b],c.voicing,T.stabCenter,prev); prev=v;
    var pat=(c.energy>=3 && b%4===3)?p2:p1, first=true;
    for(var s=0;s<16;s++) if(pat[s]==='x'){
      var vel=first?104:88+jit(r,8); first=false;
      v.forEach(function(n,i){ var x=nt((b*16+s)*STEP,dur,n,vel); x.si=i; N.push(x); });
    }
  }
  return N;
}
function genPad(c,r){
  var N=[], prev=null, b=0;
  while(b<c.bars){
    var run=1; while(b+run<c.bars && c.chords[b+run].name===c.chords[b].name && run<4) run++;
    var v=applyVoicing(c.chords[b],c.voicing==='rootless'?'close':c.voicing,c.T.padCenter,prev); prev=v;
    v.forEach(function(n,i){ var x=nt(b*BAR,run*BAR-STEP/2,n,70+jit(r,6)); x.si=i; N.push(x); });
    b+=run;
  }
  return N;
}
function genArp(c,r){
  var N=[], E=c.energy, T=c.T;
  var rate=c.arpRate||pick(r,T.arpRate), dir=c.arpDir||pick(r,T.arpDir), span=12*c.arpOct;
  var motif=[]; for(var i=0;i<8;i++) motif.push(Math.floor(r()*9));
  var rest=[]; for(i=0;i<32;i++) rest.push(chance(r,Math.max(0,0.32-0.05*E)));
  for(var b=0;b<c.bars;b++){
    var pcs=c.chords[b].pcs, lad=[];
    for(var p=62;p<=62+span;p++) if(pcs.indexOf(mod12(p))>=0) lad.push(p);
    var L=lad.length, idx=0;
    for(var t=0;t<BAR;t+=rate, idx++){
      if(rest[idx%32]) continue;
      var j;
      if(dir==='up') j=idx%L;
      else if(dir==='down') j=L-1-(idx%L);
      else if(dir==='updown'){ var per=Math.max(1,2*(L-1)), m=idx%per; j=m<L?m:per-m; }
      else if(dir==='random') j=Math.floor(r()*L);
      else j=motif[idx%8]%L;
      var onBeat=(t%480)===240;
      N.push(nt(b*BAR+t,rate*0.8,lad[j],(onBeat?96:80)+jit(r,6)));
    }
  }
  return N;
}
function genLead(c,r){
  var N=[], E=Math.max(1,c.energy+c.T.leadK), key=c.key, sc=c.scale, mel=SCALES[sc].mel;
  var base=72+key-(key>6?12:0);
  function pitch(d){ return base+degSemis(sc,d); }
  function inMel(d){ return !mel || mel.indexOf(mod12(degSemis(sc,d)))>=0; }
  var k=Math.max(2,Math.min(10,3+E)), chosen={}, cnt=0;
  function w(s){ return s%8===0?1.2:s%4===0?1:s%2===0?2:1.1; }
  while(cnt<k){ var tot=0, ws=[], i; for(i=0;i<32;i++){ ws.push(chosen[i]?0:w(i)); tot+=ws[i]; }
    var x=r()*tot; for(i=0;i<32;i++){ x-=ws[i]; if(x<=0){ chosen[i]=1; cnt++; break; } } }
  var on=Object.keys(chosen).map(Number).sort(function(a,b){return a-b;});
  var d=pick(r,[0,2,4]), degs=[];
  for(i=0;i<on.length;i++){ if(!inMel(d)) d+=1; degs.push(d); d=Math.max(-3,Math.min(9,d+pick(r,[-2,-1,-1,0,1,1,2,3]))); }
  function snap(dg,ch){ var o=[0,-1,1,-2,2]; for(var j=0;j<o.length;j++) if(ch.pcs.indexOf(mod12(key+degSemis(sc,dg+o[j])))>=0) return dg+o[j]; return dg; }
  for(var p=0;p<Math.ceil(c.bars/2);p++){
    var vari=p%4===3;
    for(i=0;i<on.length;i++){
      var s=on[i], bar=p*2+Math.floor(s/16); if(bar>=c.bars) continue;
      var nx=i+1<on.length?on[i+1]:32, dg=degs[i];
      if(vari && i>=on.length-2) dg+=2;
      if(s%8===0 || (nx-s)>=4) dg=snap(dg,c.chords[bar]);
      N.push(nt((p*32+s)*STEP,Math.min(6,nx-s)*STEP*(0.7+r()*0.25),pitch(dg),88+jit(r,10)));
    }
  }
  return N;
}
var GENS={drums:genDrums,perc:genPerc,bass:genBass,stabs:genStabs,pad:genPad,arp:genArp,lead:genLead};

// variatie over de maten: noten verschuiven, wegvallen, ghost-hats
function evolve(notes,amt,bars,r,dn,isDrum){
  if(amt<=0) return notes;
  var out=[];
  notes.forEach(function(n){
    var b=Math.floor(n.t/BAR), phase=(b%4)/3, str=amt*(0.25+0.75*phase)*(b===0?0:1);
    var pos=n.t%BAR;
    var keep = n.k==='kick' || (pos===0);
    if(!keep && chance(r,str*0.35)) return;
    if(!keep && n.si===undefined && chance(r,str*0.25)){ var sh=chance(r,.5)?STEP:-STEP; var np=pos+sh; if(np>=0&&np<BAR) n=Object.assign({},n,{t:n.t+sh}); }
    out.push(n);
  });
  if(isDrum && dn) for(var b=1;b<bars;b++) if(chance(r,amt*0.8)){ var s=pick(r,[1,3,5,9,11,13,15]); out.push(nt((b*16+s)*STEP,STEP,dn.ch,48+Math.floor(r()*18),'ch')); }
  return out;
}
function tidy(notes){
  var by={};
  notes.forEach(function(n){ (by[n.n]=by[n.n]||[]).push(n); });
  Object.keys(by).forEach(function(k){ var a=by[k].sort(function(x,y){return x.t-y.t;});
    for(var i=0;i<a.length-1;i++) if(a[i].t===a[i+1].t){ a[i+1].dup=1; } else if(a[i].t+a[i].d>a[i+1].t) a[i].d=Math.max(10,a[i+1].t-a[i].t-1); });
  return notes.filter(function(n){ return !n.dup; }).sort(function(a,b){ return a.t-b.t||a.n-b.n; });
}
function swingNotes(notes,sw){
  var off=Math.round((sw-50)/50*STEP);
  return notes.map(function(n){ var st=n.t/STEP; return (Number.isInteger(st)&&st%2===1)?Object.assign({},n,{t:n.t+off}):n; });
}

