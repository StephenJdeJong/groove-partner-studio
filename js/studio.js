// =====================================================================
//  Groove Partner Studio · Studio-modus (kleine DAW)
// =====================================================================
var STUDIO = (function(){
  var $=function(id){ return document.getElementById(id); };
  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function uid(){ return Math.random().toString(36).slice(2,9); }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function toast(t){ var el=$('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(function(){ el.classList.remove('show'); },2800); }
  var COLORS=['#ff8a2a','#e23b2e','#ff6b9a','#9d8cff','#4fc3f7','#6ee7a8','#f2c14e','#d9d4cb','#a9bdd3','#cbb59d'];
  var STEP_ROWS=[['Kick',36],['Rimshot',37],['Snare',40],['Clap',39],['Closed hat',42],['Open hat',46],['Ride / cymbal',51],['Lage tom',45],['Middentom',47],['Hoge tom',50],['Cowbell',56],['Conga',63],['Shaker',70]];
  var KEYMAP={a:0,w:1,s:2,e:3,d:4,f:5,t:6,g:7,y:8,h:9,u:10,j:11,k:12,o:13,l:14,p:15,';':16};
  var SNAPS=[['Maat',4],['Tel',1],['1/8',0.5],['1/16',0.25]];

  // ---------- project ----------
  var P=null, BUF={}, sel={track:null, region:null}, undoStack=[], ppb=22, tab='editor', editMode='auto', pianoOn=false, oct=0;
  var midiAcc=null, midiIn=null, midiOut=null, recLatency=0, recPair=0, inputOpen=false, recState=null, playFrom=0, playhead=0, dirtySave=0;

  function newProject(){
    return {v:1, name:'Nieuw project', bpm:124, key:9, scale:'minor', bars:64, snap:1, loop:{on:true,start:0,end:4}, metronome:false, masterVol:0.9,
      tracks:[makeTrack('inst','Drums','drums','909 (RD-8)'), makeTrack('inst','Bas','bass','Analoge bas'), makeTrack('audio','Audio 1')]};
  }
  function makeTrack(type,name,kind,preset){
    var n=P?P.tracks.length:0, tr={id:uid(), name:name, type:type, color:COLORS[(n*3+(type==='audio'?7:0))%COLORS.length], vol:0.8, pan:0, mute:false, solo:false, arm:false,
      fx:{cutoff:20000, delay:0, reverb:type==='audio'?0:0.08}, midiOut:{on:false,ch:kind==='drums'?10:1}, regions:[]};
    if(type==='inst'){ tr.inst={kind:kind, preset:preset, params:clone(SE.PRESETS[kind][preset])}; }
    return tr;
  }
  function T(id){ return P.tracks.find(function(t){ return t.id===id; }); }
  function selTrack(){ return sel.track?T(sel.track):null; }
  function selRegion(){ var t=selTrack(); return t&&sel.region?t.regions.find(function(r){ return r.id===sel.region; }):null; }
  function spb(){ return 60/P.bpm; }
  function songEnd(){ var e=0; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ e=Math.max(e,r.start+r.len); }); }); return e; }

  function pushUndo(){ undoStack.push(JSON.stringify(P)); if(undoStack.length>60) undoStack.shift(); }
  function undo(){ if(!undoStack.length){ toast('Niets om ongedaan te maken'); return; } P=JSON.parse(undoStack.pop()); changed(true); toast('Ongedaan gemaakt'); }
  function changed(all){ SE.apply(P); if(SE.isPlaying()) SE.refresh(); render(all!==false); save(); }

  // ---------- opslaan in de browser (IndexedDB) ----------
  var DB=null;
  function db(){ return DB||(DB=new Promise(function(res,rej){ var r=indexedDB.open('gp-studio',1); r.onupgradeneeded=function(){ r.result.createObjectStore('kv'); }; r.onsuccess=function(){ res(r.result); }; r.onerror=function(){ rej(r.error); }; })); }
  function put(k,v){ return db().then(function(d){ return new Promise(function(res){ var tx=d.transaction('kv','readwrite'); tx.objectStore('kv').put(v,k); tx.oncomplete=res; tx.onerror=res; }); }).catch(function(){}); }
  function get(k){ return db().then(function(d){ return new Promise(function(res){ var q=d.transaction('kv').objectStore('kv').get(k); q.onsuccess=function(){ res(q.result); }; q.onerror=function(){ res(null); }; }); }).catch(function(){ return null; }); }
  var savedBufs={};
  function save(){ clearTimeout(dirtySave); dirtySave=setTimeout(async function(){
    if(!P.id) P.id=uid();
    put('proj:'+P.id,JSON.stringify(P)); put('current',P.id);
    var list=(await get('projects'))||[]; var e=list.find(function(x){ return x.id===P.id; }); if(!e){ e={id:P.id}; list.push(e); } e.name=P.name; e.updated=Date.now(); put('projects',list);
    Object.keys(BUF).forEach(function(id){ if(savedBufs[id]) return; var b=BUF[id], ch=[]; for(var c=0;c<b.numberOfChannels;c++) ch.push(b.getChannelData(c)); put('buf:'+id,{sr:b.sampleRate,ch:ch}); savedBufs[id]=1; });
    $('sSaved').textContent='Bewaard '+new Date().toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'});
  },800); }
  async function load(id){
    var j=null;
    if(!id){ id=await get('current'); }
    if(id) j=await get('proj:'+id);
    if(!j){ j=await get('project'); }          // oudere versie
    if(!j) return false;
    try{ P=JSON.parse(j); }catch(e){ return false; }
    if(!P.id) P.id=id||uid();
    undoStack=[]; sel={track:null,region:null}; playhead=0;
    var ids={}; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ if(r.bufId) ids[r.bufId]=1; }); });
    var ac=SE.ctx();
    for(var id in ids){ var d=await get('buf:'+id); if(d){ var b=ac.createBuffer(d.ch.length,d.ch[0].length,d.sr); d.ch.forEach(function(c,i){ b.copyToChannel(c,i); }); BUF[id]=b; savedBufs[id]=1; } }
    return true;
  }

  // ---------- transport ----------
  function midiOutFn(tr,n,v,t,dur){ if(!midiOut) return; var ch=((tr.midiOut.ch||1)-1)&15, ts=performance.now()+(t-SE.ctx().currentTime)*1000; try{ midiOut.send([0x90|ch,n,v],ts); midiOut.send([0x80|ch,n,0],ts+dur*1000); }catch(e){} }
  function play(from,countInEnd){
    playFrom=from!=null?from:playhead;
    var t=SE.play(P,playFrom,{buffers:BUF, metronome:P.metronome, countInEnd:countInEnd, midiOut:midiOut?midiOutFn:null});
    if(recState) recState.transportT=t;
    $('sPlay').classList.add('on'); $('sPlay').textContent='■'; requestAnimationFrame(anim);
  }
  function stop(){
    var pos=SE.position(); SE.stop(true);
    if(recState) finishRecording();
    $('sPlay').classList.remove('on'); $('sPlay').textContent='▶'; $('sRec').classList.remove('on');
    if(midiOut) for(var c=0;c<16;c++) try{ midiOut.send([0xB0|c,123,0]); }catch(e){}
    drawPlayhead();
  }
  function toggle(){ SE.isPlaying()?stop():play(); }
  function anim(){
    if(!SE.isPlaying()) return;
    var b=SE.position(); if(b!=null){ playhead=b; drawPlayhead(true); }
    meters();
    requestAnimationFrame(anim);
  }
  function fmtPos(b){ var bar=Math.floor(b/4)+1, beat=Math.floor(b%4)+1, six=Math.floor((b*4)%4)+1; return bar+'.'+beat+'.'+six; }
  function drawPlayhead(follow){
    $('sPh').style.transform='translateX('+(playhead*ppb)+'px)'; $('sPos').textContent=fmtPos(playhead);
    if(follow){ var sc=$('sArr'), x=playhead*ppb+220; if(x>sc.scrollLeft+sc.clientWidth-40 || x<sc.scrollLeft+220) sc.scrollLeft=Math.max(0,x-260); }
  }

  // ---------- opnemen ----------
  function toggleRecord(){
    if(recState){ stop(); return; }
    var armed=P.tracks.filter(function(t){ return t.arm; });
    if(!armed.length){ toast('Zet eerst R aan op een spoor om op te nemen.'); return; }
    var aud=armed.find(function(t){ return t.type==='audio'; }), inst=armed.find(function(t){ return t.type==='inst'; });
    if(aud && !inputOpen){ tab='rec'; renderPane(); toast('Activeer eerst je audio-ingang (tab Opnemen & MIDI).'); return; }
    if(SE.isPlaying()) SE.stop(true);
    recState={audio:aud||null, inst:inst||null, start:playhead, notes:[], pending:{}};
    if(aud) SE.recStart(recPair);
    $('sRec').classList.add('on');
    if(P.countIn){ var from=Math.max(0,playhead-4); recState.from=from; play(from,playhead); } else { recState.from=playhead; play(); }
  }
  function finishRecording(){
    var r=recState; recState=null;
    pushUndo();
    if(r.audio){
      var res=SE.recStop(recLatency,r.transportT+(r.start-r.from)*spb());
      if(res){ var id=uid(); BUF[id]=res.buffer; r.audio.regions.push({id:uid(), start:r.start, len:res.buffer.duration/spb(), bufId:id, offset:0, gain:1, name:'Opname'}); }
    }
    if(r.inst){
      var now=SE.position()||playhead; Object.keys(r.pending).forEach(function(n){ var p=r.pending[n]; r.notes.push({b:p.b, d:Math.max(0.05,now-p.b), n:+n, v:p.v}); });
      r.notes=r.notes.filter(function(x){ return x.b>=r.start-0.05; });
      if(P.recQuant){ r.notes.forEach(function(x){ x.b=Math.round(x.b/P.recQuant)*P.recQuant; }); }
      if(r.notes.length){
        var a=Math.floor(Math.min.apply(null,r.notes.map(function(x){return x.b;}))/4)*4, e=Math.ceil(Math.max.apply(null,r.notes.map(function(x){return x.b+x.d;}))/4)*4;
        r.inst.regions.push({id:uid(), start:a, len:Math.max(4,e-a), loopLen:Math.max(4,e-a), notes:r.notes.map(function(x){ return {t:x.b-a, d:x.d, n:x.n, v:x.v}; }), name:'Opname'});
      }
    }
    changed();
  }

  // ---------- live noten (MIDI-keyboard of computer) ----------
  function targetTrack(){ var a=P.tracks.find(function(t){ return t.arm && t.type==='inst'; }); if(a) return a; var s=selTrack(); return s&&s.type==='inst'?s:P.tracks.find(function(t){ return t.type==='inst'; }); }
  function noteOn(n,v){ var tr=targetTrack(); if(!tr) return; if(tr.midiOut.on && midiOut){ try{ midiOut.send([0x90|((tr.midiOut.ch-1)&15),n,v]); }catch(e){} } else SE.liveOn(P,tr,n,v);
    if(recState && recState.inst===tr){ recState.pending[n]={b:SE.position()||playhead, v:v}; } }
  function noteOff(n){ var tr=targetTrack(); if(tr && tr.midiOut.on && midiOut){ try{ midiOut.send([0x80|((tr.midiOut.ch-1)&15),n,0]); }catch(e){} } SE.liveOff(n);
    if(recState && recState.pending[n]){ var p=recState.pending[n], now=SE.position()||playhead; recState.notes.push({b:p.b, d:Math.max(0.05,now-p.b), n:n, v:p.v}); delete recState.pending[n]; } }

  // ---------- Groove Partner in de studio ----------
  function instFor(role,style){
    if(role==='drums'||role==='perc') return ['drums','909 (RD-8)'];
    if(role==='bass') return style.indexOf('acid')>=0?['bass','Acid 303']:(['dub','ambient','ambtechno'].indexOf(style)>=0?['bass','Dub bas']:['bass','Analoge bas']);
    if(role==='stabs') return ['deep','jazzy','chicago','lofi'].indexOf(style)>=0?['keys','Housepiano']:(style==='detroit'?['poly','Detroit strings']:['poly','Dub stab']);
    if(role==='pad') return ['poly','Warme pad'];
    if(role==='arp') return ['poly','Pluck'];
    return ['jazzy','lofi'].indexOf(style)>=0?['keys','Elektrische piano']:['poly','Zachte lead'];
  }
  function gpRegion(o,start,len){
    var p=REC.buildPart(o);
    return {id:uid(), start:start, len:len, loopLen:p.beats, notes:p.notes.map(function(n){ return {t:n.t/PPQ, d:n.d/PPQ, n:n.n, v:n.v}; }), gp:clone(o), name:REC.ROLE_NL[o.role]+' · v'+o.variant};
  }
  function gpDefaults(role){
    var st=P.gpStyle||'deep';
    return {role:role||'bass', style:st, key:P.key, scale:P.scale, chord:STYLES[st].chord, voicing:null, bars:8, energy:3, prog:1, variant:1, evo:20, fill:8, swing:STYLES[st].swing, oct:0, gate:100, vel:100, dmap:'rd8', arpRate:0, arpDir:null, arpOct:2};
  }

  // ---------- van analyse naar studio ----------
  async function fromAnalysis(d){
    await init();
    if(P && songEnd()>0 && !confirm('Je huidige Studio-project wordt vervangen door je opnames en de aanbevolen sporen. Doorgaan?')) return;
    stop(); pushUndo();
    var A=d.A; P=newProject(); P.tracks=[]; P.bpm=A.bpm; P.key=A.key; P.scale=A.scale; P.name='Track in '+NAMES[A.key]+' · '+A.bpm+' BPM'; P.gpStyle=d.style;
    var lenB=4*Math.max(8,Math.ceil((A.duration-A.downbeat)/A.barSec));
    d.tracks.forEach(function(t,i){ var tr=makeTrack('audio',t.name); P.tracks.push(tr); var id=uid(); BUF[id]=t.buffer;
      tr.regions.push({id:uid(), start:0, len:(t.buffer.duration-A.downbeat)/(60/P.bpm), bufId:id, offset:A.downbeat, gain:1, name:t.name}); });
    d.parts.forEach(function(p){ var o=p.rec.opts, ik=instFor(o.role,o.style), tr=makeTrack('inst',REC.ROLE_NL[o.role],ik[0],ik[1]); tr.midiOut.ch=o.ch; P.tracks.push(tr);
      tr.regions.push(gpRegion(o,0,lenB)); });
    P.loop={on:true,start:0,end:8}; P.bars=Math.max(64,Math.ceil(lenB/4)+8);
    playhead=0; sel={track:null,region:null}; show(); changed(); toast('Je opnames en de aanbevolen sporen staan in de Studio.');
  }

  // ---------- weergave ----------
  function render(all){
    if(all){ renderHeads(); renderRuler(); }
    renderLanes(); renderPane(); syncBar();
  }
  function syncBar(){
    $('sBpm').value=P.bpm; $('sKey').value=P.key; $('sScale').value=P.scale; $('sSnap').value=P.snap; $('sName').value=P.name;
    $('sLoop').classList.toggle('on',P.loop.on); $('sMetro').classList.toggle('on',P.metronome); $('sPiano').classList.toggle('on',pianoOn);
    $('sPos').textContent=fmtPos(playhead);
  }
  function renderHeads(){
    $('sHeads').innerHTML=P.tracks.map(function(t){
      var sub=t.type==='audio'?'Audio':(SE.KIND_NL[t.inst.kind]+' · '+t.inst.preset);
      return '<div class="shead'+(sel.track===t.id?' sel':'')+'" data-t="'+t.id+'" style="--c:'+t.color+'"><div class="snm"><b>'+esc(t.name)+'</b><small>'+esc(sub)+'</small></div>'+
        '<div class="sbtns"><button data-tm="'+t.id+'" class="'+(t.mute?'on':'')+'" title="Dempen">M</button><button data-ts="'+t.id+'" class="'+(t.solo?'on':'')+'" title="Solo">S</button><button data-ta="'+t.id+'" class="arm'+(t.arm?' on':'')+'" title="Opname-klaar">R</button><button data-tauto="'+t.id+'" class="au'+(t.showAuto?' on':'')+'" title="Automatisering tonen">A</button></div></div>'+
        (t.showAuto?'<div class="shead ahead" style="--c:'+t.color+'"><select data-apar="'+t.id+'" aria-label="Te automatiseren parameter">'+AUTO_PARS.map(function(a){ return '<option value="'+a[0]+'"'+((t.autoPar||'vol')===a[0]?' selected':'')+'>'+a[1]+'</option>'; }).join('')+'</select><button data-aclr="'+t.id+'" title="Automatisering wissen">Wis</button></div>':'');
    }).join('')+'<button class="saddrow" id="sAddRow">+ Spoor toevoegen</button>';
  }
  function renderRuler(){
    var W=P.bars*4*ppb, h='';
    for(var b=0;b<P.bars;b++) h+='<span style="left:'+(b*4*ppb)+'px">'+(b+1)+'</span>';
    (P.markers||[]).forEach(function(m){ h+='<b class="smark" data-mk="'+m.id+'" style="left:'+(m.b*ppb)+'px" title="Klik: spring hierheen · dubbelklik: hernoemen · Alt-klik: verwijderen">'+esc(m.name)+'</b>'; });
    $('sRuler').style.width=W+'px'; $('sRuler').innerHTML='<div class="sloop'+(P.loop.on?' on':'')+'" style="left:'+(P.loop.start*4*ppb)+'px;width:'+((P.loop.end-P.loop.start)*4*ppb)+'px"></div>'+h;
    $('sLanes').style.width=W+'px';
    $('sLanes').style.backgroundSize=(4*ppb)+'px 100%, '+ppb+'px 100%';
  }
  function renderLanes(){
    $('sLanes').innerHTML=P.tracks.map(function(t){
      return '<div class="slane" data-t="'+t.id+'">'+t.regions.map(function(r){
        return '<div class="sreg'+(sel.region===r.id?' sel':'')+(t.type==='audio'?' aud':'')+(r.muted?' muted':'')+'" data-t="'+t.id+'" data-r="'+r.id+'" style="left:'+(r.start*ppb)+'px;width:'+Math.max(6,r.len*ppb)+'px;--c:'+t.color+'">'+
          '<span>'+esc(r.name||'')+'</span><canvas></canvas><i class="rz"></i></div>';
      }).join('')+'</div>'+(t.showAuto?'<div class="slane alane" data-at="'+t.id+'"><canvas></canvas></div>':'');
    }).join('');
    document.querySelectorAll('.sreg').forEach(drawRegion);
    document.querySelectorAll('.alane').forEach(drawAuto);
    drawPlayhead();
  }
  function drawRegion(el){
    var t=T(el.dataset.t), r=t.regions.find(function(x){ return x.id===el.dataset.r; }), cv=el.querySelector('canvas');
    var w=Math.max(1,Math.round(r.len*ppb)), h=el.clientHeight-16; if(h<4) return;
    var d=devicePixelRatio||1; cv.width=w*d; cv.height=h*d; cv.style.width=w+'px'; cv.style.height=h+'px';
    var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.fillStyle='rgba(0,0,0,.55)';
    if(t.type==='audio'){
      var b=BUF[r.bufId]; if(!b) return; var ch=b.getChannelData(0), sr=b.sampleRate, s=spb();
      for(var x=0;x<w;x++){ var a=Math.floor((r.offset+x/ppb*s)*sr), e=Math.floor((r.offset+(x+1)/ppb*s)*sr), m=0; for(var i=a;i<e&&i<ch.length;i+=16){ var v=Math.abs(ch[i]); if(v>m) m=v; } var bh=Math.min(1,m*(r.gain||1))*h; g.fillRect(x,(h-bh)/2,1,Math.max(1,bh)); }
      return;
    }
    if(!r.notes.length) return;
    var L=r.loopLen||r.len, lo=127, hi=0; r.notes.forEach(function(n){ lo=Math.min(lo,n.n); hi=Math.max(hi,n.n); }); lo-=1; hi+=1;
    var rh=h/(hi-lo+1);
    for(var k=0;k*L<r.len;k++){ if(k>0){ g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(k*L*ppb,0,1,h); g.fillStyle='rgba(0,0,0,.55)'; }
      r.notes.forEach(function(n){ var bt=k*L+n.t; if(bt>=r.len) return; g.fillRect(bt*ppb,(hi-n.n)*rh,Math.max(1.5,Math.min(n.d,r.len-bt)*ppb-0.5),Math.max(1.5,rh-0.5)); }); }
  }

  // ---------- automatisering ----------
  var AUTO_PARS=[['vol','Volume'],['cut','Filter'],['pan','Pan'],['dly','Delay-send']];
  function autoStatic(t,k){ return k==='vol'?t.vol/1.2:k==='cut'?Math.log(t.fx.cutoff/60)/Math.log(20000/60):k==='pan'?(t.pan+1)/2:t.fx.delay; }
  function drawAuto(el){
    var t=T(el.dataset.at), k=t.autoPar||'vol', cv=el.querySelector('canvas'), w=P.bars*4*ppb, h=el.clientHeight-4, d=devicePixelRatio||1;
    cv.width=w*d; cv.height=h*d; cv.style.width=w+'px'; cv.style.height=h+'px';
    var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h);
    var pts=((t.auto&&t.auto[k])||[]).slice().sort(function(a,b){ return a.b-b.b; });
    g.strokeStyle=t.color; g.lineWidth=2; g.beginPath();
    if(!pts.length){ var y0=(1-autoStatic(t,k))*h; g.globalAlpha=0.35; g.moveTo(0,y0); g.lineTo(w,y0); g.stroke(); g.globalAlpha=1;
      g.fillStyle='#8d929b'; g.font='11px Inter Tight, sans-serif'; g.fillText('Klik om een punt te zetten',8+$('sArr').scrollLeft,14); return; }
    g.moveTo(0,(1-pts[0].v)*h); pts.forEach(function(p){ g.lineTo(p.b*ppb,(1-p.v)*h); }); g.lineTo(w,(1-pts[pts.length-1].v)*h); g.stroke();
    g.fillStyle=t.color; g.globalAlpha=0.12; g.lineTo(w,h); g.lineTo(0,h); g.fill(); g.globalAlpha=1;
    pts.forEach(function(p){ g.beginPath(); g.arc(p.b*ppb,(1-p.v)*h,4.5,0,7); g.fillStyle='#fff'; g.fill(); });
  }
  var adrag=null;
  function onAutoDown(e,el){
    var t=T(el.dataset.at), k=t.autoPar||'vol', rc=el.getBoundingClientRect(), x=e.clientX-rc.left, y=e.clientY-rc.top-2, h=el.clientHeight-4;
    t.auto=t.auto||{}; var pts=t.auto[k]=t.auto[k]||[];
    var hit=pts.findIndex(function(p){ return Math.abs(p.b*ppb-x)<7 && Math.abs((1-p.v)*h-y)<7; });
    pushUndo();
    if(hit>=0 && (e.altKey||e.detail===2)){ pts.splice(hit,1); changed(false); return; }
    if(hit<0){ var sn=Math.min(1,P.snap||1); pts.push({b:Math.max(0,Math.round(x/ppb/sn)*sn), v:Math.max(0,Math.min(1,1-y/h))}); hit=pts.length-1; }
    adrag={t:t, k:k, p:pts[hit], el:el, h:h}; el.setPointerCapture(e.pointerId); drawAuto(el);
  }
  function onAutoMove(e){ if(!adrag) return; var rc=adrag.el.getBoundingClientRect(), sn=Math.min(1,P.snap||1);
    adrag.p.b=Math.max(0,Math.round((e.clientX-rc.left)/ppb/sn)*sn); adrag.p.v=Math.max(0,Math.min(1,1-(e.clientY-rc.top-2)/adrag.h)); drawAuto(adrag.el); }
  function onAutoUp(){ if(adrag){ adrag=null; changed(false); } }

  // ---------- knippen, dempen, kopiëren ----------
  var clip=null;
  function splitAt(b){
    var t=selTrack(); if(!t){ toast('Kies eerst een spoor of regio.'); return; }
    var targets=t.regions.filter(function(r){ return b>r.start+1e-6 && b<r.start+r.len-1e-6 && (!sel.region || r.id===sel.region); });
    if(!targets.length){ toast('De afspeelkop staat niet in een regio van dit spoor.'); return; }
    pushUndo();
    targets.forEach(function(r){ var c=clone(r); c.id=uid(); var cut=b-r.start; c.start=b; c.len=r.len-cut; r.len=cut;
      if(t.type==='audio') c.offset=(r.offset||0)+cut*spb(); else { var L=r.loopLen||r.len; c.phase=((r.phase||0)+cut)%L; }
      t.regions.push(c); sel.region=c.id; });
    changed(false); toast('Geknipt op '+fmtPos(b));
  }

  // ---------- arrangement maken ----------
  function roleOf(t){ var g=t.regions.find(function(r){ return r.gp; }); if(g) return g.gp.role; if(t.type==='audio') return 'audio'; return t.inst.kind==='drums'?'drums':t.inst.kind==='bass'?'bass':t.inst.kind==='keys'?'stabs':'pad'; }
  function makeArrangement(){
    var amb=(P.gpStyle||'')==='ambient';
    var secs=amb?[['Intro',16],['Opbouw',16],['Kern',32],['Adem',8],['Kern 2',32],['Outro',16]]:[['Intro',16],['Opbouw',16],['Groove',32],['Break',16],['Drop',32],['Groove 2',16],['Outro',16]];
    var act={drums:['Intro','Opbouw','Groove','Drop','Groove 2','Outro'], perc:['Opbouw','Groove','Drop','Groove 2'], bass:['Opbouw','Groove','Drop','Groove 2','Kern','Kern 2'],
      stabs:['Groove','Drop','Groove 2','Kern 2'], arp:['Groove','Break','Drop','Kern','Kern 2'], pad:['Intro','Break','Drop','Outro','Kern','Adem','Kern 2'], lead:['Break','Drop','Kern 2']};
    if(amb) act.drums=[];
    var tracks=P.tracks.filter(function(t){ return t.type==='inst' && t.regions.some(function(r){ return r.notes&&r.notes.length; }); });
    if(!tracks.length){ toast('Maak eerst een paar instrumentsporen (bijv. met Instant band).'); return; }
    if(!confirm('Groove Partner maakt een volledig arrangement van '+secs.reduce(function(a,s){return a+s[1];},0)+' maten met de patronen van je instrumentsporen. Bestaande instrumentregio\u2019s worden vervangen. Doorgaan?')) return;
    pushUndo();
    tracks.forEach(function(t){ var tpl=t.regions.find(function(r){ return r.notes&&r.notes.length; }), role=roleOf(t), on=act[role]||act.stabs, pos=0;
      t.regions=[]; secs.forEach(function(s){ if(on.indexOf(s[0])>=0){ var c=clone(tpl); c.id=uid(); c.start=pos*4; c.len=s[1]*4; c.phase=0; c.muted=false; t.regions.push(c); } pos+=s[1]; }); });
    var pos=0; P.markers=secs.map(function(s){ var m={id:uid(), b:pos*4, name:s[0]}; pos+=s[1]; return m; });
    P.bars=Math.max(P.bars,pos+8); P.loop.on=false; playhead=0;
    changed(); toast('Arrangement gemaakt: '+pos+' maten');
  }
  function addMarker(){ var nm=prompt('Naam van de marker',['Intro','Opbouw','Groove','Break','Drop','Outro'][(P.markers||[]).length%6]); if(!nm) return; pushUndo(); P.markers=P.markers||[]; P.markers.push({id:uid(), b:Math.floor(playhead/4)*4, name:nm}); P.markers.sort(function(a,b){ return a.b-b.b; }); changed(); }

  // ---------- tap tempo ----------
  var taps=[];
  function tap(){ var now=performance.now(); taps=taps.filter(function(t){ return now-t<2500; }); taps.push(now);
    if(taps.length>=4){ var d=(taps[taps.length-1]-taps[0])/(taps.length-1), nb=Math.round(60000/d*10)/10; if(nb>=40&&nb<=220){ $('sBpm').value=nb; $('sBpm').dispatchEvent(new Event('change')); } } else toast('Tik nog '+(4-taps.length)+'×'); }

  // ---------- projecten ----------
  async function renderProjects(){
    var list=((await get('projects'))||[]).sort(function(a,b){ return b.updated-a.updated; });
    $('sProjList').innerHTML=list.map(function(p){ return '<button data-open="'+p.id+'" class="'+(p.id===P.id?'cur':'')+'"><b>'+esc(p.name)+'</b><small>'+new Date(p.updated).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</small></button>'; }).join('')||'<p class="note">Nog geen projecten.</p>';
  }
  async function openProject(id){ stop(); await load(id); changed(); toast('Project geopend: '+P.name); }
  async function deleteProject(){ if(!confirm('Project "'+P.name+'" verwijderen? Dit kan niet ongedaan worden gemaakt.')) return;
    var list=((await get('projects'))||[]).filter(function(x){ return x.id!==P.id; }); await put('projects',list); await put('proj:'+P.id,null);
    stop(); if(list.length) await load(list[0].id); else { P=newProject(); } changed(); }
  function duplicateProject(){ var c=clone(P); c.id=uid(); c.name=P.name+' (kopie)'; P=c; undoStack=[]; changed(); toast('Kopie gemaakt'); }

  // ---------- onderste paneel ----------
  function renderPane(){
    document.querySelectorAll('.stabs button').forEach(function(b){ b.classList.toggle('on',b.dataset.st===tab); });
    var el=$('sPane');
    if(tab==='editor') el.innerHTML=editorHTML();
    else if(tab==='mixer') el.innerHTML=mixerHTML();
    else if(tab==='inst') el.innerHTML=instHTML();
    else if(tab==='fx') el.innerHTML=fxHTML();
    else if(tab==='gp') el.innerHTML=gpHTML();
    else el.innerHTML=recHTML();
    if(tab==='editor') initEditor();
    if(tab==='rec') refreshInputs();
  }

  // ---- editor ----
  var PR={pxb:60, rowH:12, grid:0.25, vel:100, selNote:-1, lo:24, hi:96};
  function editorHTML(){
    var t=selTrack(), r=selRegion();
    if(!r) return '<div class="sempty"><b>Geen regio gekozen</b><p>Klik op een regio in de tijdlijn. Dubbelklik in een leeg instrumentspoor om een nieuwe MIDI-regio te maken, of gebruik de tab <b>Groove Partner</b>.</p></div>';
    if(t.type==='audio') return '<div class="sform"><h3>'+esc(r.name||'Audioregio')+'</h3><label>Volume regio<input type="range" min="0" max="2" step="0.01" value="'+(r.gain||1)+'" data-rgain></label>'+
      '<label>Begin in bestand (s)<input type="number" step="0.01" value="'+(r.offset||0).toFixed(3)+'" data-roff></label><p class="note">Lengte: '+(r.len/4).toFixed(2)+' maten. Sleep de rechterrand in de tijdlijn om in te korten.</p></div>';
    var drums=t.inst.kind==='drums', mode=editMode==='auto'?(drums?'steps':'roll'):editMode;
    var bars=[1,2,4,8,16].map(function(b){ return '<option value="'+(b*4)+'"'+((r.loopLen||r.len)===b*4?' selected':'')+'>'+b+' maat'+(b>1?'en':'')+'</option>'; }).join('');
    var head='<div class="stool"><b>'+esc(r.name||'MIDI-regio')+'</b>'+
      (drums?'<div class="segb"><button data-em="steps" class="'+(mode==='steps'?'on':'')+'">Stappen</button><button data-em="roll" class="'+(mode==='roll'?'on':'')+'">Pianorol</button></div>':'')+
      '<label>Patroon<select data-loop>'+bars+'</select></label>'+
      (mode==='steps'?'<label>Swing<input type="range" min="50" max="66" value="'+(r.swing||50)+'" data-swing><span>'+(r.swing||50)+'%</span></label><button data-clear>Wissen</button>'
        :'<label>Raster<select data-grid>'+[['1/16',0.25],['1/8',0.5],['1/4',1]].map(function(g){ return '<option value="'+g[1]+'"'+(PR.grid===g[1]?' selected':'')+'>'+g[0]+'</option>'; }).join('')+'</select></label>'+
         '<label>Velocity<input type="range" min="1" max="127" value="'+PR.vel+'" data-vel></label><button data-quant>Kwantiseer</button><button data-tr="-12">−12</button><button data-tr="-1">−1</button><button data-tr="1">+1</button><button data-tr="12">+12</button>')+
      (r.gp?'<button data-regen class="primary">Nieuwe variant</button>':'')+'</div>';
    if(mode==='steps') return head+stepsHTML(r);
    return head+'<div class="proll" id="sRoll"><canvas id="sRollCv"></canvas></div><div class="vlane" id="sVel"><canvas id="sVelCv"></canvas></div><p class="hint">Onderste balk: sleep om de velocity van noten te veranderen. Klik om een noot te zetten, sleep om te verplaatsen, sleep de rechterrand voor de lengte. Alt-klik of dubbelklik verwijdert.</p>';
  }
  function stepsHTML(r){
    var steps=Math.round((r.loopLen||r.len)*4), h='<div class="steps" style="--n:'+steps+'">';
    STEP_ROWS.forEach(function(row){
      h+='<button class="srow" data-prev="'+row[1]+'">'+row[0]+'</button>';
      for(var s=0;s<steps;s++){ var n=r.notes.find(function(x){ return x.n===row[1] && Math.abs(x.t*4-s)<0.01; });
        h+='<button class="st g'+(Math.floor(s/4)%4)+(n?(n.v>=115?' acc':' on'):'')+'" data-step="'+s+'" data-n="'+row[1]+'" aria-label="'+row[0]+' stap '+(s+1)+'"></button>'; }
    });
    return h+'</div><p class="hint">Klik = aan/uit, Shift-klik = accent. Klik op een naam om de klank te horen.</p>';
  }
  function initEditor(){ var cv=$('sRollCv'); if(!cv) return; drawRoll(); var r=selRegion(); var ns=r.notes.map(function(n){return n.n;});
    if(ns.length){ var mid=(Math.min.apply(null,ns)+Math.max.apply(null,ns))/2; $('sRoll').scrollTop=(PR.hi-mid)*PR.rowH-120; } else $('sRoll').scrollTop=(PR.hi-62)*PR.rowH-120;
    drawRoll(); $('sRoll').onscroll=drawRoll; }
  function drawVel(){
    var cv=$('sVelCv'); if(!cv) return; var r=selRegion(), L=r.loopLen||r.len, W=46+L*PR.pxb, H=54, d=devicePixelRatio||1;
    if(cv.width!==W*d){ cv.width=W*d; cv.height=H*d; cv.style.width=W+'px'; cv.style.height=H+'px'; }
    var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H); g.fillStyle='#15171a'; g.fillRect(46,0,W,H);
    var t=selTrack(); r.notes.forEach(function(n,i){ var x=46+n.t*PR.pxb, hh=n.v/127*(H-6); g.fillStyle=i===PR.selNote?'#fff':t.color; g.fillRect(x,H-hh,4,hh); });
    $('sVel').scrollLeft=$('sRoll').scrollLeft;
  }
  var vdrag=false;
  function velAt(e){ var cv=$('sVelCv'), rc=cv.getBoundingClientRect(), x=e.clientX-rc.left, v=Math.max(1,Math.min(127,Math.round((1-(e.clientY-rc.top)/54)*127))), r=selRegion();
    var best=-1, bd=9; r.notes.forEach(function(n,i){ var dd=Math.abs(46+n.t*PR.pxb+2-x); if(dd<bd){ bd=dd; best=i; } });
    if(best>=0){ r.notes[best].v=v; PR.selNote=best; drawRoll(); } }
  function drawRoll(){
    var cv=$('sRollCv'); if(!cv) return; setTimeout(drawVel,0); var r=selRegion(), L=r.loopLen||r.len, KW=46, W=KW+L*PR.pxb, H=(PR.hi-PR.lo+1)*PR.rowH, d=devicePixelRatio||1;
    if(cv.width!==W*d){ cv.width=W*d; cv.height=H*d; cv.style.width=W+'px'; cv.style.height=H+'px'; }
    var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H);
    var set=SCALES[P.scale].iv, sl=$('sRoll').scrollLeft;
    for(var p=PR.hi;p>=PR.lo;p--){ var y=(PR.hi-p)*PR.rowH, pc=((p-P.key)%12+12)%12; g.fillStyle=set.indexOf(pc)>=0?'#1d2024':'#151719'; g.fillRect(KW,y,W,PR.rowH); g.fillStyle='#24272c'; g.fillRect(KW,y+PR.rowH-1,W,1); }
    for(var b=0;b<=L/PR.grid;b++){ var x=KW+b*PR.grid*PR.pxb, bt=b*PR.grid; g.fillStyle=bt%4===0?'#3a3e46':bt%1===0?'#2a2e34':'#202328'; g.fillRect(x,0,1,H); }
    var t=selTrack();
    r.notes.forEach(function(n,i){ if(n.n<PR.lo||n.n>PR.hi) return; var x=KW+n.t*PR.pxb, y=(PR.hi-n.n)*PR.rowH;
      g.fillStyle=t.color; g.globalAlpha=0.45+0.55*n.v/127; g.fillRect(x+1,y+1,Math.max(3,n.d*PR.pxb-2),PR.rowH-2); g.globalAlpha=1;
      if(i===PR.selNote){ g.strokeStyle='#fff'; g.lineWidth=1.5; g.strokeRect(x+1,y+1,Math.max(3,n.d*PR.pxb-2),PR.rowH-2); } });
    for(p=PR.hi;p>=PR.lo;p--){ var y2=(PR.hi-p)*PR.rowH, black=[1,3,6,8,10].indexOf(p%12)>=0;
      g.fillStyle=black?'#2a2d33':'#e9e6e0'; g.fillRect(sl,y2,KW,PR.rowH-1);
      if(p%12===0){ g.fillStyle='#111'; g.font='10px Inter Tight, sans-serif'; g.fillText('C'+(p/12-1),sl+4,y2+PR.rowH-3); } }
  }
  function rollHit(e){ var cv=$('sRollCv'), rc=cv.getBoundingClientRect(), x=e.clientX-rc.left, y=e.clientY-rc.top, r=selRegion();
    var beat=(x-46)/PR.pxb, pitch=PR.hi-Math.floor(y/PR.rowH), idx=-1, edge=false;
    r.notes.forEach(function(n,i){ if(n.n===pitch && beat>=n.t && beat<=n.t+n.d){ idx=i; edge=(n.t+n.d-beat)*PR.pxb<7; } });
    return {x:x, beat:beat, pitch:pitch, idx:idx, edge:edge, keys:x-$('sRoll').scrollLeft<46}; }
  function snapB(b,g){ return Math.round(b/g)*g; }

  // ---- mixer ----
  function mixerHTML(){
    return '<div class="mixer">'+P.tracks.map(function(t){
      return '<div class="strip" style="--c:'+t.color+'"><b title="'+esc(t.name)+'">'+esc(t.name)+'</b>'+
        knob('Filter',t.id,'cutoff',Math.round(Math.log(t.fx.cutoff/60)/Math.log(20000/60)*100),'%')+knob('Delay',t.id,'delay',Math.round(t.fx.delay*100),'%')+knob('Reverb',t.id,'reverb',Math.round(t.fx.reverb*100),'%')+
        '<label class="mini">Pan<input type="range" min="-1" max="1" step="0.01" value="'+t.pan+'" data-mx="pan" data-id="'+t.id+'"></label>'+
        '<div class="fadwrap"><input class="fader" type="range" min="0" max="1.2" step="0.01" value="'+t.vol+'" data-mx="vol" data-id="'+t.id+'" aria-label="Volume '+esc(t.name)+'"><i class="meter" data-meter="'+t.id+'"><u></u></i></div>'+
        '<div class="sbtns"><button data-tm="'+t.id+'" class="'+(t.mute?'on':'')+'">M</button><button data-ts="'+t.id+'" class="'+(t.solo?'on':'')+'">S</button></div></div>';
    }).join('')+'<div class="strip master"><b>Master</b><div class="fadwrap"><input class="fader" type="range" min="0" max="1.2" step="0.01" value="'+P.masterVol+'" data-mx="master"><i class="meter" data-meter="master"><u></u></i></div></div></div>';
  }
  function knob(l,id,k,v,u){ return '<label class="mini">'+l+'<input type="range" min="0" max="100" value="'+v+'" data-fx="'+k+'" data-id="'+id+'"></label>'; }
  function meters(){ document.querySelectorAll('[data-meter] u').forEach(function(u){ var id=u.parentNode.dataset.meter, v=SE.level(id); u.style.height=Math.min(100,Math.sqrt(v)*160)+'%'; }); var lv=$('sInLvl'); if(lv) lv.style.width=Math.min(100,SE.inputLevel()*120)+'%'; }

  // ---- instrument ----
  function instHTML(){
    var t=selTrack(); if(!t) return '<div class="sempty"><b>Kies een spoor</b><p>Klik op een spoornaam links om het instrument en de uitvoer in te stellen.</p></div>';
    var h='<div class="sform wide"><h3>'+esc(t.name)+'</h3><label>Naam<input data-tname value="'+esc(t.name)+'"></label>'+
      '<div class="acts"><span class="swatches">'+COLORS.map(function(c){ return '<button data-col="'+c+'" style="background:'+c+'" class="'+(t.color===c?'on':'')+'" aria-label="Kleur '+c+'"></button>'; }).join('')+'</span>'+
      '<button data-mv="-1">Omhoog</button><button data-mv="1">Omlaag</button><button data-dup="1">Dupliceer spoor</button><button data-del="1">Verwijder spoor</button></div>';
    if(t.type==='audio') return h+'<p class="note">Audiospoor. Importeer een bestand of neem op via je audio-interface (tab Opnemen & MIDI). Effecten en volume vind je in de mixer.</p></div>';
    var inst=t.inst, p=inst.params;
    h+='<label>Instrument<select data-kind>'+Object.keys(SE.PRESETS).map(function(k){ return '<option value="'+k+'"'+(k===inst.kind?' selected':'')+'>'+SE.KIND_NL[k]+'</option>'; }).join('')+'</select></label>';
    h+='<label>Klank<select data-preset>'+Object.keys(SE.PRESETS[inst.kind]).map(function(k){ return '<option'+(k===inst.preset?' selected':'')+'>'+esc(k)+'</option>'; }).join('')+'</select></label>';
    var sl=function(lbl,key,min,max,step){ return '<label>'+lbl+'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+(p[key]==null?0:p[key])+'" data-par="'+key+'"><span>'+(+(p[key]||0)).toFixed(step<1?2:0)+'</span></label>'; };
    if(inst.kind==='drums') h+=sl('Toonhoogte (halve tonen)','tune',-12,12,1)+sl('Uitsterftijd','decay',0.3,2.5,0.05);
    else if(inst.kind==='keys') h+=sl('Helderheid (Hz)','cut',500,12000,50)+sl('Volume','peak',0.02,0.3,0.01);
    else h+=sl('Filter (Hz)','cut',80,12000,10)+sl('Resonantie','res',0.1,20,0.1)+sl('Filter-envelope','env',0,1,0.01)+sl('Envelope-tijd','dec',0.02,2,0.01)+sl('Attack','att',0.001,2,0.001)+sl('Release','rel',0.02,3,0.01)+sl('Ontstemming','det',0,30,1)+sl('Delay in klank','delay',0,1,0.01)+sl('Volume','peak',0.01,0.5,0.01);
    h+='<div class="sep">Uitvoer naar hardware</div><label class="ck"><input type="checkbox" data-mo'+(t.midiOut.on?' checked':'')+'> Speel dit spoor via MIDI op je RD-8 of Nord</label>'+
      '<label>MIDI-kanaal<input type="number" min="1" max="16" value="'+t.midiOut.ch+'" data-moch></label>'+
      '<p class="note">'+(midiOut?'MIDI-uitgang: '+esc(midiOut.name):'Verbind eerst MIDI in de tab Opnemen & MIDI (Chrome).')+'</p></div>';
    return h;
  }

  // ---- effecten (inserts) ----
  function fxHTML(){
    var t=selTrack(); if(!t) return '<div class="sempty"><b>Kies een spoor</b><p>Klik op een spoornaam om EQ, drive en compressor in te stellen.</p></div>';
    var i=t.ins||{}, sl=function(l,k,min,max,step,u){ var v=i[k]||0; return '<label>'+l+'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" data-ins="'+k+'"><span>'+(+v).toFixed(step<1?2:0)+u+'</span></label>'; };
    return '<div class="sform wide"><h3>Effecten · '+esc(t.name)+'</h3>'+
      '<div class="acts"><button data-fxp="warm">Warm</button><button data-fxp="bright">Helder</button><button data-fxp="punch">Punch</button><button data-fxp="lofi">Lo-fi</button><button data-fxp="reset">Reset</button></div>'+
      sl('EQ laag (120 Hz)','low',-12,12,0.5,' dB')+sl('EQ midden (1 kHz)','mid',-12,12,0.5,' dB')+sl('EQ hoog (8 kHz)','high',-12,12,0.5,' dB')+
      sl('Drive / saturatie','drive',0,1,0.01,'')+sl('Compressor','comp',0,1,0.01,'')+
      '<p class="note">Volgorde: EQ → drive → compressor → filter → pan → volume. Filter, delay, reverb en pan vind je in de mixer; automatiseren doe je met de A-knop bij het spoor.</p></div>';
  }
  var FXP={warm:{low:3,mid:-1,high:-2,drive:0.2,comp:0.2},bright:{low:-1,mid:0,high:4,drive:0,comp:0.15},punch:{low:2,mid:1,high:1,drive:0.1,comp:0.65},lofi:{low:-4,mid:3,high:-8,drive:0.45,comp:0.4},reset:{low:0,mid:0,high:0,drive:0,comp:0}};

  // ---- groove partner ----
  function gpHTML(){
    var r=selRegion(), o=r&&r.gp?r.gp:(P.gpLast?Object.assign({},P.gpLast,{key:P.key,scale:P.scale}):gpDefaults());
    var opt=function(arr,v){ return arr.map(function(x){ return '<option value="'+x[0]+'"'+(String(x[0])===String(v)?' selected':'')+'>'+esc(x[1])+'</option>'; }).join(''); };
    var roles=REC.ROLES.map(function(k){ return [k,REC.ROLE_NL[k]]; }), styles=STYLE_KEYS.map(function(k){ return [k,STYLES[k].label]; });
    var chords=[['triad','Drieklank'],['seventh','Septiem (7)'],['ninth','Negen (9)'],['quartal','Kwarten']];
    return '<div class="sform gp"><h3>Groove Partner</h3><p class="note">Dezelfde generator als in Logic. Sporen met dezelfde stijl, toonsoort en akkoorden-variant passen bij elkaar.</p>'+
      '<label>Spoor<select id="gRole">'+opt(roles,o.role)+'</select></label><label>Stijl<select id="gStyle">'+opt(styles,o.style)+'</select></label>'+
      '<label>Grondtoon<select id="gKey">'+opt(NAMES.map(function(n,i){return [i,n];}),o.key)+'</select></label><label>Toonladder<select id="gScale">'+opt(SCALE_KEYS.map(function(k){return [k,SCALES[k].label];}),o.scale)+'</select></label>'+
      '<label>Akkoordtype<select id="gChord">'+opt(chords,o.chord)+'</select></label><label>Akkoorden-variant<input id="gProg" type="number" min="1" max="100" value="'+o.prog+'"></label>'+
      '<label>Spoor-variant<input id="gVar" type="number" min="1" max="100" value="'+o.variant+'"></label><label>Lengte patroon<select id="gBars">'+opt([[4,'4 maten'],[8,'8 maten'],[16,'16 maten']],o.bars)+'</select></label>'+
      '<label>Energie<input id="gEnergy" type="range" min="1" max="5" value="'+o.energy+'"></label><label>Swing<input id="gSwing" type="range" min="50" max="66" value="'+o.swing+'"></label>'+
      '<label>Evolutie<input id="gEvo" type="range" min="0" max="100" value="'+o.evo+'"></label>'+
      '<div class="acts"><button class="primary" data-gp="new">Nieuw spoor met dit patroon</button>'+(r&&r.gp?'<button data-gp="replace">Vervang gekozen regio</button>':(selTrack()&&selTrack().type==='inst'?'<button data-gp="add">Regio op gekozen spoor</button>':''))+
      '<button data-gp="band">Instant band (alle sporen van deze stijl)</button><button data-arr="1">Maak volledig arrangement</button></div>'+
      '<p class="note">Volledig arrangement: intro, opbouw, groove, break, drop en outro (144 maten) met markers, op basis van je instrumentsporen.</p></div>';
  }
  function gpRead(){ var o=gpDefaults($('gRole').value); o.style=$('gStyle').value; o.key=+$('gKey').value; o.scale=$('gScale').value; o.chord=$('gChord').value;
    o.prog=Math.max(1,Math.min(100,+$('gProg').value||1)); o.variant=Math.max(1,Math.min(100,+$('gVar').value||1)); o.bars=+$('gBars').value; o.energy=+$('gEnergy').value; o.swing=+$('gSwing').value; o.evo=+$('gEvo').value;
    if(o.role==='perc') o.ch=10; return o; }
  function gpAction(kind){
    var o=gpRead(); P.gpLast=clone(o); P.gpStyle=o.style; pushUndo();
    var start=Math.floor(playhead/4)*4, len=Math.max(o.bars*4,16);
    if(kind==='replace'){ var r=selRegion(), nr=gpRegion(o,r.start,r.len); Object.assign(r,{loopLen:nr.loopLen,notes:nr.notes,gp:nr.gp,name:nr.name}); }
    else if(kind==='add'){ var tr=selTrack(), rg=gpRegion(o,start,len); tr.regions.push(rg); sel.region=rg.id; }
    else if(kind==='band'){
      var parts=STYLES[o.style].parts;
      REC.ROLES.filter(function(k){ return parts[k]; }).forEach(function(role){ var oo=Object.assign({},o,{role:role}), ik=instFor(role,o.style), t=makeTrack('inst',REC.ROLE_NL[role],ik[0],ik[1]); P.tracks.push(t); t.regions.push(gpRegion(oo,start,len)); });
      if(!P.loop.on){ P.loop={on:true,start:start/4,end:start/4+o.bars}; }
    } else { var ik2=instFor(o.role,o.style), t2=makeTrack('inst',REC.ROLE_NL[o.role],ik2[0],ik2[1]); P.tracks.push(t2); var rg2=gpRegion(o,start,len); t2.regions.push(rg2); sel={track:t2.id,region:rg2.id}; }
    changed(); toast('Groove Partner: klaar');
  }

  // ---- opnemen & midi ----
  function recHTML(){
    return '<div class="sform wide"><h3>Opnemen via je audio-interface</h3>'+
      '<label>Ingang<select id="sInput"><option value="">Standaard</option></select></label>'+
      '<label>Kanalen<select id="sPair"><option value="0"'+(recPair===0?' selected':'')+'>1 + 2</option><option value="1"'+(recPair===1?' selected':'')+'>3 + 4</option></select></label>'+
      '<button class="primary" id="sOpenIn">'+(inputOpen?'Ingang actief ✓':'Activeer ingang')+'</button>'+
      '<div class="lvl"><i id="sInLvl"></i></div>'+
      '<label>Vertragingscorrectie (ms)<input type="number" id="sLat" value="'+recLatency+'" step="1"></label>'+
      '<label class="ck"><input type="checkbox" id="sCount"'+(P.countIn?' checked':'')+'> Inteller: één maat klik voor de opname</label>'+
      '<label>MIDI-opname kwantiseren<select id="sRQ"><option value="0">Uit</option><option value="0.25"'+(P.recQuant===0.25?' selected':'')+'>1/16</option><option value="0.5"'+(P.recQuant===0.5?' selected':'')+'>1/8</option><option value="1"'+(P.recQuant===1?' selected':'')+'>1/4</option></select></label>'+
      '<p class="note">Zet <b>R</b> aan op een audiospoor en druk op ● (of R). Je RD-8 zit op ingang 1, je Nord op 3 + 4 van je UMC404HD. Gebruik een koptelefoon zodat je opname niet terugkomt via je speakers.</p>'+
      '<div class="sep">MIDI</div><button id="sMidi">'+(midiAcc?'MIDI verbonden ✓':'MIDI verbinden')+'</button>'+
      '<label>MIDI-uitgang (naar RD-8 / Nord)<select id="sMidiOut"><option value="">Geen</option></select></label>'+
      '<p class="note">MIDI werkt in Chrome. Met de MIDI-ingang speel je het gekozen of opname-klare instrumentspoor met je Nord. Zonder keyboard: zet <b>Toetsenbord-piano</b> aan in de balk; toetsen A t/m L spelen noten, Z en X wisselen van octaaf.</p></div>';
  }
  async function refreshInputs(){
    var s=$('sInput'); if(!s) return; var list=await SE.inputs();
    s.innerHTML='<option value="">Standaard</option>'+list.map(function(d,i){ return '<option value="'+esc(d.deviceId)+'">'+esc(d.label||('Ingang '+(i+1)))+'</option>'; }).join('');
    var um=list.find(function(d){ return /UMC/i.test(d.label); }); if(um) s.value=um.deviceId;
    var mo=$('sMidiOut'); if(mo && midiAcc){ var outs=Array.from(midiAcc.outputs.values()); mo.innerHTML='<option value="">Geen</option>'+outs.map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o.name)+'</option>'; }).join(''); if(midiOut) mo.value=midiOut.id; }
  }
  async function connectMidi(){
    if(!navigator.requestMIDIAccess){ toast('Deze browser ondersteunt geen MIDI. Gebruik Chrome.'); return; }
    try{ midiAcc=await navigator.requestMIDIAccess(); }catch(e){ toast('Geen toegang tot MIDI.'); return; }
    var bind=function(){ midiAcc.inputs.forEach(function(inp){ inp.onmidimessage=function(m){ var d=m.data, st=d[0]&0xF0; if(st===0x90&&d[2]>0) noteOn(d[1],d[2]); else if(st===0x80||(st===0x90&&d[2]===0)) noteOff(d[1]); }; }); };
    bind(); midiAcc.onstatechange=bind;
    var outs=Array.from(midiAcc.outputs.values()); midiOut=outs.find(function(o){ return /UMC/i.test(o.name); })||null;
    renderPane(); toast('MIDI verbonden'+(midiOut?' · uitgang '+midiOut.name:''));
  }

  // ---------- import / export ----------
  async function importFiles(files){
    var ac=SE.ctx(); pushUndo();
    for(var i=0;i<files.length;i++){
      try{ var b=await ac.decodeAudioData(await files[i].arrayBuffer()); var id=uid(); BUF[id]=b;
        var tr=selTrack(); if(!tr || tr.type!=='audio' || i>0){ tr=makeTrack('audio',files[i].name.replace(/\.[^.]+$/,'')); P.tracks.push(tr); }
        tr.regions.push({id:uid(), start:Math.floor(playhead/4)*4, len:b.duration/spb(), bufId:id, offset:0, gain:1, name:files[i].name.replace(/\.[^.]+$/,'')});
      }catch(e){ toast('Kan '+files[i].name+' niet lezen'); }
    }
    changed();
  }
  function download(name,data,type){ var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data],{type:type})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },1500); }
  function safe(n){ return (n||'Groove Partner').replace(/[^\p{L}\p{N} ._-]/gu,' ').replace(/\s+/g,' ').trim()||'Groove Partner'; }
  async function exportWav(loopOnly){
    var b0=loopOnly?P.loop.start*4:0, b1=loopOnly?P.loop.end*4:Math.ceil(songEnd()/4)*4; if(b1<=b0){ toast('Er is nog niets om te exporteren.'); return; }
    toast('Bezig met renderen …'); stop();
    var buf=await SE.render(P,b0,b1,BUF,function(p){ toast('Renderen … '+Math.round(p*100)+'%'); }); download(safe(P.name)+(loopOnly?' loop':'')+'.wav',SE.wav(buf),'audio/wav'); toast('WAV gedownload');
  }
  function exportMidi(){
    var end=Math.max(4,Math.ceil(songEnd()/4)*4), tracks=[];
    P.tracks.filter(function(t){ return t.type==='inst'; }).forEach(function(t){
      var notes=[]; t.regions.forEach(function(r){ SEnotes(r).forEach(function(n){ notes.push({t:Math.round(n.b*PPQ), d:Math.max(10,Math.round(n.d*PPQ)), n:n.n, v:n.v}); }); });
      if(notes.length) tracks.push({name:t.name, ch:t.midiOut.ch||1, notes:notes, beats:end});
    });
    if(!tracks.length){ toast('Geen MIDI-regio\u2019s om te exporteren.'); return; }
    download(safe(P.name)+'.mid',ENGINE.midiFile(tracks,P.bpm,end/4),'audio/midi'); toast('MIDI gedownload');
  }
  function SEnotes(r){ var out=[], L=r.loopLen||r.len; for(var k=0;k*L<r.len;k++) r.notes.forEach(function(n){ var b=k*L+n.t; if(n.t<L && b<r.len){ var t=n.t; if((r.swing||50)>50){ var q=n.t*4; if(Math.abs(q-Math.round(q))<1e-6&&Math.round(q)%2===1) t+=((r.swing-50)/50)*0.25; } out.push({b:r.start+k*L+t, d:n.d, n:n.n, v:n.v}); } }); return out; }

  // ---------- interactie in de tijdlijn ----------
  var drag=null;
  function laneAt(y){ var lanes=document.querySelectorAll('.slane:not(.alane)'); for(var i=0;i<lanes.length;i++){ var rc=lanes[i].getBoundingClientRect(); if(y>=rc.top && y<rc.bottom) return T(lanes[i].dataset.t); } return null; }
  function snapBeat(b){ var s=P.snap||1; return Math.max(0,Math.round(b/s)*s); }
  function onLanesDown(e){
    var al=e.target.closest('.alane'); if(al){ onAutoDown(e,al); e.preventDefault(); return; }
    var reg=e.target.closest('.sreg'), lanesRc=$('sLanes').getBoundingClientRect(), beat=(e.clientX-lanesRc.left)/ppb;
    if(reg){
      var tr=T(reg.dataset.t), r=tr.regions.find(function(x){ return x.id===reg.dataset.r; });
      sel={track:tr.id, region:r.id}; if(tab!=='editor'&&tab!=='gp') tab='editor';
      drag={mode:e.target.classList.contains('rz')?'resize':'move', tr:tr, r:r, x0:e.clientX, start0:r.start, len0:r.len, moved:false};
      pushUndo(); reg.setPointerCapture(e.pointerId); renderHeads(); renderPane(); document.querySelectorAll('.sreg.sel').forEach(function(x){ x.classList.remove('sel'); }); reg.classList.add('sel');
      e.preventDefault(); return;
    }
    var tr2=laneAt(e.clientY); if(tr2){ sel={track:tr2.id, region:null}; renderHeads(); renderLanes(); renderPane(); }
  }
  function onMove(e){
    if(!drag) return;
    var db=(e.clientX-drag.x0)/ppb; if(Math.abs(e.clientX-drag.x0)>3) drag.moved=true;
    var el=document.querySelector('.sreg[data-r="'+drag.r.id+'"]');
    if(drag.mode==='move'){ drag.r.start=snapBeat(drag.start0+db); var tgt=laneAt(e.clientY);
      if(tgt && tgt!==drag.tr && tgt.type===drag.tr.type){ drag.tr.regions=drag.tr.regions.filter(function(x){ return x!==drag.r; }); tgt.regions.push(drag.r); drag.tr=tgt; sel.track=tgt.id; renderLanes(); renderHeads(); return; }
      if(el) el.style.left=(drag.r.start*ppb)+'px'; }
    else { drag.r.len=Math.max(P.snap||1,snapBeat(drag.start0+drag.len0+db)-drag.r.start);
      if(drag.tr.type==='audio'){ var b=BUF[drag.r.bufId]; if(b) drag.r.len=Math.min(drag.r.len,(b.duration-drag.r.offset)/spb()); }
      if(el){ el.style.width=(drag.r.len*ppb)+'px'; drawRegion(el); } }
  }
  function onUp(){ if(!drag) return; var m=drag.moved; if(!m) undoStack.pop(); drag=null; if(m) changed(false); }
  function onLanesDbl(e){
    if(e.target.closest('.sreg')){ tab='editor'; renderPane(); return; }
    var tr=laneAt(e.clientY); if(!tr || tr.type!=='inst') return;
    var rc=$('sLanes').getBoundingClientRect(), b=Math.floor((e.clientX-rc.left)/ppb/4)*4; pushUndo();
    var r={id:uid(), start:b, len:16, loopLen:tr.inst.kind==='drums'?4:16, notes:[], name:tr.inst.kind==='drums'?'Beat':'MIDI'};
    tr.regions.push(r); sel={track:tr.id, region:r.id}; tab='editor'; changed();
  }
  var rulerDrag=null;
  function onRulerDown(e){
    var mk=e.target.closest('.smark'); if(mk){ var m=P.markers.find(function(x){ return x.id===mk.dataset.mk; });
      if(e.altKey){ pushUndo(); P.markers=P.markers.filter(function(x){ return x!==m; }); changed(); return; }
      if(e.detail===2){ var nm=prompt('Naam van de marker',m.name); if(nm){ pushUndo(); m.name=nm; changed(); } return; }
      playhead=m.b; if(SE.isPlaying()){ stop(); play(); } drawPlayhead(); return; }
    var rc=$('sRuler').getBoundingClientRect(), b=Math.max(0,(e.clientX-rc.left)/ppb), top=e.clientY-rc.top<rc.height/2;
    if(top){ var bar=Math.floor(b/4); rulerDrag={a:bar}; pushUndo(); P.loop={on:true,start:bar,end:bar+1}; renderRuler(); $('sRuler').setPointerCapture(e.pointerId); }
    else { playhead=snapBeat(b); if(SE.isPlaying()){ stop(); play(); } drawPlayhead(); }
  }
  function onRulerMove(e){ if(!rulerDrag) return; var rc=$('sRuler').getBoundingClientRect(), bar=Math.max(0,Math.floor((e.clientX-rc.left)/ppb/4)); P.loop.start=Math.min(rulerDrag.a,bar); P.loop.end=Math.max(rulerDrag.a,bar)+1; renderRuler(); }
  function onRulerUp(){ if(rulerDrag){ rulerDrag=null; changed(false); } }

  // pianorol
  var rdrag=null;
  function onRollDown(e){
    var h=rollHit(e), r=selRegion(), t=selTrack();
    if(h.keys){ SE.preview(P,t,h.pitch); return; }
    pushUndo();
    if(h.idx>=0 && (e.altKey || e.detail===2)){ r.notes.splice(h.idx,1); PR.selNote=-1; changed(false); drawRoll(); return; }
    if(h.idx<0){ var n={t:Math.max(0,Math.floor(h.beat/PR.grid)*PR.grid), d:PR.grid, n:h.pitch, v:PR.vel}; if(n.t>=(r.loopLen||r.len)) { undoStack.pop(); return; } r.notes.push(n); h.idx=r.notes.length-1; h.edge=true; SE.preview(P,t,n.n); }
    PR.selNote=h.idx; var nn=r.notes[h.idx];
    rdrag={idx:h.idx, mode:h.edge?'len':'move', b0:h.beat, t0:nn.t, d0:nn.d, p0:nn.n, y0:e.clientY};
    $('sRollCv').setPointerCapture(e.pointerId); drawRoll();
  }
  function onRollMove(e){ if(!rdrag) return; var r=selRegion(), n=r.notes[rdrag.idx], h=rollHit(e), L=r.loopLen||r.len;
    if(rdrag.mode==='len') n.d=Math.max(PR.grid,snapB(h.beat-n.t,PR.grid)||PR.grid);
    else { n.t=Math.max(0,Math.min(L-PR.grid,rdrag.t0+snapB(h.beat-rdrag.b0,PR.grid))); var np=Math.max(PR.lo,Math.min(PR.hi,rdrag.p0-Math.round((e.clientY-rdrag.y0)/PR.rowH))); if(np!==n.n){ n.n=np; SE.preview(P,selTrack(),np); } }
    drawRoll(); }
  function onRollUp(){ if(rdrag){ rdrag=null; changed(false); } }

  // ---------- events ----------
  function bind(){
    $('sPlay').onclick=toggle; $('sRec').onclick=toggleRecord; $('sToStart').onclick=function(){ playhead=P.loop.on?P.loop.start*4:0; if(SE.isPlaying()){ stop(); play(); } drawPlayhead(); $('sArr').scrollLeft=0; };
    $('sLoop').onclick=function(){ P.loop.on=!P.loop.on; changed(); };
    $('sMetro').onclick=function(){ P.metronome=!P.metronome; syncBar(); if(SE.isPlaying()){ stop(); play(); } save(); };
    $('sPiano').onclick=function(){ pianoOn=!pianoOn; syncBar(); toast(pianoOn?'Toetsenbord-piano aan: A t/m L spelen noten, Z/X octaaf':'Toetsenbord-piano uit'); };
    $('sBpm').onchange=function(e){ pushUndo(); var nb=Math.max(40,Math.min(220,+e.target.value||P.bpm)), f=P.bpm/nb; P.tracks.forEach(function(t){ if(t.type==='audio') t.regions.forEach(function(r){ r.len*=1/f; }); }); P.bpm=nb; SE.setBpm(nb); changed(); };
    $('sKey').onchange=function(e){ P.key=+e.target.value; changed(false); };
    $('sScale').onchange=function(e){ P.scale=e.target.value; changed(false); };
    $('sSnap').onchange=function(e){ P.snap=+e.target.value; save(); };
    $('sName').onchange=function(e){ P.name=e.target.value||'Project'; save(); };
    $('sZoom').oninput=function(e){ ppb=+e.target.value; render(true); };
    $('sImport').onclick=function(){ $('sFile').click(); };
    $('sFile').onchange=function(e){ importFiles(Array.from(e.target.files)); e.target.value=''; };
    $('sUndo').onclick=undo;
    $('sExpMenu').addEventListener('click',function(e){ var b=e.target.closest('[data-exp]'); if(!b) return; $('sExpMenu').removeAttribute('open');
      var k=b.dataset.exp; if(k==='wav') exportWav(false); if(k==='loop') exportWav(true); if(k==='midi') exportMidi();
      if(k==='new' && confirm('Nieuw leeg project beginnen? Het huidige project wordt overschreven.')){ stop(); pushUndo(); P=newProject(); BUF={}; playhead=0; sel={track:null,region:null}; changed(); } });
    var lanes=$('sLanes'); lanes.addEventListener('pointerdown',onLanesDown); lanes.addEventListener('dblclick',onLanesDbl);
    document.addEventListener('pointermove',function(e){ onMove(e); onRulerMove(e); onRollMove(e); onAutoMove(e); if(vdrag) velAt(e); });
    document.addEventListener('pointerup',function(){ onUp(); onRulerUp(); onRollUp(); onAutoUp(); if(vdrag){ vdrag=false; changed(false); } });
    document.addEventListener('pointerdown',function(e){ if(e.target.id==='sVelCv'){ pushUndo(); vdrag=true; velAt(e); } });
    $('sSplit').onclick=function(){ splitAt(playhead); };
    $('sMarker').onclick=addMarker;
    $('sTap').onclick=tap;
    $('sHelpBtn').onclick=function(){ $('sHelp').hidden=false; };
    $('sHelp').addEventListener('click',function(e){ if(e.target===$('sHelp')||e.target.closest('[data-close]')) $('sHelp').hidden=true; });
    $('sProjMenu').addEventListener('toggle',function(){ if($('sProjMenu').open) renderProjects(); });
    $('sProjMenu').addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; $('sProjMenu').removeAttribute('open');
      if(b.dataset.open) openProject(b.dataset.open);
      if(b.dataset.proj==='new'){ stop(); P=newProject(); P.id=uid(); BUF={}; undoStack=[]; playhead=0; sel={track:null,region:null}; changed(); toast('Nieuw project'); }
      if(b.dataset.proj==='dup') duplicateProject();
      if(b.dataset.proj==='del') deleteProject(); });
    $('sRuler').addEventListener('pointerdown',onRulerDown);
    $('viewStudio').addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b) return; var d=b.dataset;
      if(d.st){ tab=d.st; renderPane(); return; }
      if(d.tm){ var t=T(d.tm); t.mute=!t.mute; changed(false); return; }
      if(d.ts){ var t2=T(d.ts); t2.solo=!t2.solo; changed(false); return; }
      if(d.ta){ var t3=T(d.ta); t3.arm=!t3.arm; renderHeads(); save(); return; }
      if(d.tauto){ var t4=T(d.tauto); t4.showAuto=!t4.showAuto; render(true); save(); return; }
      if(d.aclr){ var t5=T(d.aclr); pushUndo(); if(t5.auto) t5.auto[t5.autoPar||'vol']=[]; changed(); return; }
      if(d.fxp){ var t6=selTrack(); pushUndo(); t6.ins=clone(FXP[d.fxp]); changed(); return; }
      if(d.arr){ makeArrangement(); return; }
      if(d.col){ pushUndo(); selTrack().color=d.col; changed(); return; }
      if(d.mv){ var i=P.tracks.indexOf(selTrack()), j=i+(+d.mv); if(j>=0&&j<P.tracks.length){ pushUndo(); var tt=P.tracks[i]; P.tracks[i]=P.tracks[j]; P.tracks[j]=tt; changed(); } return; }
      if(d.dup){ pushUndo(); var c=clone(selTrack()); c.id=uid(); c.name+=' (kopie)'; c.regions.forEach(function(r){ r.id=uid(); }); P.tracks.splice(P.tracks.indexOf(selTrack())+1,0,c); sel={track:c.id,region:null}; changed(); return; }
      if(d.del){ var tdel=selTrack(); if(confirm('Spoor "'+tdel.name+'" verwijderen?')){ pushUndo(); P.tracks=P.tracks.filter(function(x){ return x!==tdel; }); sel={track:null,region:null}; changed(); } return; }
      if(b.id==='sAddRow'||b.id==='sAddTrack'){ addTrackMenu(); return; }
      if(d.em){ editMode=d.em; renderPane(); return; }
      if(d.step!==undefined){ var r=selRegion(), s=+d.step, n=+d.n, i=r.notes.findIndex(function(x){ return x.n===n && Math.abs(x.t*4-s)<0.01; }); pushUndo();
        if(i>=0 && !(e.shiftKey && r.notes[i].v<115)) r.notes.splice(i,1); else if(i>=0) r.notes[i].v=127; else { r.notes.push({t:s/4, d:0.25, n:n, v:e.shiftKey?127:100}); SE.preview(P,selTrack(),n); }
        changed(false); return; }
      if(d.prev){ SE.preview(P,selTrack(),+d.prev); return; }
      if(d.clear!==undefined){ pushUndo(); selRegion().notes=[]; changed(false); return; }
      if(d.quant!==undefined){ pushUndo(); selRegion().notes.forEach(function(n){ n.t=snapB(n.t,PR.grid); }); changed(false); return; }
      if(d.tr){ pushUndo(); selRegion().notes.forEach(function(n){ n.n=Math.max(0,Math.min(127,n.n+(+d.tr))); }); changed(false); return; }
      if(d.regen!==undefined){ var rg=selRegion(); pushUndo(); rg.gp.variant=rg.gp.variant%100+1; var nr=gpRegion(rg.gp,rg.start,rg.len); Object.assign(rg,{notes:nr.notes,loopLen:nr.loopLen,name:nr.name}); changed(false); return; }
      if(d.gp){ gpAction(d.gp); return; }
      if(b.id==='sOpenIn'){ openIn(); return; }
      if(b.id==='sMidi'){ connectMidi(); return; }
      var hd=e.target.closest('.shead'); if(hd){ sel={track:hd.dataset.t, region:null}; renderHeads(); renderLanes(); renderPane(); }
    });
    $('sHeads').addEventListener('click',function(e){ if(e.target.closest('button')) return; var hd=e.target.closest('.shead'); if(hd){ sel={track:hd.dataset.t, region:null}; renderHeads(); renderLanes(); if(tab==='editor') tab='inst'; renderPane(); } });
    $('sHeads').addEventListener('dblclick',function(e){ var hd=e.target.closest('.shead'); if(!hd) return; var t=T(hd.dataset.t), nm=prompt('Naam van het spoor',t.name); if(nm){ pushUndo(); t.name=nm; changed(); } });
    $('viewStudio').addEventListener('input',function(e){
      var d=e.target.dataset, v=e.target.value, t=selTrack();
      if(d.mx){ if(d.mx==='master') P.masterVol=+v; else T(d.id)[d.mx]=+v; SE.apply(P); save(); return; }
      if(d.fx){ var tr=T(d.id); tr.fx[d.fx]= d.fx==='cutoff' ? Math.round(60*Math.pow(20000/60,v/100)) : v/100; SE.apply(P); save(); return; }
      if(d.par){ t.inst.params[d.par]=+v; var sp=e.target.nextElementSibling; if(sp) sp.textContent=(+v).toFixed(+e.target.step<1?2:0); save(); return; }
      if(d.swing!==undefined){ selRegion().swing=+v; e.target.nextElementSibling.textContent=v+'%'; save(); if(SE.isPlaying()) SE.refresh(); return; }
      if(d.vel!==undefined){ PR.vel=+v; var r=selRegion(); if(r && PR.selNote>=0 && r.notes[PR.selNote]){ r.notes[PR.selNote].v=+v; drawRoll(); save(); } return; }
      if(d.rgain!==undefined){ selRegion().gain=+v; save(); return; }
      if(d.ins){ t.ins=t.ins||{}; t.ins[d.ins]=+v; var sp2=e.target.nextElementSibling; if(sp2) sp2.textContent=(+v).toFixed(+e.target.step<1?2:0)+(d.ins==='drive'||d.ins==='comp'?'':' dB'); SE.apply(P); save(); return; }
    });
    $('viewStudio').addEventListener('change',function(e){
      var d=e.target.dataset, t=selTrack(), v=e.target.value;
      if(d.loop!==undefined){ pushUndo(); var r=selRegion(); r.loopLen=+v; r.notes=r.notes.filter(function(n){ return n.t<r.loopLen; }); changed(false); }
      if(d.grid!==undefined){ PR.grid=+v; drawRoll(); }
      if(d.roff!==undefined){ pushUndo(); selRegion().offset=Math.max(0,+v); changed(false); }
      if(d.kind!==undefined){ pushUndo(); var pre=Object.keys(SE.PRESETS[v])[0]; t.inst={kind:v,preset:pre,params:clone(SE.PRESETS[v][pre])}; changed(); }
      if(d.preset!==undefined){ pushUndo(); t.inst.preset=v; t.inst.params=clone(SE.PRESETS[t.inst.kind][v]); changed(); }
      if(d.tname!==undefined){ pushUndo(); t.name=v; changed(); }
      if(d.mo!==undefined){ t.midiOut.on=e.target.checked; save(); if(SE.isPlaying()) SE.refresh(); }
      if(d.moch!==undefined){ t.midiOut.ch=Math.max(1,Math.min(16,+v||1)); save(); }
      if(d.mx||d.fx||d.par) changed(false);
      if(e.target.id==='sPair') recPair=+v;
      if(e.target.id==='sCount'){ P.countIn=e.target.checked; save(); }
      if(e.target.id==='sRQ'){ P.recQuant=+v; save(); }
      if(d.apar){ T(d.apar).autoPar=v; renderLanes(); save(); }
      if(e.target.id==='sLat') recLatency=+v||0;
      if(e.target.id==='sMidiOut'){ midiOut=midiAcc?midiAcc.outputs.get(v)||null:null; }
    });
    document.addEventListener('pointerdown',function(e){ if(e.target.id==='sRollCv') onRollDown(e); });
    addEventListener('keydown',onKey); addEventListener('keyup',function(e){ if(!active()||!pianoOn) return; var k=KEYMAP[e.key.toLowerCase()]; if(k!=null){ noteOff(60+oct*12+k); } });
    new ResizeObserver(function(){ if(active()) document.querySelectorAll('.sreg').forEach(drawRegion); }).observe($('sArr'));
  }
  async function openIn(){ try{ var info=await SE.openInput($('sInput').value); inputOpen=true; toast('Ingang actief: '+info.label+' ('+info.channels+' kanalen)'); renderPane(); refreshInputs(); requestAnimationFrame(function lv(){ meters(); if(inputOpen && tab==='rec') requestAnimationFrame(lv); }); }
    catch(e){ toast('Geen toegang tot je audio-ingang: '+e.message); } }
  function addTrackMenu(){
    var c=prompt('Welk spoor?\n1 = Audio\n2 = Drums\n3 = Bas-synth\n4 = Poly-synth\n5 = Keys','2'); if(!c) return;
    var m={1:['audio','Audio'],2:['inst','Drums','drums','909 (RD-8)'],3:['inst','Bas','bass','Analoge bas'],4:['inst','Synth','poly','Warme pad'],5:['inst','Keys','keys','Housepiano']}[c.trim()];
    if(!m){ toast('Kies 1 t/m 5'); return; } pushUndo(); var t=makeTrack(m[0],m[1]+' '+(P.tracks.length+1),m[2],m[3]); P.tracks.push(t); sel={track:t.id,region:null}; changed();
  }
  function active(){ return !$('viewStudio').hidden; }
  function onKey(e){
    if(!active()) return; var tag=e.target.tagName; if(/INPUT|SELECT|TEXTAREA/.test(tag)) return;
    var k=e.key.toLowerCase(), mod=e.metaKey||e.ctrlKey;
    if(e.code==='Space'){ e.preventDefault(); toggle(); return; }
    if(mod && k==='z'){ e.preventDefault(); undo(); return; }
    if(mod && k==='t'){ e.preventDefault(); splitAt(playhead); return; }
    if(mod && k==='c'){ var rc=selRegion(); if(rc){ clip={type:selTrack().type, r:clone(rc)}; toast('Regio gekopieerd'); } return; }
    if(mod && k==='v'){ var tv=selTrack(); if(clip && tv && tv.type===clip.type){ pushUndo(); var nc=clone(clip.r); nc.id=uid(); nc.start=snapBeat(playhead); tv.regions.push(nc); sel.region=nc.id; changed(false); } else toast('Kies een spoor van hetzelfde type om te plakken.'); return; }
    if(mod && k==='d'){ e.preventDefault(); var r=selRegion(), t=selTrack(); if(r){ pushUndo(); var c=clone(r); c.id=uid(); c.start=r.start+r.len; t.regions.push(c); sel.region=c.id; changed(false); } return; }
    if(pianoOn && !mod){ if(k==='z'){ oct=Math.max(-3,oct-1); toast('Octaaf '+(4+oct)); return; } if(k==='x'){ oct=Math.min(3,oct+1); toast('Octaaf '+(4+oct)); return; }
      var s=KEYMAP[k]; if(s!=null){ if(!e.repeat) noteOn(60+oct*12+s,100); e.preventDefault(); return; } }
    if(k==='backspace'||k==='delete'){ var t2=selTrack(), r2=selRegion(); if(r2 && tab==='editor' && PR.selNote>=0 && $('sRollCv')){ pushUndo(); r2.notes.splice(PR.selNote,1); PR.selNote=-1; changed(false); e.preventDefault(); return; }
      if(r2){ pushUndo(); t2.regions=t2.regions.filter(function(x){ return x!==r2; }); sel.region=null; changed(false); e.preventDefault(); } else if(t2 && confirm('Spoor "'+t2.name+'" verwijderen?')){ pushUndo(); P.tracks=P.tracks.filter(function(x){ return x!==t2; }); sel={track:null,region:null}; changed(); } return; }
    if(mod) return;
    if(k==='m'){ var rm=selRegion(); if(rm){ pushUndo(); rm.muted=!rm.muted; changed(false); } return; }
    if(k==='?'){ $('sHelp').hidden=false; return; }
    if(k==='r'){ toggleRecord(); } else if(k==='c'){ P.loop.on=!P.loop.on; changed(); } else if(k==='k'){ $('sMetro').click(); } else if(k==='enter'){ $('sToStart').click(); }
  }

  // ---------- tonen ----------
  var initP=null;
  function init(){ return initP||(initP=doInit()); }
  async function doInit(){
    $('sKey').innerHTML=NAMES.map(function(n,i){ return '<option value="'+i+'">'+n+'</option>'; }).join('');
    $('sScale').innerHTML=SCALE_KEYS.map(function(k){ return '<option value="'+k+'">'+SCALES[k].label+'</option>'; }).join('');
    $('sSnap').innerHTML=SNAPS.map(function(s){ return '<option value="'+s[1]+'">'+s[0]+'</option>'; }).join('');
    bind();
    if(!P){ var ok=await load(); if(!ok) P=newProject(); }
    render(true);
  }
  function show(){ init().then(function(){ render(true); }); }
  function hasContent(){ return P && songEnd()>0; }

  return {init:init, show:show, fromAnalysis:fromAnalysis, stop:function(){ if(SE.isPlaying()) stop(); }, get P(){ return P; }, hasContent:hasContent};
})();
