/* =========================================================
   LIVE SMOKE — the site's one material.
   A WebGL fragment shader (domain-warped noise), lit from behind
   whatever stands in front of it. Every <canvas class="smoke" data-smoke="...">
   gets its own palette; each renders only while it is on screen.
   Procedural (no textures), so it also runs from file://.
   ========================================================= */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  // base · body · accent · vein · light colour · light position (0..1 of the canvas) · light strength · vignette
  const P = {
    hero:   { b: "#050304", c1: "#33083a", c2: "#c7175a", c3: "#ffa83d", L: "#5a0f33", at: [0.5, 0.52], s: 2.0, v: 1 },
    jamun:  { b: "#07030a", c1: "#3a0b4f", c2: "#9a1f86", c3: "#9fe0bd", L: "#4a1166", at: [0.27, 0.52], s: 1.9, v: 1 },
    mango:  { b: "#0b0502", c1: "#5a2304", c2: "#d26a0c", c3: "#ffd27a", L: "#7a3a06", at: [0.27, 0.52], s: 1.9, v: 1 },
    tjamun: { b: "#07030a", c1: "#3a0b4f", c2: "#9a1f86", c3: "#9fe0bd", L: "#4a1166", at: [0.78, 0.6], s: 1.6, v: 0.6 },
    tmango: { b: "#0b0502", c1: "#5a2304", c2: "#d26a0c", c3: "#ffd27a", L: "#7a3a06", at: [0.22, 0.6], s: 1.6, v: 0.6 },
    // story chapters: the smoke changes colour with the chapter on screen
    intro:  { b: "#050304", c1: "#1d0a1a", c2: "#5a1236", c3: "#8a5a2a", L: "#2a0a1e", at: [0.5, 0.5], s: 1.4, v: 1 },
    india:  { b: "#0a0503", c1: "#4a1a06", c2: "#d0601a", c3: "#ffcf6a", L: "#6a2a08", at: [0.7, 0.48], s: 1.9, v: 1 },
    canada: { b: "#03060b", c1: "#0c1f3a", c2: "#3f78b8", c3: "#e6f2ff", L: "#123056", at: [0.7, 0.34], s: 1.9, v: 1 },
    years:  { b: "#05040b", c1: "#1c0f3e", c2: "#6a35c4", c3: "#f6c24d", L: "#24124e", at: [0.7, 0.5], s: 1.8, v: 1 },
    aisle:  { b: "#040404", c1: "#141214", c2: "#3a3438", c3: "#cfc6c0", L: "#1a1719", at: [0.68, 0.72], s: 1.5, v: 1 },
    home:   { b: "#060305", c1: "#3a0828", c2: "#e01f63", c3: "#ffbf4d", L: "#5a0c33", at: [0.68, 0.6], s: 2.1, v: 1 },
    // how it's made: source (grain gold) · distill (cold, clear) · infuse (jamun and mango) · bottle (the label's pink)
    made0:  { b: "#060403", c1: "#2a1805", c2: "#6e4a12", c3: "#d9b46a", L: "#33220a", at: [0.5, 0.52], s: 1.15, v: 1 },
    made1:  { b: "#020509", c1: "#0a1a2a", c2: "#24506e", c3: "#b8d8ee", L: "#0e2638", at: [0.5, 0.52], s: 1.15, v: 1 },
    made2:  { b: "#060308", c1: "#260a32", c2: "#5e1a4c", c3: "#b87a2e", L: "#2a0c36", at: [0.5, 0.52], s: 1.15, v: 1 },
    made3:  { b: "#050204", c1: "#2a061c", c2: "#7e1440", c3: "#c8923a", L: "#380822", at: [0.5, 0.52], s: 1.25, v: 1 },
  };
  for (const k in P) ["b", "c1", "c2", "c3", "L"].forEach((f) => (P[k][f] = hex(P[k][f])));

  const VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
  const FS = `
    precision highp float;
    uniform vec2 r; uniform float t; uniform vec2 m; uniform float lift;
    uniform vec3 B, C1, C2, C3, L; uniform vec2 at; uniform float S, V;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0., a = .5; mat2 R = mat2(.8,.6,-.6,.8);
      for (int i = 0; i < 5; i++){ v += a * n(p); p = R * p * 2.02; a *= .5; } return v; }
    void main(){
      float asp = r.x / r.y;
      vec2 uv = (gl_FragCoord.xy - .5 * r) / r.y;
      vec2 st = uv + m * .06;
      float T = t * .045;
      vec2 q = vec2(fbm(st * 1.3 + vec2(0., T)), fbm(st * 1.3 + vec2(5.2, 1.3) - T));
      vec2 w = vec2(fbm(st * 1.5 + 3.6 * q + vec2(1.7, 9.2) + T * 1.4), fbm(st * 1.5 + 3.6 * q + vec2(8.3, 2.8) - T));
      float f = fbm(st * 1.1 + 3.2 * w + vec2(0., -T * 2.));
      vec3 c = B;
      c = mix(c, C1, smoothstep(.25, .85, f));
      c = mix(c, C2, smoothstep(.5, 1.0, f * length(q)) * .85);
      c = mix(c, C3, smoothstep(.5, .85, w.x * f) * .45);
      vec2 s = uv - (at - .5) * vec2(asp, 1.);
      float back = exp(-dot(s * vec2(1.25, .8), s * vec2(1.25, .8)) * 3.2);
      float core = exp(-dot(s * vec2(2.6, 1.1), s * vec2(2.6, 1.1)) * 5.);
      c *= .34 + back * S * lift;
      c += (L * back * .9 + L * core * 1.4) * lift;
      c *= mix(1., smoothstep(1.35, .15, length(uv * vec2(.85 / max(asp * .56, 1.), 1.15))), V);
      c += (h(gl_FragCoord.xy + t) - .5) * .018;
      gl_FragColor = vec4(c, 1.);
    }`;

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = .5 - e.clientY / innerHeight; });
  window.kgSmoke = { lift: reduce ? 1 : 0 };          // the hero intro raises its backlight (GSAP tweens this)

  const lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  function storyPalette() {
    const scenes = ["india", "canada", "years", "aisle", "home"].map((k) => [k, document.querySelector(".scene--" + k)]);
    let mix = { ...P.intro }, total = 0;
    scenes.forEach(([k, el]) => {
      const o = el ? +getComputedStyle(el).opacity : 0;
      if (o > 0.001) {
        total += o; const w = o / total;            // running weighted blend
        mix = { b: lerp(mix.b, P[k].b, w), c1: lerp(mix.c1, P[k].c1, w), c2: lerp(mix.c2, P[k].c2, w), c3: lerp(mix.c3, P[k].c3, w),
                L: lerp(mix.L, P[k].L, w), at: lerp(mix.at, P[k].at, w), s: mix.s + (P[k].s - mix.s) * w, v: 1 };
      }
    });
    if (total > 0 && total < 1) {                    // fading in from the intro
      const i = P.intro, k = total;
      mix = { b: lerp(i.b, mix.b, k), c1: lerp(i.c1, mix.c1, k), c2: lerp(i.c2, mix.c2, k), c3: lerp(i.c3, mix.c3, k), L: lerp(i.L, mix.L, k), at: lerp(i.at, mix.at, k), s: i.s + (mix.s - i.s) * k, v: 1 };
    }
    return mix;
  }

  function madePalette() {
    const p = Math.max(0, Math.min(3, (window.kgMade && window.kgMade.p) || 0)), k = Math.min(2, Math.floor(p)), t = p - k;
    const a = P["made" + k], b = P["made" + (k + 1)];
    return { b: lerp(a.b, b.b, t), c1: lerp(a.c1, b.c1, t), c2: lerp(a.c2, b.c2, t), c3: lerp(a.c3, b.c3, t), L: lerp(a.L, b.L, t), at: a.at, s: a.s + (b.s - a.s) * t, v: 1 };
  }

  const views = [];
  document.querySelectorAll("canvas.smoke").forEach((canvas) => {
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) { canvas.classList.add("is-fallback"); return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { canvas.classList.add("is-fallback"); return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ["r", "t", "m", "lift", "B", "C1", "C2", "C3", "L", "at", "S", "V"].forEach((k) => (U[k] = gl.getUniformLocation(pr, k)));
    const key = canvas.dataset.smoke || "hero";
    const v = { canvas, gl, U, key, visible: false, seed: Math.random() * 100 };
    new IntersectionObserver((es) => { v.visible = es[0].isIntersecting; }).observe(canvas);
    views.push(v);
  });
  if (!views.length) return;

  const SCALE = 0.45;                                // soft by nature: render small, let CSS scale it up
  const t0 = performance.now();
  function draw(v, now) {
    const { canvas, gl, U } = v;
    const w = Math.max(2, Math.round(canvas.clientWidth * SCALE)), h = Math.max(2, Math.round(canvas.clientHeight * SCALE));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const p = v.key === "story" ? storyPalette() : v.key === "made" ? madePalette() : P[v.key] || P.hero;
    gl.uniform2f(U.r, w, h);
    gl.uniform1f(U.t, (now - t0) / 1000 + 40 + v.seed);
    gl.uniform2f(U.m, mouse.x, mouse.y);
    gl.uniform1f(U.lift, v.key === "hero" ? window.kgSmoke.lift : 1);
    gl.uniform3fv(U.B, p.b); gl.uniform3fv(U.C1, p.c1); gl.uniform3fv(U.C2, p.c2); gl.uniform3fv(U.C3, p.c3); gl.uniform3fv(U.L, p.L);
    gl.uniform2f(U.at, p.at[0], 1 - p.at[1]);
    gl.uniform1f(U.S, p.s); gl.uniform1f(U.V, p.v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    mouse.x += (mouse.tx - mouse.x) * .04; mouse.y += (mouse.ty - mouse.y) * .04;
    views.forEach((v) => v.visible && draw(v, now));
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (reduce) { addEventListener("resize", () => requestAnimationFrame(frame)); addEventListener("scroll", () => requestAnimationFrame(frame), { passive: true }); }
})();
