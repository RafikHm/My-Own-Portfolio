/* ═══════════════════════════════════════════════════════════
   RAFIK HAMIMI — site runtime
   1. environment      5. depth HUD
   2. preloader        6. Z-factor (Dranchuk–Abou-Kassem)
   3. WebGL journey    7. projects + modal
   4. scroll score     8. contact + chrome
   ═══════════════════════════════════════════════════════════ */
(() => {
'use strict';

/* ── 1. ENVIRONMENT ───────────────────────────────────────── */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse       = window.matchMedia('(hover: none), (pointer: coarse)').matches;
const isMobile     = window.matchMedia('(max-width: 767px)').matches;
const hasGSAP      = typeof window.gsap !== 'undefined';

if (reduceMotion) document.body.classList.add('no-motion');
if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ── 2. PRELOADER ─────────────────────────────────────────────
   Purely a curtain. It does NOT gate initialisation: the page is
   built underneath it so a slow device delays the animation, never
   the site. A hard timeout guarantees it can never trap the page. */
function runPreloader(onDone) {
  const pre   = $('#preloader');
  const bar   = $('.pre-bar span');
  const count = $('.pre-count');
  if (!pre) { onDone(); return; }

  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    pre.remove();
    document.body.classList.add('is-loaded');
    if (hasGSAP) ScrollTrigger.refresh();
    onDone();
  }

  if (reduceMotion || !hasGSAP) { finish(); return; }

  /* If rAF is starved — weak GPU, background tab — bail out and show
     the site rather than sitting behind a stuck curtain. */
  const guard = setTimeout(finish, 4200);

  const state = { v: 0 };
  gsap.to(state, {
    v: 100,
    duration: 1.4,
    ease: 'power2.inOut',
    onUpdate() {
      const n = Math.round(state.v);
      bar.style.width = n + '%';
      count.textContent = String(n).padStart(3, '0');
    },
    onComplete() {
      gsap.to(pre, {
        yPercent: -100,
        duration: 0.95,
        ease: 'expo.inOut',
        onComplete() { clearTimeout(guard); finish(); }
      });
    }
  });
}

/* ── 3. WEBGL JOURNEY ─────────────────────────────────────────
   One fixed full-screen fragment shader carries the whole
   subsurface passage. A single uniform (uProg) moves it
   continuously from strata → reservoir rock → hydrocarbon flow,
   so the three chapters read as one uninterrupted descent.     */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision mediump float;
uniform vec2  uRes;
uniform float uTime;
uniform float uProg;

const vec3 C_VOID   = vec3(0.020, 0.021, 0.025);
const vec3 C_COAL   = vec3(0.072, 0.078, 0.090);
const vec3 C_STONE  = vec3(0.290, 0.276, 0.244);
const vec3 C_SAND   = vec3(0.560, 0.520, 0.450);
const vec3 C_AMBER  = vec3(0.757, 0.522, 0.239);
const vec3 C_GAS    = vec3(0.640, 0.660, 0.670);
const vec3 C_WATER  = vec3(0.230, 0.310, 0.340);
const float PI = 3.14159265;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
vec2  hash2(vec2 p){
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

/* cell edge distance + cell id — the grain structure of the rock */
vec2 voronoi(vec2 x){
  vec2 n = floor(x), f = fract(x);
  vec2 mg = vec2(0.0), mr = vec2(0.0);
  float md = 8.0;
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 r = g + hash2(n + g) - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  float me = 8.0;
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec2 g = mg + vec2(float(i), float(j));
    vec2 r = g + hash2(n + g) - f;
    vec2 diff = r - mr;
    if (dot(diff, diff) > 0.00001)
      me = min(me, dot(0.5 * (mr + r), normalize(diff)));
  }
  return vec2(me, hash(n + mg));
}

/* A. DESCENT ==============================================
   A true perspective shaft. Every pixel is a ray down a
   cylinder, so the walls converge on a vanishing point and the
   camera physically travels: this is what makes it read as
   going underground rather than as scrolling wallpaper. */
vec3 sceneDescent(vec2 uv, float depth){
  float r = max(length(uv), 0.0016);
  float a = atan(uv.y, uv.x);

  float z = 0.34 / r + depth * 26.0;      /* distance along the shaft */
  vec2  wall = vec2(a / PI, z);           /* unrolled cylinder surface */

  /* near the frame edge we see casing close to camera; near the
     centre we are looking far down the hole */
  float near = smoothstep(0.10, 0.62, r);

  /* formation behind the casing */
  float band = floor(z * 0.42);
  float seed = hash(vec2(band, 3.7));
  vec3 rock = mix(C_COAL, C_STONE, pow(seed, 1.35));
  rock = mix(rock, C_SAND * 0.72, smoothstep(0.87, 1.0, seed) * 0.5);
  rock *= 0.62 + fbm(wall * vec2(3.0, 2.4)) * 0.80;          /* bedding */
  rock *= 0.84 + noise(wall * vec2(34.0, 26.0)) * 0.32;      /* grain */

  /* steel casing string */
  vec3 steel = vec3(0.175, 0.185, 0.205);
  steel *= 0.72 + noise(wall * vec2(70.0, 5.0)) * 0.52;      /* brushed metal */
  float collar = smoothstep(0.90, 0.985, fract(z * 0.5));    /* joint collars */
  steel += collar * 0.085;
  steel += smoothstep(0.55, 1.0, noise(vec2(a * 2.4, z * 0.16))) * 0.045;

  vec3 col = mix(rock, steel, near * 0.9);

  /* specular band where the casing curves away from the light */
  float spec = pow(max(0.0, cos(a - 2.1)), 8.0);
  col += spec * near * vec3(0.10, 0.104, 0.113);
  col += collar * near * C_SAND * 0.05;

  /* the hole ahead falls away into black */
  float fog = smoothstep(0.0, 0.40, r);
  col *= fog;

  /* debris rushing up past the lens */
  float m = noise(vec2(a * 7.0, z * 1.8));
  col += smoothstep(0.905, 1.0, m) * 0.22 * fog;

  /* faint warm bounce from the surface, lost as we descend */
  col += C_AMBER * 0.075 * (1.0 - fog) * (1.0 - depth * 0.8);
  col *= mix(1.55, 0.92, clamp(depth, 0.0, 1.0));
  return col;
}

/* B. RESERVOIR ============================================
   Three grain planes at different scales, composited back to
   front with the far ones darkened. The parallax between them
   is what stops it reading flat and makes the pore space feel
   like an actual space. */
vec3 poreLayer(vec2 uv, float scale, float off, float t, out float pore){
  vec2 v = voronoi(uv * scale + off);
  float edge = v.x, seed = v.y;
  pore = 1.0 - smoothstep(0.015, 0.115, edge);

  vec3 grain = mix(C_COAL * 1.45, C_STONE, seed);
  grain *= 0.70 + noise(uv * scale * 22.0) * 0.44;
  grain *= 0.55 + smoothstep(0.0, 0.30, edge) * 0.72;     /* rounded shading */

  /* saturation field — gas rides high, water sits low, oil between */
  float sat  = fbm(uv * 1.9 + vec2(t * 0.018, off));
  float grav = uv.y * 0.55 + 0.5;
  float gas   = smoothstep(0.52, 0.74, sat * 0.6 + grav * 0.55);
  float water = smoothstep(0.60, 0.86, (1.0 - grav) * 0.9 + (1.0 - sat) * 0.35);
  float oil   = (1.0 - gas) * (1.0 - water);

  vec3 fluid = C_AMBER * 0.50 * oil + C_GAS * 0.34 * gas + C_WATER * 0.40 * water;
  fluid *= 0.55 + 0.45 * noise(uv * scale * 3.0 + t * 0.05);

  vec3 col = mix(grain, fluid, pore * 0.94);
  col += (1.0 - smoothstep(0.0, 0.05, edge)) * pore * C_SAND * 0.22;  /* meniscus */
  return col;
}

vec3 sceneReservoir(vec2 uv, float t){
  /* The far plane is an fbm wash rather than a third voronoi: at this
     depth it is out of focus anyway, and it saves 18 cell lookups a
     pixel — the difference between comfortable and janky on weak GPUs. */
  float haze = fbm(uv * 9.0 + 31.0);
  vec3  far  = mix(C_VOID * 1.6, C_COAL * 1.7, haze) * 0.42;
  far += C_AMBER * 0.05 * smoothstep(0.55, 0.95, haze);

  float pm, pn;
  vec3 mid  = poreLayer(uv * 1.28 + vec2(0.12, 0.00), 8.5, 11.0, t, pm);
  vec3 near = poreLayer(uv,                           5.4,  0.0, t, pn);

  mid *= 0.62;                       /* depth attenuation */

  /* composite back to front — near grains occlude what is behind */
  vec3 col = far;
  col = mix(col, mid,  1.0 - pm * 0.55);
  col = mix(col, near, 1.0 - pn * 0.35);

  /* key light from upper left, so grains read as spheres */
  float key = 0.62 + 0.38 * smoothstep(-0.9, 0.9, -uv.x * 0.7 - uv.y);
  col *= key;
  col *= 1.28;
  return col;
}

/* C. FLOW =================================================
   The production chain in a single frame: reservoir rock ->
   pore network -> perforation tunnels -> cased wellbore ->
   hydrocarbons turning upward to surface. Oil and gas get
   different speeds and pulse lengths so the two phases stay
   visually distinguishable. */
vec3 sceneFlow(vec2 uv, float t){
  /* Bore geometry tracks the aspect ratio — uv.x only spans +/-(W/H)/2, so a
     fixed width would swallow a portrait phone whole. It also sits right of
     centre: that keeps formation on both sides of the pipe while leaving the
     left third clear for the copy, so the frame reads rock -> perforations ->
     bore rather than as one wide smear. */
  float halfW = (uRes.x / uRes.y) * 0.5;
  float boreX = halfW * 0.34;
  float bore  = min(0.155, halfW * 0.26);
  float x  = uv.x - boreX;
  float ax = abs(x);

  /* the formation either side of the well */
  vec2 v = voronoi(uv * 6.5);
  float edge = v.x;
  float pore = 1.0 - smoothstep(0.018, 0.125, edge);

  vec3 rock = mix(C_COAL * 1.30, C_STONE * 0.84, v.y);
  rock *= 0.70 + noise(uv * 150.0) * 0.40;
  rock *= 0.56 + smoothstep(0.0, 0.32, edge) * 0.60;

  /* perforation tunnels punched at regular intervals down the string */
  float perfPitch = 0.34;
  float perfY   = abs(fract(uv.y / perfPitch + 0.5) - 0.5) * perfPitch;
  float perfLane = 1.0 - smoothstep(0.012, 0.045, perfY);

  /* drawdown: the pressure sink is local to the well, so the pull falls off
     quickly and the far formation still reads as rock rather than fluid */
  float toBore = ax - bore;
  float drive  = smoothstep(0.42, 0.0, toBore);

  /* phase split — gas takes the widest channels and runs ahead */
  float lane = fbm(uv * 7.5 + vec2(0.0, 1.7));
  float gasW = smoothstep(0.62, 0.82, lane);
  float oilW = smoothstep(0.30, 0.56, lane) * (1.0 - gasW);

  float march     = (-ax) * 6.0 + t;
  float oilPulse  = smoothstep(0.45, 1.0, fract(march * 0.55 + lane * 4.0));
  float gasPulse  = smoothstep(0.62, 1.0, fract(march * 1.05 + lane * 6.0));

  vec3 fm = rock;
  fm = mix(fm, C_AMBER * 0.78, pore * oilW * drive * (0.30 + oilPulse * 0.70));
  fm = mix(fm, C_GAS  * 0.58, pore * gasW * drive * (0.26 + gasPulse * 0.74));

  /* A perforation is a few inches of tunnel, not a channel across the whole
     formation — keep it tight to the casing or it reads as banding. */
  float inPerf = perfLane * smoothstep(0.13, 0.0, toBore);
  fm = mix(fm, C_AMBER * 1.05, inPerf * (0.34 + oilPulse * 0.50));
  fm += C_GAS * inPerf * gasPulse * 0.22;

  /* the cased wellbore */
  float wallT = 0.034;
  float wall  = smoothstep(bore + wallT, bore, ax) - smoothstep(bore, bore - wallT, ax);
  vec3 steel  = vec3(0.30, 0.315, 0.345) * (0.78 + noise(uv * vec2(6.0, 90.0)) * 0.44);
  /* A perforation is an opening, so the wall goes dark there and the
     fluid crossing it supplies the only light. */
  steel = mix(steel, C_VOID * 1.2, perfLane * 0.9);
  steel += C_AMBER * perfLane * (0.30 + oilPulse * 0.45);

  /* fluid column climbing the bore */
  float inside  = smoothstep(bore, bore - 0.012, ax);
  float rise    = uv.y * 3.1 - t * 1.5;
  float colLane = fbm(vec2(x * 7.0, uv.y * 1.1));
  float slug    = smoothstep(0.40, 1.0, fract(rise * 0.50 + colLane * 3.0));
  float gasSlug = smoothstep(0.66, 1.0, fract(rise * 0.92 + colLane * 5.0));

  vec3 column = C_VOID * 1.4;
  column = mix(column, C_AMBER * 0.62, 0.20 + slug * 0.55);
  column = mix(column, C_GAS * 0.50, gasSlug * 0.42);
  /* velocity profile — quicker mid-pipe than at the wall */
  column *= 0.62 + 0.38 * (1.0 - smoothstep(0.0, bore, ax));
  /* and brighter as it climbs */
  column *= 0.80 + 0.42 * smoothstep(-0.9, 0.9, uv.y);

  vec3 col = fm;
  col = mix(col, column, inside);
  col = mix(col, steel, wall * (1.0 - perfLane * 0.55));

  /* a thin specular on the inside face reads as a machined pipe wall */
  float lip = smoothstep(bore - 0.006, bore, ax) - smoothstep(bore, bore + 0.006, ax);
  col += lip * vec3(0.10, 0.104, 0.112) * (1.0 - perfLane * 0.8);

  col += C_AMBER * inPerf * 0.16;          /* pressure sink glow */
  col *= 1.26;
  return col;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float p = uProg;

  float wB = smoothstep(0.30, 0.46, p);
  float wC = smoothstep(0.62, 0.78, p);

  vec3 col = sceneDescent(uv, clamp(p / 0.44, 0.0, 1.0));
  if (wB > 0.001) col = mix(col, sceneReservoir(uv, uTime), wB);
  if (wC > 0.001) col = mix(col, sceneFlow(uv, uTime), wC);

  /* slow breathing exposure so the frame never feels static */
  col *= 0.95 + 0.05 * sin(uTime * 0.35);

  /* vignette + filmic toe */
  float r = length(uv * vec2(0.86, 1.0));
  col *= 1.0 - smoothstep(0.46, 1.28, r) * 0.68;
  col = max(col, vec3(0.0));
  col = col / (col + 0.32) * 1.26;

  gl_FragColor = vec4(col, 1.0);
}
`;

function initJourney() {
  const canvas = $('#journey-canvas');
  const track  = $('#journey-track');
  if (!canvas || !track || reduceMotion) return null;

  const gl = canvas.getContext('webgl', {
    antialias: false, alpha: false, depth: false,
    stencil: false, powerPreference: 'low-power'
  });
  if (!gl) { canvas.remove(); return null; }

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('shader:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { canvas.remove(); return null; }

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return null; }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRes  = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uProg = gl.getUniformLocation(prog, 'uProg');

  /* Render below native resolution — this shader is procedural and
     reads as atmosphere, so the cost is not worth full DPR.        */
  let scale = isMobile ? 0.5 : 0.68;
  let w = 0, h = 0;

  function resize() {
    const nw = Math.max(1, Math.round(window.innerWidth  * scale));
    const nh = Math.max(1, Math.round(window.innerHeight * scale));
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
  }
  resize();

  const state = { progress: 0, live: false };
  let raf = null, t0 = performance.now();

  /* Adaptive quality. A full-screen procedural shader is cheap on a discrete
     GPU and expensive on a weak integrated one, and there is no way to know
     which we are on up front. So measure real frame cost and step the render
     scale down; if it is still not holding up, retire the canvas entirely
     rather than ship a stuttering page. */
  let last = 0, slow = 0, samples = 0;
  const STEPS = [0.5, 0.34];
  let step = -1;

  function degrade() {
    step++;
    if (step < STEPS.length) {
      scale = Math.min(scale, STEPS[step]);
      w = h = 0;
      resize();
      slow = samples = 0;
    } else {
      state.live = false;
      canvas.classList.remove('is-live');
      canvas.remove();
    }
  }

  function frame(now) {
    if (!state.live) { raf = null; return; }

    if (last) {
      const dt = now - last;
      samples++;
      if (dt > 34) slow++;                       /* below ~29fps */
      if (samples >= 90) {
        if (slow / samples > 0.5) degrade();
        else { slow = 0; samples = 0; }
      }
    }
    last = now;

    gl.uniform1f(uTime, (now - t0) / 1000);
    gl.uniform1f(uProg, state.progress);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  /* Only render while the descent is actually on screen. */
  const scrim = $('#scrim');
  const io = new IntersectionObserver(entries => {
    const on = entries[0].isIntersecting;
    state.live = on;
    canvas.classList.toggle('is-live', on);
    if (scrim) scrim.classList.toggle('is-live', on);
    if (on) start();
  }, { rootMargin: '10% 0px' });
  io.observe(track);

  window.addEventListener('resize', () => { resize(); }, { passive: true });

  return state;
}

/* ── 4. SCROLL SCORE ──────────────────────────────────────── */
function buildScore(journey) {
  /* If GSAP never arrived, drop every hidden state so the page still reads. */
  if (!hasGSAP) {
    $$('[data-reveal]').forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; });
    $$('.line > span').forEach(el => { el.style.transform = 'none'; });
    return;
  }

  /* 4a. Reveals — everything with data-reveal rises into place */
  $$('[data-reveal]').forEach(el => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1.05, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true }
    });
  });

  /* 4b. Masked line reveals. The hero is excluded — it has its own intro
     timed to the curtain lifting (see playHeroIntro).
     The CSS start state is translateY(105%); getComputedStyle resolves that
     to a pixel matrix, so GSAP would read it as `y` and animating `yPercent`
     alone would leave the pixel offset behind. fromTo with an explicit y:0
     clears it. */
  $$('.line').forEach(line => {
    if (line.closest('.hero')) return;
    const inner = line.querySelector('span');
    if (!inner) return;
    gsap.fromTo(inner,
      { yPercent: 105, y: 0 },
      {
        yPercent: 0, y: 0, duration: 1.15, ease: 'expo.out',
        scrollTrigger: { trigger: line, start: 'top 95%', once: true }
      });
  });

  /* 4c. Hero — the surface plate drifts as we leave it */
  const heroPlate = $('.surface-plate img');
  if (heroPlate) {
    gsap.fromTo(heroPlate,
      { scale: 1.12, yPercent: 0 },
      {
        scale: 1.0, yPercent: 8, ease: 'none',
        scrollTrigger: { trigger: '#act-surface', start: 'top top', end: 'bottom top', scrub: 0.6 }
      });
  }
  const hero = $('.hero');
  if (hero) {
    gsap.to(hero, {
      yPercent: -14, opacity: 0, ease: 'none',
      scrollTrigger: { trigger: '#act-surface', start: '30% top', end: 'bottom top', scrub: 0.6 }
    });
  }

  /* 4d. The descent drives the shader, the depth HUD and the rail */
  const track = $('#journey-track');
  const rail  = $$('.formation-rail li');
  const depthEl = $('#hud-depth-val');

  if (track) {
    ScrollTrigger.create({
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.5,
      onUpdate(self) {
        const p = self.progress;
        if (journey) journey.progress = p;

        /* depth readout — 0 m at the surface to reservoir top */
        if (depthEl) {
          const d = Math.round(p * 3200 / 10) * 10;
          depthEl.textContent = d.toLocaleString('en-US');
        }
        rail.forEach(li => {
          const at = parseFloat(li.dataset.at);
          li.classList.toggle('is-live', p >= at - 0.12 && p < at + 0.16);
        });
      }
    });
  }

  /* 4e. Plate parallax */
  $$('[data-parallax]').forEach(el => {
    const amt = parseFloat(el.dataset.parallax) || 0.1;
    gsap.fromTo(el, { yPercent: amt * 34 }, {
      yPercent: -amt * 34, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.7 }
    });
  });

  /* 4f. Production plate + process diagram drawing itself */
  const prodPlate = $('.prod-plate img');
  if (prodPlate) {
    gsap.fromTo(prodPlate, { scale: 1.14 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: '#act-production', start: 'top bottom', end: 'bottom top', scrub: 0.8 }
    });
  }

  $$('.fd-line').forEach(path => {
    const len = path.getTotalLength();
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
    gsap.to(path, {
      strokeDashoffset: 0, ease: 'none',
      scrollTrigger: { trigger: '.flow-diagram', start: 'top 85%', end: 'bottom 55%', scrub: 0.6 }
    });
  });
  const box = $('.fd-box');
  if (box) {
    gsap.fromTo(box, { opacity: 0, scale: 0.9, transformOrigin: '50% 50%' }, {
      opacity: 1, scale: 1, duration: 0.7, ease: 'power2.out',
      scrollTrigger: { trigger: '.flow-diagram', start: 'top 70%', once: true }
    });
  }
  gsap.fromTo('.fd-labels text', { opacity: 0 }, {
    opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power1.out',
    scrollTrigger: { trigger: '.flow-diagram', start: 'top 65%', once: true }
  });

  /* 4g. Phase key + flow chain stagger in over the live scene */
  $$('.phase-key li, .fk-chain li').forEach(li => {
    gsap.from(li, {
      opacity: 0, x: -14, duration: 0.7, ease: 'power2.out',
      scrollTrigger: { trigger: li, start: 'top 92%', once: true }
    });
  });

  /* 4h. Petrophysical counters */
  $$('[data-count]').forEach(el => {
    const target = parseFloat(el.dataset.count);
    const obj = { v: 0 };
    gsap.to(obj, {
      v: target, duration: 1.6, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      onUpdate() { el.textContent = Math.round(obj.v); }
    });
  });

  /* 4i. Skills rows stagger in */
  $$('.skill-col').forEach(col => {
    gsap.from(col.querySelectorAll('li'), {
      opacity: 0, y: 16, duration: 0.7, stagger: 0.06, ease: 'power2.out',
      scrollTrigger: { trigger: col, start: 'top 82%', once: true }
    });
  });
}

/* ── 4j. HERO INTRO ───────────────────────────────────────────
   Plays once the curtain is off, so the signature drawing itself in
   is the first thing seen rather than something that happened behind
   a loading screen. */
function playHeroIntro() {
  const mark = $('.hero-mark');
  const line = $('.hero-name .line > span');
  const disc = $('.hero-discipline');
  const stmt = $('.hero-statement');
  const foot = $('.hero-foot');

  if (!hasGSAP || reduceMotion) {
    [mark, disc, stmt, foot].forEach(el => el && gsap.set && gsap.set(el, { clearProps: 'all' }));
    if (line) line.style.transform = 'none';
    return;
  }

  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.fromTo(mark, { opacity: 0, y: 26, scale: 0.94 },
                  { opacity: 1, y: 0, scale: 1, duration: 1.5 })
    .fromTo(line, { yPercent: 105, y: 0 },
                  { yPercent: 0, y: 0, duration: 1.2 }, '-=1.05')
    .fromTo(disc, { opacity: 0, y: 14 },
                  { opacity: 1, y: 0, duration: 1.0 }, '-=0.85')
    .fromTo(stmt, { opacity: 0, y: 14 },
                  { opacity: 1, y: 0, duration: 1.0 }, '-=0.85')
    .fromTo(foot, { opacity: 0 },
                  { opacity: 1, duration: 1.1 }, '-=0.8');
}

/* ── 5. DEPTH HUD + ACT TRACKING ──────────────────────────── */
function initHUD() {
  const hud   = $('#hud');
  const idxEl = $('#hud-index');
  const nmEl  = $('#hud-name');
  if (!hud || !hasGSAP) return;

  $$('.act').forEach(act => {
    ScrollTrigger.create({
      trigger: act,
      start: 'top 55%',
      end: 'bottom 55%',
      onToggle(self) {
        if (!self.isActive) return;
        idxEl.textContent = act.dataset.act;
        nmEl.textContent  = act.dataset.actName;
      }
    });
  });

  /* The depth readout belongs to the descent. Showing it over the projects or
     contact sections was both meaningless and a collision with their copy. */
  const track = $('#journey-track');
  if (track) {
    ScrollTrigger.create({
      trigger: track,
      start: 'top 70%',
      end: 'bottom 40%',
      onToggle: self => hud.classList.toggle('is-on', self.isActive)
    });
  }
}

/* ── 6. Z-FACTOR — Dranchuk–Abou-Kassem ───────────────────────
   The real correlation behind the calculator, solved live so the
   chart is the project's actual mathematics rather than a picture
   of it.                                                        */
const DAK = [0.3265, -1.0700, -0.5339, 0.01569, -0.05165,
             0.5475, -0.7361, 0.1844, 0.1056, 0.6134, 0.7210];

function zFactor(ppr, tpr) {
  if (ppr <= 0) return 1;
  const [A1,A2,A3,A4,A5,A6,A7,A8,A9,A10,A11] = DAK;
  const t2 = tpr * tpr, t3 = t2 * tpr, t4 = t3 * tpr, t5 = t4 * tpr;
  const c1 = A1 + A2/tpr + A3/t3 + A4/t4 + A5/t5;
  const c2 = A6 + A7/tpr + A8/t2;
  const c3 = A9 * (A7/tpr + A8/t2);

  /* residual of the implicit form: reduced density depends on Z, and Z on it */
  const F = z => {
    const rr = 0.27 * ppr / (z * tpr), rr2 = rr * rr;
    return 1 + c1*rr + c2*rr2 - c3*rr2*rr2*rr
         + A10 * (1 + A11*rr2) * (rr2/t3) * Math.exp(-A11*rr2) - z;
  };

  /* Bisection rather than fixed-point iteration: near the critical region
     (Tpr → 1) the fixed point oscillates instead of converging, which showed
     up as spikes in the plotted curves. F is positive at the low bracket and
     negative at the high one, so bisection always lands on the root. */
  let lo = 0.05, hi = 3.0, flo = F(lo);
  if (!isFinite(flo)) return 1;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi), fm = F(mid);
    if (flo * fm <= 0) hi = mid;
    else { lo = mid; flo = fm; }
  }
  return 0.5 * (lo + hi);
}

function initZChart() {
  const cv = $('#z-canvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const slider = $('#z-slider');
  const outT = $('#z-tpr'), outP = $('#z-ppr'), outZ = $('#z-val');

  const PPR_MAX = 15, Z_MIN = 0.2, Z_MAX = 1.35, STEPS = 240;
  const FAMILY = [1.05, 1.1, 1.2, 1.3, 1.5, 1.7, 2.0, 2.4, 3.0];
  const curveCache = new Map();

  let tpr = parseFloat(slider.value);
  let ppr = 3.0;
  let hover = false;

  const css = getComputedStyle(document.documentElement);
  const col = n => css.getPropertyValue(n).trim();

  function size() {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width  = Math.max(1, Math.round(r.width  * dpr));
    cv.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return r;
  }

  function draw() {
    const r = size();
    const W = r.width, H = r.height;
    const m = { l: 46, r: 14, t: 14, b: 32 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;

    const X = v => m.l + (v / PPR_MAX) * pw;
    const Y = v => m.t + (1 - (v - Z_MIN) / (Z_MAX - Z_MIN)) * ph;

    ctx.clearRect(0, 0, W, H);

    /* grid */
    ctx.lineWidth = 1;
    ctx.strokeStyle = col('--charcoal');
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = col('--dim');

    for (let v = 0; v <= PPR_MAX; v += 3) {
      ctx.beginPath(); ctx.moveTo(X(v), m.t); ctx.lineTo(X(v), m.t + ph); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(v.toFixed(0), X(v), m.t + ph + 8);
    }
    for (let v = 0.2; v <= Z_MAX + 0.001; v += 0.2) {
      ctx.beginPath(); ctx.moveTo(m.l, Y(v)); ctx.lineTo(m.l + pw, Y(v)); ctx.stroke();
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(v.toFixed(1), m.l - 8, Y(v));
    }

    /* axis titles */
    ctx.fillStyle = col('--ash');
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('PSEUDO-REDUCED PRESSURE  Ppr', m.l + pw / 2, m.t + ph + 20);
    ctx.save();
    ctx.translate(11, m.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'top';
    ctx.fillText('Z', 0, 0);
    ctx.restore();

    /* Curves are expensive (a bisection per sample), so solve each one once
       and keep it. Only a changed Tpr invalidates anything. */
    const curve = (T, style, width) => {
      let pts = curveCache.get(T);
      if (!pts) {
        pts = new Float64Array(STEPS + 1);
        for (let i = 0; i <= STEPS; i++) {
          const p = 0.2 + (PPR_MAX - 0.2) * (i / STEPS);
          pts[i] = clamp(zFactor(p, T), Z_MIN, Z_MAX);
        }
        curveCache.set(T, pts);
      }
      ctx.beginPath();
      for (let i = 0; i <= STEPS; i++) {
        const p = 0.2 + (PPR_MAX - 0.2) * (i / STEPS);
        const x = X(p), y = Y(pts[i]);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke();
    };

    FAMILY.forEach(T => curve(T, col('--slate'), 1));
    curve(tpr, col('--amber'), 1.8);

    /* the live point */
    const z = zFactor(ppr, tpr);
    const zc = clamp(z, Z_MIN, Z_MAX);
    ctx.strokeStyle = col('--steel');
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(m.l, Y(zc)); ctx.lineTo(X(ppr), Y(zc));
    ctx.moveTo(X(ppr), m.t + ph); ctx.lineTo(X(ppr), Y(zc));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(X(ppr), Y(zc), 4, 0, Math.PI * 2);
    ctx.fillStyle = col('--amber');
    ctx.fill();

    outT.textContent = tpr.toFixed(2);
    outP.textContent = ppr.toFixed(2);
    outZ.textContent = z.toFixed(3);
  }

  slider.addEventListener('input', () => { tpr = parseFloat(slider.value); draw(); });

  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    const m = { l: 46, r: 14 };
    const pw = r.width - m.l - m.r;
    ppr = clamp(((e.clientX - r.left - m.l) / pw) * PPR_MAX, 0.2, PPR_MAX);
    hover = true;
    draw();
  });
  cv.addEventListener('pointerleave', () => { if (hover) { ppr = 3.0; hover = false; draw(); } });

  window.addEventListener('resize', draw, { passive: true });

  /* Draw once it is actually approaching the viewport. */
  const io = new IntersectionObserver((es, obs) => {
    if (es[0].isIntersecting) { draw(); obs.disconnect(); }
  }, { rootMargin: '200px' });
  io.observe(cv);
}

/* ── 7. PROJECTS + MODAL ──────────────────────────────────── */
const PROJECTS = {
  zfactor: {
    tag: 'Desktop Engineering · Python',
    title: 'Z-Factor Calculator',
    desc: 'A desktop application that calculates the gas compressibility factor (Z) from gas composition, pressure and temperature — the correction that separates ideal-gas arithmetic from real reservoir behaviour.',
    img: 'assets/img/Z.webp',
    tech: ['Python', 'NumPy', 'Matplotlib']
  },
  portfolio: {
    tag: 'Frontend Design',
    title: 'Personal Portfolio',
    desc: 'A design study on integrating engineering aesthetics into modern web experiences.',
    img: 'assets/img/Portfolio.webp',
    tech: ['CSS', 'GSAP', 'JavaScript']
  },
  luma: {
    tag: 'Upcoming',
    title: 'Luma AI',
    desc: 'In development.',
    img: null,
    tech: []
  },
  xios: {
    tag: 'Upcoming',
    title: 'Xios',
    desc: 'In development.',
    img: null,
    tech: []
  }
};

function initModal() {
  const modal = $('#modal');
  if (!modal) return;
  let lastFocus = null;

  function open(key) {
    const p = PROJECTS[key];
    if (!p) return;
    lastFocus = document.activeElement;
    $('#modal-tag').textContent   = p.tag;
    $('#modal-title').textContent = p.title;
    $('#modal-desc').textContent  = p.desc;
    /* Upcoming work has no screenshot and no stack to claim yet, so the
       visual pane falls back to a name plate. Both nodes stay in the DOM and
       CSS picks between them — rewriting innerHTML here destroyed #modal-img,
       so the second such project opened onto a null reference. */
    const visual = $('.modal-visual');
    const img = $('#modal-img');
    const ph  = $('#modal-ph');
    if (p.img) {
      img.src = p.img;
      img.alt = p.title + ' screenshot';
      ph.textContent = '';
      visual.classList.remove('is-empty');
    } else {
      img.removeAttribute('src');
      img.alt = '';
      ph.textContent = p.title.toUpperCase();
      visual.classList.add('is-empty');
    }
    $('#modal-tech').innerHTML = p.tech.map(t => `<li>${t}</li>`).join('');

    modal.hidden = false;
    document.body.classList.add('is-locked');
    if (hasGSAP) {
      gsap.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: 0.3 });
      gsap.fromTo('.modal-panel', { y: 22, scale: 0.985 },
        { y: 0, scale: 1, duration: 0.55, ease: 'expo.out' });
    }
    $('.modal-close').focus();
  }

  function close() {
    const done = () => {
      modal.hidden = true;
      document.body.classList.remove('is-locked');
      if (lastFocus) lastFocus.focus();
    };
    if (hasGSAP) gsap.to(modal, { opacity: 0, duration: 0.22, onComplete: done });
    else done();
  }

  $$('.project-card').forEach(card => {
    const key = card.dataset.project;
    card.addEventListener('click', () => open(key));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(key); }
    });
  });

  $$('[data-close]', modal).forEach(el => el.addEventListener('click', close));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modal.hidden) close();
  });
}

/* ── 8. CONTACT + CHROME ──────────────────────────────────── */

/* No backend is attached to this site. Rather than pretend a message
   was sent, the form composes a real email. Drop a Formspree (or
   similar) endpoint in ENDPOINT below to post it instead.          */
const ENDPOINT = '';

function initForm() {
  const form = $('#contact-form');
  if (!form) return;
  const status = $('#cf-status');

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const fields = $$('.field', form);
    let missing = 0, badEmail = false;

    fields.forEach(f => {
      const input = f.querySelector('input, textarea');
      const empty = !input.value.trim();
      const malformed = !empty && input.type === 'email' &&
                        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value);
      f.classList.toggle('is-bad', empty || malformed);
      if (empty) missing++;
      if (malformed) badEmail = true;
    });

    if (missing || badEmail) {
      status.textContent = missing
        ? 'Please complete every field.'
        : 'That email address does not look right.';
      return;
    }

    const name = $('#cf-name').value.trim();
    const email = $('#cf-email').value.trim();
    const message = $('#cf-message').value.trim();

    if (ENDPOINT) {
      status.textContent = 'Sending…';
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
          body: new FormData(form)
        });
        status.textContent = res.ok ? 'Message sent — thank you.' : 'Something went wrong. Try email instead.';
        if (res.ok) form.reset();
      } catch {
        status.textContent = 'Network error. Try email instead.';
      }
      return;
    }

    const subject = encodeURIComponent(`Portfolio enquiry — ${name}`);
    const body = encodeURIComponent(`${message}\n\n—\n${name}\n${email}`);
    window.location.href = `mailto:lsifer795@gmail.com?subject=${subject}&body=${body}`;
    status.textContent = 'Opening your mail app…';
  });
}

function initChrome() {
  /* year */
  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();

  /* nav background once we leave the hero */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 40);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* mobile menu */
  const toggle = $('#nav-toggle');
  const menu = $('#mobile-menu');
  if (toggle && menu) {
    const setOpen = open => {
      toggle.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('is-locked', open);
    };
    toggle.addEventListener('click', () =>
      setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    $$('a', menu).forEach(a => a.addEventListener('click', () => setOpen(false)));
  }

  /* anchor scrolling */
  $$('[data-scroll]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (!id || !id.startsWith('#')) return;
      const target = id === '#top' ? document.body : $(id);
      if (!target) return;
      e.preventDefault();
      window.scrollTo({
        top: id === '#top' ? 0 : target.getBoundingClientRect().top + window.scrollY,
        behavior: reduceMotion ? 'auto' : 'smooth'
      });
    });
  });

  /* cursor */
  const cursor = $('#cursor');
  if (cursor && !coarse && hasGSAP) {
    const dot = { x: innerWidth / 2, y: innerHeight / 2 };
    window.addEventListener('pointermove', e => {
      cursor.classList.add('is-on');
      gsap.to(cursor, { x: e.clientX, y: e.clientY, duration: 0.35, ease: 'power3.out', overwrite: true });
    }, { passive: true });

    $$('a, button, .project-card, input, textarea, #z-slider').forEach(el => {
      el.addEventListener('pointerenter', () => cursor.classList.add('is-hot'));
      el.addEventListener('pointerleave', () => cursor.classList.remove('is-hot'));
    });
  }
}

/* ── BOOT ─────────────────────────────────────────────────── */
function boot() {
  const journey = initJourney();
  buildScore(journey);
  initHUD();
  initZChart();
  initModal();
  initForm();
  initChrome();
  if (hasGSAP) ScrollTrigger.refresh();
}

/* Mark everything that should rise on scroll before first paint. */
[
  '.chapter-copy > *', '.phase-key', '.flow-key',
  '.petro-data', '.prod-copy > *', '.pivot-body', '.rafik-portrait',
  '.rafik-copy > *', '.section-head > *', '.feature-visual', '.feature-copy > *',
  '.project-card', '.skill-col', '.contact-lead > *', '.contact-form',
  '.darcy', '.flow-diagram'
].forEach(sel => $$(sel).forEach(el => {
  if (!el.closest('.line')) el.setAttribute('data-reveal', '');
}));

function start() {
  boot();                    /* the site is live underneath ... */
  runPreloader(playHeroIntro); /* ... while the curtain lifts over it */
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}

})();
