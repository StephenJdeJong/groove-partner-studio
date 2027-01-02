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
      '808 electro':  {kit:'808', tune:2, decay:0.8},
      'Minimal kit':  {kit:'909', tune:4, decay:0.45},
      'Dub kit':      {kit:'808', tune:-2, decay:1.8},
      'Hardgroove kit': {kit:'909', tune:1, decay:0.85},
      'Lo-fi kit':    {kit:'808', tune:-4, decay:0.7},
      'Percussie hoog': {kit:'909', tune:7, decay:0.6},
      '707':          {kit:'707', tune:0, decay:1},
      '606':          {kit:'606', tune:0, decay:1},
      'CR-78':        {kit:'cr78', tune:0, decay:1},
      'LinnDrum':     {kit:'linn', tune:0, decay:1},
      'Akoestisch kit':{kit:'acoustic', tune:0, decay:1.1},
      'Techno kit':   {kit:'techno', tune:0, decay:1},
      'Industrial kit':{kit:'industrial', tune:-1, decay:1.2},
      'Lo-fi tape kit':{kit:'lofi', tune:-2, decay:0.9},
      '808 boom':     {kit:'808', tune:-3, decay:2.2},
      '909 rave':     {kit:'909', tune:1, decay:1.3},
      'Latin percussie':{kit:'acoustic', tune:3, decay:0.8},
      '606 acid':     {kit:'606', tune:2, decay:0.8}
    },
    bass: {
      'Analoge bas': {wave:['sawtooth','square'], det:4, cut:420, res:3, env:0.55, dec:0.18, att:0.003, rel:0.06, peak:0.24},
      'Sub bas':     {wave:['sine'], det:0, cut:500, res:0.5, env:0.05, dec:0.3, att:0.005, rel:0.08, peak:0.4},
      'Acid 303':    {wave:['sawtooth'], det:0, cut:260, res:16, env:0.8, dec:0.16, att:0.002, rel:0.04, peak:0.2},
      'Dub bas':     {wave:['sine','triangle'], det:2, cut:300, res:1, env:0.2, dec:0.25, att:0.01, rel:0.15, peak:0.35},
      'Reese bas':   {wave:['sawtooth','sawtooth'], det:22, cut:650, res:1.5, env:0.15, dec:0.4, att:0.01, rel:0.12, peak:0.18},
      'Electro bas': {wave:['square'], det:0, cut:900, res:4, env:0.5, dec:0.12, att:0.002, rel:0.05, peak:0.16},
      'Orgelbas':    {wave:['square','sine'], det:1, cut:1400, res:0.6, env:0.1, dec:0.2, att:0.004, rel:0.07, peak:0.2},
      'Moog-bas':    {wave:['sawtooth','square'], det:3, cut:280, res:6, env:0.6, dec:0.2, att:0.003, rel:0.08, peak:0.2, sub:0.5},
      '808-bas':     {wave:['sine'], det:0, cut:900, res:0.5, env:0, dec:1, att:0.003, rel:0.3, peak:0.45, pitchEnv:7, pitchTime:0.06, sub:0.2},
      'Pluck-bas':   {wave:['sawtooth'], det:0, cut:220, res:5, env:0.9, dec:0.09, att:0.002, rel:0.05, peak:0.22, sus:0.2},
      'Wobble-bas':  {wave:['sawtooth','square'], det:8, cut:500, res:8, env:0.2, dec:0.3, att:0.005, rel:0.1, peak:0.18, vib:18, vibRate:3, vibDelay:0.01, sub:0.4},
      'Diepe sub':   {wave:['sine'], det:0, cut:220, res:0.5, env:0, dec:0.5, att:0.02, rel:0.2, peak:0.5},
      'Rubber-bas':  {wave:['square'], det:0, cut:450, res:3, env:0.5, dec:0.12, att:0.004, rel:0.06, peak:0.2, pitchEnv:2, pitchTime:0.03},
      'Fretless':    {wave:['triangle','sine'], det:3, cut:900, res:1.5, env:0.2, dec:0.4, att:0.02, rel:0.2, peak:0.3, vib:8, vibDelay:0.3},
      'Contrabas (upright)':{wave:['triangle','sine'], det:0, cut:700, res:1, env:0.5, dec:0.12, att:0.003, rel:0.15, peak:0.35, sus:0.25},
      'Slap-bas':    {wave:['sawtooth','square'], det:2, cut:1400, res:3, env:0.8, dec:0.08, att:0.001, rel:0.08, peak:0.2, sus:0.3},
      'Garage-bas':  {wave:['sawtooth','sine'], det:6, cut:600, res:4, env:0.35, dec:0.25, att:0.004, rel:0.1, peak:0.2, sub:0.4},
      'Growl-bas':   {wave:['sawtooth','sawtooth'], det:18, cut:420, res:10, env:0.4, dec:0.2, att:0.005, rel:0.08, peak:0.15, vib:20, vibRate:6, vibDelay:0.01},
      'Pulse-bas':   {wave:['square','square'], det:10, cut:800, res:2, env:0.4, dec:0.15, att:0.003, rel:0.08, peak:0.15},
      'Detroit-bas': {wave:['sawtooth','square'], det:5, cut:360, res:7, env:0.5, dec:0.15, att:0.003, rel:0.08, peak:0.19, sub:0.3},
      'Tech-house-bas':{wave:['sawtooth'], det:0, cut:300, res:9, env:0.6, dec:0.1, att:0.002, rel:0.05, peak:0.22, sus:0.35, sub:0.5},
      'Minimal-bas': {wave:['sine','square'], det:0, cut:500, res:2, env:0.3, dec:0.1, att:0.003, rel:0.05, peak:0.3, sus:0.2},
      'Jungle-sub':  {wave:['sine'], det:0, cut:400, res:0.5, env:0, dec:0.6, att:0.005, rel:0.3, peak:0.5, pitchEnv:-2, pitchTime:0.2},
      'Saw-bas zwaar':{wave:['sawtooth','sawtooth'], uni:1, det:12, cut:700, res:2, env:0.3, dec:0.3, att:0.004, rel:0.1, peak:0.12, sub:0.6}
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
      'Brass stab':   {wave:['sawtooth','sawtooth'], det:6, cut:1100, res:1.2, env:0.7, dec:0.22, att:0.02, rel:0.12, peak:0.07},
      'Acid lead':    {wave:['sawtooth'], det:0, cut:500, res:14, env:0.75, dec:0.18, att:0.002, rel:0.05, peak:0.08, delay:0.3},
      'Square lead':  {wave:['square','square'], det:5, cut:2400, res:1, env:0.3, dec:0.3, att:0.005, rel:0.15, peak:0.06, vib:12, vibRate:5.5, delay:0.25},
      'Saw lead':     {wave:['sawtooth'], uni:2, det:14, cut:3000, res:1.5, env:0.3, dec:0.3, att:0.005, rel:0.2, peak:0.06, vib:10, delay:0.3},
      'Fluit-lead':   {wave:['triangle','sine'], det:2, cut:3200, res:0.7, env:0.05, dec:0.3, att:0.06, rel:0.2, peak:0.1, noise:0.04, vib:14, vibRate:5, vibDelay:0.3},
      'Sync-lead':    {wave:['sawtooth','square'], det:7, cut:1800, res:9, env:0.8, dec:0.15, att:0.003, rel:0.1, peak:0.06, pitchEnv:12, pitchTime:0.05},
      'Strijkers':    {wave:['sawtooth','sawtooth'], uni:2, det:11, cut:2600, res:0.5, env:0.05, dec:1, att:0.35, rel:0.9, peak:0.035, vib:8, vibRate:5, vibDelay:0.4},
      'Glas-pad':     {wave:['triangle','sine'], uni:1, det:9, cut:4500, res:0.5, env:0.1, dec:1, att:0.9, rel:1.6, peak:0.05, delay:0.35},
      'Koor (aah)':   {wave:['sawtooth','sawtooth'], det:9, cut:900, res:4, ftype:'bandpass', env:0.05, dec:1, att:0.45, rel:1, peak:0.09, vib:10, vibRate:4.8, vibDelay:0.3},
      'Donkere pad':  {wave:['sawtooth','square'], det:14, cut:420, res:1.5, env:0.05, dec:2, att:1.2, rel:2, peak:0.05, sub:0.3},
      'Supersaw-pad': {wave:['sawtooth'], uni:4, det:24, cut:2200, res:0.6, env:0.1, dec:1, att:0.5, rel:1.2, peak:0.03},
      'Chicago-stab': {wave:['sawtooth','square'], det:4, cut:1500, res:1, env:0.6, dec:0.15, att:0.002, rel:0.08, peak:0.07},
      'Rave-stab':    {wave:['sawtooth','sawtooth'], uni:2, det:20, cut:2500, res:2, env:0.7, dec:0.3, att:0.002, rel:0.2, peak:0.05, delay:0.4},
      'Techno-stab':  {wave:['square','sawtooth'], det:10, cut:800, res:6, env:0.7, dec:0.12, att:0.002, rel:0.2, peak:0.06, delay:0.6},
      'Kalimba':      {wave:['sine','triangle'], det:0, cut:3000, res:1, env:0.4, dec:0.2, att:0.001, rel:0.5, peak:0.1, sus:0, pitchEnv:0.5, pitchTime:0.02},
      'Arp-pluck':    {wave:['sawtooth'], det:0, cut:700, res:4, env:0.85, dec:0.1, att:0.001, rel:0.2, peak:0.07, sus:0.1, delay:0.45},
      'Blazers':      {wave:['sawtooth','sawtooth'], det:8, cut:900, res:1, env:0.55, dec:0.35, att:0.06, rel:0.2, peak:0.06, vib:6, vibDelay:0.35},
      'Ruis-sweep':   {wave:['sine'], det:0, cut:500, res:3, ftype:'bandpass', env:0.9, dec:2.5, att:0.6, rel:1.5, peak:0.12, noise:3},
      'Laser':        {wave:['square'], det:0, cut:6000, res:2, env:0.2, dec:0.2, att:0.001, rel:0.1, peak:0.05, pitchEnv:24, pitchTime:0.15, delay:0.5},
      'Sci-fi drone': {wave:['sawtooth','sawtooth'], det:40, cut:600, res:10, env:0.1, dec:3, att:2, rel:3, peak:0.03, vib:30, vibRate:0.3, vibDelay:0.5, delay:0.5},
      'Pulse lead':   {wave:['square'], det:0, cut:2800, res:1.5, env:0.3, dec:0.2, att:0.004, rel:0.12, peak:0.07, vib:10, delay:0.3},
      'Chiptune':     {wave:['square'], det:0, cut:12000, res:0.5, env:0, dec:0.1, att:0.001, rel:0.03, peak:0.05, sus:0.7},
      'Trance lead':  {wave:['sawtooth'], uni:3, det:18, cut:4000, res:1.5, env:0.3, dec:0.4, att:0.01, rel:0.3, peak:0.04, delay:0.4},
      'Mini lead':    {wave:['sawtooth','square'], det:4, cut:1600, res:5, env:0.5, dec:0.3, att:0.005, rel:0.15, peak:0.07, vib:12, vibDelay:0.4},
      'Detroit lead': {wave:['square','sawtooth'], det:7, cut:2200, res:3, env:0.4, dec:0.25, att:0.01, rel:0.2, peak:0.06, delay:0.5},
      'Fluitje':      {wave:['sine'], det:0, cut:8000, res:0.5, env:0, dec:0.5, att:0.03, rel:0.15, peak:0.1, vib:18, vibRate:5.5, vibDelay:0.2},
      'Warme strijkerspad':{wave:['sawtooth','sawtooth'], uni:2, det:14, cut:1800, res:0.5, env:0.05, dec:1, att:0.6, rel:1.2, peak:0.035, vib:6},
      'Analoge brass-pad':{wave:['sawtooth','sawtooth'], det:9, cut:900, res:1, env:0.4, dec:0.8, att:0.2, rel:0.6, peak:0.05},
      'Shimmer-pad':  {wave:['triangle','sawtooth'], uni:2, det:10, cut:6000, res:0.5, env:0.1, dec:1, att:1.2, rel:2, peak:0.03, delay:0.5},
      'Sweep-pad':    {wave:['sawtooth','sawtooth'], det:12, cut:250, res:6, env:0.7, dec:3.5, att:0.8, rel:1.5, peak:0.045},
      'Dub-pad':      {wave:['sawtooth','square'], det:10, cut:700, res:3, env:0.2, dec:1.5, att:0.4, rel:1.5, peak:0.045, delay:0.6},
      'Trance-pad':   {wave:['sawtooth'], uni:4, det:20, cut:3000, res:0.8, env:0.2, dec:1, att:0.4, rel:1.2, peak:0.028},
      'Koor (ooh)':   {wave:['sawtooth','triangle'], det:7, cut:550, res:5, ftype:'bandpass', env:0.05, dec:1, att:0.5, rel:1, peak:0.1, vib:9, vibRate:4.6, vibDelay:0.3},
      'Vocal pad':    {wave:['sawtooth','sawtooth'], uni:1, det:11, cut:1200, res:6, ftype:'bandpass', env:0.1, dec:1, att:0.7, rel:1.4, peak:0.08, vib:7, vibRate:4.5},
      'Formant lead': {wave:['sawtooth'], det:0, cut:800, res:9, ftype:'bandpass', env:0.4, dec:0.3, att:0.02, rel:0.2, peak:0.12, vib:12, vibDelay:0.25},
      'Fluister':     {wave:['sine'], det:0, cut:2500, res:2, ftype:'bandpass', env:0.1, dec:1, att:0.3, rel:0.8, peak:0.06, noise:2.5},
      'Filter-stab':  {wave:['sawtooth','sawtooth'], det:8, cut:400, res:8, env:0.9, dec:0.12, att:0.001, rel:0.15, peak:0.06, delay:0.35},
      'Detroit-akkoord':{wave:['sawtooth','square'], det:6, cut:1300, res:1.5, env:0.5, dec:0.25, att:0.005, rel:0.3, peak:0.06, delay:0.4},
      'Mineur 7-stab':{wave:['sawtooth','triangle'], det:5, cut:1900, res:1, env:0.5, dec:0.15, att:0.002, rel:0.12, peak:0.07},
      'Sequence-pluck':{wave:['square'], det:0, cut:900, res:6, env:0.8, dec:0.08, att:0.001, rel:0.1, peak:0.07, sus:0},
      'Detune-pluck': {wave:['sawtooth','sawtooth'], det:20, cut:1200, res:2, env:0.8, dec:0.15, att:0.001, rel:0.2, peak:0.06, sus:0.05, delay:0.4},
      'Trance-pluck': {wave:['sawtooth'], uni:2, det:15, cut:1500, res:2, env:0.9, dec:0.12, att:0.001, rel:0.2, peak:0.05, sus:0, delay:0.5},
      'Acid-pluck':   {wave:['sawtooth'], det:0, cut:350, res:16, env:0.9, dec:0.1, att:0.001, rel:0.1, peak:0.07, sus:0},
      'Bel-pluck':    {wave:['triangle','sine'], det:2, cut:5000, res:1, env:0.6, dec:0.3, att:0.001, rel:0.8, peak:0.08, sus:0, delay:0.4},
      'Staccato strijkers':{wave:['sawtooth','sawtooth'], uni:1, det:10, cut:2200, res:0.6, env:0.3, dec:0.12, att:0.01, rel:0.1, peak:0.05, sus:0.2},
      'Legato strijkers':{wave:['sawtooth','sawtooth'], uni:2, det:9, cut:2000, res:0.5, env:0.05, dec:1, att:0.5, rel:1, peak:0.035, vib:9, vibRate:5.2, vibDelay:0.5},
      'Cello':        {wave:['sawtooth','triangle'], det:5, cut:1200, res:1.2, env:0.1, dec:1, att:0.15, rel:0.4, peak:0.08, vib:12, vibRate:5, vibDelay:0.35},
      'Trompet':      {wave:['sawtooth'], det:0, cut:1400, res:2, env:0.6, dec:0.2, att:0.04, rel:0.15, peak:0.08, vib:10, vibDelay:0.3, pitchEnv:-0.7, pitchTime:0.05},
      'Hoorn':        {wave:['sawtooth','triangle'], det:4, cut:700, res:1, env:0.3, dec:0.4, att:0.08, rel:0.3, peak:0.08},
      'Klarinet':     {wave:['square'], det:0, cut:1800, res:1, env:0.1, dec:0.5, att:0.05, rel:0.15, peak:0.08, vib:6, vibDelay:0.4},
      'Hobo':         {wave:['sawtooth'], det:0, cut:1500, res:4, ftype:'bandpass', env:0.1, dec:0.5, att:0.05, rel:0.15, peak:0.12, vib:10, vibDelay:0.3},
      'Panfluit':     {wave:['sine','triangle'], det:2, cut:4000, res:0.5, env:0, dec:0.5, att:0.08, rel:0.25, peak:0.1, noise:0.08, vib:14, vibDelay:0.25},
      'Clean gitaar': {wave:['sawtooth','triangle'], det:3, cut:2500, res:1, env:0.7, dec:0.35, att:0.002, rel:0.3, peak:0.09, sus:0.15},
      'Gedempte gitaar':{wave:['sawtooth'], det:0, cut:900, res:1.5, env:0.6, dec:0.08, att:0.001, rel:0.06, peak:0.11, sus:0},
      'Funk gitaar':  {wave:['sawtooth','square'], det:2, cut:2000, res:3, env:0.8, dec:0.1, att:0.001, rel:0.08, peak:0.08, sus:0.1},
      'Nylon gitaar': {wave:['triangle','sine'], det:2, cut:2200, res:1, env:0.5, dec:0.4, att:0.002, rel:0.4, peak:0.13, sus:0.1},
      'Sitar-achtig': {wave:['sawtooth'], det:4, cut:1800, res:8, ftype:'bandpass', env:0.5, dec:0.6, att:0.001, rel:0.5, peak:0.14, sus:0.2, pitchEnv:0.4, pitchTime:0.1, vib:6},
      'Banjo':        {wave:['square','sawtooth'], det:3, cut:3500, res:2, env:0.7, dec:0.12, att:0.001, rel:0.2, peak:0.07, sus:0},
      'Riser':        {wave:['sawtooth','sawtooth'], det:25, cut:800, res:5, env:0.9, dec:6, att:3, rel:0.5, peak:0.04, pitchEnv:-24, pitchTime:4, noise:0.5},
      'Downlifter':   {wave:['sawtooth'], det:10, cut:3000, res:3, env:0.2, dec:2, att:0.01, rel:1, peak:0.05, pitchEnv:24, pitchTime:2.5, noise:0.3},
      'Impact':       {wave:['sine'], det:0, cut:300, res:1, env:0.3, dec:2, att:0.001, rel:2, peak:0.5, pitchEnv:24, pitchTime:0.15, noise:0.3, sus:0},
      'Wind':         {wave:['sine'], det:0, cut:900, res:4, ftype:'bandpass', env:0.5, dec:4, att:1.5, rel:2, peak:0.02, noise:4, vib:300, vibRate:0.2},
      'Vinyl-kraak':  {wave:['sine'], det:0, cut:3500, res:1, ftype:'highpass', env:0, dec:1, att:0.01, rel:0.3, peak:0.005, noise:3},
      'Zap':          {wave:['square'], det:0, cut:5000, res:6, env:0.9, dec:0.1, att:0.001, rel:0.05, peak:0.05, pitchEnv:36, pitchTime:0.12, sus:0},
      'Alarm':        {wave:['square','sawtooth'], det:0, cut:3000, res:2, env:0, dec:1, att:0.01, rel:0.1, peak:0.03, vib:200, vibRate:3, vibDelay:0.01}
    },
    sampler: {
      'Sampler (leeg)': {buf:null, root:60, off:0, len:0, tune:0, att:0.003, rel:0.15, loop:false, cut:16000, gain:1, oneshot:false},
      'Sampler one-shot': {buf:null, root:60, off:0, len:0, tune:0, att:0.001, rel:0.05, loop:false, cut:16000, gain:1, oneshot:true}
    },
    drumrack: {
      'Drum rack (909-basis)': {kit:'909', pads:{}},
      'Drum rack (808-basis)': {kit:'808', pads:{}}
    },
    keys: {
      'Housepiano':   {model:'piano', cut:5000, peak:0.16},
      'M1-orgel':     {model:'organ', cut:3200, peak:0.07},
      'Elektrische piano': {model:'ep', cut:4000, peak:0.13},
      'Donkere Rhodes': {model:'ep', cut:1800, peak:0.16},
      'Lo-fi piano':  {model:'piano', cut:1600, peak:0.18},
      'Korg-orgel':   {model:'organ', cut:5000, peak:0.06},
      'Kerkorgel':    {model:'church', cut:6000, peak:0.05},
      'Jazz-orgel':   {model:'organ', cut:2400, peak:0.07, trem:6.5},
      'FM-piano (DX)':{model:'fm', ratio:1, index:2.2, mdec:0.6, decay:2, cut:8000, peak:0.15},
      'FM-bas-keys':  {model:'fm', ratio:0.5, index:3, mdec:0.25, decay:1, cut:3000, peak:0.2},
      'Wurli':        {model:'wurli', cut:3500, peak:0.15, trem:5},
      'Clavinet':     {model:'clav', cut:5000, peak:0.3},
      'Vibrafoon':    {model:'vibes', cut:7000, peak:0.15},
      'Marimba':      {model:'mallet', cut:6000, peak:0.18},
      'Glockenspiel': {model:'glock', cut:9000, peak:0.09},
      'FM-bel':       {model:'bell', ratio:3.5, index:5, mdec:1, decay:3, cut:9000, peak:0.1},
      'Harp':         {model:'harp', cut:5000, peak:0.14},
      'Pizzicato':    {model:'pizz', cut:2500, peak:0.14},
      'Vleugel (helder)':{parts:[['triangle',1,1],['sine',2,0.6],['sine',3,0.3],['sine',4,0.18],['sawtooth',1,0.06]], decay:2.2, cut:7000, peak:0.15},
      'Buffetpiano (warm)':{parts:[['triangle',1,1],['sine',2,0.4],['sine',3,0.15]], decay:1.6, cut:2800, peak:0.17},
      'Honky-tonk':   {parts:[['triangle',1,1],['triangle',1.006,0.8],['sine',2,0.4],['sine',2.01,0.3]], decay:1.5, cut:5000, peak:0.12},
      'Speelgoedpiano':{parts:[['sine',1,1],['sine',4.2,0.5],['sine',6.8,0.2]], decay:0.8, cut:9000, peak:0.12, rel:0.3},
      'Suitcase EP':  {parts:[['sine',1,1],['sine',2,0.3],['sine',7,0.08]], decay:2.5, cut:3500, peak:0.15, trem:4.5},
      'DX-EP 2':      {model:'fm', ratio:1, index:3.2, mdec:0.4, decay:1.6, cut:9000, peak:0.13},
      'Drawbar 888':  {parts:[['sine',0.5,0.8],['sine',1,0.8],['sine',1.5,0.8],['sine',2,0.4],['sine',4,0.3]], decay:0, cut:7000, peak:0.05, rel:0.08},
      'Rock-orgel':   {parts:[['square',1,0.5],['sine',2,0.6],['sawtooth',3,0.2],['sine',0.5,0.5]], decay:0, cut:3500, peak:0.06, trem:6.8, rel:0.08},
      'Percussie-orgel':{parts:[['sine',1,0.8],['sine',2,0.5],['sine',3,0.5],['sine',0.5,0.6]], decay:0.9, cut:6000, peak:0.07, rel:0.08},
      'Harmonium':    {parts:[['sawtooth',1,0.5],['square',2,0.2],['sawtooth',0.5,0.3]], decay:0, cut:1800, peak:0.06, rel:0.2},
      'Celesta':      {parts:[['sine',1,1],['sine',4,0.25]], decay:1.4, cut:9000, peak:0.12, rel:0.5},
      'Speeldoos':    {parts:[['sine',2,1],['sine',5.9,0.3],['sine',9.1,0.1]], decay:1.1, cut:10000, peak:0.1, rel:0.6},
      'Xylofoon':     {parts:[['sine',1,1],['sine',3,0.4],['sine',6.3,0.1]], decay:0.3, cut:9000, peak:0.16, rel:0.08},
      'Buisklok':     {model:'bell', ratio:2.5, index:4, mdec:1.5, decay:4, cut:8000, peak:0.08},
      'Steeldrum':    {model:'fm', ratio:1.5, index:2.5, mdec:0.3, decay:1, cut:6000, peak:0.12},
      'Koto':         {parts:[['sawtooth',1,0.6],['triangle',1,0.6],['sine',3,0.2]], decay:0.9, cut:3000, peak:0.13, rel:0.4},
      'Mbira':        {parts:[['sine',1,1],['sine',5.4,0.35],['sine',11.2,0.1]], decay:0.9, cut:7000, peak:0.13, rel:0.3},
      'Harp (warm)':  {model:'harp', cut:3000, peak:0.15}
    }
  };
  // categorieën zoals in de Logic-bibliotheek: [soort, klank]
  var CATS = [
    {id:'drums', label:'Drumkits', ic:'🥁', items:[['drums','909 (RD-8)'],['drums','909 rave'],['drums','808'],['drums','808 boom'],['drums','808 electro'],['drums','707'],['drums','606'],['drums','606 acid'],['drums','CR-78'],['drums','LinnDrum'],['drums','Akoestisch kit'],['drums','Techno kit'],['drums','Industrial kit'],['drums','Lo-fi tape kit'],['drums','Minimal kit'],['drums','Dub kit'],['drums','Hardgroove kit'],['drums','Lo-fi kit'],['drums','Strak & kort'],['drums','Diep & lang']]},
    {id:'perc', label:'Percussie', ic:'🪘', items:[['drums','Percussie hoog'],['drums','Latin percussie']]},
    {id:'bass', label:'Bas', ic:'〰', items:[['bass','Analoge bas'],['bass','Moog-bas'],['bass','Sub bas'],['bass','Diepe sub'],['bass','808-bas'],['bass','Jungle-sub'],['bass','Acid 303'],['bass','Dub bas'],['bass','Detroit-bas'],['bass','Tech-house-bas'],['bass','Minimal-bas'],['bass','Garage-bas'],['bass','Reese bas'],['bass','Growl-bas'],['bass','Wobble-bas'],['bass','Saw-bas zwaar'],['bass','Pulse-bas'],['bass','Electro bas'],['bass','Pluck-bas'],['bass','Rubber-bas'],['bass','Orgelbas'],['bass','Fretless'],['bass','Contrabas (upright)'],['bass','Slap-bas'],['keys','FM-bas-keys']]},
    {id:'keys', label:'Piano', ic:'🎹', items:[['keys','Housepiano'],['keys','Vleugel (helder)'],['keys','Buffetpiano (warm)'],['keys','Lo-fi piano'],['keys','Honky-tonk'],['keys','Speelgoedpiano']]},
    {id:'ep', label:'Elektrische piano', ic:'🎛', items:[['keys','Elektrische piano'],['keys','Donkere Rhodes'],['keys','Suitcase EP'],['keys','Wurli'],['keys','FM-piano (DX)'],['keys','DX-EP 2'],['keys','Clavinet']]},
    {id:'organ', label:'Orgels', ic:'⛪', items:[['keys','M1-orgel'],['keys','Korg-orgel'],['keys','Drawbar 888'],['keys','Jazz-orgel'],['keys','Rock-orgel'],['keys','Percussie-orgel'],['keys','Harmonium'],['keys','Kerkorgel']]},
    {id:'pads', label:'Synth-pads', ic:'☁', items:[['poly','Warme pad'],['poly','Donkere pad'],['poly','Glas-pad'],['poly','Shimmer-pad'],['poly','Sweep-pad'],['poly','Dub-pad'],['poly','Trance-pad'],['poly','Supersaw-pad'],['poly','Supersaw'],['poly','Warme strijkerspad'],['poly','Analoge brass-pad'],['poly','Ambient drone'],['poly','Detroit strings']]},
    {id:'leads', label:'Synth-leads', ic:'⚡', items:[['poly','Zachte lead'],['poly','Square lead'],['poly','Pulse lead'],['poly','Saw lead'],['poly','Trance lead'],['poly','Mini lead'],['poly','Detroit lead'],['poly','Acid lead'],['poly','Sync-lead'],['poly','Hoover'],['poly','Chiptune'],['poly','Fluit-lead'],['poly','Fluitje']]},
    {id:'stabs', label:'Stabs & akkoorden', ic:'▮', items:[['poly','Dub stab'],['poly','Chicago-stab'],['poly','Detroit-akkoord'],['poly','Mineur 7-stab'],['poly','Filter-stab'],['poly','Techno-stab'],['poly','Rave-stab'],['poly','Brass stab']]},
    {id:'plucks', label:'Plucks & sequences', ic:'✦', items:[['poly','Pluck'],['poly','Arp-pluck'],['poly','Sequence-pluck'],['poly','Detune-pluck'],['poly','Trance-pluck'],['poly','Acid-pluck'],['poly','Bel-pluck'],['poly','Belletjes'],['poly','Kalimba']]},
    {id:'mallets', label:'Bells & mallets', ic:'🔔', items:[['keys','Vibrafoon'],['keys','Marimba'],['keys','Xylofoon'],['keys','Glockenspiel'],['keys','Celesta'],['keys','Speeldoos'],['keys','Buisklok'],['keys','FM-bel']]},
    {id:'strings', label:'Strijkers', ic:'🎻', items:[['poly','Strijkers'],['poly','Legato strijkers'],['poly','Staccato strijkers'],['poly','Cello'],['keys','Pizzicato'],['keys','Harp'],['keys','Harp (warm)']]},
    {id:'brass', label:'Blazers & houtblazers', ic:'🎺', items:[['poly','Blazers'],['poly','Trompet'],['poly','Hoorn'],['poly','Klarinet'],['poly','Hobo'],['poly','Panfluit'],['poly','Fluit-lead']]},
    {id:'guitar', label:'Gitaar & snaren', ic:'🎸', items:[['poly','Clean gitaar'],['poly','Gedempte gitaar'],['poly','Funk gitaar'],['poly','Nylon gitaar'],['poly','Banjo'],['poly','Sitar-achtig'],['keys','Koto']]},
    {id:'voice', label:'Koor & stem', ic:'🗣', items:[['poly','Koor (aah)'],['poly','Koor (ooh)'],['poly','Vocal pad'],['poly','Formant lead'],['poly','Fluister']]},
    {id:'world', label:'Wereld', ic:'🌍', items:[['keys','Steeldrum'],['keys','Mbira'],['poly','Kalimba'],['keys','Koto'],['poly','Sitar-achtig'],['poly','Panfluit']]},
    {id:'fx', label:'FX & texturen', ic:'✺', items:[['poly','Riser'],['poly','Downlifter'],['poly','Impact'],['poly','Ruis-sweep'],['poly','Wind'],['poly','Vinyl-kraak'],['poly','Laser'],['poly','Zap'],['poly','Alarm'],['poly','Sci-fi drone']]},
    {id:'samplers', label:'Samplers & drum rack', ic:'🎛', items:[['drumrack','Drum rack (909-basis)'],['drumrack','Drum rack (808-basis)'],['sampler','Sampler (leeg)'],['sampler','Sampler one-shot']]}
  ];
  function catOf(kind,preset){ for(var i=0;i<CATS.length;i++) if(CATS[i].items.some(function(x){ return x[0]===kind&&x[1]===preset; })) return CATS[i]; return {id:'?',label:'Overig',ic:'•',items:[]}; }
  var KIND_NL = {drums:'Drums', bass:'Bas-synth', poly:'Poly-synth', keys:'Keys', sampler:'Sampler', drumrack:'Drum rack'};
  var BUFS={}, WARPFN=null;
  var DRUM_KIND = {35:'kick',36:'kick',37:'rim',38:'snare',40:'snare',39:'clap',42:'ch',44:'ch',46:'oh',49:'ride',51:'ride',
    41:'tomLo',43:'tomLo',45:'tomLo',47:'tomMid',48:'tomHi',50:'tomHi',56:'cowbell',62:'congaMute',63:'congaHi',64:'congaLo',70:'shaker',82:'shaker'};

  function mtof(n){ return 440*Math.pow(2,(n-69)/12); }
  var noiseCache = new WeakMap();
  function noiseBuf(ctx){ var b=noiseCache.get(ctx); if(!b){ b=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate); var d=b.getChannelData(0); for(var i=0;i<d.length;i++) d[i]=Math.random()*2-1; noiseCache.set(ctx,b); } return b; }
  function env(g,t,a,peak,d){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002,peak),t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+a+d); }
  function noise(ctx,out,t,d,type,f,q,peak){ var s=ctx.createBufferSource(); s.buffer=noiseBuf(ctx); var fl=ctx.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; var g=ctx.createGain(); s.connect(fl); fl.connect(g); g.connect(out); env(g,t,0.001,peak,d); s.start(t,Math.random()*0.5); s.stop(t+d+0.05); }
  function osc(ctx,out,t,type,f,d,peak,f2){ var o=ctx.createOscillator(); o.type=type; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+d*0.6); var g=ctx.createGain(); o.connect(g); g.connect(out); env(g,t,0.002,peak,d); o.start(t); o.stop(t+d+0.05); }

  // drumcomputer-modellen: kick [start-Hz, eind-Hz, decay, klik], snare [toon-Hz, ruisband, decay, ruis-mix], hats [type, hp, ch-decay, oh-decay], tom-basis, clap-spreiding, toonkleur
  var KITS={
    '909':{kick:[165,46,0.42,0.5], sn:[190,1900,0.16,0.45], hat:['noise',8000,0.045,0.28], tom:95, clap:0.011, tone:1},
    '808':{kick:[120,44,0.9,0.1], sn:[230,1700,0.17,0.35], hat:['metal',7500,0.05,0.35], tom:85, clap:0.012, tone:0.9},
    '707':{kick:[140,52,0.32,0.35], sn:[210,2300,0.12,0.5], hat:['noise',9000,0.035,0.22], tom:110, clap:0.009, tone:1.1},
    '606':{kick:[110,55,0.25,0.2], sn:[260,2600,0.1,0.55], hat:['metal',9000,0.03,0.2], tom:120, clap:0.01, tone:1.15},
    'cr78':{kick:[90,60,0.2,0], sn:[300,3000,0.08,0.3], hat:['metal',8500,0.025,0.15], tom:140, clap:0.014, tone:1.2},
    'linn':{kick:[95,50,0.3,0.6], sn:[180,1500,0.22,0.6], hat:['noise',7000,0.06,0.3], tom:90, clap:0.013, tone:0.95},
    'acoustic':{kick:[85,48,0.35,0.7], sn:[200,1200,0.28,0.7], hat:['noise',6000,0.07,0.45], tom:80, clap:0.015, tone:0.85},
    'techno':{kick:[180,42,0.55,0.9], sn:[170,1600,0.2,0.5], hat:['noise',9500,0.04,0.3], tom:75, clap:0.01, tone:1, dist:1},
    'industrial':{kick:[200,40,0.6,1], sn:[150,900,0.3,0.8], hat:['metal',5000,0.06,0.4], tom:70, clap:0.02, tone:0.8, dist:1},
    'lofi':{kick:[110,48,0.4,0.2], sn:[180,1100,0.18,0.5], hat:['noise',5500,0.05,0.25], tom:90, clap:0.012, tone:0.8, lofi:1}};
  var METAL=[205.3,304.4,369.6,522.7,540,800];
  function metalHat(ctx,out,t,dur,v,hp){ var g=ctx.createGain(), bp=ctx.createBiquadFilter(), h=ctx.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=10000; bp.Q.value=0.8; h.type='highpass'; h.frequency.value=hp;
    g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); bp.connect(h); h.connect(g); g.connect(out);
    METAL.forEach(function(f){ var o=ctx.createOscillator(); o.type='square'; o.frequency.value=f*1.02; o.connect(bp); o.start(t); o.stop(t+dur+0.02); }); }
  function drum(ctx,out,t,note,v,p){
    var k=DRUM_KIND[note]; if(!k) return;
    var K=KITS[p.kit]||KITS['909'], tu=Math.pow(2,(p.tune||0)/12), dc=p.decay||1, o2=out;
    if(K.dist||K.lofi){ var ws=ctx.createWaveShaper(); ws.curve=driveCurve(K.dist?0.55:0.3); var lp=ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=K.lofi?6000:16000; ws.connect(lp); lp.connect(out); o2=ws; setTimeout(function(){ try{ ws.disconnect(); lp.disconnect(); }catch(e){} },(t-ctx.currentTime+2)*1000+500); }
    var tn=K.tone*tu;
    switch(k){
      case 'kick': osc(ctx,o2,t,'sine',K.kick[0]*tu,K.kick[2]*dc,0.95*v,K.kick[1]*tu); if(K.kick[3]) noise(ctx,o2,t,0.012,'highpass',2500,0.7,0.25*K.kick[3]*v); break;
      case 'clap': [0,K.clap,K.clap*2].forEach(function(x){ noise(ctx,o2,t+x,0.02,'bandpass',1250*tn,1.3,0.55*v); }); noise(ctx,o2,t+K.clap*2.8,0.16*dc,'bandpass',1250*tn,1.1,0.4*v); break;
      case 'snare': noise(ctx,o2,t,K.sn[2]*dc,'bandpass',K.sn[1]*tn,0.8,K.sn[3]*v); osc(ctx,o2,t,'triangle',K.sn[0]*tu,0.09*dc,0.32*v); break;
      case 'rim': osc(ctx,o2,t,'square',1750*tn,0.03,0.18*v); osc(ctx,o2,t,'triangle',480*tn,0.03,0.2*v); break;
      case 'ch': K.hat[0]==='metal'?metalHat(ctx,o2,t,K.hat[2]*dc+0.01,0.18*v,K.hat[1]):noise(ctx,o2,t,K.hat[2]*dc,'highpass',K.hat[1],0.7,0.32*v); break;
      case 'oh': K.hat[0]==='metal'?metalHat(ctx,o2,t,K.hat[3]*dc,0.14*v,K.hat[1]-500):noise(ctx,o2,t,K.hat[3]*dc,'highpass',K.hat[1]-500,0.7,0.22*v); break;
      case 'ride': K.hat[0]==='metal'?metalHat(ctx,o2,t,0.6*dc,0.08*v,5000):noise(ctx,o2,t,0.45*dc,'bandpass',6200,0.6,0.12*v); break;
      case 'tomLo': osc(ctx,o2,t,'sine',K.tom*tu,0.3*dc,0.6*v,K.tom*0.74*tu); break;
      case 'tomMid': osc(ctx,o2,t,'sine',K.tom*1.42*tu,0.26*dc,0.55*v,K.tom*1.05*tu); break;
      case 'tomHi': osc(ctx,o2,t,'sine',K.tom*1.95*tu,0.22*dc,0.5*v,K.tom*1.47*tu); break;
      case 'congaHi': osc(ctx,o2,t,'sine',340*tu,0.17*dc,0.45*v,320*tu); break;
      case 'congaMute': osc(ctx,o2,t,'sine',340*tu,0.06,0.45*v,320*tu); break;
      case 'congaLo': osc(ctx,o2,t,'sine',225*tu,0.22*dc,0.45*v,210*tu); break;
      case 'shaker': noise(ctx,o2,t,0.05*dc,'highpass',6500,0.6,0.16*v); break;
      case 'cowbell': osc(ctx,o2,t,'square',560*tn,0.18*dc,0.06*v); osc(ctx,o2,t,'square',845*tn,0.18*dc,0.06*v); break;
    }
  }

  // synth-stem met aanslag en loslaten; geeft stop(t) terug
  function synthVoice(ctx,out,send,t,n,v,p){
    var fl=ctx.createBiquadFilter(); fl.type=p.ftype||'lowpass'; fl.Q.value=p.res||1;
    var base=p.cut||1200, top=Math.min(16000,base+(p.env||0)*9000);
    fl.frequency.setValueAtTime(top,t); fl.frequency.setTargetAtTime(base,t+0.001,Math.max(0.01,(p.dec||0.2)/3));
    var g=ctx.createGain(), pk=(p.peak||0.1)*v, a=Math.max(0.001,p.att||0.005);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(pk,t+a);
    if(p.sus!=null) g.gain.setTargetAtTime(Math.max(0.0002,pk*p.sus),t+a,Math.max(0.01,(p.dec||0.2)/2));
    fl.connect(g); g.connect(out);
    if(send && p.delay){ var s=ctx.createGain(); s.gain.value=p.delay; g.connect(s); s.connect(send); }
    var f0=mtof(n), waves=(p.wave||['sawtooth']).slice(), oscs=[], lfo=null;
    if(p.uni){ for(var u=0;u<p.uni;u++) waves.push(waves[0]); }
    if(p.vib){ lfo=ctx.createOscillator(); lfo.frequency.value=p.vibRate||5.5; var lg=ctx.createGain(); lg.gain.setValueAtTime(0,t); lg.gain.linearRampToValueAtTime(p.vib,t+(p.vibDelay||0.25)); lfo.connect(lg); lfo.start(t); lfo._g=lg; }
    waves.forEach(function(ty,i,arr){ var o=ctx.createOscillator(); o.type=ty; o.frequency.setValueAtTime(f0*(p.pitchEnv?Math.pow(2,p.pitchEnv/12):1),t);
      if(p.pitchEnv) o.frequency.exponentialRampToValueAtTime(f0,t+(p.pitchTime||0.08));
      var spread=arr.length>1?((i/(arr.length-1))*2-1):0; o.detune.value=spread*(p.det||0);
      if(lfo) lfo._g.connect(o.detune);
      var og=ctx.createGain(); og.gain.value=p.uni?2/Math.sqrt(arr.length):1; o.connect(og); og.connect(fl); o.start(t); oscs.push(o); });
    if(p.sub){ var so=ctx.createOscillator(); so.type='sine'; so.frequency.value=f0/2; var sg=ctx.createGain(); sg.gain.value=p.sub; so.connect(sg); sg.connect(fl); so.start(t); oscs.push(so); }
    if(p.noise){ var ns=ctx.createBufferSource(); ns.buffer=noiseBuf(ctx); ns.loop=true; var ng=ctx.createGain(); ng.gain.value=p.noise; ns.connect(ng); ng.connect(fl); ns.start(t,Math.random()*0.5); oscs.push(ns); }
    if(lfo) oscs.push(lfo);
    return {stop:function(t2){ var r=Math.max(0.02,p.rel||0.1); t2=Math.max(t2,t+a); g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(p.sus!=null?Math.max(0.0002,pk*p.sus):pk,t2); g.gain.exponentialRampToValueAtTime(0.0001,t2+r); oscs.forEach(function(o){ o.stop(t2+r+0.05); }); }};
  }
  function keysVoice(ctx,out,t,n,v,p){
    var f=mtof(n), g=ctx.createGain(), fl=ctx.createBiquadFilter(); fl.type='lowpass'; fl.frequency.value=p.cut||4000; fl.connect(g); g.connect(out);
    var pk=(p.peak||0.12)*v, oscs=[], decay, rel=0.18;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(pk,t+(p.att||0.004));
    if(p.model==='fm'||p.model==='bell'){ // echte FM: modulator stuurt de frequentie van de draaggolf
      var ratio=p.ratio||(p.model==='bell'?3.5:1), idx=(p.index||(p.model==='bell'?6:2.5))*f, car=ctx.createOscillator(), mod=ctx.createOscillator(), mg=ctx.createGain();
      car.frequency.value=f; mod.frequency.value=f*ratio; mg.gain.setValueAtTime(idx*v,t); mg.gain.setTargetAtTime(idx*0.08,t+0.005,(p.mdec||0.35)/3);
      mod.connect(mg); mg.connect(car.frequency); car.connect(fl); car.start(t); mod.start(t); oscs=[car,mod]; decay=p.decay||(p.model==='bell'?3:1.8); rel=p.model==='bell'?0.8:0.25;
    } else {
      var parts;
      if(p.parts){ parts=p.parts; decay=p.decay==null?1.2:p.decay; rel=p.rel||0.2; }
      else if(p.model==='organ'){ parts=[['square',1,0.5],['sine',2,0.6],['sine',4,0.25],['sine',0.5,0.5]]; decay=0; }
      else if(p.model==='church'){ parts=[['sine',0.5,0.6],['sine',1,0.8],['sine',2,0.5],['sine',3,0.3],['sine',4,0.3],['sine',8,0.12]]; decay=0; rel=0.6; }
      else if(p.model==='ep'){ parts=[['sine',1,1],['sine',2,0.25],['sine',3.5,0.18]]; decay=2.2; }
      else if(p.model==='wurli'){ parts=[['triangle',1,1],['sine',2,0.35],['square',1,0.06]]; decay=1.6; }
      else if(p.model==='clav'){ parts=[['sawtooth',1,0.6],['square',2,0.3],['sawtooth',3,0.15]]; decay=0.5; rel=0.06; }
      else if(p.model==='mallet'){ parts=[['sine',1,1],['sine',4,0.35],['sine',9.2,0.08]]; decay=0.55; rel=0.1; }
      else if(p.model==='vibes'){ parts=[['sine',1,1],['sine',4,0.18],['sine',10,0.04]]; decay=2.8; rel=0.5; }
      else if(p.model==='glock'){ parts=[['sine',2,1],['sine',5.4,0.3],['sine',8.9,0.1]]; decay=1.2; rel=0.4; }
      else if(p.model==='harp'){ parts=[['triangle',1,1],['sine',2,0.4],['sine',3,0.15]]; decay=1.1; rel=0.5; }
      else if(p.model==='pizz'){ parts=[['sawtooth',1,0.5],['triangle',1,0.6]]; decay=0.25; rel=0.08; }
      else { parts=[['triangle',1,1],['sine',2,0.5],['sine',3,0.18],['sawtooth',1,0.08]]; decay=1.4; }
      oscs=parts.map(function(q){ var o=ctx.createOscillator(), og=ctx.createGain(); o.type=q[0]; o.frequency.value=f*q[1]; og.gain.value=q[2]; o.connect(og); og.connect(fl); o.start(t); return o; });
      if(p.model==='vibes'||p.trem){ var lf=ctx.createOscillator(), lg=ctx.createGain(); lf.frequency.value=p.trem||5; lg.gain.value=pk*0.35; lf.connect(lg); lg.connect(g.gain); lf.start(t); oscs.push(lf); }
    }
    if(decay) g.gain.setTargetAtTime(pk*0.02,t+0.01,decay/3);
    return {stop:function(t2){ t2=Math.max(t2,t+0.01); g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(Math.max(0.0002,pk*(decay?0.3:1)),t2); g.gain.exponentialRampToValueAtTime(0.0001,t2+rel); oscs.forEach(function(o){ o.stop(t2+rel+0.07); }); }};
  }
  // sample-stemmen
  function sampleVoice(ctx,out,t,buf,off,len,rate,v,p){
    var s=ctx.createBufferSource(); s.buffer=buf; s.playbackRate.value=rate;
    var g=ctx.createGain(), pk=Math.max(0.0002,v*(p.gain==null?1:p.gain)), a=Math.max(0.001,p.att||0.002);
    var fl=ctx.createBiquadFilter(); fl.type='lowpass'; fl.frequency.value=p.cut||16000; s.connect(fl); fl.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(pk,t+a);
    var L=len>0?len:Math.max(0.01,buf.duration-(off||0));
    if(p.loop){ s.loop=true; s.loopStart=off||0; s.loopEnd=(off||0)+L; s.start(t,off||0); }
    else { s.start(t,off||0,L); if(p.dec) g.gain.setTargetAtTime(0.0001,t+a,p.dec/3); }
    return {stop:function(t2){ if(p.oneshot) return; var r=Math.max(0.02,p.rel||0.1); t2=Math.max(t2,t+a); g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(pk,t2); g.gain.exponentialRampToValueAtTime(0.0001,t2+r); try{ s.stop(t2+r+0.05); }catch(e){} }};
  }
  function playNote(ctx,tn,t,n,v,ov){
    var inst=tn.inst;
    if(inst.kind==='drumrack'){ var pad=inst.params.pads&&inst.params.pads[n], pb=pad&&BUFS[pad.buf];
      if(pb){ sampleVoice(ctx,tn.input,t,pb,pad.off||0,pad.len||0,Math.pow(2,(pad.tune||0)/12),v,{gain:pad.gain,cut:pad.cut,dec:pad.dec,oneshot:true}); return {stop:function(){}}; }
      drum(ctx,tn.input,t,n,v,{kit:inst.params.kit||'909',tune:0,decay:1}); return {stop:function(){}}; }
    if(inst.kind==='sampler'){ var sp=ov?Object.assign({},inst.params,ov):inst.params, sb=BUFS[sp.buf]; if(!sb) return {stop:function(){}};
      return sampleVoice(ctx,tn.input,t,sb,sp.off||0,sp.len||0,Math.pow(2,(n-(sp.root||60)+(sp.tune||0))/12),v,sp); }
    if(ov) inst={kind:inst.kind, params:Object.assign({},inst.params,ov)};
    if(inst.kind==='drums'){ drum(ctx,tn.input,t,n,v,inst.params); return {stop:function(){}}; }
    if(inst.kind==='keys') return keysVoice(ctx,tn.input,t,n,v,inst.params);
    return synthVoice(ctx,tn.input,tn.graph.delayIn,t,n,v,inst.params);
  }
  // ---- analyse: transienten (kick-detectie voor sidechain, slices voor de drum rack)
  var onsetCache=new WeakMap();
  function onsets(buf,kick){
    var c=onsetCache.get(buf)||{}; var key=kick?'k':'a'; if(c[key]) return c[key];
    var sr=buf.sampleRate, n=buf.length, ch=buf.numberOfChannels, hop=256, E=[], lp=0, a=Math.exp(-2*Math.PI*150/sr), d0=buf.getChannelData(0), d1=ch>1?buf.getChannelData(1):d0;
    for(var i=0;i<n;i+=hop){ var e=0; for(var j=i;j<i+hop&&j<n;j++){ var x=(d0[j]+d1[j])*0.5; if(kick){ lp=a*lp+(1-a)*x; x=lp; } e+=x*x; } E.push(Math.sqrt(e/hop)); }
    var mx=0; E.forEach(function(v){ if(v>mx) mx=v; }); var out=[], gap=(kick?0.16:0.07)*sr/hop, last=-1e9;
    for(i=4;i<E.length;i++){ var avg=(E[i-1]+E[i-2]+E[i-3]+E[i-4])/4; if(E[i]>avg*1.7+mx*0.02 && E[i]>mx*(kick?0.22:0.12) && i-last>gap){
        var k=i; while(k>0 && E[k-1]<E[k]*0.6 && i-k<3) k--; out.push(k*hop/sr); last=i; } }
    c[key]=out; onsetCache.set(buf,c); return out;
  }
  // ---- tijdrekken zonder toonhoogte te veranderen (WSOLA)
  function stretch(ctx,buf,factor){
    var N=2048, Hs=N/2, Ha=Hs/factor, tol=384, sr=buf.sampleRate, inLen=buf.length, outLen=Math.max(1,Math.round(inLen*factor));
    var out=ctx.createBuffer(buf.numberOfChannels,outLen+N,sr), win=new Float32Array(N); for(var i=0;i<N;i++) win[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
    var src=[], dst=[]; for(var c=0;c<buf.numberOfChannels;c++){ src.push(buf.getChannelData(c)); dst.push(out.getChannelData(c)); }
    var mono=src[0], norm=new Float32Array(outLen+N), prevEnd=0, pos=0;
    for(var o=0;o<outLen;o+=Hs){
      var ideal=Math.round(o/factor), best=ideal;
      if(o>0){ var bs=-1e18, nat=prevEnd; for(var dlt=-tol;dlt<=tol;dlt+=8){ var cand=ideal+dlt; if(cand<0||cand+N>=inLen) continue; var sc=0; for(var k=0;k<Hs;k+=4) sc+=mono[cand+k]*mono[nat+k]; if(sc>bs){ bs=sc; best=cand; } } }
      if(best+N>inLen) best=Math.max(0,inLen-N);
      for(c=0;c<src.length;c++){ var S=src[c], D=dst[c]; for(k=0;k<N;k++) D[o+k]+=(S[best+k]||0)*win[k]; }
      for(k=0;k<N;k++) norm[o+k]+=win[k];
      prevEnd=best+Hs;
    }
    for(c=0;c<dst.length;c++){ var D2=dst[c]; for(k=0;k<outLen;k++) if(norm[k]>1e-3) D2[k]/=norm[k]; }
    return out;
  }
  // ---- spectrum (1/3-octaafbanden) en stereobeeld van een gerenderde buffer
  function fftR(re,im){ var n=re.length; for(var i=1,j=0;i<n;i++){ var bit=n>>1; for(;j&bit;bit>>=1) j^=bit; j^=bit; if(i<j){ var t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
    for(var len=2;len<=n;len<<=1){ var ang=-2*Math.PI/len, wr=Math.cos(ang), wi=Math.sin(ang); for(i=0;i<n;i+=len){ var cr=1, ci=0; for(var k=0;k<len/2;k++){ var a=i+k, b=a+len/2, xr=re[b]*cr-im[b]*ci, xi=re[b]*ci+im[b]*cr; re[b]=re[a]-xr; im[b]=im[a]-xi; re[a]+=xr; im[a]+=xi; var nr=cr*wr-ci*wi; ci=cr*wi+ci*wr; cr=nr; } } } }
  var BANDS=[31,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000];
  function spectrum(buf){ var N=4096, sr=buf.sampleRate, L=buf.getChannelData(0), R=buf.numberOfChannels>1?buf.getChannelData(1):L, frames=Math.min(160,Math.floor(L.length/N)), step=Math.max(N,Math.floor((L.length-N)/Math.max(1,frames))),
      acc=new Float64Array(N/2), re=new Float32Array(N), im=new Float32Array(N), mid=0, side=0, w=new Float32Array(N); for(var i=0;i<N;i++) w[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
    for(var f=0;f<frames;f++){ var o=f*step; for(i=0;i<N;i++){ var l=L[o+i]||0, r=R[o+i]||0; re[i]=(l+r)*0.5*w[i]; im[i]=0; mid+=(l+r)*(l+r); side+=(l-r)*(l-r); } fftR(re,im); for(i=1;i<N/2;i++) acc[i]+=re[i]*re[i]+im[i]*im[i]; }
    var out=BANDS.map(function(fc){ var lo=fc/Math.pow(2,1/6), hi=fc*Math.pow(2,1/6), s=0, n=0; for(var k=Math.max(1,Math.floor(lo*N/sr));k<=Math.ceil(hi*N/sr)&&k<N/2;k++){ s+=acc[k]; n++; } return 10*Math.log10((s/Math.max(1,n))/Math.max(1,frames)+1e-12); });
    return {bands:BANDS, db:out, width:Math.sqrt(side/(mid||1e-9))}; }
  // ---- LUFS (ITU-R BS.1770, benadering) van een gerenderde buffer
  async function loudness(buf){
    var oc=new OfflineAudioContext(buf.numberOfChannels,buf.length,buf.sampleRate), s=oc.createBufferSource(); s.buffer=buf;
    var hs=oc.createBiquadFilter(); hs.type='highshelf'; hs.frequency.value=1681.97; hs.gain.value=4; var hp=oc.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=38.13; hp.Q.value=0.5;
    s.connect(hs); hs.connect(hp); hp.connect(oc.destination); s.start(); var k=await oc.startRendering();
    var sr=k.sampleRate, blk=Math.round(0.4*sr), step=Math.round(0.1*sr), zs=[], peak=0;
    for(var c=0;c<buf.numberOfChannels;c++){ var d=buf.getChannelData(c); for(var i=0;i<d.length;i++){ var a=Math.abs(d[i]); if(a>peak) peak=a; } }
    var chs=[]; for(c=0;c<k.numberOfChannels;c++) chs.push(k.getChannelData(c));
    for(var st=0;st+blk<=k.length;st+=step){ var z=0; chs.forEach(function(d){ var m=0; for(var i=st;i<st+blk;i++) m+=d[i]*d[i]; z+=m/blk; }); zs.push(z); }
    var L=function(z){ return -0.691+10*Math.log10(z||1e-12); };
    var g1=zs.filter(function(z){ return L(z)>-70; }); if(!g1.length) return {lufs:-70, peak:20*Math.log10(peak||1e-6), lra:0};
    var m1=g1.reduce(function(a,b){ return a+b; },0)/g1.length, rel=L(m1)-10, g2=g1.filter(function(z){ return L(z)>rel; });
    var I=L(g2.reduce(function(a,b){ return a+b; },0)/g2.length);
    var st3=[]; for(i=0;i+30<=zs.length;i+=10){ var zz=0; for(var j=i;j<i+30;j++) zz+=zs[j]; st3.push(L(zz/30)); } var stMax=st3.length?Math.max.apply(null,st3):I;
    return {lufs:I, peak:20*Math.log10(peak||1e-6), shortMax:stMax};
  }

  // ---------- mixgraph (per AudioContext) ----------
  function impulse(ctx,sec){ var len=Math.floor(ctx.sampleRate*sec), b=ctx.createBuffer(2,len,ctx.sampleRate); for(var c=0;c<2;c++){ var d=b.getChannelData(c); for(var i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3); } return b; }
  function Graph(ctx,bpm){
    this.ctx=ctx; this.tracks={};
    this.master=ctx.createGain(); this.master.gain.value=0.9;
    this.comp=ctx.createDynamicsCompressor(); this.comp.threshold.value=-10; this.comp.ratio.value=3;
    this.drive=ctx.createGain(); this.lim=ctx.createDynamicsCompressor(); this.lim.knee.value=0; this.lim.ratio.value=20; this.lim.attack.value=0.001; this.lim.release.value=0.08; this.lim.threshold.value=-1;
    this.out=ctx.createGain(); this.clip=ctx.createWaveShaper(); this.clip.oversample='4x';
    var mk=function(type,f,q){ var b=ctx.createBiquadFilter(); b.type=type; b.frequency.value=f; if(q) b.Q.value=q; return b; };
    this.meq=[mk('lowshelf',90),mk('peaking',280,0.9),mk('peaking',3200,0.8),mk('highshelf',11000)];
    var sp=ctx.createChannelSplitter(2), mg=ctx.createChannelMerger(2); this.wLL=ctx.createGain(); this.wRL=ctx.createGain(); this.wLR=ctx.createGain(); this.wRR=ctx.createGain(); this.wIn=ctx.createGain(); this.wOut=ctx.createGain();
    this.wIn.channelCountMode='explicit'; this.wIn.channelCount=2;
    this.wIn.connect(sp); sp.connect(this.wLL,0); sp.connect(this.wRL,1); sp.connect(this.wLR,0); sp.connect(this.wRR,1); this.wLL.connect(mg,0,0); this.wRL.connect(mg,0,0); this.wLR.connect(mg,0,1); this.wRR.connect(mg,0,1); mg.connect(this.wOut);
    this.master.connect(this.meq[0]); this.meq[0].connect(this.meq[1]); this.meq[1].connect(this.meq[2]); this.meq[2].connect(this.meq[3]); this.meq[3].connect(this.wIn); this.wOut.connect(this.comp); this.comp.connect(this.drive); this.drive.connect(this.lim); this.lim.connect(this.clip); this.clip.connect(this.out); this.out.connect(ctx.destination);
    this.meter=ctx.createAnalyser(); this.meter.fftSize=512; this.out.connect(this.meter);
    var hs=ctx.createBiquadFilter(); hs.type='highshelf'; hs.frequency.value=1682; hs.gain.value=4; var hp=ctx.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=38; hp.Q.value=0.5;
    this.kmeter=ctx.createAnalyser(); this.kmeter.fftSize=2048; this.out.connect(hs); hs.connect(hp); hp.connect(this.kmeter);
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
      n.duck=ctx.createGain(); n.fxA=ctx.createGain(); n.fxB=ctx.createGain(); n.outG=ctx.createGain(); n.plugs=[]; n._fxs='';
      n.input.connect(n.lo); n.lo.connect(n.mid); n.mid.connect(n.hi); n.hi.connect(n.drive); n.drive.connect(n.comp); n.comp.connect(n.fxA); n.fxA.connect(n.fxB); n.fxB.connect(n.filter); n.filter.connect(n.pan); n.pan.connect(n.vol); n.vol.connect(n.duck); n.duck.connect(n.mute); n.mute.connect(n.outG); n.outG.connect(this.master); n._out=this.master;
      n.mute.connect(n.dS); n.dS.connect(this.delayIn); n.mute.connect(n.rS); n.rS.connect(this.revIn); n.mute.connect(n.meter);
      this.tracks[tr.id]=n;
    }
    n.inst=tr.inst||{kind:'audio'};
    return n;
  };
  var curveCache={};
  function driveCurve(a){ var k=Math.round(a*20)/20; if(curveCache[k]) return curveCache[k]; var n=1024, c=new Float32Array(n), amt=1+k*30;
    for(var i=0;i<n;i++){ var x=i/(n-1)*2-1; c[i]=Math.tanh(x*amt)/Math.tanh(amt); } return (curveCache[k]=c); }
  function clipCurve(c){ var n=4096, cv=new Float32Array(n), k=c*0.8; for(var i=0;i<n;i++){ var x=i/(n-1)*2-1, a=Math.abs(x), y=a<=k?a:k+(c-k)*Math.tanh((a-k)/(c-k)); cv[i]=x<0?-y:y; } return cv; }
  function hasAuto(tr,k){ return tr.auto && tr.auto[k] && tr.auto[k].length>0; }
  function setP(param,v,t0,now){ if(now) param.value=v; else param.setTargetAtTime(v,t0,0.01); }
  Graph.prototype.apply=function(P,now){
    var t0=this.ctx.currentTime, self=this;
    P.tracks.forEach(function(tr){ if(tr.type==='bus') self.track(tr); });
    P.tracks.forEach(function(tr){
      var n=self.track(tr), on=isAudible(P,tr), ins=tr.ins||{};
      var bus=tr.out&&tr.out!==tr.id?P.tracks.find(function(x){ return x.id===tr.out && x.type==='bus'; }):null, tgt=bus?self.track(bus).input:self.master;
      if(n._out!==tgt){ try{ n.outG.disconnect(); }catch(e){} n.outG.connect(tgt); n._out=tgt; }
      syncFx(self,n,tr,P,now);
      if(!hasMod(tr,'vol')) setP(n.vol.gain,tr.vol,t0,now);
      if(!hasMod(tr,'pan')) setP(n.pan.pan,tr.pan,t0,now);
      if(!hasMod(tr,'cut')) setP(n.filter.frequency,tr.fx.cutoff,t0,now);
      if(!hasMod(tr,'dly')) setP(n.dS.gain,tr.fx.delay,t0,now);
      setP(n.mute.gain,on?1:0,t0,now); if(!hasMod(tr,'rev')) setP(n.rS.gain,tr.fx.reverb,t0,now);
      setP(n.lo.gain,ins.low||0,t0,now); setP(n.mid.gain,ins.mid||0,t0,now); setP(n.hi.gain,ins.high||0,t0,now);
      var dr=ins.drive||0; if(n._dr!==dr){ n.drive.curve=dr>0?driveCurve(dr):null; n._dr=dr; }
      var cp=ins.comp||0; setP(n.comp.threshold,-cp*32,t0,now); setP(n.comp.ratio,1+cp*7,t0,now);
    });
    setP(this.master.gain,P.masterVol,t0,now);
    var M=P.mst||{}, ca=M.comp==null?0.3:M.comp; setP(this.comp.threshold,-ca*24,t0,now); setP(this.comp.ratio,1+ca*4,t0,now);
    var MA=M.ma||{}, mon=!!MA.on, eq=MA.eq||[0,0,0,0], w=mon&&MA.width?MA.width:1;
    this.meq.forEach(function(b,i){ setP(b.gain,mon?(eq[i]||0):0,t0,now); });
    var a1=(1+w)/2, a2=(1-w)/2; setP(this.wLL.gain,a1,t0,now); setP(this.wRR.gain,a1,t0,now); setP(this.wRL.gain,a2,t0,now); setP(this.wLR.gain,a2,t0,now);
    setP(this.drive.gain,Math.pow(10,((M.drive||0)+(mon?(MA.drive||0):0))/20),t0,now);
    if(MA.comp!=null && mon){ setP(this.comp.threshold,-MA.comp*24,t0,now); setP(this.comp.ratio,1+MA.comp*4,t0,now); }
    var lim=M.lim!==false, ceil=M.ceil==null?-1:M.ceil; setP(this.lim.threshold,lim?ceil-6:0,t0,now); setP(this.lim.ratio,lim?20:1,t0,now);
    var ck=lim?ceil:99; if(this._ck!==ck){ this._ck=ck; this.clip.curve=lim?clipCurve(Math.pow(10,ceil/20)*0.965):null; }
    setP(this.out.gain,(mon && MA.match && MA.gainDiff)?Math.pow(10,MA.gainDiff/20):1,t0,now);
  };
  function autoAt(pts,b){ if(b<=pts[0].b) return pts[0].v; for(var i=1;i<pts.length;i++) if(b<=pts[i].b){ var a=pts[i-1], c=pts[i]; return a.v+(c.v-a.v)*(b-a.b)/((c.b-a.b)||1); } return pts[pts.length-1].v; }
  var AUTO_MAP={vol:function(v){ return v*1.2; }, cut:function(v){ return 60*Math.pow(20000/60,v); }, pan:function(v){ return v*2-1; }, dly:function(v){ return v; }, rev:function(v){ return v; },
    icut:function(v){ return 80*Math.pow(150,v); }, ires:function(v){ return 0.1+v*19.9; }};
  var MOD_KEYS=['vol','cut','pan','dly','rev'];
  function autoParam(n,k){ return k==='vol'?n.vol.gain:k==='cut'?n.filter.frequency:k==='pan'?n.pan.pan:k==='rev'?n.rS.gain:n.dS.gain; }
  function hasLfo(tr,k){ return !!(tr.lfos && tr.lfos.some(function(l){ return l.on && l.target===k && l.depth>0; })); }
  function hasMod(tr,k){ return hasAuto(tr,k)||hasLfo(tr,k); }
  function staticNorm(tr,k){ var p=(tr.inst&&tr.inst.params)||{};
    return k==='vol'?tr.vol/1.2:k==='cut'?Math.log(tr.fx.cutoff/60)/Math.log(20000/60):k==='pan'?(tr.pan+1)/2:k==='dly'?tr.fx.delay:k==='rev'?tr.fx.reverb:k==='icut'?Math.log((p.cut||1200)/80)/Math.log(150):((p.res||1)-0.1)/19.9; }
  function lfoShape(l,b){ var ph=((b/(l.rate||1))%1+1)%1; switch(l.shape){ case 'tri': return 1-4*Math.abs(ph-0.5); case 'saw': return 1-2*ph; case 'up': return 2*ph-1; case 'sq': return ph<0.5?1:-1; default: return Math.sin(2*Math.PI*ph); } }
  var sortCache=new WeakMap();
  function sortedPts(arr){ var c=sortCache.get(arr); if(c && c.n===arr.length && c.h===arr.reduce(function(a,p){ return a+p.b*7+p.v; },0)) return c.s; var s2=arr.slice().sort(function(a,b){ return a.b-b.b; }); sortCache.set(arr,{n:arr.length,h:arr.reduce(function(a,p){ return a+p.b*7+p.v; },0),s:s2}); return s2; }
  function normAt(tr,k,b){ var v=hasAuto(tr,k)?autoAt(sortedPts(tr.auto[k]),b):staticNorm(tr,k);
    (tr.lfos||[]).forEach(function(l){ if(l.on && l.target===k && l.depth>0) v+=l.depth*0.5*lfoShape(l,b); }); return Math.max(0,Math.min(1,v)); }
  function modValue(tr,k,b){ return AUTO_MAP[k](normAt(tr,k,b)); }
  function scheduleAuto(tr,n,b0,b1,t0,spb){
    MOD_KEYS.forEach(function(k){ if(!hasMod(tr,k)) return; var prm=autoParam(n,k), f=AUTO_MAP[k], minR=1e9;
      (tr.lfos||[]).forEach(function(l){ if(l.on&&l.target===k&&l.depth>0) minR=Math.min(minR,l.rate||1); });
      var step=Math.min(0.125,minR/24); prm.setValueAtTime(f(normAt(tr,k,b0)),t0);
      for(var b=b0+step;b<b1-1e-9;b+=step) prm.linearRampToValueAtTime(f(normAt(tr,k,b)),t0+(b-b0)*spb);
      prm.linearRampToValueAtTime(f(normAt(tr,k,b1)),t0+(b1-b0)*spb); });
  }
  // ---- sidechain: kick-momenten van het bronspoor in [b0,b1)
  function triggers(P,src,b0,b1){
    var out=[], spb=60/P.bpm;
    src.regions.forEach(function(rg){ if(rg.muted) return; var end=rg.start+rg.len; if(end<=b0||rg.start>=b1) return;
      if(src.type==='audio'){ var buf=BUFS[rg.bufId]; if(!buf) return; var sps=(rg.warp&&rg.warp!=='off')?60/(rg.srcBpm||P.bpm):spb, off=rg.offset||0;
        onsets(buf,true).forEach(function(o){ if(o<off) return; var b=rg.start+(o-off)/sps; if(b>=b0&&b<b1&&b<end) out.push(b); }); }
      else { var dk=src.inst.kind==='drums'||src.inst.kind==='drumrack'; regionNotes(rg,b0,b1).forEach(function(n){ if(!dk||n.n===36||n.n===35) out.push(n.b); }); } });
    return out.sort(function(a,b){ return a-b; });
  }
  function isAudible(P,tr){ var anySolo=P.tracks.some(function(t){ return t.solo; });
    if(tr.mute) return false; var par=tr.out?P.tracks.find(function(x){ return x.id===tr.out; }):null; if(par && par.mute && !anySolo) return false;
    if(!anySolo) return true; if(tr.solo || (par&&par.solo)) return true; if(tr.type==='bus') return P.tracks.some(function(c){ return c.out===tr.id && c.solo; }); return false; }
  // ---------- insert-effecten (plug-ins) ----------
  var PLUG_NL={chorus:'Chorus', phaser:'Phaser', tape:'Tape Delay', crush:'Bitcrusher', autofilter:'Auto Filter', sat:'Saturator'};
  var PLUG_DEF={chorus:{rate:0.6,depth:0.5,mix:0.5}, phaser:{rate:0.3,depth:0.7,fb:0.5,mix:0.6}, tape:{time:0.75,fb:0.45,tone:3000,wow:0.3,mix:0.3},
    crush:{bits:8,lp:9000,mix:1}, autofilter:{type:'lowpass',freq:800,res:6,rate:4,depth:0.6}, sat:{drive:0.4,tone:0,mix:1,out:0}};
  function wet(ctx){ var i=ctx.createGain(), o=ctx.createGain(), d=ctx.createGain(), w=ctx.createGain(); i.connect(d); d.connect(o); return {i:i,o:o,d:d,w:w}; }
  function buildPlug(ctx,p){
    var x=wet(ctx), nodes=[x.i,x.o,x.d,x.w], oscs=[], set;
    var lfo=function(){ var o=ctx.createOscillator(); o.start(); oscs.push(o); nodes.push(o); return o; };
    if(p.type==='chorus'){ var d1=ctx.createDelay(0.1), d2=ctx.createDelay(0.1), o=lfo(), g1=ctx.createGain(), g2=ctx.createGain(), pa=ctx.createStereoPanner(), pb=ctx.createStereoPanner();
      x.i.connect(d1); x.i.connect(d2); d1.connect(pa); d2.connect(pb); pa.connect(x.w); pb.connect(x.w); x.w.connect(x.o); o.connect(g1); o.connect(g2); g1.connect(d1.delayTime); g2.connect(d2.delayTime); pa.pan.value=-0.7; pb.pan.value=0.7;
      nodes.push(d1,d2,g1,g2,pa,pb);
      set=function(q,P,t){ o.frequency.setTargetAtTime(q.rate,t,0.02); d1.delayTime.setTargetAtTime(0.012,t,0.02); d2.delayTime.setTargetAtTime(0.019,t,0.02); g1.gain.setTargetAtTime(q.depth*0.004,t,0.02); g2.gain.setTargetAtTime(-q.depth*0.004,t,0.02); x.w.gain.setTargetAtTime(q.mix,t,0.02); x.d.gain.setTargetAtTime(1-q.mix*0.5,t,0.02); }; }
    else if(p.type==='phaser'){ var ap=[0,1,2,3].map(function(){ var b=ctx.createBiquadFilter(); b.type='allpass'; b.Q.value=0.7; return b; }), o2=lfo(), lg=ctx.createGain(), fbd=ctx.createDelay(0.01), fbg=ctx.createGain();
      x.i.connect(ap[0]); for(var k=0;k<3;k++) ap[k].connect(ap[k+1]); ap[3].connect(x.w); x.w.connect(x.o); ap[3].connect(fbd); fbd.delayTime.value=0.0005; fbd.connect(fbg); fbg.connect(ap[0]); o2.connect(lg); ap.forEach(function(b){ lg.connect(b.frequency); b.frequency.value=900; });
      nodes=nodes.concat(ap,[lg,fbd,fbg]);
      set=function(q,P,t){ o2.frequency.setTargetAtTime(q.rate,t,0.02); lg.gain.setTargetAtTime(q.depth*700,t,0.02); fbg.gain.setTargetAtTime(Math.min(0.85,q.fb),t,0.02); x.w.gain.setTargetAtTime(q.mix,t,0.02); x.d.gain.setTargetAtTime(1-q.mix*0.5,t,0.02); }; }
    else if(p.type==='tape'){ var dl=ctx.createDelay(4), lp=ctx.createBiquadFilter(), fb=ctx.createGain(), o3=lfo(), wg=ctx.createGain(); lp.type='lowpass';
      x.i.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(x.w); x.w.connect(x.o); o3.frequency.value=0.7; o3.connect(wg); wg.connect(dl.delayTime); nodes.push(dl,lp,fb,wg);
      set=function(q,P,t){ dl.delayTime.setTargetAtTime(q.time*60/P.bpm,t,0.05); fb.gain.setTargetAtTime(Math.min(0.92,q.fb),t,0.02); lp.frequency.setTargetAtTime(q.tone,t,0.02); wg.gain.setTargetAtTime(q.wow*0.0015,t,0.02); x.w.gain.setTargetAtTime(q.mix,t,0.02); x.d.gain.setTargetAtTime(1,t,0.02); }; }
    else if(p.type==='crush'){ var ws=ctx.createWaveShaper(), lp2=ctx.createBiquadFilter(); lp2.type='lowpass'; x.i.connect(ws); ws.connect(lp2); lp2.connect(x.w); x.w.connect(x.o); nodes.push(ws,lp2); var lastB=-1;
      set=function(q,P,t){ var bits=Math.round(q.bits); if(bits!==lastB){ lastB=bits; var n=2048, c=new Float32Array(n), lv=Math.pow(2,bits-1); for(var i=0;i<n;i++){ var v=i/(n-1)*2-1; c[i]=Math.round(v*lv)/lv; } ws.curve=c; } lp2.frequency.setTargetAtTime(q.lp,t,0.02); x.w.gain.setTargetAtTime(q.mix,t,0.02); x.d.gain.setTargetAtTime(1-q.mix,t,0.02); }; }
    else if(p.type==='autofilter'){ var bf=ctx.createBiquadFilter(), o4=lfo(), lg2=ctx.createGain(); x.i.disconnect(); x.i.connect(bf); bf.connect(x.o); o4.type='triangle'; o4.connect(lg2); lg2.connect(bf.frequency); nodes.push(bf,lg2);
      set=function(q,P,t){ bf.type=q.type||'lowpass'; bf.frequency.setTargetAtTime(q.freq,t,0.02); bf.Q.setTargetAtTime(q.res,t,0.02); o4.frequency.setTargetAtTime(1/((q.rate||4)*60/P.bpm),t,0.02); lg2.gain.setTargetAtTime(q.depth*q.freq*0.95,t,0.02); }; }
    else { var ws2=ctx.createWaveShaper(), hs=ctx.createBiquadFilter(), og=ctx.createGain(); hs.type='highshelf'; hs.frequency.value=3000; ws2.oversample='4x'; x.i.connect(ws2); ws2.connect(hs); hs.connect(og); og.connect(x.w); x.w.connect(x.o); nodes.push(ws2,hs,og); var lastD=-1;
      set=function(q,P,t){ if(q.drive!==lastD){ lastD=q.drive; ws2.curve=driveCurve(Math.min(1,q.drive)); } hs.gain.setTargetAtTime(q.tone,t,0.02); og.gain.setTargetAtTime(Math.pow(10,(q.out||0)/20)/(1+q.drive*0.6),t,0.02); x.w.gain.setTargetAtTime(q.mix,t,0.02); x.d.gain.setTargetAtTime(1-q.mix,t,0.02); }; }
    return {inp:x.i, out:x.o, set:set, kill:function(){ oscs.forEach(function(o){ try{ o.stop(); }catch(e){} }); nodes.forEach(function(nd){ try{ nd.disconnect(); }catch(e){} }); }};
  }
  function syncFx(g,n,tr,P,now){
    var list=(tr.plugins||[]).filter(function(p){ return p.on!==false; }), sig=list.map(function(p){ return p.id+p.type; }).join(',');
    if(n._fxs!==sig){ n.plugs.forEach(function(x){ x.kill(); }); try{ n.fxA.disconnect(); }catch(e){} n.plugs=list.map(function(p){ return buildPlug(g.ctx,p); });
      var prev=n.fxA; n.plugs.forEach(function(x){ prev.connect(x.inp); prev=x.out; }); prev.connect(n.fxB); n._fxs=sig; }
    var t=g.ctx.currentTime; n.plugs.forEach(function(x,i){ x.set(Object.assign({},PLUG_DEF[list[i].type],list[i].params||{}),P,t); });
  }
  // ---------- MIDI FX: akkoorden en arpeggiator ----------
  var CHORDS={maj:[0,4,7],min:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],m9:[0,3,7,10,14],sus4:[0,5,7],'5':[0,7],oct:[0,12]};
  function chordOf(n,type,P){ if(type==='scale3'||type==='scale4'){ var iv=(typeof SCALES!=='undefined'&&SCALES[P.scale])?SCALES[P.scale].iv:[0,2,3,5,7,8,10], inS=function(q){ return iv.indexOf(((q-P.key)%12+12)%12)>=0; }, out=[n], q=n;
      for(var i=1;i<(type==='scale3'?3:4);i++){ var st=0; while(st<2 && q<n+30){ q++; if(inS(q)) st++; } out.push(q); } return out; }
    return (CHORDS[type]||[0]).map(function(x){ return n+x; }); }
  function hash(a){ a=(a^61)^(a>>>16); a=a+(a<<3); a=a^(a>>>4); a=Math.imul(a,0x27d4eb2d); a=a^(a>>>15); return (a>>>0)/4294967296; }
  // ---------- MIDI FX-keten (zoals Logic: Scripter, Transposer, Randomizer …) ----------
  var MFX_NL={scripter:'Scripter', transpose:'Transposer', scale:'Toonladder-kwantiser', velocity:'Velocity Processor', random:'Randomizer', length:'Notenlengte', repeat:'Note Repeater', chance:'Kans-poort'};
  var MFX_DEF={scripter:{code:'',vals:{}}, transpose:{semi:0,oct:0}, scale:{mode:'near'}, velocity:{gain:1,off:0,comp:0,fix:0}, random:{pitch:0,range:12,time:0,vel:0}, length:{mult:1,fixed:0}, repeat:{count:2,rate:0.25,decay:0.3,tp:0}, chance:{p:0.75}};
  var SCR={};
  function scrCompile(code){ if(SCR[code]) return SCR[code]; var C={out:[],log:[],vals:{},P:null,cur:null,defs:[],err:null};
    var spbOf=function(){ return 60/((C.P&&C.P.bpm)||120); };
    function Ev(){ } Ev.prototype.send=function(){ C.out.push(this); }; Ev.prototype.sendAfterMilliseconds=function(ms){ var e=this.clone(); e.beatPos+=ms/1000/spbOf(); C.out.push(e); }; Ev.prototype.sendAfterBeats=function(b){ var e=this.clone(); e.beatPos+=b; C.out.push(e); }; Ev.prototype.sendAtBeat=function(b){ var e=this.clone(); e.beatPos=b; C.out.push(e); };
    Ev.prototype.trace=function(){ C.log.push(String(this)); }; Ev.prototype.clone=function(){ var e=new this.constructor(this); return e; }; Ev.prototype.toString=function(){ return '['+this.constructor.name+' pitch:'+this.pitch+' velocity:'+this.velocity+' beatPos:'+(+this.beatPos).toFixed(3)+']'; };
    function NoteOn(e){ this.pitch=60; this.velocity=100; this.channel=1; this.beatPos=1; this.articulationID=0; if(e) for(var k in e) if(Object.prototype.hasOwnProperty.call(e,k)) this[k]=e[k]; } NoteOn.prototype=Object.create(Ev.prototype); NoteOn.prototype.constructor=NoteOn;
    function NoteOff(e){ NoteOn.call(this,e); if(!e) this.velocity=64; } NoteOff.prototype=Object.create(Ev.prototype); NoteOff.prototype.constructor=NoteOff;
    function ControlChange(e){ this.number=1; this.value=0; this.beatPos=1; if(e) for(var k in e) this[k]=e[k]; } ControlChange.prototype=Object.create(Ev.prototype); ControlChange.prototype.constructor=ControlChange;
    var PitchBend=ControlChange, ChannelPressure=ControlChange, PolyPressure=ControlChange, ProgramChange=ControlChange;
    var NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    var api={ Trace:function(x){ C.log.push(String(x)); if(C.log.length>40) C.log.shift(); }, GetParameter:function(n){ var d=typeof n==='number'?C.defs[n]:C.defs.find(function(q){ return q.name===n; }); if(!d) return 0; var v=C.vals[d.name]; return v==null?(d.defaultValue==null?d.minValue||0:d.defaultValue):v; },
      SetParameter:function(n,v){ var d=typeof n==='number'?C.defs[n]:C.defs.find(function(q){ return q.name===n; }); if(d) C.vals[d.name]=v; },
      GetTimingInfo:function(){ var P=C.P||{}, b=C.cur?C.cur.beatPos:1; return {playing:true, tempo:P.bpm||120, meterNumerator:4, meterDenominator:4, blockStartBeat:b, blockEndBeat:b+0.25, cycling:!!(P.loop&&P.loop.on), leftCycleBeat:P.loop?P.loop.start*4+1:1, rightCycleBeat:P.loop?P.loop.end*4+1:17}; },
      MIDI:{noteName:function(p){ return NN[p%12]+(Math.floor(p/12)-2); }, noteNumber:function(n){ var m=/^([A-G]#?)(-?\d)$/.exec(n); return m?NN.indexOf(m[1])+12*(+m[2]+2):-1; }, allNotesOff:function(){}, ccName:function(n){ return 'CC '+n; }, normalizeData:function(v){ return Math.max(0,Math.min(127,Math.round(v))); }, normalizeStatus:function(v){ return v; }, normalizeChannel:function(v){ return Math.max(1,Math.min(16,v)); }} };
    try{ var f=new Function('NoteOn','NoteOff','Event','ControlChange','PitchBend','ChannelPressure','PolyPressure','ProgramChange','Trace','GetParameter','SetParameter','GetTimingInfo','MIDI',
        '"use strict";\n'+code+'\n;return {H:typeof HandleMIDI==="function"?HandleMIDI:null, D:typeof PluginParameters!=="undefined"?PluginParameters:[], PC:typeof ParameterChanged==="function"?ParameterChanged:null, R:typeof Reset==="function"?Reset:null};');
      var r=f(NoteOn,NoteOff,Ev,ControlChange,PitchBend,ChannelPressure,PolyPressure,ProgramChange,api.Trace,api.GetParameter,api.SetParameter,api.GetTimingInfo,api.MIDI);
      C.H=r.H; C.defs=Array.isArray(r.D)?r.D.filter(function(d){ return d&&d.name; }):[]; C.PC=r.PC; if(!C.H) C.err='Geen functie HandleMIDI(event) gevonden. Het script stuurt de noten ongewijzigd door.'; }
    catch(e){ C.err=(e&&e.message)||String(e); }
    C.NoteOn=NoteOn; C.NoteOff=NoteOff; SCR[code]=C; return C; }
  function scrRun(P,fx,notes){ var C=scrCompile(fx.params.code||''); C.P=P; C.vals=fx.params.vals=fx.params.vals||{}; if(!C.H) return notes;
    var out=[]; try{ notes.forEach(function(n){ C.out=[]; var on=new C.NoteOn({pitch:n.n, velocity:n.v, beatPos:n.b+1, channel:1}); C.cur=on; C.H(on); var ons=C.out.filter(function(e){ return e instanceof C.NoteOn && !(e instanceof C.NoteOff) && e.velocity>0; });
        C.out=[]; var off=new C.NoteOff({pitch:n.n, velocity:64, beatPos:n.b+n.d+1, channel:1}); C.cur=off; C.H(off); var offs=C.out.filter(function(e){ return e instanceof C.NoteOff || (e instanceof C.NoteOn && e.velocity===0); });
        ons.forEach(function(e){ var j=-1; for(var i=0;i<offs.length;i++){ if(offs[i].pitch===e.pitch && offs[i].beatPos>e.beatPos-1e-6){ j=i; break; } } var end=j>=0?offs.splice(j,1)[0].beatPos:e.beatPos+n.d;
          var nb=e.beatPos-1; out.push({b:nb, d:Math.max(0.02,end-e.beatPos), n:Math.max(0,Math.min(127,Math.round(e.pitch))), v:Math.max(1,Math.min(127,Math.round(e.velocity))), p:n.p, rt:n.rt}); }); });
      C.err=null; }catch(e){ C.err='Fout in script: '+((e&&e.message)||e); return notes; }
    return out; }
  function scrInfo(code){ var C=scrCompile(code||''); return {err:C.err, defs:C.defs, log:C.log}; }
  function snapScale(P,n,mode){ var iv=(typeof SCALES!=='undefined'&&SCALES[P.scale])?SCALES[P.scale].iv:[0,2,3,5,7,8,10], inS=function(q){ return iv.indexOf(((q-P.key)%12+12)%12)>=0; }; if(inS(n)) return n;
    if(mode==='up'){ for(var u=1;u<12;u++) if(inS(n+u)) return n+u; } if(mode==='down'){ for(var d=1;d<12;d++) if(inS(n-d)) return n-d; }
    for(var k=1;k<12;k++){ if(inS(n-k)) return n-k; if(inS(n+k)) return n+k; } return n; }
  function mfxChain(P,tr,notes){ var list=(tr.mfx&&tr.mfx.list)||[], spb=60/P.bpm;
    list.forEach(function(fx){ if(fx.on===false) return; var q=Object.assign({},MFX_DEF[fx.type],fx.params||{}), o=[];
      var rnd=function(n,salt){ return hash(Math.round(n.b*960)*131+n.n*7+salt*104729+((fx.id||'').length*31)); };
      if(fx.type==='scripter'){ fx.params=fx.params||{code:"",vals:{}}; notes=scrRun(P,fx,notes); return; }
      notes.forEach(function(n){ var m=Object.assign({},n);
        switch(fx.type){
          case 'transpose': m.n+=Math.round(q.semi)+12*Math.round(q.oct); break;
          case 'scale': m.n=snapScale(P,m.n,q.mode); break;
          case 'velocity': m.v=q.fix>0?q.fix:m.v*q.gain+q.off; if(q.comp>0) m.v=m.v+(96-m.v)*q.comp; break;
          case 'random': if(q.pitch>0 && rnd(n,1)<q.pitch) m.n=snapScale(P,m.n+Math.round((rnd(n,2)*2-1)*q.range),'near'); if(q.vel>0) m.v+=(rnd(n,3)*2-1)*q.vel; if(q.time>0) m.b=Math.max(0,m.b+(rnd(n,4)*2-1)*q.time/1000/spb); break;
          case 'length': m.d=q.fixed>0?q.fixed:m.d*q.mult; break;
          case 'chance': m.p=(m.p==null?1:m.p)*q.p; break;
        }
        m.n=Math.max(0,Math.min(127,Math.round(m.n))); m.v=Math.max(1,Math.min(127,Math.round(m.v))); m.d=Math.max(0.02,m.d); o.push(m);
        if(fx.type==='repeat') for(var r=1;r<=Math.round(q.count);r++){ var vv=Math.round(m.v*Math.pow(1-q.decay,r)); if(vv<2) break; o.push(Object.assign({},m,{b:m.b+r*q.rate, d:Math.min(m.d,q.rate*0.9), n:Math.max(0,Math.min(127,m.n+r*Math.round(q.tp))), v:vv})); } });
      notes=o; });
    return notes; }
  function preNotes(P,tr,rg,b0,b1){ var list=(tr.mfx&&tr.mfx.list)||[]; if(!list.some(function(f){ return f.on!==false; })) return regionNotes(rg,b0,b1);
    return mfxChain(P,tr,regionNotes(rg,Math.max(rg.start,b0-8),b1)).filter(function(n){ return n.b>=b0-1e-9 && n.b<b1-1e-9; }).sort(function(a,b){ return a.b-b.b; }); }
  function mfxNotes(P,tr,rg,b0,b1){
    var m=tr.mfx||{}, ch=m.chord&&m.chord.on, ar=m.arp&&m.arp.on;
    var chordify=function(list){ if(!ch) return list; var o=[]; list.forEach(function(n){ chordOf(n.n,m.chord.type||'min',P).forEach(function(q,i){ if(q<=127) o.push(Object.assign({},n,{n:q,v:i?Math.max(1,Math.round(n.v*0.88)):n.v})); }); }); return o; };
    if(!ar) return chordify(preNotes(P,tr,rg,b0,b1));
    var A=m.arp, R=A.rate||0.25, src=chordify(preNotes(P,tr,rg,Math.max(rg.start,b0-32),b1)).filter(function(n){ return n.b+n.d>b0-1e-9; }), out=[];
    for(var s=Math.ceil((b0-rg.start)/R-1e-9)*R+rg.start; s<b1-1e-9; s+=R){ if(s<b0-1e-9) continue;
      var held=src.filter(function(n){ return n.b<=s+1e-6 && n.b+n.d>s+1e-6; }); if(!held.length) continue;
      var ps=[]; held.slice().sort(function(a,b){ return a.n-b.n; }).forEach(function(n){ if(ps.indexOf(n.n)<0) ps.push(n.n); });
      var oc=Math.max(1,A.oct||1), seq=[]; for(var o=0;o<oc;o++) ps.forEach(function(q){ seq.push(q+12*o); });
      if(A.mode==='down') seq.reverse(); else if(A.mode==='updown' && seq.length>2) seq=seq.concat(seq.slice(1,-1).reverse());
      var idx=Math.round((s-rg.start)/R), q=A.mode==='random'?seq[Math.floor(hash(idx*7919+ps.length)*seq.length)]:seq[idx%seq.length];
      out.push({b:s, d:R*(A.gate||0.75), n:Math.min(127,q), v:held[0].v}); }
    return out;
  }
  var LIVE={};
  function regionNotes(rg,b0,b1){
    var out=[], L=rg.loopLen||rg.len, sw=rg.swing||50, ph=rg.phase||0, base=rg.start-ph;
    var kStart=Math.max(0,Math.floor((b0-base)/L)-1), kEnd=Math.floor((b1-base)/L);
    for(var k=kStart;k<=kEnd;k++) rg.notes.forEach(function(n){
      if(n.t>=L) return;
      var t=rg.q?Math.min(L-1e-6,Math.round(n.t/rg.q)*rg.q):n.t; if(sw>50){ var q=t*4; if(Math.abs(q-Math.round(q))<1e-6 && Math.round(q)%2===1) t+=(sw-50)/50*0.25; }
      var b=base+k*L+t; if(b>=b0 && b<b1 && b>=rg.start-1e-9 && b<rg.start+rg.len) out.push({b:b, d:Math.min(n.d, rg.start+rg.len-b), n:Math.max(0,Math.min(127,n.n+(rg.tp||0))), v:Math.max(1,Math.min(127,n.v+(rg.vo||0))), p:n.p, rt:n.rt});
    });
    return out;
  }
  // plan [b0,b1) vanaf ctx-tijd t0. jump=true: ook audio die al loopt starten.
  function scheduleRange(P,g,b0,b1,t0,jump,loopEnd,opts){
    var spb=60/P.bpm, ctx=g.ctx, started=[]; if(opts.buffers) BUFS=opts.buffers;
    P.tracks.forEach(function(tr){
      var tn=g.track(tr);
      scheduleAuto(tr,tn,b0,b1,t0,spb);
      if(tr.sc && tr.sc.on && tr.sc.src){ var src=P.tracks.find(function(x){ return x.id===tr.sc.src; });
        if(src && src!==tr){ var depth=Math.max(0,Math.min(0.95,tr.sc.amount==null?0.6:tr.sc.amount)), rel=tr.sc.rel||0.18, att=0.004;
          triggers(P,src,b0,b1).forEach(function(b){ var t=t0+(b-b0)*spb; tn.duck.gain.setTargetAtTime(1-depth,t,att/2); tn.duck.gain.setTargetAtTime(1,t+0.045,rel/2.2); }); } }
      var regs=LIVE[tr.id]?LIVE[tr.id]:(opts.session?[]:tr.regions);
      regs.forEach(function(rg){
        if(rg.muted) return;
        var end=rg.start+rg.len; if(end<=b0 || rg.start>=b1) return;
        if(tr.type==='bus') return;
        if(tr.type==='audio'){
          var buf=(opts.buffers||BUFS)[rg.bufId]; if(!buf) return;
          var wm=rg.warp||'off', sb=rg.srcBpm||P.bpm, sps=wm==='off'?spb:60/sb, rate=1, useB=buf, fac=1;
          if(wm!=='off' && Math.abs(sb-P.bpm)>0.01){ if(wm==='tempo' && WARPFN){ var wb=WARPFN(rg.bufId,sb/P.bpm); if(wb){ useB=wb; fac=sb/P.bpm; } else rate=P.bpm/sb; } else rate=P.bpm/sb; }
          var st=null;
          if(rg.start>=b0 && rg.start<b1) st=rg.start; else if(jump && rg.start<b0 && end>b0) st=b0;
          if(st===null) return;
          var stopB=loopEnd?Math.min(end,loopEnd):end; if(stopB<=st) return;
          var offO=(rg.offset||0)+(st-rg.start)*sps; if(offO>=buf.duration) return;
          var off=offO*fac; var s=ctx.createBufferSource(); s.buffer=useB; s.playbackRate.value=rate; var gg=ctx.createGain(), G0=rg.gain==null?1:rg.gain; gg.gain.value=G0; s.connect(gg); gg.connect(tn.input);
          var ts=t0+(st-b0)*spb, dur=Math.min(useB.duration-off,(stopB-st)*spb*(rate!==1?rate:1)), fi=rg.fadeIn||0, fo=rg.fadeOut||0, into=(st-rg.start)*spb;
          if(fi>0 && into<fi){ gg.gain.setValueAtTime(G0*into/fi,ts); gg.gain.linearRampToValueAtTime(G0,ts+fi-into); }
          if(fo>0 && stopB>=end-1e-6){ var te=ts+dur/(rate||1), fs=Math.max(ts,te-fo); gg.gain.setValueAtTime(G0,fs); gg.gain.linearRampToValueAtTime(0.0001,te); }
          s.start(ts, off, dur); started.push(s);
        } else {
          if(end<=b0 || rg.start>=b1) return;
          var ns=[]; mfxNotes(P,tr,rg,b0,b1).forEach(function(n){ if(n.p!=null && n.p<1 && Math.random()>n.p) return;
            if(n.rt>1){ var sd=Math.min(n.d,0.25)/n.rt; for(var r2=0;r2<n.rt;r2++) ns.push({b:n.b+r2*sd, d:sd*0.85, n:n.n, v:Math.max(1,Math.round(n.v*(1-r2*0.12)))}); } else ns.push(n); });
          ns.forEach(function(n){
            var t=Math.max(t0,t0+(n.b-b0)*spb+(rg.dlms||0)/1000), dur=Math.max(0.03,n.d*spb);
            if(opts.midiOut && tr.midiOut && tr.midiOut.on){ if(isAudible(P,tr)) opts.midiOut(tr,n.n,n.v,t,dur); return; }
            var ov=null; if(hasMod(tr,'icut')||hasMod(tr,'ires')){ ov={}; if(hasMod(tr,'icut')) ov.cut=modValue(tr,'icut',n.b); if(hasMod(tr,'ires')) ov.res=modValue(tr,'ires',n.b); }
            var vo=playNote(ctx,tn,t,n.n,n.v/127,ov); vo.stop(t+dur);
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
  function loopOn(P){ return P.loop.on && P.loop.end>P.loop.start && !T.recording && !(T.opts&&T.opts.session); }
  function play(P,fromBeat,opts){
    stop(); var g=graph(P); ac.resume();
    BUFS=(opts&&opts.buffers)||BUFS;
    P.tracks.forEach(function(tr){ var n=g.track(tr); MOD_KEYS.forEach(function(k){ autoParam(n,k).cancelScheduledValues(0); }); n.duck.gain.cancelScheduledValues(0); n.duck.gain.value=1; });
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
    if(G && T.P) T.P.tracks.forEach(function(tr){ var n=G.tracks[tr.id]; if(!n) return; n.duck.gain.cancelScheduledValues(0); n.duck.gain.value=1; MOD_KEYS.forEach(function(k){ if(hasMod(tr,k)) autoParam(n,k).cancelScheduledValues(0); }); });
    if(G && T.P) G.apply(T.P,true);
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
  function liveOn(P,tr,n,v){ var g=graph(P); BUFS=P._bufs||BUFS; ac.resume(); g.apply(P); var tn=g.track(tr); liveOff(n); live[n]=playNote(ac,tn,ac.currentTime+0.005,n,v/127); }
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
  var kHist=[];
  function lufsNow(){ if(!G) return null; var d=new Float32Array(G.kmeter.fftSize); G.kmeter.getFloatTimeDomainData(d); var m=0; for(var i=0;i<d.length;i++) m+=d[i]*d[i]; m=m/d.length*2;
    var now=performance.now(); kHist.push([now,m]); while(kHist.length && now-kHist[0][0]>3000) kHist.shift();
    var mom=0,nm=0,st=0; kHist.forEach(function(x){ st+=x[1]; if(now-x[0]<400){ mom+=x[1]; nm++; } });
    var L=function(z){ return z>1e-10?-0.691+10*Math.log10(z):-70; }; return {m:L(mom/(nm||1)), s:L(st/kHist.length)}; }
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
    if(buffers) BUFS=buffers;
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

  return {PRESETS:PRESETS, CATS:CATS, catOf:catOf, KIND_NL:KIND_NL, DRUM_KIND:DRUM_KIND, ctx:ctx, graph:graph, play:play, stop:stop, refresh:refresh, position:position,
    isPlaying:function(){ return T.playing; }, apply:function(P){ if(G) G.apply(P); }, autoAt:autoAt, setBpm:function(b){ if(G) G.setBpm(b); },
    liveOn:liveOn, liveOff:liveOff, preview:preview, inputs:inputs, openInput:openInput, recStart:recStart, recStop:recStop, inputLevel:inputLevel,
    level:level, render:render, wav:wav, spectrum:spectrum, LIVE:LIVE, PLUG_NL:PLUG_NL, PLUG_DEF:PLUG_DEF, MFX_NL:MFX_NL, MFX_DEF:MFX_DEF, scrInfo:scrInfo, mfxNotes:mfxNotes, chordOf:chordOf, setRecording:function(v){ T.recording=v; }, onsets:onsets, stretch:stretch, loudness:loudness, lufsNow:lufsNow, setBuffers:function(b){ BUFS=b||{}; }, setWarp:function(f){ WARPFN=f; }, triggers:triggers, audition:audition, stopAudition:stopAudition, auditioning:function(){ return !!aud; }};
})();
