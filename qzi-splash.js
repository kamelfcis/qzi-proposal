(() => {
  const KEY = "qzi.splash.seen";
  const HOLD = 2700;
  const OUT = 800;
  const REDUCED_HOLD = 720;
  const REDUCED_OUT = 380;
  const root = document.documentElement;
  const body = document.body;
  const splash = document.getElementById("qziSplash");
  if (!splash) {
    restoreDocument();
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
  root.style.overflow = "hidden";
  body.style.overflow = "hidden";

  const logo = document.getElementById("qziSplashLogo");
  const stack = document.getElementById("qziSplashStack");
  const foil = splash.querySelector(".qzi-splash-foil");
  const face = splash.querySelector(".qzi-splash-face");
  const canvas = splash.querySelector(".qzi-splash-fx");
  const skipBtn = document.getElementById("qziSplashSkip");
  const mark = splash.querySelector(".qzi-splash-mark");
  let src = (mark && mark.getAttribute("src")) || "qzi-logo.png";

  let start = 0;
  let raf = 0;
  let leaving = false;
  let dead = false;
  let started = false;
  const fx = { ctx: null, dpr: 1, w: 0, h: 0, particles: [], lights: [] };

  splash.addEventListener("click", onSkip);
  skipBtn && skipBtn.addEventListener("click", onSkip);
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("wheel", preventScroll, { passive: false });
  window.addEventListener("touchmove", preventScroll, { passive: false });

  const safety = setTimeout(() => dismiss(true), 7200);

  if (mark && !mark.complete) mark.addEventListener("load", onMarkReady, { once: true });
  else onMarkReady();
  setTimeout(() => { if (!started) onMarkReady(); }, 480);

  mark && (mark.onerror = () => {
    const brand = document.querySelector(".brand img");
    if (brand && brand.src) {
      mark.src = brand.src;
      src = brand.src;
      onMarkReady();
    } else if (!started) begin();
  });

  function onMarkReady() {
    if (started) return;
    if (mark && mark.naturalWidth) {
      const clean = knockoutBlack(mark);
      if (clean && clean !== src) {
        src = clean;
        mark.src = clean;
        if (face) face.style.setProperty("--qzi-logo-mask", `url("${clean}")`);
        splash.style.setProperty("--qzi-logo-mask", `url("${clean}")`);
      }
    }
    begin();
  }

  function begin() {
    if (started || dead) return;
    started = true;
    buildExtrusion();
    if (!reduced()) setupCanvas();
    start = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function knockoutBlack(img) {
    try {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) return img.src;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return img.src;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, w, h);
      const d = imageData.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
        const max = Math.max(r, g, b);
        if (max < 20) d[i + 3] = 0;
        else if (max < 46) d[i + 3] = Math.round(a * ((max - 20) / 26));
      }
      ctx.putImageData(imageData, 0, 0);
      return c.toDataURL("image/png");
    } catch (_) {
      return img.src;
    }
  }

  function buildExtrusion() {
    if (!stack || reduced()) return;
    stack.replaceChildren();
    const depth = mobile() ? 6 : 9;
    const step = mobile() ? 0.85 : 1.05;
    const frag = document.createDocumentFragment();
    for (let i = depth; i >= 1; i--) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.className = "qzi-splash-layer";
      img.decoding = "async";
      img.draggable = false;
      const t = i / depth;
      img.style.transform = `translateZ(${(-i * step).toFixed(2)}px) translateY(${(i * 0.06).toFixed(2)}px)`;
      img.style.filter = `brightness(${(0.42 + t * 0.22).toFixed(3)}) sepia(.35) saturate(${(1.35 + t * 0.55).toFixed(2)}) hue-rotate(${(-18 + t * 8).toFixed(1)}deg)`;
      img.style.opacity = String(0.38 + (1 - t) * 0.28);
      frag.appendChild(img);
    }
    stack.appendChild(frag);
  }

  function setupCanvas() {
    if (!canvas) return;
    fx.ctx = canvas.getContext("2d", { alpha: true });
    if (!fx.ctx) return;
    resizeCanvas();
    const count = mobile() ? 14 : 28;
    fx.particles = Array.from({ length: count }, () => spawnParticle(true));
    fx.lights = [
      { x: 0.38, y: 0.34, r: 0.38, a: 0.16, hue: "199,155,114", sp: 0.00012 },
      { x: 0.62, y: 0.52, r: 0.28, a: 0.1, hue: "232,196,120", sp: 0.00009 }
    ];
  }

  function spawnParticle(anywhere) {
    return {
      x: Math.random(),
      y: anywhere ? Math.random() : 1.08,
      r: 0.25 + Math.random() * 0.9,
      vy: -(0.008 + Math.random() * 0.018),
      vx: (Math.random() - 0.5) * 0.01,
      a: 0.1 + Math.random() * 0.28,
      c: Math.random() > 0.55 ? "232,196,120" : Math.random() > 0.35 ? "199,155,114" : "255,236,196"
    };
  }

  function resizeCanvas() {
    if (!canvas || !fx.ctx) return;
    fx.dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "rgba(90,48,36,0.035)";
    for (let i = 0; i < (mobile() ? 180 : 420); i++) {
      const x = Math.random() * fx.w;
      const y = Math.random() * fx.h;
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalCompositeOperation = "lighter";
    for (const L of fx.lights) {
      const ox = L.x * fx.w + Math.sin(now * L.sp) * fx.w * 0.05;
      const oy = L.y * fx.h + Math.cos(now * L.sp * 0.85) * fx.h * 0.03;
      const rad = L.r * Math.max(fx.w, fx.h);
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad);
      g.addColorStop(0, `rgba(${L.hue},${L.a})`);
      g.addColorStop(1, `rgba(${L.hue},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, fx.w, fx.h);
    }
    ctx.globalCompositeOperation = "soft-light";
    const sweepX = (-0.35 + p * 1.55) * fx.w;
    const sg = ctx.createLinearGradient(sweepX, 0, sweepX + fx.w * 0.28, fx.h);
    sg.addColorStop(0, "rgba(255,250,242,0)");
    sg.addColorStop(0.5, "rgba(255,220,150,0.38)");
    sg.addColorStop(1, "rgba(199,155,114,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, fx.w, fx.h);
    ctx.globalCompositeOperation = "source-over";
    for (const pt of fx.particles) {
      pt.y += pt.vy * 0.016 * 60;
      pt.x += pt.vx * 0.016 * 60;
      if (pt.y < -0.04) Object.assign(pt, spawnParticle(false), { y: 1.04 });
      ctx.beginPath();
      ctx.fillStyle = `rgba(${pt.c},${pt.a})`;
      ctx.arc(pt.x * fx.w, pt.y * fx.h, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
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

    if (!leaving && elapsed >= hold) leaving = true;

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

    const intro = easeOutCubic(Math.min(1, elapsed / 420));
    const drift = elapsed / 1000;
    const rx = 5 + Math.sin(drift * 0.5) * 1.8;
    const ry = -6 * (1 - intro) + Math.cos(drift * 0.34) * 5;
    const z = 14 + Math.sin(drift * 0.45) * 5;
    const sc = 0.94 + intro * 0.06;
    if (logo) {
      logo.style.opacity = String(intro);
      logo.style.transform = `rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) translateZ(${z.toFixed(2)}px) scale(${sc.toFixed(4)})`;
    }
    if (foil) {
      const foilT = Math.min(1, Math.max(0, (elapsed - 280) / 2200));
      foil.style.setProperty("--qzi-foil", `${(-78 + foilT * 168).toFixed(2)}%`);
    }
    drawFx(now, Math.min(1, elapsed / (hold + out)));

    if (leaving) {
      const o = Math.min(1, (elapsed - hold) / out);
      const e = easeInOut(o);
      splash.style.opacity = String(1 - e);
      if (logo) {
        const s2 = 1 + e * 0.04;
        logo.style.transform = `rotateX(${(rx - e * 1.6).toFixed(3)}deg) rotateY(${(ry + e * 2.2).toFixed(3)}deg) translateZ(${(z + e * 16).toFixed(2)}px) scale(${s2.toFixed(4)})`;
      }
      if (o >= 1) {
        teardown(false);
        return;
      }
    }

    raf = requestAnimationFrame(tick);
  }

  function preventScroll(e) {
    if (dead) return;
    e.preventDefault();
  }

  function onSkip(e) {
    if (e) e.stopPropagation();
    dismiss(false);
  }

  function onKey(e) {
    if (e.key === "Enter" || e.key === "Escape" || e.key === " ") {
      e.preventDefault();
      dismiss(false);
      return;
    }
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].indexOf(e.key) !== -1) {
      e.preventDefault();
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

  function restoreDocument() {
    const props = [
      "overflow", "overflow-x", "overflow-y", "position", "transform", "filter",
      "perspective", "padding-right", "margin-right", "height", "max-height",
      "width", "top", "left", "right", "bottom", "touch-action",
      "overscroll-behavior", "will-change", "isolation", "font-size"
    ];
    for (const el of [root, body]) {
      if (!el) continue;
      for (const p of props) el.style.removeProperty(p);
    }
    root.classList.remove("qzi-splash-lock", "qzi-splash-skip", "qzi-splash-active");
  }

  function revealInView() {
    document.querySelectorAll(".reveal").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.98 && r.bottom > 8) el.classList.add("seen");
    });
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
    window.removeEventListener("wheel", preventScroll);
    window.removeEventListener("touchmove", preventScroll);
    try {
      sessionStorage.setItem(KEY, "1");
    } catch (_) {}
    try {
      if (document.activeElement && splash.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    } catch (_) {}
    restoreDocument();
    if (splash.parentNode) splash.parentNode.removeChild(splash);
    const finish = () => {
      const prev = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      try {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      } catch (_) {}
      if (prev) root.style.scrollBehavior = prev;
      else root.style.removeProperty("scroll-behavior");
      revealInView();
      window.dispatchEvent(new Event("resize"));
      window.dispatchEvent(new Event("scroll"));
    };
    requestAnimationFrame(() => requestAnimationFrame(finish));
  }
})();
