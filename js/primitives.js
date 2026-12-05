/* =========================================================
   Motion primitives, ported to GSAP for a site without React.
   Patterns after Motion Primitives (motion-primitives.com, MIT):
   TextEffect, TextScramble, AnimatedNumber, Tilt + Spotlight,
   BorderTrail (in CSS) and ScrollProgress.
   ========================================================= */
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  if (reduce) return;

  /* ---------- TextEffect: headings arrive word by word, out of a blur ---------- */
  function splitWords(el) {
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement("span");
            w.className = "te-w"; w.textContent = part; frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(el);
    return $$(".te-w", el);
  }
  $$(".big-title, .made__title, .pours__title, .partners__title, .footer__title").forEach((h) => {
    const words = splitWords(h);
    gsap.fromTo(words, { opacity: 0, yPercent: 40, filter: "blur(10px)" }, {
      opacity: 1, yPercent: 0, filter: "blur(0px)", duration: 1, stagger: 0.07, ease: "expo.out", clearProps: "filter",
      scrollTrigger: { trigger: h, start: "top 85%", once: true },
    });
  });

  /* ---------- TextScramble: nav links shuffle into place on hover ---------- */
  const GLYPHS = "KALAGHODAJMUNG";
  $$(".nav__links a").forEach((a) => {
    const text = a.textContent; let raf = 0;
    a.addEventListener("mouseenter", () => {
      cancelAnimationFrame(raf);
      const t0 = performance.now(), dur = 420;
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / dur), done = Math.floor(p * text.length);
        a.textContent = text.split("").map((c, i) => (i < done || c === " " ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join("");
        if (p < 1) raf = requestAnimationFrame(tick); else a.textContent = text;
      };
      raf = requestAnimationFrame(tick);
    });
  });

  /* ---------- AnimatedNumber: 40% and 750 count up when they come into view ---------- */
  $$(".stats dt").forEach((dt) => {
    const m = dt.textContent.match(/^(\d+)(.*)$/); if (!m) return;
    const end = +m[1], suffix = m[2], o = { v: 0 };
    dt.textContent = "0" + suffix;
    // an observer, not ScrollTrigger: these sit on the horizontal flavours track
    const io = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      gsap.to(o, { v: end, duration: 1.6, ease: "power3.out", onUpdate: () => (dt.textContent = Math.round(o.v) + suffix) });
    }, { threshold: 0.6 });
    io.observe(dt);
  });

  /* ---------- Tilt + Spotlight: postcards and the parcel label lean to the pointer, with a light on them ---------- */
  if (fine) {
    $$(".pcard, .ticket").forEach((el) => {
      el.classList.add("has-spot");
      const spot = document.createElement("i"); spot.className = "spot"; spot.setAttribute("aria-hidden", "true"); el.appendChild(spot);
      gsap.set(el, { transformPerspective: 900 });
      const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3.out" });
      const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3.out" });
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        ry((x - 0.5) * 10); rx((0.5 - y) * 8);
        el.style.setProperty("--sx", x * 100 + "%"); el.style.setProperty("--sy", y * 100 + "%");
      });
      el.addEventListener("pointerleave", () => { rx(0); ry(0); });
    });
  }

  /* ---------- ScrollProgress: the letter's journey, inked along the top of the envelope ---------- */
  const bar = document.createElement("div");
  bar.className = "airmail__progress"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => gsap.set(bar, { scaleX: s.progress }) });
})();
