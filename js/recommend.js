// =====================================================================
//  Van analyse naar Groove Partner v2-instellingen
// =====================================================================
var REC = (function(){
  var ROLES=['drums','perc','bass','stabs','pad','arp','lead'];
  var ROLE_NL={drums:'Drums',perc:'Percussie',bass:'Bas',stabs:'Akkoord-stabs',pad:'Pad',arp:'Arp / pluck',lead:'Melodie'};
  var CHORD_LABEL={triad:'Drieklank',seventh:'Septiem (7)',ninth:'Negen (9)',quartal:'Kwarten (Detroit / dub)'};
  var FILL_LABEL={0:'Uit',4:'4 maten',8:'8 maten',16:'16 maten'};
  var COLORS={drums:'#ff8a2a',perc:'#f2c14e',bass:'#e23b2e',stabs:'#ff6b9a',pad:'#9d8cff',arp:'#4fc3f7',lead:'#6ee7a8'};

  // exact dezelfde opbouw als gpBuild() in de Scripter
  function buildPart(o){
    var T=STYLES[o.style];
    var c={role:o.role, style:o.style, T:T, key:o.key, scale:o.scale, chord:o.chord||T.chord, voicing:o.voicing||T.voicing,
      bars:o.bars, energy:o.energy, progSeed:o.prog*7919+13, fill:o.fill, arpRate:o.arpRate||0, arpDir:o.arpDir||null,
      arpOct:o.arpOct||2, follow:null, dn:o.dmap==='gm'?DRUM_MAPS.gm:DRUM_MAPS.rd8};
    if(o.chordList && o.chordList.length){ c.chords=[]; var last=null; for(var bi=0;bi<c.bars;bi++){ var ch=o.chordList[bi]||last; if(!ch) ch=o.chordList.find(function(x){ return x; }); c.chords.push(ch); last=ch; } }
    else c.chords=buildChords(c);
    var seed=o.variant*104729+ROLES.indexOf(c.role)*31+7, r=rng(seed);
    var ns=GENS[c.role](c,r), drum=c.role==='drums'||c.role==='perc';
    ns=evolve(ns,o.evo/100,c.bars,rng(seed+999),c.dn,drum);
    if(c.role!=='pad') ns=swingNotes(ns,o.swing);
    ns=tidy(ns);
    var oct=drum?0:(o.oct||0)*12, gate=drum?1:(o.gate||100)/100, vs=(o.vel||100)/100;
    return {notes:ns.map(function(n){ return {t:n.t, d:Math.max(10,Math.round(n.d*gate)), n:Math.max(0,Math.min(127,n.n+oct)), v:Math.max(1,Math.min(127,Math.round(n.v*vs))), k:n.k, si:n.si||0}; }),
      chords:c.chords, beats:c.bars*4};
  }

  function styleScores(A){
    var list=STYLE_KEYS.map(function(k){
      var T=STYLES[k], s=0;
      s+=3*Math.exp(-0.5*Math.pow((A.bpm-T.bpm)/5,2));
      s+=1.2*Math.exp(-0.5*Math.pow((A.swing-T.swing)/4,2));
      var ok={four:['four'],broken:['electro'],soft:['soft','four'],none:['none']}[A.kick]||[];
      if(ok.indexOf(T.kick)>=0) s+=2;
      if(T.kick==='none' && A.kick!=='none') s-=3;
      if(A.kick==='none' && T.kick!=='none') s-=1;
      var single=T.progs.filter(function(p){ return p.every(function(x){ return x===p[0]; }); }).length/T.progs.length>=0.4;
      if(A.uniqueChords<=1) s+=single?1.5:-0.5; else s+=single?-0.8:1;
      var fam=SCALES[T.scale].iv[2]===3, afam=SCALES[A.scale].iv[2]===3;
      s+=fam===afam?0.6:-0.4; if(T.scale===A.scale) s+=0.4;
      if(A.hats==='closed16' && T.hats==='closed16') s+=0.8;
      if(A.energy>=4 && ['hard','acidtechno','industrial'].indexOf(k)>=0) s+=0.4;
      if(A.energy<=2 && ['ambient','ambtechno','dub','deep','lofi'].indexOf(k)>=0) s+=0.4;
      return {key:k, s:s};
    });
    var sum=list.reduce(function(a,x){ return a+Math.exp(x.s*1.4); },0);
    list.forEach(function(x){ x.pct=Math.round(Math.exp(x.s*1.4)/sum*100); });
    return list.sort(function(a,b){ return b.s-a.s; });
  }

  function matchProgression(style,A,chord){
    var det=A.chords.map(function(c){ return c.root; }), best={variant:1, score:0, names:[]};
    var cnt=det.filter(function(x){ return x>=0; }).length; if(!cnt) return best;
    for(var v=1;v<=100;v++){
      var ch=buildChords({style:style,key:A.key,scale:A.scale,bars:8,progSeed:v*7919+13,chord:chord}), m=0;
      for(var i=0;i<det.length;i++) if(det[i]>=0 && ch[i%8].root===det[i]) m++;
      var sc=m/cnt; if(sc>best.score+1e-9){ best={variant:v, score:sc, names:ch.slice(0,4).map(function(x){ return x.name; })}; }
    }
    if(!best.names.length) best.names=buildChords({style:style,key:A.key,scale:A.scale,bars:8,progSeed:1*7919+13,chord:chord}).slice(0,4).map(function(x){return x.name;});
    return best;
  }

  function chordTypeFor(A){ return A.chordSize<=3.3?'triad':A.chordSize<=4.3?'seventh':'ninth'; }

  function pickRoles(A,T){
    var r=[];
    if(!A.has.drums && T.kick!=='none') r.push('drums');
    if(!A.has.bass) r.push('bass');
    if(A.has.drums && T.perc!=='none') r.push('perc');
    if(A.has.chords){ r.push(T.parts.arp?'arp':'lead'); if(T.parts.pad && A.register==='hoog') r.push('pad'); }
    else { r.push(T.parts.pad?'pad':'stabs'); if(T.parts.stabs) r.push('stabs'); else if(T.parts.arp) r.push('arp'); }
    return r.filter(function(x,i){ return r.indexOf(x)===i; }).slice(0,4);
  }

  function targetDensity(role,E){ return {drums:10+E*3, perc:4+E*2.5, bass:3+E*1.5, stabs:2+E, pad:1, arp:6+E*1.6, lead:1.2+E*0.6}[role]; }
  function bestVariant(base,A){
    var best=1, bs=-1e9, bars=base.bars;
    for(var v=1;v<=30;v++){
      var p=buildPart(Object.assign({},base,{variant:v})), per=p.notes.length/bars, s=-Math.abs(per-targetDensity(base.role,base.energy));
      if(base.role==='bass'||base.role==='perc'){
        p.notes.forEach(function(n){ var st=Math.round(n.t/STEP)%16; if(A.kickProfile[st]>0.55) s-= base.role==='bass'?0.35:0.15; });
      }
      if(s>bs){ bs=s; best=v; }
    }
    return best;
  }

  function recommend(A, chosenStyle){
    var scores=styleScores(A);
    var candidates=chosenStyle?[{key:chosenStyle,pct:100}]:scores.slice(0,3);
    var chord=chordTypeFor(A), pick=null;
    candidates.forEach(function(c){
      var m=matchProgression(c.key,A,chord), comb=c.pct/100*0.6+m.score*0.4;
      if(!pick || comb>pick.comb) pick={style:c.key, match:m, comb:comb, pct:c.pct};
    });
    var st=pick.style, T=STYLES[st], weakChords = A.uniqueChords>=2 && pick.match.score<0.5;
    var roles=pickRoles(A,T), chNord=1;
    var house=['deep','jazzy','chicago','acidhouse','melodic','prog','lofi'].indexOf(st)>=0, amb=st==='ambient'||st==='ambtechno';
    var recs=roles.map(function(role){
      var drum=role==='drums'||role==='perc';
      var o={role:role, style:st, key:A.key, scale:A.scale, chord:chord, voicing:null, bars:8, energy:Math.max(1,Math.min(5,A.energy+(role==='perc'?-1:0))),
        prog:pick.match.variant, variant:1, evo:amb?40:(st==='hypno'?30:20), fill:drum?8:8, swing:A.swing,
        prob:(role==='perc'&&['hypno','minimal','dub'].indexOf(st)>=0)?92:100, hTime:amb?8:house?4:2, hVel:6, gate:100,
        strum:(role==='stabs'&&['deep','jazzy','lofi'].indexOf(st)>=0)?8:(role==='pad'&&amb?12:0),
        arpRate:0, arpDir:null, arpOct:2, listen:weakChords&&!drum?1:0,
        oct: role==='pad' ? (A.register==='hoog'?-1:A.register==='laag'?1:0) : 0, vel:100, dmap:'rd8',
        ch: drum?10:(role==='bass'?1:(role==='pad'||role==='stabs')?2:3)};
      o.variant=bestVariant(o,A);
      return {role:role, opts:o, why:why(role,A,T,pick)};
    });
    return {style:st, styleScores:scores, match:pick.match, chordType:chord, weakChords:weakChords, recs:recs};
  }

  function why(role,A,T,pick){
    var prog=pick.match.names.join(' → ');
    return {
      drums:'Je opnames hebben nog geen drums. Dit patroon past bij '+T.label.split('· ')[1]+' op '+A.bpm+' BPM.',
      perc:'Vult de ruimte tussen je RD-8-hits en maakt de groove breder, zonder op je kick te zitten.',
      bass:'Er zit nog geen laag in je opnames. De bas volgt de grondtonen ('+prog+') en speelt naast je kick.',
      stabs:'Korte akkoordslagen geven ritme en kleur boven je '+(A.has.chords?'synth':'drums')+'.',
      pad:'Een zacht tapijt onder alles. Staat '+(A.register==='hoog'?'een octaaf lager, onder':'in een ander register dan')+' je Nord.',
      arp:'Je Nord speelt al akkoorden; een arp laat die akkoorden bewegen in 16e noten.',
      lead:'Een kort motief met vraag en antwoord dat op de akkoordtonen landt.'
    }[role];
  }

  // Scripter-instellingen als leesbare lijst (namen zoals in de plug-in)
  function settingsList(o){
    var L=[['Spoor',ROLE_NL[o.role]],['Stijl',STYLES[o.style].label],['Grondtoon',NAMES[o.key]],['Toonladder',SCALES[o.scale].label],
      ['Akkoordtype',CHORD_LABEL[o.chord]],['Akkoorden-variant',o.prog]];
    if(o.role==='stabs'||o.role==='pad') L.push(['Voicing','Stijl (auto)']);
    L.push(['Lengte patroon',o.bars+' maten'],['Energie',o.energy],['Swing',o.swing+'%'],['Spoor-variant',o.variant],['Evolutie',o.evo+'%']);
    if(o.role==='drums'||o.role==='perc') L.push(['Fill elke',FILL_LABEL[o.fill]]);
    L.push(['Kans per noot',o.prob+'%'],['Timing-humanize',o.hTime+' ms'],['Velocity-humanize',o.hVel]);
    if(o.role!=='drums'&&o.role!=='perc') L.push(['Nootlengte',o.gate+'%']);
    if(o.role==='stabs'||o.role==='pad') L.push(['Strum',o.strum+' ms']);
    if(o.role==='arp') L.push(['Arp-snelheid','Stijl (auto)'],['Arp-richting','Stijl (auto)'],['Arp-bereik','2 octaven']);
    L.push(['Luisteren',o.listen?'Akkoorden volgen':'Uit']);
    if(o.role!=='drums'&&o.role!=='perc') L.push(['Octaaf',o.oct]);
    L.push(['Volume',o.vel+'%']);
    if(o.role==='drums'||o.role==='perc') L.push(['Drumnoten',o.dmap==='gm'?'Logic / General MIDI':'RD-8']);
    L.push(['MIDI-kanaal',o.ch],['Toetsenbord doorlaten','Aan']);
    return L;
  }

  return {ROLES:ROLES, ROLE_NL:ROLE_NL, COLORS:COLORS, buildPart:buildPart, recommend:recommend, settingsList:settingsList, styleScores:styleScores};
})();
