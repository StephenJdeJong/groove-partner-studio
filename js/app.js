// =====================================================================
//  Groove Partner Studio · interface
// =====================================================================
(function(){
  var $=function(id){ return document.getElementById(id); };
  var st={tracks:[], A:null, R:null, style:null, startBar:1, bars:8, parts:[], mute:{}, solo:null, vol:{}, include:{}, nextId:1, busy:false};
  var ROLE_OPTS=[['auto','Auto'],['drums','Drums'],['synth','Synth / akkoorden'],['bass','Bas'],['other','Overig']];
  var ROLE_USE={drums:'Drums',synth:'Synth / akkoorden',bass:'Bas',other:'Overig'};
  var TCOL=['#d9d4cb','#a9bdd3','#cbb59d','#a8cdb9','#c9a9cf'];
  var ROMAN=['I','II','III','IV','V','VI','VII'];
  var PRIMARY=['Spoor','Stijl','Grondtoon','Toonladder','Akkoordtype','Akkoorden-variant','Lengte patroon','Energie','Swing','Spoor-variant','Luisteren','MIDI-kanaal'];
  var HL=['Stijl','Grondtoon','Toonladder','Akkoorden-variant','Spoor-variant'];

  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function toast(t){ var el=$('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(function(){ el.classList.remove('show'); },3000); }
  function keyName(k,s){ return NAMES[k]+' '+SCALES[s].label.replace(/ \(.*\)/,'').toLowerCase(); }
  function styleShort(k){ return STYLES[k].label.split(' · ')[1]; }
  function fmtT(s){ var m=Math.floor(s/60); return m+':'+(s-m*60).toFixed(2).padStart(5,'0'); }

  // ---------- bestanden ----------
  async function addFiles(list){
    var ac=ENGINE.ctx(), added=0;
    for(var i=0;i<list.length;i++){
      var f=list[i];
      try{ var buf=await ac.decodeAudioData(await f.arrayBuffer());
        st.tracks.push({id:'t'+(st.nextId++), name:f.name.replace(/\.[^.]+$/,''), buffer:buf, role:'auto', col:TCOL[st.tracks.length%TCOL.length]}); added++; }
      catch(e){ toast('Kan '+f.name+' niet lezen. Exporteer als WAV en probeer opnieuw.'); }
    }
    document.body.classList.toggle('has-audio',st.tracks.length>0);
    if(!added) return;
    renderLanes();
    if(st.tracks.length===1) toast('Voeg nog een spoor toe voor een betere analyse (bijv. drums en synth los).');
    runAnalysis();
  }

  function prog(t,p){ $('progTxt').textContent=t; $('progBar').style.width=Math.round(p*100)+'%'; }
  async function runAnalysis(){
    if(st.busy) return; st.busy=true; stop();
    $('progress').hidden=false; $('reanalyze').disabled=true;
    try{
      st.A=await DSP.analyze(st.tracks,prog);
      st.A.keyFound={key:st.A.key, scale:st.A.scale};
      recompute();
    }catch(e){ console.error(e); toast('Analyse mislukt: '+e.message); }
    $('progress').hidden=true; $('reanalyze').disabled=false; st.busy=false;
  }
  function recompute(){
    st.R=REC.recommend(st.A,st.style);
    st.R.recs.forEach(function(r){ if(st.include[r.role]===undefined) st.include[r.role]=true; });
    buildParts(); renderAll();
  }
  function buildParts(){
    st.parts=st.R.recs.map(function(r){ var p=REC.buildPart(r.opts); return {id:'g-'+r.role, role:r.role, notes:p.notes, beats:p.beats, rec:r}; });
  }

  // ---------- tijdlijn ----------
  function region(){
    var A=st.A, barSec=A?A.barSec:2, down=A?A.downbeat:0;
    return {startBar:st.startBar, bars:st.bars, barSec:barSec, bpm:A?A.bpmRaw:120, startSec:down+(st.startBar-1)*barSec};
  }
  function renderRuler(){
    var r=$('ruler'); r.style.gridTemplateColumns='repeat('+st.bars+',minmax(0,1fr))';
    var h=''; for(var i=0;i<st.bars;i++) h+='<span>'+(st.startBar+i)+'</span>'; r.innerHTML=h;
    $('startBar').textContent=st.startBar;
  }
  function renderLanes(){
    var h=st.tracks.map(function(t){
      var auto = t.autoRole ? '<small>Herkend als '+ROLE_USE[t.autoRole]+'</small>' : '<small>Nog niet geanalyseerd</small>';
      return '<div class="lane" data-id="'+t.id+'" style="--c:'+t.col+'"><div class="lhead">'+
        '<div class="nm"><span title="'+esc(t.name)+'">'+esc(t.name)+'</span></div>'+
        '<div class="row"><select data-role="'+t.id+'" aria-label="Rol van dit spoor">'+ROLE_OPTS.map(function(o){ return '<option value="'+o[0]+'"'+(t.role===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('')+'</select>'+
        '<button data-m="'+t.id+'" title="Dempen">M</button><button data-s="'+t.id+'" title="Solo">S</button><button data-x="'+t.id+'" title="Verwijderen">✕</button></div>'+
        '<div class="row"><small>Vol</small><input type="range" min="0" max="150" value="'+(st.vol[t.id]==null?100:st.vol[t.id])+'" data-v="'+t.id+'" aria-label="Volume"></div>'+auto+
        '</div><div class="clip"><canvas></canvas></div></div>';
    }).join('');
    if(st.parts.length){
      h+='<div class="lane-sep">Aanbevolen sporen · voorbeeld</div>';
      h+=st.parts.map(function(p){
        var inc=st.include[p.role];
        return '<div class="lane gen'+(inc?'':' dim')+'" data-id="'+p.id+'" style="--c:'+REC.COLORS[p.role]+'"><div class="lhead">'+
          '<div class="nm"><span>'+REC.ROLE_NL[p.role]+'</span></div>'+
          '<div class="row"><button data-vd="'+p.role+'" aria-label="Vorige variant">‹</button><small>Variant <b>'+p.rec.opts.variant+'</b></small><button data-vu="'+p.role+'" aria-label="Volgende variant">›</button>'+
          '<button data-m="'+p.id+'">M</button><button data-s="'+p.id+'">S</button></div>'+
          '<small>'+(inc?'Speelt mee in preview en export':'Uit · zet aan in Aanbeveling')+'</small></div><div class="clip"><canvas></canvas></div></div>';
      }).join('');
    }
    $('lanes').innerHTML=h;
    syncButtons(); drawAll();
  }
  function syncButtons(){
    document.querySelectorAll('[data-m]').forEach(function(b){ b.classList.toggle('on',!!st.mute[b.dataset.m]); });
    document.querySelectorAll('[data-s]').forEach(function(b){ b.classList.toggle('on',st.solo===b.dataset.s); });
  }
  function prep(cv){ var w=cv.clientWidth, h=cv.clientHeight, d=devicePixelRatio||1; cv.width=w*d; cv.height=h*d; var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h); return [g,w,h]; }
  function grid(g,w,h){ for(var i=0;i<st.bars*4;i++){ g.fillStyle=i%4===0?'#2e3238':'#1d2024'; g.fillRect(Math.round(i/(st.bars*4)*w),0,1,h); } }
  function drawAll(){
    var R=region();
    document.querySelectorAll('.lane').forEach(function(el){
      var id=el.dataset.id, cv=el.querySelector('canvas'); if(!cv.clientWidth) return;
      var x=prep(cv), g=x[0], w=x[1], h=x[2]; grid(g,w,h);
      var t=st.tracks.find(function(q){ return q.id===id; });
      if(t){
        var d=t.buffer.getChannelData(0), sr=t.buffer.sampleRate, a0=R.startSec*sr, len=R.bars*R.barSec*sr;
        g.fillStyle=t.col;
        for(var px=0;px<w;px++){ var m=0, a=Math.floor(a0+px/w*len), b=Math.floor(a0+(px+1)/w*len); for(var i=a;i<b&&i<d.length;i+=6){ var v=Math.abs(d[i]); if(v>m) m=v; } var bh=Math.min(1,m*1.1)*(h-10); g.fillRect(px,(h-bh)/2,1,Math.max(1,bh)); }
        return;
      }
      var p=st.parts.find(function(q){ return q.id===id; }); if(!p) return;
      var off=((st.startBar-1)*4)%p.beats, spanB=st.bars*4, items=[];
      for(var rep=0; rep*p.beats<off+spanB; rep++) p.notes.forEach(function(n){ var bt=rep*p.beats+n.t/PPQ-off; if(bt>=0 && bt<spanB) items.push({b:bt,d:n.d/PPQ,n:n.n,v:n.v,k:n.k}); });
      if(!items.length) return;
      var drum=p.role==='drums'||p.role==='perc', ys;
      if(drum){ var ks=[]; items.forEach(function(n){ if(ks.indexOf(n.k)<0) ks.push(n.k); }); var rh=(h-10)/ks.length; ys=function(n){ return [5+ks.indexOf(n.k)*rh,rh]; }; }
      else { var lo=Math.min.apply(null,items.map(function(n){return n.n;}))-2, hi=Math.max.apply(null,items.map(function(n){return n.n;}))+2, rh2=(h-10)/(hi-lo+1); ys=function(n){ return [5+(hi-n.n)*rh2,Math.max(2,rh2)]; }; }
      g.fillStyle=REC.COLORS[p.role];
      items.forEach(function(n){ var y=ys(n); g.globalAlpha=0.35+0.65*n.v/127; g.fillRect(n.b/spanB*w,y[0],Math.max(2,n.d/spanB*w-1),Math.max(2,y[1]-1)); });
      g.globalAlpha=1;
    });
  }

  // ---------- paneel: aanbeveling ----------
  function renderRec(){
    var A=st.A, R=st.R; $('recIntro').hidden=true;
    var top=R.styleScores.slice(0,5), chosen=R.style;
    var h='<div class="hero"><small>'+(st.style?'Gekozen stijl':'Beste match voor je opnames')+'</small><h2>'+esc(styleShort(chosen))+'</h2>'+
      '<p>'+A.bpm+' BPM · '+keyName(A.key,A.scale)+' · akkoorden '+R.match.names.join(' → ')+' · akkoord-match '+Math.round(R.match.score*100)+'%</p></div>';
    h+='<div class="chips"><button class="chip'+(st.style?'':' on')+'" data-style="">Auto</button>'+top.map(function(s){ return '<button class="chip'+(st.style===s.key?' on':'')+'" data-style="'+s.key+'">'+esc(styleShort(s.key))+' '+s.pct+'%</button>'; }).join('')+'</div>';
    h+='<p><button class="primary" data-tostudio="1">Open alles in de Studio →</button></p>';
    if(R.weakChords) h+='<p class="note">Je akkoorden wijken af van de vaste verlopen in Groove Partner. Daarom staat <b>Luisteren</b> op <b>Akkoorden volgen</b>: zet de MIDI van je Nord op het spoor en Groove Partner volgt jouw akkoorden exact.</p>';
    h+=R.recs.map(function(r){
      var L=REC.settingsList(r.opts), main=L.filter(function(x){ return PRIMARY.indexOf(x[0])>=0; }), rest=L.filter(function(x){ return PRIMARY.indexOf(x[0])<0; });
      var row=function(x){ return '<tr><td>'+x[0]+'</td><td'+(HL.indexOf(x[0])>=0?' class="hl"':'')+'>'+esc(x[1])+'</td></tr>'; };
      return '<article class="card" style="--c:'+REC.COLORS[r.role]+'"><header><h3>'+REC.ROLE_NL[r.role]+'</h3>'+
        '<label><input type="checkbox" data-inc="'+r.role+'"'+(st.include[r.role]?' checked':'')+'> In preview</label></header>'+
        '<p class="why">'+esc(r.why)+'</p><table>'+main.map(row).join('')+'</table>'+
        '<details class="more"><summary>Alle instellingen</summary><table>'+rest.map(row).join('')+'</table></details>'+
        '<div class="acts"><div class="seg"><span>Spoor-variant</span><button data-vd="'+r.role+'">‹</button><b>'+r.opts.variant+'</b><button data-vu="'+r.role+'">›</button></div>'+
        '<button data-copy="'+r.role+'">Kopieer</button></div></article>';
    }).join('');
    h+='<div class="sec">In Logic</div><ol class="arrlist"><li>Zet het tempo van Logic op <b>'+A.bpm+' BPM</b> en laat tel 1 van je opnames op maat 1 vallen (zie Mixcheck).</li>'+
      '<li>Maak per kaart een software-instrumentspoor met Groove Partner v2 in Scripter.</li><li>Neem de instellingen over; de gekleurde waarden bepalen welke noten er klinken.</li>'+
      '<li>Of klik bovenaan op <b>MIDI voor Logic</b> en sleep het bestand naar maat 1.</li></ol>';
    $('recOut').innerHTML=h;
  }

  // ---------- paneel: analyse ----------
  function renderAna(){
    var A=st.A, R=st.R;
    var kickTxt={four:'Four-on-the-floor',broken:'Gebroken (electro)',soft:'Zacht / onregelmatig',none:'Geen kick'}[A.kick];
    var hatTxt={open8:'Open hats op de offbeat',closed16:'Doorlopende 16e',sparse:'Spaarzaam',none:'Geen hats'}[A.hats];
    var h='<div class="stats">'+
      stat('Tempo',A.bpm+' BPM',A.tempoConf>1.15?'Zeker':'Controleer even in Logic')+
      stat('Toonsoort',keyName(A.key,A.scale),A.keyConf>0.05?'Duidelijk':'Twijfel, zie alternatieven')+
      stat('Tel 1 valt op',fmtT(A.downbeat),'in je bestanden')+
      stat('Swing',A.swing+'%',A.swingSamples>=12?'Gemeten uit je hats':'Te weinig hats, standaard')+
      stat('Energie',A.energy+' / 5',A.onsetsPerSec.toFixed(1)+' aanslagen per seconde')+
      stat('Kick',kickTxt,hatTxt)+'</div>';
    h+='<div class="sec">Andere toonsoorten die passen</div><div class="chips">'+
      [{key:A.keyFound.key,scale:A.keyFound.scale}].concat(A.keyAlts).map(function(k){ var on=k.key===A.key&&k.scale===A.scale; return '<button class="chip'+(on?' on':'')+'" data-key="'+k.key+'" data-scale="'+k.scale+'">'+keyName(k.key,k.scale)+'</button>'; }).join('')+'</div>';
    h+='<div class="sec">Akkoorden per maat (vanaf maat '+(A.chordStart+1)+')</div><div class="chordstrip">'+
      A.chords.map(function(c){ var rn=c.deg>=0?ROMAN[c.deg]:'?'; if(/^(m(?!aj)|dim)/.test(c.q||'')) rn=rn.toLowerCase(); return '<span>'+esc(c.name)+'<small>'+(c.root>=0?rn:'–')+'</small></span>'; }).join('')+'</div>';
    h+='<div class="sec">Kick-patroon over één maat</div><div class="kick">'+A.kickProfile.map(function(v){ return '<i style="height:'+Math.max(4,Math.round(v*100))+'%"></i>'; }).join('')+'</div>';
    h+='<div class="sec">Stijl-match · klik om te kiezen</div><div class="bars">'+R.styleScores.slice(0,8).map(function(s){
      return '<div class="barrow'+(R.style===s.key?' on':'')+'" data-style="'+s.key+'"><span>'+esc(styleShort(s.key))+'</span><div><i style="width:'+Math.max(2,s.pct)+'%"></i></div><b>'+s.pct+'%</b></div>'; }).join('')+'</div>';
    h+='<div class="sec">Sporen</div>'+st.tracks.map(function(t){ var b=t.feat.bands;
      return '<div class="trk"><b>'+esc(t.name)+'</b><b>'+ROLE_USE[t.use]+'</b><span>Laag '+Math.round(b.low*100)+'% · midden '+Math.round(b.mid*100)+'% · hoog '+Math.round(b.high*100)+'%</span><span>'+t.db.toFixed(1)+' dB</span></div>'; }).join('');
    $('tab-ana').innerHTML=h;
  }
  function stat(l,v,s){ return '<div class="stat"><small>'+l+'</small><b>'+esc(v)+'</b><span>'+esc(s)+'</span></div>'; }

  // ---------- paneel: arrangement ----------
  function renderArr(){
    var A=st.A, R=st.R, amb=R.style==='ambient';
    var secs= amb ? [['Intro',16],['Opbouw',16],['Kern',32],['Adem',8],['Kern 2',32],['Outro',16]]
                  : [['Intro',16],['Opbouw',16],['Groove',32],['Break',16],['Drop',32],['Groove 2',16],['Outro',16]];
    var act={drums:amb?[]:['Intro','Opbouw','Groove','Drop','Groove 2','Outro'], perc:['Opbouw','Groove','Drop','Groove 2'], bass:['Opbouw','Groove','Drop','Groove 2','Kern','Kern 2'],
      synth:['Groove','Break','Drop','Kern','Adem','Kern 2'], stabs:['Groove','Drop','Groove 2','Kern 2'], arp:['Groove','Break','Drop','Kern','Kern 2'], pad:['Intro','Break','Drop','Outro','Kern','Adem','Kern 2'],
      lead:['Break','Drop','Kern 2'], other:['Groove','Drop','Kern'], bassUser:['Opbouw','Groove','Drop','Groove 2','Kern','Kern 2']};
    var els=st.tracks.map(function(t){ return {name:t.name, c:t.col, a:act[t.use==='bass'?'bassUser':t.use]||act.other}; })
      .concat(st.R.recs.filter(function(r){ return st.include[r.role]; }).map(function(r){ return {name:REC.ROLE_NL[r.role], c:REC.COLORS[r.role], a:act[r.role]}; }));
    var cols=secs.map(function(s){ return s[1]+'fr'; }).join(' ');
    var total=secs.reduce(function(a,s){ return a+s[1]; },0), mins=total*A.barSec/60;
    var h='<div class="hero"><small>Voorstel voor een complete track</small><h2>'+total+' maten · ± '+Math.floor(mins)+':'+String(Math.round((mins%1)*60)).padStart(2,'0')+'</h2><p>Gebaseerd op '+esc(styleShort(R.style))+'. Elke balk is een spoor; gekleurd = speelt.</p></div>';
    h+='<div class="arrmap"><div class="arrhead"><span></span><div class="arrcells" style="grid-template-columns:'+cols+'">'+secs.map(function(s,i){ return '<span title="'+s[0]+'">'+(i+1)+'</span>'; }).join('')+'</div></div>'+
      els.map(function(e){ return '<div class="arrrow" style="--c:'+e.c+'"><span>'+esc(e.name)+'</span><div class="arrcells" style="grid-template-columns:'+cols+'">'+secs.map(function(s){ return '<i class="'+(e.a.indexOf(s[0])>=0?'on':'')+'" title="'+s[0]+'"></i>'; }).join('')+'</div></div>'; }).join('')+'</div>';
    h+='<div class="chips" style="margin-top:12px">'+secs.map(function(s,i){ return '<span class="chip">'+(i+1)+' · '+s[0]+' · '+s[1]+' maten</span>'; }).join('')+'</div>';
    var tips= amb ? ['Laat de pad en arp langzaam opengaan met het filter van je Nord.','Gebruik Evolutie hoog (40%+) zodat niets exact herhaalt.','In de "Adem" valt bijna alles weg: alleen pad, lange reverb.']
      : ['Intro: alleen drums en percussie, zodat een DJ kan mixen.','Opbouw: de bas komt erbij; open het filter van de RD-8 langzaam.','Break: drums eruit, Nord-filter dicht en daarna langzaam open richting drop.','Drop: alles erin. Zet Energie op dit moment één stap hoger in Groove Partner.','Outro: spiegel van de intro, weer alleen drums.'];
    h+='<ul class="arrlist">'+tips.map(function(t){ return '<li>'+t+'</li>'; }).join('')+'</ul>';
    $('tab-arr').innerHTML=h;
  }

  // ---------- paneel: mixcheck ----------
  function renderMix(){
    var A=st.A, R=st.R, C=[];
    C.push(A.tempoConf>1.15?['ok','Tempo: '+A.bpm+' BPM','Zet Logic op dit tempo; dan lopen de maatstrepen gelijk met je opnames.']
      :['warn','Tempo onzeker: '+A.bpm+' BPM','Controleer in Logic of de kick op de maatstrepen valt. Is het de helft of het dubbele, pas het dan aan.']);
    var off=A.downbeat;
    C.push(off<0.03?['ok','Tel 1 ligt aan het begin','Je opnames beginnen netjes op tel 1.']
      :['warn','Tel 1 ligt op '+fmtT(off),'Schuif je audioregio\u2019s in Logic '+Math.round(off*1000)+' ms naar links, zodat deze tel op maat 1 valt. Anders lopen de Groove Partner-sporen verschoven.']);
    var dbs=st.tracks.map(function(t){ return t.db; }), hi=Math.max.apply(null,dbs), lo=Math.min.apply(null,dbs);
    if(st.tracks.length>1) C.push(hi-lo>8?['warn','Groot niveauverschil ('+(hi-lo).toFixed(0)+' dB)','Het zachtste spoor is '+esc(st.tracks[dbs.indexOf(lo)].name)+'. Zet de gain op je UMC404HD hoger bij de volgende opname, of trek het luidste spoor omlaag.']:['ok','Niveaus in balans','De sporen liggen binnen '+(hi-lo).toFixed(0)+' dB van elkaar.']);
    var clip=st.tracks.filter(function(t){ var d=t.buffer.getChannelData(0), n=0; for(var i=0;i<d.length;i+=3) if(Math.abs(d[i])>0.995) n++; return n>20; });
    C.push(clip.length?['bad','Clipping in '+clip.map(function(t){return esc(t.name);}).join(', '),'Het signaal raakt 0 dB. Draai de gain op de UMC404HD terug zodat je rond −12 tot −6 dB piekt.']:['ok','Geen clipping','Je opnames raken nergens 0 dB.']);
    var lowSynth=st.tracks.filter(function(t){ return t.use==='synth' && t.feat.bands.low>0.33; });
    var bassRec=R.recs.some(function(r){ return r.role==='bass' && st.include.bass; });
    if(lowSynth.length && bassRec) C.push(['warn','Laag in je synth','Je synthspoor heeft veel energie onder 200 Hz. Zet er een low-cut op rond 120–150 Hz, zodat de nieuwe bas ruimte heeft.']);
    C.push(A.keyConf>0.05?['ok','Toonsoort duidelijk: '+keyName(A.key,A.scale),'Groove Partner speelt in deze toonsoort.']:['warn','Toonsoort twijfelachtig','Probeer de alternatieven onder Analyse, of zet Luisteren op "Toonsoort leren" in Groove Partner.']);
    if(R.weakChords) C.push(['warn','Eigen akkoordverloop','Je akkoorden komen niet voor in de vaste verlopen. Gebruik "Akkoorden volgen" met de MIDI van je Nord.']);
    if(A.swingSamples<12) C.push(['warn','Swing niet gemeten','Er zijn te weinig hats om swing te meten. De swing van de stijl wordt gebruikt.']);
    $('tab-mix').innerHTML=C.map(function(c){ return '<div class="check"><i class="dot '+(c[0]==='ok'?'':c[0])+'"></i><div><b>'+c[1]+'</b><p>'+c[2]+'</p></div></div>'; }).join('');
  }

  function renderAll(){
    renderRuler(); renderLanes(); renderRec(); renderAna(); renderArr(); renderMix();
    $('lcdBpm').textContent=st.A.bpm+' BPM'; $('lcdKey').textContent=keyName(st.A.key,st.A.scale); $('lcdStyle').textContent=styleShort(st.R.style); $('lcdPos').textContent=st.startBar+'.1';
    $('play').disabled=false; $('expMidi').disabled=false; $('expTxt').disabled=false;
  }

  // ---------- afspelen ----------
  function audible(id){ return st.solo ? st.solo===id : !st.mute[id]; }
  function applyGains(){
    st.tracks.forEach(function(t){ ENGINE.setLane(t.id,(audible(t.id)?1:0)*(st.vol[t.id]==null?100:st.vol[t.id])/100); });
    st.parts.forEach(function(p){ ENGINE.setLane(p.id,audible(p.id)?1:0); });
  }
  function play(){
    if(!st.A) return;
    applyGains();
    ENGINE.play(st.tracks.map(function(t){ return {id:t.id, buffer:t.buffer}; }), st.parts.filter(function(p){ return st.include[p.role]; }), region(), audible);
    $('play').classList.add('on'); $('play').textContent='■'; $('play').setAttribute('aria-label','Stoppen'); document.body.classList.add('playing'); requestAnimationFrame(anim);
  }
  function stop(){ ENGINE.stop(); $('play').classList.remove('on'); $('play').textContent='▶'; $('play').setAttribute('aria-label','Afspelen'); document.body.classList.remove('playing'); }
  function restart(){ if(ENGINE.isPlaying()){ stop(); play(); } }
  function anim(){
    if(!ENGINE.isPlaying()) return;
    var p=ENGINE.position(); $('timeline').style.setProperty('--pos',p);
    var beat=Math.floor(p*st.bars*4); $('lcdPos').textContent=(st.startBar+Math.floor(beat/4))+'.'+(beat%4+1);
    requestAnimationFrame(anim);
  }

  // ---------- export ----------
  function download(name,data,type){ var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data],{type:type})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },1000); }
  function tag(){ var A=st.A; return Math.round(A.bpm)+' BPM '+NAMES[A.key]+(SCALES[A.scale].iv[2]===3?'m':''); }
  function exportMidi(){
    var parts=st.parts.filter(function(p){ return st.include[p.role]; }); if(!parts.length){ toast('Zet eerst een aanbevolen spoor aan.'); return; }
    var bars=Math.max(16,parts.reduce(function(m,p){ return Math.max(m,p.beats/4); },0));
    var data=ENGINE.midiFile(parts.map(function(p){ return {name:REC.ROLE_NL[p.role], ch:p.rec.opts.ch, notes:p.notes, beats:p.beats}; }),st.A.bpm,bars);
    download('Groove Partner Studio '+tag()+'.mid',data,'audio/midi'); toast('MIDI gedownload: sleep het naar maat 1 in Logic.');
  }
  function settingsText(role){
    var rs=st.R.recs.filter(function(r){ return !role || r.role===role; });
    return rs.map(function(r){ return '▍'+REC.ROLE_NL[r.role]+'\n'+REC.settingsList(r.opts).map(function(x){ return '  '+x[0]+': '+x[1]; }).join('\n'); }).join('\n\n');
  }
  function exportTxt(){
    var A=st.A, head='GROOVE PARTNER STUDIO · instellingen voor Groove Partner v2\n'+
      'Opnames: '+st.tracks.map(function(t){return t.name;}).join(', ')+'\nTempo: '+A.bpm+' BPM · Toonsoort: '+keyName(A.key,A.scale)+' · Stijl: '+styleShort(st.R.style)+'\n'+
      'Tel 1 in je bestanden: '+fmtT(A.downbeat)+' · Akkoorden: '+A.chords.map(function(c){return c.name;}).join(' | ')+'\n\n';
    download('Groove Partner instellingen '+tag()+'.txt',head+settingsText(),'text/plain');
  }

  // ---------- events ----------
  $('files').addEventListener('change',function(e){ addFiles(Array.from(e.target.files)); e.target.value=''; });
  var dropZones=[$('drop'),$('timeline')];
  dropZones.forEach(function(z){
    z.addEventListener('dragover',function(e){ e.preventDefault(); $('drop').classList.add('over'); });
    z.addEventListener('dragleave',function(){ $('drop').classList.remove('over'); });
    z.addEventListener('drop',function(e){ e.preventDefault(); $('drop').classList.remove('over'); addFiles(Array.from(e.dataTransfer.files).filter(function(f){ return /audio|\.(wav|aiff?|mp3|m4a)$/i.test(f.type+f.name); })); });
  });
  $('play').addEventListener('click',function(){ ENGINE.isPlaying()?stop():play(); });
  $('reanalyze').addEventListener('click',runAnalysis);
  $('barDown').addEventListener('click',function(){ if(st.startBar>1){ st.startBar--; renderRuler(); drawAll(); restart(); } });
  $('barUp').addEventListener('click',function(){ var max=st.A?Math.max(1,st.A.nBars-st.bars+1):99; if(st.startBar<max){ st.startBar++; renderRuler(); drawAll(); restart(); } });
  $('regionBars').addEventListener('change',function(e){ st.bars=+e.target.value; renderRuler(); drawAll(); restart(); });
  $('expMidi').addEventListener('click',exportMidi);
  $('expTxt').addEventListener('click',exportTxt);
  document.querySelector('.tabs').addEventListener('click',function(e){
    var b=e.target.closest('[data-tab]'); if(!b) return;
    document.querySelectorAll('.tabs button').forEach(function(x){ x.classList.toggle('on',x===b); });
    ['rec','ana','arr','mix'].forEach(function(t){ $('tab-'+t).hidden=t!==b.dataset.tab; });
  });
  function changeVariant(role,delta){
    var p=st.parts.find(function(q){ return q.role===role; }); if(!p) return;
    var o=p.rec.opts; o.variant=((o.variant-1+delta+100)%100)+1;
    var np=REC.buildPart(o); p.notes=np.notes; p.beats=np.beats;
    renderLanes(); renderRec(); restart();
  }
  document.addEventListener('click',function(e){
    var t=e.target.closest('button'); if(!t) return;
    var d=t.dataset;
    if(d.m){ st.mute[d.m]=!st.mute[d.m]; syncButtons(); applyGains(); }
    else if(d.s){ st.solo=st.solo===d.s?null:d.s; syncButtons(); applyGains(); }
    else if(d.x){ stop(); st.tracks=st.tracks.filter(function(q){ return q.id!==d.x; }); document.body.classList.toggle('has-audio',st.tracks.length>0); st.parts=st.tracks.length?st.parts:[]; renderLanes(); if(st.tracks.length) runAnalysis(); }
    else if(d.vd) changeVariant(d.vd,-1);
    else if(d.vu) changeVariant(d.vu,1);
    else if(d.copy){ var txt=settingsText(d.copy); (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(function(){ toast('Instellingen gekopieerd'); },function(){ toast('Kopiëren lukte niet; gebruik Instellingen bovenaan.'); }); }
    else if(d.tostudio){ stop(); setView('studio'); STUDIO.fromAnalysis({A:st.A, style:st.R.style, tracks:st.tracks, parts:st.parts.filter(function(p){ return st.include[p.role]; })}); }
    else if(d.view){ setView(d.view); }
    else if(d.style!==undefined){ st.style=d.style||null; recompute(); }
    else if(d.key!==undefined){ st.A.key=+d.key; st.A.scale=d.scale; recompute(); }
  });
  document.addEventListener('click',function(e){ var r=e.target.closest('.barrow'); if(r){ st.style=r.dataset.style; recompute(); } });
  document.addEventListener('change',function(e){
    var d=e.target.dataset;
    if(d.role){ var t=st.tracks.find(function(q){ return q.id===d.role; }); t.role=e.target.value; runAnalysis(); }
    if(d.inc){ st.include[d.inc]=e.target.checked; renderLanes(); renderArr(); restart(); }
  });
  document.addEventListener('input',function(e){ var d=e.target.dataset; if(d.v){ st.vol[d.v]=+e.target.value; applyGains(); } });
  addEventListener('keydown',function(e){ if(!$('viewStudio').hidden) return; if(e.code==='Space' && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) && st.A){ e.preventDefault(); ENGINE.isPlaying()?stop():play(); } });
  new ResizeObserver(function(){ drawAll(); }).observe($('timeline'));
  function setView(v){
    var studio=v==='studio';
    $('viewAnalyse').hidden=studio; $('viewStudio').hidden=!studio; document.body.classList.toggle('mode-studio',studio);
    document.querySelectorAll('.views button').forEach(function(b){ b.classList.toggle('on',b.dataset.view===v); });
    if(studio){ stop(); STUDIO.show(); } else STUDIO.stop();
    try{ history.replaceState(null,'',studio?'#studio':location.pathname+location.search); }catch(e){}
  }
  if(location.hash==='#studio') setView('studio');
  window.GPS=st;
})();
