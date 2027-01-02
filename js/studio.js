// =====================================================================
//  Groove Partner Studio · Studio-modus (kleine DAW)
// =====================================================================
var STUDIO = (function(){
  var $=function(id){ return document.getElementById(id); };
  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function uid(){ return Math.random().toString(36).slice(2,9); }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function toast(t){ var el=$('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(function(){ el.classList.remove('show'); },2800); }
  var HW=270;
  var COLORS=['#ff8a2a','#e23b2e','#ff6b9a','#9d8cff','#4fc3f7','#6ee7a8','#f2c14e','#d9d4cb','#a9bdd3','#cbb59d'];
  var STEP_ROWS=[['Kick',36],['Rimshot',37],['Snare',40],['Clap',39],['Closed hat',42],['Open hat',46],['Ride / cymbal',51],['Lage tom',45],['Middentom',47],['Hoge tom',50],['Cowbell',56],['Conga',63],['Shaker',70]];
  var KEYMAP={a:0,w:1,s:2,e:3,d:4,f:5,t:6,g:7,y:8,h:9,u:10,j:11,k:12,o:13,l:14,p:15,';':16};
  var SNAPS=[['Maat',4],['Tel',1],['1/8',0.5],['1/16',0.25]];

  // ---------- project ----------
  var P=null, BUF={}, sel={track:null, region:null, many:{}}, redoStack=[], tool='pointer', follow=true, focusArea='arr', clip=null, undoStack=[], ppb=22, tab='editor', pianoOn=false, oct=0;
  var midiAcc=null, midiIn=null, midiOut=null, recLatency=0, recPair=0, inputOpen=false, recState=null, playFrom=0, playhead=0, dirtySave=0;

  function newProject(){
    return {v:1, name:'Nieuw project', bpm:124, key:9, scale:'minor', bars:64, snap:1, loop:{on:true,start:0,end:4}, metronome:false, masterVol:0.9,
      tracks:[makeTrack('inst','Drums','drums','909 (RD-8)'), makeTrack('inst','Bas','bass','Analoge bas'), makeTrack('audio','Audio 1')]};
  }
  function makeTrack(type,name,kind,preset){
    var n=P?P.tracks.length:0, tr={id:uid(), name:name, type:type, color:COLORS[(n*3+(type==='audio'?7:0))%COLORS.length], vol:0.8, pan:0, mute:false, solo:false, arm:false,
      fx:{cutoff:20000, delay:0, reverb:type==='audio'?0:0.08}, midiOut:{on:false,ch:isDrum(kind)?10:1}, regions:[]};
    if(type==='inst'){ tr.inst={kind:kind, preset:preset, params:clone(SE.PRESETS[kind][preset])}; }
    if(type==='bus'){ tr.fx.reverb=0; tr.color='#8e8e96'; }
    return tr;
  }
  function setSel(t,r){ sel={track:t, region:r, many:{}}; if(r) sel.many[r]=1; }
  function selOne(r){ sel.region=r; sel.many={}; if(r) sel.many[r]=1; }
  function isSel(rid){ return !!(sel.many&&sel.many[rid]) || sel.region===rid; }
  function selList(){ var out=[]; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ if(isSel(r.id)) out.push({t:t, r:r}); }); }); return out; }
  function T(id){ return P.tracks.find(function(t){ return t.id===id; }); }
  function selTrack(){ return sel.track?T(sel.track):null; }
  function selRegion(){ var t=selTrack(); if(!t||!sel.region) return null; return t.regions.find(function(r){ return r.id===sel.region; })||clipById(t,sel.region); }
  function clipById(t,id){ var c=t.clips||{}; for(var k in c) if(c[k]&&c[k].id===id) return c[k]; return null; }
  function visTracks(){ return P.tracks.filter(function(t){ if(!t.out) return true; var b=T(t.out); return !(b && b.type==='bus' && b.fold); }); }
  function spb(){ return 60/P.bpm; }
  function srcSpb(r){ return (r.warp&&r.warp!=='off')?60/(r.srcBpm||P.bpm):60/P.bpm; }
  function isDrum(k){ return k==='drums'||k==='drumrack'; }
  var WARP={};
  function warpKey(id,f){ return id+'@'+f.toFixed(4); }
  function getWarp(id,f){ return WARP[warpKey(id,f)]||null; }
  function ensureWarps(){ var need=[]; P.tracks.forEach(function(t){ if(t.type!=='audio') return; t.regions.forEach(function(r){ if(r.warp==='tempo' && BUF[r.bufId]){ var sb=r.srcBpm||P.bpm; if(Math.abs(sb-P.bpm)>0.01){ var f=sb/P.bpm; if(!WARP[warpKey(r.bufId,f)]) need.push([r.bufId,f]); } } }); });
    need.forEach(function(x){ WARP[warpKey(x[0],x[1])]=SE.stretch(SE.ctx(),BUF[x[0]],x[1]); }); if(need.length) toast('Audio op '+P.bpm+' BPM gezet (toonhoogte blijft gelijk)'); }
  function usedBufIds(){ var ids={}; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ if(r.bufId) ids[r.bufId]=1; });
    if(t.clips) Object.keys(t.clips).forEach(function(k){ var c=t.clips[k]; if(c&&c.bufId) ids[c.bufId]=1; });
    if(t.inst && t.inst.params){ if(t.inst.params.buf) ids[t.inst.params.buf]=1; var pads=t.inst.params.pads||{}; Object.keys(pads).forEach(function(k){ if(pads[k].buf) ids[pads[k].buf]=1; }); } }); return ids; }
  function songEnd(){ var e=0; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ e=Math.max(e,r.start+r.len); }); }); return e; }

  function pushUndo(){ undoStack.push(JSON.stringify(P)); if(undoStack.length>80) undoStack.shift(); redoStack=[]; }
  function undo(){ if(!undoStack.length){ toast('Niets om ongedaan te maken'); return; } redoStack.push(JSON.stringify(P)); P=JSON.parse(undoStack.pop()); PR.sel=new Set(); changed(true); toast('Ongedaan gemaakt'); }
  function redo(){ if(!redoStack.length){ toast('Niets om opnieuw te doen'); return; } undoStack.push(JSON.stringify(P)); P=JSON.parse(redoStack.pop()); PR.sel=new Set(); changed(true); toast('Opnieuw gedaan'); }
  function changed(all){ syncPlayers(); SE.setBuffers(BUF); SE.apply(P); renderChordLane(); if(VIEW==='ses') setTimeout(renderSession,0); if(WINS.length) setTimeout(function(){ WINS=WINS.filter(function(w){ return w.tid==='__master'||T(w.tid); }); renderWins(); },0); if(SE.isPlaying()) SE.refresh(); render(all!==false); save(); }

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
    undoStack=[]; setSel(null,null); playhead=0;
    var ids=usedBufIds();
    var ac=SE.ctx();
    for(var id in ids){ var d=await get('buf:'+id); if(d){ var b=ac.createBuffer(d.ch.length,d.ch[0].length,d.sr); d.ch.forEach(function(c,i){ b.copyToChannel(c,i); }); BUF[id]=b; savedBufs[id]=1; } }
    return true;
  }

  // ---------- transport ----------
  function midiOutFn(tr,n,v,t,dur){ if(!midiOut) return; var ch=((tr.midiOut.ch||1)-1)&15, ts=performance.now()+(t-SE.ctx().currentTime)*1000; try{ midiOut.send([0x90|ch,n,v],ts); midiOut.send([0x80|ch,n,0],ts+dur*1000); }catch(e){} }
  function play(from,countInEnd){
    playFrom=from!=null?from:playhead;
    SE.stopAudition(); if(LIB.playing){ LIB.playing=null; renderLib(); }
    ensureWarps(); SE.setBuffers(BUF);
    var sess=VIEW==='ses' && !recState; if(!sess) clearLive();
    var t=SE.play(P,playFrom,{buffers:BUF, metronome:P.metronome, countInEnd:countInEnd, midiOut:midiOut?midiOutFn:null, session:sess});
    if(recState) recState.transportT=t;
    $('sPlay').classList.add('on'); $('sPlay').textContent='■'; requestAnimationFrame(anim); clockStart(t,playFrom);
  }
  function stop(){
    var pos=SE.position(); SE.stop(true); clockStop();
    if(SES.rec && Object.keys(SES.recOpen).length) closeSessRec(Math.ceil((pos||playhead)/4)*4);
    clearLive(); if(VIEW==='ses') renderSession();
    if(recState) finishRecording();
    $('sPlay').classList.remove('on'); $('sPlay').textContent='▶'; $('sRec').classList.remove('on');
    if(midiOut) for(var c=0;c<16;c++) try{ midiOut.send([0xB0|c,123,0]); }catch(e){}
    drawPlayhead();
  }
  function toggle(){ SE.isPlaying()?stop():play(); }
  function anim(){
    if(!SE.isPlaying()) return;
    var b=SE.position(); if(b!=null){ playhead=b; drawPlayhead(follow); }
    meters(); rollPlayhead(); stepPlayhead(); if(VIEW==='ses') sessTick(b);
    requestAnimationFrame(anim);
  }
  function fmtPos(b){ var bar=Math.floor(b/4)+1, beat=Math.floor(b%4)+1, six=Math.floor((b*4)%4)+1; return bar+'.'+beat+'.'+six; }
  function drawPlayhead(follow){
    $('sPh').style.transform='translateX('+(playhead*ppb)+'px)'; $('sPos').textContent=fmtPos(playhead).replace(/\./g,' '); var sec=playhead*60/P.bpm; $('sTime').textContent=Math.floor(sec/60)+':'+('0'+(sec%60).toFixed(1)).slice(-4);
    if(arguments[0]){ var sc=$('sArr'), x=playhead*ppb+HW; if(x>sc.scrollLeft+sc.clientWidth-40 || x<sc.scrollLeft+HW) sc.scrollLeft=Math.max(0,x-260); }
  }

  // ---------- opnemen ----------
  function toggleRecord(){
    if(recState){ stop(); return; }
    var armed=P.tracks.filter(function(t){ return t.arm; });
    if(!armed.length){ toast('Zet eerst R aan op een spoor om op te nemen.'); return; }
    var aud=armed.find(function(t){ return t.type==='audio'; }), inst=armed.find(function(t){ return t.type==='inst'; });
    if(aud && !inputOpen){ tab='rec'; renderPane(); toast('Activeer eerst je audio-ingang (tab Opnemen & MIDI).'); return; }
    if(SE.isPlaying()) SE.stop(true);
    var pu=P.punch&&P.punch.on?P.punch:null;
    recState={audio:aud||null, inst:inst||null, start:pu?pu.start*4:playhead, end:pu?pu.end*4:null, notes:[], pending:{}};
    if(aud) SE.recStart(recPair);
    $('sRec').classList.add('on');
    if(pu){ var pf=Math.max(0,recState.start-4); recState.from=pf; play(pf); toast('Punch-in: opname van maat '+(pu.start+1)+' tot '+(pu.end+1)+' (1 maat aanloop)'); }
    else if(P.countIn){ var from=Math.max(0,playhead-4); recState.from=from; play(from,playhead); } else { recState.from=playhead; play(); }
  }
  function finishRecording(){
    var r=recState; recState=null;
    pushUndo();
    if(r.audio){
      var res=SE.recStop(recLatency,r.transportT+(r.start-r.from)*spb());
      if(res){ var id=uid(); BUF[id]=res.buffer; var ln=res.buffer.duration/spb(); if(r.end!=null) ln=Math.min(ln,r.end-r.start);
        if(ln>0.05) addTake(r.audio,{id:uid(), warp:'tempo', srcBpm:P.bpm, start:r.start, len:ln, bufId:id, offset:0, gain:1, name:'Opname'}); }
    }
    if(r.inst){
      var now=SE.position()||playhead; Object.keys(r.pending).forEach(function(n){ var p=r.pending[n]; r.notes.push({b:p.b, d:Math.max(0.05,now-p.b), n:+n, v:p.v}); });
      r.notes=r.notes.filter(function(x){ return x.b>=r.start-0.05 && (r.end==null || x.b<r.end); });
      if(P.recQuant){ r.notes.forEach(function(x){ x.b=Math.round(x.b/P.recQuant)*P.recQuant; }); }
      if(r.notes.length){
        var a=Math.floor(Math.min.apply(null,r.notes.map(function(x){return x.b;}))/4)*4, e=Math.ceil(Math.max.apply(null,r.notes.map(function(x){return x.b+x.d;}))/4)*4;
        addTake(r.inst,{id:uid(), start:a, len:Math.max(4,e-a), loopLen:Math.max(4,e-a), notes:r.notes.map(function(x){ return {t:x.b-a, d:x.d, n:x.n, v:x.v}; }), name:'Opname'});
      }
    }
    changed();
  }

  // take-mappen: opnemen over een bestaande regio maakt een nieuwe take
  function addTake(tr,nr){
    var ex=tr.regions.find(function(r){ var ov=Math.min(r.start+r.len,nr.start+nr.len)-Math.max(r.start,nr.start); return ov>Math.min(r.len,nr.len)*0.5; });
    if(!ex){ tr.regions.push(nr); setSel(tr.id,nr.id); return; }
    var snap=function(r){ return tr.type==='audio'?{bufId:r.bufId, offset:r.offset||0, len:r.len, start:r.start, name:r.name}:{notes:r.notes, loopLen:r.loopLen, len:r.len, start:r.start, name:r.name}; };
    if(!ex.takes){ ex.takes=[snap(ex)]; ex.takes[0].name='Take 1'; }
    var tk=snap(nr); tk.name='Take '+(ex.takes.length+1); ex.takes.push(tk); useTake(ex,ex.takes.length-1,tr);
    setSel(tr.id,ex.id); toast('Take '+ex.takes.length+' opgeslagen in de take-map · kies een andere take via rechtsklik of de Inspector');
  }
  function useTake(r,i,tr){ var tk=r.takes[i]; if(!tk) return; r.take=i; Object.keys(tk).forEach(function(k){ if(k!=='name') r[k]=tk[k]; }); r.name=(tk.name||'Take')+' ('+(i+1)+'/'+r.takes.length+')'; }

  // ---------- Session View (clips en scènes, zoals Live Loops / Ableton) ----------
  var VIEW='arr', SES={playing:{}, queued:{}, rec:false, recOpen:{}}, CW=138;
  function scenes(){ if(!P.scenes||!P.scenes.length) P.scenes=[1,2,3,4,5,6,7,8].map(function(i){ return {id:uid(), name:'Scène '+i}; }); return P.scenes; }
  function clearLive(){ Object.keys(SE.LIVE).forEach(function(k){ delete SE.LIVE[k]; }); SES.playing={}; SES.queued={}; }
  function setView(v){ VIEW=v; UI.view=v; saveUI(); $('viewStudio').classList.toggle('vses',v==='ses'); document.querySelectorAll('[data-vw]').forEach(function(b){ b.classList.toggle('on',b.dataset.vw===v); });
    $('sSess').hidden=v!=='ses'; $('sRuler').hidden=v==='ses'; $('sChord').hidden=v==='ses'; $('sChordHead').hidden=v==='ses'; $('sLanes').hidden=v==='ses'; $('sPh').hidden=v==='ses';
    if(SE.isPlaying()){ stop(); } if(v==='ses') renderSession(); else render(true); }
  function clipSummary(t,c){ if(!c) return ''; return t.type==='audio'?((c.len/4).toFixed(1)+' maten audio'):(c.notes.length+' noten · '+((c.loopLen||c.len)/4)+' maat'+((c.loopLen||c.len)>4?'en':'')); }
  function renderSession(){
    var sc=scenes(), vt=visTracks(), h='<div class="shd" style="width:'+(60+sc.length*CW+CW)+'px"><div class="scol0"><button data-sstopall="1" title="Stop alle clips">■</button></div>'+
      sc.map(function(x,i){ return '<div class="scn" data-scn="'+x.id+'" style="width:'+CW+'px"><button data-slaunch="'+x.id+'" title="Start deze scène (alle clips in de kolom)">▶</button><span title="Dubbelklik om te hernoemen">'+esc(x.name)+'</span></div>'; }).join('')+
      '<div class="scn add" style="width:'+CW+'px"><button data-saddscene="1">+ Scène</button></div></div>';
    vt.forEach(function(t){
      h+='<div class="srow2" data-t="'+t.id+'" style="width:'+(60+sc.length*CW+CW)+'px"><div class="scol0">'+(t.type==='bus'?'':'<button data-sstop="'+t.id+'" class="'+(SES.playing[t.id]||SES.queued[t.id]?'':'dim')+'" title="Stop de clip op dit spoor">■</button>')+'</div>';
      if(t.type!=='bus') sc.forEach(function(x){ var c=t.clips&&t.clips[x.id], pl=SES.playing[t.id]&&SES.playing[t.id].sid===x.id, q=SES.queued[t.id]&&SES.queued[t.id].sid===x.id;
        h+='<div class="scell'+(c?' has':'')+(pl?' play':'')+(q?' queued':'')+(c&&isSel(c.id)?' sel':'')+'" data-cell="'+x.id+'" data-t="'+t.id+'" style="width:'+CW+'px;--c:'+t.color+'">'+
          (c?'<button data-clp="'+x.id+'" data-t="'+t.id+'" class="clp" aria-label="Start clip">'+(pl?'■':'▶')+'</button><b>'+esc(c.name||'Clip')+'</b><small>'+clipSummary(t,c)+'</small><i class="prog"></i>':'<span class="cadd">＋</span>')+'</div>'; });
      h+='</div>'; });
    h+='<div class="sfoot2">Dubbelklik in een lege cel voor een nieuwe clip · rechtsklik voor meer · clips starten op de volgende maat</div>';
    var el=$('sSess'); el.innerHTML=h;
  }
  function nextBarB(pos){ var b=Math.ceil(pos/4-1e-6)*4; if(b-pos<0.08) b=Math.max(b,Math.ceil(pos/4)*4); return b; }
  function liveRegion(t,c,B){ var lr=Object.assign({},c,{id:'L'+uid(), start:B, len:t.type==='audio'?c.len:1e7, phase:0, _clip:c}); return lr; }
  function launch(tid,sid,B){
    var t=T(tid); if(!t||t.type==='bus') return; var c=sid?(t.clips||{})[sid]:null;
    if(!SE.isPlaying()){ playhead=0; play(0); }
    var pos=SE.position()||0; if(B==null) B=nextBarB(pos);
    var L=SE.LIVE[tid]=(SE.LIVE[tid]||[]).filter(function(r){ return r.start<B; }); L.forEach(function(r){ r.len=Math.min(r.len,B-r.start); r._stopB=B; });
    if(c){ L.push(liveRegion(t,c,B)); SES.queued[tid]={sid:sid,B:B}; } else { SES.queued[tid]={sid:null,B:B}; }
    if(SES.rec) sessRecEvent(t,c,B);
    if((B-pos)*60/P.bpm<0.2) SE.refresh();
    renderSession();
  }
  function launchScene(sid){ var pos=SE.isPlaying()?(SE.position()||0):0; if(!SE.isPlaying()){ playhead=0; play(0); pos=0; } var B=SE.isPlaying()&&pos>0?nextBarB(pos):0;
    P.tracks.forEach(function(t){ if(t.type==='bus') return; var c=t.clips&&t.clips[sid]; if(c) launch(t.id,sid,B); else if(SES.playing[t.id]||SES.queued[t.id]) launch(t.id,null,B); }); }
  function sessTick(pos){
    var ch=false;
    Object.keys(SES.queued).forEach(function(tid){ var q=SES.queued[tid]; if(pos>=q.B-0.02){ if(q.sid) SES.playing[tid]={sid:q.sid,startB:q.B}; else delete SES.playing[tid]; delete SES.queued[tid]; ch=true; } });
    Object.keys(SE.LIVE).forEach(function(tid){ var t=T(tid), L=SE.LIVE[tid]; if(!t) return;
      SE.LIVE[tid]=L.filter(function(r){ return r.start+r.len>pos-1; });
      if(t.type==='audio'){ var last=L[L.length-1]; if(last && !last._stopB && last.start+last.len<pos+8 && SES.playing[tid]){ var c=last._clip; SE.LIVE[tid].push(liveRegion(t,c,last.start+last.len)); } } });
    if(ch) renderSession();
    document.querySelectorAll('.scell.play').forEach(function(el){ var pl=SES.playing[el.dataset.t], c=pl&&(T(el.dataset.t).clips||{})[pl.sid]; if(!c) return; var L=c.loopLen||c.len||4, f=(((pos-pl.startB)%L)+L)%L/L; var pr=el.querySelector('.prog'); if(pr) pr.style.width=(f*100)+'%'; });
  }
  // opnemen van je session-performance naar het arrangement
  function overwrite(t,nr){ var a=nr.start, e=nr.start+nr.len; t.regions.slice().forEach(function(r){ if(r===nr || r._rec) return; var rs=r.start, re=r.start+r.len; if(re<=a+1e-6||rs>=e-1e-6) return;
      if(rs>=a-1e-6 && re<=e+1e-6){ t.regions.splice(t.regions.indexOf(r),1); return; }
      if(rs<a && re>e){ splitRegion(t,r,e,true); r.len=a-rs; return; }
      if(rs<a){ r.len=a-rs; return; }
      splitRegion(t,r,e,true); t.regions.splice(t.regions.indexOf(r),1); }); }
  function sessRecEvent(t,c,B){ var o=SES.recOpen[t.id]; if(o){ o.len=Math.max(0.25,B-o.start); delete o._rec; overwrite(t,o); delete SES.recOpen[t.id]; }
    if(c){ var r=clone(c); r.id=uid(); r.start=B; r.len=1e4; r.phase=0; r._rec=1; delete r._clip; if(t.type==='audio'){ r.len=c.len; } t.regions.push(r); SES.recOpen[t.id]=r; } }
  function closeSessRec(B){ pushUndo(); Object.keys(SES.recOpen).forEach(function(tid){ var r=SES.recOpen[tid], t=T(tid); r.len=Math.max(0.25,B-r.start); delete r._rec; overwrite(t,r); }); SES.recOpen={}; changed(); toast('Je session-performance staat nu in het arrangement (bestaande regio’s op die plek zijn overschreven · Cmd+Z maakt het ongedaan)'); }
  function newClip(t,sid,gp){ t.clips=t.clips||{}; pushUndo(); var c;
    if(t.type==='audio'){ toast('Audioclips maak je met rechtsklik · "Kopieer gekozen regio hierheen" of "Vul uit arrangement".'); undoStack.pop(); return; }
    if(gp){ var o=gpDefaults(roleOf(t)==='audio'?'bass':roleOf(t)); if(P.gpLast){ o.style=P.gpLast.style; o.prog=P.gpLast.prog; } o.variant=1+Math.floor(Math.random()*100); o.bars=4; c=gpRegion(o,0,16); c.len=c.loopLen; }
    else c={id:uid(), start:0, len:isDrum(t.inst.kind)?4:16, loopLen:isDrum(t.inst.kind)?4:16, notes:[], name:newRegionName(t)};
    t.clips[sid]=c; setSel(t.id,c.id); tab='editor'; UI.ed=true; renderSession(); renderPane(); applyLayout(); save(); }
  function regionToClip(t,r){ var c=clone(r); c.id=uid(); c.start=0; if(t.type!=='audio'){ if(r.len>(r.loopLen||r.len)+1e-6 || r.phase){ c.notes=regionNotesLocal(r).filter(function(n){ return n.b<r.start+Math.min(r.len,16); }).map(function(n){ return {t:n.b-r.start, d:n.d, n:n.n, v:n.v}; }); c.loopLen=Math.min(r.len,16); c.phase=0; c.swing=50; c.q=0; c.tp=0; c.vo=0; } c.len=c.loopLen||c.len; } delete c.takes; return c; }
  function fillFromArrangement(){
    var end=Math.ceil(songEnd()/4)*4; if(!end){ toast('Je arrangement is nog leeg.'); return; } pushUndo();
    var secs=(P.markers&&P.markers.length)?P.markers.slice().sort(function(a,b){ return a.b-b.b; }).map(function(m,i,arr){ return {name:m.name, a:m.b, e:i+1<arr.length?arr[i+1].b:end}; }):[];
    if(!secs.length) for(var a=0;a<end;a+=32) secs.push({name:'Deel '+(a/32+1), a:a, e:Math.min(end,a+32)});
    P.scenes=secs.map(function(x){ return {id:uid(), name:x.name}; });
    P.tracks.forEach(function(t){ if(t.type==='bus') return; t.clips={}; secs.forEach(function(x,i){ var W=Math.min(16,x.e-x.a), best=null, bo=0;
      t.regions.forEach(function(r){ if(r.muted) return; var ov=Math.min(r.start+r.len,x.a+W)-Math.max(r.start,x.a); if(ov>bo){ bo=ov; best=r; } }); if(!best||bo<1) return;
      var c; if(t.type==='audio'){ var sps=srcSpb(best), st=Math.max(best.start,x.a); c=clone(best); c.id=uid(); c.start=0; c.offset=(best.offset||0)+(st-best.start)*sps; c.len=Math.min(W,best.start+best.len-st); delete c.takes; }
      else { var notes=regionNotesLocal(best).filter(function(n){ return n.b>=x.a && n.b<x.a+W; }).map(function(n){ return {t:n.b-x.a, d:n.d, n:n.n, v:n.v}; }); c={id:uid(), start:0, len:W, loopLen:W, notes:notes, name:best.name, gp:best.gp}; }
      t.clips[P.scenes[i].id]=c; }); });
    renderSession(); save(); toast(P.scenes.length+' scènes gemaakt uit je arrangement');
  }
  function cellMenu(t,sid){ var c=t.clips&&t.clips[sid], sc=scenes(), si=sc.findIndex(function(x){ return x.id===sid; }), r=selList()[0];
    var it=[t.name+' · '+sc[si].name];
    if(!c){ if(t.type==='inst') it.push({l:'Nieuwe lege clip', f:function(){ newClip(t,sid,false); }},{l:'Groove Partner-clip', f:function(){ newClip(t,sid,true); }});
      if(r && r.t===t) it.push({l:'Kopieer gekozen regio hierheen', f:function(){ pushUndo(); t.clips=t.clips||{}; t.clips[sid]=regionToClip(t,r.r); renderSession(); save(); }});
      if(clip && clip.items.length===1 && clip.items[0].type===t.type) it.push({l:'Plak regio hier', k:'Cmd+V', f:function(){ pushUndo(); t.clips=t.clips||{}; t.clips[sid]=regionToClip(t,clip.items[0].r); renderSession(); save(); }}); }
    else it.push({l:'Start clip', f:function(){ launch(t.id,sid); }},{l:'Bewerk in de editor', f:function(){ setSel(t.id,c.id); tab='editor'; UI.ed=true; renderSession(); renderPane(); applyLayout(); }},
      {l:'Hernoemen …', f:async function(){ var nm=await ask('Naam van de clip',c.name||''); if(nm!=null){ c.name=nm; renderSession(); save(); } }},
      {l:'Dupliceer naar volgende scène', f:function(){ if(si+1>=sc.length) P.scenes.push({id:uid(), name:'Scène '+(sc.length+1)}); pushUndo(); var d=clone(c); d.id=uid(); t.clips[P.scenes[si+1].id]=d; renderSession(); save(); }},
      {l:'Kopieer naar arrangement (op afspeelkop)', f:function(){ pushUndo(); var rr=clone(c); rr.id=uid(); rr.start=Math.floor(playhead/4)*4; t.regions.push(rr); changed(); }},
      '-',{l:'Verwijder clip', danger:1, f:function(){ pushUndo(); delete t.clips[sid]; renderSession(); save(); }});
    return it; }
  function sceneMenu(sid){ var sc=scenes(), x=sc.find(function(q){ return q.id===sid; });
    return [x.name,{l:'Start scène', f:function(){ launchScene(sid); }},{l:'Hernoemen …', f:async function(){ var nm=await ask('Naam van de scène',x.name); if(nm){ x.name=nm; renderSession(); save(); } }},
      {l:'Scène dupliceren', f:function(){ pushUndo(); var i=sc.indexOf(x), nx={id:uid(), name:x.name+' (kopie)'}; sc.splice(i+1,0,nx); P.tracks.forEach(function(t){ if(t.clips&&t.clips[sid]){ var d=clone(t.clips[sid]); d.id=uid(); t.clips[nx.id]=d; } }); renderSession(); save(); }},
      '-',{l:'Scène verwijderen', danger:1, f:function(){ pushUndo(); P.scenes=sc.filter(function(q){ return q!==x; }); P.tracks.forEach(function(t){ if(t.clips) delete t.clips[sid]; }); renderSession(); save(); }}]; }

  // ---------- live noten (MIDI-keyboard of computer) ----------
  function targetTrack(){ var a=P.tracks.find(function(t){ return t.arm && t.type==='inst'; }); if(a) return a; var s=selTrack(); return s&&s.type==='inst'?s:P.tracks.find(function(t){ return t.type==='inst'; }); }
  function noteOn(n,v){ var tr=targetTrack(); if(!tr) return;
    if(tr.mfx&&tr.mfx.chord&&tr.mfx.chord.on&&!noteOn._inner){ noteOn._inner=true; var cs=SE.chordOf(n,tr.mfx.chord.type||'min',P); noteOn._map=noteOn._map||{}; noteOn._map[n]=cs; cs.forEach(function(q){ noteOn(q,v); }); noteOn._inner=false; return; } if(tr.midiOut.on && midiOut){ try{ midiOut.send([0x90|((tr.midiOut.ch-1)&15),n,v]); }catch(e){} } else SE.liveOn(P,tr,n,v);
    if(recState && recState.inst===tr){ recState.pending[n]={b:SE.position()||playhead, v:v}; } }
  function noteOff(n){ if(noteOn._map&&noteOn._map[n]&&!noteOff._inner){ noteOff._inner=true; var cs=noteOn._map[n]; delete noteOn._map[n]; cs.forEach(function(q){ noteOff(q); }); noteOff._inner=false; return; } var tr=targetTrack(); if(tr && tr.midiOut.on && midiOut){ try{ midiOut.send([0x80|((tr.midiOut.ch-1)&15),n,0]); }catch(e){} } SE.liveOff(n);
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
    if(P && songEnd()>0 && !await sure('Je huidige Studio-project wordt vervangen door je opnames en de aanbevolen sporen. Doorgaan?')) return;
    stop(); pushUndo();
    var A=d.A; P=newProject(); P.tracks=[]; P.bpm=A.bpm; P.key=A.key; P.scale=A.scale; P.name='Track in '+NAMES[A.key]+' · '+A.bpm+' BPM'; P.gpStyle=d.style;
    var lenB=4*Math.max(8,Math.ceil((A.duration-A.downbeat)/A.barSec));
    d.tracks.forEach(function(t,i){ var tr=makeTrack('audio',t.name); P.tracks.push(tr); var id=uid(); BUF[id]=t.buffer;
      tr.regions.push({id:uid(), warp:'tempo', srcBpm:A.bpm, start:0, len:(t.buffer.duration-A.downbeat)/(60/P.bpm), bufId:id, offset:A.downbeat, gain:1, name:t.name}); });
    d.parts.forEach(function(p){ var o=p.rec.opts, ik=instFor(o.role,o.style), tr=makeTrack('inst',REC.ROLE_NL[o.role],ik[0],ik[1]); tr.midiOut.ch=o.ch; P.tracks.push(tr);
      tr.regions.push(gpRegion(o,0,lenB)); });
    P.loop={on:true,start:0,end:8}; P.bars=Math.max(64,Math.ceil(lenB/4)+8);
    playhead=0; setSel(null,null); show(); changed(); toast('Je opnames en de aanbevolen sporen staan in de Studio.');
  }

  // ---------- weergave ----------
  function render(all){
    if(all){ renderHeads(); renderRuler(); renderChordLane(); $('viewStudio').style.setProperty('--th',(P.trackH||62)+'px'); $('sTH').value=P.trackH||62; if(LIB.open) renderLib(); }
    renderLanes(); renderPane(); syncBar();
  }
  function syncBar(){
    $('sBpm').value=P.bpm; $('sKey').value=P.key; $('sScale').value=P.scale; $('sSnap').value=P.snap; $('sName').value=P.name;
    $('sLoop').classList.toggle('on',P.loop.on); $('sMetro').classList.toggle('on',P.metronome); $('sPiano').classList.toggle('on',pianoOn);
    $('sPos').textContent=fmtPos(playhead).replace(/\./g,' '); $('sCountIn').classList.toggle('on',!!P.countIn); $('sClk').classList.toggle('on',!!P.midiClock); $('sPunch').classList.toggle('on',!!(P.punch&&P.punch.on));
  }
  function renderHeads(){
    $('sTrCount').textContent=P.tracks.length+' sporen';
    $('sHeads').innerHTML=visTracks().map(function(t){
      var bus=t.type==='bus', kids=bus?P.tracks.filter(function(c){ return c.out===t.id; }).length:0;
      var sub=t.type==='audio'?'Audio':bus?('Track stack · '+kids+' spo'+(kids===1?'or':'ren')):(SE.catOf(t.inst.kind,t.inst.preset).label+' · '+t.inst.preset);
      return '<div class="shead'+(sel.track===t.id||MT[t.id]?' sel':'')+(t.out&&T(t.out)?' child':'')+(bus?' bus':'')+'" data-t="'+t.id+'" style="--c:'+t.color+'"><span class="tn">'+(P.tracks.indexOf(t)+1)+'</span>'+(bus?'<button class="fold" data-fold="'+t.id+'" aria-label="In- of uitklappen">'+(t.fold?'▸':'▾')+'</button>':'<span class="ti">'+(t.type==='audio'?'🎙':SE.catOf(t.inst.kind,t.inst.preset).ic)+'</span>')+'<div class="snm"><b>'+esc(t.name)+'</b><small>'+esc(sub)+'</small></div>'+
        '<div class="sbtns">'+(bus?'':t.type==='inst'?'<button class="plus" data-tnew="'+t.id+'" title="Nieuwe regio op de afspeelkop (4 maten)">+</button>':'<button class="plus" data-timp="'+t.id+'" title="Audiobestand in dit spoor zetten">+</button>')+'<button data-tm="'+t.id+'" class="'+(t.mute?'on':'')+'" title="Dempen">M</button><button data-ts="'+t.id+'" class="'+(t.solo?'on':'')+'" title="Solo">S</button>'+(bus?'':'<button data-ta="'+t.id+'" class="arm'+(t.arm?' on':'')+'" title="Opname-klaar">R</button>')+'<button data-tauto="'+t.id+'" class="au'+(t.showAuto?' on':'')+'" title="Automatisering tonen">A</button></div></div>'+
        (t.showAuto&&VIEW!=='ses'?'<div class="shead ahead" style="--c:'+t.color+'"><select data-apar="'+t.id+'" aria-label="Te automatiseren parameter">'+AUTO_PARS.map(function(a){ return '<option value="'+a[0]+'"'+((t.autoPar||'vol')===a[0]?' selected':'')+'>'+a[1]+'</option>'; }).join('')+'</select><button data-aclr="'+t.id+'" title="Automatisering wissen">Wis</button></div>':'');
    }).join('')+'<button class="saddrow" id="sAddRow">+ Spoor toevoegen</button>';
  }
  function renderRuler(){
    var W=P.bars*4*ppb, h='';
    for(var b=0;b<P.bars;b++) h+='<span style="left:'+(b*4*ppb)+'px">'+(b+1)+'</span>';
    (P.markers||[]).forEach(function(m){ h+='<b class="smark" data-mk="'+m.id+'" style="left:'+(m.b*ppb)+'px" title="Klik: spring hierheen · dubbelklik: hernoemen · Alt-klik: verwijderen">'+esc(m.name)+'</b>'; });
    if(P.punch&&P.punch.on) h+='<div class="spunch" style="left:'+(P.punch.start*4*ppb)+'px;width:'+((P.punch.end-P.punch.start)*4*ppb)+'px" title="Punch-in bereik"></div>';
    $('sRuler').style.width=W+'px'; $('sRuler').innerHTML='<div class="sloop'+(P.loop.on?' on':'')+'" style="left:'+(P.loop.start*4*ppb)+'px;width:'+((P.loop.end-P.loop.start)*4*ppb)+'px"></div>'+h;
    $('sLanes').style.width=W+'px';
    $('sLanes').style.backgroundSize=(4*ppb)+'px 100%, '+ppb+'px 100%';
  }
  function renderLanes(){
    $('sLanes').innerHTML=visTracks().map(function(t){
      if(t.type==='bus'){ var kids=P.tracks.filter(function(c){ return c.out===t.id; }), bars='';
        kids.forEach(function(c,ci){ c.regions.forEach(function(r){ bars+='<i class="kbar" style="left:'+(r.start*ppb)+'px;width:'+Math.max(3,r.len*ppb)+'px;top:'+(6+ci*Math.max(3,Math.floor(40/Math.max(1,kids.length))))+'px;background:'+c.color+'"></i>'; }); });
        return '<div class="slane buslane" data-t="'+t.id+'">'+bars+'</div>'+(t.showAuto?'<div class="slane alane" data-at="'+t.id+'"><canvas></canvas></div>':''); }
      var hint=t.type==='inst'?'✎ Dubbelklik hier of gebruik het potlood voor een nieuwe regio · of sleep een patroon uit de Bibliotheek':'Sleep hier een WAV of MP3 · of zet R aan en neem op met ●';
      return '<div class="slane'+(t.regions.length?'':' empty')+'" data-t="'+t.id+'" data-hint="'+esc(hint)+'">'+t.regions.map(function(r){
        var loops=t.type==='inst' && r.loopLen && r.len>r.loopLen+1e-6 ? '<b class="lp">⟳ '+(r.loopLen/4)+'</b>':'';
        if(r.takes) loops+='<b class="lp tk">🗂 '+r.takes.length+'</b>';
        if(r.player) loops+='<b class="lp tk">✦ AI</b>';
        return '<div class="sreg'+(isSel(r.id)?' sel':'')+(t.type==='audio'?' aud':'')+(r.muted?' muted':'')+'" data-t="'+t.id+'" data-r="'+r.id+'" style="left:'+(r.start*ppb)+'px;width:'+Math.max(6,r.len*ppb)+'px;--c:'+t.color+'">'+
          '<span>'+esc(r.name||'')+'</span>'+loops+'<canvas></canvas><i class="lz"></i><i class="rz"></i></div>';
      }).join('')+'</div>'+(t.showAuto?'<div class="slane alane" data-at="'+t.id+'"><canvas></canvas></div>':'');
    }).join('')+'<div class="dropnew" id="sDropNew">Sleep hier een patroon, klank of audiobestand voor een nieuw spoor</div>';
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
      var b=BUF[r.bufId]; if(!b) return; var ch=b.getChannelData(0), sr=b.sampleRate, s=srcSpb(r);
      for(var x=0;x<w;x++){ var a=Math.floor((r.offset+x/ppb*s)*sr), e=Math.floor((r.offset+(x+1)/ppb*s)*sr), m=0; for(var i=a;i<e&&i<ch.length;i+=16){ var v=Math.abs(ch[i]); if(v>m) m=v; } var bh=Math.min(1,m*(r.gain||1))*h; g.fillRect(x,(h-bh)/2,1,Math.max(1,bh)); }
      g.strokeStyle='rgba(255,255,255,.85)'; g.lineWidth=1.2; var fi=(r.fadeIn||0)/s*ppb, fo=(r.fadeOut||0)/s*ppb;
      if(fi>0){ g.beginPath(); g.moveTo(0,h); g.lineTo(Math.min(w,fi),0); g.stroke(); }
      if(fo>0){ g.beginPath(); g.moveTo(Math.max(0,w-fo),0); g.lineTo(w,h); g.stroke(); }
      return;
    }
    if(!r.notes.length) return;
    var L=r.loopLen||r.len, ph=r.phase||0, lo=127, hi=0; r.notes.forEach(function(n){ lo=Math.min(lo,n.n); hi=Math.max(hi,n.n); }); lo-=1; hi+=1;
    var rh=h/(hi-lo+1);
    for(var k=-1;k*L-ph<r.len;k++){ var off=k*L-ph; if(off>0){ g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(off*ppb,0,1,h); g.fillStyle='rgba(0,0,0,.55)'; }
      r.notes.forEach(function(n){ if(n.t>=L) return; var bt=off+n.t; if(bt>=r.len||bt<0) return; g.fillRect(bt*ppb,(hi-n.n)*rh,Math.max(1.5,Math.min(n.d,r.len-bt)*ppb-0.5),Math.max(1.5,rh-0.5)); }); }
  }

  // ---------- automatisering ----------
  var AUTO_PARS=[['vol','Volume'],['cut','Kanaalfilter'],['pan','Pan'],['dly','Delay-send'],['rev','Reverb-send'],['icut','Synth-filter (cutoff)'],['ires','Synth-resonantie']];
  function autoStatic(t,k){ var p=(t.inst&&t.inst.params)||{}; return k==='vol'?t.vol/1.2:k==='cut'?Math.log(t.fx.cutoff/60)/Math.log(20000/60):k==='pan'?(t.pan+1)/2:k==='dly'?t.fx.delay:k==='rev'?t.fx.reverb:k==='icut'?Math.log((p.cut||1200)/80)/Math.log(150):((p.res||1)-0.1)/19.9; }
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
  function splitRegion(t,r,b,quiet){
    if(!(b>r.start+1e-6 && b<r.start+r.len-1e-6)) return null;
    if(!quiet) pushUndo();
    var c=clone(r); c.id=uid(); var cut=b-r.start; c.start=b; c.len=r.len-cut; r.len=cut;
    if(t.type==='audio') c.offset=(r.offset||0)+cut*srcSpb(r); else { var L=r.loopLen||r.len; c.phase=((r.phase||0)+cut)%L; }
    t.regions.push(c);
    if(!quiet){ setSel(t.id,c.id); changed(false); toast('Geknipt op '+fmtPos(b)); }
    return c;
  }
  function splitAt(b){
    var cross=function(r){ return b>r.start+1e-6 && b<r.start+r.len-1e-6; };
    var targets=selList().filter(function(x){ return cross(x.r); });
    if(!targets.length){ var t=selTrack(); if(t) targets=t.regions.filter(cross).map(function(r){ return {t:t,r:r}; }); }
    if(!targets.length){ toast('Kies een regio waar de afspeelkop in staat, of gebruik de schaar.'); return; }
    pushUndo(); sel.many={};
    targets.forEach(function(x){ var c=splitRegion(x.t,x.r,b,true); sel.many[c.id]=1; sel.region=c.id; sel.track=x.t.id; });
    changed(false); toast('Geknipt op '+fmtPos(b));
  }
  // ---------- arrangement maken ----------
  function roleOf(t){ var g=t.regions.find(function(r){ return r.gp; }); if(g) return g.gp.role; if(t.type!=='inst') return 'audio'; return isDrum(t.inst.kind)?'drums':t.inst.kind==='bass'?'bass':t.inst.kind==='keys'?'stabs':'pad'; }
  async function makeArrangement(){
    var amb=(P.gpStyle||'')==='ambient';
    var secs=amb?[['Intro',16],['Opbouw',16],['Kern',32],['Adem',8],['Kern 2',32],['Outro',16]]:[['Intro',16],['Opbouw',16],['Groove',32],['Break',16],['Drop',32],['Groove 2',16],['Outro',16]];
    var act={drums:['Intro','Opbouw','Groove','Drop','Groove 2','Outro'], perc:['Opbouw','Groove','Drop','Groove 2'], bass:['Opbouw','Groove','Drop','Groove 2','Kern','Kern 2'],
      stabs:['Groove','Drop','Groove 2','Kern 2'], arp:['Groove','Break','Drop','Kern','Kern 2'], pad:['Intro','Break','Drop','Outro','Kern','Adem','Kern 2'], lead:['Break','Drop','Kern 2']};
    if(amb) act.drums=[];
    var tracks=P.tracks.filter(function(t){ return t.type==='inst' && t.regions.some(function(r){ return r.notes&&r.notes.length; }); });
    if(!tracks.length){ toast('Maak eerst een paar instrumentsporen (bijv. met Instant band).'); return; }
    if(!await sure('Groove Partner maakt een volledig arrangement van '+secs.reduce(function(a,s){return a+s[1];},0)+' maten met de patronen van je instrumentsporen. Bestaande instrumentregio\u2019s worden vervangen. Doorgaan?')) return;
    pushUndo();
    tracks.forEach(function(t){ var tpl=t.regions.find(function(r){ return r.notes&&r.notes.length; }), role=roleOf(t), on=act[role]||act.stabs, pos=0;
      t.regions=[]; secs.forEach(function(s){ if(on.indexOf(s[0])>=0){ var c=clone(tpl); c.id=uid(); c.start=pos*4; c.len=s[1]*4; c.phase=0; c.muted=false; t.regions.push(c); } pos+=s[1]; }); });
    var pos=0; P.markers=secs.map(function(s){ var m={id:uid(), b:pos*4, name:s[0]}; pos+=s[1]; return m; });
    P.bars=Math.max(P.bars,pos+8); P.loop.on=false; playhead=0;
    changed(); toast('Arrangement gemaakt: '+pos+' maten');
  }
  async function addMarker(){ var nm=await ask('Naam van de marker',['Intro','Opbouw','Groove','Break','Drop','Outro'][(P.markers||[]).length%6]); if(!nm) return; pushUndo(); P.markers=P.markers||[]; P.markers.push({id:uid(), b:Math.floor(playhead/4)*4, name:nm}); P.markers.sort(function(a,b){ return a.b-b.b; }); changed(); }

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
  async function deleteProject(){ if(!await sure('Project "'+P.name+'" verwijderen? Dit kan niet ongedaan worden gemaakt.')) return;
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
    else if(tab==='ai') el.innerHTML=aiHTML();
    else el.innerHTML=recHTML();
    if(tab==='editor') initEditor();
    if(tab==='rec') refreshInputs();
    if(tab==='mixer') paintStrips(el);
    if(tab==='inst') setTimeout(drawSampler,0);
    setTimeout(paintDevs,0);
    $('sEdBtn').classList.toggle('on',UI.ed && tab!=='mixer'); $('sMixBtn').classList.toggle('on',UI.ed && tab==='mixer');
    renderInsp();
  }

  // ---- editor ----
  var STEPMODE='on';
  var PR={pxb:60, rowH:12, grid:0.25, vel:100, sel:new Set(), lo:24, hi:96, tool:'draw', lock:false, chord:0, marq:null};
  var TEMPLATES=[['deep','Deep house (90s)'],['chicago','Chicago house'],['detroit','Detroit techno'],['dub','Dub techno'],['meltechno','Melodische techno'],['acidhouse','Acid house'],['electro','Electro'],['ambient','Ambient']];
  function startHTML(){
    return '<div class="sstart"><h3>Aan de slag in de Studio</h3><ol>'+
      '<li><b>Spoor</b> = een rij in de tijdlijn met één instrument (drums, bas, synth, keys of audio). Maak er een met <b>+ Spoor</b>.</li>'+
      '<li><b>Regio</b> = een blok muziek ín een spoor. Klik op <b>+</b> bij het spoor, dubbelklik in de rij, of kies het <b>✎ Potlood</b> en klik in de rij.</li>'+
      '<li>Klik op een regio: hier onder verschijnt de <b>Editor</b> (stappen voor drums, pianorol voor de rest). Druk op spatie om te luisteren.</li>'+
      '<li>Sneller: sleep een patroon uit de <b>▤ Bibliotheek</b> in een rij, of start met een sjabloon hieronder.</li></ol>'+
      '<b>Start met een sjabloon</b> <span class="note">(maakt een complete groove van 8 maten in '+NAMES[P.key]+' '+SCALES[P.scale].label.toLowerCase()+')</span>'+
      '<div class="tplgrid">'+TEMPLATES.map(function(t){ var st=STYLES[t[0]]; return '<button class="ltpl" data-tpl="'+t[0]+'"><b>'+t[1]+'</b><small>'+st.bpm+' BPM · '+REC.ROLES.filter(function(k){ return st.parts[k]; }).map(function(k){ return REC.ROLE_NL[k].toLowerCase(); }).join(', ')+'</small></button>'; }).join('')+'</div></div>';
  }
  function editorHTML(){
    var t=selTrack(), r=selRegion();
    if(songEnd()===0) return startHTML();
    if(!r) return '<div class="sempty"><b>Geen regio gekozen</b><p>Klik op een regio in de tijdlijn om hem hier te bewerken.</p><p>Nieuwe regio maken: klik op <b>+</b> bij een spoor, dubbelklik in een lege rij, of kies het <b>✎ Potlood</b> (toets 2) en klik in de rij. Rechtsklik geeft nog meer opties.</p>'+
      (t&&t.type==='inst'?'<p><button class="primary" data-newreg="1">+ Nieuwe regio op '+esc(t.name)+' (op de afspeelkop)</button></p>':'')+'</div>';
    if(t.type==='audio') return '<div class="sform"><h3>'+esc(r.name||'Audioregio')+'</h3><label>Volume regio<input type="range" min="0" max="4" step="0.01" value="'+(r.gain||1)+'" data-rgain></label>'+
      '<label>Begin in bestand (s)<input type="number" step="0.01" value="'+(r.offset||0).toFixed(3)+'" data-roff></label>'+
      '<div class="acts"><button data-aud="norm">Normaliseren</button><button data-aud="rev">Omkeren</button><button data-aud="fit">Lengte naar hele maten</button></div>'+
      '<p class="note">Lengte: '+(r.len/4).toFixed(2)+' maten. Sleep de linker- of rechterrand in de tijdlijn om in te korten, of knip met de schaar.</p></div>';
    if(PR.rid!==r.id){ PR.rid=r.id; PR.sel=new Set(); }
    if(r.player) return playerHTML(t,r);
    var drums=isDrum(t.inst.kind), mode=EDM[drums?'drum':'mel'];
    var bars=[1,2,4,8,16].map(function(b){ return '<option value="'+(b*4)+'"'+((r.loopLen||r.len)===b*4?' selected':'')+'>'+b+' maat'+(b>1?'en':'')+'</option>'; }).join('');
    var head='<div class="stool"><b>'+esc(r.name||'MIDI-regio')+'</b>'+
      '<div class="segb"><button data-em="steps" class="'+(mode==='steps'?'on':'')+'">Stappen</button><button data-em="roll" class="'+(mode==='roll'?'on':'')+'">Pianorol</button></div>'+
      '<label title="Lengte van het patroon dat in de regio herhaalt">Patroon<select data-loop>'+bars+'</select></label>'+
      '<label>Swing<input type="range" min="50" max="66" value="'+(r.swing||50)+'" data-swing><span>'+(r.swing||50)+'%</span></label>';
    if(mode==='steps') head+='<span class="segb">'+[['on','Aan/uit'],['vel','Velocity'],['prob','Kans'],['rat','Ratchet']].map(function(m){ return '<button data-smode="'+m[0]+'" class="'+(STEPMODE===m[0]?'on':'')+'">'+m[1]+'</button>'; }).join('')+'</span><span class="grp"><button data-sx="rotL" title="Alles een stap naar links">◀</button><button data-sx="rotR" title="Alles een stap naar rechts">▶</button><button data-sx="vary" title="Kleine variatie in hats en percussie">Variatie</button><button data-sx="gp" title="Vul met een Groove Partner-beat in de projectstijl">Groove Partner-beat</button><button data-clear>Wissen</button></span>';
    else head+='<span class="grp"><span class="segb"><button data-pt="draw" class="'+(PR.tool==='draw'?'on':'')+'" title="Klik = noot zetten">✎ Tekenen</button><button data-pt="select" class="'+(PR.tool==='select'?'on':'')+'" title="Sleep een kader om noten te kiezen">⬚ Kiezen</button></span>'+
      '<label>Raster<select data-grid>'+[['1/32',0.125],['1/16',0.25],['1/8',0.5],['1/4',1],['1/2',2]].map(function(g){ return '<option value="'+g[1]+'"'+(PR.grid===g[1]?' selected':'')+'>'+g[0]+'</option>'; }).join('')+'</select></label>'+
      '<button data-lock class="'+(PR.lock?'on':'')+'" title="Noten vallen altijd in de toonladder van het project">Toonladder-slot</button>'+
      '<label title="Tekent meteen een akkoord uit de toonladder">Akkoord<select data-chord><option value="0">Uit</option><option value="3"'+(PR.chord===3?' selected':'')+'>Drieklank</option><option value="4"'+(PR.chord===4?' selected':'')+'>Septiem</option><option value="5"'+(PR.chord===5?' selected':'')+'>Negen</option></select></label></span>'+
      '<span class="grp"><label>Velocity<input type="range" min="1" max="127" value="'+PR.vel+'" data-vel></label></span>'+
      '<span class="grp"><button data-nx="quant" title="Kwantiseer (gekozen noten of alles)">Kwantiseer</button><button data-nx="human" title="Kleine verschillen in timing en velocity">Humanize</button><button data-nx="legato" title="Elke noot loopt door tot de volgende">Legato</button><button data-nx="double" title="Twee keer zo snel">×2</button><button data-nx="half" title="Twee keer zo langzaam">÷2</button></span>'+
      '<span class="grp"><button data-tr="-12">−12</button><button data-tr="-1">−1</button><button data-tr="1">+1</button><button data-tr="12">+12</button></span>'+
      '<span class="grp"><button data-pz="-1" title="Uitzoomen">−</button><button data-pz="1" title="Inzoomen">+</button></span>';
    head+=(r.gp?'<button data-regen class="primary">Nieuwe variant</button>':'')+'</div>';
    if(mode==='steps') return head+stepsHTML(r);
    return head+'<div class="proll" id="sRoll"><canvas id="sRollCv"></canvas><i class="rph" id="sRollPh"></i></div><div class="vlane" id="sVel"><canvas id="sVelCv"></canvas></div><p class="hint">'+(PR.tool==='draw'?'Klik = noot (sleep voor lengte). ':'Sleep een kader om noten te kiezen. ')+'Sleep noten om te verplaatsen, rechterrand = lengte, Shift-klik = meer kiezen, Alt-klik of dubbelklik = weg. Pijltjes verschuiven, Cmd+A kiest alles. Onderste balk = velocity.</p>';
  }
  var EDM={drum:'steps', mel:'roll'};
  // rijen voor de stappen: drumklanken voor drums, tonen uit de toonladder voor bas, synths en keys
  function stepRows(t,r){
    if(isDrum(t.inst.kind)) return STEP_ROWS;
    var iv=SCALES[P.scale].iv, inS=function(q){ return iv.indexOf(((q-P.key)%12+12)%12)>=0; }, ns=r.notes.map(function(n){ return n.n; });
    var def=t.inst.kind==='bass'?36+P.key:60+P.key, lo=ns.length?Math.min.apply(null,ns):def, hi=ns.length?Math.max.apply(null,ns):def+12;
    var a=lo-3, b=hi+3, rows=[], q; var cnt=function(){ var k=0; for(q=a;q<=b;q++) if(inS(q)) k++; return k; };
    while(cnt()<15 && (a>12||b<120)){ if(a>12) a--; if(cnt()<15 && b<120) b++; }
    for(q=b;q>=a;q--) if(inS(q) || ns.indexOf(q)>=0) rows.push(q);
    return rows.map(function(n){ return [NAMES[n%12]+(Math.floor(n/12)-1)+(((n-P.key)%12+12)%12===0?' ●':''), n]; });
  }
  function stepsHTML(r){
    var steps=Math.round((r.loopLen||r.len)*4), h='<div class="steps" style="--n:'+steps+'">', rows=stepRows(selTrack(),r);
    rows.forEach(function(row){
      h+='<button class="srow" data-prev="'+row[1]+'" title="Klik = horen · rechtsklik = rij vullen of wissen">'+row[0]+'</button>';
      for(var s=0;s<steps;s++){ var n=r.notes.find(function(x){ return x.n===row[1] && Math.round(x.t*4)===s; });
        var lbl=n?(STEPMODE==='vel'?n.v:STEPMODE==='prob'?(n.p!=null&&n.p<1?Math.round(n.p*100)+'%':''):STEPMODE==='rat'?(n.rt>1?'×'+n.rt:''):(n.p!=null&&n.p<1?'?':n.rt>1?'×'+n.rt:'')):'';
        h+='<button class="st g'+(Math.floor(s/4)%4)+(n?(n.v>=115?' acc':' on'):'')+'" data-step="'+s+'" data-n="'+row[1]+'" style="'+(n?'--v:'+(n.v/127).toFixed(2):'')+'" aria-label="'+row[0]+' stap '+(s+1)+'">'+lbl+'</button>'; }
    });
    return h+'</div><p class="hint">'+(isDrum(selTrack().inst.kind)?'':'Rijen = tonen uit '+NAMES[P.key]+' '+SCALES[P.scale].label.toLowerCase()+' (● = grondtoon). ')+'Klik = aan/uit, Shift-klik = accent. Klik op een naam om de klank te horen, rechtsklik op een naam om de hele rij te vullen.</p>';
  }
  function stepRowMenu(n){ var r=selRegion(), steps=Math.round((r.loopLen||r.len)*4);
    var fill=function(every,off){ pushUndo(); r.notes=r.notes.filter(function(x){ return x.n!==n; }); for(var s=off;s<steps;s+=every) r.notes.push({t:s/4, d:0.25, n:n, v:100}); changed(false); };
    var rw=stepRows(selTrack(),r).find(function(x){ return x[1]===n; });
    return [rw?rw[0]:'Rij',{l:'Elke tel (4 op de vloer)', f:function(){ fill(4,0); }},{l:'Tussen de tellen (offbeat)', f:function(){ fill(4,2); }},{l:'Elke 8e', f:function(){ fill(2,0); }},{l:'Elke 16e', f:function(){ fill(1,0); }},{l:'Tel 2 en 4', f:function(){ fill(8,4); }},'-',{l:'Rij wissen', danger:1, f:function(){ pushUndo(); r.notes=r.notes.filter(function(x){ return x.n!==n; }); changed(false); }}]; }
  function stepAction(k){ var r=selRegion(), L=r.loopLen||r.len; pushUndo();
    if(k==='rotL'||k==='rotR'){ var d=k==='rotL'?-0.25:0.25; r.notes.forEach(function(x){ x.t=((x.t+d)%L+L)%L; }); }
    if(k==='vary'){ var rnd=Math.random; r.notes=r.notes.filter(function(x){ return !([42,70,63,37].indexOf(x.n)>=0 && rnd()<0.18); }); for(var s=0;s<L*4;s++){ if(s%2===1 && rnd()<0.12) r.notes.push({t:s/4, d:0.25, n:rnd()<0.5?42:70, v:60+Math.floor(rnd()*30)}); } }
    if(k==='gp'){ var o=gpDefaults('drums'); o.bars=Math.max(1,Math.round(L/4)); o.variant=1+Math.floor(Math.random()*100); var nr=REC.buildPart(o); r.notes=nr.notes.map(function(n){ return {t:n.t/PPQ, d:n.d/PPQ, n:n.n, v:n.v}; }).filter(function(n){ return n.t<L; }); r.gp=clone(o); r.name='Drums · v'+o.variant; }
    changed(false); }
  function initEditor(){ var cv=$('sRollCv'); if(!cv) return; drawRoll(); var r=selRegion(); var ns=r.notes.map(function(n){return n.n;});
    if(ns.length){ var mid=(Math.min.apply(null,ns)+Math.max.apply(null,ns))/2; $('sRoll').scrollTop=(PR.hi-mid)*PR.rowH-120; } else $('sRoll').scrollTop=(PR.hi-62)*PR.rowH-120;
    drawRoll(); $('sRoll').onscroll=drawRoll; }
  function drawVel(){
    var cv=$('sVelCv'); if(!cv) return; var r=selRegion(); if(!r||!r.notes) return; var L=r.loopLen||r.len, W=46+L*PR.pxb, H=54, d=devicePixelRatio||1;
    if(cv.width!==W*d){ cv.width=W*d; cv.height=H*d; cv.style.width=W+'px'; cv.style.height=H+'px'; }
    var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H); g.fillStyle='#15171a'; g.fillRect(46,0,W,H);
    var t=selTrack(); r.notes.forEach(function(n){ var x=46+n.t*PR.pxb, hh=n.v/127*(H-6); g.fillStyle=PR.sel.has(n)?'#fff':'hsl('+Math.round(235-n.v/127*235)+',78%,56%)'; g.fillRect(x,H-hh,4,hh); });
    $('sVel').scrollLeft=$('sRoll').scrollLeft;
  }
  var vdrag=false;
  function velAt(e){ var cv=$('sVelCv'), rc=cv.getBoundingClientRect(), x=e.clientX-rc.left, v=Math.max(1,Math.min(127,Math.round((1-(e.clientY-rc.top)/54)*127))), r=selRegion();
    var best=null, bd=9; r.notes.forEach(function(n){ var dd=Math.abs(46+n.t*PR.pxb+2-x); if(dd<bd){ bd=dd; best=n; } });
    if(best){ if(PR.sel.size>1 && PR.sel.has(best)){ var f=v/Math.max(1,best.v); PR.sel.forEach(function(n){ n.v=Math.max(1,Math.min(127,Math.round(n.v*f))); }); } else best.v=v; drawRoll(); } }
  function drawRoll(){
    var cv=$('sRollCv'); if(!cv) return; setTimeout(drawVel,0); var r=selRegion(), L=r.loopLen||r.len, KW=46, W=KW+L*PR.pxb, H=(PR.hi-PR.lo+1)*PR.rowH, d=devicePixelRatio||1;
    if(cv.width!==Math.round(W*d)){ cv.width=W*d; cv.height=H*d; cv.style.width=W+'px'; cv.style.height=H+'px'; $('sRollPh').style.height=H+'px'; }
    var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H);
    var set=SCALES[P.scale].iv, sl=$('sRoll').scrollLeft;
    for(var p=PR.hi;p>=PR.lo;p--){ var y=(PR.hi-p)*PR.rowH, pc=((p-P.key)%12+12)%12; g.fillStyle=pc===0?'#22262b':set.indexOf(pc)>=0?'#1d2024':'#141618'; g.fillRect(KW,y,W,PR.rowH); g.fillStyle='#24272c'; g.fillRect(KW,y+PR.rowH-1,W,1); }
    for(var b=0;b<=L/PR.grid+1e-6;b++){ var x=KW+b*PR.grid*PR.pxb, bt=b*PR.grid; g.fillStyle=bt%4===0?'#4a4f58':bt%1===0?'#2c3036':'#202328'; g.fillRect(x,0,1,H); }
    var t=selTrack();
    r.notes.forEach(function(n){ if(n.n<PR.lo||n.n>PR.hi) return; var x=KW+n.t*PR.pxb, y=(PR.hi-n.n)*PR.rowH, w=Math.max(3,n.d*PR.pxb-2);
      g.fillStyle='hsl('+Math.round(235-n.v/127*235)+',78%,'+(PR.sel.has(n)?70:56)+'%)'; g.fillRect(x+1,y+1,w,PR.rowH-2); g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(x+1,y+PR.rowH-3,w,1);
      if(w>30 && PR.rowH>=11){ g.fillStyle='rgba(0,0,0,.7)'; g.font='9px Inter Tight, sans-serif'; g.fillText(NAMES[n.n%12]+(Math.floor(n.n/12)-1),x+4,y+PR.rowH-3); }
      if(PR.sel.has(n)){ g.strokeStyle='#fff'; g.lineWidth=1.5; g.strokeRect(x+1,y+1,w,PR.rowH-2); } });
    if(PR.marq){ var m=PR.marq; g.strokeStyle='#4fc3f7'; g.fillStyle='rgba(79,195,247,.12)'; g.lineWidth=1; var mx=Math.min(m.x0,m.x1), my=Math.min(m.y0,m.y1); g.fillRect(mx,my,Math.abs(m.x1-m.x0),Math.abs(m.y1-m.y0)); g.strokeRect(mx,my,Math.abs(m.x1-m.x0),Math.abs(m.y1-m.y0)); }
    for(p=PR.hi;p>=PR.lo;p--){ var y2=(PR.hi-p)*PR.rowH, black=[1,3,6,8,10].indexOf(p%12)>=0, inS=set.indexOf(((p-P.key)%12+12)%12)>=0;
      g.fillStyle=black?'#2a2d33':'#e9e6e0'; g.fillRect(sl,y2,KW,PR.rowH-1);
      if(inS){ g.fillStyle=t.color; g.fillRect(sl+KW-4,y2,3,PR.rowH-1); }
      if(p%12===0){ g.fillStyle='#111'; g.font='10px Inter Tight, sans-serif'; g.fillText('C'+(p/12-1),sl+4,y2+PR.rowH-3); } }
  }
  function rollHit(e){ var cv=$('sRollCv'), rc=cv.getBoundingClientRect(), x=e.clientX-rc.left, y=e.clientY-rc.top, r=selRegion();
    var beat=(x-46)/PR.pxb, pitch=PR.hi-Math.floor(y/PR.rowH), note=null, edge=false;
    r.notes.forEach(function(n){ if(n.n===pitch && beat>=n.t && beat<=n.t+n.d){ note=n; edge=(n.t+n.d-beat)*PR.pxb<7; } });
    return {x:x, y:y, beat:beat, pitch:pitch, note:note, edge:edge, keys:x-$('sRoll').scrollLeft<46}; }
  function snapB(b,g){ return Math.round(b/g)*g; }
  function inScale(p){ return SCALES[P.scale].iv.indexOf(((p-P.key)%12+12)%12)>=0; }
  function toScale(p){ if(!PR.lock||inScale(p)) return p; for(var d=1;d<7;d++){ if(inScale(p-d)) return p-d; if(inScale(p+d)) return p+d; } return p; }
  function chordFrom(p,size){ var out=[p], q=p; for(var i=1;i<size;i++){ var steps=0; while(steps<2){ q++; if(inScale(q)) steps++; if(q>p+30) break; } out.push(q); } return out; }
  function noteAction(k){ var r=selRegion(), L=r.loopLen||r.len, list=PR.sel.size?Array.from(PR.sel):r.notes.slice(); if(!list.length) return; pushUndo();
    if(k==='quant') list.forEach(function(n){ n.t=Math.min(L-PR.grid,Math.max(0,snapB(n.t,PR.grid))); });
    if(k==='human') list.forEach(function(n){ n.t=Math.max(0,n.t+(Math.random()-0.5)*0.03); n.v=Math.max(1,Math.min(127,Math.round(n.v+(Math.random()-0.5)*24))); });
    if(k==='legato'){ var srt=list.slice().sort(function(a,b){ return a.t-b.t; }); srt.forEach(function(n,i){ var nx=srt.find(function(m){ return m.t>n.t+1e-6; }); n.d=Math.max(PR.grid/2,(nx?nx.t:L)-n.t); }); }
    if(k==='double') list.forEach(function(n){ n.t/=2; n.d/=2; });
    if(k==='half'){ list.forEach(function(n){ n.t*=2; n.d*=2; }); r.notes=r.notes.filter(function(n){ return n.t<L; }); }
    changed(false); }
  function rollPlayhead(){ var ph=$('sRollPh'); if(!ph) return; var r=selRegion(); if(!r || !r.notes){ ph.style.display='none'; return; }
    if(!SE.isPlaying() || playhead<r.start || playhead>=r.start+r.len){ ph.style.display='none'; return; }
    var L=r.loopLen||r.len, lb=(((playhead-r.start+(r.phase||0))%L)+L)%L; ph.style.display='block'; ph.style.left=(46+lb*PR.pxb)+'px'; }
  var lastStep=-1;
  function stepPlayhead(){ var r=selRegion(); var st=document.querySelector('.steps'); if(!st || !r || !r.notes) return; var idx=-1;
    if(SE.isPlaying() && playhead>=r.start && playhead<r.start+r.len){ var L=r.loopLen||r.len; idx=Math.floor(((((playhead-r.start+(r.phase||0))%L)+L)%L)*4); }
    if(idx===lastStep) return; lastStep=idx; st.querySelectorAll('.st.now').forEach(function(x){ x.classList.remove('now'); }); if(idx>=0) st.querySelectorAll('.st[data-step="'+idx+'"]').forEach(function(x){ x.classList.add('now'); }); }

  // ---- mixer ----
  function mixerHTML(){ return '<div class="mixer">'+P.tracks.map(function(t){ return stripHTML(t); }).join('')+masterHTML()+'</div>'; }
  function knob(l,id,k,v,u){ return '<label class="mini">'+l+'<input type="range" min="0" max="100" value="'+v+'" data-fx="'+k+'" data-id="'+id+'"></label>'; }
  function meters(){ document.querySelectorAll('[data-meter] u').forEach(function(u){ var id=u.parentNode.dataset.meter, v=SE.level(id); u.style.height=Math.min(100,Math.sqrt(v)*160)+'%'; });
    document.querySelectorAll('[data-peak]').forEach(function(el){ var v=SE.level(el.dataset.peak)*1.41; el.textContent=v<0.001?'-∞':(20*Math.log10(v)).toFixed(1); });
    var mm=$('sMM'); if(mm) mm.style.width=Math.min(100,Math.sqrt(SE.level('master'))*150)+'%';
    var lu=SE.lufsNow(); if(lu){ var fm=function(v){ return v<=-69?'–':v.toFixed(1); }; document.querySelectorAll('[data-lufsm]').forEach(function(x){ x.textContent=fm(lu.m); }); document.querySelectorAll('[data-lufss]').forEach(function(x){ x.textContent=fm(lu.s); }); var sl=$('sLufs'); if(sl) sl.textContent=fm(lu.s)+' LUFS'; } var lv=$('sInLvl'); if(lv) lv.style.width=Math.min(100,SE.inputLevel()*120)+'%'; }

  // ---- instrument ----

  // ---- eigen klanken ----
  function userPresets(){ try{ return JSON.parse(localStorage.getItem('gp-user-presets')||'{}'); }catch(e){ return {}; } }
  function loadUserPresets(){ var u=userPresets(), items=[]; Object.keys(u).forEach(function(nm){ var x=u[nm]; if(!SE.PRESETS[x.kind]) return; SE.PRESETS[x.kind][nm]=x.params; items.push([x.kind,nm]); });
    var c=SE.CATS.find(function(q){ return q.id==='user'; }); if(items.length){ if(!c){ c={id:'user',label:'Mijn klanken',ic:'★',items:[]}; SE.CATS.unshift(c); } c.items=items; } else if(c) SE.CATS.splice(SE.CATS.indexOf(c),1); }
  async function saveUserPreset(t){ if(!t||t.type!=='inst') return; if(t.inst.kind==='sampler'||t.inst.kind==='drumrack'){ toast('Samplers bewaar je in je project; eigen klanken werken voor synths, keys en drumcomputers.'); return; }
    var nm=await ask('Naam van je eigen klank',t.inst.preset.replace(/ \(eigen\)$/,'')+' (eigen)'); if(!nm) return; var u=userPresets(); u[nm]={kind:t.inst.kind, params:clone(t.inst.params)};
    try{ localStorage.setItem('gp-user-presets',JSON.stringify(u)); }catch(e){ toast('Opslaan lukte niet.'); return; } loadUserPresets(); t.inst.preset=nm; changed(); toast('★ '+nm+' staat nu bij Mijn klanken'); }

  // ---- MIDI FX ----
  var CHORD_T=[['min','Mineur'],['maj','Majeur'],['m7','Mineur 7'],['7','Dominant 7'],['maj7','Majeur 7'],['m9','Mineur 9'],['sus4','Sus4'],['5','Kwint (power)'],['oct','Octaaf'],['scale3','Drieklank uit toonladder'],['scale4','Septiem uit toonladder']];
  function mfxHTML(t){ var m=t.mfx||{}, a=m.arp||{}, c=m.chord||{};
    return '<div class="sep">MIDI FX · akkoorden en arpeggiator</div>'+
      '<label class="ck"><input type="checkbox" data-mfx="chord:on"'+(c.on?' checked':'')+'> Chord Trigger: één toets speelt een akkoord</label><label>Akkoord<select data-mfx="chord:type">'+CHORD_T.map(function(x){ return '<option value="'+x[0]+'"'+((c.type||'min')===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
      '<label class="ck"><input type="checkbox" data-mfx="arp:on"'+(a.on?' checked':'')+'> Arpeggiator: vastgehouden noten worden gebroken gespeeld</label>'+
      '<label>Richting<select data-mfx="arp:mode">'+[['up','Omhoog'],['down','Omlaag'],['updown','Op en neer'],['random','Willekeurig']].map(function(x){ return '<option value="'+x[0]+'"'+((a.mode||'up')===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
      '<label>Snelheid<select data-mfx="arp:rate">'+[[0.125,'1/32'],[0.25,'1/16'],[0.5,'1/8'],[1,'1/4']].map(function(x){ return '<option value="'+x[0]+'"'+((a.rate||0.25)===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
      '<label>Octaven<select data-mfx="arp:oct">'+[1,2,3].map(function(x){ return '<option'+((a.oct||1)===x?' selected':'')+'>'+x+'</option>'; }).join('')+'</select></label>'+
      '<label>Notenlengte (gate)<input type="range" min="0.1" max="1" step="0.05" value="'+(a.gate||0.75)+'" data-mfx="arp:gate"></label>'+
      '<p class="note">Werkt live met je Nord of de toetsenbord-piano (akkoorden) en op alle regio\u2019s van dit spoor. Tip: zet lange akkoorden in de pianorol en laat de arpeggiator ze breken.</p>'; }

  // ---- sampler & drum rack ----
  function midiOutHTML(t){ return '<div class="sep">Uitvoer naar hardware</div><label class="ck"><input type="checkbox" data-mo'+(t.midiOut.on?' checked':'')+'> Speel dit spoor via MIDI op je RD-8 of Nord</label><label>MIDI-kanaal<input type="number" min="1" max="16" value="'+t.midiOut.ch+'" data-moch></label></div>'; }
  function audioRegOpts(sel0){ var o='<option value="">Kies een audioregio uit je project …</option>'; P.tracks.forEach(function(t){ if(t.type!=='audio') return; t.regions.forEach(function(r){ o+='<option value="'+r.id+'"'+(r.id===sel0?' selected':'')+'>'+esc(t.name+' · '+(r.name||'regio')+' · maat '+(Math.floor(r.start/4)+1))+'</option>'; }); }); return o; }
  function findAudioReg(id){ var out=null; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ if(r.id===id) out=r; }); }); return out; }
  function bufName(id){ var nm=null; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ if(r.bufId===id && !nm) nm=r.name; }); }); return nm||(BUFNAME[id]||'sample'); }
  var BUFNAME={}, padTarget=null;
  function samplerHTML(t){ var p=t.inst.params, b=BUF[p.buf], dur=b?b.duration:0;
    var sl=function(lbl,key,min,max,step,val,fmt){ var v=val!=null?val:(p[key]==null?0:p[key]); return '<label>'+lbl+'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" data-smp="'+key+'"><span>'+(fmt?fmt(v):(+v).toFixed(step<1?2:0))+'</span></label>'; };
    var h='<div class="sep">Sampler</div><div class="smpbox" data-smpdrop="1"><canvas id="sSmpCv"></canvas><div class="smpinfo">'+(b?'<b>'+esc(bufName(p.buf))+'</b> · '+dur.toFixed(2)+' s':'<b>Nog geen sample</b> · sleep hier een WAV of kies een audioregio')+'</div></div>'+
      '<div class="acts"><button data-smpload="1">Laad WAV …</button><select data-smpreg>'+audioRegOpts()+'</select><button data-smpplay="1"'+(b?'':' disabled')+'>▶ Speel grondtoon</button></div>';
    if(b) h+=sl('Begin (s)','off',0,Math.max(0.01,dur-0.01),0.001)+sl('Lengte (s, 0 = tot einde)','len',0,dur,0.001)+
      '<label>Grondtoon<select data-smp="root">'+Array.from({length:61},function(_,i){ var n=36+i; return '<option value="'+n+'"'+(n===(p.root||60)?' selected':'')+'>'+NAMES[n%12]+(Math.floor(n/12)-1)+'</option>'; }).join('')+'</select></label>'+
      sl('Fijnstemmen (halve tonen)','tune',-12,12,0.1)+sl('Attack (s)','att',0.001,2,0.001)+sl('Release (s)','rel',0.01,3,0.01)+sl('Filter (Hz)','cut',200,16000,10)+sl('Volume','gain',0,2,0.01)+
      '<label class="ck"><input type="checkbox" data-smpck="loop"'+(p.loop?' checked':'')+'> Loop (blijft spelen zolang je de toets vasthoudt)</label><label class="ck"><input type="checkbox" data-smpck="oneshot"'+(p.oneshot?' checked':'')+'> One-shot (speelt altijd helemaal uit)</label>';
    return h+'<p class="note">Tip: neem een akkoord of stem van je Nord op, kies die regio hier en speel hem chromatisch over je toetsenbord.</p>'; }
  function drawSampler(){ var cv=$('sSmpCv'), t=selTrack(); if(!cv||!t||t.inst.kind!=='sampler') return; var p=t.inst.params, b=BUF[p.buf], w=cv.clientWidth||600, h=cv.clientHeight||80, d=devicePixelRatio||1; cv.width=w*d; cv.height=h*d;
    var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.fillStyle='#111315'; g.fillRect(0,0,w,h); if(!b) return; var ch=b.getChannelData(0), spp=Math.max(1,Math.floor(ch.length/w));
    var a=(p.off||0)/b.duration*w, e=(p.len>0?(p.off||0)+p.len:b.duration)/b.duration*w; g.fillStyle='rgba(232,191,62,.12)'; g.fillRect(a,0,e-a,h);
    g.fillStyle=t.color; for(var x=0;x<w;x++){ var m=0; for(var i=x*spp;i<(x+1)*spp&&i<ch.length;i+=8){ var v=Math.abs(ch[i]); if(v>m) m=v; } var bh=m*h*0.95; g.fillRect(x,(h-bh)/2,1,Math.max(1,bh)); }
    g.fillStyle='#e8bf3e'; g.fillRect(a,0,2,h); g.fillRect(e-2,0,2,h); }
  var PADS=STEP_ROWS;
  function rackHTML(t){ var p=t.inst.params, pads=p.pads||{};
    var h='<div class="sep">Drum rack · '+PADS.length+' pads (zelfde noten als je RD-8)</div><div class="acts"><label class="ck">Basisklank leeg pad <select data-rackkit><option value="909"'+(p.kit!=='808'?' selected':'')+'>909</option><option value="808"'+(p.kit==='808'?' selected':'')+'>808</option></select></label>'+
      '<select data-slicereg>'+audioRegOpts()+'</select><button data-slice="1" title="Hakt de gekozen audioregio op de transienten in stukjes en legt die op de pads, met een MIDI-regio die de loop terugspeelt">Slice naar pads</button></div><div class="pads">';
    PADS.forEach(function(row){ var n=row[1], pd=pads[n], b=pd&&BUF[pd.buf];
      h+='<div class="pad'+(b?' has':'')+'" data-pad="'+n+'"><div class="ph"><button data-padplay="'+n+'" aria-label="Speel">▶</button><b>'+row[0]+'</b><small>'+(b?esc(pd.name||bufName(pd.buf)):(p.kit==='808'?'808':'909'))+'</small></div>'+
        (b?'<label>Toon<input type="range" min="-24" max="24" step="1" value="'+(pd.tune||0)+'" data-padp="'+n+':tune"></label><label>Vol<input type="range" min="0" max="2" step="0.01" value="'+(pd.gain==null?1:pd.gain)+'" data-padp="'+n+':gain"></label><label>Decay<input type="range" min="0" max="2" step="0.01" value="'+(pd.dec||0)+'" data-padp="'+n+':dec"></label>':'<p class="note">Sleep een WAV hierheen</p>')+
        '<div class="pacts"><button data-padload="'+n+'">Laad …</button>'+(b?'<button data-padclr="'+n+'">✕</button>':'')+'</div></div>'; });
    return h+'</div>'; }
  async function loadFileBuf(file){ var b=await SE.ctx().decodeAudioData(await file.arrayBuffer()); var id=uid(); BUF[id]=b; BUFNAME[id]=file.name.replace(/\.[^.]+$/,''); return id; }
  async function toSampler(t,file,regId){ pushUndo(); var p=t.inst.params;
    if(file){ p.buf=await loadFileBuf(file); p.off=0; p.len=0; } else { var r=findAudioReg(regId); if(!r) return; p.buf=r.bufId; p.off=r.offset||0; p.len=Math.min(BUF[r.bufId].duration-p.off,r.len*srcSpb(r)); }
    changed(); toast('Sample geladen · speel hem met je Nord of de toetsenbord-piano'); }
  async function toPad(t,n,file,regId){ pushUndo(); var pads=t.inst.params.pads=t.inst.params.pads||{};
    if(file){ var id=await loadFileBuf(file); pads[n]={buf:id, off:0, len:0, name:BUFNAME[id]}; } else { var r=findAudioReg(regId); if(!r) return; pads[n]={buf:r.bufId, off:r.offset||0, len:Math.min(0.8,r.len*srcSpb(r)), name:r.name}; }
    changed(); SE.preview(P,t,n); }
  function sliceToRack(t,regId,newTrack){ var r=findAudioReg(regId); if(!r){ toast('Kies eerst een audioregio.'); return; } var b=BUF[r.bufId], sps=srcSpb(r), off=r.offset||0, end=off+r.len*sps;
    var on=SE.onsets(b,false).filter(function(o){ return o>=off-0.005 && o<end-0.03; }); if(!on.length || on[0]-off>0.03) on.unshift(off); on=on.slice(0,PADS.length);
    if(on.length<2){ toast('Te weinig transienten gevonden om te slicen.'); return; } pushUndo();
    if(newTrack){ t=makeTrack('inst',(r.name||'Audio')+' (slices)','drumrack','Drum rack (909-basis)'); P.tracks.push(t); }
    var pads=t.inst.params.pads={}, notes=[];
    on.forEach(function(o,i){ var n=PADS[i][1], nx=i+1<on.length?on[i+1]:end; pads[n]={buf:r.bufId, off:o, len:Math.max(0.02,nx-o), name:'Slice '+(i+1)}; notes.push({t:(o-off)/sps, d:0.25, n:n, v:100}); });
    var L=Math.max(4,Math.ceil(r.len/4)*4), rg={id:uid(), start:r.start, len:L, loopLen:L, notes:notes, name:'Slices'}; t.regions.push(rg); setSel(t.id,rg.id); tab='inst'; changed();
    toast(on.length+' slices op de pads gezet · de MIDI-regio speelt de loop terug'); }

  // ---- effecten (inserts) ----
  function scHTML(t){ var sc=t.sc||{}, others=P.tracks.filter(function(x){ return x!==t; });
    var src=sc.src||((others.find(function(x){ return x.type==='inst'&&isDrum(x.inst.kind); })||others.find(function(x){ return /drum|rd-?8|kick/i.test(x.name); })||{}).id);
    return '<div class="sep">Sidechain · laat dit spoor pompen op de kick</div><label class="ck"><input type="checkbox" data-sc="on"'+(sc.on?' checked':'')+'> Sidechain aan</label>'+
      '<label>Bron (kick)<select data-sc="src">'+others.map(function(x){ return '<option value="'+x.id+'"'+(x.id===src?' selected':'')+'>'+esc(x.name)+'</option>'; }).join('')+'</select></label>'+
      '<label>Diepte<input type="range" min="0" max="0.95" step="0.01" value="'+(sc.amount==null?0.6:sc.amount)+'" data-sc="amount"><span>'+Math.round((sc.amount==null?0.6:sc.amount)*100)+'%</span></label>'+
      '<label>Herstel (release)<input type="range" min="0.04" max="0.7" step="0.01" value="'+(sc.rel||0.18)+'" data-sc="rel"><span>'+Math.round((sc.rel||0.18)*1000)+' ms</span></label>'+
      '<div class="acts"><button data-scp="soft">Subtiel</button><button data-scp="house">Klassiek house</button><button data-scp="pump">Hard pompen</button></div>'+
      '<p class="note">Bij een drumspoor reageert de sidechain op de kick-noten (36). Bij een audiospoor, zoals je RD-8-opname, zoekt de Studio de kicks zelf.</p>'; }
  var LFO_T={vol:'Volume (tremolo)',cut:'Kanaalfilter',pan:'Pan (auto-pan)',dly:'Delay-send',rev:'Reverb-send',icut:'Synth-filter (cutoff)',ires:'Synth-resonantie'};
  var LFO_R=[[0.25,'1/16'],[0.5,'1/8'],[1,'1/4'],[2,'1/2'],[4,'1 maat'],[8,'2 maten'],[16,'4 maten'],[32,'8 maten'],[64,'16 maten']];
  function lfoHTML(t){ var l=t.lfos||[], keys=Object.keys(LFO_T).filter(function(k){ return !(k==='icut'||k==='ires') || (t.type==='inst' && ['bass','poly','keys','sampler'].indexOf(t.inst.kind)>=0); }), h='<div class="sep">LFO\u2019s · beweging op de maat</div>';
    for(var i=0;i<2;i++){ var x=l[i]||{on:false,target:i?'pan':'cut',rate:i?2:16,shape:i?'sine':'tri',depth:0.5};
      h+='<div class="lfo"><label class="ck"><input type="checkbox" data-lfo="'+i+':on"'+(x.on?' checked':'')+'> LFO '+(i+1)+'</label><label>Doel<select data-lfo="'+i+':target">'+keys.map(function(k){ return '<option value="'+k+'"'+(k===x.target?' selected':'')+'>'+LFO_T[k]+'</option>'; }).join('')+'</select></label>'+
        '<label>Snelheid<select data-lfo="'+i+':rate">'+LFO_R.map(function(r){ return '<option value="'+r[0]+'"'+(r[0]===x.rate?' selected':'')+'>'+r[1]+'</option>'; }).join('')+'</select></label>'+
        '<label>Vorm<select data-lfo="'+i+':shape">'+[['sine','Sinus'],['tri','Driehoek'],['saw','Zaag omlaag'],['up','Zaag omhoog'],['sq','Blok']].map(function(r){ return '<option value="'+r[0]+'"'+(r[0]===x.shape?' selected':'')+'>'+r[1]+'</option>'; }).join('')+'</select></label>'+
        '<label>Diepte<input type="range" min="0" max="1" step="0.01" value="'+x.depth+'" data-lfo="'+i+':depth"><span>'+Math.round(x.depth*100)+'%</span></label></div>'; }
    return h+'<p class="note">Voorbeeld: LFO 1 op Synth-filter, 4 maten, driehoek = een filter dat langzaam open en dicht gaat. Werkt samen met automatisering.</p>'; }
  var SCP={soft:[0.35,0.12],house:[0.6,0.2],pump:[0.88,0.32]};
  var FXP={warm:{low:3,mid:-1,high:-2,drive:0.2,comp:0.2},bright:{low:-1,mid:0,high:4,drive:0,comp:0.15},punch:{low:2,mid:1,high:1,drive:0.1,comp:0.65},lofi:{low:-4,mid:3,high:-8,drive:0.45,comp:0.4},reset:{low:0,mid:0,high:0,drive:0,comp:0}};

  // ---- groove partner ----
  function gpAction(kind){
    var o=gpRead(); P.gpLast=clone(o); P.gpStyle=o.style; pushUndo();
    var start=Math.floor(playhead/4)*4, len=Math.max(o.bars*4,16);
    if(kind==='replace'){ var r=selRegion(), nr=gpRegion(o,r.start,r.len); Object.assign(r,{loopLen:nr.loopLen,notes:nr.notes,gp:nr.gp,name:nr.name}); }
    else if(kind==='add'){ var tr=selTrack(), rg=gpRegion(o,start,len); tr.regions.push(rg); selOne(rg.id); }
    else if(kind==='band'){
      var parts=STYLES[o.style].parts;
      REC.ROLES.filter(function(k){ return parts[k]; }).forEach(function(role){ var oo=Object.assign({},o,{role:role}), ik=instFor(role,o.style), t=makeTrack('inst',REC.ROLE_NL[role],ik[0],ik[1]); P.tracks.push(t); t.regions.push(gpRegion(oo,start,len)); });
      if(!P.loop.on){ P.loop={on:true,start:start/4,end:start/4+o.bars}; }
    } else { var ik2=instFor(o.role,o.style), t2=makeTrack('inst',REC.ROLE_NL[o.role],ik2[0],ik2[1]); P.tracks.push(t2); var rg2=gpRegion(o,start,len); t2.regions.push(rg2); setSel(t2.id,rg2.id); }
    changed(); toast('Groove Partner: klaar');
  }

  // ---- opnemen & midi ----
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
  async function importFiles(files,target,at){
    var ac=SE.ctx(); pushUndo(); var n=0, pos=at!=null?at:Math.floor(playhead/4)*4;
    for(var i=0;i<files.length;i++){
      if(/\.(gps|json)$/i.test(files[i].name)){ undoStack.pop(); importJson(files[i]); return; }
      try{ toast('Bezig met laden: '+files[i].name); var b=await ac.decodeAudioData(await files[i].arrayBuffer()); var id=uid(); BUF[id]=b;
        var tr=i===0?(target||(selTrack()&&selTrack().type==='audio'&&!at?selTrack():null)):null; var nm=files[i].name.replace(/\.[^.]+$/,'');
        if(!tr){ tr=makeTrack('audio',nm); P.tracks.push(tr); }
        var rg={id:uid(), warp:'tempo', srcBpm:P.bpm, start:pos, len:b.duration/spb(), bufId:id, offset:0, gain:1, name:nm}; tr.regions.push(rg); setSel(tr.id,rg.id); n++;
      }catch(e){ toast('Kan '+files[i].name+' niet lezen'); }
    }
    if(!n){ undoStack.pop(); return; }
    changed(); toast(n+' audiobestand'+(n>1?'en':'')+' geplaatst op maat '+(pos/4+1));
  }
  function download(name,data,type){ var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data],{type:type})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },1500); }
  function safe(n){ return (n||'Groove Partner').replace(/[^\p{L}\p{N} ._-]/gu,' ').replace(/\s+/g,' ').trim()||'Groove Partner'; }
  async function exportWav(loopOnly){
    var b0=loopOnly?P.loop.start*4:0, b1=loopOnly?P.loop.end*4:Math.ceil(songEnd()/4)*4; if(b1<=b0){ toast('Er is nog niets om te exporteren.'); return; }
    toast('Bezig met renderen …'); stop(); ensureWarps();
    var buf=await SE.render(P,b0,b1,BUF,function(p){ toast('Renderen … '+Math.round(p*100)+'%'); }); download(safe(P.name)+(loopOnly?' loop':'')+'.wav',SE.wav(buf),'audio/wav'); toast('WAV gedownload');
  }
  function exportMidi(){
    var end=Math.max(4,Math.ceil(songEnd()/4)*4), tracks=[];
    P.tracks.filter(function(t){ return t.type==='inst'; }).forEach(function(t){
      var notes=[]; t.regions.forEach(function(r){ if(r.muted) return; regionNotesLocal(r).forEach(function(n){ notes.push({t:Math.round(n.b*PPQ), d:Math.max(10,Math.round(n.d*PPQ)), n:n.n, v:n.v}); }); });
      if(notes.length) tracks.push({name:t.name, ch:t.midiOut.ch||1, notes:notes, beats:end});
    });
    if(!tracks.length){ toast('Geen MIDI-regio\u2019s om te exporteren.'); return; }
    download(safe(P.name)+'.mid',ENGINE.midiFile(tracks,P.bpm,end/4),'audio/midi'); toast('MIDI gedownload');
  }
  function SEnotes(r){ var out=[], L=r.loopLen||r.len; for(var k=0;k*L<r.len;k++) r.notes.forEach(function(n){ var b=k*L+n.t; if(n.t<L && b<r.len){ var t=n.t; if((r.swing||50)>50){ var q=n.t*4; if(Math.abs(q-Math.round(q))<1e-6&&Math.round(q)%2===1) t+=((r.swing-50)/50)*0.25; } out.push({b:r.start+k*L+t, d:n.d, n:n.n, v:n.v}); } }); return out; }

  // ---------- interactie in de tijdlijn ----------
  var drag=null, marq=null;
  var TOOL_HINT={pointer:'Pijl: klik op een regio om te kiezen, sleep om te verplaatsen, sleep een kader om er meer te kiezen. Rechtsklik voor meer opties.',
    pencil:'Potlood: klik in een instrumentspoor voor een nieuwe regio en sleep naar rechts voor de lengte.',
    scissors:'Schaar: klik in een regio om hem op die plek in tweeën te knippen.', eraser:'Gum: klik op een regio om hem te verwijderen.', mute:'Demper: klik op een regio om hem te dempen of weer aan te zetten.'};
  function setTool(t){ tool=t; document.querySelectorAll('[data-tool]').forEach(function(b){ b.classList.toggle('on',b.dataset.tool===t); });
    $('sArr').className='sarr t-'+t; $('sToolHint').textContent=TOOL_HINT[t]; }
  function laneAt(y){ var lanes=document.querySelectorAll('.slane:not(.alane)'); for(var i=0;i<lanes.length;i++){ var rc=lanes[i].getBoundingClientRect(); if(y>=rc.top && y<rc.bottom) return T(lanes[i].dataset.t); } return null; }
  function beatAtX(x){ var rc=$('sLanes').getBoundingClientRect(); return Math.max(0,(x-rc.left)/ppb); }
  function snapBeat(b){ var s=P.snap||1; return Math.max(0,Math.round(b/s)*s); }
  function regEl(id){ return document.querySelector('.sreg[data-r="'+id+'"]'); }
  function newRegionName(tr){ return isDrum(tr.inst.kind)?'Beat':tr.inst.kind==='bass'?'Baslijn':tr.inst.kind==='keys'?'Akkoorden':'Synth'; }
  function createRegionAt(tr,beat,drawDrag,e){
    if(tr.type!=='inst'){ toast('In een audiospoor zet je audio: sleep een bestand hierheen of neem op.'); return null; }
    var b=Math.floor(beat/4)*4; if(tr.regions.some(function(r){ return b>=r.start-1e-6 && b<r.start+r.len-1e-6; })){ var fr=0; tr.regions.forEach(function(r){ if(b>=r.start-1e-6 && b<r.start+r.len) fr=Math.max(fr,r.start+r.len); }); b=Math.ceil(fr/4)*4; }
    pushUndo();
    var r={id:uid(), start:b, len:drawDrag?4:16, loopLen:isDrum(tr.inst.kind)?4:16, notes:[], name:newRegionName(tr)};
    if(drawDrag) r.loopLen=Math.min(r.loopLen,16);
    tr.regions.push(r); setSel(tr.id,r.id); tab='editor';
    if(drawDrag){ drag={mode:'draw', tr:tr, r:r, x0:e.clientX, moved:false, group:[]}; renderLanes(); renderHeads(); return r; }
    changed(); toast('Nieuwe regio gemaakt · vul hem in de Editor hieronder'); return r;
  }
  function onLanesDown(e){
    closeCtx(); focusArea='arr'; if(e.button===2) return;
    var al=e.target.closest('.alane'); if(al){ onAutoDown(e,al); e.preventDefault(); return; }
    var reg=e.target.closest('.sreg'), beat=beatAtX(e.clientX);
    if(reg){
      var tr=T(reg.dataset.t), r=tr.regions.find(function(x){ return x.id===reg.dataset.r; });
      if(tool==='eraser'){ pushUndo(); (isSel(r.id)?selList():[{t:tr,r:r}]).forEach(function(x){ x.t.regions=x.t.regions.filter(function(y){ return y!==x.r; }); }); selOne(null); changed(false); return; }
      if(tool==='mute'){ pushUndo(); r.muted=!r.muted; changed(false); return; }
      if(tool==='scissors'){ splitRegion(tr,r,snapBeat(beat)); return; }
      if(e.shiftKey){ sel.track=tr.id; if(sel.many[r.id]){ delete sel.many[r.id]; if(sel.region===r.id) sel.region=Object.keys(sel.many)[0]||null; } else { sel.many[r.id]=1; sel.region=r.id; } renderLanes(); renderHeads(); renderPane(); return; }
      if(!isSel(r.id)) setSel(tr.id,r.id); else { sel.track=tr.id; sel.region=r.id; }
      if(tab!=='editor'&&tab!=='gp') tab='editor';
      var mode=e.target.classList.contains('rz')?'resize':e.target.classList.contains('lz')?'trim':'move';
      pushUndo();
      var group=mode==='move'?selList():[{t:tr,r:r}];
      if(mode==='move' && e.altKey){ var prim=null; group=group.map(function(x){ var c=clone(x.r); c.id=uid(); x.t.regions.push(c); if(x.r===r) prim=c; return {t:x.t, r:c}; }); r=prim||group[0].r; sel.many={}; group.forEach(function(x){ sel.many[x.r.id]=1; }); sel.region=r.id; }
      drag={mode:mode, tr:tr, r:r, x0:e.clientX, moved:false, copy:mode==='move'&&e.altKey, group:group.map(function(x){ return {t:x.t, r:x.r, start0:x.r.start, len0:x.r.len, off0:x.r.offset||0, ph0:x.r.phase||0}; })};
      renderHeads(); renderPane(); if(drag.copy) renderLanes(); else document.querySelectorAll('.sreg').forEach(function(x){ x.classList.toggle('sel',isSel(x.dataset.r)); });
      e.preventDefault(); return;
    }
    var tr2=laneAt(e.clientY);
    if(tool==='pencil' && tr2){ createRegionAt(tr2,beat,true,e); e.preventDefault(); return; }
    var lr=$('sLanes').getBoundingClientRect();
    marq={x0:e.clientX-lr.left, y0:e.clientY-lr.top, add:e.shiftKey, moved:false, tr:tr2, base:e.shiftKey?Object.assign({},sel.many):{}};
    e.preventDefault();
  }
  function onMarq(e){
    var lr=$('sLanes').getBoundingClientRect(), x=e.clientX-lr.left, y=e.clientY-lr.top;
    if(!marq.moved && Math.abs(x-marq.x0)+Math.abs(y-marq.y0)<5) return; marq.moved=true;
    var x0=Math.min(x,marq.x0), x1=Math.max(x,marq.x0), y0=Math.min(y,marq.y0), y1=Math.max(y,marq.y0), el=$('sMarq');
    if(!el){ el=document.createElement('div'); el.id='sMarq'; el.className='smarq'; $('sLanes').appendChild(el); }
    el.style.cssText='left:'+x0+'px;top:'+y0+'px;width:'+(x1-x0)+'px;height:'+(y1-y0)+'px';
    var many=Object.assign({},marq.base), first=null;
    document.querySelectorAll('.sreg').forEach(function(rg){ var rc=rg.getBoundingClientRect(), a=rc.left-lr.left, b=rc.right-lr.left, c=rc.top-lr.top, d=rc.bottom-lr.top;
      var hit=a<x1 && b>x0 && c<y1 && d>y0; if(hit){ many[rg.dataset.r]=1; if(!first) first=rg; } rg.classList.toggle('sel',!!many[rg.dataset.r]); });
    sel.many=many; sel.region=first?first.dataset.r:(Object.keys(many)[0]||null); if(first) sel.track=first.dataset.t;
  }
  function onMove(e){
    if(marq){ onMarq(e); return; }
    if(!drag) return;
    var db=(e.clientX-drag.x0)/ppb; if(Math.abs(e.clientX-drag.x0)>3) drag.moved=true;
    var el=regEl(drag.r.id), r=drag.r;
    if(drag.mode==='draw'){ r.len=Math.max(4,Math.ceil(beatAtX(e.clientX)/4)*4-r.start); r.loopLen=Math.min(r.len,isDrum(drag.tr.inst.kind)?4:16); if(el){ el.style.width=(r.len*ppb)+'px'; } return; }
    if(drag.mode==='move'){
      var g0=drag.group, pr=g0.find(function(x){ return x.r===r; })||g0[0], minS=Math.min.apply(null,g0.map(function(x){ return x.start0; }));
      var d=Math.max(-minS,snapBeat(pr.start0+db)-pr.start0);
      g0.forEach(function(x){ x.r.start=x.start0+d; var ee=regEl(x.r.id); if(ee) ee.style.left=(x.r.start*ppb)+'px'; });
      if(g0.length===1){ var tgt=laneAt(e.clientY);
        if(tgt && tgt!==drag.tr && tgt.type===drag.tr.type){ drag.tr.regions=drag.tr.regions.filter(function(x){ return x!==r; }); tgt.regions.push(r); drag.tr=tgt; g0[0].t=tgt; sel.track=tgt.id; renderLanes(); renderHeads(); } }
      return;
    }
    var x=drag.group[0];
    if(drag.mode==='resize'){ r.len=Math.max(P.snap||1,snapBeat(x.start0+x.len0+db)-r.start);
      if(drag.tr.type==='audio'){ var b=BUF[r.bufId]; if(b) r.len=Math.min(r.len,(b.duration-(r.offset||0))/srcSpb(r)); } }
    else { var ns=Math.max(0,Math.min(x.start0+x.len0-(P.snap||1),snapBeat(x.start0+db)));
      if(drag.tr.type==='audio'){ var off=x.off0+(ns-x.start0)*srcSpb(r); if(off<0){ ns=x.start0-x.off0/srcSpb(r); off=0; } r.offset=off; }
      else { var L=r.loopLen||r.len; r.phase=(((x.ph0+(ns-x.start0))%L)+L)%L; }
      r.start=ns; r.len=x.start0+x.len0-ns; }
    if(el){ el.style.left=(r.start*ppb)+'px'; el.style.width=(r.len*ppb)+'px'; drawRegion(el); }
  }
  function onUp(){
    if(marq){ var m=marq; marq=null; var el=$('sMarq'); if(el) el.remove();
      if(!m.moved){ setSel(m.tr?m.tr.id:null,null); renderHeads(); renderLanes(); renderPane(); } else { renderHeads(); renderPane(); } return; }
    if(!drag) return; var d=drag; drag=null;
    if(d.mode==='draw'){ if(!d.moved){ d.r.len=16; d.r.loopLen=isDrum(d.tr.inst.kind)?4:16; } changed(); toast('Nieuwe regio · vul hem in de Editor hieronder'); return; }
    if(!d.moved){ undoStack.pop(); if(d.copy){ d.group.forEach(function(x){ x.t.regions=x.t.regions.filter(function(y){ return y!==x.r; }); }); renderLanes(); } return; }
    changed(false);
  }
  function onLanesDbl(e){
    if(e.target.closest('.sreg')){ tab='editor'; renderPane(); return; }
    var tr=laneAt(e.clientY); if(!tr) return;
    if(tr.type==='audio'){ setSel(tr.id,null); $('sFile').click(); return; }
    createRegionAt(tr,beatAtX(e.clientX),false);
  }
  // groepsbewerkingen
  function delSelected(){ var l=selList(); if(!l.length) return false; pushUndo(); l.forEach(function(x){ x.t.regions=x.t.regions.filter(function(y){ return y!==x.r; }); }); selOne(null); changed(false); return true; }
  function dupSelected(times){ var l=selList(); if(!l.length) return; pushUndo(); times=times||1;
    var a=Math.min.apply(null,l.map(function(x){ return x.r.start; })), b=Math.max.apply(null,l.map(function(x){ return x.r.start+x.r.len; })), span=b-a; sel.many={};
    for(var k=1;k<=times;k++) l.forEach(function(x){ var c=clone(x.r); c.id=uid(); c.start=x.r.start+span*k; x.t.regions.push(c); sel.many[c.id]=1; sel.region=c.id; });
    changed(false); }
  function muteSelected(){ var l=selList(); if(!l.length) return; pushUndo(); var v=!l[0].r.muted; l.forEach(function(x){ x.r.muted=v; }); changed(false); }
  function copySelected(){ var l=selList(); if(!l.length) return; var a=Math.min.apply(null,l.map(function(x){ return x.r.start; }));
    clip={items:l.map(function(x){ return {tid:x.t.id, type:x.t.type, r:clone(x.r), rel:x.r.start-a}; })}; toast(l.length>1?l.length+' regio\u2019s gekopieerd':'Regio gekopieerd'); }
  function pasteAt(b,tr){ if(!clip){ toast('Kopieer eerst een regio (Cmd+C).'); return; } var st=tr||selTrack(); pushUndo(); sel.many={}; var n=0;
    clip.items.forEach(function(it){ var t=clip.items.length===1&&st&&st.type===it.type?st:(T(it.tid)||(st&&st.type===it.type?st:null)); if(!t) return; var c=clone(it.r); c.id=uid(); c.start=b+it.rel; t.regions.push(c); sel.many[c.id]=1; sel.region=c.id; sel.track=t.id; n++; });
    if(!n){ undoStack.pop(); toast('Kies een spoor van hetzelfde type om te plakken.'); return; } changed(false); }
  function selectAll(){ sel.many={}; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ sel.many[r.id]=1; sel.region=r.id; sel.track=t.id; }); }); renderLanes(); renderHeads(); renderPane(); }

  var rulerDrag=null;
  function onRulerDown(e){
    closeCtx();
    var mk=e.target.closest('.smark'); if(mk){ var m=P.markers.find(function(x){ return x.id===mk.dataset.mk; });
      if(e.altKey){ pushUndo(); P.markers=P.markers.filter(function(x){ return x!==m; }); changed(); return; }
      if(e.detail===2){ ask('Naam van de marker',m.name).then(function(nm){ if(nm){ pushUndo(); m.name=nm; changed(); } }); return; }
      playhead=m.b; if(SE.isPlaying()){ stop(); play(); } drawPlayhead(); return; }
    var rc=$('sRuler').getBoundingClientRect(), b=Math.max(0,(e.clientX-rc.left)/ppb), top=e.clientY-rc.top<rc.height/2;
    if(top){ var bar=Math.floor(b/4); rulerDrag={a:bar}; pushUndo(); P.loop={on:true,start:bar,end:bar+1}; renderRuler(); $('sRuler').setPointerCapture(e.pointerId); }
    else { playhead=snapBeat(b); if(SE.isPlaying()){ stop(); play(); } drawPlayhead(); }
  }
  function onRulerMove(e){ if(!rulerDrag) return; var rc=$('sRuler').getBoundingClientRect(), bar=Math.max(0,Math.floor((e.clientX-rc.left)/ppb/4)); P.loop.start=Math.min(rulerDrag.a,bar); P.loop.end=Math.max(rulerDrag.a,bar)+1; renderRuler(); }
  function onRulerUp(){ if(rulerDrag){ rulerDrag=null; changed(false); } }

  // ---------- rechtermuismenu ----------
  function closeCtx(){ var c=$('sCtx'); if(c && !c.hidden){ c.hidden=true; c._items=null; } document.querySelectorAll('.lm.open').forEach(function(x){ x.classList.remove('open'); }); }
  function openCtx(x,y,items){
    var c=$('sCtx'); c._items=items;
    c.innerHTML=items.map(function(it,i){ if(it==='-') return '<hr>'; if(typeof it==='string') return '<div class="ch">'+esc(it)+'</div>'; return '<button data-ci="'+i+'"'+(it.danger?' class="danger"':'')+'>'+esc(it.l)+(it.k?'<kbd>'+esc(it.k)+'</kbd>':'')+'</button>'; }).join('');
    c.hidden=false; var w=c.offsetWidth, h=c.offsetHeight; c.style.left=Math.min(x,innerWidth-w-8)+'px'; c.style.top=Math.min(y,innerHeight-h-8)+'px';
  }
  function regionMenu(tr,r,b){
    var inst=tr.type==='inst', n=selList().length, many=n>1?' ('+n+')':'';
    var it=[r.name||'Regio',
      {l:'Open in de editor', f:function(){ tab='editor'; renderPane(); }},
      {l:'Hernoemen …', f:async function(){ var nm=await ask('Naam van de regio',r.name||''); if(nm!=null){ pushUndo(); r.name=nm; changed(false); } }},
      '-',
      {l:'Knip hier', k:'Schaar', f:function(){ splitRegion(tr,r,snapBeat(b)); }},
      {l:'Knip op afspeelkop', k:'Cmd+T', f:function(){ splitAt(playhead); }},
      {l:'Dupliceren'+many, k:'Cmd+D', f:function(){ dupSelected(1); }},
      {l:'Herhaal 4×'+many, f:function(){ dupSelected(4); }},
      {l:'Kopiëren'+many, k:'Cmd+C', f:copySelected},
      {l:(r.muted?'Weer aanzetten':'Dempen')+many, k:'M', f:muteSelected},
      {l:'Loop op deze regio', f:function(){ pushUndo(); P.loop={on:true,start:Math.floor(r.start/4),end:Math.max(Math.floor(r.start/4)+1,Math.ceil((r.start+r.len)/4))}; playhead=r.start; changed(); }}];
    if(inst){ it.push('-',
      {l:'Kwantiseer noten (1/16)', f:function(){ pushUndo(); r.notes.forEach(function(x){ x.t=Math.round(x.t*4)/4; }); changed(false); }},
      {l:'Transponeer +12', f:function(){ pushUndo(); r.notes.forEach(function(x){ x.n=Math.min(127,x.n+12); }); changed(false); }},
      {l:'Transponeer −12', f:function(){ pushUndo(); r.notes.forEach(function(x){ x.n=Math.max(0,x.n-12); }); changed(false); }},
      {l:'Maak uniek patroon (loop uitschrijven)', f:function(){ unloop(tr,r); }});
      if(r.gp) it.push({l:'Groove Partner: nieuwe variant', f:function(){ regen(r); }});
      it.push({l:'Bounce naar audio', f:function(){ bounce(tr,r.start,r.start+r.len,r.name); }}); }
    else it.push('-',{l:'Omkeren (reverse)', f:function(){ reverseAudio(r); }},{l:'Normaliseren', f:function(){ normalizeAudio(r); }},
      {l:'Nieuwe sampler van deze regio', f:function(){ pushUndo(); var nt=makeTrack('inst',(r.name||'Sample')+' (sampler)','sampler','Sampler (leeg)'); nt.inst.params.buf=r.bufId; nt.inst.params.off=r.offset||0; nt.inst.params.len=Math.min(BUF[r.bufId].duration-(r.offset||0),r.len*srcSpb(r)); P.tracks.splice(P.tracks.indexOf(tr)+1,0,nt); createEmpty(nt); setSel(nt.id,null); tab='inst'; UI.ed=true; changed(); applyLayout(); toast('Sampler gemaakt · speel hem chromatisch met je Nord'); }},
      {l:'Slice naar nieuwe drum rack', f:function(){ sliceToRack(null,r.id,true); }},
      {l:'Tempo meten', f:detectBpm});
    if(r.takes){ it.push('-','Take-map'); r.takes.forEach(function(tk,i){ it.push({l:((r.take||0)===i?'✓ ':'')+(tk.name||('Take '+(i+1))), f:function(){ pushUndo(); useTake(r,i,tr); changed(false); }}); });
      it.push({l:'Take-map opheffen (huidige take houden)', f:function(){ pushUndo(); var nm=(r.takes[r.take||0].name||'Take'); delete r.takes; delete r.take; r.name=nm; changed(false); }}); }
    it.push('-',{l:'Verwijderen'+many, k:'Delete', danger:1, f:delSelected});
    return it;
  }
  function laneMenu(tr,b){
    var bar=Math.floor(b/4)*4, it=[tr.name+' · maat '+(bar/4+1)];
    if(tr.type==='inst'){ it.push({l:'Nieuwe lege regio hier', f:function(){ createRegionAt(tr,b,false); }},
      {l:'Session Player hier (8 maten)', f:function(){ pushUndo(); var pr=addPlayer(tr,bar,32); if(pr){ setSel(tr.id,pr.id); tab='editor'; UI.ed=true; changed(); applyLayout(); } }},
      {l:'Groove Partner-patroon hier', f:function(){ var o=Object.assign(gpDefaults(roleOf(tr)),P.gpLast?{style:P.gpLast.style,prog:P.gpLast.prog}:{}); o.role=roleOf(tr)==='audio'?'bass':roleOf(tr); pushUndo(); var rg=gpRegion(o,bar,16); tr.regions.push(rg); setSel(tr.id,rg.id); tab='editor'; changed(); }}); }
    else it.push({l:'Audiobestand hier …', f:function(){ playhead=bar; setSel(tr.id,null); $('sFile').click(); }});
    it.push({l:'Plakken hier', k:'Cmd+V', f:function(){ pasteAt(bar,tr); }},
      {l:'Afspeelkop hierheen', f:function(){ playhead=snapBeat(b); drawPlayhead(); }},
      {l:'Marker hier …', f:function(){ playhead=bar; addMarker(); }});
    return it;
  }
  function trackMenu(t){
    var it=[t.name,
      {l:'Hernoemen …', f:async function(){ var nm=await ask('Naam van het spoor',t.name); if(nm){ pushUndo(); t.name=nm; changed(); } }},
      {l:t.type==='inst'?'Nieuwe regio op afspeelkop':'Audiobestand importeren …', f:function(){ if(t.type==='inst') createRegionAt(t,playhead,false); else { setSel(t.id,null); $('sFile').click(); } }},
      {l:'Instrument en kleur …', f:function(){ setSel(t.id,null); tab='inst'; render(true); }},
      {l:'Effecten …', f:function(){ setSel(t.id,null); tab='fx'; render(true); }},
      {l:t.showAuto?'Automatisering verbergen':'Automatisering tonen', f:function(){ t.showAuto=!t.showAuto; render(true); save(); }},
      '-',{l:'Dupliceer spoor', f:function(){ dupTrack(t); }}];
    if(t.type==='inst') it.push({l:'Bounce hele spoor naar audio', f:function(){ var a=Math.min.apply(null,t.regions.map(function(r){ return r.start; }).concat([1e9])), e=Math.max.apply(null,t.regions.map(function(r){ return r.start+r.len; }).concat([0])); if(e<=a){ toast('Dit spoor heeft nog geen regio\u2019s.'); return; } bounce(t,a,e,t.name); }});
    it.push({l:'Alle regio\u2019s kiezen', f:function(){ sel.many={}; t.regions.forEach(function(r){ sel.many[r.id]=1; sel.region=r.id; }); sel.track=t.id; renderLanes(); }},
      '-',{l:'Verwijder spoor', danger:1, f:async function(){ if(await sure('Spoor "'+t.name+'" verwijderen?')){ pushUndo(); P.tracks=P.tracks.filter(function(x){ return x!==t; }); setSel(null,null); changed(); } }});
    return it;
  }
  function dupTrack(t){ pushUndo(); var c=clone(t); c.id=uid(); c.name+=' (kopie)'; c.regions.forEach(function(r){ r.id=uid(); }); P.tracks.splice(P.tracks.indexOf(t)+1,0,c); setSel(c.id,null); changed(); }
  function regen(rg){ pushUndo(); rg.gp.variant=rg.gp.variant%100+1; var nr=gpRegion(rg.gp,rg.start,rg.len); Object.assign(rg,{notes:nr.notes,loopLen:nr.loopLen,name:nr.name,phase:0}); changed(false); toast('Variant '+rg.gp.variant); }
  function unloop(tr,r){ var L=r.loopLen||r.len; if(!(r.len>L+1e-6) && !r.phase){ toast('Deze regio herhaalt niet; hij is al uniek.'); return; } pushUndo();
    var notes=[]; regionNotesLocal(r).forEach(function(n){ notes.push({t:n.b-r.start, d:n.d, n:n.n, v:n.v}); }); r.notes=notes; r.loopLen=r.len; r.phase=0; r.swing=50; r.q=0; r.tp=0; r.vo=0; changed(false); toast('Patroon uitgeschreven: elke maat is nu los te bewerken'); }
  function regionNotesLocal(r){ var out=[], L=r.loopLen||r.len, ph=r.phase||0, sw=r.swing||50; for(var k=-1;k*L-ph<r.len;k++) r.notes.forEach(function(n){ if(n.t>=L) return; var t=r.q?Math.min(L-1e-6,Math.round(n.t/r.q)*r.q):n.t; if(sw>50){ var q=n.t*4; if(Math.abs(q-Math.round(q))<1e-6&&Math.round(q)%2===1) t+=(sw-50)/50*0.25; } var b=k*L-ph+t; if(b>=0&&b<r.len) out.push({b:r.start+b, d:Math.min(n.d,r.len-b), n:Math.max(0,Math.min(127,n.n+(r.tp||0))), v:Math.max(1,Math.min(127,n.v+(r.vo||0)))}); }); return out; }
  async function bounce(tr,b0,b1,name){
    if(SE.isPlaying()) stop(); ensureWarps(); toast('Bounce naar audio …');
    var Pc=clone(P); Pc.tracks.forEach(function(x){ x.solo=false; x.mute=!(x.id===tr.id||x.id===tr.out); }); Pc.loop={on:false,start:0,end:0};
    var buf=await SE.render(Pc,b0,b1,BUF,function(p){ toast('Bounce … '+Math.round(p*100)+'%'); });
    pushUndo(); var id=uid(); BUF[id]=buf; var nt=makeTrack('audio',(name||tr.name)+' (audio)'); nt.color=tr.color;
    nt.regions.push({id:uid(), start:b0, len:b1-b0, bufId:id, offset:0, gain:1, name:(name||tr.name)+' (bounce)'});
    P.tracks.splice(P.tracks.indexOf(tr)+1,0,nt); tr.mute=true; setSel(nt.id,nt.regions[0].id); changed();
    toast('Klaar: audiospoor gemaakt, het originele spoor is gedempt');
  }
  function reverseAudio(r){ var b=BUF[r.bufId]; if(!b) return; pushUndo(); var ac=SE.ctx(), nb=ac.createBuffer(b.numberOfChannels,b.length,b.sampleRate);
    for(var c=0;c<b.numberOfChannels;c++){ var s=b.getChannelData(c), d=nb.getChannelData(c); for(var i=0;i<s.length;i++) d[i]=s[s.length-1-i]; }
    var id=uid(); BUF[id]=nb; r.bufId=id; r.offset=Math.max(0,b.duration-(r.offset||0)-r.len*srcSpb(r)); changed(false); toast('Omgekeerd'); }
  function normalizeAudio(r){ var b=BUF[r.bufId]; if(!b) return; var m=0; for(var c=0;c<b.numberOfChannels;c++){ var d=b.getChannelData(c); for(var i=0;i<d.length;i+=4) m=Math.max(m,Math.abs(d[i])); }
    if(m<1e-4) return; pushUndo(); r.gain=Math.min(8,0.89/m); changed(false); toast('Regio-volume: '+(20*Math.log10(r.gain)).toFixed(1)+' dB'); }

  // ---------- bevestigen in huisstijl ----------
  function sure(msg,opt){ opt=opt||{}; return new Promise(function(res){
    var m=$('sConf'), danger=opt.danger!=null?opt.danger:/verwijder|overschr|vervang/i.test(msg), parts=String(msg).match(/^(.*?[?.])\s*(.*)$/)||[0,msg,''];
    $('sConfT').textContent=opt.title||parts[1]; $('sConfM').textContent=opt.title?msg:(parts[2]||(/spoor/i.test(msg)&&/verwijder/i.test(msg)?'Het spoor en al zijn regio’s verdwijnen. Je kunt dit terugdraaien met Cmd+Z.':'')); $('sConfM').hidden=!$('sConfM').textContent;
    $('sConfI').textContent=danger?'!':'?'; $('sConfI').className='cicon'+(danger?' danger':'');
    var ok=$('sConfOk'); ok.textContent=opt.ok||(danger?(/verwijder/i.test(msg)?'Verwijderen':'Doorgaan'):'Doorgaan'); ok.className=danger?'primary':'primary alt';
    m.querySelector('[data-cno]').hidden=!!opt.noCancel; m.hidden=false; setTimeout(function(){ ok.focus(); },20);
    function done(v){ m.hidden=true; m.onclick=null; document.removeEventListener('keydown',kd,true); res(v); }
    function kd(e){ if(e.key==='Escape'){ e.stopPropagation(); e.preventDefault(); done(false); } else if(e.key==='Enter'){ e.stopPropagation(); e.preventDefault(); done(true); } }
    document.addEventListener('keydown',kd,true);
    m.onclick=function(e){ if(e.target===m||e.target.closest('[data-cno]')) done(false); else if(e.target.closest('[data-cok]')) done(true); }; }); }

  // ---------- vraagvenster ----------
  function ask(title,val){ return new Promise(function(res){ var m=$('sAsk'), i=$('sAskI'); $('sAskT').textContent=title; i.value=val||''; m.hidden=false; setTimeout(function(){ i.focus(); i.select(); },20);
    function done(v){ m.hidden=true; m.onclick=null; i.onkeydown=null; res(v); }
    m.onclick=function(e){ if(e.target===m||e.target.closest('[data-askc]')) done(null); else if(e.target.closest('[data-asko]')) done(i.value.trim()); };
    i.onkeydown=function(e){ e.stopPropagation(); if(e.key==='Enter') done(i.value.trim()); if(e.key==='Escape') done(null); }; }); }

  // ---------- slepen vanuit bibliotheek of Finder ----------
  function dropInfo(e){ try{ var d=e.dataTransfer.getData('application/x-gp'); return d?JSON.parse(d):null; }catch(x){ return null; } }
  function onDragOver(e){ var types=Array.from(e.dataTransfer.types||[]); if(types.indexOf('application/x-gp')<0 && types.indexOf('Files')<0) return; e.preventDefault(); e.dataTransfer.dropEffect='copy';
    document.querySelectorAll('.drop').forEach(function(x){ x.classList.remove('drop'); }); var lane=e.target.closest('.slane:not(.alane)')||e.target.closest('#sDropNew'); if(lane) lane.classList.add('drop'); }
  async function onDrop(e){
    document.querySelectorAll('.drop').forEach(function(x){ x.classList.remove('drop'); }); e.preventDefault();
    var tr=e.target.closest('#sDropNew')?null:laneAt(e.clientY), bar=Math.floor(beatAtX(e.clientX)/4)*4, info=dropInfo(e);
    if(e.dataTransfer.files && e.dataTransfer.files.length && !info){ playhead=bar; await importFiles(Array.from(e.dataTransfer.files),tr&&tr.type==='audio'?tr:null,bar); return; }
    if(!info) return;
    if(info.kind==='pat') placePattern(info,tr,bar);
    if(info.kind==='snd') placeSound(info,tr);
  }
  function placePattern(info,tr,bar){
    var o=Object.assign(gpDefaults(info.role),{style:info.style, variant:info.variant, prog:info.prog||(P.gpLast&&P.gpLast.prog)||1, swing:STYLES[info.style].swing, chord:STYLES[info.style].chord, bars:info.bars||4});
    if(o.role==='perc') o.ch=10;
    pushUndo(); P.gpStyle=info.style; P.gpLast=clone(o);
    if(!tr || tr.type!=='inst'){ var ik=instFor(o.role,o.style); tr=makeTrack('inst',REC.ROLE_NL[o.role],ik[0],ik[1]); P.tracks.push(tr); }
    var len=Math.max(16,o.bars*4), rg=gpRegion(o,bar,len); tr.regions.push(rg); setSel(tr.id,rg.id); tab='editor'; changed();
    toast(REC.ROLE_NL[o.role]+' geplaatst op maat '+(bar/4+1));
  }
  function placeSound(info,tr){
    pushUndo();
    if(!tr || tr.type!=='inst'){ tr=makeTrack('inst',info.preset,info.ikind,info.preset); P.tracks.push(tr); createEmpty(tr); }
    else { tr.inst={kind:info.ikind, preset:info.preset, params:clone(SE.PRESETS[info.ikind][info.preset])}; }
    setSel(tr.id,sel.region); changed(); toast('Klank: '+info.preset);
  }
  function createEmpty(tr){ var r={id:uid(), start:Math.floor(playhead/4)*4, len:16, loopLen:isDrum(tr.inst.kind)?4:16, notes:[], name:newRegionName(tr)}; tr.regions.push(r); sel.region=r.id; sel.many={}; sel.many[r.id]=1; return r; }

  // pianorol
  var rdrag=null;
  function onRollDown(e){
    focusArea='roll'; var h=rollHit(e), r=selRegion(), t=selTrack(), L=r.loopLen||r.len;
    if(h.keys){ SE.preview(P,t,h.pitch); return; }
    if(e.button===2) return;
    if(h.note){
      if(e.altKey || e.detail===2){ pushUndo(); var del=PR.sel.has(h.note)?PR.sel:new Set([h.note]); r.notes=r.notes.filter(function(n){ return !del.has(n); }); PR.sel=new Set(); changed(false); drawRoll(); return; }
      if(e.shiftKey){ if(PR.sel.has(h.note)) PR.sel.delete(h.note); else PR.sel.add(h.note); drawRoll(); return; }
      if(!PR.sel.has(h.note)) PR.sel=new Set([h.note]);
      pushUndo(); SE.preview(P,t,h.note.n);
      rdrag={mode:h.edge?'len':'move', b0:h.beat, y0:e.clientY, moved:false, items:Array.from(PR.sel).map(function(n){ return {n:n, t0:n.t, d0:n.d, p0:n.n}; })};
      $('sRollCv').setPointerCapture(e.pointerId); drawRoll(); return;
    }
    if(PR.tool==='select' || e.shiftKey){ PR.marq={x0:h.x, y0:h.y, x1:h.x, y1:h.y, add:e.shiftKey}; if(!e.shiftKey) PR.sel=new Set(); $('sRollCv').setPointerCapture(e.pointerId); drawRoll(); return; }
    var t0=Math.max(0,Math.floor(h.beat/PR.grid)*PR.grid); if(t0>=L) return;
    pushUndo(); var root=toScale(h.pitch), pitches=PR.chord?chordFrom(root,PR.chord):[root], made=[];
    pitches.forEach(function(pp){ if(pp>127) return; var n={t:t0, d:PR.grid, n:pp, v:PR.vel}; r.notes.push(n); made.push(n); SE.preview(P,t,pp); });
    PR.sel=new Set(made);
    rdrag={mode:'len', create:true, b0:h.beat, y0:e.clientY, moved:true, items:made.map(function(n){ return {n:n, t0:n.t, d0:n.d, p0:n.n}; })};
    $('sRollCv').setPointerCapture(e.pointerId); drawRoll();
  }
  function onRollMove(e){
    if(PR.marq){ var h0=rollHit(e); PR.marq.x1=h0.x; PR.marq.y1=h0.y; drawRoll(); return; }
    if(!rdrag) return; var r=selRegion(), h=rollHit(e), L=r.loopLen||r.len; rdrag.moved=true;
    if(rdrag.mode==='len'){ var dl=snapB(h.beat-rdrag.b0,PR.grid); rdrag.items.forEach(function(it){ it.n.d=Math.max(PR.grid,Math.min(L-it.n.t,rdrag.create?Math.ceil((h.beat-it.n.t)/PR.grid-1e-6)*PR.grid:it.d0+dl)); }); }
    else { var dt=snapB(h.beat-rdrag.b0,PR.grid), dp=-Math.round((e.clientY-rdrag.y0)/PR.rowH), minT=Math.min.apply(null,rdrag.items.map(function(x){ return x.t0; })), maxT=Math.max.apply(null,rdrag.items.map(function(x){ return x.t0; }));
      dt=Math.max(-minT,Math.min(L-PR.grid-maxT,dt)); var changedP=false;
      rdrag.items.forEach(function(it){ it.n.t=it.t0+dt; var np=toScale(Math.max(0,Math.min(127,it.p0+dp))); if(np!==it.n.n){ it.n.n=np; changedP=true; } });
      if(changedP && rdrag.items.length<=4) rdrag.items.forEach(function(it){ SE.preview(P,selTrack(),it.n.n); }); }
    drawRoll(); }
  function onRollUp(){
    if(PR.marq){ var m=PR.marq, r=selRegion(); PR.marq=null; var x0=Math.min(m.x0,m.x1), x1=Math.max(m.x0,m.x1), y0=Math.min(m.y0,m.y1), y1=Math.max(m.y0,m.y1);
      r.notes.forEach(function(n){ var nx=46+n.t*PR.pxb, ny=(PR.hi-n.n)*PR.rowH; if(nx<x1 && nx+n.d*PR.pxb>x0 && ny<y1 && ny+PR.rowH>y0) PR.sel.add(n); }); drawRoll(); return; }
    if(rdrag){ var d=rdrag; rdrag=null; if(!d.moved) undoStack.pop(); else changed(false); } }
  function rollKey(e,k,mod){
    var r=selRegion(); if(!r||!r.notes||!$('sRollCv')) return false;
    if(mod && k==='a'){ PR.sel=new Set(r.notes); drawRoll(); return true; }
    if(!PR.sel.size) return false;
    var L=r.loopLen||r.len, list=Array.from(PR.sel);
    if(k==='backspace'||k==='delete'){ pushUndo(); r.notes=r.notes.filter(function(n){ return !PR.sel.has(n); }); PR.sel=new Set(); changed(false); return true; }
    if(k==='arrowleft'||k==='arrowright'){ var d=(k==='arrowleft'?-1:1)*PR.grid; if(list.some(function(n){ return n.t+d<0||n.t+d>=L; })) return true; pushUndo(); list.forEach(function(n){ n.t+=d; }); changed(false); return true; }
    if(k==='arrowup'||k==='arrowdown'){ var dp=(k==='arrowup'?1:-1)*(e.shiftKey?12:1); pushUndo(); list.forEach(function(n){ n.n=Math.max(0,Math.min(127,PR.lock&&!e.shiftKey?stepScale(n.n,dp):n.n+dp)); }); if(list.length<=4) list.forEach(function(n){ SE.preview(P,selTrack(),n.n); }); changed(false); return true; }
    if(mod && k==='d'){ pushUndo(); var a=Math.min.apply(null,list.map(function(n){ return n.t; })), b=Math.max.apply(null,list.map(function(n){ return n.t+n.d; })), span=Math.ceil((b-a)/PR.grid)*PR.grid, made=[];
      list.forEach(function(n){ if(n.t+span<L){ var c=clone(n); c.t+=span; r.notes.push(c); made.push(c); } }); PR.sel=new Set(made); changed(false); return true; }
    return false;
  }
  function stepScale(p,d){ var q=p; do{ q+=d>0?1:-1; }while(!inScale(q) && Math.abs(q-p)<12); return q; }

  // ---------- MIDI-klok (RD-8 en Nord volgen het tempo) ----------
  var CLK={timer:0};
  function clockStart(t0,fromBeat){ clockStop(true); if(!P.midiClock||!midiOut) return; var ac=SE.ctx(), off=P.clockOffset||0;
    var perf=function(t){ return performance.now()+(t-ac.currentTime)*1000+off; };
    var spp=Math.max(0,Math.round(fromBeat*4)); try{ midiOut.send([0xF2,spp&127,(spp>>7)&127],perf(t0)-2); midiOut.send([spp?0xFB:0xFA],perf(t0)-1); }catch(e){}
    CLK={k:0,t0:t0,timer:setInterval(function(){ var sp=60/P.bpm, hz=ac.currentTime+0.12; for(var g=0;g<200;g++){ var t=CLK.t0+CLK.k*sp/24; if(t>hz) break; if(t>=ac.currentTime-0.005) try{ midiOut.send([0xF8],perf(t)); }catch(e){} CLK.k++; } },15)}; }
  function clockStop(quiet){ if(CLK.timer){ clearInterval(CLK.timer); CLK.timer=0; if(!quiet && midiOut) try{ midiOut.send([0xFC]); }catch(e){} } }

  // =================== v6: Logic-indeling ===================
  var UI={insp:true, ed:true, edH:340};
  try{ Object.assign(UI,JSON.parse(localStorage.getItem('gp-ui')||'{}')); }catch(e){}
  function saveUI(){ try{ localStorage.setItem('gp-ui',JSON.stringify(UI)); }catch(e){} }
  function applyLayout(){
    $('sInsp').hidden=!UI.insp; $('sInspBtn').classList.toggle('on',UI.insp);
    $('sBot').hidden=!UI.ed; $('viewStudio').style.setProperty('--edh',UI.edH+'px');
    $('sEdBtn').classList.toggle('on',UI.ed && tab!=='mixer'); $('sMixBtn').classList.toggle('on',UI.ed && tab==='mixer');
    if(UI.insp) renderInsp();
  }
  function toggleBottom(t){ if(UI.ed && (tab===t || (t==='editor' && tab!=='mixer'))) UI.ed=false; else { UI.ed=true; tab=t; renderPane(); } applyLayout(); saveUI(); if(UI.ed && $('sRollCv')) drawRoll(); }
  var divDrag=null;
  function onDivDown(e){ var lm=document.querySelector('.lmain'); if(!UI.ed){ UI.ed=true; applyLayout(); } divDrag={y0:e.clientY, h0:UI.edH, max:lm.clientHeight-130}; $('sDiv').classList.add('drag'); $('sDiv').setPointerCapture(e.pointerId); e.preventDefault(); }
  function onDivMove(e){ if(!divDrag) return; UI.edH=Math.round(Math.max(90,Math.min(divDrag.max,divDrag.h0+(divDrag.y0-e.clientY)))); $('viewStudio').style.setProperty('--edh',UI.edH+'px'); if($('sRollCv')) drawRoll(); }
  function onDivUp(){ if(!divDrag) return; divDrag=null; $('sDiv').classList.remove('drag'); saveUI(); document.querySelectorAll('.sreg').forEach(drawRegion); }

  // ---- draaiknoppen ----
  var KN={}, kd=null;
  function knobHTML(id,spec,cls){ KN[id]=spec; var v=spec.get(), f=(v-spec.min)/(spec.max-spec.min);
    f=Math.max(0,Math.min(1,f)); return '<div class="knob '+(cls||'')+'" data-kn="'+id+'" style="--f:'+f.toFixed(3)+'" title="'+esc(spec.label+': '+spec.fmt(v))+' · sleep omhoog/omlaag, dubbelklik = reset"><i style="transform:rotate('+(-135+f*270)+'deg)"></i></div>'; }
  function knobPaint(el){ var sp=KN[el.dataset.kn]; if(!sp) return; var v=sp.get(), f=Math.max(0,Math.min(1,(v-sp.min)/(sp.max-sp.min))); el.firstChild.style.transform='rotate('+(-135+f*270)+'deg)'; el.style.setProperty('--f',f.toFixed(3)); el.title=sp.label+': '+sp.fmt(v); var vv=el.parentNode&&el.parentNode.querySelector('.kv'); if(vv) vv.textContent=sp.fmt(v); }
  function onKnobDown(e){ var el=e.target.closest('[data-kn]'); if(!el) return false; var sp=KN[el.dataset.kn]; if(!sp) return false; pushUndo();
    if(e.detail===2){ sp.set(sp.def); knobPaint(el); SE.apply(P); save(); return true; }
    kd={el:el, sp:sp, y0:e.clientY, v0:sp.get()}; el.setPointerCapture(e.pointerId); e.preventDefault(); return true; }
  function onKnobMove(e){ if(!kd) return; var sp=kd.sp, v=Math.max(sp.min,Math.min(sp.max,kd.v0+(kd.y0-e.clientY)/(e.shiftKey?700:160)*(sp.max-sp.min))); sp.set(v); knobPaint(kd.el);
    document.querySelectorAll('[data-kn="'+kd.el.dataset.kn+'"]').forEach(knobPaint); SE.apply(P); if(!kd.el.closest('.dev')) toastQuiet(sp.label+': '+sp.fmt(v)); if(WINS.length) paintWins(); paintDevs(); }
  function onKnobUp(){ if(!kd) return; kd=null; save(); if(tab==='mixer'||UI.insp) renderInsp(); }
  function toastQuiet(t){ var el=$('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(function(){ el.classList.remove('show'); },900); }
  function pct(v){ return Math.round(v*100)+'%'; }
  function panTxt(v){ return Math.abs(v)<0.01?'C':(v<0?'L ':'R ')+Math.round(Math.abs(v)*64); }
  function dbOf(g){ return g<=0.0005?'-∞':(20*Math.log10(g)).toFixed(1); }
  function gFromDb(d){ return d<=-59.5?0:Math.pow(10,d/20); }

  // ---- kanaalstrip ----
  function eqDraw(cv,ins){ if(!cv) return; var w=cv.clientWidth||88, h=cv.clientHeight||28, d=devicePixelRatio||1; cv.width=w*d; cv.height=h*d; var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0);
    g.fillStyle='#111315'; g.fillRect(0,0,w,h); g.strokeStyle='#23282d'; g.beginPath(); g.moveTo(0,h/2); g.lineTo(w,h/2); g.stroke();
    ins=ins||{}; var lo=ins.low||0, mi=ins.mid||0, hi=ins.high||0; g.strokeStyle=(lo||mi||hi)?'#6fb1ff':'#4a5561'; g.lineWidth=1.5; g.beginPath();
    for(var x=0;x<=w;x++){ var f=30*Math.pow(16000/30,x/w), db=lo/(1+Math.pow(f/120,2))+mi*Math.exp(-Math.pow(Math.log2(f/1000),2)/1.4)+hi/(1+Math.pow(8000/f,2)); var y=h/2-db/12*(h/2-2); x?g.lineTo(x,y):g.moveTo(x,y); } g.stroke(); }
  function faderHTML(id,g){ var db=g<=0.0005?-60:Math.max(-60,20*Math.log10(g));
    var marks=[6,0,-6,-12,-24,-40,-60].map(function(m){ return '<span style="position:absolute;right:0;top:'+((6-m)/66*100)+'%;transform:translateY(-50%)">'+(m===-60?'-∞':(m>0?'+':'')+m)+'</span>'; }).join('');
    return '<div class="fz"><div class="scale" style="position:relative;width:18px">'+marks+'</div><input class="fader" type="range" min="-60" max="6" step="0.1" value="'+db.toFixed(1)+'" data-mx="voldb" data-id="'+id+'" aria-label="Volume"><i class="meter" data-meter="'+id+'"><u></u></i></div>'; }
  function stripHTML(t,insp){
    if(!t) return '';
    var i=t.ins||{}, fxs=[['Channel EQ',!!(i.low||i.mid||i.high)],['Drive',(i.drive||0)>0],['Compressor',(i.comp||0)>0],['Filter',t.fx.cutoff<19900],['Sidechain',!!(t.sc&&t.sc.on)],['LFO',!!(t.lfos&&t.lfos.some(function(l){ return l&&l.on; }))]];
    return '<div class="cs'+(sel.track===t.id?' sel':'')+'" style="--c:'+t.color+'" data-strip="'+t.id+'">'+
      '<span class="lbl">EQ</span><canvas class="eqth" data-eqc="'+t.id+'" data-openfx="'+t.id+'" title="Channel EQ openen"></canvas>'+
      (t.type==='inst'?'<span class="lbl">MIDI FX</span>'+mfxSlots(t):'')+
      '<span class="lbl">'+(t.type==='inst'?'Instrument':t.type==='bus'?'Ingang':'Ingang')+'</span><button class="slot inst" '+(t.type==='inst'?'data-pw="'+t.id+':inst"':'data-openinst="'+t.id+'"')+' title="Instrument-venster openen">'+esc(t.type==='inst'?t.inst.preset:t.type==='bus'?'Track stack':(recPair?'Ingang 3+4':'Ingang 1+2'))+'</button>'+
      '<span class="lbl">Audio-FX</span>'+fxs.map(function(f){ var k={'Channel EQ':'ceq','Drive':'comp','Compressor':'comp','Filter':'filt','Sidechain':'openfx','LFO':'openfx'}[f[0]]; return '<button class="slot'+(f[1]?' on':'')+'" '+(k==='openfx'?'data-openfx="'+t.id+'"':'data-pw="'+t.id+':'+k+'"')+'>'+f[0]+'</button>'; }).join('')+
      (t.plugins||[]).map(function(pl){ return '<button class="slot plug'+(pl.on!==false?' on':'')+'" data-pw="'+t.id+':'+pl.id+'">'+SE.PLUG_NL[pl.type]+'</button>'; }).join('')+'<button class="slot add" data-addplug="'+t.id+'" title="Effect toevoegen">＋ effect</button>'+
      '<span class="lbl">Sends</span><div class="sendrow"><span class="slot bus">B1 Delay</span>'+knobHTML('dly:'+t.id,{label:'Delay-send',min:0,max:1,def:0,get:function(){ return t.fx.delay; },set:function(v){ t.fx.delay=v; },fmt:pct},'sm')+'</div>'+
      '<div class="sendrow"><span class="slot bus">B2 Reverb</span>'+knobHTML('rev:'+t.id,{label:'Reverb-send',min:0,max:1,def:0,get:function(){ return t.fx.reverb; },set:function(v){ t.fx.reverb=v; },fmt:pct},'sm')+'</div>'+
      '<span class="lbl">Uitgang</span><span class="slot bus">'+esc(t.out&&T(t.out)?T(t.out).name:'Stereo Out')+'</span>'+
      '<div class="panrow">'+knobHTML('pan:'+t.id,{label:'Pan',min:-1,max:1,def:0,get:function(){ return t.pan; },set:function(v){ t.pan=Math.abs(v)<0.02?0:v; },fmt:panTxt})+'</div>'+
      '<div class="db"><span data-dbv="'+t.id+'">'+dbOf(t.vol)+'</span><span data-peak="'+t.id+'">-∞</span></div>'+faderHTML(t.id,t.vol)+
      '<div class="msr"><button data-tm="'+t.id+'" class="'+(t.mute?'on':'')+'">M</button><button data-ts="'+t.id+'" class="'+(t.solo?'on':'')+'">S</button>'+(t.type==='audio'?'<button data-ta="'+t.id+'" class="arm'+(t.arm?' on':'')+'">R</button>':'')+'</div>'+
      '<div class="nm" data-selt="'+t.id+'" title="'+esc(t.name)+'">'+esc(t.name)+'</div></div>';
  }
  function masterHTML(){
    var M=P.mst=P.mst||{comp:0.3,drive:0,ceil:-1,lim:true};
    var MAx=M.ma||{};
    return '<div class="cs master" style="--c:#ccc"><span class="lbl">Mastering</span><button class="slot'+(MAx.on?' on':'')+'" data-pw="__master:ma" title="Mastering Assistant openen">Mastering Assistant</button><span class="lbl">Bus-compressor</span><div class="sendrow"><span class="slot on">Glue</span>'+knobHTML('mcomp',{label:'Bus-compressor',min:0,max:1,def:0.3,get:function(){ return M.comp==null?0.3:M.comp; },set:function(v){ M.comp=v; },fmt:pct},'sm')+'</div>'+
      '<span class="lbl">Limiter</span><button class="slot'+(M.lim!==false?' on':'')+'" data-lim="1">Limiter '+(M.lim!==false?'aan':'uit')+'</button>'+
      '<div class="sendrow"><span class="slot bus">Drive</span>'+knobHTML('mdrive',{label:'Drive (luidheid)',min:0,max:12,def:0,get:function(){ return M.drive||0; },set:function(v){ M.drive=Math.round(v*10)/10; },fmt:function(v){ return '+'+v.toFixed(1)+' dB'; }},'sm')+'</div>'+
      '<div class="sendrow"><span class="slot bus">Plafond</span>'+knobHTML('mceil',{label:'Plafond',min:-3,max:0,def:-1,get:function(){ return M.ceil==null?-1:M.ceil; },set:function(v){ M.ceil=Math.round(v*10)/10; },fmt:function(v){ return v.toFixed(1)+' dBFS'; }},'sm')+'</div>'+
      '<span class="lbl">Loudness</span><div class="lufs"><span>M <b data-lufsm>–</b></span><span>S <b data-lufss>–</b></span><span>I <b data-lufsi>'+(M.lastI!=null?M.lastI.toFixed(1):'–')+'</b></span></div><button class="slot bus" data-lufs="1" title="Rendert de hele mix en meet de geïntegreerde LUFS">Meet LUFS</button>'+
      '<div class="db"><span data-dbv="master">'+dbOf(P.masterVol)+'</span><span data-peak="master">-∞</span></div>'+faderHTML('master',P.masterVol)+
      '<div class="msr"><button data-exp2="wav" title="Bounce de mix naar WAV">Bnce</button></div><div class="nm">Stereo Out</div></div>';
  }
  async function measureLoudness(){
    var b1=Math.ceil(songEnd()/4)*4; if(!b1){ toast('Er is nog niets om te meten.'); return; } stop(); ensureWarps(); toast('Mix renderen voor de LUFS-meting …');
    var buf=await SE.render(P,0,b1,BUF,function(x){ toast('LUFS meten … '+Math.round(x*100)+'%'); }); var L=await SE.loudness(buf);
    P.mst.lastI=L.lufs; save(); renderInsp(); if(tab==='mixer') renderPane();
    var adv=L.lufs>-7?'Erg luid: goed voor de club, maar let op vervorming.':L.lufs>-10?'Club-niveau (Beatport, dj-sets: ongeveer -9 tot -6 LUFS).':L.lufs>-15?'Streaming-niveau (Spotify en Apple Music normaliseren naar ongeveer -14 LUFS).':'Vrij zacht. Draai de Drive-knop op de Stereo Out omhoog voor meer luidheid.';
    await sure('Geïntegreerd: '+L.lufs.toFixed(1)+' LUFS · hardste 3 s: '+L.shortMax.toFixed(1)+' LUFS · piek: '+L.peak.toFixed(1)+' dBFS. '+adv,{title:'Loudness van je mix',ok:'OK',danger:false,noCancel:true}); }
  function paintStrips(root){ (root||document).querySelectorAll('[data-eqc]').forEach(function(cv){ var t=T(cv.dataset.eqc); if(t) eqDraw(cv,t.ins); }); }

  // ---- inspector ----
  var ISEC={reg:false, trk:false, strip:false};
  function irow(l,ctrl){ return '<label class="irow"><span>'+l+'</span>'+ctrl+'</label>'; }
  function opts(arr,v){ return arr.map(function(x){ return '<option value="'+x[0]+'"'+(String(x[0])===String(v)?' selected':'')+'>'+esc(x[1])+'</option>'; }).join(''); }
  function renderInsp(){
    if(!UI.insp || !P) return; var t=selTrack(), r=selRegion(), l=selList(), h='';
    var rn=l.length>1?l.length+' regio\u2019s':(r?(r.name||'Regio'):'geen regio');
    h+='<div class="isec'+(ISEC.reg?' closed':'')+'" data-isec="reg"><h5>Regio: '+esc(rn)+'</h5><div class="ib-body">';
    if(r && t){
      h+=irow('Dempen','<input type="checkbox" data-ri="muted"'+(r.muted?' checked':'')+'>');
      if(t.type==='inst'){
        if(r.player) h+=irow('Session Player','<span class="v">'+esc(PL_ROLE[r.player.role])+' · volgt '+(r.player.follow!==false?'akkoordspoor':'stijl')+'</span>'); else h+=irow('Patroonlengte','<select data-ri="loopLen">'+opts([[4,'1 maat'],[8,'2 maten'],[16,'4 maten'],[32,'8 maten'],[64,'16 maten']],r.loopLen||r.len)+'</select>')+
          irow('Kwantiseer','<select data-ri="q">'+opts([[0,'Uit'],[1,'1/4'],[0.5,'1/8'],[0.25,'1/16'],[0.125,'1/32']],r.q||0)+'</select>')+
          irow('Q-swing','<select data-ri="swing">'+opts([[50,'Uit'],[54,'54%'],[56,'56%'],[58,'58%'],[60,'60%'],[62,'62%'],[66,'66%']],r.swing||50)+'</select>')+
          irow('Transponeer','<input type="number" min="-36" max="36" value="'+(r.tp||0)+'" data-ri="tp">')+
          irow('Velocity','<input type="number" min="-64" max="64" value="'+(r.vo||0)+'" data-ri="vo">')+
          irow('Vertraging (ms)','<input type="number" min="-80" max="200" value="'+(r.dlms||0)+'" data-ri="dlms">');
      } else {
        h+=irow('Tempo volgen','<select data-riw="warp">'+opts([['off','Uit (vaste duur)'],['tempo','Aan · toonhoogte blijft'],['vari','Varispeed · toonhoogte mee']],r.warp||'off')+'</select>')+
          irow('Origineel tempo','<span style="display:flex;gap:4px"><input type="number" step="0.01" min="40" max="220" value="'+(r.srcBpm||P.bpm)+'" data-riw="srcBpm"><button class="ib2" data-detbpm="1" title="Tempo van deze audio meten" style="height:22px;min-height:22px;padding:0 6px;font-size:11px">Meet</button></span>')+
          irow('Gain (dB)','<input type="number" step="0.5" min="-40" max="18" value="'+(20*Math.log10(r.gain||1)).toFixed(1)+'" data-ri="gaindb">')+
          irow('Fade in (s)','<input type="number" step="0.05" min="0" max="30" value="'+(r.fadeIn||0)+'" data-ri="fadeIn">')+
          irow('Fade out (s)','<input type="number" step="0.05" min="0" max="30" value="'+(r.fadeOut||0)+'" data-ri="fadeOut">')+
          irow('Begin in bestand','<input type="number" step="0.01" min="0" value="'+(r.offset||0).toFixed(3)+'" data-ri="offset">');
      }
      if(r.takes) h+=irow('Take','<select data-take="1">'+r.takes.map(function(tk,i){ return '<option value="'+i+'"'+((r.take||0)===i?' selected':'')+'>'+esc(tk.name||('Take '+(i+1)))+'</option>'; }).join('')+'</select>');
      h+=irow('Positie','<span class="v">maat '+fmtPos(r.start)+'</span>')+irow('Lengte','<span class="v">'+(r.len/4).toFixed(2)+' maten</span>');
    } else h+='<p class="note" style="margin:2px 0">Klik op een regio om zijn instellingen te zien. Deze instellingen veranderen de noten zelf niet, net als in Logic.</p>';
    h+='</div></div>';
    h+='<div class="isec'+(ISEC.trk?' closed':'')+'" data-isec="trk"><h5>Spoor: '+esc(t?t.name:'geen spoor')+'</h5><div class="ib-body">';
    if(t){
      h+=irow('Naam','<input data-ti="name" value="'+esc(t.name)+'">');
      if(t.type==='inst') h+=irow('Categorie','<span class="v">'+esc(SE.catOf(t.inst.kind,t.inst.preset).ic+' '+SE.catOf(t.inst.kind,t.inst.preset).label)+'</span>')+
        irow('Klank',instPick(t,'data-ti="ipick"'))+
        irow('MIDI-uit','<input type="checkbox" data-ti="mo"'+(t.midiOut.on?' checked':'')+'>')+irow('MIDI-kanaal','<input type="number" min="1" max="16" value="'+t.midiOut.ch+'" data-ti="moch">');
      else if(t.type==='bus') h+=irow('Type','<span class="v">Track stack · '+P.tracks.filter(function(c){ return c.out===t.id; }).length+' sporen</span>');
      else h+=irow('Ingang','<span class="v">'+(recPair?'3 + 4 (Nord)':'1 + 2 (RD-8)')+'</span>');
      if(t.type!=='bus'){ var buses=P.tracks.filter(function(x){ return x.type==='bus'; }); h+=irow('Uitgang','<select data-tiout="1">'+opts([['','Stereo Out']].concat(buses.map(function(b){ return [b.id,b.name]; })),t.out||'')+'</select>'); }
      h+='<div class="swatches" style="flex-wrap:wrap">'+COLORS.map(function(c){ return '<button data-col="'+c+'" style="background:'+c+';width:18px;height:18px;min-height:18px" class="'+(t.color===c?'on':'')+'" aria-label="Kleur"></button>'; }).join('')+'</div>';
    } else h+='<p class="note" style="margin:2px 0">Klik op een spoornaam.</p>';
    h+='</div></div>';
    h+='<div class="isec'+(ISEC.strip?' closed':'')+'" data-isec="strip"><h5>Kanaalstrips</h5><div class="ib-body"><div class="istrips">'+(t?stripHTML(t,true):'')+masterHTML()+'</div></div></div>';
    $('sInsp').innerHTML=h; paintStrips($('sInsp'));
  }
  function onInspChange(e){
    var d=e.target.dataset, v=e.target.value, t=selTrack(), l=selList();
    if(d.tiout){ pushUndo(); t.out=v||undefined; if(!v) delete t.out; changed(); return; }
    if(d.riw){ var rr=selRegion(); if(!rr) return; pushUndo(); if(d.riw==='warp'){ rr.warp=v; if(!rr.srcBpm) rr.srcBpm=P.bpm; }
      else { var nb=Math.max(40,Math.min(220,+v||P.bpm)), ob=rr.srcBpm||P.bpm; if(rr.warp&&rr.warp!=='off') rr.len=rr.len*ob/nb; rr.srcBpm=nb; } changed(); return; }
    if(d.ri){ var same=l.filter(function(x){ return x.t.type===t.type; }); if(!same.length) return; pushUndo();
      same.forEach(function(x){ var r=x.r;
        if(d.ri==='muted') r.muted=e.target.checked;
        else if(d.ri==='loopLen'){ r.loopLen=+v; r.notes=r.notes.filter(function(n){ return n.t<r.loopLen; }); }
        else if(d.ri==='gaindb') r.gain=Math.pow(10,(+v||0)/20);
        else if(d.ri==='offset') r.offset=Math.max(0,+v||0);
        else r[d.ri]=+v||0; });
      changed(false); return; }
    if(d.ti){ pushUndo();
      if(d.ti==='name') t.name=v||t.name;
      if(d.ti==='kind'){ var pre=Object.keys(SE.PRESETS[v])[0]; t.inst={kind:v,preset:pre,params:clone(SE.PRESETS[v][pre])}; }
      if(d.ti==='preset'){ t.inst.preset=v; t.inst.params=clone(SE.PRESETS[t.inst.kind][v]); }
      if(d.ti==='ipick'){ setInst(t,v); changed(); SE.preview(P,t,isDrum(t.inst.kind)?36:60+P.key); return; }
      if(d.ti==='mo') t.midiOut.on=e.target.checked;
      if(d.ti==='moch') t.midiOut.ch=Math.max(1,Math.min(16,+v||1));
      changed(); }
  }

  async function detectBpm(){ var r=selRegion(); if(!r||!BUF[r.bufId]) return; toast('Tempo meten …');
    try{ var A=await DSP.analyze([{buffer:BUF[r.bufId],name:r.name||'audio'}]); var bpm=Math.round(A.bpm*100)/100; pushUndo(); var ob=r.srcBpm||P.bpm; r.warp=r.warp&&r.warp!=='off'?r.warp:'tempo'; r.len=r.len*ob/bpm; r.srcBpm=bpm; changed(); toast('Gemeten: '+bpm+' BPM · de regio volgt nu het projecttempo'); }
    catch(e){ toast('Tempo meten lukte niet voor deze regio.'); } }

  // ---- menubalk (Wijzig, Functies, Spoor, Weergave) ----
  function menuItems(m){
    if(m==='edit') return [{l:'Ongedaan maken',k:'Cmd+Z',f:undo},{l:'Opnieuw',k:'⇧Cmd+Z',f:redo},'-',{l:'Knippen',k:'Cmd+X',f:cutSelected},{l:'Kopiëren',k:'Cmd+C',f:copySelected},{l:'Plakken',k:'Cmd+V',f:function(){ pasteAt(snapBeat(playhead)); }},{l:'Dupliceren',k:'Cmd+D',f:function(){ dupSelected(1); }},{l:'Verwijderen',k:'Delete',f:delSelected},'-',
      {l:'Alles selecteren',k:'Cmd+A',f:selectAll},{l:'Alles na de afspeelkop selecteren',k:'⇧F',f:selectAfter},'-',{l:'Knip op afspeelkop',k:'Cmd+T',f:function(){ splitAt(playhead); }},{l:'Dempen aan/uit',k:'M',f:muteSelected},{l:'Verschuif naar links',k:'Alt+←',f:function(){ nudge(-1); }},{l:'Verschuif naar rechts',k:'Alt+→',f:function(){ nudge(1); }}];
    if(m==='func') return [{l:'Regio\u2019s samenvoegen',k:'Cmd+J',f:joinSelected},{l:'Maak uniek (loop uitschrijven)',f:function(){ selList().filter(function(x){ return x.t.type==='inst'; }).forEach(function(x){ unloop(x.t,x.r); }); }},
      {l:'Kwantiseer vast (1/16)',f:function(){ var l=selList().filter(function(x){ return x.r.notes; }); if(!l.length) return; pushUndo(); l.forEach(function(x){ x.r.notes.forEach(function(n){ n.t=Math.round(n.t*4)/4; }); }); changed(false); }},
      {l:'Transponeer …',f:async function(){ var v=await ask('Transponeer de gekozen regio\u2019s (halve tonen, bijv. 7 of -12)','12'); if(v==null) return; var n=parseInt(v,10)||0, l=selList().filter(function(x){ return x.r.notes; }); if(!l.length) return; pushUndo(); l.forEach(function(x){ x.r.notes.forEach(function(q){ q.n=Math.max(0,Math.min(127,q.n+n)); }); }); changed(false); }},
      {l:'Herhaal 4×',f:function(){ dupSelected(4); }},{l:'Cycle op selectie',k:'Cmd+U',f:cycleToSel},{l:'Bounce selectie naar audio',f:bounceSel},'-',
      {l:'Mastering Assistant …',k:'⇧M',f:function(){ openWin('__master','ma'); }},
      {l:'✦ AI-producer …',k:'⇧A',f:function(){ tab='ai'; UI.ed=true; renderPane(); applyLayout(); }},
      {l:'Marker op afspeelkop',f:addMarker},{l:'Maak volledig arrangement',f:makeArrangement},{l:'Instant band (Groove Partner)',f:function(){ tab='gp'; UI.ed=true; renderPane(); applyLayout(); }}];
    if(m==='track') return [{l:'Nieuw spoor …',k:'⌥Cmd+N',f:openAddTrack},{l:'Maak track stack van gekozen sporen',k:'⇧Cmd+D',f:makeStack},{l:'Nieuwe bus (aux)',f:function(){ pushUndo(); var b=makeTrack('bus','Bus '+(P.tracks.filter(function(x){ return x.type==='bus'; }).length+1)); P.tracks.push(b); setSel(b.id,null); changed(); toast('Bus gemaakt · kies hem bij een spoor als Uitgang in de Inspector'); }},{l:'Dupliceer spoor',f:function(){ var t=selTrack(); if(t) dupTrack(t); }},{l:'Verwijder spoor',f:async function(){ var t=selTrack(); if(t && await sure('Spoor "'+t.name+'" verwijderen?')){ pushUndo(); P.tracks=P.tracks.filter(function(x){ return x!==t; }); setSel(null,null); changed(); } }},'-',
      {l:'Automatisering tonen/verbergen',k:'A',f:function(){ var t=selTrack(); if(t){ t.showAuto=!t.showAuto; render(true); save(); } }},{l:'Bounce spoor naar audio',f:function(){ var t=selTrack(); if(t&&t.type==='inst') trackMenu(t).find(function(x){ return x.l&&/Bounce/.test(x.l); }).f(); }},'-',
      {l:'Alle solo\u2019s uit',f:function(){ P.tracks.forEach(function(t){ t.solo=false; }); changed(false); }},{l:'Alle dempingen uit',f:function(){ P.tracks.forEach(function(t){ t.mute=false; }); changed(false); }}];
    return [{l:(LIB.open?'✓ ':'')+'Bibliotheek',k:'Y',f:function(){ LIB.open=!LIB.open; renderLib(); }},{l:(UI.insp?'✓ ':'')+'Inspector',k:'I',f:function(){ UI.insp=!UI.insp; applyLayout(); saveUI(); }},{l:(UI.ed&&tab!=='mixer'?'✓ ':'')+'Editor',k:'E',f:function(){ toggleBottom('editor'); }},{l:(UI.ed&&tab==='mixer'?'✓ ':'')+'Mixer',k:'X',f:function(){ toggleBottom('mixer'); }},{l:(follow?'✓ ':'')+'Afspeelkop volgen',f:function(){ $('sFollow').click(); }},'-',
      {l:'Inzoomen',k:'Cmd+→',f:function(){ zoomBy(1.25); }},{l:'Uitzoomen',k:'Cmd+←',f:function(){ zoomBy(0.8); }},{l:'Alles passend tonen',k:'Z',f:zoomFit},{l:'Sporen hoger',k:'Cmd+↓',f:function(){ thBy(10); }},{l:'Sporen lager',k:'Cmd+↑',f:function(){ thBy(-10); }},'-',
      {l:(pianoOn?'✓ ':'')+'Toetsenbord-piano',f:function(){ $('sPiano').click(); }},{l:'Sneltoetsen',k:'?',f:function(){ $('sHelp').hidden=false; }}];
  }
  var MT={};
  function makeStack(){ var ids=Object.assign({},MT); selList().forEach(function(x){ ids[x.t.id]=1; }); if(sel.track) ids[sel.track]=1; MT={}; var list=P.tracks.filter(function(t){ return ids[t.id] && t.type!=='bus'; });
    if(!list.length){ toast('Kies eerst een of meer sporen (klik op een spoor, Shift-klik regio’s op andere sporen).'); return; } pushUndo();
    var b=makeTrack('bus',list.length>1?'Stack':list[0].name+' stack'); var first=P.tracks.indexOf(list[0]); P.tracks=P.tracks.filter(function(t){ return list.indexOf(t)<0; }); first=Math.min(first,P.tracks.length);
    P.tracks.splice(first,0,b); list.forEach(function(t,i){ t.out=b.id; P.tracks.splice(first+1+i,0,t); }); setSel(b.id,null); changed(); toast('Track stack met '+list.length+' spo'+(list.length===1?'or':'ren')+' · klap in met ▾'); }
  function cutSelected(){ if(!selList().length) return; copySelected(); delSelected(); }
  function selectAfter(){ sel.many={}; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ if(r.start>=playhead-1e-6){ sel.many[r.id]=1; sel.region=r.id; sel.track=t.id; } }); }); renderLanes(); renderHeads(); renderPane(); }
  function nudge(dir){ var l=selList(); if(!l.length) return; var st=P.snap||1; if(l.some(function(x){ return x.r.start+dir*st<0; })) return; pushUndo(); l.forEach(function(x){ x.r.start+=dir*st; }); changed(false); }
  function cycleToSel(){ var l=selList(); if(!l.length){ toast('Kies eerst een of meer regio\u2019s.'); return; } var a=Math.min.apply(null,l.map(function(x){ return x.r.start; })), b=Math.max.apply(null,l.map(function(x){ return x.r.start+x.r.len; }));
    pushUndo(); P.loop={on:true,start:Math.floor(a/4),end:Math.max(Math.floor(a/4)+1,Math.ceil(b/4))}; playhead=P.loop.start*4; changed(); }
  function joinSelected(){ var l=selList().filter(function(x){ return x.t.type==='inst'; }); var byT={}; l.forEach(function(x){ (byT[x.t.id]=byT[x.t.id]||[]).push(x.r); });
    var ids=Object.keys(byT).filter(function(k){ return byT[k].length>1; }); if(!ids.length){ toast('Kies twee of meer MIDI-regio\u2019s op hetzelfde spoor.'); return; } pushUndo(); sel.many={};
    ids.forEach(function(id){ var t=T(id), rs=byT[id], a=Math.min.apply(null,rs.map(function(r){ return r.start; })), e=Math.max.apply(null,rs.map(function(r){ return r.start+r.len; })), notes=[];
      rs.forEach(function(r){ if(r.muted) return; regionNotesLocal(r).forEach(function(n){ notes.push({t:n.b-a, d:n.d, n:n.n, v:n.v}); }); });
      var nr={id:uid(), start:a, len:e-a, loopLen:e-a, notes:notes, name:rs[0].name}; t.regions=t.regions.filter(function(r){ return rs.indexOf(r)<0; }); t.regions.push(nr); sel.many[nr.id]=1; sel.region=nr.id; sel.track=t.id; });
    changed(false); toast('Samengevoegd'); }
  function bounceSel(){ var l=selList(); if(!l.length) return; var t=l[0].t; if(t.type!=='inst'){ toast('Kies een MIDI-regio om te bouncen.'); return; } var rs=l.filter(function(x){ return x.t===t; }).map(function(x){ return x.r; });
    bounce(t,Math.min.apply(null,rs.map(function(r){ return r.start; })),Math.max.apply(null,rs.map(function(r){ return r.start+r.len; })),rs[0].name); }
  function zoomBy(f){ var sc=$('sArr'), mid=(sc.scrollLeft+sc.clientWidth/2-HW)/ppb; ppb=Math.max(4,Math.min(120,ppb*f)); $('sZoom').value=ppb; render(true); sc.scrollLeft=Math.max(0,mid*ppb+HW-sc.clientWidth/2); }
  function zoomFit(){ var end=Math.max(16,songEnd()+4); ppb=Math.max(4,Math.min(120,($('sArr').clientWidth-HW-30)/end)); $('sZoom').value=ppb; render(true); $('sArr').scrollLeft=0; }
  function thBy(d){ P.trackH=Math.max(36,Math.min(140,(P.trackH||62)+d)); applyTH(); }
  function moveBar(dir){ var b=Math.floor(playhead/4+1e-6)*4; playhead=Math.max(0,dir<0?(Math.abs(playhead-b)<1e-3?b-4:b):b+4); if(SE.isPlaying()){ stop(); play(); } drawPlayhead(true); }

  // =================== fase 3: akkoordspoor, Chord ID, Session Players, Mastering Assistant ===================
  var Q_IV={'':[0,4,7],'m':[0,3,7],'7':[0,4,7,10],'m7':[0,3,7,10],'maj7':[0,4,7,11],'m9':[0,3,7,10,14],'maj9':[0,4,7,11,14],'sus4':[0,5,7],'dim':[0,3,6]};
  function chordMap(){ return P.ctr=P.ctr||{}; }
  function chordAtBar(b){ var m=chordMap(), best=null, bb=-1; Object.keys(m).forEach(function(k){ var n=+k; if(n<=b && n>bb && m[k]){ bb=n; best=m[k]; } }); return best; }
  function chordInfoOf(c){ if(!c) return null; var iv=Q_IV[c.q]||[0,4,7]; return {root:c.root, pcs:iv.map(function(x){ return (c.root+x)%12; }), name:c.name}; }
  function diatonic(){ var iv=SCALES[P.scale].iv, out=[]; for(var d=0;d<7;d++){ var r=(P.key+iv[d])%12, third=(iv[(d+2)%7]-iv[d]+12)%12, fifth=(iv[(d+4)%7]-iv[d]+12)%12, sev=(iv[(d+6)%7]-iv[d]+12)%12;
      var q=third===3?(fifth===6?'dim':'m'):''; var q7=q==='dim'?'dim':q==='m'?'m7':(sev===11?'maj7':'7'); out.push({root:r,q:q,name:NAMES[r]+q},{root:r,q:q7,name:NAMES[r]+q7}); } return out; }
  function renderChordLane(){
    var el=$('sChord'); if(!el) return; var m=chordMap(), bars=P.bars||32, h='';
    for(var b=0;b<bars;b++){ var c=m[b]; if(c) h+='<span class="cchip" data-cb="'+b+'" style="left:'+(b*4*ppb)+'px">'+esc(c.name)+'</span>'; }
    el.style.width=(bars*4*ppb)+'px'; el.style.setProperty('--ppb',ppb+'px'); el.innerHTML=h+'<i class="chint">'+(Object.keys(m).length?'':'Akkoordspoor · klik op een maat voor een akkoord, of ⋯ voor Chord ID uit je Nord-opname')+'</i>';
  }
  function chordBarMenu(b){ var it=['Maat '+(b+1)+' · akkoord'];
    diatonic().forEach(function(c){ it.push({l:c.name, f:function(){ pushUndo(); chordMap()[b]=c; changed(); }}); });
    it.push('-',{l:'Geen akkoord hier', f:function(){ pushUndo(); delete chordMap()[b]; changed(); }});
    return it; }
  function chordHeadMenu(){ return ['Akkoordspoor',
    {l:'Chord ID: akkoorden uit gekozen audioregio', f:function(){ var r=selRegion(), t=selTrack(); if(!r||!t||t.type!=='audio'){ toast('Kies eerst een audioregio, bijvoorbeeld je Nord-opname.'); return; } chordId([{t:t,r:r}]); }},
    {l:'Chord ID: uit alle audiosporen', f:function(){ var l=[]; P.tracks.forEach(function(t){ if(t.type==='audio' && !/drum|rd-?8|beat|kick/i.test(t.name)) t.regions.forEach(function(r){ if(!r.muted) l.push({t:t,r:r}); }); }); if(!l.length){ toast('Geen audioregio\u2019s gevonden (drumsporen sla ik over).'); return; } chordId(l); }},
    {l:'Akkoorden uit de Groove Partner-progressie', f:function(){ var o=P.gpLast||gpDefaults('stabs'); var p=REC.buildPart(Object.assign({},o,{role:'stabs',bars:8,key:P.key,scale:P.scale})); pushUndo(); var m=chordMap(), end=Math.max(8,Math.ceil(songEnd()/4));
      for(var b=0;b<end;b++){ var c=p.chords[b%p.chords.length]; var q=''; var nm=c.name.replace(NAMES[c.root],''); q=/^m7|^m9/.test(nm)?'m7':/^m/.test(nm)?'m':/maj/.test(nm)?'maj7':/7|9/.test(nm)?'7':''; m[b]={root:c.root,q:q,name:NAMES[c.root]+q}; } changed(); toast('Akkoordspoor gevuld met de progressie'); }},
    {l:'＋ Session Players (drums, bas, keys) op het akkoordspoor', f:addPlayerBand},
    '-',{l:'Wis akkoordspoor', danger:1, f:function(){ pushUndo(); P.ctr={}; changed(); }}]; }
  async function chordId(list){
    toast('Chord ID: akkoorden herkennen …'); var n=0; pushUndo(); var m=chordMap();
    for(var i=0;i<list.length;i++){ var r=list[i].r, b=BUF[r.bufId]; if(!b) continue; var sps=srcSpb(r), bars=Math.max(1,Math.floor(r.len/4+0.01));
      try{ var res=await DSP.chordTrack(b,r.offset||0,4*sps,bars,P.key,P.scale); var sb=Math.floor(r.start/4), prev=null;
        res.chords.forEach(function(c,k){ if(!c) return; var nm=NAMES[c.root]+c.q; if(prev!==nm){ m[sb+k]={root:c.root,q:c.q,name:nm}; n++; } prev=nm; }); }catch(e){ console.warn(e); } }
    changed(); toast(n?'Chord ID: '+n+' akkoordwissels herkend · Session Players volgen deze akkoorden':'Geen duidelijke akkoorden gevonden in deze audio.'); }

  // ---- Session Players (zoals de AI Session Players in Logic 12) ----
  var PL_ROLE={drums:'Drummer',perc:'Percussionist',bass:'Bassist',stabs:'Keyboardspeler',pad:'Padspeler',arp:'Arpeggiator',lead:'Leadspeler'};
  function playerChords(r){ var sb=Math.floor(r.start/4), bars=Math.max(1,Math.round(r.len/4)), has=false, out=[];
    for(var i=0;i<bars;i++){ var c=chordAtBar(sb+i); if(c) has=true; out.push(chordInfoOf(c)); } return has?out:null; }
  function genPlayer(t,r){ var pl=r.player, bars=Math.max(1,Math.min(64,Math.round(r.len/4))), o=gpDefaults(pl.role);
    Object.assign(o,{style:pl.style, variant:pl.variant, bars:bars, energy:1+Math.round(pl.en*4), evo:Math.round(pl.cx*70), fill:pl.fills<0.15?0:pl.fills<0.5?8:pl.fills<0.85?4:2, vel:Math.round(72+pl.en*45), swing:STYLES[pl.style].swing, key:P.key, scale:P.scale, prog:(P.gpLast&&P.gpLast.prog)||1});
    if(pl.role==='perc') o.ch=10; if(pl.follow!==false) o.chordList=playerChords(r);
    var p=REC.buildPart(o); r.notes=p.notes.map(function(n){ return {t:n.t/PPQ, d:n.d/PPQ, n:n.n, v:n.v}; }); r.loopLen=p.beats; r.phase=0;
    r.name=PL_ROLE[pl.role]+' · '+(STYLES[pl.style].label.split('·').pop().trim()); }
  function playerSig(r){ return JSON.stringify([r.player,r.len,r.start,P.key,P.scale,r.player.follow!==false?playerChords(r):0]); }
  function syncPlayers(){ if(!P) return; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ if(!r.player) return; var sg=playerSig(r); if(r._sig!==sg){ genPlayer(t,r); r._sig=sg; } }); }); }
  function addPlayer(t,startB,len){ if(!t||t.type!=='inst'){ toast('Session Players werken op instrumentsporen.'); return null; } var role=roleOf(t); if(role==='audio') role=isDrum(t.inst.kind)?'drums':'bass';
    var r={id:uid(), start:startB, len:len||32, loopLen:len||32, notes:[], player:{role:role, style:P.gpStyle||'deep', cx:0.45, en:0.55, fills:0.5, follow:true, variant:1}};
    t.regions.push(r); genPlayer(t,r); r._sig=playerSig(r); return r; }
  function addPlayerBand(){ var end=Math.max(8,Math.ceil(songEnd()/4), Math.max.apply(null,Object.keys(chordMap()).map(Number).concat([0]))+1); pushUndo(); var first=null;
    [['drums','drums','909 (RD-8)','Drummer'],['bass','bass','Analoge bas','Bassist'],['stabs','keys','Housepiano','Keys']].forEach(function(x){ var t=makeTrack('inst','Session '+x[3],x[1],x[2]); P.tracks.push(t); var r=addPlayer(t,0,end*4); r.player.role=x[0]; genPlayer(t,r); r._sig=playerSig(r); if(!first) first={t:t,r:r}; });
    setSel(first.t.id,first.r.id); tab='editor'; UI.ed=true; changed(); applyLayout(); toast('3 Session Players spelen mee op je akkoordspoor · stel ze bij met het XY-vlak'); }
  function playerHTML(t,r){ var pl=r.player, ch=[]; var sb=Math.floor(r.start/4); for(var i=0;i<Math.min(16,Math.round(r.len/4));i++){ var c=chordAtBar(sb+i); ch.push(c?c.name:'·'); }
    return '<div class="pl"><div class="plxy" id="sXY"><i class="gx"></i><i class="gy"></i><span class="c1">Eenvoudig</span><span class="c2">Complex</span><span class="c3">Luid</span><span class="c4">Zacht</span><b class="dot" style="left:'+(pl.cx*100)+'%;top:'+((1-pl.en)*100)+'%"></b></div>'+
      '<div class="plc"><h3>'+esc(PL_ROLE[pl.role])+' <small>Session Player</small></h3>'+
      '<label>Karakter<select data-plk="style">'+STYLE_KEYS.map(function(k){ return '<option value="'+k+'"'+(k===pl.style?' selected':'')+'>'+esc(STYLES[k].label)+'</option>'; }).join('')+'</select></label>'+
      '<label>Rol<select data-plk="role">'+Object.keys(PL_ROLE).map(function(k){ return '<option value="'+k+'"'+(k===pl.role?' selected':'')+'>'+PL_ROLE[k]+'</option>'; }).join('')+'</select></label>'+
      '<label>Fills<input type="range" min="0" max="1" step="0.01" value="'+pl.fills+'" data-plk="fills"></label>'+
      '<label class="ck"><input type="checkbox" data-plk="follow"'+(pl.follow!==false?' checked':'')+'> Volg het akkoordspoor</label>'+
      '<div class="acts"><button data-plv="-1">◀ Vorige variant</button><button data-plv="1">Volgende variant ▶</button><button data-plconv="1" title="Zet om naar een gewone MIDI-regio om noten zelf te bewerken">Zet om naar MIDI-regio</button></div>'+
      '<p class="note">Speelt: '+esc(ch.join(' · '))+(Object.keys(chordMap()).length?'':' (geen akkoordspoor · gebruikt de stijl-progressie)')+'</p>'+
      '<p class="note">Sleep de stip: links/rechts = eenvoudig ↔ complex, onder/boven = zacht ↔ luid. De partij volgt automatisch als je akkoorden, lengte of toonsoort verandert.</p></div></div>'; }
  var xyDrag=null;
  function onXY(e,end){ var el=$('sXY'); if(!el) return; var rc=el.getBoundingClientRect(), r=selRegion(); if(!r||!r.player) return;
    r.player.cx=Math.max(0,Math.min(1,(e.clientX-rc.left)/rc.width)); r.player.en=Math.max(0,Math.min(1,1-(e.clientY-rc.top)/rc.height));
    var d=el.querySelector('.dot'); d.style.left=(r.player.cx*100)+'%'; d.style.top=((1-r.player.en)*100)+'%'; if(end) changed(false); }

  // ---- Mastering Assistant ----
  var MA_CHAR={clean:['Clean',-10,0.3],warm:['Warm',-10,0.4],punch:['Punch',-8,0.55],transparent:['Transparant',-14,0.2]};
  function maHTML(){ var M=P.mst=P.mst||{}, MA=M.ma=M.ma||{char:'clean', target:-10, eq:[0,0,0,0], width:1, on:false, match:false};
    var kn2=function(i,l){ return '<div class="wk">'+knobHTML('ma'+i,{label:l,min:-6,max:6,def:0,get:function(){ return MA.eq[i]||0; },set:function(v){ MA.eq[i]=Math.round(v*10)/10; },fmt:function(v){ return (v>0?'+':'')+v.toFixed(1)+' dB'; }},'big')+'<span>'+l+'</span></div>'; };
    return '<div class="ma"><div class="macts"><button class="primary" data-maan="1">'+(MA.base!=null?'Opnieuw analyseren':'Analyseer mix')+'</button><span class="segb">'+Object.keys(MA_CHAR).map(function(k){ return '<button data-machar="'+k+'" class="'+(MA.char===k?'on':'')+'">'+MA_CHAR[k][0]+'</button>'; }).join('')+'</span></div>'+
      '<div class="macts"><label class="ck"><input type="checkbox" data-maon'+(MA.on?' checked':'')+'> Aan (A/B)</label><label class="ck"><input type="checkbox" data-mamatch'+(MA.match?' checked':'')+' title="Zet het gemasterde signaal op dezelfde luidheid als het origineel, zodat je eerlijk vergelijkt"> Loudness-compensatie</label>'+
      '<label class="ck">Doel <select data-matgt>'+[[-14,'-14 LUFS · streaming'],[-11,'-11 LUFS'],[-10,'-10 LUFS · allround'],[-9,'-9 LUFS · club'],[-8,'-8 LUFS · punch'],[-7,'-7 LUFS · luid']].map(function(x){ return '<option value="'+x[0]+'"'+(MA.target===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label></div>'+
      '<div class="pwb">'+kn2(0,'Laag')+kn2(1,'Modder')+kn2(2,'Presence')+kn2(3,'Lucht')+'<div class="wk">'+knobHTML('maw',{label:'Breedte',min:0.6,max:1.6,def:1,get:function(){ return MA.width||1; },set:function(v){ MA.width=Math.round(v*100)/100; },fmt:function(v){ return Math.round(v*100)+'%'; }},'big')+'<span>Breedte</span></div></div>'+
      '<p class="mares">'+(MA.base!=null?'Voor: <b>'+MA.base.toFixed(1)+' LUFS</b> → na: <b>'+MA.result.toFixed(1)+' LUFS</b> · piek '+MA.peak.toFixed(1)+' dBFS · breedte '+Math.round((MA.width||1)*100)+'%':'Klik op Analyseer mix. De assistent luistert naar je hele mix, vergelijkt de klankbalans met een house/techno-doelcurve en stelt EQ, breedte, compressie en luidheid in.')+'</p></div>'; }
  function maTarget(f){ return f<150?-5.5*Math.log2(150/1000)+2*Math.log2(150/f):-5.5*Math.log2(f/1000); }
  function maDraw(cv){ var MA=(P.mst||{}).ma, W=cv.clientWidth||400, H=cv.clientHeight||120, d=devicePixelRatio||1; cv.width=W*d; cv.height=H*d; var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.fillStyle='#0f1214'; g.fillRect(0,0,W,H);
    var X=function(f){ return Math.log(f/25)/Math.log(18000/25)*W; }; g.fillStyle='#3a4450'; g.font='9px Inter Tight,sans-serif'; [50,100,250,500,1000,2500,5000,10000].forEach(function(f){ g.fillRect(X(f),0,1,H); g.fillText(f>=1000?(f/1000)+'k':f,X(f)+2,H-3); });
    if(!MA||!MA.spec){ g.fillStyle='#6d6d74'; g.fillText('Nog geen analyse',10,18); return; }
    var sp=MA.spec, mean=0, n=0; sp.bands.forEach(function(f,i){ if(f>=200&&f<=5000){ mean+=sp.db[i]-maTarget(f); n++; } }); mean/=n;
    var Y=function(db){ return H/2-db*4; };
    g.setLineDash([4,4]); g.strokeStyle='#e8bf3e'; g.beginPath(); sp.bands.forEach(function(f,i){ var y=Y(maTarget(f)); i?g.lineTo(X(f),y):g.moveTo(X(f),y); }); g.stroke(); g.setLineDash([]);
    g.strokeStyle='#9b9ba2'; g.lineWidth=1.5; g.beginPath(); sp.bands.forEach(function(f,i){ var y=Y(sp.db[i]-mean); i?g.lineTo(X(f),y):g.moveTo(X(f),y); }); g.stroke();
    var eq=MA.eq||[0,0,0,0]; g.strokeStyle='#6fb1ff'; g.lineWidth=2; g.beginPath(); for(var x=0;x<=W;x+=2){ var f=25*Math.pow(18000/25,x/W), db=eq[0]/(1+Math.pow(f/90,2))+eq[1]*Math.exp(-Math.pow(Math.log2(f/280),2)/1.2)+eq[2]*Math.exp(-Math.pow(Math.log2(f/3200),2)/1.5)+eq[3]/(1+Math.pow(11000/f,2)); var y=H/2-db*6; x?g.lineTo(x,y):g.moveTo(x,y); } g.stroke();
    g.fillStyle='#9b9ba2'; g.fillText('grijs = jouw mix · geel = doelcurve · blauw = EQ van de assistent',10,14); }
  async function maAnalyze(){
    var end=Math.ceil(songEnd()/4)*4; if(!end){ toast('Er is nog niets om te masteren.'); return; } stop(); ensureWarps();
    var M=P.mst=P.mst||{}, MA=M.ma=M.ma||{char:'clean',target:-10,eq:[0,0,0,0],width:1}, prevOn=MA.on; MA.on=false;
    toast('Mastering Assistant: mix renderen …'); var full=await SE.render(P,0,end,BUF,function(x){ toast('Mastering Assistant: luisteren … '+Math.round(x*100)+'%'); });
    var sp=SE.spectrum(full), L0=await SE.loudness(full); MA.spec=sp;
    var sr=full.sampleRate, bs=Math.round(4*60/P.bpm*sr), dd=full.getChannelData(0), best=0, bb=0; for(var b=0;b*bs<dd.length-bs;b++){ var m=0; for(var i=b*bs;i<(b+1)*bs;i+=16) m+=dd[i]*dd[i]; if(m>best){ best=m; bb=b; } }
    var ex0=Math.max(0,Math.min(bb-4,end/4-16))*4, ex1=Math.min(end,ex0+64);
    var ch=MA_CHAR[MA.char||'clean'], mean=0, n=0; sp.bands.forEach(function(f,i){ if(f>=200&&f<=5000){ mean+=sp.db[i]-maTarget(f); n++; } }); mean/=n;
    var dev=function(lo,hi){ var s=0,k=0; sp.bands.forEach(function(f,i){ if(f>=lo&&f<=hi){ s+=sp.db[i]-mean-maTarget(f); k++; } }); return k?s/k:0; };
    var adj={clean:[0,0,0,0],warm:[0.5,0.6,-0.5,-0.8],punch:[1,-0.5,0.8,0.3],transparent:[0,0,0,0]}[MA.char||'clean'], sc=MA.char==='transparent'?0.3:0.55;
    MA.eq=[[30,120],[200,400],[2000,5000],[8000,16000]].map(function(r,i){ return Math.round((Math.max(-3,Math.min(3,-dev(r[0],r[1])*sc*0.8))+adj[i])*10)/10; });
    MA.width=MA.char==='transparent'?1:(sp.width<0.12?1.2:sp.width>0.6?0.92:1.06); MA.comp=ch[2]; if(MA.target==null) MA.target=ch[1];
    MA.on=false; var exOff=await SE.loudness(await SE.render(P,ex0,ex1,BUF)); MA.on=true; MA.drive=Math.max(-12,Math.min(14,MA.target-L0.lufs));
    for(var it=0;it<3;it++){ toast('Mastering Assistant: luidheid afstellen ('+(it+1)+'/3) …'); var Le=await SE.loudness(await SE.render(P,ex0,ex1,BUF)); var est=L0.lufs+(Le.lufs-exOff.lufs); MA.drive=Math.max(-12,Math.min(16,MA.drive+(MA.target-est)*0.9)); MA.peak=Le.peak; MA.result=est; }
    var Lf=await SE.loudness(await SE.render(P,ex0,ex1,BUF)); MA.result=L0.lufs+(Lf.lufs-exOff.lufs); MA.peak=Lf.peak; MA.base=L0.lufs; MA.gainDiff=MA.base-MA.result; MA.on=true;
    changed(); renderWins(); toast('Mastering Assistant klaar: '+MA.base.toFixed(1)+' → '+MA.result.toFixed(1)+' LUFS · zet "Aan" uit en aan om te vergelijken'); }

  // =================== hardware-apparaten (zoals Logic-plug-ins en Ableton-devices) ===================
  function dev(title,body,o){ o=o||{}; return '<section class="dev'+(o.cls?' '+o.cls:'')+'" style="'+(o.c?'--dc:'+o.c+';':'')+(o.w?'min-width:'+o.w+'px;':'')+'"><header>'+(o.led||'')+'<b>'+title+'</b>'+(o.sub?'<small>'+o.sub+'</small>':'')+'<span class="hr">'+(o.right||'')+'</span></header><div class="dbody">'+body+'</div></section>'; }
  function sec(title,body,cls){ return '<div class="sec'+(cls?' '+cls:'')+'"><h6>'+title+'</h6><div class="srw">'+body+'</div></div>'; }
  function K(id,label,obj,key,min,max,def,fmt){ return '<div class="wk">'+knobHTML(id,{label:label,min:min,max:max,def:def,get:function(){ return obj[key]==null?def:obj[key]; },set:function(v){ obj[key]=v; },fmt:fmt})+'<span class="kl">'+label+'</span><span class="kv">'+fmt(obj[key]==null?def:obj[key])+'</span></div>'; }
  function KL(id,label,obj,key,lo,hi,def){ var L=Math.log(hi/lo), f=fmtU('Hz'); return '<div class="wk">'+knobHTML(id,{label:label,min:0,max:1,def:Math.log(def/lo)/L,get:function(){ return Math.log((obj[key]||def)/lo)/L; },set:function(v){ obj[key]=Math.round(lo*Math.exp(v*L)); },fmt:function(v){ return f(lo*Math.exp(v*L)); }})+'<span class="kl">'+label+'</span><span class="kv">'+f(obj[key]||def)+'</span></div>'; }
  function HS(path,opts,cur){ return '<div class="hsel">'+opts.map(function(o){ return '<button data-hs="'+path+'" data-v="'+esc(String(o[0]))+'" class="'+(String(cur)===String(o[0])?'on':'')+'"'+(o[2]?' title="'+esc(o[2])+'"':'')+'>'+o[1]+'</button>'; }).join('')+'</div>'; }
  function LED(attr,on,label){ return '<label class="ledck"><input type="checkbox" '+attr+(on?' checked':'')+'><i></i>'+(label?'<span>'+label+'</span>':'')+'</label>'; }
  function LCD(main,sub){ return '<div class="dlcd"><small>'+sub+'</small><b>'+main+'</b></div>'; }
  var sms=function(v){ return v.toFixed(v<0.1?3:2)+' s'; }, pct1=fmtU('%'), num1=function(v){ return (+v).toFixed(1); }, ct=function(v){ return Math.round(v)+' ct'; }, st=function(v){ return (v>0?'+':'')+Math.round(v)+' st'; };
  function setPath(obj,path,v){ var ks=path.split('.'), o=obj; for(var i=0;i<ks.length-1;i++){ if(o[ks[i]]==null) o[ks[i]]=/^\d+$/.test(ks[i+1])?[]:{}; o=o[ks[i]]; } o[ks[ks.length-1]]=v; }
  function paintDevs(){ document.querySelectorAll('[data-dcv]').forEach(function(cv){ var t=selTrack(); if(!t) return; var k=cv.dataset.dcv, W=cv.clientWidth||160, H=cv.clientHeight||60, d=devicePixelRatio||1; cv.width=W*d; cv.height=H*d; var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0);
      g.fillStyle='#0b0f12'; g.fillRect(0,0,W,H); g.strokeStyle='#1c252c'; for(var x=0;x<W;x+=W/6){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); }
      g.strokeStyle='#ffb347'; g.lineWidth=2; g.shadowColor='#ffb34788'; g.shadowBlur=6; g.beginPath();
      if(k==='eq'){ g.shadowBlur=0; eqDraw(cv,t.ins); return; }
      if(k==='adsr'){ var ip=t.inst.params, a=ip.att||0.005, dc=ip.dec||0.2, rl=ip.rel||0.1, su=ip.sus==null?1:ip.sus, tot=a+dc+0.5+rl; var X=function(tt){ return 4+tt/tot*(W-8); }, Y=function(v){ return H-4-v*(H-10); };
        g.moveTo(X(0),Y(0)); g.lineTo(X(a),Y(1)); g.lineTo(X(a+dc),Y(su)); g.lineTo(X(a+dc+0.5),Y(su)); g.lineTo(X(tot),Y(0)); }
      else if(k==='filt'){ var fp=t.inst.params, fc=fp.cut||1200, q=fp.res||1, ty=fp.ftype||'lowpass'; for(var x2=0;x2<=W;x2+=2){ var fr=30*Math.pow(16000/30,x2/W), r=fr/fc, db;
          if(ty==='highpass') db=-10*Math.log10(1+Math.pow(1/r,4)); else if(ty==='bandpass') db=-12*Math.abs(Math.log2(r)); else db=-10*Math.log10(1+Math.pow(r,4));
          db+=Math.max(0,(q-0.7))*3*Math.exp(-Math.pow(Math.log2(r),2)*6); var y=H*0.35-db*(H/50); x2?g.lineTo(x2,Math.min(H,y)):g.moveTo(x2,Math.min(H,y)); } }
      else if(k==='lfo'){ var li=+cv.dataset.i, l=(t.lfos||[])[li]||{}; for(var x3=0;x3<=W;x3+=2){ var b=x3/W*8, ph=((b/(l.rate||1))%1+1)%1, v;
          switch(l.shape){ case 'tri': v=1-4*Math.abs(ph-0.5); break; case 'saw': v=1-2*ph; break; case 'up': v=2*ph-1; break; case 'sq': v=ph<0.5?1:-1; break; default: v=Math.sin(2*Math.PI*ph); }
          var y3=H/2-v*(H/2-6)*(0.2+(l.depth||0)*0.8); x3?g.lineTo(x3,y3):g.moveTo(x3,y3); } }
      else if(k==='sc'){ var sc=t.sc||{}, dp=sc.amount==null?0.6:sc.amount, rl2=sc.rel||0.18; for(var x4=0;x4<=W;x4+=2){ var bt=(x4/W*4)%1*0.5, gg=bt<0.02?1-dp*bt/0.02:1-dp*Math.exp(-(bt-0.02)/(rl2/2.2)); var y4=4+(1-gg)*(H-10); x4?g.lineTo(x4,y4):g.moveTo(x4,y4); } }
      g.stroke(); g.shadowBlur=0; }); }
  var KB={oct:4};
  function keyboardHTML(){ var h='<div class="kbd" data-kbd="1">', wn=0, lo=KB.oct*12+12; for(var n=lo;n<lo+25;n++){ var pc=n%12, blk=[1,3,6,8,10].indexOf(pc)>=0;
      if(!blk) h+='<button class="kw" data-kb="'+n+'" style="left:'+(wn*26)+'px">'+(pc===0?'C'+(Math.floor(n/12)-1):'')+'</button>'; else h+='<button class="kb" data-kb="'+n+'" style="left:'+(wn*26-8)+'px"></button>'; if(!blk) wn++; }
    return '<div class="kwrap"><div class="kbar"><button data-kboct="-1">◀ oct</button><span>C'+KB.oct+' – C'+(KB.oct+2)+'</span><button data-kboct="1">oct ▶</button></div>'+h+'</div></div>'; }
  function presetDev(t){ var inst=t.inst, cat=SE.catOf(inst.kind,inst.preset);
    return dev('Klank',LCD(esc(inst.preset),esc(cat.ic+' '+cat.label))+'<div class="pnav"><button data-inav="-1" title="Vorige klank">◀</button><button data-inav="1" title="Volgende klank">▶</button></div>'+
      '<div class="pbrow"><select data-icat>'+SE.CATS.map(function(c){ return '<option value="'+c.id+'"'+(c===cat?' selected':'')+'>'+esc(c.ic+' '+c.label)+'</option>'; }).join('')+'</select>'+instPick(t,'data-ipick')+'</div>'+
      '<button class="hwb" data-usave="1" title="Bewaar de huidige instellingen als eigen klank (categorie Mijn klanken)">★ Bewaar als eigen klank</button>',{cls:'pdev',w:250}); }
  function synthDev(t){ var p=t.inst.params, w=p.wave||['sawtooth'], W=[['sine','∿','Sinus'],['triangle','△','Driehoek'],['sawtooth','⩘','Zaagtand'],['square','⊓','Blok']], k='ip:'+t.id+':';
    return dev(esc(SE.KIND_NL[t.inst.kind]),
      sec('Oscillatoren','<div class="vcol"><span class="mini">OSC 1</span><div class="hsel">'+W.map(function(o){ return '<button data-wave="0" data-v="'+o[0]+'" class="'+(w[0]===o[0]?'on':'')+'" title="'+o[2]+'">'+o[1]+'</button>'; }).join('')+'</div>'+
        '<span class="mini">OSC 2</span><div class="hsel"><button data-wave="1" data-v="" class="'+(!w[1]?'on':'')+'">uit</button>'+W.map(function(o){ return '<button data-wave="1" data-v="'+o[0]+'" class="'+(w[1]===o[0]?'on':'')+'" title="'+o[2]+'">'+o[1]+'</button>'; }).join('')+'</div></div>'+
        K(k+'det','Ontstem',p,'det',0,40,0,ct)+K(k+'uni','Unison',p,'uni',0,4,0,function(v){ return Math.round(v)+'×'; })+K(k+'sub','Sub',p,'sub',0,1,0,pct1)+K(k+'noi','Ruis',p,'noise',0,3,0,num1))+
      sec('Filter',HS('inst.params.ftype',[['lowpass','LP'],['bandpass','BP'],['highpass','HP']],p.ftype||'lowpass')+'<canvas class="dcv" data-dcv="filt"></canvas>'+KL(k+'cut','Cutoff',p,'cut',80,12000,1200)+K(k+'res','Reso',p,'res',0.1,20,1,num1)+K(k+'env','Env',p,'env',0,1,0.3,pct1)+K(k+'dec','Env-tijd',p,'dec',0.02,3,0.2,sms))+
      sec('Versterker','<canvas class="dcv" data-dcv="adsr"></canvas>'+K(k+'att','Attack',p,'att',0.001,3,0.005,sms)+K(k+'sus','Sustain',p,'sus',0,1,1,pct1)+K(k+'rel','Release',p,'rel',0.02,4,0.1,sms))+
      sec('Modulatie',K(k+'vib','Vibrato',p,'vib',0,40,0,ct)+K(k+'vr','Snelheid',p,'vibRate',0.2,10,5.5,function(v){ return v.toFixed(1)+' Hz'; })+K(k+'pe','Pitch-env',p,'pitchEnv',-24,24,0,st)+K(k+'pt','Env-tijd',p,'pitchTime',0.01,4,0.08,sms))+
      sec('Uitgang',K(k+'pk','Volume',p,'peak',0.005,0.5,0.1,num1)+K(k+'dl','Echo',p,'delay',0,1,0,pct1)),{c:t.color}); }
  var KMODELS=[['piano','Piano'],['ep','E-piano'],['wurli','Wurli'],['fm','FM'],['clav','Clav'],['organ','Orgel'],['church','Kerk'],['mallet','Marimba'],['vibes','Vibes'],['glock','Glock'],['bell','Bel'],['harp','Harp'],['pizz','Pizz']];
  function keysDev(t){ var p=t.inst.params, k='ip:'+t.id+':';
    return dev('Keys',(p.parts?sec('Model','<span class="mini">Eigen klankmodel ('+p.parts.length+' partialen)</span>'):sec('Model',HS('inst.params.model',KMODELS,p.model||'piano')))+
      sec('Klank',KL(k+'cut','Helderheid',p,'cut',400,12000,4000)+K(k+'pk','Volume',p,'peak',0.02,0.4,0.12,num1)+K(k+'tr','Tremolo',p,'trem',0,9,0,function(v){ return v<0.1?'uit':v.toFixed(1)+' Hz'; })+(p.parts?K(k+'dc','Uitsterven',p,'decay',0,5,1.2,function(v){ return v<0.05?'orgel':v.toFixed(1)+' s'; }):''))+
      ((p.model==='fm'||p.model==='bell')?sec('FM',K(k+'ra','Ratio',p,'ratio',0.5,8,1,num1)+K(k+'ix','Index',p,'index',0.5,10,2.5,num1)+K(k+'md','Mod-decay',p,'mdec',0.05,3,0.35,sms)+K(k+'dc2','Uitsterven',p,'decay',0.2,6,1.8,sms)):''),{c:t.color}); }
  var KIT_L=[['909','909'],['808','808'],['707','707'],['606','606'],['cr78','CR-78'],['linn','Linn'],['acoustic','Akoest.'],['techno','Techno'],['industrial','Industr.'],['lofi','Lo-fi']];
  function drumDev(t){ var p=t.inst.params, k='ip:'+t.id+':';
    return dev('Drumcomputer',sec('Model',HS('inst.params.kit',KIT_L,p.kit||'909'))+sec('Klank',K(k+'tu','Toonhoogte',p,'tune',-12,12,0,st)+K(k+'dc','Uitsterven',p,'decay',0.3,2.5,1,function(v){ return v.toFixed(2)+'×'; }))+
      sec('Pads','<div class="dpads">'+STEP_ROWS.map(function(r){ return '<button data-padplay="'+r[1]+'">'+r[0]+'</button>'; }).join('')+'</div>'),{c:t.color}); }
  // ---- MIDI FX-keten en Scripter ----
  var SCRIPTS=[
    ['Leeg script', "// Scripter werkt zoals in Logic Pro: elke noot komt binnen in HandleMIDI.\n// event.pitch, event.velocity en event.beatPos kun je aanpassen; event.send() stuurt hem door.\n\nfunction HandleMIDI(event) {\n  event.send();\n}\n"],
    ['Humanize (timing en velocity)', "var PluginParameters = [\n  {name:'Timing (ms)', type:'lin', minValue:0, maxValue:40, numberOfSteps:40, defaultValue:12},\n  {name:'Velocity', type:'lin', minValue:0, maxValue:30, numberOfSteps:30, defaultValue:10}\n];\n\nfunction HandleMIDI(event) {\n  if (event instanceof NoteOn) {\n    event.velocity += Math.round((Math.random()*2-1) * GetParameter('Velocity'));\n    event.sendAfterMilliseconds(Math.random() * GetParameter('Timing (ms)'));\n  } else {\n    event.sendAfterMilliseconds(GetParameter('Timing (ms)'));\n  }\n}\n"],
    ['Octaaf erbij', "var PluginParameters = [\n  {name:'Richting', type:'menu', valueStrings:['Omhoog','Omlaag','Beide'], defaultValue:0},\n  {name:'Volume octaaf', type:'lin', minValue:10, maxValue:100, numberOfSteps:90, defaultValue:70, unit:'%'}\n];\n\nfunction HandleMIDI(event) {\n  event.send();\n  if (!(event instanceof NoteOn) && !(event instanceof NoteOff)) return;\n  var r = GetParameter('Richting'), shifts = r == 0 ? [12] : r == 1 ? [-12] : [12, -12];\n  shifts.forEach(function(s) {\n    var e = new event.constructor(event);\n    e.pitch += s;\n    if (e instanceof NoteOn && !(e instanceof NoteOff)) e.velocity = Math.max(1, Math.round(e.velocity * GetParameter('Volume octaaf') / 100));\n    e.send();\n  });\n}\n"],
    ['Strum (gitaar / piano)', "// Hogere noten van een akkoord komen iets later: net een aanslag op een gitaar.\nvar PluginParameters = [\n  {name:'Strum (ms)', type:'lin', minValue:0, maxValue:60, numberOfSteps:60, defaultValue:18},\n  {name:'Richting', type:'menu', valueStrings:['Omhoog','Omlaag'], defaultValue:0}\n];\n\nfunction HandleMIDI(event) {\n  var step = (event.pitch % 24) / 24 * 4;\n  if (GetParameter('Richting') == 1) step = 4 - step;\n  event.sendAfterMilliseconds(step * GetParameter('Strum (ms)'));\n}\n"],
    ['Accent op de tel', "var PluginParameters = [\n  {name:'Accent', type:'lin', minValue:0, maxValue:40, numberOfSteps:40, defaultValue:20},\n  {name:'Tussentellen zachter', type:'lin', minValue:0, maxValue:40, numberOfSteps:40, defaultValue:12}\n];\n\nfunction HandleMIDI(event) {\n  if (event instanceof NoteOn) {\n    var pos = (event.beatPos - 1) % 1;\n    if (pos < 0.01 || pos > 0.99) event.velocity += GetParameter('Accent');\n    else if (Math.abs(pos - 0.5) > 0.01) event.velocity -= GetParameter('Tussentellen zachter');\n  }\n  event.send();\n}\n"],
    ['Velocity-golf (per 4 maten)', "var PluginParameters = [\n  {name:'Diepte', type:'lin', minValue:0, maxValue:50, numberOfSteps:50, defaultValue:25},\n  {name:'Lengte (maten)', type:'menu', valueStrings:['1','2','4','8'], defaultValue:2}\n];\n\nfunction HandleMIDI(event) {\n  if (event instanceof NoteOn) {\n    var bars = [1,2,4,8][GetParameter('Lengte (maten)')];\n    var ph = ((event.beatPos - 1) / (bars * 4)) % 1;\n    event.velocity += Math.round(Math.sin(ph * 2 * Math.PI) * GetParameter('Diepte'));\n  }\n  event.send();\n}\n"],
    ['Kans per noot', "var PluginParameters = [\n  {name:'Kans', type:'lin', minValue:0, maxValue:100, numberOfSteps:100, defaultValue:80, unit:'%'},\n  {name:'Alleen tussentellen', type:'checkbox', defaultValue:1}\n];\nvar dropped = {};\n\nfunction HandleMIDI(event) {\n  if (event instanceof NoteOn) {\n    var onBeat = ((event.beatPos - 1) % 1) < 0.01;\n    if (!(GetParameter('Alleen tussentellen') && onBeat) && Math.random() * 100 > GetParameter('Kans')) { dropped[event.pitch] = true; return; }\n  } else if (dropped[event.pitch]) { delete dropped[event.pitch]; return; }\n  event.send();\n}\n"],
    ['Echo (MIDI-delay)', "var PluginParameters = [\n  {name:'Herhalingen', type:'lin', minValue:1, maxValue:6, numberOfSteps:5, defaultValue:3},\n  {name:'Tijd', type:'menu', valueStrings:['1/16','1/8','3/16','1/4'], defaultValue:2},\n  {name:'Afname', type:'lin', minValue:5, maxValue:60, numberOfSteps:55, defaultValue:30, unit:'%'}\n];\n\nfunction HandleMIDI(event) {\n  event.send();\n  var t = [0.25, 0.5, 0.75, 1][GetParameter('Tijd')], v = event.velocity;\n  for (var i = 1; i <= GetParameter('Herhalingen'); i++) {\n    var e = new event.constructor(event);\n    if (e instanceof NoteOn && !(e instanceof NoteOff)) { v = v * (1 - GetParameter('Afname') / 100); e.velocity = Math.max(1, Math.round(v)); }\n    e.sendAfterBeats(t * i);\n  }\n}\n"],
    ['Drum-variatie (hats open/dicht)', "// Wisselt af en toe een gesloten hi-hat (42) voor een open hat (46).\nvar PluginParameters = [{name:'Open hats', type:'lin', minValue:0, maxValue:50, numberOfSteps:50, defaultValue:15, unit:'%'}];\nvar swap = {};\n\nfunction HandleMIDI(event) {\n  if (event.pitch == 42) {\n    if (event instanceof NoteOn) { swap[event.beatPos] = Math.random() * 100 < GetParameter('Open hats'); if (swap[event.beatPos]) event.pitch = 46; }\n    else { var k = Object.keys(swap).pop(); if (swap[k]) event.pitch = 46; delete swap[k]; }\n  }\n  event.send();\n}\n"]];
  var MFX_UI={transpose:[['semi','Halve tonen',-24,24,0,function(v){ return (v>0?'+':'')+Math.round(v); }],['oct','Octaven',-3,3,0,function(v){ return (v>0?'+':'')+Math.round(v); }]],
    velocity:[['gain','Versterking',0,2,1,function(v){ return Math.round(v*100)+'%'; }],['off','Verschuiving',-64,64,0,function(v){ return (v>0?'+':'')+Math.round(v); }],['comp','Compressie',0,1,0,function(v){ return Math.round(v*100)+'%'; }],['fix','Vast',0,127,0,function(v){ return v<1?'uit':Math.round(v); }]],
    random:[['pitch','Toonhoogte',0,1,0,function(v){ return Math.round(v*100)+'%'; }],['range','Bereik',1,24,12,function(v){ return '±'+Math.round(v); }],['time','Timing',0,40,0,function(v){ return Math.round(v)+' ms'; }],['vel','Velocity',0,40,0,function(v){ return '±'+Math.round(v); }]],
    length:[['mult','Lengte ×',0.1,4,1,function(v){ return v.toFixed(2)+'×'; }],['fixed','Vast',0,4,0,function(v){ return v<0.01?'uit':v.toFixed(2)+' tel'; }]],
    repeat:[['count','Herhalingen',0,8,2,function(v){ return Math.round(v)+'×'; }],['decay','Afname',0,0.9,0.3,function(v){ return Math.round(v*100)+'%'; }],['tp','Transpose',-12,12,0,function(v){ return (v>0?'+':'')+Math.round(v); }]],
    chance:[['p','Kans',0,1,0.75,function(v){ return Math.round(v*100)+'%'; }]]};
  var MFX_TIP={scripter:'Eigen JavaScript, net als Scripter in Logic', transpose:'Alles omhoog of omlaag', scale:'Dwingt noten in de toonladder', velocity:'Harder, zachter of gelijkmatiger', random:'Menselijke variatie in noot, tijd en velocity', length:'Kortere of langere noten', repeat:'Herhaalt elke noot (ratchets, echo)', chance:'Speelt noten met een kans'};
  function mfxSlots(t){ var m=t.mfx||{}, h=''; (m.list||[]).forEach(function(fx){ h+='<button class="slot mfx'+(fx.on!==false?' on':'')+'" data-openinst="'+t.id+'" title="'+esc(SE.MFX_NL[fx.type])+'">'+esc(SE.MFX_NL[fx.type])+'</button>'; });
    if(m.chord&&(m.chord.on||m.chord.shown)) h+='<button class="slot mfx'+(m.chord.on?' on':'')+'" data-openinst="'+t.id+'">Chord Trigger</button>';
    if(m.arp&&(m.arp.on||m.arp.shown)) h+='<button class="slot mfx'+(m.arp.on?' on':'')+'" data-openinst="'+t.id+'">Arpeggiator</button>';
    return h+'<button class="slot add" data-mfxmenu="'+t.id+'" title="MIDI FX toevoegen: Scripter, Arpeggiator, Transposer …">＋ MIDI FX</button>'; }
  function findMfx(id){ var f=null; P.tracks.forEach(function(t){ ((t.mfx&&t.mfx.list)||[]).forEach(function(x){ if(x.id===id) f=x; }); }); return f; }
  function runScript(id){ var fx=findMfx(id), ta=document.querySelector('[data-scrcode="'+id+'"]'); if(!fx) return; if(ta){ pushUndo(); fx.params.code=ta.value; } delete fx._draft;
    var inf=SE.scrInfo(fx.params.code); changed(false); renderPane(); if(SE.isPlaying()) SE.refresh(); toast(inf.err?'Script heeft een fout · zie het apparaat':'Script actief'); }
  function mfxList(t){ t.mfx=t.mfx||{}; return t.mfx.list=t.mfx.list||[]; }
  function addMfx(t,type){ if(!t||t.type!=='inst') return; pushUndo(); t.mfx=t.mfx||{};
    if(type==='arp'||type==='chord'){ var x=t.mfx[type]=t.mfx[type]||{}; x.on=true; x.shown=true; }
    else { var fx={id:uid(), type:type, on:true, params:clone(SE.MFX_DEF[type])}; if(type==='scripter') fx.params.code=SCRIPTS[1][1]; mfxList(t).push(fx); }
    if(selTrack()!==t) setSel(t.id,null); tab='inst'; UI.ed=true; changed(); applyLayout(); toast((type==='arp'?'Arpeggiator':type==='chord'?'Chord Trigger':SE.MFX_NL[type])+' toegevoegd aan '+t.name); }
  function mfxMenu(tid,x,y){ var t=T(tid); if(!t||t.type!=='inst'){ toast('MIDI FX werken op instrumentsporen.'); return; }
    openCtx(x,y,['MIDI FX voor '+t.name,{l:'Scripter',k:'JS',f:function(){ addMfx(t,'scripter'); }},{l:'Arpeggiator',f:function(){ addMfx(t,'arp'); }},{l:'Chord Trigger',f:function(){ addMfx(t,'chord'); }},'-']
      .concat(['transpose','scale','velocity','random','length','repeat','chance'].map(function(k){ return {l:SE.MFX_NL[k], f:function(){ addMfx(t,k); }}; }))); }
  function scrDev(t,fx){ var pr=fx.params, info=SE.scrInfo(pr.code), kk='ms:'+fx.id+':', vals=pr.vals=pr.vals||{};
    var ctrls=info.defs.map(function(d,i){ var v=vals[d.name]==null?(d.defaultValue==null?(d.minValue||0):d.defaultValue):vals[d.name];
      if(d.type==='menu') return '<label class="wsel"><span>'+esc(d.name)+'</span><select data-scp2="'+fx.id+'" data-pn="'+esc(d.name)+'">'+(d.valueStrings||[]).map(function(s,j){ return '<option value="'+j+'"'+(+v===j?' selected':'')+'>'+esc(s)+'</option>'; }).join('')+'</select></label>';
      if(d.type==='checkbox') return LED('data-scp2="'+fx.id+'" data-pn="'+esc(d.name)+'"',!!+v,esc(d.name));
      if(d.type==='momentary'||d.type==='text') return '<span class="mini">'+esc(d.name)+'</span>';
      var mn=d.minValue==null?0:d.minValue, mx=d.maxValue==null?1:d.maxValue, st=d.numberOfSteps, unit=d.unit||'';
      return K(kk+i,d.name,{get v(){ return vals[d.name]==null?(d.defaultValue==null?mn:d.defaultValue):vals[d.name]; }, set v(x){ vals[d.name]=st?Math.round((x-mn)/(mx-mn)*st)/st*(mx-mn)+mn:x; }},'v',mn,mx,d.defaultValue==null?mn:d.defaultValue,function(x){ var r=Math.abs(mx-mn)>=10||st?Math.round(x):x.toFixed(2); return r+(unit?' '+unit:''); }); }).join('');
    return '<div class="scr"><div class="scrbar"><select data-scrpreset="'+fx.id+'"><option value="">Kies een voorbeeldscript …</option>'+SCRIPTS.map(function(s,i){ return '<option value="'+i+'">'+esc(s[0])+'</option>'; }).join('')+'</select><button class="hwb" data-scrrun="'+fx.id+'" title="Script toepassen (Cmd/Ctrl+Enter)">▶ Voer script uit</button></div>'+
      '<textarea class="scred" data-scrcode="'+fx.id+'" spellcheck="false" autocomplete="off">'+esc(fx._draft!=null?fx._draft:pr.code)+'</textarea>'+
      '<div class="scrst '+(info.err?'bad':'ok')+'">'+(info.err?'⚠ '+esc(info.err):'✓ Script actief'+(info.defs.length?' · '+info.defs.length+' parameters':''))+'</div>'+
      (info.log.length?'<pre class="scrlog">'+esc(info.log.slice(-6).join('\n'))+'</pre>':'')+'</div>'+(ctrls?'<div class="srw scrp">'+ctrls+'</div>':''); }
  function mfxDev(t,fx,i){ var kk='mx:'+fx.id+':', body;
    if(fx.type==='scripter') body=scrDev(t,fx);
    else if(fx.type==='scale') body='<span class="mini">Toonladder: '+NAMES[P.key]+' '+esc(SCALES[P.scale].label)+' (uit de bovenbalk)</span>'+HS('mfxl.'+fx.id+'.mode',[['near','Dichtstbij'],['up','Omhoog'],['down','Omlaag']],fx.params.mode||'near');
    else body='<div class="srw">'+MFX_UI[fx.type].map(function(q){ return K(kk+q[0],q[1],fx.params,q[0],q[2],q[3],q[4],q[5]); }).join('')+'</div>'+(fx.type==='repeat'?HS('mfxl.'+fx.id+'.rate',[[0.125,'1/32'],[0.25,'1/16'],[0.5,'1/8'],[1,'1/4']],fx.params.rate):'');
    return dev(SE.MFX_NL[fx.type],body,{led:'<button class="pow'+(fx.on!==false?' on':'')+'" data-mfxpow="'+fx.id+'" title="Aan/uit">⏻</button>',sub:(i+1)+'',right:(i>0?'<button data-mfxmv="'+fx.id+':-1" title="Eerder in de keten">◀</button>':'')+'<button data-mfxmv="'+fx.id+':1" title="Later in de keten">▶</button><button data-mfxrm="'+fx.id+'" title="Verwijder">✕</button>',cls:'mfxd'+(fx.type==='scripter'?' scrd':''),w:fx.type==='scripter'?560:undefined}); }
  function mfxDevs(t){ t.mfx=t.mfx||{}; var a=t.mfx.arp=t.mfx.arp||{}, c=t.mfx.chord=t.mfx.chord||{}, k='mf:'+t.id+':', list=mfxList(t), h='';
    list.forEach(function(fx,i){ h+=mfxDev(t,fx,i); });
    if(c.on||c.shown) h+=dev('Chord Trigger',HS('mfx.chord.type',CHORD_T.map(function(x){ return [x[0],x[1].replace(' uit toonladder',' ♪')]; }),c.type||'min'),{led:LED('data-mfx="chord:on"',c.on),right:'<button data-mfxoff="chord" title="Verwijder">✕</button>',cls:'narrow mfxd',w:230});
    if(a.on||a.shown) h+=dev('Arpeggiator',sec('Richting',HS('mfx.arp.mode',[['up','↑'],['down','↓'],['updown','↕'],['random','?']],a.mode||'up'))+sec('Snelheid',HS('mfx.arp.rate',[[0.125,'1/32'],[0.25,'1/16'],[0.5,'1/8'],[1,'1/4']],a.rate||0.25))+
        sec('Octaven',HS('mfx.arp.oct',[[1,'1'],[2,'2'],[3,'3']],a.oct||1))+sec('Lengte',K(k+'gate','Gate',a,'gate',0.1,1,0.75,pct1)),{led:LED('data-mfx="arp:on"',a.on),right:'<button data-mfxoff="arp" title="Verwijder">✕</button>',cls:'mfxd'});
    h+=dev('＋ MIDI FX','<div class="addgrid">'+[['scripter','Scripter'],['arp','Arpeggiator'],['chord','Chord Trigger']].concat(['transpose','scale','velocity','random','length','repeat','chance'].map(function(x){ return [x,SE.MFX_NL[x]]; })).map(function(x){ return '<button data-addmfx="'+x[0]+'" title="'+esc(MFX_TIP[x[0]]||(x[0]==='arp'?'Speelt vastgehouden noten na elkaar':'Eén toets wordt een akkoord'))+'">'+x[1]+'</button>'; }).join('')+'</div>',{cls:'add narrow mfxd',w:190});
    return h; }
  function trackBar(t){ return '<div class="tbar"><input data-tname value="'+esc(t.name)+'" aria-label="Spoornaam"><span class="swatches">'+COLORS.map(function(c){ return '<button data-col="'+c+'" style="background:'+c+'" class="'+(t.color===c?'on':'')+'" aria-label="Kleur"></button>'; }).join('')+'</span>'+
    '<button data-mv="-1" title="Omhoog">↑</button><button data-mv="1" title="Omlaag">↓</button><button data-dup="1">Dupliceer</button><button data-del="1">Verwijder</button></div>'; }
  function instHTML(){
    var t=selTrack(); if(!t) return '<div class="sempty"><b>Kies een spoor</b><p>Klik op een spoornaam links om het instrument en de uitvoer in te stellen.</p></div>';
    var h=trackBar(t);
    if(t.type==='bus') return h+'<p class="note">Track stack / bus. Sporen die hierheen gerouteerd zijn (Inspector · Uitgang) worden hier samengemengd. Effecten, sends en volume van de bus vind je in de mixer en bij Effecten.</p>';
    if(t.type==='audio') return h+'<p class="note">Audiospoor. Importeer een bestand of neem op via je audio-interface (tab Opnemen & MIDI). Effecten en volume vind je bij Effecten en in de mixer.</p>';
    var kind=t.inst.kind, rack='<div class="rack">'+presetDev(t);
    if(kind==='sampler') rack+=dev('Sampler','<div class="sform wide">'+samplerHTML(t)+'</div>',{c:t.color,w:520});
    else if(kind==='drumrack') rack+=dev('Drum rack','<div class="sform wide">'+rackHTML(t)+'</div>',{c:t.color,w:640});
    else if(kind==='drums') rack+=drumDev(t);
    else if(kind==='keys') rack+=keysDev(t);
    else rack+=synthDev(t);
    rack+=mfxDevs(t);
    rack+=dev('MIDI-uit',LED('data-mo',t.midiOut.on,'Naar hardware')+'<label class="lcdin">Kanaal<input type="number" min="1" max="16" value="'+t.midiOut.ch+'" data-moch></label><span class="mini">'+(midiOut?esc(midiOut.name):'Verbind MIDI in Opnemen & MIDI')+'</span>',{cls:'narrow',w:170});
    return h+rack+'</div>'+(isDrum(kind)?'':dev('Speel','<span class="mini">Klik of gebruik je Nord · toetsenbord-piano met A–K</span>'+keyboardHTML(),{cls:'kdev'}));
  }
  function fxHTML(){
    var t=selTrack(); if(!t) return '<div class="sempty"><b>Kies een spoor</b><p>Klik op een spoornaam om de effecten in te stellen.</p></div>';
    t.ins=t.ins||{}; var i=t.ins, k='fx:'+t.id+':', r='<div class="rack">';
    r+=dev('Channel EQ','<canvas class="dcv wide" data-dcv="eq"></canvas><div class="srw">'+K(k+'lo','Laag 120',i,'low',-12,12,0,fmtU('dB'))+K(k+'mi','Midden 1k',i,'mid',-12,12,0,fmtU('dB'))+K(k+'hi','Hoog 8k',i,'high',-12,12,0,fmtU('dB'))+'</div>'+
      '<div class="hsel">'+[['warm','Warm'],['bright','Helder'],['punch','Punch'],['lofi','Lo-fi'],['reset','Reset']].map(function(x){ return '<button data-fxp="'+x[0]+'">'+x[1]+'</button>'; }).join('')+'</div>',{c:t.color,w:280});
    r+=dev('Dynamiek',K(k+'dr','Drive',i,'drive',0,1,0,pct1)+K(k+'co','Compressor',i,'comp',0,1,0,pct1),{cls:'narrow'});
    r+=dev('Kanaal',KL(k+'cf','Filter',t.fx,'cutoff',60,20000,20000)+K(k+'dl','Delay',t.fx,'delay',0,1,0,pct1)+K(k+'rv','Reverb',t.fx,'reverb',0,1,0,pct1),{cls:'narrow'});
    (t.plugins||[]).forEach(function(pl){ var pr=pl.params=pl.params||clone(SE.PLUG_DEF[pl.type]), kk='pl:'+pl.id+':';
      r+=dev(SE.PLUG_NL[pl.type],PLUG_UI[pl.type].map(function(q){ if(Array.isArray(q[2])) return '<label class="wsel"><span>'+q[1]+'</span><select data-plsel="'+pl.id+':'+q[0]+'">'+q[2].map(function(o){ return '<option value="'+o[0]+'"'+(String(pr[q[0]])===String(o[0])?' selected':'')+'>'+o[1]+'</option>'; }).join('')+'</select></label>';
        return K(kk+q[0],q[1],pr,q[0],q[2],q[3],SE.PLUG_DEF[pl.type][q[0]],fmtU(q[4])); }).join(''),{led:'<button class="pow'+(pl.on!==false?' on':'')+'" data-plpow="'+pl.id+'" title="Aan/uit">⏻</button>',right:'<button data-pw="'+t.id+':'+pl.id+'" title="Open als venster">⤢</button><button data-plrm="'+pl.id+'" title="Verwijder">✕</button>',cls:'plug'}); });
    r+=dev('＋ Effect','<div class="addgrid">'+Object.keys(SE.PLUG_NL).map(function(x){ return '<button data-addfx="'+x+'">'+SE.PLUG_NL[x]+'</button>'; }).join('')+'</div>',{cls:'add narrow',w:170});
    t.sc=t.sc||{amount:0.6,rel:0.18}; var sc=t.sc, others=P.tracks.filter(function(x){ return x!==t; }), src=sc.src||((others.find(function(x){ return x.type==='inst'&&isDrum(x.inst.kind); })||others.find(function(x){ return /drum|rd-?8|kick/i.test(x.name); })||{}).id);
    r+=dev('Sidechain','<canvas class="dcv" data-dcv="sc"></canvas><label class="wsel"><span>Bron (kick)</span><select data-sc="src">'+others.map(function(x){ return '<option value="'+x.id+'"'+(x.id===src?' selected':'')+'>'+esc(x.name)+'</option>'; }).join('')+'</select></label>'+
      '<div class="srw">'+K(k+'sa','Diepte',sc,'amount',0,0.95,0.6,pct1)+K(k+'sr','Herstel',sc,'rel',0.04,0.7,0.18,function(v){ return Math.round(v*1000)+' ms'; })+'</div><div class="hsel"><button data-scp="soft">Subtiel</button><button data-scp="house">House</button><button data-scp="pump">Pomp</button></div>',{led:LED('data-sc="on"',sc.on),w:240});
    t.lfos=t.lfos||[]; var keys=Object.keys(LFO_T).filter(function(x){ return !(x==='icut'||x==='ires') || (t.type==='inst' && ['bass','poly','keys','sampler'].indexOf(t.inst.kind)>=0); });
    for(var li=0;li<2;li++){ var L=t.lfos[li]=t.lfos[li]||{on:false,target:li?'pan':'cut',rate:li?2:16,shape:li?'sine':'tri',depth:0.5};
      r+=dev('LFO '+(li+1),'<canvas class="dcv" data-dcv="lfo" data-i="'+li+'"></canvas><label class="wsel"><span>Doel</span><select data-lfo="'+li+':target">'+keys.map(function(x){ return '<option value="'+x+'"'+(x===L.target?' selected':'')+'>'+LFO_T[x]+'</option>'; }).join('')+'</select></label>'+
        '<label class="wsel"><span>Snelheid</span><select data-lfo="'+li+':rate">'+LFO_R.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===L.rate?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'+
        HS('lfos.'+li+'.shape',[['sine','∿'],['tri','△'],['saw','◣'],['up','◢'],['sq','⊓']],L.shape)+K(k+'ld'+li,'Diepte',L,'depth',0,1,0.5,pct1),{led:LED('data-lfo="'+li+':on"',L.on),w:220}); }
    return trackBar(t)+r+'</div>';
  }
  // ---- Groove Partner als apparaat ----
  var GPS=null;
  function gpState(){ var r=selRegion(), key=r&&r.gp?r.id:'_'; if(!GPS||GPS._k!==key){ GPS=Object.assign({},r&&r.gp?r.gp:(P.gpLast?Object.assign({},P.gpLast,{key:P.key,scale:P.scale}):gpDefaults())); GPS._k=key; } return GPS; }
  function gpHTML(){ var o=gpState(), r=selRegion(), k='gp:';
    var step=function(key,val){ return '<div class="stepper"><button data-gpstep="'+key+':-1">◀</button><b>'+val+'</b><button data-gpstep="'+key+':1">▶</button></div>'; };
    var h='<div class="rack">'+dev('Groove Partner',
      sec('Stijl',LCD(esc(STYLES[o.style].label.split('·').pop().trim()),esc(STYLES[o.style].label.split('·')[0]))+'<div class="stepper"><button data-gpstep="style:-1" title="Vorige stijl">◀</button><button data-gpstep="style:1" title="Volgende stijl">▶</button></div>'+'<select data-gps="style">'+STYLE_KEYS.map(function(x){ return '<option value="'+x+'"'+(x===o.style?' selected':'')+'>'+esc(STYLES[x].label)+'</option>'; }).join('')+'</select>','wide')+
      sec('Spoor',HS('gps.role',REC.ROLES.map(function(x){ return [x,REC.ROLE_NL[x]]; }),o.role))+
      sec('Toonsoort','<div class="srw"><select data-gps="key">'+NAMES.map(function(n,i){ return '<option value="'+i+'"'+(i===+o.key?' selected':'')+'>'+n+'</option>'; }).join('')+'</select><select data-gps="scale">'+SCALE_KEYS.map(function(x){ return '<option value="'+x+'"'+(x===o.scale?' selected':'')+'>'+SCALES[x].label+'</option>'; }).join('')+'</select></div>')+
      sec('Akkoorden',HS('gps.chord',[['triad','3'],['seventh','7'],['ninth','9'],['quartal','4ths']],o.chord)+'<span class="mini">Progressie</span>'+step('prog',o.prog))+
      sec('Patroon','<span class="mini">Variant</span>'+step('variant',o.variant)+HS('gps.bars',[[4,'4 mt'],[8,'8 mt'],[16,'16 mt']],o.bars))+
      sec('Karakter',K(k+'en','Energie',o,'energy',1,5,3,function(v){ return Math.round(v)+'/5'; })+K(k+'sw','Swing',o,'swing',50,66,54,function(v){ return Math.round(v)+'%'; })+K(k+'ev','Evolutie',o,'evo',0,100,20,function(v){ return Math.round(v)+'%'; })),{c:'#ff8a2a',cls:'gpd'})+
      dev('Acties','<button class="hwb big" data-gp="new">＋ Nieuw spoor met dit patroon</button>'+(r&&r.gp?'<button class="hwb" data-gp="replace">Vervang gekozen regio</button>':(selTrack()&&selTrack().type==='inst'?'<button class="hwb" data-gp="add">Regio op gekozen spoor</button>':''))+
        '<button class="hwb" data-gp="band">Instant band (hele stijl)</button><button class="hwb" data-arr="1">Volledig arrangement (144 mt)</button><span class="mini">Sporen met dezelfde stijl, toonsoort en progressie passen altijd bij elkaar.</span>',{cls:'narrow',w:240})+'</div>';
    return h; }
  function gpRead(){ var o=clone(gpState()); delete o._k; o.key=+o.key; o.prog=Math.max(1,Math.min(100,Math.round(o.prog))); o.variant=Math.max(1,Math.min(100,Math.round(o.variant))); o.energy=Math.round(o.energy); o.swing=Math.round(o.swing); o.evo=Math.round(o.evo); o.bars=+o.bars; if(o.role==='perc') o.ch=10; else delete o.ch; return o; }
  // ---- opnemen & MIDI als apparaten ----
  var LATOBJ={get lat(){ return recLatency; }, set lat(v){ recLatency=Math.round(v); }};
  function recHTML(){ P.clockOffset=P.clockOffset||0;
    return '<div class="rack">'+dev('Audio-ingang','<label class="wsel"><span>Interface</span><select id="sInput"><option value="">Standaard</option></select></label>'+
        '<span class="mini">Kanalen</span><div class="hsel"><button data-pair="0" class="'+(recPair===0?'on':'')+'">1 + 2 · RD-8</button><button data-pair="1" class="'+(recPair===1?'on':'')+'">3 + 4 · Nord</button></div>'+
        '<div class="srw"><button class="hwb big'+(inputOpen?' on':'')+'" id="sOpenIn">'+(inputOpen?'● Ingang actief':'Activeer ingang')+'</button><div class="vmeter"><i id="sInLvl"></i></div>'+K('rc:lat','Latency',LATOBJ,'lat',-50,200,0,function(v){ return Math.round(v)+' ms'; })+'</div>',{c:'#ff4b3e',w:300,cls:'narrow'})+
      dev('Opname',LED('id="sCount"',P.countIn,'Inteller (1 maat)')+'<button class="hwb'+(P.punch&&P.punch.on?' on':'')+'" data-punch="1">Punch-in op cycle</button>'+
        '<label class="wsel"><span>MIDI kwantiseren</span><select id="sRQ"><option value="0">Uit</option><option value="0.25"'+(P.recQuant===0.25?' selected':'')+'>1/16</option><option value="0.5"'+(P.recQuant===0.5?' selected':'')+'>1/8</option><option value="1"'+(P.recQuant===1?' selected':'')+'>1/4</option></select></label>'+
        '<span class="mini">Zet R aan op een spoor en druk op ● of R.</span>',{cls:'narrow',w:210})+
      dev('MIDI','<button class="hwb'+(midiAcc?' on':'')+'" id="sMidi">'+(midiAcc?'● MIDI verbonden':'MIDI verbinden')+'</button><label class="wsel"><span>Uitgang (RD-8 / Nord)</span><select id="sMidiOut"><option value="">Geen</option></select></label>'+
        LED('id="sClkCk"',P.midiClock,'Stuur MIDI-klok (sync)')+'<div class="srw">'+K('rc:clk','Klok-vertraging',P,'clockOffset',-100,200,0,function(v){ return Math.round(v)+' ms'; })+'</div>',{c:'#5aa0ff',w:240,cls:'narrow'})+
      dev('Tips','<span class="mini">• RD-8 op ingang 1, Nord op 3 + 4 van je UMC404HD.<br>• Gebruik een koptelefoon tijdens opnemen.<br>• RD-8 laten meelopen: sync-bron op MIDI, dan SYNC aan.<br>• MIDI werkt in Chrome. Zonder keyboard: de toetsenbord-piano (⌨).</span>',{cls:'narrow',w:260})+'</div>'; }

  // =================== ✦ AI-producer: analyseert je sporen en voegt bijpassende sporen toe ===================
  var AI={prompt:'', plan:null, an:null, busy:false, msg:'', seed:0, mode:(function(){ try{ return localStorage.getItem('gp-ai-mode')||'local'; }catch(e){ return 'local'; } })(), model:(function(){ try{ return localStorage.getItem('gp-ai-model')||'claude-sonnet-5-6'; }catch(e){ return 'claude-sonnet-5-6'; } })()};
  var AIC={};
  var ROLE_CATS={drums:['drums'], perc:['perc','drums'], bass:['bass'], stabs:['keys','ep','organ','stabs','guitar'], pad:['pads','strings','voice'], arp:['plucks','mallets','world'], lead:['leads','brass','ep']};
  var AI_CHIPS=['Voeg een warme baslijn en een pad toe die bij mijn akkoorden passen','Maak er een volledig deep house-nummer van met Rhodes en percussie','Donkere hypnotische techno: 303-bas en een arp, zonder lead','Rustige jazzy house met orgel en strijkers, zonder drums','Alleen drums en percussie erbij, energiek'];
  var AI_STYLE_RX=[[/ben\s*b[oö]hmer|melodi[a-z]* house|progressive melodic/,'melodic'],[/melodi[a-z]* techno|afterlife|tale of us/,'meltechno'],[/paramida|kerri chandler|larry heard|mr\.? fingers|deep[ -]?house|\bdeep\b/,'deep'],[/moodymann|jazz/,'jazzy'],[/chicago|frankie knuckles|\bjack/,'chicago'],[/acid[ -]?techno/,'acidtechno'],[/acid/,'acidhouse'],[/progressive|\bprog\b/,'prog'],[/lo-?fi/,'lofi'],[/dvs1|hypno/,'hypno'],[/detroit|underground resistance|carl craig/,'detroit'],[/basic channel|dub/,'dub'],[/minimal|richie hawtin|ricardo villalobos/,'minimal'],[/hardgroove|jeff mills|ben sims/,'hard'],[/industri/,'industrial'],[/ambient[ -]?techno|aphex/,'ambtechno'],[/ambient|beatloos|zonder beat/,'ambient'],[/electro\b|drexciya/,'electro'],[/\btechno\b/,'detroit'],[/\bhouse\b/,'deep']];
  var AI_ROLE_RX={drums:/drum|beat|\bkick|909|808|rd-?8|hihat|hi-hat/, perc:/perc|conga|shaker|bongo|latin|clave|tamboerijn/, bass:/\bbas\b|bass|baslijn|bassline|\bsub\b|303|reese/, stabs:/stab|akkoord|chord|piano|keys|rhodes|orgel|organ|wurli|clav|gitaar|guitar/, pad:/\bpad|strings|strijk|koor|choir|sfeer|atmos|texture|textuur|drone/, arp:/\barp|pluck|sequen|marimba|bellen|bell|mallet/, lead:/lead|melodie|melody|hook|fluit|flute|sax|trompet|trumpet|solo/};
  var AI_STOP=/^(met|een|de|het|en|voor|van|maak|maken|track|tracks|sound|sounds|spoor|sporen|die|dat|wat|ook|nog|iets|beetje|zoals|erbij|toevoegen|voeg|toe|mag|moet|kan|graag|house|techno|deep|nummer|muziek|mijn|bij|passen|past|passende|bijpassende|alleen|heel|hele|volledig|compleet|rustig|rustige|donker|donkere|warm|warme|zonder|geen|with|and|the|more|some|add|make|energiek|stevig|lekker|goed|mooi|mooie|nieuwe|nieuw|echt|meer|minder|veel|wil|willen|ik|er|als|in|op|aan|uit|naar|tot|wordt|worden|zijn|is|mineur|majeur|minor|major|klein|groot|bpm|maten|hypnotische|hypnotisch|melodische|melodisch|jazzy|acid|dub|minimal|ambient|detroit|chicago|lofi|electro|stijl|vibe|sfeer)$/;
  var AI_GEN=/^(bas|bass|baslijn|pad|pads|lead|leads|arp|drum|drums|beat|keys|stab|stabs|pluck|synth|klank|geluid)$/;
  function aiParse(txt){ var t=(txt||'').toLowerCase(), r={style:null, roles:[], exclude:[], sounds:{}, energy:null, full:false, bars:null, bpm:null, key:null, scale:null, mood:null};
    for(var i=0;i<AI_STYLE_RX.length;i++) if(AI_STYLE_RX[i][0].test(t)){ r.style=AI_STYLE_RX[i][1]; break; }
    var neg=[]; t.replace(/\b(zonder|geen|no|without|niet)\s+((?:\w|[-'])+(?:\s+(?:en|of|\/)?\s*(?:\w|-)+){0,3})/g,function(m,a,b){ neg.push(b); return m; });
    Object.keys(AI_ROLE_RX).forEach(function(role){ var rx=AI_ROLE_RX[role]; if(neg.some(function(n){ return rx.test(n); })) r.exclude.push(role); else if(rx.test(t)) r.roles.push(role); });
    var words=t.replace(/[^a-z0-9à-ÿ# ]/g,' ').split(/\s+/).filter(function(w){ return w.length>=3 && !AI_STOP.test(w) && !neg.some(function(n){ return n.indexOf(w)>=0; }); });
    SE.CATS.forEach(function(c){ if(c.id==='samplers'||c.id==='user') return; var best=null, bs=0;
      c.items.forEach(function(x){ var nm=x[1].toLowerCase(), sc=0; var tk=nm.split(/[^a-z0-9à-ÿ]+/); words.forEach(function(w){ if(tk.some(function(q){ return q===w || (w.length>=4&&q.indexOf(w)===0) || (q.length>=4&&w.indexOf(q)===0); })) sc+=AI_GEN.test(w)?1:3; }); if(sc>bs){ bs=sc; best=x; } });
      var cs=0; var ct=(c.label+' '+(CAT_TXT[c.id]||'')).toLowerCase().split(/[^a-z0-9à-ÿ]+/); words.forEach(function(w){ if(ct.some(function(q){ return q===w || (w.length>=4&&q.indexOf(w)===0); })) cs++; });
      if(bs||cs){ var role=CAT_ROLE[c.id]; if(role==='drums'&&c.id==='perc') role='perc'; if(r.exclude.indexOf(role)>=0) return; var pick=best||c.items[0], sc2=bs*2+cs;
        if(!r.sounds[role]||r.sounds[role].s<sc2) r.sounds[role]={kind:pick[0], preset:pick[1], s:sc2}; if(r.roles.indexOf(role)<0) r.roles.push(role); } });
    if(/rustig|chill|zacht|relax|mellow|dromerig|laid.?back|ingetogen|kalm/.test(t)) r.energy=2; if(/energiek|stevig|\bhard\b|club|peak|knal|banger|pompend|krachtig|opzwepend/.test(t)) r.energy=5;
    if(/donker|dark|duister|myster|grimmig|somber/.test(t)) r.mood='dark'; if(/vrolijk|happy|zonnig|uplifting|blij|euforisch|feel.?good/.test(t)) r.mood='happy';
    if(/volledig|compleet|hele? (nummer|track|song)|heel nummer|full track|arrangement|intro|opbouw|break|drop|outro|uitgewerkt/.test(t)) r.full=true;
    var mb=/(\d+)\s*(maten|bars|maat)/.exec(t); if(mb) r.bars=Math.max(1,Math.min(256,+mb[1]));
    var mp=/(\d{2,3})\s*bpm/.exec(t); if(mp) r.bpm=Math.max(60,Math.min(200,+mp[1]));
    var mk=/\b(in\s+)?([a-g])(#|b|is|es)?[\s-]*(mineur|minor|klein|majeur|major|groot|\bm\b|kl\.?)/.exec(t);
    if(mk && (mk[1]||/mineur|minor|majeur|major/.test(mk[4]))){ var pc=({c:0,d:2,e:4,f:5,g:7,a:9,b:11})[mk[2]]; if(mk[3]==='#'||mk[3]==='is') pc++; if(mk[3]==='b'||mk[3]==='es') pc--; r.key=(pc+12)%12; r.scale=/ma|gr/.test(mk[4])?'major':'minor'; }
    return r; }
  var KK_MA=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88], KK_MI=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
  function corr(a,b){ var ma=0,mb=0,n=12,i; for(i=0;i<n;i++){ ma+=a[i]; mb+=b[i]; } ma/=n; mb/=n; var s=0,sa=0,sb=0; for(i=0;i<n;i++){ s+=(a[i]-ma)*(b[i]-mb); sa+=(a[i]-ma)*(a[i]-ma); sb+=(b[i]-mb)*(b[i]-mb); } return s/Math.sqrt(sa*sb||1); }
  function expandNotes(r,maxB){ var out=[], L=r.loopLen||r.len; if(!r.notes||!L) return out; for(var k=0;k*L<r.len && k<64;k++) r.notes.forEach(function(n){ var b=r.start+k*L+n.t; if(n.t<L && b<r.start+r.len && b<maxB) out.push({b:b,d:n.d,n:n.n+(r.tp||0),v:n.v}); }); return out; }
  function midiHarmony(){ var end=Math.min(songEnd(),256), notes=[]; P.tracks.forEach(function(t){ if(t.type!=='inst'||isDrum(t.inst.kind)||t.mute) return; t.regions.forEach(function(r){ if(!r.muted) notes=notes.concat(expandNotes(r,end)); }); });
    if(notes.length<6) return null; var h=new Array(12).fill(0); notes.forEach(function(n){ h[n.n%12]+=n.d*(n.v/100); });
    var best=null; for(var k=0;k<12;k++){ var rot=function(p){ return p.map(function(_,i){ return p[(i-k+12)%12]; }); }, cm=corr(h,rot(KK_MA)), cn=corr(h,rot(KK_MI)); if(!best||cm>best.s) best={key:k,scale:'major',s:cm}; if(cn>best.s) best={key:k,scale:'minor',s:cn}; }
    var bars=Math.ceil(end/4), ch={}, TPL=[['',[0,4,7]],['m',[0,3,7]],['7',[0,4,7,10]],['m7',[0,3,7,10]],['maj7',[0,4,7,11]]];
    for(var b=0;b<bars;b++){ var v=new Array(12).fill(0), any=0; notes.forEach(function(n){ var o=Math.min(n.b+n.d,(b+1)*4)-Math.max(n.b,b*4); if(o>0){ v[n.n%12]+=o*(n.n<52?1.6:1); any++; } }); if(any<2) continue;
      var bs=-1,bc=null; for(var r0=0;r0<12;r0++) TPL.forEach(function(tp){ var sc=tp[1].reduce(function(a,x){ return a+v[(r0+x)%12]; },0)/Math.sqrt(tp[1].length)-0.35*v.reduce(function(a,x,i){ return a+(tp[1].some(function(q){ return (r0+q)%12===i; })?0:x); },0); if(sc>bs){ bs=sc; bc={root:r0,q:tp[0],name:NAMES[r0]+tp[0]}; } });
      if(bc) ch[b]=bc; }
    return {key:best.key, scale:best.scale, conf:best.s, chords:ch, n:notes.length}; }
  async function aiAudio(){ var list=[]; P.tracks.forEach(function(t){ if(t.type!=='audio'||t.mute) return; var r=t.regions.find(function(x){ return !x.muted && BUF[x.bufId]; }); if(r) list.push({t:t,r:r}); });
    if(!list.length) return null; var key=list.map(function(x){ return x.r.bufId; }).join('|'); if(AIC[key]) return AIC[key];
    var objs=list.slice(0,4).map(function(x){ return {buffer:BUF[x.r.bufId], name:x.t.name, role:/drum|rd-?8|beat|kick/i.test(x.t.name)?'drums':'auto'}; });
    AI.msg='Luistert naar je audio …'; paintAi(); var A=await DSP.analyze(objs,function(m){ AI.msg=m; paintAi(); });
    var roles={}; objs.forEach(function(o,i){ var u=o.use==='synth'?'stabs':o.use; roles[list[i].t.id]=u; });
    var ch={}; for(var i=0;i<list.length;i++){ if(objs[i]&&objs[i].use==='drums') continue; var r=list[i].r, b=BUF[r.bufId], sps=srcSpb(r), bars=Math.max(1,Math.min(64,Math.floor(r.len/4+0.01)));
      try{ var res=await DSP.chordTrack(b,r.offset||0,4*sps,bars,A.key,A.scale), sb=Math.floor(r.start/4); res.chords.forEach(function(c,k){ if(c && ch[sb+k]==null) ch[sb+k]={root:c.root,q:c.q,name:NAMES[c.root]+c.q}; }); }catch(e){} }
    var rec=null; try{ rec=REC.recommend(A); }catch(e){}
    return AIC[key]={A:A, roles:roles, chords:ch, style:rec&&rec.style, recs:rec&&rec.recs}; }
  async function aiAnalyze(){ var an={bpm:P.bpm, key:P.key, scale:P.scale, keySrc:'project', roles:{}, chords:{}, chordSrc:null, energy:3, style:P.gpStyle||null, styleSrc:P.gpStyle?'project':null, bars:Math.max(8,Math.ceil(songEnd()/4)), start:0, tracks:[]};
    var au=await aiAudio(), mh=midiHarmony();
    P.tracks.forEach(function(t){ if(t.type==='bus') return; var role=t.type==='audio'?(au&&au.roles[t.id])||(/drum|rd-?8|beat|kick/i.test(t.name)?'drums':'stabs'):roleOf(t); if(t.type==='inst'&&t.regions.some(function(r){ return r.player; })) role=t.regions.find(function(r){ return r.player; }).player.role;
      if(!t.regions.length) return; (an.roles[role]=an.roles[role]||[]).push(t.name); an.tracks.push({name:t.name, role:role, type:t.type, sound:t.type==='inst'?t.inst.preset:'audio'}); });
    if(Object.keys(chordMap()).length){ an.chordSrc='akkoordspoor'; an.chords=clone(chordMap()); }
    else if(au&&Object.keys(au.chords).length){ an.chordSrc='Chord ID uit je audio'; an.chords=au.chords; }
    else if(mh&&Object.keys(mh.chords).length){ an.chordSrc='herkend in je MIDI'; an.chords=mh.chords; }
    if(au){ an.key=au.A.key; an.scale=au.A.scale; an.keySrc='audio'; an.energy=au.A.energy; an.audioBpm=au.A.bpm; if(!an.style&&au.style){ an.style=au.style; an.styleSrc='audio-analyse'; } }
    else if(mh&&mh.conf>0.55){ an.key=mh.key; an.scale=mh.scale; an.keySrc='MIDI'; }
    var vel=[],cnt=0; P.tracks.forEach(function(t){ if(t.type==='inst') t.regions.forEach(function(r){ (r.notes||[]).forEach(function(n){ vel.push(n.v); }); cnt+=(r.notes||[]).length/Math.max(1,(r.loopLen||r.len)/4); }); });
    if(!au&&vel.length){ var mv=vel.reduce(function(a,b){ return a+b; },0)/vel.length; an.energy=Math.max(1,Math.min(5,Math.round(1+(mv-60)/15+Math.min(1.5,cnt/40)))); }
    var st=Infinity; P.tracks.forEach(function(t){ t.regions.forEach(function(r){ st=Math.min(st,r.start); }); }); an.start=isFinite(st)?Math.floor(st/4)*4:0;
    return an; }
  function aiPickSound(role,style,seed,req){ if(req&&req.sounds&&req.sounds[role]) return [req.sounds[role].kind, req.sounds[role].preset];
    var base=role==='perc'?['drums','Percussie hoog']:instFor(role,style); if(!seed) return base; var pool=[]; (ROLE_CATS[role]||[]).forEach(function(cid){ var c=SE.CATS.find(function(x){ return x.id===cid; }); if(c) c.items.forEach(function(x){ if(x[0]!=='sampler'&&x[0]!=='drumrack') pool.push(x); }); });
    if(role==='drums') pool=pool.filter(function(x){ return x[0]==='drums'; }); return pool.length?pool[(seed*7+role.length*3)%pool.length]:base; }
  function aiPlanLocal(an,req){ var style=req.style||an.style||'deep', E=req.energy||an.energy||3, parts=STYLES[style].parts, have=an.roles;
    var order=style==='ambient'?['pad','arp','bass','stabs','lead']:['drums','bass','stabs','pad','perc','arp','lead'];
    var want=req.roles.length?req.roles.slice():order.filter(function(r){ return parts[r] && !have[r]; }).slice(0,E>=4?5:E<=2?3:4);
    if(!req.roles.length && req.full) want=order.filter(function(r){ return parts[r] && !have[r]; });
    want=want.filter(function(r){ return req.exclude.indexOf(r)<0; }); if(!want.length && !req.roles.length) want=order.filter(function(r){ return parts[r] && req.exclude.indexOf(r)<0; }).slice(0,2);
    var tracks=want.map(function(role){ var snd=aiPickSound(role,style,AI.seed,req), cx=Math.max(0.1,Math.min(0.9,0.3+E*0.08+(role==='perc'||role==='arp'?0.1:0))), en=Math.max(0.15,Math.min(0.95,0.25+E*0.13));
      return {on:true, role:role, kind:snd[0], preset:snd[1], name:(PL_ROLE[role]||REC.ROLE_NL[role])+' · AI', cx:cx, en:en, why:aiWhy(role,an,have)}; });
    var chordsNeed=!Object.keys(an.chords).length, key=req.key!=null?req.key:an.key, scale=req.scale||(an.keySrc==='project'&&req.mood==='dark'?'minor':an.keySrc==='project'&&req.mood==='happy'?'major':an.scale);
    return {engine:'Lokaal', style:style, energy:E, key:key, scale:scale, bpm:req.bpm, full:req.full, bars:req.bars||(req.full?null:an.bars), start:an.start, chords:chordsNeed?null:an.chords, chordSrc:chordsNeed?'Groove Partner-progressie van '+STYLES[style].label:an.chordSrc, tracks:tracks,
      explain:'Stijl '+STYLES[style].label+(req.style?' (uit je wens)':an.styleSrc?' ('+an.styleSrc+')':'')+' · energie '+E+'/5 · '+(tracks.length?tracks.length+' nieuwe sporen die '+(chordsNeed?'de stijl-progressie':'je akkoorden')+' volgen':'geen nieuwe sporen nodig')+(req.full?' · volledig arrangement met intro, opbouw, break en drop':'')}; }
  function aiWhy(role,an,have){ var c=Object.keys(an.chords).length; return {drums:'Je project heeft nog geen drums; de groove is de basis van de track.',perc:'Percussie maakt de groove levendiger naast de drums.',bass:c?'De bassist speelt de grondtonen van je akkoorden.':'Een baslijn geeft de track fundament.',stabs:'Akkoord-stabs of keys vullen het middengebied met je harmonie.',pad:'Een pad lijmt alles aan elkaar en geeft ruimte.',arp:'Een arp of pluck geeft beweging in het hoog.',lead:'Een melodie geeft de track een hook.'}[role]+(have[role]?' (Je hebt al: '+have[role].join(', ')+'.)':''); }
  function aiSummary(an){ var ch=[], bars=Math.min(16,an.bars); for(var b=0;b<bars;b++){ var c=an.chords[b]; ch.push(c?c.name:'-'); }
    return 'Project: '+an.bpm+' BPM'+(an.audioBpm&&Math.abs(an.audioBpm-an.bpm)>0.5?' (audio-analyse: '+an.audioBpm+' BPM)':'')+', toonsoort '+NAMES[an.key]+' '+an.scale+' (bron: '+an.keySrc+'), lengte '+an.bars+' maten, energie '+an.energy+'/5, stijl '+(an.style||'onbekend')+'.\nAkkoorden per maat ('+(an.chordSrc||'geen')+'): '+ch.join(' ')+'\nBestaande sporen:\n'+(an.tracks.map(function(t){ return '- '+t.name+': rol '+t.role+', '+t.type+', klank '+t.sound; }).join('\n')||'- (leeg project)'); }
  function parseChordName(s){ var m=/^\s*([A-G])([#b]?)(maj9|maj7|m9|m7|sus4|dim|m|7|9)?\s*$/.exec(s||''); if(!m) return null; var pc=({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0); pc=(pc+12)%12; var q=m[3]||''; if(q==='9') q='7'; return {root:pc, q:q, name:NAMES[pc]+q}; }
  function findPreset(name){ var f=null; SE.CATS.forEach(function(c){ c.items.forEach(function(x){ if(!f && x[1].toLowerCase()===String(name||'').toLowerCase()) f=x; }); }); return f; }
  async function aiPlanClaude(an,req){ var key=''; try{ key=localStorage.getItem('gp-claude-key')||''; }catch(e){} if(!key) throw new Error('Vul eerst je Anthropic API-sleutel in (of kies Lokaal).');
    var snd=SE.CATS.filter(function(c){ return c.id!=='samplers'; }).map(function(c){ return c.label+' (rol '+(CAT_ROLE[c.id]||'stabs')+'): '+c.items.filter(function(x){ return x[0]!=='sampler'&&x[0]!=='drumrack'; }).map(function(x){ return x[1]; }).join(' | '); }).join('\n');
    var sys='Je bent een ervaren house- en techno-producer die een muzikant helpt in zijn browser-DAW "Groove Partner Studio". Je krijgt een analyse van zijn project en zijn wens. Bedenk welke sporen erbij moeten. Antwoord ALLEEN met één JSON-object, zonder uitleg eromheen, met dit schema:\n'+
      '{"style": stijl-id, "energy": 1-5, "key": "A"|"C#"|..., "scale": "minor"|"major"|"dorian"|"phrygian", "full": true|false (volledig arrangement met intro/opbouw/groove/break/drop/outro), "bars": aantal maten als full false, "chords": null of array van akkoordnamen per maat zoals ["Am7","Fmaj7","Cmaj7","G7"] (alleen als het project nog geen akkoorden heeft of de wens erom vraagt; gebruik qualities m, 7, m7, maj7, m9, maj9, sus4, dim), "tracks": [{"role": rol, "preset": exacte klanknaam uit de lijst, "name": korte spoornaam, "complexity": 0-1, "energy": 0-1, "why": één zin in het Nederlands}], "explain": 1-2 zinnen in het Nederlands}\n'+
      'Rollen: drums, perc, bass, stabs, pad, arp, lead. Elke rol wordt gespeeld door een Session Player die de akkoorden per maat volgt. Voeg geen rol toe die al goed gevuld is, tenzij de wens erom vraagt. Respecteer "zonder X".\nStijlen: '+STYLE_KEYS.map(function(k){ return k+' = '+STYLES[k].label; }).join('; ')+'\nKlanken per categorie:\n'+snd;
    var res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST', headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model:AI.model, max_tokens:2000, system:sys, messages:[{role:'user', content:aiSummary(an)+'\n\nWens van de muzikant: '+(req.raw||'Voeg passende sporen toe.')}]})});
    if(!res.ok){ var et=''; try{ var ej=await res.json(); et=ej.error&&ej.error.message; }catch(e){} throw new Error('Claude antwoordde met '+res.status+(et?': '+et:'')); }
    var j=await res.json(), txt=(j.content||[]).map(function(c){ return c.text||''; }).join(''), a=txt.indexOf('{'), b=txt.lastIndexOf('}'); if(a<0) throw new Error('Claude gaf geen plan terug.');
    var o=JSON.parse(txt.slice(a,b+1)), style=STYLES[o.style]?o.style:(req.style||an.style||'deep'), E=Math.max(1,Math.min(5,Math.round(+o.energy||3)));
    var tracks=(o.tracks||[]).filter(function(t){ return REC.ROLES.indexOf(t.role)>=0; }).slice(0,8).map(function(t){ var f=findPreset(t.preset)||instFor(t.role,style); return {on:true, role:t.role, kind:f[0], preset:f[1], name:String(t.name||PL_ROLE[t.role]).slice(0,40), cx:Math.max(0,Math.min(1,+t.complexity||0.5)), en:Math.max(0,Math.min(1,+t.energy||0.5)), why:String(t.why||'').slice(0,200)}; });
    var kp=parseChordName(o.key), sc=SCALES[o.scale]?o.scale:an.scale, chords=null;
    if(Array.isArray(o.chords)&&o.chords.length){ chords={}; var L=o.chords.map(parseChordName).filter(Boolean), tot=o.full?128:Math.max(L.length,+o.bars||an.bars); if(L.length) for(var i=0;i<tot;i++) chords[Math.floor(an.start/4)+i]=L[i%L.length]; }
    var useC=chords||(Object.keys(an.chords).length?an.chords:null);
    return {engine:'Claude ('+AI.model+')', style:style, energy:E, key:kp?kp.root:an.key, scale:sc, full:!!o.full, bars:o.full?null:Math.max(1,Math.min(256,+o.bars||an.bars)), start:an.start, chords:useC, chordSrc:chords?'voorgesteld door Claude':useC?an.chordSrc:'Groove Partner-progressie van '+STYLES[style].label, tracks:tracks, explain:String(o.explain||'').slice(0,400), chordsNew:!!chords}; }
  async function aiMakePlan(again){ if(AI.busy) return; var ta=document.querySelector('[data-aiprompt]'); if(ta) AI.prompt=ta.value; AI.busy=true; AI.msg='Analyseert je project …'; if(again) AI.seed++; paintAi();
    try{ var an=await aiAnalyze(); AI.an=an; var req=aiParse(AI.prompt); req.raw=AI.prompt; AI.msg=AI.mode==='claude'?'Claude denkt mee …':'Plan maken …'; paintAi();
      AI.plan=AI.mode==='claude'?await aiPlanClaude(an,req):aiPlanLocal(an,req); AI.msg=''; }
    catch(e){ AI.msg='⚠ '+(e.message||e); if(AI.mode==='claude'&&AI.an){ AI.plan=aiPlanLocal(AI.an,Object.assign(aiParse(AI.prompt),{raw:AI.prompt})); AI.plan.explain='Claude lukte niet, dit is het lokale plan. '+AI.plan.explain; } }
    AI.busy=false; if(tab==='ai') renderPane(); }
  var AI_SECS=[['Intro',16,-0.3,-0.15],['Opbouw',16,-0.1,0],['Groove',32,0,0],['Break',16,-0.35,0.1],['Drop',32,0.25,0.15],['Groove 2',16,0.05,0.05],['Outro',16,-0.3,-0.2]];
  var AI_ACT={drums:['Intro','Opbouw','Groove','Drop','Groove 2','Outro'], perc:['Opbouw','Groove','Drop','Groove 2'], bass:['Opbouw','Groove','Drop','Groove 2'], stabs:['Groove','Drop','Groove 2'], arp:['Groove','Break','Drop'], pad:['Intro','Break','Drop','Outro'], lead:['Break','Drop']};
  function aiApply(){ var pl=AI.plan; if(!pl) return; var on=pl.tracks.filter(function(t){ return t.on; }); if(!on.length && !pl.chords){ toast('Zet minstens één spoor aan in het plan.'); return; }
    pushUndo(); stop(); P.gpStyle=pl.style; if(pl.key!=null) P.key=pl.key; if(pl.scale) P.scale=pl.scale; if(pl.bpm) P.bpm=pl.bpm;
    var sb=Math.floor((pl.start||0)/4), total=pl.full?AI_SECS.reduce(function(a,s){ return a+s[1]; },0):(pl.bars||8);
    if(pl.chords && (pl.chordsNew || !Object.keys(chordMap()).length)) P.ctr=clone(pl.chords);
    if(!Object.keys(chordMap()).length){ var o=Object.assign(gpDefaults('stabs'),{style:pl.style,key:P.key,scale:P.scale,bars:8}), p=REC.buildPart(o), m=chordMap();
      for(var b=0;b<total;b++){ var c=p.chords[b%p.chords.length], nm=c.name.replace(NAMES[c.root],''), q=/^m7|^m9/.test(nm)?'m7':/^m/.test(nm)?'m':/maj/.test(nm)?'maj7':/7|9/.test(nm)?'7':''; m[sb+b]={root:c.root,q:q,name:NAMES[c.root]+q}; } }
    var first=null, var0=AI.seed+1;
    on.forEach(function(x,ix){ var t=makeTrack('inst',x.name,x.kind,x.preset); P.tracks.push(t);
      var mk=function(start,len,den,dcx){ var r={id:uid(), start:start, len:len, loopLen:len, notes:[], player:{role:x.role, style:pl.style, cx:Math.max(0,Math.min(1,x.cx+(dcx||0))), en:Math.max(0.05,Math.min(1,x.en+(den||0))), fills:0.5, follow:true, variant:var0+ix}}; t.regions.push(r); genPlayer(t,r); r._sig=playerSig(r); return r; };
      if(pl.full){ var pos=sb; AI_SECS.forEach(function(s){ if((AI_ACT[x.role]||AI_ACT.stabs).indexOf(s[0])>=0){ var r=mk(pos*4,s[1]*4,s[2],s[3]); if(!first) first={t:t,r:r}; } pos+=s[1]; }); }
      else { var r2=mk(sb*4,total*4); if(!first) first={t:t,r:r2}; } });
    if(pl.full){ var pos=sb; P.markers=AI_SECS.map(function(s){ var m={id:uid(), b:pos*4, name:s[0]}; pos+=s[1]; return m; }); P.loop.on=false; }
    else if(!P.loop.on){ P.loop={on:true,start:sb,end:sb+Math.min(total,8)}; }
    P.bars=Math.max(P.bars||64,sb+total+8); if(first) setSel(first.t.id,first.r.id);
    changed(); toast('✦ '+on.length+' sporen toegevoegd'+(pl.full?' · volledig arrangement van '+total+' maten':'')+' · ⌘Z maakt alles in één keer ongedaan'); AI.plan.applied=true; renderPane(); }
  function paintAi(){ var s=document.querySelector('.aistat'); if(s){ s.textContent=AI.msg; s.classList.toggle('busy',AI.busy); } var b=document.querySelector('[data-ai="plan"]'); if(b) b.disabled=AI.busy; }
  function soundOpts(role,cur){ var h=''; (ROLE_CATS[role]||[]).forEach(function(cid){ var c=SE.CATS.find(function(x){ return x.id===cid; }); if(!c) return; h+='<optgroup label="'+esc(c.ic+' '+c.label)+'">'+c.items.filter(function(x){ return x[0]!=='sampler'&&x[0]!=='drumrack'&&(role!=='drums'||x[0]==='drums'); }).map(function(x){ var v=x[0]+'|'+x[1]; return '<option value="'+esc(v)+'"'+(v===cur?' selected':'')+'>'+esc(x[1])+'</option>'; }).join('')+'</optgroup>'; });
    if(cur && h.indexOf('value="'+esc(cur)+'"')<0) h='<option value="'+esc(cur)+'" selected>'+esc(cur.split('|')[1])+'</option>'+h; return h; }
  function aiHTML(){ var an=AI.an, pl=AI.plan, key='';
    try{ key=localStorage.getItem('gp-claude-key')||''; }catch(e){}
    var h='<div class="rack">'+dev('✦ AI-producer','<textarea class="aiin" data-aiprompt placeholder="Wat moet erbij? Bijvoorbeeld: warme deep house met Rhodes en een rollende bas, zonder lead. Of: maak er een volledig nummer van.">'+esc(AI.prompt)+'</textarea>'+
        '<div class="chips">'+AI_CHIPS.map(function(c,i){ return '<button data-aichip="'+i+'">'+esc(c)+'</button>'; }).join('')+'</div>'+
        '<div class="srw aiact"><button class="hwb big" data-ai="plan"'+(AI.busy?' disabled':'')+'>✦ Analyseer en maak een plan</button>'+HS('ai.mode',[['local','Lokaal','Werkt altijd, gratis, in je browser'],['claude','Claude','Slimmer: gebruikt je eigen Anthropic API-sleutel']],AI.mode)+'<span class="aistat'+(AI.busy?' busy':'')+'">'+esc(AI.msg)+'</span></div>'+
        (AI.mode==='claude'?'<div class="aikey"><label class="wsel"><span>API-sleutel (blijft in deze browser)</span><input type="password" data-aikey value="'+esc(key)+'" placeholder="sk-ant-…" autocomplete="off"></label><label class="wsel"><span>Model</span><select data-aimodel>'+[['claude-sonnet-5-6','Sonnet (aanbevolen)'],['claude-haiku-5-5','Haiku (snel, goedkoop)'],['claude-opus-5-6','Opus (meest doordacht)']].map(function(m){ return '<option value="'+m[0]+'"'+(m[0]===AI.model?' selected':'')+'>'+m[1]+'</option>'; }).join('')+'</select></label>'+
          '<span class="mini">De analyse (tempo, toonsoort, akkoorden, sporen) en je wens gaan naar Claude; je audio zelf niet. Kosten per plan zijn meestal minder dan een cent. Maak een sleutel op console.anthropic.com.</span></div>':''),{c:'#b48cff',cls:'aidev',w:460});
    if(an){ var chs=[]; for(var b=0;b<Math.min(16,an.bars);b++){ var c=an.chords[Math.floor(an.start/4)+b]||an.chords[b]; chs.push(c?c.name:'·'); }
      h+=dev('Analyse',LCD(NAMES[an.key]+' '+esc(SCALES[an.scale]?SCALES[an.scale].label:an.scale),'Toonsoort · '+esc(an.keySrc))+
        '<div class="srw"><div class="dlcd sm"><small>Tempo</small><b>'+an.bpm+'</b></div><div class="dlcd sm"><small>Energie</small><b>'+an.energy+'/5</b></div><div class="dlcd sm"><small>Maten</small><b>'+an.bars+'</b></div></div>'+
        '<span class="mini">Akkoorden ('+esc(an.chordSrc||'nog geen')+')</span><div class="cchips">'+chs.map(function(c){ return '<i>'+esc(c)+'</i>'; }).join('')+'</div>'+
        '<span class="mini">Al aanwezig</span><div class="cchips roles">'+(Object.keys(an.roles).map(function(r){ return '<i title="'+esc(an.roles[r].join(', '))+'">'+esc(PL_ROLE[r]||REC.ROLE_NL[r]||r)+'</i>'; }).join('')||'<i>niets</i>')+'</div>'+
        (an.audioBpm&&Math.abs(an.audioBpm-an.bpm)>0.5?'<span class="mini warn">Je audio lijkt '+an.audioBpm+' BPM, het project staat op '+an.bpm+'.</span>':''),{cls:'narrow aian',w:250,c:'#5aa0ff'}); }
    if(pl){ h+=dev('Plan',
        '<p class="aiexp">'+esc(pl.explain)+'</p><div class="srw"><div class="dlcd sm"><small>Stijl</small><b>'+esc(STYLES[pl.style].label.split('·').pop().trim())+'</b></div><div class="dlcd sm"><small>Toonsoort</small><b>'+NAMES[pl.key]+' '+esc(SCALES[pl.scale]?SCALES[pl.scale].label.split(' ')[0]:'')+'</b></div><div class="dlcd sm"><small>Vorm</small><b>'+(pl.full?'Heel nummer':(pl.bars||8)+' maten')+'</b></div></div>'+
        '<span class="mini">Akkoorden: '+esc(pl.chordSrc)+'</span>'+
        '<div class="aitr">'+(pl.tracks.length?pl.tracks.map(function(t,i){ return '<div class="aitrk'+(t.on?'':' off')+'">'+LED('data-aion="'+i+'"',t.on)+'<div class="ainm"><b>'+esc(t.name)+'</b><small>'+esc(t.why)+'</small></div><select data-aipre="'+i+'">'+soundOpts(t.role,t.kind+'|'+t.preset)+'</select><button data-aiprev="'+i+'" title="Luister naar deze klank">▶</button></div>'; }).join(''):'<span class="mini">Geen nieuwe sporen: je project heeft deze rollen al. Vraag iets specifieks, bijvoorbeeld "voeg een arp toe".</span>')+'</div>'+
        '<div class="srw aiact"><button class="hwb big" data-ai="go"'+(pl.tracks.some(function(t){ return t.on; })?'':' disabled')+'>＋ Voeg toe aan project</button><button class="hwb" data-ai="again">↻ Andere variant</button>'+(pl.applied?'<span class="mini ok">✓ Toegevoegd · ⌘Z om terug te gaan</span>':'')+'</div>'+
        '<span class="mini">Engine: '+esc(pl.engine)+' · Nieuwe sporen zijn Session Players: ze volgen je akkoordspoor, en met het XY-vlak in de editor maak je ze eenvoudiger of drukker.</span>',{c:'#4fd37a',cls:'aiplan',w:520}); }
    else if(!an) h+=dev('Hoe werkt het?','<span class="mini">1. Zet je sporen in het project: audio van je RD-8 of Nord, MIDI of Groove Partner-patronen.<br>2. Beschrijf wat je wilt, of laat het leeg: dan vult de AI aan wat ontbreekt.<br>3. De AI luistert naar tempo, toonsoort en akkoorden (Chord ID) en kijkt welke rollen er al zijn.<br>4. Je krijgt een plan met sporen en klanken; pas het aan en voeg het toe.<br><br><b>Lokaal</b> werkt altijd en gratis. <b>Claude</b> begrijpt vrije tekst veel beter ("iets als Ben Böhmer maar donkerder") en kiest zelf akkoorden, klanken en vorm.</span>',{cls:'narrow',w:330});
    return h+'</div>'; }
  // ---------- plug-in-vensters (zoals in Logic) ----------
  var WINS=[], wdrag=null;
  var PLUG_UI={
    chorus:[['rate','Snelheid',0.05,5,'Hz'],['depth','Diepte',0,1,'%'],['mix','Mix',0,1,'%']],
    phaser:[['rate','Snelheid',0.02,4,'Hz'],['depth','Diepte',0,1,'%'],['fb','Feedback',0,0.85,'%'],['mix','Mix',0,1,'%']],
    tape:[['time','Tijd',[[0.25,'1/16'],[0.5,'1/8'],[0.75,'3/16'],[1,'1/4'],[1.5,'3/8'],[2,'1/2']]],['fb','Feedback',0,0.9,'%'],['tone','Toon',500,9000,'Hz'],['wow','Wow & flutter',0,1,'%'],['mix','Mix',0,1,'%']],
    crush:[['bits','Bits',2,16,'bit'],['lp','Samplerate-filter',500,16000,'Hz'],['mix','Mix',0,1,'%']],
    autofilter:[['type','Type',[['lowpass','Laagdoorlaat'],['bandpass','Banddoorlaat'],['highpass','Hoogdoorlaat']]],['freq','Frequentie',100,6000,'Hz'],['res','Resonantie',0.5,20,''],['rate','LFO',[[0.5,'1/8'],[1,'1/4'],[2,'1/2'],[4,'1 maat'],[8,'2 maten'],[16,'4 maten']]],['depth','Diepte',0,1,'%']],
    sat:[['drive','Drive',0,1,'%'],['tone','Toon',-12,12,'dB'],['mix','Mix',0,1,'%'],['out','Uitgang',-12,6,'dB']]};
  function fmtU(u){ return function(v){ return u==='%'?Math.round(v*100)+'%':u==='Hz'?(v>=1000?(v/1000).toFixed(1)+' kHz':(v<10?v.toFixed(2):Math.round(v))+' Hz'):u==='dB'?(v>0?'+':'')+v.toFixed(1)+' dB':u==='bit'?Math.round(v)+' bit':(+v).toFixed(2); }; }
  function openWin(tid,what){ var key=tid+':'+what, w=WINS.find(function(x){ return x.key===key; }); if(w){ WINS=WINS.filter(function(x){ return x!==w; }); WINS.push(w); }
    else WINS.push({key:key, tid:tid, what:what, x:Math.min(innerWidth-420,300+WINS.length*34), y:Math.min(innerHeight-360,150+WINS.length*30)}); renderWins(); }
  function kn(id,label,obj,key,min,max,def,fmt,big){ return '<div class="wk">'+knobHTML(id,{label:label,min:min,max:max,def:def,get:function(){ return obj[key]==null?def:obj[key]; },set:function(v){ obj[key]=v; },fmt:fmt},big?'big':'')+'<span>'+label+'</span></div>'; }
  function lkn(id,label,obj,key,lo,hi,def){ var L=Math.log(hi/lo); return '<div class="wk">'+knobHTML(id,{label:label,min:0,max:1,def:Math.log(def/lo)/L,get:function(){ return Math.log((obj[key]||def)/lo)/L; },set:function(v){ obj[key]=Math.round(lo*Math.exp(v*L)); },fmt:function(v){ return fmtU('Hz')(lo*Math.exp(v*L)); }},'big')+'<span>'+label+'</span></div>'; }
  function winHTML(w){ if(w.tid==='__master') return '<div class="pwin wide" data-win="'+w.key+'" style="left:'+w.x+'px;top:'+w.y+'px;--c:#e8bf3e"><div class="pwh"><span class="pwdot"></span><b>Mastering Assistant</b><small>Stereo Out</small><button data-pwx="'+w.key+'" title="Sluiten">✕</button></div><canvas class="pwv ma" data-pwv="ma" data-win2="'+w.key+'"></canvas>'+maHTML()+'</div>';
    var t=T(w.tid); if(!t) return ''; var k=w.key, title='', body='', viz='', plug=null;
    if(w.what==='ceq'){ t.ins=t.ins||{}; title='Channel EQ'; viz='eq'; body=kn(k+'lo','Laag 120 Hz',t.ins,'low',-12,12,0,fmtU('dB'),1)+kn(k+'mi','Midden 1 kHz',t.ins,'mid',-12,12,0,fmtU('dB'),1)+kn(k+'hi','Hoog 8 kHz',t.ins,'high',-12,12,0,fmtU('dB'),1); }
    else if(w.what==='comp'){ t.ins=t.ins||{}; title='Compressor & Drive'; viz='comp'; body=kn(k+'c','Compressie',t.ins,'comp',0,1,0,fmtU('%'),1)+kn(k+'d','Drive',t.ins,'drive',0,1,0,fmtU('%'),1); }
    else if(w.what==='filt'){ title='Kanaalfilter'; viz='filt'; body=lkn(k+'f','Cutoff',t.fx,'cutoff',60,20000,20000); }
    else if(w.what==='inst'){ var ip=t.inst.params; title=t.inst.preset; viz='adsr';
      if(t.inst.kind==='bass'||t.inst.kind==='poly') body=lkn(k+'cut','Filter',ip,'cut',80,12000,1200)+kn(k+'res','Resonantie',ip,'res',0.1,20,1,fmtU(''))+kn(k+'env','Filter-env',ip,'env',0,1,0.3,fmtU('%'))+kn(k+'dec','Env-tijd',ip,'dec',0.02,2,0.2,function(v){ return v.toFixed(2)+' s'; })+
        kn(k+'att','Attack',ip,'att',0.001,2,0.005,function(v){ return v.toFixed(3)+' s'; })+kn(k+'rel','Release',ip,'rel',0.02,3,0.1,function(v){ return v.toFixed(2)+' s'; })+kn(k+'det','Ontstemming',ip,'det',0,40,0,function(v){ return Math.round(v)+' ct'; })+
        kn(k+'vib','Vibrato',ip,'vib',0,40,0,function(v){ return Math.round(v)+' ct'; })+kn(k+'sub','Sub-osc',ip,'sub',0,1,0,fmtU('%'))+kn(k+'noi','Ruis',ip,'noise',0,3,0,fmtU(''))+kn(k+'pk','Volume',ip,'peak',0.005,0.5,0.1,fmtU(''));
      else if(t.inst.kind==='keys') body=lkn(k+'cut','Helderheid',ip,'cut',500,12000,4000)+kn(k+'pk','Volume',ip,'peak',0.02,0.4,0.12,fmtU(''));
      else if(t.inst.kind==='drums') body=kn(k+'tu','Toonhoogte',ip,'tune',-12,12,0,function(v){ return Math.round(v)+' st'; },1)+kn(k+'dc','Uitsterftijd',ip,'decay',0.3,2.5,1,function(v){ return v.toFixed(2)+'×'; },1);
      else { body='<p class="note">Sampler en drum rack stel je in bij het tabblad Instrument.</p><button data-openinst="'+t.id+'">Open Instrument-tab</button>'; viz=''; } }
    else { plug=(t.plugins||[]).find(function(x){ return x.id===w.what; }); if(!plug) return ''; title=SE.PLUG_NL[plug.type]; var pr=plug.params=plug.params||clone(SE.PLUG_DEF[plug.type]); viz=plug.type;
      body=PLUG_UI[plug.type].map(function(q){ if(Array.isArray(q[2])) return '<label class="wsel"><span>'+q[1]+'</span><select data-pwsel="'+t.id+':'+plug.id+':'+q[0]+'">'+q[2].map(function(o){ return '<option value="'+o[0]+'"'+(String(pr[q[0]])===String(o[0])?' selected':'')+'>'+o[1]+'</option>'; }).join('')+'</select></label>';
        return kn(k+q[0],q[1],pr,q[0],q[2],q[3],SE.PLUG_DEF[plug.type][q[0]],fmtU(q[4]),1); }).join(''); }
    return '<div class="pwin" data-win="'+k+'" style="left:'+w.x+'px;top:'+w.y+'px;--c:'+t.color+'"><div class="pwh"><span class="pwdot"></span><b>'+esc(title)+'</b><small>'+esc(t.name)+'</small>'+
      (plug?'<button data-pwpow="'+k+'" class="'+(plug.on!==false?'on':'')+'" title="Aan/uit">⏻</button><button data-pwdel="'+k+'" title="Verwijder effect">🗑</button>':'')+'<button data-pwx="'+k+'" title="Sluiten">✕</button></div>'+
      (viz?'<canvas class="pwv" data-pwv="'+viz+'" data-win2="'+k+'"></canvas>':'')+'<div class="pwb">'+body+'</div></div>'; }
  function renderWins(){ $('sWins').innerHTML=WINS.map(winHTML).join(''); paintWins(); }
  function paintWins(){ document.querySelectorAll('.pwv').forEach(function(cv){ var w=WINS.find(function(x){ return x.key===cv.dataset.win2; }); if(!w) return; if(cv.dataset.pwv==='ma'){ maDraw(cv); return; } var t=T(w.tid); if(!t) return; var kind=cv.dataset.pwv;
    if(kind==='eq'){ eqDraw(cv,t.ins); return; }
    var W=cv.clientWidth||360, H=cv.clientHeight||90, d=devicePixelRatio||1; cv.width=W*d; cv.height=H*d; var g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.fillStyle='#0f1214'; g.fillRect(0,0,W,H);
    g.strokeStyle='#22282d'; for(var gx=0;gx<W;gx+=W/8){ g.beginPath(); g.moveTo(gx,0); g.lineTo(gx,H); g.stroke(); } g.strokeStyle=t.color; g.lineWidth=2; g.beginPath();
    var pl=(t.plugins||[]).find(function(x){ return x.id===w.what; }), q=pl?Object.assign({},SE.PLUG_DEF[pl.type],pl.params):{};
    var f=function(x){ var X=x/W;
      if(kind==='comp'){ var c=(t.ins||{}).comp||0, th=1-c*0.6, inn=X, out=inn<th?inn:th+(inn-th)/(1+c*7); return (1-out)*H; }
      if(kind==='filt'){ var fr=30*Math.pow(18000/30,X), fc=t.fx.cutoff, r=fr/fc, db=-10*Math.log10(1+Math.pow(r,4)); return Math.min(H,(0.2-db/40)*H); }
      if(kind==='adsr'){ var ip=t.inst.params, a=ip.att||0.005, dc=ip.dec||0.2, rl=ip.rel||0.1, su=ip.sus==null?1:ip.sus, tot=a+dc+0.6+rl, tt=X*tot, v;
        if(tt<a) v=tt/a; else if(tt<a+dc) v=1-(1-su)*(tt-a)/dc; else if(tt<a+dc+0.6) v=su; else v=su*Math.max(0,1-(tt-a-dc-0.6)/rl); return (1-v*0.85)*H-4; }
      if(kind==='tape'){ var rep=q.time||0.75, k2=Math.floor(X*4/ (rep/2)), amp=Math.pow(q.fb||0.4,k2); return (X*4/(rep/2))%1<0.05?(1-amp*0.9)*H:H-2; }
      if(kind==='crush'){ var lv=Math.pow(2,Math.round(q.bits||8)-1), sv=Math.sin(X*Math.PI*4); return (0.5-Math.round(sv*lv)/lv*0.42)*H; }
      var rate=q.rate||0.6, sh=kind==='autofilter'?(1-2*Math.abs(((X*4/ (q.rate||4)*4)%1)-0.5)*2):Math.sin(X*Math.PI*2*Math.max(1,rate*2)); if(kind==='sat'){ var dr=1+(q.drive||0)*12, sv2=Math.sin(X*Math.PI*4); return (0.5-Math.tanh(sv2*dr)/Math.tanh(dr)*0.42)*H; }
      return (0.5-sh*0.4*(q.depth==null?0.5:q.depth+0.2))*H; };
    for(var x=0;x<=W;x+=2){ var y=f(x); x?g.lineTo(x,y):g.moveTo(x,y); } g.stroke(); }); }
  function addPlugMenu(tid,x,y){ var t=T(tid); openCtx(x,y,['Effect toevoegen aan '+t.name].concat(Object.keys(SE.PLUG_NL).map(function(k){ return {l:SE.PLUG_NL[k], f:function(){ pushUndo(); t.plugins=t.plugins||[]; var pl={id:uid(), type:k, on:true, params:clone(SE.PLUG_DEF[k])}; t.plugins.push(pl); changed(); openWin(tid,pl.id); toast(SE.PLUG_NL[k]+' toegevoegd aan '+t.name); }}; }))); }

  // ---------- bibliotheek ----------
  var LIB={open:false, tab:'pat', style:null, playing:null};
  var ROLE_C={drums:'#e23b2e',perc:'#ff8a2a',bass:'#4fc3f7',stabs:'#f2c14e',pad:'#9d8cff',arp:'#6ee7a8',lead:'#ff6b9a'};
  var KIND_IC={drums:'🥁',bass:'〰',poly:'≋',keys:'🎹',audio:'🎙'};
  function renderLib(){
    var el=$('sLib'); el.hidden=!LIB.open; $('sLibBtn').classList.toggle('on',LIB.open); if(!LIB.open) return;
    var st=LIB.style||P.gpStyle||'deep', h='<div class="lt"><button data-lt="pat" class="'+(LIB.tab==='pat'?'on':'')+'">Patronen</button><button data-lt="snd" class="'+(LIB.tab==='snd'?'on':'')+'">Klanken</button><button data-lt="tpl" class="'+(LIB.tab==='tpl'?'on':'')+'">Sjablonen</button></div><div class="lb">';
    if(LIB.tab==='pat'){
      h+='<select data-lstyle aria-label="Stijl">'+STYLE_KEYS.map(function(k){ return '<option value="'+k+'"'+(k===st?' selected':'')+'>'+esc(STYLES[k].label)+'</option>'; }).join('')+'</select>'+
        '<p class="note">Alles in '+NAMES[P.key]+' '+SCALES[P.scale].label.toLowerCase()+'. ▶ = luisteren, sleep naar een spoor of klik + voor de afspeelkop.</p>';
      REC.ROLES.forEach(function(role){ var inStyle=!!STYLES[st].parts[role];
        h+='<h4 style="--c:'+ROLE_C[role]+'"><i></i>'+REC.ROLE_NL[role]+(inStyle?'':' <small>(past minder bij deze stijl)</small>')+'</h4>';
        for(var v=1;v<=6;v++){ var id=role+':'+v, info=JSON.stringify({kind:'pat', role:role, style:st, variant:v, bars:4});
          h+='<div class="litem'+(inStyle?'':' dim')+'" draggable="true" data-lp=\''+esc(info)+'\' style="--c:'+ROLE_C[role]+'"><button data-lprev="'+id+'" class="'+(LIB.playing===id?'on':'')+'" aria-label="Luister">'+(LIB.playing===id?'■':'▶')+'</button><span>'+REC.ROLE_NL[role]+' · variant '+v+'</span><button data-ladd title="Op de afspeelkop zetten">+</button></div>'; }
      });
    } else if(LIB.tab==='snd'){
      var t=selTrack();
      h+='<p class="note">▶ = luisteren. <b>Gebruik</b> zet de klank op het gekozen spoor'+(t&&t.type==='inst'?' ('+esc(t.name)+')':'')+'; sleep naar een lege plek voor een nieuw spoor.</p>';
      var q=(LIB.q||'').toLowerCase(); h+='<input class="lsearch" data-lsearch="1" placeholder="Zoek in '+SE.CATS.reduce(function(a,c){ return a+c.items.length; },0)+' klanken …" value="'+esc(LIB.q||'')+'">';
      LIB.fold=LIB.fold||{};
      SE.CATS.forEach(function(c){ var its=c.items.filter(function(x){ return !q || sndHit(x,c,q); }); if(!its.length) return; var open=q||LIB.fold[c.id];
        h+='<h4 class="lcat" data-lfold="'+c.id+'" style="--c:#888">'+(open?'▾':'▸')+' '+c.ic+' '+c.label+' <small>('+its.length+')</small></h4>'; if(!open) return;
        its.forEach(function(x){ var k=x[0], pr=x[1], id='s:'+k+':'+pr, info=JSON.stringify({kind:'snd', ikind:k, preset:pr});
          h+='<div class="litem" draggable="true" data-lp=\''+esc(info)+'\'><button data-lprev="'+esc(id)+'" class="'+(LIB.playing===id?'on':'')+'">'+(LIB.playing===id?'■':'▶')+'</button><span>'+esc(pr)+'</span><button data-luse title="Gebruik op gekozen spoor">Gebruik</button></div>'; }); });
    } else {
      h+='<p class="note">Begin een nieuw project met een complete groove. Je huidige project blijft bewaard onder Projecten.</p>';
      STYLE_KEYS.forEach(function(k){ var S=STYLES[k]; h+='<button class="ltpl" data-tplnew="'+k+'"><b>'+esc(S.label)+'</b><small>'+S.bpm+' BPM · '+REC.ROLES.filter(function(r){ return S.parts[r]; }).map(function(r){ return REC.ROLE_NL[r].toLowerCase(); }).join(', ')+'</small></button>'; });
    }
    el.innerHTML=h+'</div>';
  }
  function libPreview(id,info){
    if(LIB.playing===id){ SE.stopAudition(); LIB.playing=null; renderLib(); return; }
    if(SE.isPlaying()) stop();
    var notes, L, inst;
    if(info.kind==='pat'){ var o=Object.assign(gpDefaults(info.role),{style:info.style, variant:info.variant, swing:STYLES[info.style].swing, chord:STYLES[info.style].chord, bars:4, prog:(P.gpLast&&P.gpLast.prog)||1}); if(o.role==='perc') o.ch=10;
      var pt=REC.buildPart(o); notes=pt.notes.map(function(n){ return {t:n.t/PPQ, d:n.d/PPQ, n:n.n, v:n.v}; }); L=pt.beats; var ik=instFor(o.role,o.style); inst={kind:ik[0], preset:ik[1], params:SE.PRESETS[ik[0]][ik[1]]}; }
    else { inst={kind:info.ikind, preset:info.preset, params:SE.PRESETS[info.ikind][info.preset]}; L=8; var r0=48+P.key;
      if(isDrum(info.ikind)) notes=[0,1,2,3,4,5,6,7].map(function(b){ return {t:b, d:0.25, n:36, v:110}; }).concat([1,3,5,7].map(function(b){ return {t:b, d:0.25, n:39, v:100}; })).concat([0.5,1.5,2.5,3.5,4.5,5.5,6.5,7.5].map(function(b){ return {t:b, d:0.25, n:46, v:90}; }));
      else if(info.ikind==='bass') notes=[0,0.75,1.5,2.5,3,4,4.75,5.5,6.5,7].map(function(b,i){ return {t:b, d:0.4, n:r0-12+(i%4===3?7:0), v:105}; });
      else { var ch=chordFrom(r0+12,4); notes=ch.map(function(n){ return {t:0, d:3.5, n:n, v:95}; }).concat(chordFrom(r0+17,4).map(function(n){ return {t:4, d:3.5, n:n, v:95}; })); } }
    SE.audition(P,inst,notes,L,info.kind==='pat'?2:1); LIB.playing=id; renderLib();
  }
  SE.audition.onEnd=function(){ LIB.playing=null; if(LIB.open) renderLib(); if(!$('sAdd').hidden) renderAdd(); };
  function newFromTemplate(style,inPlace){
    stop(); var S=STYLES[style];
    if(!inPlace){ var key=P.key, scale=S.scale||P.scale; P=newProject(); P.id=uid(); P.key=key; P.scale=scale; BUF={}; undoStack=[]; }
    else pushUndo();
    P.tracks=[]; P.bpm=S.bpm; P.gpStyle=style; P.name=S.label.replace(/^.*· /,'')+' · '+NAMES[P.key]; SE.setBpm(P.bpm);
    var o=gpDefaults('drums'); o.style=style; o.swing=S.swing; o.chord=S.chord; o.prog=1+Math.floor(Math.random()*20); o.variant=1+Math.floor(Math.random()*30); P.gpLast=clone(o);
    REC.ROLES.filter(function(k){ return S.parts[k]; }).forEach(function(role){ var oo=Object.assign({},o,{role:role}); if(role==='perc') oo.ch=10; var ik=instFor(role,style), t=makeTrack('inst',REC.ROLE_NL[role],ik[0],ik[1]); t.color=ROLE_C[role]; P.tracks.push(t); t.regions.push(gpRegion(oo,0,32)); });
    P.tracks.push(makeTrack('audio','Audio (opname)'));
    P.loop={on:true,start:0,end:8}; playhead=0; setSel(P.tracks[0].id,P.tracks[0].regions[0].id); tab='editor'; changed(); toast(S.label+': klaar · druk op spatie');
  }

  // ---------- nieuw-spoor-venster ----------
  var ADD={cat:'drums', pick:null, count:1, region:true, gp:false};
  var CAT_ROLE={drums:'drums',perc:'perc',bass:'bass',keys:'stabs',ep:'stabs',organ:'stabs',pads:'pad',leads:'lead',stabs:'stabs',plucks:'arp',mallets:'arp',strings:'pad',brass:'lead',guitar:'stabs',voice:'pad',world:'arp',fx:'pad',samplers:'drums',user:'bass'};
  function sndHit(x,c,q){ return (x[1]+' '+c.label+' '+(CAT_TXT[c.id]||'')+' '+x[0]).toLowerCase().indexOf(q)>=0; }
  var CAT_TXT={drums:'909, 808, 707, 606, CR-78, Linn, akoestisch',perc:'Latin, percussie',bass:'Analoog, sub, acid, 808, upright, slap',keys:'Vleugel, buffet, house, honky-tonk',ep:'Rhodes, Wurli, DX, suitcase, clavinet',organ:'M1, drawbar, jazz, rock, kerk',pads:'Warm, shimmer, sweep, trance, strings',leads:'Square, saw, trance, acid, chiptune',stabs:'Dub, Chicago, Detroit, rave',plucks:'Sequence, trance, acid, bel',mallets:'Vibes, marimba, celesta, bellen',strings:'Strijkers, cello, pizzicato, harp',brass:'Trompet, hoorn, klarinet, fluit',guitar:'Clean, funk, nylon, banjo, sitar',voice:'Koor aah/ooh, vocal pad, formant',world:'Steeldrum, mbira, koto, panfluit',fx:'Riser, impact, wind, laser',samplers:'Eigen samples, slices, drum rack',user:'Je eigen bewaarde klanken'};
  function openAddTrack(){ renderAdd(); $('sAdd').hidden=false; }
  function catById(id){ return SE.CATS.find(function(c){ return c.id===id; }); }
  function renderAdd(){
    var c=ADD.cat==='audio'?null:catById(ADD.cat), keys=c?c.items.map(function(x){ return x.join('|'); }):[];
    if(c && keys.indexOf(ADD.pick)<0) ADD.pick=keys[0];
    var q=(ADD.q||'').toLowerCase();
    if(q){ var hits=[]; SE.CATS.forEach(function(cc){ cc.items.forEach(function(x){ if(sndHit(x,cc,q)) hits.push([x,cc]); }); });
      if(hits.length && (!c || !hits.some(function(hh){ return hh[0].join('|')===ADD.pick; }))){ ADD.pick=hits[0][0].join('|'); c=hits[0][1]; ADD.cat=c.id; } }
    var h='<h3>Nieuw spoor</h3><input class="lsearch" data-aq="1" placeholder="Zoek een klank, bijv. rhodes, 808, koor, sitar …" value="'+esc(ADD.q||'')+'"><div class="kcards">'+'<button class="kcard'+(ADD.cat==='audio'?' on':'')+'" data-ak="audio"><span class="ic">🎙</span><b>Audio</b><small>RD-8, Nord of een bestand</small></button>'+
      SE.CATS.map(function(x){ return '<button class="kcard'+(x.id===ADD.cat?' on':'')+'" data-ak="'+x.id+'"><span class="ic">'+x.ic+'</span><b>'+x.label+'</b><small>'+x.items.length+' klanken · '+CAT_TXT[x.id]+'</small></button>'; }).join('')+'</div>';
    var list=c?(q?[].concat.apply([],SE.CATS.map(function(cc){ return cc.items.filter(function(x){ return sndHit(x,cc,q); }); })):c.items):[];
    if(c) h+='<div class="sep" style="border:0;padding:0 0 6px">'+(q?'Zoekresultaten ('+list.length+')':c.ic+' '+c.label)+' · kies een klank (▶ = luisteren)</div><div class="plist">'+list.map(function(x){ var k=x.join('|'), id='s:'+x[0]+':'+x[1];
      return '<div class="pitem'+(k===ADD.pick?' on':'')+'" data-apk="'+esc(k)+'"><button data-apv="'+esc(k)+'" class="'+(LIB.playing===id?'on':'')+'" aria-label="Luister">'+(LIB.playing===id?'■':'▶')+'</button><span>'+esc(x[1])+'</span></div>'; }).join('')+'</div>';
    h+='<div class="aform"><label>Aantal sporen<input type="number" min="1" max="8" value="'+ADD.count+'" data-acnt></label>';
    if(c){ var role=CAT_ROLE[c.id]; h+='<label class="ck"><input type="checkbox" data-areg'+(ADD.region?' checked':'')+'> Maak meteen een regio van 4 maten op de afspeelkop (maat '+(Math.floor(playhead/4)+1)+')</label>'+
      '<label class="ck"><input type="checkbox" data-agp'+(ADD.gp?' checked':'')+'> Vul die regio met een Groove Partner-patroon ('+REC.ROLE_NL[role].toLowerCase()+', '+esc(STYLES[P.gpStyle||'deep'].label)+')</label>'; }
    else h+='<p class="note" style="grid-column:1/-1">Daarna: sleep een WAV/MP3 in het spoor, of zet R aan en neem op via je UMC404HD (tab Opnemen & MIDI).</p>';
    $('sAdd').firstElementChild.innerHTML=h+'</div><div class="acts"><button data-acancel>Annuleer</button><button class="primary" data-ago>Maak spoor</button></div>';
  }
  function doAddTrack(){
    SE.stopAudition(); LIB.playing=null;
    var audio=ADD.cat==='audio', pk=audio?null:ADD.pick.split('|'), n=Math.max(1,Math.min(8,ADD.count|0)); pushUndo(); var first=null;
    for(var i=0;i<n;i++){
      var nm=audio?'Audio '+(P.tracks.filter(function(t){ return t.type==='audio'; }).length+1):(pk[1]+(n>1?' '+(i+1):''));
      var t=audio?makeTrack('audio',nm):makeTrack('inst',nm,pk[0],pk[1]); P.tracks.push(t); if(!first) first=t;
      if(!audio && ADD.region){ var role=CAT_ROLE[ADD.cat];
        if(ADD.gp){ var o=Object.assign(gpDefaults(role),P.gpLast?{style:P.gpLast.style,prog:P.gpLast.prog,chord:P.gpLast.chord,swing:P.gpLast.swing}:{}); o.role=role; if(role==='perc') o.ch=10; o.variant=1+i; o.bars=4; var rg=gpRegion(o,Math.floor(playhead/4)*4,16); t.regions.push(rg); }
        else createEmpty(t); }
    }
    $('sAdd').hidden=true; setSel(first.id,first.regions[0]?first.regions[0].id:null); tab=first.regions[0]?'editor':'inst'; changed();
    toast(n>1?n+' sporen gemaakt':'Spoor gemaakt'+(first.regions[0]?' met een regio · bewerk hem hieronder':''));
  }
  // klankkeuze gegroepeerd per categorie
  function instPick(t,attr){ return '<select '+attr+'>'+SE.CATS.map(function(c){ return '<optgroup label="'+esc(c.ic+' '+c.label)+'">'+c.items.map(function(x){ var k=x.join('|'); return '<option value="'+esc(k)+'"'+(x[0]===t.inst.kind&&x[1]===t.inst.preset?' selected':'')+'>'+esc(x[1])+'</option>'; }).join('')+'</optgroup>'; }).join('')+'</select>'; }
  function setInst(t,k){ var x=k.split('|'); t.inst={kind:x[0], preset:x[1], params:clone(SE.PRESETS[x[0]][x[1]])}; }
  function instStep(t,dir){ var all=[]; SE.CATS.forEach(function(c){ c.items.forEach(function(x){ all.push(x.join('|')); }); }); var i=all.indexOf(t.inst.kind+'|'+t.inst.preset); var k=all[(i+dir+all.length)%all.length]; pushUndo(); setInst(t,k); changed(); SE.preview(P,t,isDrum(t.inst.kind)?36:60+P.key); toast(SE.catOf(t.inst.kind,t.inst.preset).label+' · '+t.inst.preset); }

  // ---------- stems en projectbestand ----------
  async function exportStems(){
    var end=Math.ceil(songEnd()/4)*4; if(!end){ toast('Er is nog niets om te exporteren.'); return; } stop(); ensureWarps();
    var list=P.tracks.filter(function(t){ return t.regions.length && !t.mute; });
    for(var i=0;i<list.length;i++){ var tr=list[i], Pc=clone(P); Pc.tracks.forEach(function(x){ x.solo=false; x.mute=!(x.id===tr.id||x.id===tr.out); }); Pc.loop={on:false,start:0,end:0};
      toast('Stem '+(i+1)+' van '+list.length+': '+tr.name+' …');
      var buf=await SE.render(Pc,0,end,BUF); download(safe(P.name)+' - '+(i+1)+' '+safe(tr.name)+'.wav',SE.wav(buf),'audio/wav');
      await new Promise(function(r){ setTimeout(r,400); }); }
    toast(list.length+' stems gedownload · allemaal vanaf maat 1, dus ze vallen in Logic precies op hun plek');
  }
  function f32b64(a){ var u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength), s='', C=0x8000; for(var i=0;i<u.length;i+=C) s+=String.fromCharCode.apply(null,u.subarray(i,i+C)); return btoa(s); }
  function b64f32(s){ var b=atob(s), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return new Float32Array(u.buffer); }
  function exportJson(){
    var used=usedBufIds();
    var bufs={}; Object.keys(used).forEach(function(id){ var b=BUF[id]; if(!b) return; var ch=[]; for(var c=0;c<b.numberOfChannels;c++) ch.push(f32b64(b.getChannelData(c))); bufs[id]={sr:b.sampleRate, ch:ch}; });
    download(safe(P.name)+'.gps',JSON.stringify({app:'Groove Partner Studio', v:5, project:P, buffers:bufs}),'application/json'); toast('Projectbestand gedownload (inclusief audio)');
  }
  async function importJson(file){
    try{ var j=JSON.parse(await file.text()); if(!j.project) throw 0; stop(); pushUndo(); var ac=SE.ctx();
      Object.keys(j.buffers||{}).forEach(function(id){ var d=j.buffers[id], ch=d.ch.map(b64f32), b=ac.createBuffer(ch.length,ch[0].length,d.sr); ch.forEach(function(c,i){ b.copyToChannel(c,i); }); BUF[id]=b; delete savedBufs[id]; });
      P=j.project; P.id=uid(); setSel(null,null); playhead=0; changed(); toast('Project geopend: '+P.name); }
    catch(e){ toast('Dit bestand kan ik niet openen.'); } }

  // ---------- events ----------
  function bind(){
    $('sPlay').onclick=toggle; $('sRec').onclick=toggleRecord; $('sToStart').onclick=function(){ playhead=P.loop.on?P.loop.start*4:0; if(SE.isPlaying()){ stop(); play(); } drawPlayhead(); $('sArr').scrollLeft=0; };
    $('sLoop').onclick=function(){ P.loop.on=!P.loop.on; changed(); };
    $('sMetro').onclick=function(){ P.metronome=!P.metronome; syncBar(); if(SE.isPlaying()){ stop(); play(); } save(); };
    $('sPiano').onclick=function(){ pianoOn=!pianoOn; syncBar(); toast(pianoOn?'Toetsenbord-piano aan: A t/m L spelen noten, Z/X octaaf':'Toetsenbord-piano uit'); };
    $('sBpm').onchange=function(e){ pushUndo(); var nb=Math.max(40,Math.min(220,+e.target.value||P.bpm)), f=P.bpm/nb; P.tracks.forEach(function(t){ if(t.type==='audio') t.regions.forEach(function(r){ if(!r.warp||r.warp==='off') r.len*=1/f; }); }); P.bpm=nb; SE.setBpm(nb); changed(); };
    $('sKey').onchange=function(e){ P.key=+e.target.value; changed(false); renderLib(); };
    $('sScale').onchange=function(e){ P.scale=e.target.value; changed(false); renderLib(); };
    $('sSnap').onchange=function(e){ P.snap=+e.target.value; save(); };
    $('sName').onchange=function(e){ P.name=e.target.value||'Project'; save(); };
    $('sZoom').oninput=function(e){ var sc=$('sArr'), mid=(sc.scrollLeft+sc.clientWidth/2-HW)/ppb; ppb=+e.target.value; render(true); sc.scrollLeft=Math.max(0,mid*ppb+HW-sc.clientWidth/2); };
    $('sImport').onclick=function(){ $('sFile').click(); };
    $('sFile').onchange=function(e){ importFiles(Array.from(e.target.files)); e.target.value=''; };
    $('sUndo').onclick=undo; $('sRedo').onclick=redo;
    $('sSmpFile').onchange=async function(e){ var f=e.target.files[0]; e.target.value=''; if(!f||!padTarget) return; var t=selTrack(); try{ if(padTarget.kind==='smp') await toSampler(t,f); else await toPad(t,padTarget.n,f); }catch(x){ toast('Kan '+f.name+' niet lezen'); } };
    $('sPane').addEventListener('dragover',function(e){ var z=e.target.closest('[data-pad],[data-smpdrop]'); if(!z||!Array.from(e.dataTransfer.types||[]).includes('Files')) return; e.preventDefault(); e.stopPropagation(); document.querySelectorAll('.pad.drop,.smpbox.drop').forEach(function(x){ x.classList.remove('drop'); }); z.classList.add('drop'); });
    $('sPane').addEventListener('drop',async function(e){ var z=e.target.closest('[data-pad],[data-smpdrop]'); if(!z) return; e.preventDefault(); e.stopPropagation(); var f=e.dataTransfer.files[0]; if(!f) return; var t=selTrack();
      try{ if(z.dataset.pad) await toPad(t,+z.dataset.pad,f); else await toSampler(t,f); }catch(x){ toast('Kan '+f.name+' niet lezen'); } });
    $('sClk').onclick=function(){ if(!midiOut){ toast('Verbind eerst MIDI (tab Opnemen & MIDI) en kies je UMC als MIDI-uitgang.'); tab='rec'; UI.ed=true; renderPane(); applyLayout(); return; } P.midiClock=!P.midiClock; syncBar(); save(); toast(P.midiClock?'MIDI-klok aan: de RD-8 volgt nu tempo, start en stop':'MIDI-klok uit'); if(SE.isPlaying()){ stop(); play(); } };
    var wn=$('sWins');
    wn.addEventListener('pointerdown',function(e){ var w=e.target.closest('.pwin'); if(!w) return; var key=w.dataset.win, ww=WINS.find(function(x){ return x.key===key; });
      if(ww && WINS[WINS.length-1]!==ww){ WINS=WINS.filter(function(x){ return x!==ww; }); WINS.push(ww); wn.appendChild(w); }
      var h=e.target.closest('.pwh'); if(h && !e.target.closest('button')){ wdrag={w:ww, el:w, dx:e.clientX-ww.x, dy:e.clientY-ww.y}; h.setPointerCapture(e.pointerId); e.preventDefault(); } });
    document.addEventListener('pointermove',function(e){ if(!wdrag) return; wdrag.w.x=Math.max(0,Math.min(innerWidth-120,e.clientX-wdrag.dx)); wdrag.w.y=Math.max(0,Math.min(innerHeight-40,e.clientY-wdrag.dy)); wdrag.el.style.left=wdrag.w.x+'px'; wdrag.el.style.top=wdrag.w.y+'px'; });
    document.addEventListener('pointerup',function(){ wdrag=null; });
    wn.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; var d=b.dataset;
      if(d.pwx){ WINS=WINS.filter(function(x){ return x.key!==d.pwx; }); renderWins(); return; }
      var w=d.pwpow||d.pwdel?WINS.find(function(x){ return x.key===(d.pwpow||d.pwdel); }):null;
      if(w){ var t=T(w.tid), pl=(t.plugins||[]).find(function(x){ return x.id===w.what; }); if(!pl) return; pushUndo();
        if(d.pwpow){ pl.on=pl.on===false; } else { t.plugins=t.plugins.filter(function(x){ return x!==pl; }); WINS=WINS.filter(function(x){ return x!==w; }); } changed(); renderWins(); return; }
      if(d.openinst){ setSel(d.openinst,null); tab='inst'; UI.ed=true; render(true); applyLayout(); }
      if(d.maan){ maAnalyze(); }
      if(d.machar){ var MA=P.mst.ma; MA.char=d.machar; MA.target=MA_CHAR[d.machar][1]; if(MA.base!=null) maAnalyze(); else renderWins(); } });
    wn.addEventListener('change',function(e){ var d=e.target.dataset, MA=P.mst&&P.mst.ma;
      if(d.maon!==undefined){ MA.on=e.target.checked; changed(); toast(MA.on?'Mastering aan':'Mastering uit (origineel)'); return; }
      if(d.mamatch!==undefined){ MA.match=e.target.checked; changed(); return; }
      if(d.matgt!==undefined){ MA.target=+e.target.value; if(MA.base!=null) maAnalyze(); return; }
      if(!d.pwsel) return; var q=d.pwsel.split(':'), t=T(q[0]), pl=(t.plugins||[]).find(function(x){ return x.id===q[1]; }); if(!pl) return; pushUndo(); var v=e.target.value; pl.params[q[2]]=isNaN(+v)?v:+v; SE.apply(P); save(); paintWins(); });
    document.querySelectorAll('[data-vw]').forEach(function(b){ b.onclick=function(){ setView(b.dataset.vw); }; });
    $('sPunch').onclick=function(){ pushUndo(); if(P.punch&&P.punch.on){ P.punch.on=false; toast('Punch-in uit'); } else { P.punch={on:true, start:P.loop.start, end:Math.max(P.loop.start+1,P.loop.end)}; toast('Punch-in aan: opnemen alleen tussen maat '+(P.punch.start+1)+' en '+(P.punch.end+1)+' (het cycle-bereik). Druk op ● om te beginnen.'); } changed(); };
    $('sSessFill').onclick=function(){ fillFromArrangement(); };
    $('sSessRec').onclick=function(){ SES.rec=!SES.rec; $('sSessRec').classList.toggle('on',SES.rec); toast(SES.rec?'Session-opname aan: alles wat je start en stopt komt in het arrangement':'Session-opname uit'); };
    var ss=$('sSess');
    ss.addEventListener('click',function(e){ var b=e.target.closest('button'), d=b?b.dataset:{};
      if(d.clp){ var tid=d.t, pl=SES.playing[tid]; if(pl&&pl.sid===d.clp && !SES.queued[tid]) launch(tid,null); else launch(tid,d.clp); return; }
      if(d.slaunch){ launchScene(d.slaunch); return; }
      if(d.sstop){ launch(d.sstop,null); return; }
      if(d.sstopall){ P.tracks.forEach(function(t){ if(SES.playing[t.id]||SES.queued[t.id]) launch(t.id,null); }); return; }
      if(d.saddscene){ pushUndo(); scenes().push({id:uid(), name:'Scène '+(P.scenes.length+1)}); renderSession(); save(); return; }
      var cell=e.target.closest('.scell.has'); if(cell){ var t=T(cell.dataset.t), c=t.clips[cell.dataset.cell]; setSel(t.id,c.id); tab='editor'; UI.ed=true; renderSession(); renderHeads(); renderPane(); applyLayout(); } });
    ss.addEventListener('dblclick',async function(e){ var cell=e.target.closest('.scell'); if(cell && !cell.classList.contains('has')){ newClip(T(cell.dataset.t),cell.dataset.cell,false); return; }
      var sn=e.target.closest('.scn[data-scn]'); if(sn && !e.target.closest('button')){ var x=scenes().find(function(q){ return q.id===sn.dataset.scn; }), nm=await ask('Naam van de scène',x.name); if(nm){ x.name=nm; renderSession(); save(); } } });
    ss.addEventListener('contextmenu',function(e){ var cell=e.target.closest('.scell'); if(cell){ e.preventDefault(); openCtx(e.clientX,e.clientY,cellMenu(T(cell.dataset.t),cell.dataset.cell)); return; }
      var sn=e.target.closest('.scn[data-scn]'); if(sn){ e.preventDefault(); openCtx(e.clientX,e.clientY,sceneMenu(sn.dataset.scn)); } });
    $('sChordMenu').onclick=function(e){ e.stopPropagation(); var rc=this.getBoundingClientRect(); openCtx(rc.left,rc.bottom+2,chordHeadMenu()); };
    $('sChord').addEventListener('click',function(e){ var rc=$('sChord').getBoundingClientRect(), b=Math.floor((e.clientX-rc.left)/ppb/4); if(b<0) return; openCtx(e.clientX,e.clientY+4,chordBarMenu(b)); });
    $('sPane').addEventListener('pointerdown',function(e){ var xy=e.target.closest('#sXY'); if(!xy) return; var r=selRegion(); if(!r||!r.player) return; pushUndo(); xyDrag=true; xy.setPointerCapture(e.pointerId); onXY(e,false); e.preventDefault(); });
    $('sPane').addEventListener('pointermove',function(e){ if(xyDrag) onXY(e,false); });
    $('sPane').addEventListener('pointerup',function(e){ if(xyDrag){ xyDrag=false; onXY(e,true); var r=selRegion(); toastQuiet(PL_ROLE[r.player.role]+': '+(r.player.cx<0.33?'eenvoudig':r.player.cx<0.66?'gemiddeld':'complex')+', '+(r.player.en<0.33?'zacht':r.player.en<0.66?'medium':'luid')); } });
    $('sPane').addEventListener('input',function(e){ if(e.target.dataset&&e.target.dataset.aiprompt!==undefined) AI.prompt=e.target.value; var id=e.target.dataset&&e.target.dataset.scrcode; if(!id) return; var fx=findMfx(id); if(fx){ fx._draft=e.target.value; } });
    $('sPane').addEventListener('keydown',function(e){ var ta=e.target; if(ta.dataset&&ta.dataset.aiprompt!==undefined){ e.stopPropagation(); if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){ e.preventDefault(); AI.prompt=ta.value; aiMakePlan(false); } return; } if(!ta.dataset||!ta.dataset.scrcode) return; e.stopPropagation();
      if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){ e.preventDefault(); runScript(ta.dataset.scrcode); }
      else if(e.key==='Tab'){ e.preventDefault(); var a=ta.selectionStart; ta.setRangeText('  ',a,ta.selectionEnd,'end'); } });
    var kbDown=null;
    $('sPane').addEventListener('pointerdown',function(e){ var k=e.target.closest('[data-kb]'); if(!k) return; e.preventDefault(); kbDown=+k.dataset.kb; k.classList.add('down'); noteOn(kbDown,100); });
    document.addEventListener('pointerup',function(){ if(kbDown==null) return; noteOff(kbDown); var el=document.querySelector('[data-kb="'+kbDown+'"]'); if(el) el.classList.remove('down'); kbDown=null; });
    $('sInspBtn').onclick=function(){ UI.insp=!UI.insp; applyLayout(); saveUI(); };
    $('sEdBtn').onclick=function(){ toggleBottom('editor'); }; $('sMixBtn').onclick=function(){ toggleBottom('mixer'); };
    $('sRew').onclick=function(){ moveBar(-1); }; $('sFwd').onclick=function(){ moveBar(1); };
    $('sCountIn').onclick=function(){ P.countIn=!P.countIn; syncBar(); save(); toast(P.countIn?'Inteller aan: één maat klik voor de opname':'Inteller uit'); };
    $('sPosBox').onclick=async function(){ var v=await ask('Ga naar maat',String(Math.floor(playhead/4)+1)); if(v==null) return; var n=parseFloat(String(v).replace(',','.')); if(!(n>=1)) return; playhead=(n-1)*4; if(SE.isPlaying()){ stop(); play(); } drawPlayhead(true); };
    document.querySelectorAll('[data-menu]').forEach(function(b){ b.onclick=function(e){ e.stopPropagation(); var rc=b.getBoundingClientRect(); if(b.classList.contains('open')){ closeCtx(); return; } closeCtx(); document.querySelectorAll('.lm.open').forEach(function(x){ x.classList.remove('open'); }); b.classList.add('open'); openCtx(rc.left,rc.bottom+2,menuItems(b.dataset.menu)); }; });
    $('sDiv').addEventListener('pointerdown',onDivDown); $('sDiv').addEventListener('dblclick',function(){ UI.ed=!UI.ed; applyLayout(); saveUI(); });
    document.addEventListener('pointerdown',function(e){ if(e.target.closest('[data-kn]')){ onKnobDown(e); } },true);
    document.addEventListener('pointermove',function(e){ onDivMove(e); onKnobMove(e); });
    document.addEventListener('pointerup',function(){ onDivUp(); onKnobUp(); });
    $('sInsp').addEventListener('change',onInspChange);
    $('sInsp').addEventListener('click',function(e){ var h=e.target.closest('.isec>h5'); if(!h) return; var k=h.parentNode.dataset.isec; ISEC[k]=!ISEC[k]; h.parentNode.classList.toggle('closed',ISEC[k]); if(!ISEC[k]) paintStrips($('sInsp')); });
    addEventListener('resize',function(){ if(active() && UI.edH>document.querySelector('.lmain').clientHeight-130){ UI.edH=Math.max(90,document.querySelector('.lmain').clientHeight-130); applyLayout(); } });
    document.querySelectorAll('[data-tool]').forEach(function(b){ b.onclick=function(){ setTool(b.dataset.tool); }; });
    $('sLibBtn').onclick=function(){ LIB.open=!LIB.open; renderLib(); };
    $('sFollow').onclick=function(){ follow=!follow; $('sFollow').classList.toggle('on',follow); };
    $('sTH').oninput=function(e){ P.trackH=+e.target.value; applyTH(); };
    $('sJson').onchange=function(e){ if(e.target.files[0]) importJson(e.target.files[0]); e.target.value=''; };
    $('sArr').addEventListener('wheel',function(e){ if(!(e.ctrlKey||e.metaKey)) return; e.preventDefault(); var sc=$('sArr'), rc=$('sLanes').getBoundingClientRect(), b=(e.clientX-rc.left)/ppb, vx=e.clientX-sc.getBoundingClientRect().left;
      ppb=Math.max(6,Math.min(90,ppb*(e.deltaY<0?1.15:1/1.15))); $('sZoom').value=ppb; render(true); sc.scrollLeft=Math.max(0,b*ppb+HW-vx); },{passive:false});
    $('sLanes').addEventListener('contextmenu',function(e){ e.preventDefault(); if(e.target.closest('.alane')) return; var reg=e.target.closest('.sreg'), b=beatAtX(e.clientX);
      if(reg){ var tr=T(reg.dataset.t), r=tr.regions.find(function(x){ return x.id===reg.dataset.r; }); if(!isSel(r.id)) setSel(tr.id,r.id); else sel.track=tr.id; renderLanes(); renderHeads(); renderPane(); openCtx(e.clientX,e.clientY,regionMenu(tr,r,b)); return; }
      var tr2=laneAt(e.clientY); if(tr2){ setSel(tr2.id,null); renderHeads(); openCtx(e.clientX,e.clientY,laneMenu(tr2,b)); } });
    $('sHeads').addEventListener('contextmenu',function(e){ var hd=e.target.closest('.shead[data-t]'); if(!hd) return; e.preventDefault(); setSel(hd.dataset.t,null); renderHeads(); renderLanes(); openCtx(e.clientX,e.clientY,trackMenu(T(hd.dataset.t))); });
    $('sPane').addEventListener('contextmenu',function(e){ var rw=e.target.closest('.srow'); if(!rw) return; e.preventDefault(); openCtx(e.clientX,e.clientY,stepRowMenu(+rw.dataset.prev)); });
    $('sCtx').addEventListener('click',function(e){ var b=e.target.closest('[data-ci]'); if(!b) return; var it=$('sCtx')._items[+b.dataset.ci]; closeCtx(); if(it&&it.f) it.f(); });
    document.addEventListener('pointerdown',function(e){ if(!e.target.closest('#sCtx') && !e.target.closest('[data-menu]')) closeCtx(); },true);
    $('sLanes').addEventListener('dragover',onDragOver); $('sLanes').addEventListener('drop',onDrop);
    $('sLanes').addEventListener('dragleave',function(e){ if(!$('sLanes').contains(e.relatedTarget)) document.querySelectorAll('.drop').forEach(function(x){ x.classList.remove('drop'); }); });
    var lib=$('sLib');
    lib.addEventListener('dragstart',function(e){ var it=e.target.closest('[data-lp]'); if(!it) return; e.dataTransfer.setData('application/x-gp',it.dataset.lp); e.dataTransfer.effectAllowed='copy'; });
    lib.addEventListener('change',function(e){ if(e.target.dataset.lstyle!==undefined){ LIB.style=e.target.value; renderLib(); } });
    lib.addEventListener('input',function(e){ if(e.target.dataset.lsearch!==undefined){ LIB.q=e.target.value; var pos=e.target.selectionStart; renderLib(); var ni=lib.querySelector('[data-lsearch]'); ni.focus(); ni.setSelectionRange(pos,pos); } });
    lib.addEventListener('click',function(e){ var h4=e.target.closest('[data-lfold]'); if(!h4) return; LIB.fold=LIB.fold||{}; LIB.fold[h4.dataset.lfold]=!LIB.fold[h4.dataset.lfold]; renderLib(); });
    lib.addEventListener('click',async function(e){ var b=e.target.closest('button'); if(!b) return; var it=b.closest('[data-lp]'), info=it?JSON.parse(it.dataset.lp):null;
      if(b.dataset.lt){ LIB.tab=b.dataset.lt; renderLib(); return; }
      if(b.dataset.lprev){ libPreview(b.dataset.lprev,info); return; }
      if(b.dataset.ladd!==undefined){ var t=selTrack(), role=info.role; placePattern(info,t&&t.type==='inst'&&roleOf(t)===role?t:null,Math.floor(playhead/4)*4); return; }
      if(b.dataset.luse!==undefined){ var t2=selTrack(); placeSound(info,t2&&t2.type==='inst'?t2:null); return; }
      if(b.dataset.tplnew){ if(await sure('Nieuw project beginnen met '+STYLES[b.dataset.tplnew].label+'? Je huidige project blijft bewaard onder Projecten.')) newFromTemplate(b.dataset.tplnew,false); return; } });
    var am=$('sAdd');
    am.addEventListener('click',function(e){ if(e.target===am||e.target.closest('[data-acancel]')){ am.hidden=true; SE.stopAudition(); LIB.playing=null; return; } var b=e.target.closest('button'); if(!b) return;
      if(b.dataset.ak){ ADD.cat=b.dataset.ak; ADD.pick=null; renderAdd(); }
      if(b.dataset.apv){ var x=b.dataset.apv.split('|'); ADD.pick=b.dataset.apv; libPreview('s:'+x[0]+':'+x[1],{kind:'snd',ikind:x[0],preset:x[1]}); renderAdd(); return; }
      if(b.dataset.ago!==undefined) doAddTrack(); });
    am.addEventListener('click',function(e){ var it=e.target.closest('[data-apk]'); if(!it||e.target.closest('button')) return; ADD.pick=it.dataset.apk; renderAdd(); });
    am.addEventListener('dblclick',function(e){ var it=e.target.closest('[data-apk]'); if(!it) return; ADD.pick=it.dataset.apk; doAddTrack(); });
    am.addEventListener('input',function(e){ if(e.target.dataset.aq===undefined) return; ADD.q=e.target.value; var pos=e.target.selectionStart; renderAdd(); var ni=am.querySelector('[data-aq]'); ni.focus(); ni.setSelectionRange(pos,pos); });
    am.addEventListener('change',function(e){ var d=e.target.dataset; if(d.apre!==undefined) ADD.preset=e.target.value; if(d.acnt!==undefined) ADD.count=+e.target.value; if(d.areg!==undefined){ ADD.region=e.target.checked; if(!ADD.region) ADD.gp=false; renderAdd(); } if(d.agp!==undefined){ ADD.gp=e.target.checked; if(ADD.gp) ADD.region=true; renderAdd(); } });
    $('sExpMenu').addEventListener('click',async function(e){ var b=e.target.closest('[data-exp]'); if(!b) return; $('sExpMenu').removeAttribute('open');
      var k=b.dataset.exp; if(k==='wav') exportWav(false); if(k==='loop') exportWav(true); if(k==='midi') exportMidi(); if(k==='stems') exportStems(); if(k==='json') exportJson(); if(k==='openjson') $('sJson').click();
      if(k==='new' && await sure('Nieuw leeg project beginnen? Het huidige project wordt overschreven.')){ stop(); pushUndo(); P=newProject(); BUF={}; playhead=0; setSel(null,null); changed(); } });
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
      if(b.dataset.proj==='new'){ stop(); P=newProject(); P.id=uid(); BUF={}; undoStack=[]; playhead=0; setSel(null,null); changed(); toast('Nieuw project'); }
      if(b.dataset.proj==='dup') duplicateProject();
      if(b.dataset.proj==='del') deleteProject(); });
    $('sRuler').addEventListener('pointerdown',onRulerDown);
    $('viewStudio').addEventListener('click',async function(e){
      var st=e.target.closest('[data-selt]'); if(st){ setSel(st.dataset.selt,null); renderHeads(); renderLanes(); renderPane(); return; }
      var ec=e.target.closest('canvas[data-openfx]'); if(ec){ setSel(ec.dataset.openfx,null); tab='fx'; UI.ed=true; render(true); applyLayout(); return; }
      var b=e.target.closest('button'); if(!b) return; var d=b.dataset;
      if(d.st){ tab=d.st; UI.ed=true; renderPane(); applyLayout(); saveUI(); return; }
      if(d.pw){ var pq=d.pw.split(':'); openWin(pq[0],pq[1]); return; }
      if(d.addplug){ var rc=b.getBoundingClientRect(); addPlugMenu(d.addplug,rc.left,rc.bottom+2); return; }
      if(d.mfxmenu){ var rc2=b.getBoundingClientRect(); mfxMenu(d.mfxmenu,rc2.left,rc2.bottom+2); return; }
      if(d.fold){ var tf=T(d.fold); tf.fold=!tf.fold; render(true); if(VIEW==='ses') renderSession(); save(); return; }
      if(d.openfx){ setSel(d.openfx,null); tab='fx'; UI.ed=true; render(true); applyLayout(); return; }
      if(d.openinst){ setSel(d.openinst,null); tab='inst'; UI.ed=true; render(true); applyLayout(); return; }
      if(d.exp2){ exportWav(false); return; }
      if(d.tm){ var t=T(d.tm); t.mute=!t.mute; changed(false); return; }
      if(d.ts){ var t2=T(d.ts); t2.solo=!t2.solo; changed(false); return; }
      if(d.ta){ var t3=T(d.ta); t3.arm=!t3.arm; renderHeads(); save(); return; }
      if(d.tauto){ var t4=T(d.tauto); t4.showAuto=!t4.showAuto; render(true); save(); return; }
      if(d.aclr){ var t5=T(d.aclr); pushUndo(); if(t5.auto) t5.auto[t5.autoPar||'vol']=[]; changed(); return; }
      if(d.fxp){ var t6=selTrack(); pushUndo(); t6.ins=clone(FXP[d.fxp]); changed(); return; }
      if(d.arr){ makeArrangement(); return; }
      if(d.col){ pushUndo(); selTrack().color=d.col; changed(); return; }
      if(d.mv){ var i=P.tracks.indexOf(selTrack()), j=i+(+d.mv); if(j>=0&&j<P.tracks.length){ pushUndo(); var tt=P.tracks[i]; P.tracks[i]=P.tracks[j]; P.tracks[j]=tt; changed(); } return; }
      if(d.dup){ pushUndo(); var c=clone(selTrack()); c.id=uid(); c.name+=' (kopie)'; c.regions.forEach(function(r){ r.id=uid(); }); P.tracks.splice(P.tracks.indexOf(selTrack())+1,0,c); setSel(c.id,null); changed(); return; }
      if(d.del){ var tdel=selTrack(); if(await sure('Spoor "'+tdel.name+'" verwijderen?')){ pushUndo(); P.tracks=P.tracks.filter(function(x){ return x!==tdel; }); setSel(null,null); changed(); } return; }
      if(b.id==='sAddRow'||b.id==='sAddTrack'||b.id==='sAddTrack2'){ openAddTrack(); return; }
      if(d.tpl){ newFromTemplate(d.tpl,true); return; }
      if(d.newreg){ createRegionAt(selTrack(),playhead,false); return; }
      if(d.tnew){ createRegionAt(T(d.tnew),playhead,false); return; }
      if(d.timp){ setSel(d.timp,null); $('sFile').click(); return; }
      if(d.pt){ PR.tool=d.pt; renderPane(); return; }
      if(d.lock!==undefined){ PR.lock=!PR.lock; b.classList.toggle('on',PR.lock); toast(PR.lock?'Toonladder-slot aan: noten vallen in '+NAMES[P.key]+' '+SCALES[P.scale].label.toLowerCase():'Toonladder-slot uit'); return; }
      if(d.nx){ noteAction(d.nx); return; }
      if(d.pz){ PR.pxb=Math.max(20,Math.min(200,PR.pxb*(d.pz==='1'?1.3:1/1.3))); drawRoll(); return; }
      if(d.sx){ stepAction(d.sx); return; }
      if(d.aud){ var ra=selRegion(); if(d.aud==='norm') normalizeAudio(ra); if(d.aud==='rev') reverseAudio(ra); if(d.aud==='fit'){ pushUndo(); ra.len=Math.max(4,Math.round(ra.len/4)*4); changed(false); } return; }
      if(d.em){ var te=selTrack(); EDM[te&&te.inst&&isDrum(te.inst.kind)?'drum':'mel']=d.em; renderPane(); return; }
      if(d.inav){ instStep(selTrack(),+d.inav); return; }
      if(d.hs){ var hv=d.v, num=hv!==''&&!isNaN(+hv)&&!/^(909|808|707|606)$/.test(hv)?+hv:hv;
        if(d.hs==='ai.mode'){ var ta1=document.querySelector('[data-aiprompt]'); if(ta1) AI.prompt=ta1.value; AI.mode=hv; try{ localStorage.setItem('gp-ai-mode',hv); }catch(e){} renderPane(); return; }
        if(d.hs.indexOf('gps.')===0){ gpState()[d.hs.slice(4)]=num; renderPane(); return; }
        if(d.hs.indexOf('mfxl.')===0){ var hp=d.hs.split('.'), hf=mfxList(selTrack()).find(function(x){ return x.id===hp[1]; }); if(hf){ pushUndo(); hf.params[hp[2]]=num; changed(false); renderPane(); if(SE.isPlaying()) SE.refresh(); } return; }
        var th=selTrack(); pushUndo(); setPath(th,d.hs,num); changed(false); renderPane(); if(SE.isPlaying()) SE.refresh(); return; }
      if(d.wave!==undefined){ var tw=selTrack(), pw=tw.inst.params; pushUndo(); pw.wave=(pw.wave||['sawtooth']).slice(); if(d.wave==='1'&&!d.v) pw.wave=[pw.wave[0]]; else pw.wave[+d.wave]=d.v; changed(false); renderPane(); SE.preview(P,tw,60+P.key); return; }
      if(d.usave){ saveUserPreset(selTrack()); return; }
      if(d.addmfx){ addMfx(selTrack(),d.addmfx); return; }
      if(d.ai){ var ta0=document.querySelector('[data-aiprompt]'); if(ta0) AI.prompt=ta0.value; if(d.ai==='plan') aiMakePlan(false); else if(d.ai==='again') aiMakePlan(true); else if(d.ai==='go') aiApply(); return; }
      if(d.aichip!=null){ AI.prompt=AI_CHIPS[+d.aichip]; renderPane(); return; }
      if(d.aiprev!=null){ var at=AI.plan.tracks[+d.aiprev]; var tmp=makeTrack('inst','x',at.kind,at.preset); SE.preview(P,tmp,at.role==='drums'||at.role==='perc'?36:48+P.key); return; }
      if(d.mfxoff){ var tf=selTrack(); pushUndo(); tf.mfx[d.mfxoff].on=false; tf.mfx[d.mfxoff].shown=false; changed(); return; }
      if(d.mfxpow||d.mfxrm||d.mfxmv){ var tm=selTrack(), L=mfxList(tm), id=(d.mfxpow||d.mfxrm||d.mfxmv).split(':')[0], ix=L.findIndex(function(x){ return x.id===id; }); if(ix<0) return; pushUndo();
        if(d.mfxpow) L[ix].on=L[ix].on===false; else if(d.mfxrm) L.splice(ix,1); else { var to=Math.max(0,Math.min(L.length-1,ix+(+d.mfxmv.split(':')[1]))); L.splice(to,0,L.splice(ix,1)[0]); }
        changed(); if(SE.isPlaying()) SE.refresh(); return; }
      if(d.scrrun){ runScript(d.scrrun); return; }
      if(d.kboct){ KB.oct=Math.max(1,Math.min(6,KB.oct+(+d.kboct))); renderPane(); return; }
      if(d.plpow||d.plrm){ var tp=selTrack(), pl=(tp.plugins||[]).find(function(x){ return x.id===(d.plpow||d.plrm); }); if(!pl) return; pushUndo(); if(d.plpow) pl.on=pl.on===false; else tp.plugins=tp.plugins.filter(function(x){ return x!==pl; }); changed(); return; }
      if(d.addfx){ var ta=selTrack(); pushUndo(); ta.plugins=ta.plugins||[]; ta.plugins.push({id:uid(), type:d.addfx, on:true, params:clone(SE.PLUG_DEF[d.addfx])}); changed(); toast(SE.PLUG_NL[d.addfx]+' toegevoegd'); return; }
      if(d.gpstep){ var gq=d.gpstep.split(':'), go=gpState(), dir=+gq[1]; if(gq[0]==='style'){ var si=STYLE_KEYS.indexOf(go.style); go.style=STYLE_KEYS[(si+dir+STYLE_KEYS.length)%STYLE_KEYS.length]; go.swing=STYLES[go.style].swing; go.chord=STYLES[go.style].chord; } else go[gq[0]]=Math.max(1,Math.min(100,(+go[gq[0]]||1)+dir)); renderPane(); return; }
      if(d.pair!==undefined){ recPair=+d.pair; renderPane(); return; }
      if(d.punch){ $('sPunch').click(); renderPane(); return; }
      if(d.plv){ var rv=selRegion(); pushUndo(); rv.player.variant=Math.max(1,(rv.player.variant||1)+(+d.plv)); changed(false); renderPane(); toastQuiet('Variant '+rv.player.variant); return; }
      if(d.plconv){ var rc2=selRegion(); pushUndo(); delete rc2.player; delete rc2._sig; changed(); toast('Omgezet naar een gewone MIDI-regio · bewerk de noten in de pianorol'); return; }
      if(d.smpload){ padTarget={kind:'smp'}; $('sSmpFile').click(); return; }
      if(d.smpplay){ var ts=selTrack(); SE.preview(P,ts,ts.inst.params.root||60); return; }
      if(d.padplay){ SE.preview(P,selTrack(),+d.padplay); return; }
      if(d.padload){ padTarget={kind:'pad', n:+d.padload}; $('sSmpFile').click(); return; }
      if(d.padclr){ pushUndo(); delete selTrack().inst.params.pads[d.padclr]; changed(); return; }
      if(d.slice){ var sr=document.querySelector('[data-slicereg]'); sliceToRack(selTrack(),sr&&sr.value,false); return; }
      if(d.scp){ var tsc=selTrack(); pushUndo(); tsc.sc=Object.assign(tsc.sc||{},{on:true,amount:SCP[d.scp][0],rel:SCP[d.scp][1]}); if(!tsc.sc.src){ var ss=document.querySelector('[data-sc="src"]'); tsc.sc.src=ss&&ss.value; } changed(); toast('Sidechain: '+b.textContent); return; }
      if(d.lim){ pushUndo(); P.mst.lim=P.mst.lim===false; changed(); return; }
      if(d.lufs){ measureLoudness(); return; }
      if(d.detbpm){ detectBpm(); return; }
      if(d.smode){ STEPMODE=d.smode; renderPane(); return; }
      if(d.step!==undefined && STEPMODE!=='on'){ var rs=selRegion(), st2=+d.step, nn=+d.n, ix=rs.notes.findIndex(function(x){ return x.n===nn && Math.round(x.t*4)===st2; }); pushUndo();
        if(ix<0){ rs.notes.push({t:st2/4, d:0.25, n:nn, v:100}); SE.preview(P,selTrack(),nn); }
        else { var no=rs.notes[ix]; if(STEPMODE==='vel'){ var cyc=[127,100,75,50,30], ci=cyc.findIndex(function(v){ return no.v>=v; }); no.v=cyc[(ci+1)%cyc.length]; }
          if(STEPMODE==='prob'){ var cp=[1,0.75,0.5,0.25], pi=cp.indexOf(no.p==null?1:no.p); no.p=cp[(pi+1)%cp.length]; if(no.p===1) delete no.p; }
          if(STEPMODE==='rat'){ no.rt=((no.rt||1)%4)+1; if(no.rt===1) delete no.rt; } }
        changed(false); return; }
      if(d.step!==undefined){ var r=selRegion(), s=+d.step, n=+d.n, i=r.notes.findIndex(function(x){ return x.n===n && Math.round(x.t*4)===s; }); pushUndo();
        if(i>=0 && !(e.shiftKey && r.notes[i].v<115)) r.notes.splice(i,1); else if(i>=0) r.notes[i].v=127; else { r.notes.push({t:s/4, d:0.25, n:n, v:e.shiftKey?127:100}); SE.preview(P,selTrack(),n); }
        changed(false); return; }
      if(d.prev){ SE.preview(P,selTrack(),+d.prev); return; }
      if(d.clear!==undefined){ pushUndo(); selRegion().notes=[]; changed(false); return; }
      if(d.quant!==undefined){ pushUndo(); selRegion().notes.forEach(function(n){ n.t=snapB(n.t,PR.grid); }); changed(false); return; }
      if(d.tr){ pushUndo(); var rn=selRegion(); (PR.sel.size?Array.from(PR.sel):rn.notes).forEach(function(n){ n.n=Math.max(0,Math.min(127,n.n+(+d.tr))); }); changed(false); return; }
      if(d.regen!==undefined){ regen(selRegion()); return; }
      if(d.gp){ gpAction(d.gp); return; }
      if(b.id==='sOpenIn'){ openIn(); return; }
      if(b.id==='sMidi'){ connectMidi(); return; }
      var hd=e.target.closest('.shead'); if(hd){ setSel(hd.dataset.t,null); renderHeads(); renderLanes(); renderPane(); }
    });
    $('sHeads').addEventListener('click',function(e){ if(e.target.closest('button')) return; var hd=e.target.closest('.shead');
      if(hd && e.shiftKey && sel.track){ MT[sel.track]=1; if(MT[hd.dataset.t] && hd.dataset.t!==sel.track) delete MT[hd.dataset.t]; else MT[hd.dataset.t]=1; sel.track=hd.dataset.t; renderHeads(); toastQuiet(Object.keys(MT).length+' sporen gekozen · Spoor › Maak track stack (⇧Cmd+D)'); return; }
      if(hd){ MT={}; setSel(hd.dataset.t,null); renderHeads(); renderLanes(); if(tab==='editor') tab='inst'; renderPane(); } });
    $('sHeads').addEventListener('dblclick',async function(e){ var hd=e.target.closest('.shead[data-t]'); if(!hd||e.target.closest('button')) return; var t=T(hd.dataset.t), nm=await ask('Naam van het spoor',t.name); if(nm){ pushUndo(); t.name=nm; changed(); } });
    $('viewStudio').addEventListener('input',function(e){
      var d=e.target.dataset, v=e.target.value, t=selTrack();
      if(d.mx==='voldb'){ var g=gFromDb(+v); if(d.id==='master') P.masterVol=g; else T(d.id).vol=g; document.querySelectorAll('[data-dbv="'+d.id+'"]').forEach(function(x){ x.textContent=dbOf(g); }); document.querySelectorAll('[data-mx="voldb"][data-id="'+d.id+'"]').forEach(function(x){ if(x!==e.target) x.value=v; }); SE.apply(P); save(); return; }
      if(d.mx){ if(d.mx==='master') P.masterVol=+v; else T(d.id)[d.mx]=+v; SE.apply(P); save(); return; }
      if(d.fx){ var tr=T(d.id); tr.fx[d.fx]= d.fx==='cutoff' ? Math.round(60*Math.pow(20000/60,v/100)) : v/100; SE.apply(P); save(); return; }
      if(d.par){ t.inst.params[d.par]=+v; var sp=e.target.nextElementSibling; if(sp) sp.textContent=(+v).toFixed(+e.target.step<1?2:0); save(); return; }
      if(d.swing!==undefined){ selRegion().swing=+v; e.target.nextElementSibling.textContent=v+'%'; save(); if(SE.isPlaying()) SE.refresh(); return; }
      if(d.vel!==undefined){ PR.vel=+v; if(PR.sel.size){ PR.sel.forEach(function(n){ n.v=+v; }); drawRoll(); save(); } return; }
      if(d.rgain!==undefined){ selRegion().gain=+v; save(); return; }
      if(d.smp && d.smp!=='root'){ t.inst.params[d.smp]=+v; var s1=e.target.nextElementSibling; if(s1) s1.textContent=(+v).toFixed(+e.target.step<1?(+e.target.step<0.01?3:2):0); drawSampler(); save(); return; }
      if(d.padp){ var q2=d.padp.split(':'), pd=t.inst.params.pads[q2[0]]; if(pd){ pd[q2[1]]=+v; save(); } return; }
      if(d.sc==='amount'||d.sc==='rel'){ t.sc=t.sc||{}; t.sc[d.sc]=+v; var s2=e.target.nextElementSibling; if(s2) s2.textContent=d.sc==='amount'?Math.round(v*100)+'%':Math.round(v*1000)+' ms'; save(); return; }
      if(d.lfo && /depth$/.test(d.lfo)){ var s3=e.target.nextElementSibling; if(s3) s3.textContent=Math.round(v*100)+'%'; return; }
      if(d.ins){ t.ins=t.ins||{}; t.ins[d.ins]=+v; var sp2=e.target.nextElementSibling; if(sp2) sp2.textContent=(+v).toFixed(+e.target.step<1?2:0)+(d.ins==='drive'||d.ins==='comp'?'':' dB'); SE.apply(P); save(); return; }
    });
    $('viewStudio').addEventListener('change',function(e){
      var d=e.target.dataset, t=selTrack(), v=e.target.value;
      if(d.loop!==undefined){ pushUndo(); var r=selRegion(); r.loopLen=+v; r.notes=r.notes.filter(function(n){ return n.t<r.loopLen; }); changed(false); }
      if(d.grid!==undefined){ PR.grid=+v; drawRoll(); }
      if(d.chord!==undefined){ PR.chord=+v; }
      if(d.smpreg!==undefined && v){ toSampler(t,null,v); }
      if(d.smpck){ pushUndo(); t.inst.params[d.smpck]=e.target.checked; changed(false); }
      if(d.smp==='root'){ pushUndo(); t.inst.params.root=+v; changed(false); SE.preview(P,t,+v); }
      if(d.smp && d.smp!=='root'){ changed(false); }
      if(d.rackkit!==undefined){ pushUndo(); t.inst.params.kit=v; changed(); }
      if(d.padp){ changed(false); }
      if(d.sc){ pushUndo(); t.sc=t.sc||{amount:0.6,rel:0.18}; if(d.sc==='on'){ t.sc.on=e.target.checked; if(!t.sc.src){ var ss=document.querySelector('[data-sc="src"]'); t.sc.src=ss&&ss.value; } } else if(d.sc==='src') t.sc.src=v; else t.sc[d.sc]=+v; changed(); }
      if(d.gps){ var gs=gpState(); gs[d.gps]=(d.gps==='key')?+v:v; if(d.gps==='style'){ gs.swing=STYLES[v].swing; gs.chord=STYLES[v].chord; } renderPane(); }
      if(d.aion!=null){ AI.plan.tracks[+d.aion].on=e.target.checked; renderPane(); }
      if(d.aipre!=null){ var ap=v.split('|'), tk=AI.plan.tracks[+d.aipre]; tk.kind=ap[0]; tk.preset=ap[1]; SE.preview(P,makeTrack('inst','x',ap[0],ap[1]),tk.role==='drums'||tk.role==='perc'?36:48+P.key); }
      if(d.aikey!==undefined){ try{ localStorage.setItem('gp-claude-key',v.trim()); }catch(e2){} }
      if(d.aimodel!==undefined){ AI.model=v; try{ localStorage.setItem('gp-ai-model',v); }catch(e2){} }
      if(d.scrpreset){ var sp=findMfx(d.scrpreset); if(sp&&v!==''){ pushUndo(); delete sp._draft; sp.params.code=SCRIPTS[+v][1]; sp.params.vals={}; changed(false); renderPane(); if(SE.isPlaying()) SE.refresh(); toast('Script: '+SCRIPTS[+v][0]); } }
      if(d.scp2){ var sq=findMfx(d.scp2); if(sq){ sq.params.vals[d.pn]=e.target.type==='checkbox'?(e.target.checked?1:0):+v; save(); if(SE.isPlaying()) SE.refresh(); } }
      if(d.plsel){ var pq=d.plsel.split(':'), tq=selTrack(), pl2=(tq.plugins||[]).find(function(x){ return x.id===pq[0]; }); if(pl2){ pushUndo(); pl2.params[pq[1]]=isNaN(+v)?v:+v; SE.apply(P); save(); } }
      if(d.plk){ var rp=selRegion(); if(rp&&rp.player){ pushUndo(); if(d.plk==='follow') rp.player.follow=e.target.checked; else if(d.plk==='fills') rp.player.fills=+v; else rp.player[d.plk]=v; changed(false); if(d.plk!=='fills') renderPane(); } }
      if(d.mfx){ pushUndo(); var mq=d.mfx.split(':'); t.mfx=t.mfx||{}; t.mfx[mq[0]]=t.mfx[mq[0]]||{}; var tgt=t.mfx[mq[0]]; if(mq[1]==='on') tgt.on=e.target.checked; else if(mq[1]==='type'||mq[1]==='mode') tgt[mq[1]]=v; else tgt[mq[1]]=+v; changed(false); if(SE.isPlaying()) SE.refresh(); }
      if(d.ti==='out'){}
      if(d.take!==undefined){ var rt=selRegion(); if(rt&&rt.takes){ pushUndo(); useTake(rt,+v,t); changed(false); } }
      if(d.lfo){ pushUndo(); var q=d.lfo.split(':'), li=+q[0]; t.lfos=t.lfos||[]; t.lfos[li]=t.lfos[li]||{on:false,target:li?'pan':'cut',rate:li?2:16,shape:li?'sine':'tri',depth:0.5}; var L=t.lfos[li];
        if(q[1]==='on') L.on=e.target.checked; else if(q[1]==='target'||q[1]==='shape') L[q[1]]=v; else L[q[1]]=+v; changed(); }
      if(e.target.id==='sClkCk'){ P.midiClock=e.target.checked; save(); syncBar(); }
      if(e.target.id==='sClkOff'){ P.clockOffset=+v||0; save(); }
      if(d.roff!==undefined){ pushUndo(); selRegion().offset=Math.max(0,+v); changed(false); }
      if(d.kind!==undefined){ pushUndo(); var pre=Object.keys(SE.PRESETS[v])[0]; t.inst={kind:v,preset:pre,params:clone(SE.PRESETS[v][pre])}; changed(); }
      if(d.ipick!==undefined){ pushUndo(); setInst(t,v); changed(); SE.preview(P,t,isDrum(t.inst.kind)?36:60+P.key); }
      if(d.icat!==undefined){ pushUndo(); setInst(t,catById(v).items[0].join('|')); changed(); SE.preview(P,t,isDrum(t.inst.kind)?36:60+P.key); }
      if(d.preset!==undefined){ pushUndo(); t.inst.preset=v; t.inst.params=clone(SE.PRESETS[t.inst.kind][v]); changed(); }
      if(d.tname!==undefined){ pushUndo(); t.name=v; changed(); }
      if(d.mo!==undefined){ t.midiOut.on=e.target.checked; save(); if(SE.isPlaying()) SE.refresh(); }
      if(d.moch!==undefined){ t.midiOut.ch=Math.max(1,Math.min(16,+v||1)); save(); }
      if(d.mx==='voldb'){ save(); return; }
      if(d.mx||d.fx||d.par) changed(false);
      if(e.target.id==='sPair') recPair=+v;
      if(e.target.id==='sCount'){ P.countIn=e.target.checked; save(); }
      if(e.target.id==='sRQ'){ P.recQuant=+v; save(); }
      if(d.apar){ T(d.apar).autoPar=v; renderLanes(); save(); }
      if(e.target.id==='sLat') recLatency=+v||0;
      if(e.target.id==='sMidiOut'){ midiOut=midiAcc?midiAcc.outputs.get(v)||null:null; }
    });
    document.addEventListener('pointerdown',function(e){ if(e.target.id==='sRollCv') onRollDown(e); else if(e.target.closest('#sArr')) focusArea='arr'; });
    addEventListener('keydown',onKey); addEventListener('keyup',function(e){ if(!active()||!pianoOn) return; var k=KEYMAP[e.key.toLowerCase()]; if(k!=null){ noteOff(60+oct*12+k); } });
    new ResizeObserver(function(){ if(active()) document.querySelectorAll('.sreg').forEach(drawRegion); }).observe($('sArr'));
  }
  async function openIn(){ try{ var info=await SE.openInput($('sInput').value); inputOpen=true; toast('Ingang actief: '+info.label+' ('+info.channels+' kanalen)'); renderPane(); refreshInputs(); requestAnimationFrame(function lv(){ meters(); if(inputOpen && tab==='rec') requestAnimationFrame(lv); }); }
    catch(e){ toast('Geen toegang tot je audio-ingang: '+e.message); } }
  function active(){ return !$('viewStudio').hidden; }
  async function onKey(e){
    if(!active()) return; var tag=e.target.tagName; if(/INPUT|SELECT|TEXTAREA/.test(tag)) return;
    if(!$('sAdd').hidden||!$('sAsk').hidden||!$('sConf').hidden){ if(e.key==='Escape'){ $('sAdd').hidden=true; } return; }
    var k=e.key.toLowerCase(), mod=e.metaKey||e.ctrlKey;
    if(k==='escape'){ closeCtx(); $('sHelp').hidden=true; setTool('pointer'); PR.sel=new Set(); if($('sRollCv')) drawRoll(); return; }
    if(e.code==='Space'){ e.preventDefault(); toggle(); return; }
    if(mod && k==='z'){ e.preventDefault(); if(e.shiftKey) redo(); else undo(); return; }
    if(focusArea==='roll' && rollKey(e,k,mod)){ e.preventDefault(); return; }
    if(mod && k==='a'){ e.preventDefault(); selectAll(); return; }
    if(mod && k==='j'){ e.preventDefault(); joinSelected(); return; }
    if(mod && k==='u'){ e.preventDefault(); cycleToSel(); return; }
    if(mod && k==='x'){ e.preventDefault(); cutSelected(); return; }
    if(k==='tab' && !mod){ e.preventDefault(); setView(VIEW==='ses'?'arr':'ses'); return; }
    if(mod && e.shiftKey && k==='d'){ e.preventDefault(); makeStack(); return; }
    if(mod && e.altKey && k==='n'){ e.preventDefault(); openAddTrack(); return; }
    if(mod && (k==='arrowleft'||k==='arrowright')){ e.preventDefault(); zoomBy(k==='arrowright'?1.25:0.8); return; }
    if(mod && (k==='arrowup'||k==='arrowdown')){ e.preventDefault(); thBy(k==='arrowdown'?10:-10); return; }
    if(e.altKey && (k==='arrowleft'||k==='arrowright')){ e.preventDefault(); nudge(k==='arrowleft'?-1:1); return; }
    if(mod && k==='t'){ e.preventDefault(); splitAt(playhead); return; }
    if(mod && k==='c'){ copySelected(); return; }
    if(mod && k==='v'){ e.preventDefault(); pasteAt(snapBeat(playhead)); return; }
    if(mod && k==='d'){ e.preventDefault(); dupSelected(1); return; }
    if(mod) return;
    if(pianoOn){ if(k==='z'){ oct=Math.max(-3,oct-1); toast('Octaaf '+(4+oct)); return; } if(k==='x'){ oct=Math.min(3,oct+1); toast('Octaaf '+(4+oct)); return; }
      var s=KEYMAP[k]; if(s!=null){ if(!e.repeat) noteOn(60+oct*12+s,100); e.preventDefault(); return; } }
    if(k==='backspace'||k==='delete'){ e.preventDefault(); if(delSelected()) return; var t2=selTrack(); if(t2 && await sure('Spoor "'+t2.name+'" verwijderen?')){ pushUndo(); P.tracks=P.tracks.filter(function(x){ return x!==t2; }); setSel(null,null); changed(); } return; }
    var tools={'1':'pointer','2':'pencil','3':'scissors','4':'eraser','5':'mute'}; if(tools[k]){ setTool(tools[k]); return; }
    if(k==='a' && e.shiftKey && !mod){ tab='ai'; UI.ed=true; renderPane(); applyLayout(); return; }
    if(k==='m' && e.shiftKey){ openWin('__master','ma'); return; }
    if(k==='m'){ muteSelected(); return; }
    if(k==='b'||k==='y'){ LIB.open=!LIB.open; renderLib(); return; }
    if(k==='i'){ UI.insp=!UI.insp; applyLayout(); saveUI(); return; }
    if(k==='e'){ toggleBottom('editor'); return; }
    if(k==='x'){ toggleBottom('mixer'); return; }
    if(k===','){ moveBar(-1); return; } if(k==='.'){ moveBar(1); return; }
    if(k==='z'){ zoomFit(); return; }
    if(k==='f' && e.shiftKey){ selectAfter(); return; }
    if(k==='?'){ $('sHelp').hidden=false; return; }
    if(k==='r'){ toggleRecord(); } else if(k==='c'){ P.loop.on=!P.loop.on; changed(); } else if(k==='k'){ $('sMetro').click(); } else if(k==='enter'){ $('sToStart').click(); }
  }
  function applyTH(){ $('viewStudio').style.setProperty('--th',(P.trackH||62)+'px'); $('sTH').value=P.trackH||62; document.querySelectorAll('.sreg').forEach(drawRegion); save(); }

  // ---------- tonen ----------
  var initP=null;
  function init(){ return initP||(initP=doInit()); }
  async function doInit(){
    $('sKey').innerHTML=NAMES.map(function(n,i){ return '<option value="'+i+'">'+n+'</option>'; }).join('');
    $('sScale').innerHTML=SCALE_KEYS.map(function(k){ return '<option value="'+k+'">'+SCALES[k].label+'</option>'; }).join('');
    $('sSnap').innerHTML=SNAPS.map(function(s){ return '<option value="'+s[1]+'">'+s[0]+'</option>'; }).join('');
    loadUserPresets(); bind(); setTool('pointer'); applyLayout(); SE.setWarp(getWarp); if(UI.view==='ses') setTimeout(function(){ setView('ses'); },0);
    if(!P){ var ok=await load(); if(!ok) P=newProject(); }
    SE.setBuffers(BUF);
    render(true);
  }
  function show(){ init().then(function(){ render(true); applyLayout(); }); }
  function hasContent(){ return P && songEnd()>0; }

  return {init:init, show:show, fromAnalysis:fromAnalysis, stop:function(){ if(SE.isPlaying()) stop(); }, get P(){ return P; }, get AI(){ return AI; }, hasContent:hasContent};
})();
