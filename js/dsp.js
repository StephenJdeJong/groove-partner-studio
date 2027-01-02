// =====================================================================
//  Analyse van audiosporen: tempo, tel 1, toonsoort, akkoorden,
//  swing, kick- en hat-patroon, energie en rol per spoor.
//  Alles draait in je browser; er gaat geen audio het internet op.
// =====================================================================
var DSP = (function(){
  var SR = 11025, LAG_FIX = 0.010;
  var hannCache = {};
  function hann(N){ if(!hannCache[N]){ var w=new Float32Array(N); for(var i=0;i<N;i++) w[i]=0.5-0.5*Math.cos(2*Math.PI*i/N); hannCache[N]=w; } return hannCache[N]; }

  function fft(re,im){
    var n=re.length, i, j=0, bit, len, t;
    for(i=1;i<n;i++){ bit=n>>1; for(;j&bit;bit>>=1) j^=bit; j^=bit; if(i<j){ t=re[i];re[i]=re[j];re[j]=t; t=im[i];im[i]=im[j];im[j]=t; } }
    for(len=2;len<=n;len<<=1){
      var ang=-2*Math.PI/len, wr=Math.cos(ang), wi=Math.sin(ang), h=len>>1;
      for(i=0;i<n;i+=len){ var cr=1,ci=0;
        for(j=0;j<h;j++){ var a=i+j,b=a+h, tr=re[b]*cr-im[b]*ci, ti=re[b]*ci+im[b]*cr;
          re[b]=re[a]-tr; im[b]=im[a]-ti; re[a]+=tr; im[a]+=ti; var nr=cr*wr-ci*wi; ci=cr*wi+ci*wr; cr=nr; } }
    }
  }
  var tick = function(){ return new Promise(function(r){ setTimeout(r,0); }); };

  async function toMono(buffer, maxSec){
    var dur=Math.min(buffer.duration, maxSec||300);
    var off=new OfflineAudioContext(1, Math.ceil(dur*SR), SR);
    var s=off.createBufferSource(); s.buffer=buffer; s.connect(off.destination); s.start(0,0,dur);
    var r=await off.startRendering();
    return r.getChannelData(0);
  }

  // korte spectra: onsets (vol, laag, hoog), energie, vlakheid, banden
  async function shortFeatures(x){
    var N=512, H=128, half=256, w=hann(N), F=Math.max(0,Math.floor((x.length-N)/H));
    var flux=new Float32Array(F), low=new Float32Array(F), high=new Float32Array(F), rms=new Float32Array(F);
    var prev=new Float32Array(half), re=new Float32Array(N), im=new Float32Array(N);
    var flatSum=0, eLow=0, eMid=0, eHigh=0, cen=0, cenW=0;
    for(var f=0;f<F;f++){
      var o=f*H, e=0, i;
      for(i=0;i<N;i++){ var v=x[o+i]; re[i]=v*w[i]; im[i]=0; e+=v*v; }
      rms[f]=Math.sqrt(e/N);
      fft(re,im);
      var fl=0, lo=0, hi=0, lg=0, ar=0;
      for(var k=1;k<half;k++){
        var mg=Math.hypot(re[k],im[k]), m=Math.log(1+10*mg), d=m-prev[k]; prev[k]=m;
        if(d>0){ fl+=d; if(k<10) lo+=d; if(k>=93) hi+=d; }
        var p=mg*mg; if(k<10) eLow+=p; else if(k<93) eMid+=p; else eHigh+=p;
        if(k>1){ lg+=Math.log(mg+1e-9); ar+=mg; }
        cen+=k*p; cenW+=p;
      }
      flux[f]=fl; low[f]=lo; high[f]=hi;
      var nK=half-2; flatSum += ar>0 ? Math.exp(lg/nK)/(ar/nK) : 0;
      if((f&1023)===1023) await tick();
    }
    var tot=eLow+eMid+eHigh||1;
    return {F:F, hop:H/SR, lag0:(N/2)/SR, flux:flux, low:low, high:high, rms:rms,
      flat:F?flatSum/F:0, bands:{low:eLow/tot, mid:eMid/tot, high:eHigh/tot}, centroid:cenW?(cen/cenW)*SR/N:0};
  }

  // chroma (12 toonklassen) + bas-chroma per frame
  async function chromaFeatures(x){
    var N=8192, H=2048, w=hann(N), re=new Float32Array(N), im=new Float32Array(N), frames=[];
    var kMin=Math.floor(60*N/SR), kMax=Math.ceil(2100*N/SR), map=[];
    for(var k=kMin;k<=kMax;k++){ var hz=k*SR/N, m=12*Math.log2(hz/440)+69, n=Math.round(m), d=Math.abs(m-n); map[k]={pc:((n%12)+12)%12, w:Math.max(0,1-2*d), bass:hz<260}; }
    for(var f=0;f*H+N<=x.length;f++){
      for(var i=0;i<N;i++){ re[i]=x[f*H+i]*w[i]; im[i]=0; }
      fft(re,im);
      var c=new Float32Array(12), b=new Float32Array(12), e=0;
      for(k=kMin;k<=kMax;k++){ var mp=map[k]; if(!mp.w) continue; var mg=Math.hypot(re[k],im[k])*mp.w; c[mp.pc]+=mg; if(mp.bass) b[mp.pc]+=mg; e+=mg; }
      frames.push({t:(f*H+N/2)/SR, c:c, b:b, e:e});
      if((f&15)===15) await tick();
    }
    return frames;
  }

  function adaptive(env,W){ var F=env.length, e=new Float32Array(F), acc=0; W=W||16;
    for(var i=0;i<F;i++){ acc+=env[i]; if(i>=W) acc-=env[i-W]; e[i]=Math.max(0,env[i]-acc/Math.min(i+1,W)); } return e; }
  function smooth(e,sig){ var R=Math.ceil(sig*3), k=[], i, j, n=e.length, o=new Float32Array(n), ks=0;
    for(i=-R;i<=R;i++){ var w=Math.exp(-0.5*i*i/(sig*sig)); k.push(w); ks+=w; }
    for(i=0;i<n;i++){ var s=0; for(j=-R;j<=R;j++){ var x=i+j; if(x>=0&&x<n) s+=e[x]*k[j+R]; } o[i]=s/ks; } return o; }
  function median(a){ if(!a.length) return 0; var s=a.slice().sort(function(x,y){return x-y;}); return s[Math.floor(s.length/2)]; }

  function tempo(env,hop){
    var F=env.length; if(F<400) return null;
    var e=smooth(adaptive(env),2);
    function ac(L){ var s=0, Li=Math.floor(L), fr=L-Li; for(var i=0;i+Li+1<F;i++) s+=e[i]*(e[i+Li]*(1-fr)+e[i+Li+1]*fr); return s/(F-L); }
    function sc(bpm){ var L=60/(bpm*hop); return ac(L)+0.5*ac(2*L)+0.25*ac(4*L); }
    var best=0,bb=120, all=[];
    for(var bpm=78;bpm<=165;bpm+=0.25){ var prior=Math.exp(-0.5*Math.pow(Math.log2(bpm/124)/0.45,2)); var s=sc(bpm)*(0.75+0.25*prior); all.push(s); if(s>best){best=s;bb=bpm;} }
    var b2=best; for(bpm=bb-0.3;bpm<=bb+0.3;bpm+=0.02){ s=sc(bpm)*(0.75+0.25*Math.exp(-0.5*Math.pow(Math.log2(bpm/124)/0.45,2))); if(s>b2){b2=s;bb=bpm;} }
    var mean=all.reduce(function(a,b){return a+b;},0)/all.length;
    return {bpm:bb, conf:best/(mean||1)};
  }
  function beatPhase(env,lag){
    var best=0, ph=0;
    for(var p=0;p<lag;p+=0.5){ var s=0; for(var t=p;t<env.length;t+=lag){ var i=Math.round(t); s+=(env[i]||0)+0.5*(env[i+1]||0)+0.5*(env[i-1]||0); } if(s>best){best=s;ph=p;} }
    return ph;
  }
  // nauwkeurig tempo en fase: zoek de piek bij elke verwachte tel en trek er een rechte lijn door
  function refineGrid(e,lag,ph){
    var pts=[], mx=0, i; for(i=0;i<e.length;i++) if(e[i]>mx) mx=e[i];
    for(var n=0; ph+n*lag<e.length; n++){
      var c=ph+n*lag, a=Math.max(1,Math.round(c-0.25*lag)), b=Math.min(e.length-2,Math.round(c+0.25*lag)), bi=-1, bv=0;
      for(i=a;i<=b;i++) if(e[i]>bv){ bv=e[i]; bi=i; }
      if(bi>0 && bv>0.25*mx){ var y0=e[bi-1], y1=e[bi], y2=e[bi+1], den=y0-2*y1+y2, d=den?0.5*(y0-y2)/den:0; pts.push([n,bi+Math.max(-0.5,Math.min(0.5,d))]); }
    }
    if(pts.length<8) return null;
    var fit=function(P){ var sn=0,st=0,snn=0,snt=0,m=P.length; P.forEach(function(p){ sn+=p[0]; st+=p[1]; snn+=p[0]*p[0]; snt+=p[0]*p[1]; }); var sl=(m*snt-sn*st)/(m*snn-sn*sn); return [sl,(st-sl*sn)/m]; };
    var f=fit(pts);
    for(var it=0;it<2;it++){ var res=pts.map(function(p){ return Math.abs(p[1]-(f[1]+f[0]*p[0])); }), md=median(res)*2.5+0.5; var keep=pts.filter(function(p,j){ return res[j]<=md; }); if(keep.length>=8){ pts=keep; f=fit(pts); } }
    return {lag:f[0], ph:f[1]};
  }
  function peakNear(env,hop,lag0,t,before,after){
    var a=Math.max(0,Math.floor((t-before-lag0)/hop)), b=Math.min(env.length-1,Math.ceil((t+after-lag0)/hop)), m=0, mi=-1;
    for(var i=a;i<=b;i++) if(env[i]>m){ m=env[i]; mi=i; }
    return {v:m, t: mi<0?t: mi*hop+lag0};
  }

  var KK_MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
  var KK_MIN=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
  function corr(a,b){ var n=12, ma=0, mb=0, s=0, sa=0, sb=0, i; for(i=0;i<n;i++){ma+=a[i];mb+=b[i];} ma/=n; mb/=n; for(i=0;i<n;i++){ var da=a[i]-ma, db=b[i]-mb; s+=da*db; sa+=da*da; sb+=db*db; } return s/Math.sqrt(sa*sb||1); }
  function norm(v){ var s=0,i; for(i=0;i<v.length;i++) s+=v[i]; var o=new Float64Array(v.length); for(i=0;i<v.length;i++) o[i]=s?v[i]/s:0; return o; }

  // toonsoort + best passende toonladder (uit de 11 van Groove Partner)
  function keyAndScale(ch, bass, roots){
    var c=norm(ch), b=norm(bass), rw=roots?norm(roots):null, res=[];
    for(var k=0;k<12;k++){
      var rot=[]; for(var i=0;i<12;i++) rot.push(c[(i+k)%12]);
      var km=corr(rot,KK_MAJ), kn=corr(rot,KK_MIN);
      SCALE_KEYS.forEach(function(sk){
        var sc=SCALES[sk], set=sc.mel||sc.iv, inS=0, out=0;
        for(var p=0;p<12;p++){ var v=c[(p+k)%12]; if(set.indexOf(p)>=0) inS+=v; else out+=v; }
        var minorish=sc.iv[2]===3, kk=minorish?kn:km;
        var s = inS - 1.6*out + 0.55*kk + 0.9*b[k] + 0.35*c[k] + 0.15*c[(k+7)%12] + (rw?1.5*rw[k]:0) + (minorish?0.04:0);
        if(sc.mel) s-=0.06; if(sk==='minor'||sk==='major') s+=0.03; if(sk==='dorian') s+=0.01;
        res.push({key:k, scale:sk, s:s, fit:inS});
      });
    }
    res.sort(function(x,y){ return y.s-x.s; });
    var top=res[0], alts=[], seen={};
    seen[top.key+top.scale]=1;
    for(var j=1;j<res.length && alts.length<3;j++){ var r=res[j], id=r.key+r.scale; if(!seen[id]){ seen[id]=1; alts.push(r); } }
    return {key:top.key, scale:top.scale, fit:top.fit, conf:top.s-res[1].s, alts:alts};
  }

  var CH_T=[{q:'',iv:[0,4,7]},{q:'m',iv:[0,3,7]},{q:'7',iv:[0,4,7,10]},{q:'m7',iv:[0,3,7,10]},{q:'maj7',iv:[0,4,7,11]},{q:'m9',iv:[0,3,7,10,2]},{q:'maj9',iv:[0,4,7,11,2]},{q:'sus4',iv:[0,5,7]},{q:'dim',iv:[0,3,6]}];
  function chordOf(c,b,key,scale){
    var n=norm(c), bn=norm(b), best=null, bs=-9, set=SCALES[scale].iv;
    for(var r=0;r<12;r++) for(var t=0;t<CH_T.length;t++){
      var tp=CH_T[t], s=0, inT={};
      tp.iv.forEach(function(x){ var pc=(r+x)%12; inT[pc]=1; s+=n[pc]*(x===0?1.3:1); });
      for(var p=0;p<12;p++) if(!inT[p]) s-=0.55*n[p];
      s += 0.9*bn[r] - tp.iv.length*0.045;
      var dia = tp.iv.every(function(x){ return set.indexOf(((r+x-key)%12+12)%12)>=0; });
      if(dia) s+=0.06;
      if(s>bs){ bs=s; best={root:r, q:tp.q, name:NAMES[r]+tp.q, n:tp.iv.length}; }
    }
    var strong=0, mx=Math.max.apply(null,Array.prototype.slice.call(n)); for(var i=0;i<12;i++) if(n[i]>0.55*mx) strong++;
    best.strong=strong; best.deg = set.indexOf(((best.root-key)%12+12)%12);
    return best;
  }

  // ----- hoofdfunctie -----
  async function analyze(tracks, progress){
    progress=progress||function(){};
    // 1. features per spoor
    for(var i=0;i<tracks.length;i++){
      var tr=tracks[i];
      if(!tr.feat){
        progress('Luistert naar '+tr.name+' …', i/tracks.length*0.6);
        tr.mono = await toMono(tr.buffer);
        tr.feat = await shortFeatures(tr.mono);
        tr.chroma = await chromaFeatures(tr.mono);
        var avg=new Float64Array(12); tr.chroma.forEach(function(fr){ var s=fr.e||1; for(var p=0;p<12;p++) avg[p]+=fr.c[p]/s; });
        var nv=norm(avg), mx=Math.max.apply(null,Array.prototype.slice.call(nv));
        tr.tonal = mx*12;
        var loud=tr.feat.rms.reduce(function(a,b){return a+b;},0)/(tr.feat.F||1);
        tr.db = 20*Math.log10(loud+1e-9);
      }
      if(tr.role==='auto' || !tr.role) tr.autoRole = guessRole(tr);
    }
    tracks.forEach(function(t){ t.use = t.role && t.role!=='auto' ? t.role : t.autoRole; });
    progress('Tempo en maatstrepen zoeken …', 0.65); await tick();

    // 2. tempo uit de drums (of alles)
    var drums=tracks.filter(function(t){ return t.use==='drums'; });
    var src=drums.length?drums:tracks, F=Math.min.apply(null,src.map(function(t){ return t.feat.F; })), hop=src[0].feat.hop, lag0=src[0].feat.lag0;
    var env=new Float32Array(F), low=new Float32Array(F), high=new Float32Array(F);
    src.forEach(function(t){ for(var k=0;k<F;k++){ env[k]+=t.feat.flux[k]; low[k]+=t.feat.low[k]; high[k]+=t.feat.high[k]; } });
    var tp=tempo(env,hop) || {bpm:122, conf:0};
    var bpm = Math.abs(tp.bpm-Math.round(tp.bpm))<0.3 ? Math.round(tp.bpm) : Math.round(tp.bpm*10)/10;
    var beat=60/tp.bpm, lagF=beat/hop;
    var phEnv=adaptive(low); if(!phEnv.some(function(v){return v>0;})) phEnv=adaptive(env);
    phEnv=smooth(phEnv,1.5);
    var ph=beatPhase(phEnv, lagF), rg=refineGrid(phEnv,lagF,ph);
    if(rg && Math.abs(rg.lag-lagF)/lagF<0.01){ lagF=rg.lag; ph=rg.ph; while(ph<0) ph+=lagF; tp.bpm=60/(lagF*hop); beat=60/tp.bpm; }
    bpm = Math.abs(tp.bpm-Math.round(tp.bpm))<0.3 ? Math.round(tp.bpm) : Math.round(tp.bpm*10)/10;
    var firstBeat = ph*hop+lag0+LAG_FIX;
    var dur = Math.min.apply(null,tracks.map(function(t){ return t.buffer.duration; }));
    var nBeats = Math.floor((dur-firstBeat)/beat);

    // 3. tel 1: akkoordwissels vallen meestal op de eerste tel
    var harm=tracks.filter(function(t){ return t.use!=='drums'; });
    function chromaAt(t0,t1,useTracks){ var c=new Float64Array(12), b=new Float64Array(12);
      useTracks.forEach(function(tr){ tr.chroma.forEach(function(fr){ if(fr.t>=t0 && fr.t<t1){ var s=fr.e||1; for(var p=0;p<12;p++){ c[p]+=fr.c[p]/s; b[p]+=fr.b[p]/s; } } }); });
      return {c:c,b:b}; }
    var nov=[0,0,0,0], lowAt=[0,0,0,0];
    if(harm.length){ var prevC=null;
      for(var n=0;n<nBeats;n++){ var cc=norm(chromaAt(firstBeat+n*beat, firstBeat+(n+1)*beat, harm).c);
        if(prevC){ var d=0; for(var p=0;p<12;p++) d+=Math.abs(cc[p]-prevC[p]); nov[n%4]+=d; } prevC=cc; } }
    for(n=0;n<nBeats;n++){ lowAt[n%4]+=peakNear(adaptive(low),hop,lag0,firstBeat+n*beat,0.03,0.03).v; }
    var bestK=0, bv=-1;
    for(var k=0;k<4;k++){ var v=(harm.length?nov[k]/(Math.max.apply(null,nov)||1):0)*1.0 + lowAt[k]/(Math.max.apply(null,lowAt)||1)*0.25; if(v>bv){bv=v;bestK=k;} }
    var downbeat=firstBeat+bestK*beat; var bar=4*beat;
    while(downbeat-bar>=-0.02) downbeat-=bar;
    if(downbeat<0) downbeat+=bar;
    var nBars=Math.floor((dur-downbeat)/bar);

    progress('Toonsoort en akkoorden bepalen …', 0.8); await tick();
    // 4. toonsoort
    var tot=chromaAt(0,dur,harm.length?harm:tracks);
    var K=keyAndScale(tot.c,tot.b);

    // 5. akkoorden per maat (alleen maten met genoeg toon-energie)
    var chords=[];
    for(var bi=0;bi<nBars;bi++){
      var ca=chromaAt(downbeat+bi*bar, downbeat+(bi+1)*bar, harm.length?harm:tracks);
      var energy=ca.c.reduce(function(a,b){return a+b;},0);
      chords.push(energy>0.5 ? chordOf(ca.c,ca.b,K.key,K.scale) : null);
    }
    var first=chords.findIndex(function(c){ return c; }); if(first<0) first=0;
    // grondtoon verfijnen: het akkoord waar het verloop mee begint en vaak naar terugkeert
    var rootW=new Float64Array(12); chords.forEach(function(c,i){ if(c) rootW[c.root]+=(i===first?2.5:1)*(/^m/.test(c.q)||c.q===''?1:0.6); });
    if(rootW.some(function(v){return v>0;})){
      var K2=keyAndScale(tot.c,tot.b,rootW);
      if(K2.key!==K.key || K2.scale!==K.scale){ K=K2;
        chords=chords.map(function(c,bi){ if(!c) return null; var ca=chromaAt(downbeat+bi*bar, downbeat+(bi+1)*bar, harm.length?harm:tracks); return chordOf(ca.c,ca.b,K.key,K.scale); }); }
    }
    var loop=chords.slice(first, first+8).map(function(c){ return c||{name:'–',root:-1,deg:-1,strong:0}; });
    var unique={}; loop.forEach(function(c){ if(c.root>=0) unique[c.name]=1; });
    var real=loop.filter(function(c){ return c.root>=0; }); var strongAvg=real.reduce(function(a,c){return a+(c.n||3);},0)/(real.length||1);

    // 6. swing uit de hats (16e achter de tel vergeleken met de 8e)
    var hEnv=adaptive(high), thr=median(Array.prototype.slice.call(hEnv).filter(function(v){return v>0;}))*2.5, s16=beat/4, d16=[], d8=[];
    for(n=0;n<nBeats;n++){ var bt=firstBeat+n*beat;
      [1,3].forEach(function(q){ var pk=peakNear(hEnv,hop,lag0,bt+q*s16,0.3*s16,0.55*s16); if(pk.v>thr) d16.push((pk.t-(bt+q*s16))/s16); });
      var p8=peakNear(hEnv,hop,lag0,bt+2*s16,0.3*s16,0.3*s16); if(p8.v>thr) d8.push((p8.t-(bt+2*s16))/s16); }
    var swingDelay = d16.length>=12 ? median(d16)-(d8.length>=6?median(d8):0) : 0;
    var swing=Math.round(Math.max(50,Math.min(66,50+swingDelay*50)));

    // 7. kick- en hat-patroon over 16 posities
    var lEnv=adaptive(low), kp=new Float64Array(16), hp=new Float64Array(16), bars=0;
    for(bi=0;bi<nBars;bi++){ bars++; for(var st=0;st<16;st++){ var t=downbeat+bi*bar+st*s16;
      kp[st]+=peakNear(lEnv,hop,lag0,t,0.25*s16,0.35*s16).v; hp[st]+=peakNear(hEnv,hop,lag0,t,0.25*s16,0.45*s16).v; } }
    var kMax=Math.max.apply(null,Array.prototype.slice.call(kp))||1;
    var beatsK=[0,4,8,12].map(function(s){return kp[s]/kMax;}), othersK=0; for(st=0;st<16;st++) if(st%4) othersK+=kp[st]/kMax; othersK/=12;
    var kick = drums.length===0 ? 'none' : (Math.min.apply(null,beatsK)>0.45 && othersK<0.45 ? 'four' : (beatsK[0]>0.5 ? 'broken' : 'soft'));
    var hMax=Math.max.apply(null,Array.prototype.slice.call(hp))||1, off8=[2,6,10,14].reduce(function(a,s){return a+hp[s]/hMax;},0)/4, all16=0; for(st=0;st<16;st++) all16+=hp[st]/hMax; all16/=16;
    var hats = drums.length===0 ? 'none' : (all16>0.55 ? 'closed16' : (off8>0.6 ? 'open8' : 'sparse'));

    // 8. energie: onsets per seconde + luidheid
    var onsets=0, ae=adaptive(env), th2=median(Array.prototype.slice.call(ae).filter(function(v){return v>0;}))*3;
    for(k=1;k<F-1;k++) if(ae[k]>th2 && ae[k]>=ae[k-1] && ae[k]>ae[k+1]) onsets++;
    var ops=onsets/(F*hop);
    var energy=Math.max(1,Math.min(5,Math.round(1+(ops-1.5)/1.6)));

    // 9. wat is er al aanwezig
    var has={ drums:drums.length>0, bass:tracks.some(function(t){ return t.use==='bass' || (t.use==='synth' && t.feat.bands.low>0.45); }),
      chords: harm.some(function(t){ return t.use==='synth'; }) && (Object.keys(unique).length>=2 || strongAvg>=2.5) };
    var synth=harm.filter(function(t){ return t.use==='synth'; })[0];
    var register = synth ? (synth.feat.centroid<900?'laag':synth.feat.centroid<2200?'midden':'hoog') : 'midden';

    progress('Klaar', 1);
    return { bpm:bpm, bpmRaw:tp.bpm, tempoConf:tp.conf, downbeat:downbeat, barSec:bar, nBars:nBars, duration:dur,
      key:K.key, scale:K.scale, keyConf:K.conf, keyAlts:K.alts, chords:loop, chordStart:first, uniqueChords:Object.keys(unique).length,
      chordSize:strongAvg, swing:swing, swingSamples:d16.length, kick:kick, hats:hats, kickProfile:Array.from(kp).map(function(v){return v/kMax;}),
      energy:energy, onsetsPerSec:ops, has:has, register:register };
  }

  function guessRole(tr){
    var f=tr.feat;
    if(f.flat>0.22 && tr.tonal<2.2) return 'drums';
    if(tr.tonal<1.7) return 'drums';
    if(f.bands.low>0.6 && f.centroid<500) return 'bass';
    return 'synth';
  }

  function peaks(buffer, n){
    var d=buffer.getChannelData(0), step=Math.max(1,Math.floor(d.length/n)), out=new Float32Array(n);
    for(var i=0;i<n;i++){ var m=0, a=i*step, b=Math.min(d.length,a+step); for(var j=a;j<b;j+=8){ var v=Math.abs(d[j]); if(v>m) m=v; } out[i]=m; }
    return out;
  }

  // Chord ID: akkoord per maat van één audiobestand (zoals Logic 12)
  async function chordTrack(buffer,t0,barSec,nBars,key,scale){
    var mono=await toMono(buffer), fr=await chromaFeatures(mono), tot=new Float64Array(12), tb=new Float64Array(12);
    fr.forEach(function(f){ var s=f.e||1; for(var p=0;p<12;p++){ tot[p]+=f.c[p]/s; tb[p]+=f.b[p]/s; } });
    if(key==null){ var K=keyAndScale(tot,tb); key=K.key; scale=K.scale; }
    var out=[];
    for(var bi=0;bi<nBars;bi++){ var a=t0+bi*barSec, e=a+barSec, c=new Float64Array(12), b=new Float64Array(12), en=0;
      fr.forEach(function(f){ if(f.t>=a && f.t<e){ var s=f.e||1; for(var p=0;p<12;p++){ c[p]+=f.c[p]/s; b[p]+=f.b[p]/s; } en+=1; } });
      var sum=c.reduce(function(x,y){ return x+y; },0); out.push(sum>0.5&&en>0?chordOf(c,b,key,scale):null); }
    return {key:key, scale:scale, chords:out};
  }
  return {analyze:analyze, peaks:peaks, SR:SR, chordTrack:chordTrack};
})();
