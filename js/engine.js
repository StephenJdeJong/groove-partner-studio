// =====================================================================
//  Afspelen: jouw audiosporen + voorbeeld van de aanbevolen sporen,
//  en een MIDI-schrijver voor export naar Logic.
// =====================================================================
var ENGINE = (function(){
  var ac=null, master, comp, dlyIn, noiseBuf, laneGain={};
  function ctx(){
    if(ac) return ac;
    ac=new (window.AudioContext||window.webkitAudioContext)();
    comp=ac.createDynamicsCompressor(); comp.threshold.value=-12; comp.ratio.value=3; comp.connect(ac.destination);
    master=ac.createGain(); master.gain.value=0.85; master.connect(comp);
    dlyIn=ac.createGain(); var dly=ac.createDelay(2), fb=ac.createGain(), lp=ac.createBiquadFilter(), out=ac.createGain();
    dly.delayTime.value=0.36; fb.gain.value=0.38; lp.type='lowpass'; lp.frequency.value=2600; out.gain.value=0.45;
    dlyIn.connect(dly); dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(out); out.connect(master);
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate); var nd=noiseBuf.getChannelData(0); for(var i=0;i<nd.length;i++) nd[i]=Math.random()*2-1;
    return ac;
  }
  function gain(id){ ctx(); if(!laneGain[id]){ var g=ac.createGain(); g.connect(master); laneGain[id]=g; } return laneGain[id]; }
  function setLane(id,vol){ gain(id).gain.setTargetAtTime(vol,ac.currentTime,0.02); }

  var mtof=function(n){ return 440*Math.pow(2,(n-69)/12); };
  function env(g,t,a,peak,d){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002,peak),t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+a+d); }
  function noise(dst,t,d,type,f,q,peak){ var s=ac.createBufferSource(); s.buffer=noiseBuf; var fl=ac.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; var g=ac.createGain(); s.connect(fl); fl.connect(g); g.connect(dst); env(g,t,0.001,peak,d); s.start(t,Math.random()*0.5); s.stop(t+d+0.05); }
  function osc(dst,t,type,f,d,peak,f2){ var o=ac.createOscillator(); o.type=type; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+d*0.6); var g=ac.createGain(); o.connect(g); g.connect(dst); env(g,t,0.002,peak,d); o.start(t); o.stop(t+d+0.05); }
  var DRUM={
    kick:function(o,t,v){ osc(o,t,'sine',165,0.42,0.95*v,46); },
    clap:function(o,t,v){ [0,0.011,0.022].forEach(function(x){ noise(o,t+x,0.02,'bandpass',1250,1.3,0.55*v); }); noise(o,t+0.03,0.16,'bandpass',1250,1.1,0.4*v); },
    snare:function(o,t,v){ noise(o,t,0.16,'bandpass',1900,0.8,0.45*v); osc(o,t,'triangle',190,0.09,0.3*v); },
    rim:function(o,t,v){ osc(o,t,'square',1750,0.03,0.18*v); osc(o,t,'triangle',480,0.03,0.2*v); },
    ch:function(o,t,v){ noise(o,t,0.045,'highpass',8000,0.7,0.32*v); },
    oh:function(o,t,v){ noise(o,t,0.28,'highpass',7500,0.7,0.22*v); },
    ride:function(o,t,v){ noise(o,t,0.45,'bandpass',6200,0.6,0.12*v); },
    tomLo:function(o,t,v){ osc(o,t,'sine',95,0.3,0.6*v,70); }, tomMid:function(o,t,v){ osc(o,t,'sine',135,0.26,0.55*v,100); }, tomHi:function(o,t,v){ osc(o,t,'sine',185,0.22,0.5*v,140); },
    congaHi:function(o,t,v){ osc(o,t,'sine',340,0.17,0.45*v,320); }, congaMute:function(o,t,v){ osc(o,t,'sine',340,0.06,0.45*v,320); }, congaLo:function(o,t,v){ osc(o,t,'sine',225,0.22,0.45*v,210); },
    shaker:function(o,t,v){ noise(o,t,0.05,'highpass',6500,0.6,0.16*v); },
    cowbell:function(o,t,v){ osc(o,t,'square',560,0.18,0.06*v); osc(o,t,'square',845,0.18,0.06*v); }
  };
  function synth(dst,t,n,d,v,p){
    var fl=ac.createBiquadFilter(); fl.type='lowpass'; fl.Q.value=p.q||1; fl.frequency.setValueAtTime(p.cut,t); fl.frequency.exponentialRampToValueAtTime(p.cutEnd,t+Math.max(0.05,d));
    var g=ac.createGain(); fl.connect(g); g.connect(dst); if(p.send){ var s=ac.createGain(); s.gain.value=p.send; g.connect(s); s.connect(dlyIn); }
    var a=p.a||0.005, rel=p.rel||0.08, end=t+Math.max(a,d);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(p.peak*v,t+a); g.gain.setValueAtTime(p.peak*v,end); g.gain.exponentialRampToValueAtTime(0.0001,end+rel);
    (p.types||['sawtooth','sawtooth']).forEach(function(ty,i,arr){ var o=ac.createOscillator(); o.type=ty; o.frequency.value=mtof(n); o.detune.value=arr.length>1?(i?1:-1)*(p.det||8):0; o.connect(fl); o.start(t); o.stop(end+rel+0.05); });
  }
  var VOICE={
    bass:function(o,t,e){ synth(o,t,e.n,e.dur,e.v,{types:['sawtooth','square'],det:4,cut:900,cutEnd:220,rel:0.05,peak:0.22,q:3}); },
    stabs:function(o,t,e){ synth(o,t,e.n,e.dur,e.v,{det:7,cut:2600,cutEnd:700,rel:0.12,peak:0.07,send:0.35}); },
    pad:function(o,t,e){ synth(o,t,e.n,e.dur,e.v,{det:12,cut:1100,cutEnd:900,a:0.5,rel:0.8,peak:0.035,send:0.25}); },
    arp:function(o,t,e){ synth(o,t,e.n,Math.min(e.dur,0.12),e.v,{types:['square'],cut:3200,cutEnd:500,rel:0.15,peak:0.07,send:0.4}); },
    lead:function(o,t,e){ synth(o,t,e.n,e.dur,e.v,{types:['triangle','sine'],det:3,cut:3000,cutEnd:1800,a:0.01,rel:0.15,peak:0.12,send:0.3}); }
  };

  // ---- transport ----
  var S={playing:false, timer:0, startT:0, evs:[], idx:0, cycle:0, loopSec:0, srcs:[], onStop:null};
  // audio: [{id, buffer}], parts: [{id, role, notes(ticks), beats}], region:{startSec, bars, barSec, bpm}
  function play(audio,parts,region,audible){
    stop(); ctx(); ac.resume();
    var spb=60/region.bpm, loopSec=region.bars*region.barSec, regionBeat=(region.startBar-1)*4;
    var evs=[];
    parts.forEach(function(p){
      var tick=spb/PPQ, L=p.beats;
      for(var rep=0; rep*L*spb < loopSec + L*spb; rep++){
        p.notes.forEach(function(n){
          var beatAbs=rep*L+n.t/PPQ; var rel=beatAbs - (regionBeat % L);
          if(rel<0) return; var time=rel*spb; if(time>=loopSec) return;
          evs.push({time:time, dur:n.d*tick, n:n.n, v:n.v/127, k:n.k, id:p.id, role:p.role});
        });
      }
    });
    evs.sort(function(a,b){ return a.time-b.time; });
    S.evs=evs; S.loopSec=loopSec; S.idx=0; S.cycle=0; S.audible=audible;
    S.startT=ac.currentTime+0.12; S.playing=true; S.audio=audio; S.region=region;
    startAudio(S.startT);
    sched(); S.timer=setInterval(sched,25);
  }
  function startAudio(when){
    S.srcs=S.audio.map(function(a){
      var s=ac.createBufferSource(); s.buffer=a.buffer; s.loop=true;
      var st=Math.max(0,S.region.startSec); s.loopStart=st; s.loopEnd=Math.min(a.buffer.duration,st+S.loopSec);
      s.connect(gain(a.id)); s.start(when,Math.min(st,a.buffer.duration-0.05)); return s;
    });
  }
  function sched(){
    if(!S.playing || !S.evs.length) return;
    var h=ac.currentTime+0.15;
    for(var g=0;g<5000;g++){
      var e=S.evs[S.idx], t=S.startT+S.cycle*S.loopSec+e.time;
      if(t>h) break;
      if(t>=ac.currentTime-0.02 && S.audible(e.id)){ var out=gain(e.id); if(e.k) DRUM[e.k]&&DRUM[e.k](out,t,e.v); else VOICE[e.role]&&VOICE[e.role](out,t,e); }
      S.idx++; if(S.idx>=S.evs.length){ S.idx=0; S.cycle++; }
    }
  }
  function stop(){ S.playing=false; clearInterval(S.timer); S.srcs.forEach(function(s){ try{s.stop();}catch(e){} }); S.srcs=[]; }
  function position(){ if(!S.playing) return -1; var el=ac.currentTime-S.startT; if(el<0) return 0; return (el%S.loopSec)/S.loopSec; }

  // ---- MIDI ----
  function Buf(){ this.a=[]; }
  Buf.prototype.b=function(){ for(var i=0;i<arguments.length;i++) this.a.push(arguments[i]&255); return this; };
  Buf.prototype.arr=function(x){ for(var i=0;i<x.length;i++) this.a.push(x[i]&255); return this; };
  Buf.prototype.u16=function(v){ return this.b(v>>8,v); };
  Buf.prototype.u32=function(v){ return this.b(v>>>24,v>>16,v>>8,v); };
  Buf.prototype.vlq=function(n){ var t=[n&127]; while(n>>=7) t.unshift((n&127)|128); return this.arr(t); };
  function txt(type,s){ var t=Array.from(new TextEncoder().encode(s)); return new Buf().b(0xFF,type).vlq(t.length).arr(t).a; }
  function chunk(evs){ var body=new Buf(), last=0; evs.forEach(function(e){ body.vlq(e.t-last).arr(e.data); last=e.t; }); body.b(0,0xFF,0x2F,0);
    return new Buf().arr([0x4D,0x54,0x72,0x6B]).u32(body.a.length).arr(body.a).a; }
  function midiFile(tracks,bpm,bars){
    var tempo=Math.round(60000000/bpm), out=new Buf().arr([0x4D,0x54,0x68,0x64]).u32(6).u16(1).u16(tracks.length+1).u16(PPQ);
    out.arr(chunk([{t:0,data:txt(3,'Tempo')},{t:0,data:[0xFF,0x51,3,tempo>>16,tempo>>8,tempo]},{t:0,data:[0xFF,0x58,4,4,2,24,8]}]));
    tracks.forEach(function(tr){
      var ev=[{t:0,o:0,data:txt(3,tr.name)}], ch=(tr.ch-1)&15, total=bars*BAR;
      for(var rep=0; rep*tr.beats*PPQ<total; rep++) tr.notes.forEach(function(n){
        var t=rep*tr.beats*PPQ+n.t; if(t>=total) return;
        ev.push({t:t,o:2,data:[0x90|ch,n.n,n.v]}); ev.push({t:Math.min(total,t+n.d),o:1,data:[0x80|ch,n.n,0]}); });
      ev.sort(function(a,b){ return a.t-b.t||a.o-b.o; }); out.arr(chunk(ev));
    });
    return new Uint8Array(out.a);
  }

  return {ctx:ctx, setLane:setLane, play:play, stop:stop, position:position, isPlaying:function(){ return S.playing; }, midiFile:midiFile};
})();
