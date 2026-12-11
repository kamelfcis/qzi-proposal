(() => {
  const KEY = "qzi.splash.seen";
  const HOLD = 2800;
  const OUT = 720;
  const REDUCED_HOLD = 720;
  const REDUCED_OUT = 380;
  const root = document.documentElement;
  const splash = document.getElementById("qziSplash");
  if (!splash) {
    root.classList.remove("qzi-splash-lock");
    return;
  }

  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = () => matchMedia("(max-width:650px), (pointer:coarse)").matches;

  const force = /(?:^|[?&])splash=1(?:&|$)/.test(location.search);
  try {
    if (!force && sessionStorage.getItem(KEY)) {
      teardown(true);
      return;
    }
  } catch (_) {}

  root.classList.add("qzi-splash-lock");
  root.classList.remove("qzi-splash-skip");

  const logo = document.getElementById("qziSplashLogo");
  const stack = document.getElementById("qziSplashStack");
  const foil = splash.querySelector(".qzi-splash-foil");
  const canvas = splash.querySelector(".qzi-splash-fx");
  const skipBtn = document.getElementById("qziSplashSkip");
  const mark = splash.querySelector(".qzi-splash-mark");
  const src = (mark && mark.getAttribute("src")) || "qzi-logo.png";

  let start = 0;
  let raf = 0;
  let leaving = false;
  let dead = false;
  const fx = { ctx: null, dpr: 1, w: 0, h: 0, particles: [], lights: [] };

  buildExtrusion();
  if (!reduced()) setupCanvas();

  const safety = setTimeout(() => dismiss(true), 7000);

  splash.addEventListener("click", onSkip);
  skipBtn && skipBtn.addEventListener("click", onSkip);
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize, { passive: true });

  if (mark && !mark.complete) mark.addEventListener("load", () => {}, { once: true });
  mark && (mark.onerror = () => {
    const brand = document.querySelector(".brand img");
    if (brand && brand.src) mark.src = brand.src;
  });

  start = performance.now();
  raf = requestAnimationFrame(tick);

  function buildExtrusion() {
    if (!stack || reduced()) return;
    stack.replaceChildren();
    const depth = mobile() ? 10 : 18;
    const step = mobile() ? 2.6 : 3.4;
    const frag = document.createDocumentFragment();
    for (let i = depth; i >= 1; i--) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.className = "qzi-splash-layer";
      img.decoding = "async";
      const t = i / depth;
      img.style.transform = `translateZ(${(-i * step).toFixed(2)}px) translateY(${(i * 0.12).toFixed(2)}px)`;
      img.style.filter = `brightness(${(0.22 + t * 0.28).toFixed(3)}) sepia(1) saturate(${(3.4 + t * 1.6).toFixed(2)}) hue-rotate(${(-36 + t * 14).toFixed(1)}deg)`;
      img.style.opacity = String(0.72 + (1 - t) * 0.28);
      frag.appendChild(img);
    }
    stack.appendChild(frag);
  }

  function setupCanvas() {
    if (!canvas) return;
    fx.ctx = canvas.getContext("2d", { alpha: true });
    if (!fx.ctx) return;
    resizeCanvas();
    const count = mobile() ? 18 : 42;
    fx.particles = Array.from({ length: count }, () => spawnParticle(true));
    fx.lights = [
      { x: 0.34, y: 0.3, r: 0.42, a: 0.17, hue: "197,31,53", sp: 0.00021 },
      { x: 0.7, y: 0.64, r: 0.38, a: 0.13, hue: "199,155,114", sp: 0.00017 }
    ];
  }

  function spawnParticle(anywhere) {
    return {
      x: Math.random(),
      y: anywhere ? Math.random() : 1.08,
      r: 0.4 + Math.random() * 1.5,
      vy: -(0.018 + Math.random() * 0.04),
      vx: (Math.random() - 0.5) * 0.022,
      a: 0.12 + Math.random() * 0.38,
      c: Math.random() > 0.7 ? "255,214,186" : Math.random() > 0.45 ? "199,155,114" : "232,120,132"
    };
  }

  function resizeCanvas() {
    if (!canvas || !fx.ctx) return;
    fx.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    fx.w = splash.clientWidth;
    fx.h = splash.clientHeight;
    canvas.width = Math.max(1, Math.floor(fx.w * fx.dpr));
    canvas.height = Math.max(1, Math.floor(fx.h * fx.dpr));
    canvas.style.width = fx.w + "px";
    canvas.style.height = fx.h + "px";
    fx.ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
  }

  function drawFx(now, p) {
    const ctx = fx.ctx;
    if (!ctx || !fx.w) return;
    ctx.clearRect(0, 0, fx.w, fx.h);
    ctx.globalCompositeOperation = "lighter";
    for (const L of fx.lights) {
      const ox = L.x * fx.w + Math.sin(now * L.sp) * fx.w * 0.08;
      const oy = L.y * fx.h + Math.cos(now * L.sp * 0.85) * fx.h * 0.045;
      const rad = L.r * Math.max(fx.w, fx.h);
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad);
      g.addColorStop(0, `rgba(${L.hue},${L.a})`);
      g.addColorStop(1, `rgba(${L.hue},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, fx.w, fx.h);
    }
    const sweepX = (-0.25 + p * 1.45) * fx.w;
    const sg = ctx.createLinearGradient(sweepX, 0, sweepX + fx.w * 0.35, fx.h);
    sg.addColorStop(0, "rgba(255,236,210,0)");
    sg.addColorStop(0.5, "rgba(255,236,210,0.045)");
    sg.addColorStop(1, "rgba(199,155,114,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, fx.w, fx.h);

    for (const pt of fx.particles) {
      pt.y += pt.vy * 0.016 * 60;
      pt.x += pt.vx * 0.016 * 60;
      if (pt.y < -0.04) Object.assign(pt, spawnParticle(false), { y: 1.04 });
      ctx.beginPath();
      ctx.fillStyle = `rgba(${pt.c},${pt.a})`;
      ctx.arc(pt.x * fx.w, pt.y * fx.h, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }
  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function tick(now) {
    if (dead) return;
    const elapsed = now - start;
    const hold = reduced() ? REDUCED_HOLD : HOLD;
    const out = reduced() ? REDUCED_OUT : OUT;

    if (!leaving && elapsed >= hold) {
      leaving = true;
    }

    if (reduced()) {
      const intro = easeOutCubic(Math.min(1, elapsed / 280));
      if (logo) {
        logo.style.opacity = String(intro);
        logo.style.transform = "none";
      }
      if (leaving) {
        const o = Math.min(1, (elapsed - hold) / out);
        splash.style.opacity = String(1 - easeInOut(o));
        if (o >= 1) {
          teardown(false);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
      return;
    }

    const intro = easeOutCubic(Math.min(1, elapsed / 320));
    const drift = elapsed / 1000;
    const rx = 12 + Math.sin(drift * 0.9) * 7;
    const ry = -22 * (1 - intro) + Math.cos(drift * 0.55) * 16;
    const z = 36 + Math.sin(drift * 0.9) * 12;
    const sc = 0.88 + intro * 0.12;
    if (logo) {
      logo.style.opacity = String(intro);
      logo.style.transform = `rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) translateZ(${z.toFixed(2)}px) scale(${sc.toFixed(4)})`;
    }
    if (foil) {
      const foilT = Math.min(1, Math.max(0, (elapsed - 380) / 1800));
      foil.style.setProperty("--qzi-foil", `${(-78 + foilT * 168).toFixed(2)}%`);
    }
    drawFx(now, Math.min(1, elapsed / (hold + out)));

    if (leaving) {
      const o = Math.min(1, (elapsed - hold) / out);
      const e = easeInOut(o);
      splash.style.opacity = String(1 - e);
      if (logo) {
        const s2 = 1 + e * 0.1;
        logo.style.transform = `rotateX(${(rx - e * 4).toFixed(3)}deg) rotateY(${(ry + e * 6).toFixed(3)}deg) translateZ(${(z + e * 40).toFixed(2)}px) scale(${s2.toFixed(4)})`;
      }
      if (o >= 1) {
        teardown(false);
        return;
      }
    }

    raf = requestAnimationFrame(tick);
  }

  function onSkip(e) {
    if (e) e.stopPropagation();
    dismiss(false);
  }

  function onKey(e) {
    if (e.key === "Enter" || e.key === "Escape" || e.key === " ") {
      e.preventDefault();
      dismiss(false);
    }
  }

  function onResize() {
    resizeCanvas();
  }

  function dismiss(immediate) {
    if (leaving && !immediate) return;
    if (dead) return;
    leaving = true;
    if (immediate) {
      teardown(false);
      return;
    }
    start = performance.now() - (reduced() ? REDUCED_HOLD : HOLD);
  }

  function teardown(fromCache) {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    clearTimeout(safety);
    splash.removeEventListener("click", onSkip);
    skipBtn && skipBtn.removeEventListener("click", onSkip);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    try {
      sessionStorage.setItem(KEY, "1");
    } catch (_) {}
    root.classList.remove("qzi-splash-lock");
    root.classList.add("qzi-splash-skip");
    splash.style.pointerEvents = "none";
    if (splash.parentNode) splash.parentNode.removeChild(splash);
    window.scrollTo(0, 0);
  }
})();
