// =====================================================================
//  Studio-engine: mixer, instrumenten, afspelen met loop, opnemen,
//  metronoom en offline renderen naar WAV.
// =====================================================================
var SE = (function(){

  // ---------- instrument-presets ----------
  var PRESETS = {
    drums: {
      '909 (RD-8)': {kit:'909', tune:0, decay:1},
      '808':        {kit:'808', tune:0, decay:1.4},
      'Strak & kort': {kit:'909', tune:2, decay:0.6},
      'Diep & lang':  {kit:'909', tune:-3, decay:1.6},
      '808 electro':  {kit:'808', tune:2, decay:0.8}
    },
    bass: {
      'Analoge bas': {wave:['sawtooth','square'], det:4, cut:420, res:3, env:0.55, dec:0.18, att:0.003, rel:0.06, peak:0.24},
      'Sub bas':     {wave:['sine'], det:0, cut:500, res:0.5, env:0.05, dec:0.3, att:0.005, rel:0.08, peak:0.4},
      'Acid 303':    {wave:['sawtooth'], det:0, cut:260, res:16, env:0.8, dec:0.16, att:0.002, rel:0.04, peak:0.2},
      'Dub bas':     {wave:['sine','triangle'], det:2, cut:300, res:1, env:0.2, dec:0.25, att:0.01, rel:0.15, peak:0.35},
      'Reese bas':   {wave:['sawtooth','sawtooth'], det:22, cut:650, res:1.5, env:0.15, dec:0.4, att:0.01, rel:0.12, peak:0.18},
      'Electro bas': {wave:['square'], det:0, cut:900, res:4, env:0.5, dec:0.12, att:0.002, rel:0.05, peak:0.16},
      'Orgelbas':    {wave:['square','sine'], det:1, cut:1400, res:0.6, env:0.1, dec:0.2, att:0.004, rel:0.07, peak:0.2}
    },
    poly: {
      'Warme pad':    {wave:['sawtooth','sawtooth'], det:12, cut:900, res:0.7, env:0.15, dec:1.2, att:0.6, rel:1.0, peak:0.045},
      'Dub stab':     {wave:['sawtooth','square'], det:7, cut:700, res:2, env:0.6, dec:0.25, att:0.004, rel:0.15, peak:0.07, delay:0.55},
      'Detroit strings': {wave:['sawtooth','sawtooth'], det:9, cut:2200, res:0.5, env:0.1, dec:0.8, att:0.25, rel:0.7, peak:0.05},
      'Pluck':        {wave:['square'], det:0, cut:500, res:2, env:0.85, dec:0.12, att:0.002, rel:0.18, peak:0.07, delay:0.35},
      'Zachte lead':  {wave:['triangle','sine'], det:3, cut:2600, res:1, env:0.2, dec:0.3, att:0.01, rel:0.18, peak:0.12, delay:0.25},
      'Supersaw':     {wave:['sawtooth','sawtooth'], det:26, cut:3200, res:0.8, env:0.25, dec:0.5, att:0.02, rel:0.5, peak:0.05},
      'Hoover':       {wave:['sawtooth','square'], det:30, cut:1800, res:3, env:0.5, dec:0.6, att:0.08, rel:0.4, peak:0.06},
      'Belletjes':    {wave:['triangle'], det:0, cut:5000, res:1, env:0.9, dec:0.2, att:0.001, rel:0.6, peak:0.09, delay:0.45},
      'Ambient drone':{wave:['sawtooth','triangle'], det:8, cut:600, res:0.5, env:0.05, dec:2, att:2.2, rel:3, peak:0.04, delay:0.3},
      'Brass stab':   {wave:['sawtooth','sawtooth'], det:6, cut:1100, res:1.2, env:0.7, dec:0.22, att:0.02, rel:0.12, peak:0.07}
    },
    keys: {
      'Housepiano':   {model:'piano', cut:5000, peak:0.16},
      'M1-orgel':     {model:'organ', cut:3200, peak:0.07},
      'Elektrische piano': {model:'ep', cut:4000, peak:0.13},
      'Donkere Rhodes': {model:'ep', cut:1800, peak:0.16},
      'Lo-fi piano':  {model:'piano', cut:1600, peak:0.18},
      'Korg-orgel':   {model:'organ', cut:5000, peak:0.06}
    }
  };
  var KIND_NL = {drums:'Drums', bass:'Bas-synth', poly:'Poly-synth', keys:'Keys'};
  var DRUM_KIND = {35:'kick',36:'kick',37:'rim',38:'snare',40:'snare',39:'clap',42:'ch',44:'ch',46:'oh',49:'ride',51:'ride',
    41:'tomLo',43:'tomLo',45:'tomLo',47:'tomMid',48:'tomHi',50:'tomHi',56:'cowbell',62:'congaMute',63:'congaHi',64:'congaLo',70:'shaker',82:'shaker'};

  function mtof(n){ return 440*Math.pow(2,(n-69)/12); }
  var noiseCache = new WeakMap();
  function noiseBuf(ctx){ var b=noiseCache.get(ctx); if(!b){ b=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate); var d=b.getChannelData(0); for(var i=0;i<d.length;i++) d[i]=Math.random()*2-1; noiseCache.set(ctx,b); } return b; }
  function env(g,t,a,peak,d){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002,peak),t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+a+d); }
  function noise(ctx,out,t,d,type,f,q,peak){ var s=ctx.createBufferSource(); s.buffer=noiseBuf(ctx); var fl=ctx.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; var g=ctx.createGain(); s.connect(fl); fl.connect(g); g.connect(out); env(g,t,0.001,peak,d); s.start(t,Math.random()*0.5); s.stop(t+d+0.05); }
  function osc(ctx,out,t,type,f,d,peak,f2){ var o=ctx.createOscillator(); o.type=type; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+d*0.6); var g=ctx.createGain(); o.connect(g); g.connect(out); env(g,t,0.002,peak,d); o.start(t); o.stop(t+d+0.05); }

  function drum(ctx,out,t,note,v,p){
    var k=DRUM_KIND[note]; if(!k) return;
    var tu=Math.pow(2,(p.tune||0)/12), dc=p.decay||1, is808=p.kit==='808';
    switch(k){
      case 'kick': is808 ? osc(ctx,out,t,'sine',120*tu,0.9*dc,1.0*v,44*tu) : osc(ctx,out,t,'sine',165*tu,0.42*dc,0.95*v,46*tu); break;
      case 'clap': [0,0.011,0.022].forEach(function(x){ noise(ctx,out,t+x,0.02,'bandpass',1250*tu,1.3,0.55*v); }); noise(ctx,out,t+0.03,0.16*dc,'bandpass',1250*tu,1.1,0.4*v); break;
      case 'snare': noise(ctx,out,t,0.16*dc,'bandpass',1900*tu,0.8,0.45*v); osc(ctx,out,t,'triangle',(is808?230:190)*tu,0.09*dc,0.3*v); break;
      case 'rim': osc(ctx,out,t,'square',1750*tu,0.03,0.18*v); osc(ctx,out,t,'triangle',480*tu,0.03,0.2*v); break;
      case 'ch': noise(ctx,out,t,0.045*dc,'highpass',8000,0.7,0.32*v); break;
      case 'oh': noise(ctx,out,t,0.28*dc,'highpass',7500,0.7,0.22*v); break;
      case 'ride': noise(ctx,out,t,0.45*dc,'bandpass',6200,0.6,0.12*v); break;
      case 'tomLo': osc(ctx,out,t,'sine',95*tu,0.3*dc,0.6*v,70*tu); break;
      case 'tomMid': osc(ctx,out,t,'sine',135*tu,0.26*dc,0.55*v,100*tu); break;
      case 'tomHi': osc(ctx,out,t,'sine',185*tu,0.22*dc,0.5*v,140*tu); break;
      case 'congaHi': osc(ctx,out,t,'sine',340*tu,0.17*dc,0.45*v,320*tu); break;
      case 'congaMute': osc(ctx,out,t,'sine',340*tu,0.06,0.45*v,320*tu); break;
      case 'congaLo': osc(ctx,out,t,'sine',225*tu,0.22*dc,0.45*v,210*tu); break;
      case 'shaker': noise(ctx,out,t,0.05*dc,'highpass',6500,0.6,0.16*v); break;
      case 'cowbell': osc(ctx,out,t,'square',560*tu,0.18*dc,0.06*v); osc(ctx,out,t,'square',845*tu,0.18*dc,0.06*v); break;
    }
  }

  // synth-stem met aanslag en loslaten; geeft stop(t) terug
  function synthVoice(ctx,out,send,t,n,v,p){
    var fl=ctx.createBiquadFilter(); fl.type='lowpass'; fl.Q.value=p.res||1;
    var base=p.cut||1200, top=Math.min(16000,base+(p.env||0)*9000);
    fl.frequency.setValueAtTime(top,t); fl.frequency.setTargetAtTime(base,t+0.001,Math.max(0.01,(p.dec||0.2)/3));
    var g=ctx.createGain(), pk=(p.peak||0.1)*v, a=Math.max(0.001,p.att||0.005);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(pk,t+a);
    fl.connect(g); g.connect(out);
    if(send && p.delay){ var s=ctx.createGain(); s.gain.value=p.delay; g.connect(s); s.connect(send); }
    var oscs=(p.wave||['sawtooth']).map(function(ty,i,arr){ var o=ctx.createOscillator(); o.type=ty; o.frequency.value=mtof(n); o.detune.value=arr.length>1?(i?1:-1)*(p.det||0):0; o.connect(fl); o.start(t); return o; });
    return {stop:function(t2){ var r=Math.max(0.02,p.rel||0.1); t2=Math.max(t2,t+a); g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(pk,t2); g.gain.exponentialRampToValueAtTime(0.0001,t2+r); oscs.forEach(function(o){ o.stop(t2+r+0.05); }); }};
  }
  function keysVoice(ctx,out,t,n,v,p){
    var f=mtof(n), g=ctx.createGain(), fl=ctx.createBiquadFilter(); fl.type='lowpass'; fl.frequency.value=p.cut||4000; fl.connect(g); g.connect(out);
    var pk=(p.peak||0.12)*v, parts, decay;
    if(p.model==='organ'){ parts=[[ 'square',1,0.5],['sine',2,0.6],['sine',4,0.25],['sine',0.5,0.5]]; decay=0; }
    else if(p.model==='ep'){ parts=[['sine',1,1],['sine',2,0.25],['sine',3.5,0.18]]; decay=2.2; }
    else { parts=[['triangle',1,1],['sine',2,0.5],['sine',3,0.18],['sawtooth',1,0.08]]; decay=1.4; }
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(pk,t+0.004);
    if(decay) g.gain.setTargetAtTime(pk*0.15,t+0.01,decay/3);
    var oscs=parts.map(function(q){ var o=ctx.createOscillator(), og=ctx.createGain(); o.type=q[0]; o.frequency.value=f*q[1]; og.gain.value=q[2]; o.connect(og); og.connect(fl); o.start(t); return o; });
    return {stop:function(t2){ t2=Math.max(t2,t+0.01); g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(Math.max(0.0002,pk*(decay?0.3:1)),t2); g.gain.exponentialRampToValueAtTime(0.0001,t2+0.18); oscs.forEach(function(o){ o.stop(t2+0.25); }); }};
  }
  function playNote(ctx,tn,t,n,v){
    var inst=tn.inst;
    if(inst.kind==='drums'){ drum(ctx,tn.input,t,n,v,inst.params); return {stop:function(){}}; }
    if(inst.kind==='keys') return keysVoice(ctx,tn.input,t,n,v,inst.params);
    return synthVoice(ctx,tn.input,tn.graph.delayIn,t,n,v,inst.params);
  }

  // ---------- mixgraph (per AudioContext) ----------
  function impulse(ctx,sec){ var len=Math.floor(ctx.sampleRate*sec), b=ctx.createBuffer(2,len,ctx.sampleRate); for(var c=0;c<2;c++){ var d=b.getChannelData(c); for(var i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3); } return b; }
  function Graph(ctx,bpm){
    this.ctx=ctx; this.tracks={};
    this.master=ctx.createGain(); this.master.gain.value=0.9;
    this.comp=ctx.createDynamicsCompressor(); this.comp.threshold.value=-10; this.comp.ratio.value=3;
    this.master.connect(this.comp); this.comp.connect(ctx.destination);
    this.meter=ctx.createAnalyser(); this.meter.fftSize=512; this.comp.connect(this.meter);
    this.delayIn=ctx.createGain(); var dl=ctx.createDelay(2), fb=ctx.createGain(), lp=ctx.createBiquadFilter(), dout=ctx.createGain();
    dl.delayTime.value=0.75*60/bpm; fb.gain.value=0.4; lp.type='lowpass'; lp.frequency.value=2500; dout.gain.value=0.5;
    this.delayIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(dout); dout.connect(this.master); this.dl=dl;
    this.revIn=ctx.createGain(); var cv=ctx.createConvolver(); cv.buffer=impulse(ctx,2.6); var rout=ctx.createGain(); rout.gain.value=0.6;
    this.revIn.connect(cv); cv.connect(rout); rout.connect(this.master);
  }
  Graph.prototype.setBpm=function(bpm){ this.dl.delayTime.setValueAtTime(0.75*60/bpm,this.ctx.currentTime); };
  Graph.prototype.track=function(tr){
    var ctx=this.ctx, n=this.tracks[tr.id];
    if(!n){
      n={graph:this}; n.input=ctx.createGain(); n.filter=ctx.createBiquadFilter(); n.filter.type='lowpass';
      n.pan=ctx.createStereoPanner(); n.vol=ctx.createGain(); n.mute=ctx.createGain(); n.dS=ctx.createGain(); n.rS=ctx.createGain();
      n.meter=ctx.createAnalyser(); n.meter.fftSize=256;
      n.lo=ctx.createBiquadFilter(); n.lo.type='lowshelf'; n.lo.frequency.value=120;
      n.mid=ctx.createBiquadFilter(); n.mid.type='peaking'; n.mid.frequency.value=1000; n.mid.Q.value=0.8;
      n.hi=ctx.createBiquadFilter(); n.hi.type='highshelf'; n.hi.frequency.value=8000;
      n.drive=ctx.createWaveShaper(); n.drive.oversample='2x'; n.comp=ctx.createDynamicsCompressor(); n.comp.attack.value=0.005; n.comp.release.value=0.15;
      n.input.connect(n.lo); n.lo.connect(n.mid); n.mid.connect(n.hi); n.hi.connect(n.drive); n.drive.connect(n.comp); n.comp.connect(n.filter); n.filter.connect(n.pan); n.pan.connect(n.vol); n.vol.connect(n.mute); n.mute.connect(this.master);
      n.mute.connect(n.dS); n.dS.connect(this.delayIn); n.mute.connect(n.rS); n.rS.connect(this.revIn); n.mute.connect(n.meter);
      this.tracks[tr.id]=n;
    }
    n.inst=tr.inst||{kind:'audio'};
    return n;
  };
  var curveCache={};
  function driveCurve(a){ var k=Math.round(a*20)/20; if(curveCache[k]) return curveCache[k]; var n=1024, c=new Float32Array(n), amt=1+k*30;
    for(var i=0;i<n;i++){ var x=i/(n-1)*2-1; c[i]=Math.tanh(x*amt)/Math.tanh(amt); } return (curveCache[k]=c); }
  function hasAuto(tr,k){ return tr.auto && tr.auto[k] && tr.auto[k].length>0; }
  function setP(param,v,t0,now){ if(now) param.value=v; else param.setTargetAtTime(v,t0,0.01); }
  Graph.prototype.apply=function(P,now){
    var anySolo=P.tracks.some(function(t){ return t.solo; }), t0=this.ctx.currentTime, self=this;
    P.tracks.forEach(function(tr){
      var n=self.track(tr), on=anySolo?tr.solo:!tr.mute, ins=tr.ins||{};
      if(!hasAuto(tr,'vol')) setP(n.vol.gain,tr.vol,t0,now);
      if(!hasAuto(tr,'pan')) setP(n.pan.pan,tr.pan,t0,now);
      if(!hasAuto(tr,'cut')) setP(n.filter.frequency,tr.fx.cutoff,t0,now);
      if(!hasAuto(tr,'dly')) setP(n.dS.gain,tr.fx.delay,t0,now);
      setP(n.mute.gain,on?1:0,t0,now); setP(n.rS.gain,tr.fx.reverb,t0,now);
      setP(n.lo.gain,ins.low||0,t0,now); setP(n.mid.gain,ins.mid||0,t0,now); setP(n.hi.gain,ins.high||0,t0,now);
      var dr=ins.drive||0; if(n._dr!==dr){ n.drive.curve=dr>0?driveCurve(dr):null; n._dr=dr; }
      var cp=ins.comp||0; setP(n.comp.threshold,-cp*32,t0,now); setP(n.comp.ratio,1+cp*7,t0,now);
    });
    setP(this.master.gain,P.masterVol,t0,now);
  };
  function autoAt(pts,b){ if(b<=pts[0].b) return pts[0].v; for(var i=1;i<pts.length;i++) if(b<=pts[i].b){ var a=pts[i-1], c=pts[i]; return a.v+(c.v-a.v)*(b-a.b)/((c.b-a.b)||1); } return pts[pts.length-1].v; }
  var AUTO_MAP={vol:function(v){ return v*1.2; }, cut:function(v){ return 60*Math.pow(20000/60,v); }, pan:function(v){ return v*2-1; }, dly:function(v){ return v; }};
  function autoParam(n,k){ return k==='vol'?n.vol.gain:k==='cut'?n.filter.frequency:k==='pan'?n.pan.pan:n.dS.gain; }
  function scheduleAuto(tr,n,b0,b1,t0,spb){
    ['vol','cut','pan','dly'].forEach(function(k){ if(!hasAuto(tr,k)) return; var pts=tr.auto[k].slice().sort(function(a,c){ return a.b-c.b; }), prm=autoParam(n,k), f=AUTO_MAP[k];
      prm.setValueAtTime(f(autoAt(pts,b0)),t0);
      pts.forEach(function(p){ if(p.b>b0 && p.b<b1) prm.linearRampToValueAtTime(f(p.v),t0+(p.b-b0)*spb); });
      prm.linearRampToValueAtTime(f(autoAt(pts,b1)),t0+(b1-b0)*spb); });
  }


  // ---------- planning van noten en audio in een stuk tijd ----------
  function isAudible(P,tr){ var anySolo=P.tracks.some(function(t){ return t.solo; }); return anySolo?tr.solo:!tr.mute; }
  function regionNotes(rg,b0,b1){
    var out=[], L=rg.loopLen||rg.len, sw=rg.swing||50, ph=rg.phase||0, base=rg.start-ph;
    var kStart=Math.max(0,Math.floor((b0-base)/L)-1), kEnd=Math.floor((b1-base)/L);
    for(var k=kStart;k<=kEnd;k++) rg.notes.forEach(function(n){
      if(n.t>=L) return;
      var t=rg.q?Math.min(L-1e-6,Math.round(n.t/rg.q)*rg.q):n.t; if(sw>50){ var q=t*4; if(Math.abs(q-Math.round(q))<1e-6 && Math.round(q)%2===1) t+=(sw-50)/50*0.25; }
      var b=base+k*L+t; if(b>=b0 && b<b1 && b>=rg.start-1e-9 && b<rg.start+rg.len) out.push({b:b, d:Math.min(n.d, rg.start+rg.len-b), n:Math.max(0,Math.min(127,n.n+(rg.tp||0))), v:Math.max(1,Math.min(127,n.v+(rg.vo||0)))});
    });
    return out;
  }
  // plan [b0,b1) vanaf ctx-tijd t0. jump=true: ook audio die al loopt starten.
  function scheduleRange(P,g,b0,b1,t0,jump,loopEnd,opts){
    var spb=60/P.bpm, ctx=g.ctx, started=[];
    P.tracks.forEach(function(tr){
      var tn=g.track(tr);
      if(tr.auto) scheduleAuto(tr,tn,b0,b1,t0,spb);
      tr.regions.forEach(function(rg){
        if(rg.muted) return;
        var end=rg.start+rg.len; if(end<=b0 || rg.start>=b1) return;
        if(tr.type==='audio'){
          var buf=opts.buffers[rg.bufId]; if(!buf) return;
          var st=null;
          if(rg.start>=b0 && rg.start<b1) st=rg.start; else if(jump && rg.start<b0 && end>b0) st=b0;
          if(st===null) return;
          var stopB=loopEnd?Math.min(end,loopEnd):end; if(stopB<=st) return;
          var off=(rg.offset||0)+(st-rg.start)*spb; if(off>=buf.duration) return;
          var s=ctx.createBufferSource(); s.buffer=buf; var gg=ctx.createGain(), G0=rg.gain==null?1:rg.gain; gg.gain.value=G0; s.connect(gg); gg.connect(tn.input);
          var ts=t0+(st-b0)*spb, dur=Math.min(buf.duration-off,(stopB-st)*spb), fi=rg.fadeIn||0, fo=rg.fadeOut||0, into=(st-rg.start)*spb;
          if(fi>0 && into<fi){ gg.gain.setValueAtTime(G0*into/fi,ts); gg.gain.linearRampToValueAtTime(G0,ts+fi-into); }
          if(fo>0 && stopB>=end-1e-6){ var te=ts+dur, fs=Math.max(ts,te-fo); gg.gain.setValueAtTime(G0,fs); gg.gain.linearRampToValueAtTime(0.0001,te); }
          s.start(ts, off, dur); started.push(s);
        } else {
          if(end<=b0 || rg.start>=b1) return;
          regionNotes(rg,b0,b1).forEach(function(n){
            var t=Math.max(t0,t0+(n.b-b0)*spb+(rg.dlms||0)/1000), dur=Math.max(0.03,n.d*spb);
            if(opts.midiOut && tr.midiOut && tr.midiOut.on){ if(isAudible(P,tr)) opts.midiOut(tr,n.n,n.v,t,dur); return; }
            var vo=playNote(ctx,tn,t,n.n,n.v/127); vo.stop(t+dur);
          });
        }
      });
    });
    if(opts.metronome||opts.countInEnd!=null){ for(var b=Math.ceil(b0-1e-9); b<b1; b++){ if(!opts.metronome && b>=opts.countInEnd) break; var t=t0+(b-b0)*spb, hi=(b%4===0); var o=ctx.createOscillator(), gg=ctx.createGain(); o.frequency.value=hi?1760:1100; o.connect(gg); gg.connect(ctx.destination); env(gg,t,0.001,hi?0.25:0.15,0.05); o.start(t); o.stop(t+0.08); } }
    return started;
  }

  // ---------- realtime transport ----------
  var ac=null, G=null;
  var T={playing:false, timer:0, cursorB:0, cursorT:0, anchors:[], sources:[], P:null, opts:null};
  function ctx(){ if(!ac){ ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'}); } return ac; }
  function graph(P){ ctx(); if(!G) G=new Graph(ac,P.bpm); return G; }
  function loopOn(P){ return P.loop.on && P.loop.end>P.loop.start && !T.recording; }
  function play(P,fromBeat,opts){
    stop(); var g=graph(P); ac.resume();
    P.tracks.forEach(function(tr){ var n=g.track(tr); ['vol','cut','pan','dly'].forEach(function(k){ autoParam(n,k).cancelScheduledValues(0); }); });
    g.apply(P,true); g.setBpm(P.bpm);
    T.P=P; T.opts=opts; T.playing=true;
    if(loopOn(P) && (fromBeat<P.loop.start*4 || fromBeat>=P.loop.end*4)) fromBeat=P.loop.start*4;
    T.cursorB=fromBeat; T.cursorT=ac.currentTime+0.08; T.anchors=[{t:T.cursorT,b:fromBeat}]; T.jump=true;
    tick(); T.timer=setInterval(tick,25);
    return T.cursorT;
  }
  function tick(){
    if(!T.playing) return;
    var P=T.P, spb=60/P.bpm, horizon=ac.currentTime+0.15, guard=0;
    while(T.cursorT<horizon && guard++<8){
      var lp=loopOn(P), A=P.loop.start*4, B=P.loop.end*4;
      var segEnd=T.cursorB+(horizon-T.cursorT)/spb;
      if(lp && segEnd>=B) segEnd=B;
      var srcs=scheduleRange(P,G,T.cursorB,segEnd,T.cursorT,T.jump,lp?B:0,T.opts);
      T.sources=T.sources.concat(srcs); if(T.sources.length>400) T.sources=T.sources.slice(-200);
      T.cursorT+=(segEnd-T.cursorB)*spb; T.cursorB=segEnd; T.jump=false;
      if(lp && segEnd>=B-1e-9){ T.cursorB=A; T.jump=true; T.anchors.push({t:T.cursorT,b:A}); if(T.anchors.length>20) T.anchors.shift(); }
    }
  }
  function refresh(){ // na een wijziging: alles opnieuw plannen vanaf nu
    if(!T.playing) return;
    var b=position(); var P=T.P, o=T.opts; stop(true); play(P,b,o);
  }
  function stop(keepQuiet){
    T.playing=false; clearInterval(T.timer);
    T.sources.forEach(function(s){ try{ s.stop(); }catch(e){} }); T.sources=[];
    if(!keepQuiet && T.opts && T.opts.onStop) T.opts.onStop();
  }
  function position(){
    if(!T.playing || !ac) return null;
    var now=ac.currentTime, a=T.anchors[0];
    for(var i=0;i<T.anchors.length;i++) if(T.anchors[i].t<=now) a=T.anchors[i];
    return Math.max(0,a.b+(now-a.t)/(60/T.P.bpm));
  }

  // ---------- live spelen (MIDI-keyboard of computertoetsenbord) ----------
  var live={};
  function liveOn(P,tr,n,v){ var g=graph(P); ac.resume(); g.apply(P); var tn=g.track(tr); liveOff(n); live[n]=playNote(ac,tn,ac.currentTime+0.005,n,v/127); }
  function liveOff(n){ if(live[n]){ live[n].stop(ac.currentTime); delete live[n]; } }
  function preview(P,tr,n){ var g=graph(P); ac.resume(); g.apply(P); var vo=playNote(ac,g.track(tr),ac.currentTime+0.01,n,0.8); vo.stop(ac.currentTime+0.3); }

  // ---------- audio opnemen ----------
  var R={stream:null, node:null, src:null, chunks:[], on:false, startT:0, ch:2};
  var WORKLET="class Rec extends AudioWorkletProcessor{process(i){const c=i[0];if(c&&c.length){this.port.postMessage(c.map(x=>x.slice(0)));}return true;}}registerProcessor('gp-rec',Rec);";
  async function inputs(){ try{ var d=await navigator.mediaDevices.enumerateDevices(); return d.filter(function(x){ return x.kind==='audioinput'; }); }catch(e){ return []; } }
  async function openInput(deviceId){
    ctx(); if(R.stream) R.stream.getTracks().forEach(function(t){ t.stop(); });
    R.stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:deviceId?{exact:deviceId}:undefined, echoCancellation:false, noiseSuppression:false, autoGainControl:false, channelCount:{ideal:4}}});
    if(R.workletReady===undefined){ try{ var url=URL.createObjectURL(new Blob([WORKLET],{type:'application/javascript'})); await ac.audioWorklet.addModule(url); R.workletReady=true; }catch(e){ R.workletReady=false; } }
    R.src=ac.createMediaStreamSource(R.stream);
    var settings=R.stream.getAudioTracks()[0].getSettings(); R.ch=settings.channelCount||2;
    R.inMeter=ac.createAnalyser(); R.inMeter.fftSize=512; R.src.connect(R.inMeter);
    return {channels:R.ch, label:R.stream.getAudioTracks()[0].label};
  }
  function recStart(pair){
    if(!R.src) return false;
    R.chunks=[]; R.pair=pair||0;
    var nch=Math.max(2,R.ch);
    if(R.workletReady){
      R.node=new AudioWorkletNode(ac,'gp-rec',{numberOfInputs:1,numberOfOutputs:0,channelCount:nch,channelCountMode:'explicit',channelInterpretation:'discrete'});
      R.node.port.onmessage=function(e){ if(R.on) R.chunks.push(e.data); };
    } else { // reserve: oudere methode
      R.node=ac.createScriptProcessor(4096,nch,1); R.node.channelCountMode='explicit'; R.node.channelInterpretation='discrete';
      R.node.onaudioprocess=function(e){ if(!R.on) return; var a=[]; for(var c=0;c<e.inputBuffer.numberOfChannels;c++) a.push(e.inputBuffer.getChannelData(c).slice(0)); R.chunks.push(a); };
      R.sink=ac.createGain(); R.sink.gain.value=0; R.node.connect(R.sink); R.sink.connect(ac.destination);
    }
    R.src.connect(R.node); R.on=true; R.startT=ac.currentTime; T.recording=true;
    return true;
  }
  function recStop(latencyMs,transportT){
    if(!R.on) return null; R.on=false; T.recording=false;
    try{ R.src.disconnect(R.node); }catch(e){}
    var pair=R.pair, c0=pair*2, n=0; R.chunks.forEach(function(ch){ n+=ch[0].length; });
    if(!n) return null;
    var skip=Math.round((Math.max(0,(transportT||R.startT)-R.startT)+(ac.baseLatency||0)+(ac.outputLatency||0)+(latencyMs||0)/1000)*ac.sampleRate);
    var len=Math.max(1,n-skip), buf=ac.createBuffer(2,len,ac.sampleRate), L=buf.getChannelData(0), Rr=buf.getChannelData(1), pos=-skip;
    R.chunks.forEach(function(ch){ var a=ch[Math.min(c0,ch.length-1)], b=ch[Math.min(c0+1,ch.length-1)]; for(var i=0;i<a.length;i++,pos++){ if(pos>=0&&pos<len){ L[pos]=a[i]; Rr[pos]=b[i]; } } });
    return {buffer:buf, startT:R.startT};
  }
  function inputLevel(){ if(!R.inMeter) return 0; var d=new Float32Array(R.inMeter.fftSize); R.inMeter.getFloatTimeDomainData(d); var m=0; for(var i=0;i<d.length;i++) m=Math.max(m,Math.abs(d[i])); return m; }

  // ---------- meters ----------
  function level(id){ if(!G) return 0; var n=id==='master'?{meter:G.meter}:G.tracks[id]; if(!n) return 0; var d=new Float32Array(n.meter.fftSize); n.meter.getFloatTimeDomainData(d); var s=0; for(var i=0;i<d.length;i++) s+=d[i]*d[i]; return Math.sqrt(s/d.length); }

  // ---------- voorbeluisteren (bibliotheek) ----------
  var aud=null;
  function audition(P,inst,notes,loopLen,loops){
    stopAudition(); var g=graph(P); ac.resume();
    var out=ac.createGain(); out.gain.value=0.9; out.connect(g.master);
    var tn={input:out, graph:g, inst:inst}, spb=60/P.bpm, t0=ac.currentTime+0.06, L=loopLen||16, n=loops||2;
    for(var k=0;k<n;k++) notes.forEach(function(x){ if(x.t>=L) return; var t=t0+(k*L+x.t)*spb; var vo=playNote(ac,tn,t,x.n,(x.v||100)/127); vo.stop(t+Math.max(0.03,x.d*spb)); });
    var end=t0+n*L*spb; aud={out:out, end:end, timer:setTimeout(function(){ stopAudition(); if(aud===null && audition.onEnd) audition.onEnd(); },(end-ac.currentTime)*1000+400)};
    return end;
  }
  function stopAudition(){ if(!aud) return; clearTimeout(aud.timer); var o=aud.out; aud=null; try{ o.gain.setTargetAtTime(0,ac.currentTime,0.02); setTimeout(function(){ try{ o.disconnect(); }catch(e){} },300); }catch(e){} }

  // ---------- offline renderen ----------
  // in stukken plannen, zodat lange projecten snel en zuinig renderen
  async function render(P,b0,b1,buffers,onProgress){
    var sr=44100, spb=60/P.bpm, tail=2.5, len=Math.ceil(((b1-b0)*spb+tail)*sr);
    var oc=new OfflineAudioContext(2,len,sr), g=new Graph(oc,P.bpm);
    g.apply(P,true);
    var CH=16, first=true;
    function chunk(cb){ var ce=Math.min(b1,cb+CH); scheduleRange(P,g,cb,ce,(cb-b0)*spb,first,b1,{buffers:buffers}); first=false; return ce; }
    var next=chunk(b0);
    var steps=[]; for(var cb=next; cb<b1; cb+=CH) steps.push(cb);
    steps.forEach(function(cb){ var t=Math.max(0,(cb-b0)*spb-0.5); var when=Math.floor(t*sr/128)*128/sr;
      oc.suspend(when).then(function(){ chunk(cb); if(onProgress) onProgress((cb-b0)/(b1-b0)); oc.resume(); }); });
    return await oc.startRendering();
  }
  function wav(buf){
    var ch=buf.numberOfChannels, len=buf.length, sr=buf.sampleRate, out=new DataView(new ArrayBuffer(44+len*ch*2));
    function str(o,s){ for(var i=0;i<s.length;i++) out.setUint8(o+i,s.charCodeAt(i)); }
    str(0,'RIFF'); out.setUint32(4,36+len*ch*2,true); str(8,'WAVE'); str(12,'fmt '); out.setUint32(16,16,true); out.setUint16(20,1,true); out.setUint16(22,ch,true);
    out.setUint32(24,sr,true); out.setUint32(28,sr*ch*2,true); out.setUint16(32,ch*2,true); out.setUint16(34,16,true); str(36,'data'); out.setUint32(40,len*ch*2,true);
    var data=[]; for(var c=0;c<ch;c++) data.push(buf.getChannelData(c));
    var o=44; for(var i=0;i<len;i++) for(c=0;c<ch;c++){ var s=Math.max(-1,Math.min(1,data[c][i])); out.setInt16(o,s<0?s*0x8000:s*0x7FFF,true); o+=2; }
    return new Uint8Array(out.buffer);
  }

  return {PRESETS:PRESETS, KIND_NL:KIND_NL, DRUM_KIND:DRUM_KIND, ctx:ctx, graph:graph, play:play, stop:stop, refresh:refresh, position:position,
    isPlaying:function(){ return T.playing; }, apply:function(P){ if(G) G.apply(P); }, autoAt:autoAt, setBpm:function(b){ if(G) G.setBpm(b); },
    liveOn:liveOn, liveOff:liveOff, preview:preview, inputs:inputs, openInput:openInput, recStart:recStart, recStop:recStop, inputLevel:inputLevel,
    level:level, render:render, wav:wav, audition:audition, stopAudition:stopAudition, auditioning:function(){ return !!aud; }};
})();
