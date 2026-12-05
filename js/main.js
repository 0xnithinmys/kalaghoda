/* =========================================================
   KALAGHODA — cinematic scroll experience
   GSAP + ScrollTrigger + Lenis
   ========================================================= */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Text splitting (keeps <br> and <em>) ---------- */
  function splitChars(el) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((word) => {
            if (!word) return;
            if (/^\s+$/.test(word)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "w";
            [...word].forEach((c) => {
              const s = document.createElement("span");
              s.className = "ch";
              s.textContent = c;
              w.appendChild(s);
            });
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(el);
    return $$(".ch", el);
  }

  function splitWords(el, emWords = []) {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="w${emWords.includes(w) ? " w--em" : ""}">${w}</span>`).join(" ");
    return $$(".w", el);
  }

  const titleChars = splitChars($(".hero__title"));
  const storyWords = splitWords($(".story__title"), ["home."]);

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();

    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href");
        const target = id === "#top" ? 0 : $(id);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target, { duration: 1.6 });
      });
    });
  }

  /* ---------- Nav state ---------- */
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true });

  /* =========================================================
     AGE GATE → INTRO
     ========================================================= */
  const gate = $("#gate");

  function enter(skipGate) {
    try { sessionStorage.setItem("kg-age-ok", "1"); } catch (_) {}
    document.body.classList.remove("is-locked");
    if (lenis) lenis.start();

    if (skipGate || reduce) {
      gate.remove();
      intro(0.15);
      return;
    }
    gsap.timeline({ onComplete: () => gate.remove() })
      .to(".gate__inner, .gate__fine", { opacity: 0, scale: 0.96, duration: 0.45, ease: "power2.in" })
      .set(gate, { pointerEvents: "none" })
      .to(".gate__half--top", { yPercent: -100, duration: 1.2, ease: "expo.inOut" }, ">-0.05")
      .to(".gate__half--bottom", { yPercent: 100, duration: 1.2, ease: "expo.inOut" }, "<");
    intro(0.75);
  }

  $("#gate-yes").addEventListener("click", () => enter(false));
  $("#gate-no").addEventListener("click", () => {
    $(".gate__actions").hidden = true;
    $(".gate__text").hidden = true;
    $("#gate-denied").hidden = false;
  });

  let ageOk = false;
  try { ageOk = sessionStorage.getItem("kg-age-ok") === "1"; } catch (_) {}
  if (ageOk) enter(true);

  function intro(delay) {
    if (reduce) { gsap.set(".nav", { opacity: 1 }); return; }
    const smoke = window.kgSmoke || { lift: 1 };
    gsap.timeline({ delay })
      // a film opening: smoke drifts up out of black, the backlight rises, then the bottle is lit
      .to(".hero__smoke", { opacity: 1, duration: 2.4, ease: "power2.out" }, 0)
      .fromTo(".hero__film video", { opacity: 0 }, { opacity: 1, duration: 2.6, ease: "power2.inOut" }, 0.4)
      .fromTo(smoke, { lift: 0 }, { lift: 1, duration: 3.2, ease: "power2.inOut" }, 0.2)
      .fromTo(".hero__bottle-par",
        { opacity: 0, scale: 1.07, filter: "brightness(0) blur(6px)" },
        { opacity: 1, scale: 1, filter: "brightness(1) blur(0px)", duration: 2.8, ease: "power2.inOut", clearProps: "filter" }, 0.5)
      .fromTo(".nav", { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 1.2, ease: "power3.out" }, 1.8)
      .from(titleChars, { yPercent: 115, duration: 1.3, stagger: 0.014, ease: "expo.out" }, 1.9)
      .fromTo(".hero__side", { opacity: 0 }, { opacity: 1, duration: 1.6, ease: "power2.out" }, 2.2)
      // explicit end values: the magnetic button's cached position must not become its resting place
      .fromTo(".hero__cta > *", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.14, ease: "power3.out" }, 2.2);
  }

  /* ---------- Reduced motion: show final states and stop ---------- */
  if (reduce) {
    $$(".mstep").forEach((s) => s.classList.add("is-on"));
    return;
  }

  /* =========================================================
     HERO — particles (the bubbles from the label)
     ========================================================= */
  (function particles() {
    const canvas = $("#particles");
    if (!canvas || !canvas.offsetParent) return;          // the letter-home hero has no particles
    const ctx = canvas.getContext("2d");
    const colors = ["#e91e63", "#ff2d7a", "#f6c24d", "#9fe0bd", "#3ad6e8"];
    let w, h, dpr, parts = [], running = true;
    const mouse = { x: -999, y: -999 };

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(45, (w * h) / 30000));
      parts = Array.from({ length: count }, () => make(true));
    }
    function make(randomY) {
      return {
        x: Math.random() * w, y: randomY ? Math.random() * h : h + 20,
        r: Math.random() * 3 + 0.8, ring: Math.random() < 0.4,
        c: colors[(Math.random() * colors.length) | 0],
        vy: -(Math.random() * 0.35 + 0.12), ph: Math.random() * Math.PI * 2, tw: Math.random() * 0.02 + 0.005,
      };
    }
    function tick() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.ph += p.tw; p.y += p.vy; p.x += Math.sin(p.ph) * 0.25;
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 120) { p.x += (dx / d) * 1.4; p.y += (dy / d) * 1.4; }
        if (p.y < -20) Object.assign(p, make(false));
        ctx.globalAlpha = 0.3 + Math.abs(Math.sin(p.ph)) * 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.ring ? p.r * 1.8 : p.r, 0, Math.PI * 2);
        if (p.ring) { ctx.strokeStyle = p.c; ctx.lineWidth = 1.2; ctx.stroke(); }
        else { ctx.fillStyle = p.c; ctx.fill(); }
      }
      requestAnimationFrame(tick);
    }
    window.addEventListener("resize", resize);
    $("#hero").addEventListener("mousemove", (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    new IntersectionObserver(([en]) => { const was = running; running = en.isIntersecting; if (running && !was) tick(); }).observe($("#hero"));
    resize(); tick();
  })();

  /* ---------- HERO — mouse parallax ---------- */
  if (fine) {
    const layers = $$("#hero [data-depth]").map((el) => ({
      d: parseFloat(el.dataset.depth),
      x: gsap.quickTo(el, "x", { duration: 1.2, ease: "power3.out" }),
      y: gsap.quickTo(el, "y", { duration: 1.2, ease: "power3.out" }),
    }));
    $("#hero").addEventListener("mousemove", (e) => {
      const mx = e.clientX / innerWidth - 0.5, my = e.clientY / innerHeight - 0.5;
      layers.forEach((l) => { l.x(mx * l.d * 50); l.y(my * l.d * 36); });
    });
  }

  /* ---------- HERO — scroll scene (pinned) ---------- */
  const FLY = matchMedia("(min-width: 861px)").matches;      // the bottle flies between sections on larger screens
  // the bottle stands at 60% of the width (in the middle on phones) and walks to the middle on scroll
  const HERO_BX = () => 0.5;
  // panel films play only while their panel is on screen
  $$(".panel__film").forEach((v) => {
    if (reduce) return;
    new IntersectionObserver(([en]) => { if (en.isIntersecting) { const p = v.play(); if (p) p.catch(() => {}); } else v.pause(); }).observe(v.closest(".panel"));
  });
  // play the hero film only while the hero is on screen
  const heroFilm = $(".hero__film video");
  if (heroFilm) {
    if (reduce) heroFilm.pause();
    else new IntersectionObserver(([en]) => { if (en.isIntersecting) { const p = heroFilm.play(); if (p) p.catch(() => {}); } else heroFilm.pause(); }).observe($("#hero"));
  }
  const heroShift = () => (0.5 - HERO_BX()) * $("#hero").clientWidth;
  const heroTl = gsap.timeline({
    scrollTrigger: { trigger: "#hero", start: "top top", end: "+=140%", scrub: 1, pin: true, invalidateOnRefresh: true },
  })
    .to(".hero__copy", { y: -60, opacity: 0, ease: "none", duration: 0.35 }, 0)
    .to(".hero__cta", { y: -30, opacity: 0, ease: "none", duration: 0.3 }, 0)
    .to(".hero__side", { opacity: 0, ease: "none", duration: 0.25 }, 0)
    .to(".hero__smoke", { opacity: 0.4, scale: 1.12, ease: "none", duration: 1 }, 0)
    // the film hands over to the page bottle, on the same spot, as soon as the scroll begins
    .fromTo(".hero__film", { opacity: 1 }, { opacity: 0, ease: "none", duration: 0.14 }, 0)
    .fromTo(".hero__bottle", { opacity: 0 }, { opacity: 1, ease: "none", duration: 0.1 }, 0)
    .to(".hero__bottle-scroll", { x: heroShift, scale: 0.74, rotation: -6, yPercent: 3, ease: "none", duration: 1 }, 0)
    .to(".hero__reflection", { opacity: 0, ease: "none", duration: 0.6 }, 0)
    .to(".hero__glow", { scale: 1.5, ease: "none", duration: 1 }, 0)
    .fromTo(".hero__duo-left", { xPercent: -70, opacity: 0 }, { xPercent: 0, opacity: 1, ease: "power3.out", duration: 0.45 }, 0.3)
    .fromTo(".hero__duo-right", { xPercent: 70, opacity: 0 }, { xPercent: 0, opacity: 1, ease: "power3.out", duration: 0.45 }, 0.3)
    .to({}, { duration: 0.2 });

  /* =========================================================
     FLAVOURS — horizontal scroll (desktop) / stacked (mobile)
     ========================================================= */
  const mm = gsap.matchMedia();
  let flavHz = null;

  mm.add("(min-width: 761px)", () => {
    const track = $(".flavours__track");
    const dist = () => track.scrollWidth - innerWidth;

    const hz = flavHz = gsap.to(track, {
      x: () => -dist(),
      ease: "none",
      scrollTrigger: {
        trigger: "#flavours", start: "top top", end: () => "+=" + dist(), pin: true, scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => gsap.set(".flavours__progress i", { scaleX: self.progress }),
      },
    });

    gsap.from(".panel--intro > *", {
      y: 80, opacity: 0, stagger: 0.12, duration: 1.2, ease: "expo.out",
      scrollTrigger: { trigger: "#flavours", start: "top 70%" },
    });

    $$(".panel--jamun, .panel--mango").forEach((p) => {
      // a panel with a film lands its bottle early, so the film plays while the panel is in full view
      const film = $(".panel__film", p);
      gsap.fromTo($(".panel__bottle img", p),
        { rotation: 22, yPercent: 30, scale: 0.75 },
        { rotation: 0, yPercent: 0, scale: 1, ease: "none",
          scrollTrigger: { trigger: p, containerAnimation: hz, start: "left right", end: film ? "left 50%" : "left 15%", scrub: true } });
      // once the bottle has settled, it hands over to the film on the same spot
      if (film) gsap.timeline({ scrollTrigger: { trigger: p, containerAnimation: hz, start: "left 50%", end: "left 34%", scrub: true } })
        .fromTo(film, { opacity: 0 }, { opacity: 1, ease: "none" }, 0)
        .fromTo($(".panel__bottle img", p), { opacity: 1 }, { opacity: 0, ease: "none" }, 0);
      gsap.fromTo($(".panel__word", p), { xPercent: -10 }, { xPercent: -60, ease: "none",
        scrollTrigger: { trigger: p, containerAnimation: hz, start: "left right", end: "right left", scrub: true } });
      gsap.fromTo($(".panel__botanical", p), { rotation: -20, yPercent: 20 }, { rotation: 10, yPercent: -20, ease: "none",
        scrollTrigger: { trigger: p, containerAnimation: hz, start: "left right", end: "right left", scrub: true } });
      gsap.fromTo($$(".panel__info > *", p), { x: 120, opacity: 0 }, {
        x: 0, opacity: 1, stagger: 0.07, duration: 1, ease: "expo.out",
        scrollTrigger: { trigger: p, containerAnimation: hz, start: "left 55%", toggleActions: "play none none reverse" },
      });
    });
  });

  mm.add("(max-width: 760px)", () => {
    $$(".panel").forEach((p) => {
      gsap.from($$(".panel__bottle img, .panel__info > *, .panel--intro > *", p), {
        y: 60, opacity: 0, stagger: 0.08, duration: 1, ease: "expo.out",
        scrollTrigger: { trigger: p, start: "top 75%" },
      });
    });
  });

  /* =========================================================
     STORY — a film strip of memories (pinned, scenes dissolve)
     ========================================================= */
  // the films: only the chapter on screen plays, and nothing plays once the story is off screen
  const films = $$(".scene__film");
  let filmOn = -1, storyVisible = false;
  const setFilm = (i) => {
    if (!storyVisible) i = -1;
    if (i === filmOn) return;
    filmOn = i;
    films.forEach((v, k) => { if (k === i) { const p = v.play(); if (p) p.catch(() => {}); } else v.pause(); });
  };
  new IntersectionObserver((es) => { storyVisible = es[0].isIntersecting; setFilm(storyVisible ? Math.max(0, filmOn) : -1); }).observe($(".mem"));

  const scenes = $$(".scene");
  const stripItems = $$(".mem__strip li"), stripFill = $(".mem__fill");
  const STEP = 1.6, START = 1.1;
  const storyTl = gsap.timeline({
    scrollTrigger: { trigger: "#story", start: "top top", end: () => "+=" + innerHeight * 6, pin: true, scrub: 1, invalidateOnRefresh: true },
    onUpdate: () => {   // runs as the scrubbed timeline moves, so the strip matches what's on screen
      // switch halfway through each crossfade
      const idx = gsap.utils.clamp(0, scenes.length - 1, Math.floor((storyTl.time() - START - 0.25) / STEP));
      stripItems.forEach((li, i) => { li.classList.toggle("is-on", i === idx); li.classList.toggle("is-done", i < idx); });
      const fill = gsap.utils.clamp(0, 1, (storyTl.time() - START - 0.25) / (STEP * (scenes.length - 1)));
      if (stripFill) stripFill.style.transform = `scaleX(${fill})`;
      setFilm(idx);
    },
  });

  storyTl
    .to(storyWords, { opacity: 1, stagger: 0.1, duration: 0.3, ease: "none" }, 0)
    .to(".mem__intro", { opacity: 0, y: -40, duration: 0.4, ease: "none" }, START - 0.3)
    ;

  scenes.forEach((s, i) => {
    const t = START + i * STEP;
    storyTl
      // each chapter is wiped up over the last, and its film drifts slowly towards us
      .fromTo(s, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "none" }, t)
      .fromTo(s.querySelector(".scene__art"), { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.65, ease: "power2.inOut" }, t)
      .fromTo(s.querySelector(".scene__film"), { scale: 1.18, yPercent: 4, xPercent: s.classList.contains("scene--home") ? 9 : 0 },
        { scale: 1.03, yPercent: -2, xPercent: s.classList.contains("scene--home") ? 9 : 0, duration: STEP + 0.7, ease: "none" }, t)
      .from(s.querySelectorAll(".scene__text > *"), { y: 46, opacity: 0, stagger: 0.08, duration: 0.45, ease: "power2.out" }, t + 0.15);
    // the window home: its frame is drawn, the view inside rises into it, every layer drifts at its own depth
    const arch = s.querySelector(".arch"), num = s.querySelector(".scene__num");
    if (arch) {
      storyTl
        .fromTo(arch.querySelector(".arch__in"), { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.75, ease: "power2.inOut" }, t + 0.1)
        .fromTo(arch.querySelectorAll("[data-depth]"), { y: (k, el) => +el.dataset.depth * 2.5 }, { y: (k, el) => -el.dataset.depth * 2, duration: STEP + 0.5, ease: "none" }, t);
      const sun = arch.querySelector(".arch__sun");
      if (sun) storyTl.fromTo(sun, { yPercent: 34, scale: 0.9 }, { yPercent: -6, scale: 1, duration: STEP + 0.5, ease: "none" }, t);
    }
    if (num) storyTl
      .fromTo(num, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "none" }, t)
      .fromTo(num, { yPercent: 16 }, { yPercent: -10, duration: STEP + 0.5, ease: "none" }, t);
    const lines = s.querySelectorAll(".draw"), wins = s.querySelectorAll(".win");
    if (lines.length) storyTl.to(lines, { strokeDashoffset: 0, duration: 0.6, stagger: 0.03, ease: "none" }, t);
    if (wins.length) storyTl.from(wins, { opacity: 0, duration: 0.05, stagger: { each: 0.004, from: "random" }, ease: "none" }, t + 0.45);
    if (i < scenes.length - 1) {
      storyTl
        .to(s.querySelector(".scene__text"), { y: -30, opacity: 0, duration: 0.35, ease: "none" }, t + STEP - 0.15)
        .to(s.querySelector(".scene__film"), { opacity: 0.3, duration: 0.6, ease: "none" }, t + STEP)
        .to(s, { autoAlpha: 0, duration: 0.05, ease: "none" }, t + STEP + 0.62);
    }
  });
  // the bottle drops into the empty spot on the shelf
  const homeT = START + (scenes.length - 1) * STEP;
  storyTl
    .fromTo(".shelf__bottle", { yPercent: -22, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.55, ease: "power2.out" }, homeT + 0.2)
    .to({}, { duration: 1 });

  // the windows lean very slightly with the pointer
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const deps = $$(".arch [data-depth]").map((el) => ({ d: +el.dataset.depth, x: gsap.quickTo(el, "x", { duration: 1.4, ease: "power3.out" }) }));
    addEventListener("pointermove", (e) => { const nx = e.clientX / innerWidth - 0.5; deps.forEach((o) => o.x(-nx * o.d * 1.4)); }, { passive: true });
  }

  /* =========================================================
     HOW IT'S MADE — one cloud of particles becomes
     grain → spirit → jamun & mango → the bottle (pinned)
     ========================================================= */
  const madeEl = $("#made");
  const mCanvas = $(".made__canvas");
  const mCtx = mCanvas.getContext("2d");
  const mFinal = $(".made__final");
  const mGlow = $(".made__glow");
  const mSteps = $$(".mstep");
  const mLabels = $$(".mrail__labels li");
  const mRail = $(".mrail__line i");
  const isMobile = () => innerWidth <= 860;
  const N = isMobile() ? 1100 : 2400;

  // ---- shapes, drawn off-screen and sampled into points (u, v, r, g, b) ----
  const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  function sample(w, h, draw, weight) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    draw(x, w, h);
    const d = x.getImageData(0, 0, w, h).data, pts = [];
    for (let y = 0; y < h; y += 2) for (let xx = 0; xx < w; xx += 2) {
      const k = (y * w + xx) * 4, a = d[k + 3];
      if (a < 24) continue;
      const wgt = (a / 255) * (weight ? weight(d[k], d[k + 1], d[k + 2]) : 1);
      if (Math.random() < wgt) pts.push([xx / w, y / h, d[k], d[k + 1], d[k + 2]]);
    }
    for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const out = [];
    for (let i = 0; i < N; i++) out.push(pts[i % pts.length]);
    return { pts: out, aspect: w / h };
  }

  function drawGrain(x, w, h) {            // three stalks of wheat
    const stalks = [[w * 0.3, h * 0.2, -0.32], [w * 0.5, h * 0.08, 0], [w * 0.7, h * 0.22, 0.3]];
    stalks.forEach(([tx, ty, lean]) => {
      x.strokeStyle = "#c98a12"; x.lineWidth = 4;
      x.beginPath(); x.moveTo(w * 0.5, h); x.quadraticCurveTo(w * 0.5 + (tx - w * 0.5) * 0.3, h * 0.6, tx, ty + h * 0.34); x.stroke();
      for (let k = 0; k < 7; k++) {
        const py = ty + k * h * 0.045, px = tx - lean * k * 6;
        [-1, 1].forEach((side) => {
          x.save(); x.translate(px + side * 9, py + 10); x.rotate(lean + side * 0.45);
          const g = x.createLinearGradient(0, -16, 0, 16); g.addColorStop(0, "#ffd77a"); g.addColorStop(1, "#d99a1c");
          x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 8, 16, 0, 0, Math.PI * 2); x.fill();
          x.strokeStyle = "rgba(255,215,122,.8)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -16); x.lineTo(side * 6, -44); x.stroke();
          x.restore();
        });
      }
    });
  }

  function drawDrop(x, w, h) {             // one pure drop of spirit
    const cx = w / 2;
    x.beginPath();
    x.moveTo(cx, h * 0.04);
    x.bezierCurveTo(cx + w * 0.08, h * 0.2, cx + w * 0.4, h * 0.42, cx + w * 0.4, h * 0.64);
    x.arc(cx, h * 0.64, w * 0.4, 0, Math.PI);
    x.bezierCurveTo(cx - w * 0.4, h * 0.42, cx - w * 0.08, h * 0.2, cx, h * 0.04);
    x.closePath();
    const g = x.createRadialGradient(cx - w * 0.1, h * 0.6, 10, cx, h * 0.64, w * 0.42);
    g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(150,205,255,.35)");
    x.fillStyle = g; x.fill();
    x.lineWidth = 7; x.strokeStyle = "#e6f4ff"; x.stroke();
    x.lineWidth = 6; x.strokeStyle = "#ffffff"; x.beginPath(); x.arc(cx, h * 0.64, w * 0.28, Math.PI * 1.05, Math.PI * 1.4); x.stroke();
  }

  function drawFruit(x, w, h) {            // a cluster of jamun beside a Kesari mango
    const leaf = (lx, ly, len, rot) => {
      x.save(); x.translate(lx, ly); x.rotate(rot);
      x.fillStyle = "#7fd4a4"; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0); x.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0); x.fill();
      x.restore();
    };
    // mango
    const mx0 = w * 0.66, my0 = h * 0.56;
    x.beginPath();
    x.moveTo(mx0 - 20, my0 - 150);
    x.bezierCurveTo(mx0 + 110, my0 - 170, mx0 + 150, my0 + 10, mx0 + 90, my0 + 120);
    x.bezierCurveTo(mx0 + 40, my0 + 200, mx0 - 110, my0 + 180, mx0 - 120, my0 + 60);
    x.bezierCurveTo(mx0 - 128, my0 - 30, mx0 - 90, my0 - 140, mx0 - 20, my0 - 150);
    const mg = x.createLinearGradient(mx0 - 120, my0 - 150, mx0 + 120, my0 + 180);
    mg.addColorStop(0, "#ffd54a"); mg.addColorStop(0.55, "#f6a21a"); mg.addColorStop(1, "#ef5a2b");
    x.fillStyle = mg; x.fill();
    x.strokeStyle = "#7a4a12"; x.lineWidth = 6; x.beginPath(); x.moveTo(mx0 - 10, my0 - 150); x.lineTo(mx0 + 4, my0 - 190); x.stroke();
    leaf(mx0 + 4, my0 - 186, 120, -0.35);
    // jamun cluster
    x.strokeStyle = "#6b4a5a"; x.lineWidth = 5; x.beginPath(); x.moveTo(w * 0.3, h * 0.12); x.quadraticCurveTo(w * 0.27, h * 0.3, w * 0.3, h * 0.42); x.stroke();
    leaf(w * 0.3, h * 0.14, 100, Math.PI + 0.5);
    [[0.3, 0.42], [0.22, 0.52], [0.38, 0.53], [0.15, 0.65], [0.3, 0.64], [0.45, 0.66], [0.22, 0.77], [0.38, 0.78], [0.3, 0.89]].forEach(([u, v]) => {
      const cx = w * u, cy = h * v, r = h * 0.072;
      const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, "#ff9cf0"); g.addColorStop(0.45, "#c25ad8"); g.addColorStop(1, "#8a35a8");
      x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, r * 0.88, r, 0, 0, Math.PI * 2); x.fill();
    });
  }

  const mShapes = Promise.all([loadImg("assets/kalaghoda-bottle.webp")])
    .then(([bottle]) => [
      sample(400, 500, drawGrain),
      sample(400, 520, drawDrop),
      sample(600, 440, drawFruit),
      bottleShape(bottle),
    ]);

  // The real bottle photo, sampled for its label colours. When the page is opened
  // straight from a folder (file://) the browser won't let us read image pixels,
  // so fall back to a drawn bottle with a neon label.
  function bottleShape(img) {
    const favourLabel = (r, g, b) => (Math.max(r, g, b) - Math.min(r, g, b) > 60 ? 1 : 0.3);
    if (img) {
      try { return sample(232, 423, (x, w, h) => x.drawImage(img, 0, 0, w, h), favourLabel); } catch (e) { /* blocked: draw it instead */ }
    }
    return sample(232, 423, (x, w, h) => {
      const sx = w / 152, sy = h / 484, P = (px, py) => [(px - 28) * sx, (py - 8) * sy];
      x.beginPath();
      x.moveTo(...P(84, 8)); x.lineTo(...P(116, 8)); x.lineTo(...P(116, 92));
      x.bezierCurveTo(...P(116, 118), ...P(172, 128), ...P(172, 182)); x.lineTo(...P(172, 468));
      x.quadraticCurveTo(...P(172, 492), ...P(148, 492)); x.lineTo(...P(52, 492));
      x.quadraticCurveTo(...P(28, 492), ...P(28, 468)); x.lineTo(...P(28, 182));
      x.bezierCurveTo(...P(28, 128), ...P(84, 118), ...P(84, 92)); x.closePath();
      x.fillStyle = "#241c2a"; x.fill();
      // the label: neon rings and a KALAGHODA band, in the label's own colours
      x.save(); x.beginPath(); x.rect(w * 0.06, h * 0.4, w * 0.88, h * 0.48); x.clip();
      x.fillStyle = "#120c16"; x.fillRect(0, 0, w, h);
      const cols = ["#ff2d7a", "#3ad6e8", "#f6c24d", "#9fe0bd", "#c25ad8"];
      for (let i = 0; i < 26; i++) {
        x.strokeStyle = cols[i % cols.length]; x.lineWidth = 2 + (i % 3);
        x.beginPath(); x.arc(w * (0.12 + ((i * 37) % 76) / 100), h * (0.43 + ((i * 53) % 40) / 100), 4 + (i % 5) * 3, 0, Math.PI * 2); x.stroke();
      }
      x.fillStyle = "#ff2d7a"; x.beginPath(); x.ellipse(w * 0.5, h * 0.6, w * 0.24, h * 0.11, -0.3, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#ff2d7a"; x.fillRect(w * 0.1, h * 0.74, w * 0.8, h * 0.05);
      x.restore();
    }, favourLabel);
  }

  // ---- particle state: stage 0 = scattered dust, 1..4 = the four steps ----
  const ST = 5;
  const PX = Array.from({ length: ST }, () => new Float32Array(N));
  const PY = Array.from({ length: ST }, () => new Float32Array(N));
  const PR = Array.from({ length: ST }, () => new Uint8Array(N));
  const PG = Array.from({ length: ST }, () => new Uint8Array(N));
  const PB = Array.from({ length: ST }, () => new Uint8Array(N));
  const delay = new Float32Array(N), swirl = new Float32Array(N), ang = new Float32Array(N), size = new Float32Array(N), phase = new Float32Array(N);
  const ox = new Float32Array(N), oy = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    delay[i] = Math.random() * 0.3; swirl[i] = 30 + Math.random() * 110; ang[i] = Math.random() * Math.PI * 2;
    size[i] = (isMobile() ? 1.3 : 1.5) + Math.random() * 1.3; phase[i] = Math.random() * 100;
    PR[0][i] = 246; PG[0][i] = 194; PB[0][i] = 77;
  }
  let shapes = null, cw = 0, ch = 0, dpr = 1, madeBottleBox = null;
  const mCalls = $$(".mcall");
  const bloom = document.createElement("canvas"), bCtx = bloom.getContext("2d");
  const mWord = $(".mword"), mWords = $$(".mword span"), mPulse = $(".mpulse");
  mWords.forEach((w) => { w.innerHTML = w.textContent.split("").map((ch, i) => `<i style="--i:${i}">${ch}</i>`).join(""); });
  let mLast = 0;

  function shapeBox(aspect) {
    let cx, cy, h, maxW;
    if (isMobile()) { cx = cw * 0.5; cy = ch * 0.33; h = ch * 0.4; maxW = cw * 0.88; }
    else { cx = cw * 0.5; cy = ch * 0.52; h = ch * 0.62; maxW = cw * 0.38; }
    let w = h * aspect;
    if (w > maxW) { w = maxW; h = w / aspect; }
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  function layoutMade() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    cw = mCanvas.clientWidth; ch = mCanvas.clientHeight;
    mCanvas.width = cw * dpr; mCanvas.height = ch * dpr;
    bloom.width = Math.ceil(cw / 4); bloom.height = Math.ceil(ch / 4);
    for (let i = 0; i < N; i++) { PX[0][i] = Math.random() * cw; PY[0][i] = Math.random() * ch; }
    if (!shapes) return;
    shapes.forEach((s, k) => {
      const b = shapeBox(s.aspect);
      s.pts.forEach((p, i) => {
        PX[k + 1][i] = b.x + p[0] * b.w; PY[k + 1][i] = b.y + p[1] * b.h;
        let r = p[2], g = p[3], bl = p[4];
        if (r + g + bl < 120) { r = 128; g = 112; bl = 146; }       // lift the black glass so its outline reads
        PR[k + 1][i] = r; PG[k + 1][i] = g; PB[k + 1][i] = bl;
      });
      if (k === 0) Object.assign(mPulse.style, { left: b.x + b.w / 2 + "px", top: b.y + b.h / 2 + "px" });
      if (k === 3) {                                                 // the real bottle sits exactly where its particles are
        Object.assign(mFinal.style, { left: b.x + "px", top: b.y + "px", height: b.h + "px", right: "auto", transform: "none" });
        madeBottleBox = b;
      }
    });
    if (FLY) for (let i = 0; i < N; i++) {                         // start as the bottle that flies in
      PX[0][i] = PX[4][i]; PY[0][i] = PY[4][i]; PR[0][i] = PR[4][i]; PG[0][i] = PG[4][i]; PB[0][i] = PB[4][i];
    }
    // callouts: dot on the shape, label in a column on the right
    const col = cw - parseFloat(getComputedStyle(madeEl).paddingRight || 0) - Math.max(24, cw * 0.04) - 200;
    mCalls.forEach((c) => {
      const b = shapeBox(shapes[+c.dataset.stage].aspect);
      const ax = b.x + +c.dataset.u * b.w, ay = b.y + +c.dataset.v * b.h;
      c.style.transform = `translate(${ax}px, ${ay}px)`;
      c.style.setProperty("--len", Math.max(40, col - ax - 18) + "px");
    });
  }

  // ---- scroll drives the morph ----
  const mp = { e: 0, p: 0, fin: 0, h: FLY ? 0 : 1 };
  window.kgMade = mp;                                               // the smoke behind takes its colour from the step
  const madeTl = gsap.timeline({
    scrollTrigger: { trigger: "#made", start: "top top", end: () => "+=" + innerHeight * (FLY ? 5 : 4.2), pin: true, scrub: 1, invalidateOnRefresh: true },
    onUpdate: () => {
      const idx = gsap.utils.clamp(0, 3, Math.round(mp.p));
      mSteps.forEach((s, i) => s.classList.toggle("is-on", i === idx));
      mLabels.forEach((l, i) => l.classList.toggle("is-on", i <= idx));
      mRail.style.transform = `scaleX(${mp.p / 3})`;
      const settled = Math.abs(mp.p - idx) < 0.22;                 // only label a shape once it has formed
      mCalls.forEach((c) => c.classList.toggle("is-on", settled && +c.dataset.stage === idx));
      mWord.classList.toggle("is-live", mp.e > 0.6);
      mWords.forEach((w, i) => w.classList.toggle("is-on", i === idx));
      if (idx !== mLast) {                                           // a ring of light marks each new step
        mLast = idx;
        gsap.fromTo(mPulse, { scale: 0.55, opacity: 0.55 }, { scale: 1.5, opacity: 0, duration: 1.6, ease: "power2.out", overwrite: true });
      }
    },
  });
  if (FLY) madeTl
    .to(mp, { h: 1, duration: 0.35, ease: "none" })                 // the flown-in bottle hands over to its particles
    .to(mp, { e: 1, duration: 1, ease: "none" });                   // …which scatter into grain
  madeTl
    .to({}, { duration: 0.5 })
    .to(mp, { p: 1, duration: 1, ease: "none" }).to({}, { duration: 0.5 })
    .to(mp, { p: 2, duration: 1, ease: "none" }).to({}, { duration: 0.5 })
    .to(mp, { p: 3, duration: 1, ease: "none" })
    .to(mp, { fin: 1, duration: 0.5, ease: "none" })
    .to(mFinal, { opacity: 1, duration: 0.5, ease: "none" }, "<")
    .to({}, { duration: 0.6 });
  // the dust gathers into grain as the section arrives
  if (!FLY) gsap.to(mp, { e: 1, ease: "none", scrollTrigger: { trigger: "#made", start: "top 85%", end: "top top", scrub: true } });

  // ---- the cursor pushes particles aside ----
  let mx = -9999, my = -9999;
  madeEl.addEventListener("pointermove", (e) => { const r = mCanvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
  madeEl.addEventListener("pointerleave", () => { mx = my = -9999; });

  const glowCols = [[246, 194, 77, 0.08], [246, 194, 77, 0.24], [150, 205, 255, 0.22], [233, 30, 99, 0.26], [255, 45, 122, 0.3]];
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let madeOn = false;

  // ---- the films: each step's film wipes in over the last, slowly pushing in; a flare crosses on every change ----
  const mFilms = $$(".mfilm__v"), mLeak = $(".mfilm__leak");
  const smooth = (t) => t * t * (3 - 2 * t);
  let mFilmOn = -1, madeVisible = false;
  new IntersectionObserver((es) => { madeVisible = es[0].isIntersecting; }).observe(madeEl);
  function drawFilms() {
    if (!mFilms.length) return;
    const p = mp.p;
    const rs = mFilms.map((v, k) => (k === 0 ? 1 : smooth(gsap.utils.clamp(0, 1, p - (k - 1)))));
    mFilms.forEach((v, k) => {
      const r = rs[k], covered = rs.slice(k + 1).some((x) => x > 0.999);   // a film fully covered by the next is put away
      v.style.setProperty("--r", r.toFixed(4));
      v.style.visibility = r > 0.001 && !covered ? "visible" : "hidden";
      const push = gsap.utils.clamp(0, 1, (p - (k - 1)) / 2);
      v.style.transform = `${k === 3 ? "translateX(-17%) " : ""}scale(${(1.16 - 0.12 * push).toFixed(4)})`;   // the ink column stands behind the bottle
    });
    mFilms[0].style.opacity = mp.h;                            // the flown-in bottle gives way to the first film
    const f = p % 1, between = p > 0 && p < 3 ? Math.sin(Math.PI * f) : 0;
    mLeak.style.opacity = (between * 0.75).toFixed(3);
    mLeak.style.transform = `translateX(${(-30 + f * 90).toFixed(2)}vw)`;
    const want = madeVisible ? gsap.utils.clamp(0, 3, Math.round(p)) : -1;
    if (want !== mFilmOn) {
      mFilmOn = want;
      mFilms.forEach((v, k) => { if (k === want) { const pr = v.play(); if (pr) pr.catch(() => {}); } else v.pause(); });
    }
  }
  gsap.ticker.add(drawFilms);

  function drawMade(time) {
    if (mFilms.length) return;                                  // the films replaced the particle cloud
    if (!madeOn || !shapes) return;
    const Q = mp.p > 0 ? mp.p + 1 : mp.e;                 // 0..4 across the five states
    const k = Math.min(3, Math.floor(Q)), t = Q - k;
    const ts = time * 0.001;
    mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mCtx.clearRect(0, 0, cw, ch);
    mCtx.globalAlpha = 0.95 * mp.h * (1 - mp.fin * 0.92);
    const R2 = 110 * 110;
    for (let i = 0; i < N; i++) {
      const lt = easeIO(Math.min(1, Math.max(0, (t - delay[i]) / 0.7)));
      const arc = Math.sin(lt * Math.PI) * swirl[i];
      let x = PX[k][i] + (PX[k + 1][i] - PX[k][i]) * lt + Math.cos(ang[i]) * arc + Math.sin(ts * 1.3 + phase[i]) * 1.4;
      let y = PY[k][i] + (PY[k + 1][i] - PY[k][i]) * lt + Math.sin(ang[i]) * arc + Math.cos(ts * 1.1 + phase[i]) * 1.4;
      const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const d = Math.sqrt(d2) || 1, f = (1 - d / 110) * 36; ox[i] += ((dx / d) * f - ox[i]) * 0.2; oy[i] += ((dy / d) * f - oy[i]) * 0.2; }
      else { ox[i] *= 0.9; oy[i] *= 0.9; }
      x += ox[i]; y += oy[i];
      const r = PR[k][i] + (PR[k + 1][i] - PR[k][i]) * lt, g = PG[k][i] + (PG[k + 1][i] - PG[k][i]) * lt, b = PB[k][i] + (PB[k + 1][i] - PB[k][i]) * lt;
      mCtx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      mCtx.fillRect(x, y, size[i], size[i]);
    }
    // bloom: a quarter-size blurred copy, added back as light
    if (bloom.width > 2) {
      bCtx.clearRect(0, 0, bloom.width, bloom.height);
      bCtx.filter = "blur(3px)"; bCtx.drawImage(mCanvas, 0, 0, bloom.width, bloom.height); bCtx.filter = "none";
      mCtx.setTransform(1, 0, 0, 1, 0, 0);
      mCtx.globalCompositeOperation = "lighter"; mCtx.globalAlpha = 0.85;
      mCtx.drawImage(bloom, 0, 0, mCanvas.width, mCanvas.height);
      mCtx.globalCompositeOperation = "source-over"; mCtx.globalAlpha = 1;
    }
    const ga = glowCols[k], gb = glowCols[k + 1];
    mGlow.style.setProperty("--glow", `rgba(${(ga[0] + (gb[0] - ga[0]) * t) | 0},${(ga[1] + (gb[1] - ga[1]) * t) | 0},${(ga[2] + (gb[2] - ga[2]) * t) | 0},${(ga[3] + (gb[3] - ga[3]) * t).toFixed(3)})`);
  }

  mShapes.then((s) => { shapes = s; layoutMade(); });
  layoutMade();
  ScrollTrigger.addEventListener("refresh", layoutMade);
  ScrollTrigger.create({ trigger: "#made", start: "top bottom", end: () => "+=" + innerHeight * 7, onToggle: (self) => { madeOn = self.isActive; } });
  gsap.ticker.add((time) => drawMade(time * 1000));

  /* =========================================================
     THE FLYING BOTTLE (laptop / desktop)
     The hero bottle lifts off, rests beside "Jamun & Mango", takes off
     as the panels slide, lands in the empty spot on the story shelf, then
     flies into How it's made and dissolves into its particles.
     Its position is a function of scroll, so it runs backwards too.
     ========================================================= */
  if (FLY) {
    document.documentElement.classList.add("fly");
    const flyer = document.createElement("img");
    flyer.className = "flyer"; flyer.src = "assets/kalaghoda-bottle.webp"; flyer.alt = ""; flyer.setAttribute("aria-hidden", "true");
    document.body.appendChild(flyer);
    const heroBottle = $(".hero__bottle");
    const heroEl = $("#hero");
    const storyEl = $("#story");
    const shelfBottle = $(".scene--home .shelf__bottle");

    const offsetIn = (el, root) => { let x = 0, y = 0, n = el; while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y }; };
    const lerp = (a, b, t) => a + (b - a) * t;
    const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const out = (t) => 1 - Math.pow(1 - t, 3);

    // the hero bottle exactly as it is on screen right now (follows the hero scroll scene)
    function heroLive() {
      const H = innerHeight, h = H * 0.78, p = gsap.utils.clamp(0, 1, heroTl.time()), hr = heroEl.getBoundingClientRect(), bx = HERO_BX();
      return { cx: hr.left + hr.width * (bx + (0.5 - bx) * p), cy: hr.top + H * 0.52 + h * 0.03 * p, h: h * (1 - 0.26 * p), r: -6 * p, o: 1 };
    }
    let K = null;                                     // keyframes, rebuilt on every refresh
    function buildFlight() {
      const W = innerWidth, H = innerHeight;
      const hs = heroTl.scrollTrigger, fs = flavHz && flavHz.scrollTrigger, ss = storyTl.scrollTrigger, ms = madeTl.scrollTrigger;
      if (!fs || !madeBottleBox) { K = null; return; }
      const storyAt = (t) => ss.start + (t / storyTl.duration()) * (ss.end - ss.start);
      const o = offsetIn(shelfBottle, storyEl);
      const slot = { cx: o.x + shelfBottle.offsetWidth / 2, cy: o.y + shelfBottle.offsetHeight / 2, h: shelfBottle.offsetHeight, r: 0, o: 1 };
      const b = madeBottleBox;
      const made = { cx: b.x + b.w / 2, cy: b.y + b.h / 2, h: b.h, r: 0, o: 1 };
      K = {
        s0: hs.end, s1: fs.start, s2: fs.start + W * 0.6,
        s3: storyAt(homeT - 0.15), s4: storyAt(homeT + 0.75), s5: ss.end, s6: ms.start,
        intro: { cx: W * 0.54, cy: H * 0.54, h: H * 0.64, r: 7, o: 1 },
        gone: { cx: W * 0.18, cy: -H * 0.55, h: H * 0.5, r: -28, o: 1 },
        above: { cx: slot.cx + W * 0.04, cy: -H * 0.6, h: slot.h, r: -16, o: 1 },
        slot, made,
      };
    }
    ScrollTrigger.addEventListener("refresh", buildFlight);

    const mix = (a, b, t) => ({ cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), h: lerp(a.h, b.h, t), r: lerp(a.r, b.r, t), o: lerp(a.o, b.o, t) });
    function stateAt(y) {
      if (!K || y < K.s0) return null;
      const seg = (a, b) => gsap.utils.clamp(0, 1, (y - a) / (b - a));
      if (y < K.s1) {                                   // hero → beside "Jamun & Mango", on an arc
        const t = inOut(seg(K.s0, K.s1)), st = mix(heroLive(), K.intro, t);
        st.cx += Math.sin(t * Math.PI) * innerWidth * 0.1; st.r += Math.sin(t * Math.PI) * 14;
        return st;
      }
      if (y < K.s2) return mix(K.intro, K.gone, inOut(seg(K.s1, K.s2)));   // takes off as the panels slide
      if (y < K.s3) return null;                                           // away while the vodkas and memories play
      if (y < K.s4) return mix(K.above, K.slot, out(seg(K.s3, K.s4)));    // drops onto the shelf
      if (y < K.s5) return K.slot;
      if (y < K.s6) {                                   // lifts off the shelf and flies into How it's made
        const t = inOut(seg(K.s5, K.s6)), st = mix(K.slot, K.made, t);
        st.cx -= Math.sin(t * Math.PI) * innerWidth * 0.16; st.r -= Math.sin(t * Math.PI) * 22;
        return st;
      }
      return { ...K.made, o: 1 - mp.h };               // dissolves into the particles
    }

    let vy = window.scrollY, last = null;
    gsap.ticker.add((time, dt) => {
      vy += (window.scrollY - vy) * (1 - Math.exp(-dt / 140));   // a touch of lag, like the scrubbed scenes
      if (Math.abs(window.scrollY - vy) < 0.5) vy = window.scrollY;
      const st = stateAt(vy);
      heroBottle.style.visibility = st ? "hidden" : "";
      if (!st || st.o <= 0.01) { if (last !== "off") { flyer.style.opacity = 0; last = "off"; } return; }
      last = "on";
      const fh = flyer.offsetHeight || innerHeight * 0.8, fw = flyer.offsetWidth || fh * 0.549, s = st.h / fh;
      flyer.style.opacity = st.o;
      flyer.style.transform = `translate(${st.cx - fw / 2}px, ${st.cy - fh / 2}px) rotate(${st.r}deg) scale(${s})`;
    });
    buildFlight();
  }

  /* =========================================================
     COCKTAILS — jamun scene, then the mango scene slides in (pinned)
     ========================================================= */
  gsap.to(".badge", {
    rotation: 360, ease: "none",
    scrollTrigger: { trigger: "#pours", start: "top bottom", end: "bottom top", scrub: true },
  });
  const pScenes = $$(".pscene");
  const pNav = $$(".pours__nav span");
  const pBar = $(".pours__nav b");

  mm.add("(min-width: 861px)", () => {
    const [jam, man] = pScenes;
    const part = (s, sel) => s.querySelectorAll(sel);
    // the jamun scene arrives as the section scrolls in
    gsap.timeline({ scrollTrigger: { trigger: "#pours", start: "top 75%", end: "top top", scrub: 1 } })
      // (arrival moves the parts; the swap below fades the whole cards, so the two never fight)
      .from(part(jam, ".pscene__art > img"), { yPercent: 18, ease: "power2.out" }, 0)
      .from(part(jam, ".pscene__word"), { yPercent: 40, ease: "power2.out" }, 0)
      .from(part(jam, ".pcard__n, .pcard h3"), { y: 50, opacity: 0, stagger: 0.06, ease: "power2.out" }, 0.1)
      .from(part(jam, ".pcard li"), { x: -16, opacity: 0, stagger: 0.03, ease: "power2.out" }, 0.25);

    gsap.set(man, { autoAlpha: 0 });
    gsap.timeline({
      scrollTrigger: { trigger: "#pours", start: "top top", end: () => "+=" + innerHeight * 2, pin: true, scrub: 1, invalidateOnRefresh: true },
      onUpdate() {
        const p = this.progress();
        pBar.style.transform = `scaleX(${p})`;
        pNav.forEach((s, i) => s.classList.toggle("is-on", i === (p > 0.45 ? 1 : 0)));
      },
    })
      .to({}, { duration: 0.7 })
      .addLabel("swap")
      .to(part(jam, ".pscene__art > img"), { xPercent: -70, rotation: -7, opacity: 0, duration: 0.8, ease: "power2.in" }, "swap")
      .to(part(jam, ".pcard"), { y: -40, opacity: 0, duration: 0.45, stagger: 0.08, ease: "power1.in" }, "swap")
      .to(part(jam, ".pscene__word"), { xPercent: -12, opacity: 0, duration: 0.6 }, "swap")
      .to("#pours", { "--pbg": "#fde6c9", "--pink-ink": "#8a4300", duration: 0.9, ease: "none" }, "swap")
      .set(man, { autoAlpha: 1 }, "swap+=0.45")
      .from(part(man, ".pscene__art > img"), { xPercent: 70, rotation: 7, opacity: 0, duration: 0.8, ease: "power2.out", immediateRender: false }, "swap+=0.45")
      .from(part(man, ".pscene__word"), { yPercent: 20, opacity: 0, duration: 0.6, immediateRender: false }, "swap+=0.55")
      .from(part(man, ".pcard"), { y: 40, opacity: 0, duration: 0.5, stagger: 0.08, immediateRender: false }, "swap+=0.75")
      .from(part(man, ".pcard li"), { x: -16, opacity: 0, duration: 0.3, stagger: 0.03, immediateRender: false }, "swap+=0.95")
      .to({}, { duration: 0.8 });
    return () => gsap.set(man, { clearProps: "all" });
  });

  mm.add("(max-width: 860px)", () => {
    pScenes.forEach((s) => {
      gsap.from(s.querySelectorAll(".pscene__art > img, .pcard"), {
        y: 60, opacity: 0, stagger: 0.12, duration: 1, ease: "expo.out",
        scrollTrigger: { trigger: s, start: "top 75%" },
      });
    });
  });

  /* =========================================================
     VALUES — marquee that reacts to scroll speed and direction
     ========================================================= */
  const mA = gsap.to(".marquee__row--a", { xPercent: -50, repeat: -1, duration: 30, ease: "none" });
  const mB = gsap.fromTo(".marquee__row--b", { xPercent: -50 }, { xPercent: 0, repeat: -1, duration: 34, ease: "none" });
  let boost = 0, speed = 1, dir = 1;
  lenis.on("scroll", (e) => { boost = Math.min(Math.abs(e.velocity), 80); dir = e.direction || dir; });
  gsap.ticker.add(() => {
    speed += (dir * (1 + boost / 6) - speed) * 0.08;
    boost *= 0.92;
    mA.timeScale(speed); mB.timeScale(speed);
  });
  gsap.from(".val", {
    y: 80, opacity: 0, stagger: 0.1, duration: 1.2, ease: "expo.out",
    scrollTrigger: { trigger: ".vals", start: "top 85%" },
  });
  // the open panel follows the scroll; hovering, clicking or tabbing to one opens it instead
  const vals = $$(".val");
  // only a moving mouse takes over (a cursor resting while the page scrolls doesn't)
  let valTouched = 0;
  const openVal = (i) => vals.forEach((v, k) => v.classList.toggle("is-open", k === i));
  vals.forEach((v, i) => {
    v.addEventListener("pointermove", (e) => { if (e.movementX || e.movementY) { valTouched = performance.now(); openVal(i); } });
    v.addEventListener("focus", () => openVal(i));
    v.addEventListener("click", () => { valTouched = performance.now(); openVal(i); });
  });
  const valFree = () => performance.now() - valTouched > 1200;
  mm.add("(min-width: 761px)", () => {
    // the panels hold still while each one gets its turn
    ScrollTrigger.create({
      trigger: ".vals", start: "center 55%", end: () => "+=" + innerHeight * 1.6, pin: true,
      onUpdate: (self) => { if (valFree()) openVal(Math.min(3, Math.floor(self.progress * 4))); },
    });
  });

  /* =========================================================
     PARTNERS + FOOTER
     ========================================================= */
  // the food opens out from a circle as the section arrives
  gsap.timeline({ scrollTrigger: { trigger: "#partners", start: "top bottom", end: "top top", scrub: 1 } })
    .fromTo(".partners__photo", { "--r": "12%" }, { "--r": "96%", ease: "power1.inOut" }, 0)
    .fromTo(".partners__photo img", { scale: 1.3 }, { scale: 1.06, ease: "none" }, 0);
  gsap.from(".partners__head > *", {
    y: 60, opacity: 0, stagger: 0.1, duration: 1.2, ease: "expo.out",
    scrollTrigger: { trigger: "#partners", start: "top 55%" },
  });
  gsap.from(".ticket-wrap", {
    y: 140, rotation: 7, opacity: 0, duration: 1.4, ease: "expo.out",
    scrollTrigger: { trigger: "#partners", start: "top 35%" },
  });
  if (fine) {                                   // the photo drifts a little with the mouse
    const px = gsap.quickTo(".partners__photo img", "x", { duration: 1, ease: "power3.out" });
    const py = gsap.quickTo(".partners__photo img", "y", { duration: 1, ease: "power3.out" });
    $("#partners").addEventListener("mousemove", (e) => { px((e.clientX / innerWidth - 0.5) * -24); py((e.clientY / innerHeight - 0.5) * -16); });
  }
  gsap.from(".fend__head > *", {
    y: 60, opacity: 0, stagger: 0.12, duration: 1.2, ease: "expo.out",
    scrollTrigger: { trigger: ".footer", start: "top 75%" },
  });
  gsap.from(".tcard__txt > *", {
    y: 30, opacity: 0, stagger: 0.06, duration: 1, ease: "power3.out",
    scrollTrigger: { trigger: ".toast", start: "top 80%" },
  });
  mm.add("(min-width: 761px)", () => {
    // the bottles lean in as you scroll; when they touch, a few ornaments burst from the clink
    const bws = $$(".tcard__bw"), sparks = $$(".toast__burst i");
    let clinked = false;
    function clink() {
      gsap.fromTo(".tcard__bw img", { rotation: 0 }, { rotation: (i) => (i ? 4 : -4), duration: 0.1, yoyo: true, repeat: 1, ease: "power2.out", transformOrigin: "50% 100%" });
      sparks.forEach((s, i) => {
        const a = -Math.PI / 2 + (i / (sparks.length - 1) - 0.5) * Math.PI * 1.5, d = 70 + Math.random() * 70;
        gsap.fromTo(s, { x: 0, y: 0, scale: 0.3, opacity: 1 },
          { x: Math.cos(a) * d, y: Math.sin(a) * d, scale: 1, opacity: 0, duration: 0.9 + Math.random() * 0.4, ease: "power3.out" });
      });
    }
    gsap.timeline({
      scrollTrigger: { trigger: ".toast", start: "top 85%", end: "center 58%", scrub: 1 },
      onUpdate() {
        const p = this.progress();
        if (p > 0.98 && !clinked) { clinked = true; clink(); }
        else if (p < 0.6) clinked = false;
      },
    })
      .fromTo(bws[0], { x: () => -innerHeight * 0.12, rotation: -4 }, { x: 0, rotation: 12, ease: "power2.inOut" }, 0)
      .fromTo(bws[1], { x: () => innerHeight * 0.12, rotation: 4 }, { x: 0, rotation: -12, ease: "power2.inOut" }, 0);
    return () => gsap.set(bws, { clearProps: "all" });
  });

  /* =========================================================
     CURSOR + MAGNETIC BUTTONS
     ========================================================= */
  if (fine) {
    const ring = $(".cursor"), dot = $(".cursor-dot"), label = $(".cursor__label");
    const rx = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3.out" });
    const ry = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3.out" });
    const dx = gsap.quickTo(dot, "x", { duration: 0.08 });
    const dy = gsap.quickTo(dot, "y", { duration: 0.08 });
    window.addEventListener("mousemove", (e) => { rx(e.clientX); ry(e.clientY); dx(e.clientX); dy(e.clientY); });
    document.addEventListener("mouseover", (e) => {
      const t = e.target.closest("[data-cursor]");
      ring.classList.toggle("is-hover", !!t);
      label.textContent = t ? t.dataset.cursor : "";
    });

    $$(".magnetic").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
      const my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.35);
        my((e.clientY - r.top - r.height / 2) * 0.35);
      });
      el.addEventListener("mouseleave", () => { mx(0); my(0); });
    });
  }

  /* ---------- Re-measure once everything has loaded ---------- */
  window.addEventListener("load", () => ScrollTrigger.refresh());
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
