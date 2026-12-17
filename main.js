import * as THREE from "three";

const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

gsap.registerPlugin(ScrollTrigger);
document.getElementById("year").textContent = new Date().getFullYear();

/* ---------------- Smooth scroll ---------------- */
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
function scrollToTarget(target) {
  const el = typeof target === "string" ? $(target) : target;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4 });
  else el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
}
$$('a[href^="#"]').forEach((a) =>
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length < 2 && id !== "#") return;
    if (id === "#") return;
    e.preventDefault();
    closeMenu();
    scrollToTarget(id === "#top" ? document.body : id);
  })
);

/* ---------------- Text splitting helpers ---------------- */
function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(" ");
          const w = document.createElement("span");
          w.className = "w";
          const inner = document.createElement("span");
          inner.textContent = part;
          w.append(inner);
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    });
  };
  walk(el);
  return $$(".w > span", el);
}
function splitPlainWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="word">${w}</span>`).join(" ");
  return $$(".word", el);
}

/* ---------------- Loader + intro ---------------- */
const heroWords = $$(".hero__title .split").flatMap((el) => splitWords(el));
gsap.set(heroWords, { yPercent: 110 });
gsap.set([".hero__eyebrow", ".hero__role", ".hero__actions", ".hero__meta > div", ".scroll-cue", ".nav"], { autoAlpha: 0, y: 24 });

function runLoader() {
  return new Promise((resolve) => {
    const count = $("#loaderCount");
    const bar = $("#loaderBar");
    const state = { v: 0 };
    let loaded = document.readyState === "complete";
    window.addEventListener("load", () => (loaded = true));
    const dur = reduced ? 0.2 : 2.1;
    gsap.to(state, {
      v: 90, duration: dur, ease: "power2.inOut",
      onUpdate: () => { count.textContent = Math.round(state.v); bar.style.width = state.v + "%"; },
      onComplete: function finish() {
        const done = () => gsap.to(state, {
          v: 100, duration: 0.35, ease: "power1.out",
          onUpdate: () => { count.textContent = Math.round(state.v); bar.style.width = state.v + "%"; },
          onComplete: resolve,
        });
        if (loaded) done(); else window.addEventListener("load", done, { once: true });
      },
    });
  });
}

function intro() {
  const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
  tl.to(".loader__inner", { autoAlpha: 0, y: -30, duration: 0.6, ease: "power3.in" })
    .to("#loader", { clipPath: "inset(0 0 100% 0)", duration: reduced ? 0.01 : 1.1, ease: "expo.inOut" }, "-=0.1")
    .add(() => { document.body.classList.remove("is-loading"); lenis && lenis.start(); $("#loader").remove(); })
    .fromTo(hero3d.group.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 2.2 }, "-=0.7")
    .to(".nav", { autoAlpha: 1, y: 0, duration: 1 }, "<0.1")
    .to(".hero__eyebrow", { autoAlpha: 1, y: 0, duration: 1 }, "<0.1")
    .to(heroWords, { yPercent: 0, duration: 1.3, stagger: 0.08 }, "<0.05")
    .to(".hero__role", { autoAlpha: 1, y: 0, duration: 1 }, "-=0.9")
    .to(".hero__actions", { autoAlpha: 1, y: 0, duration: 1 }, "-=0.85")
    .to(".hero__meta > div", { autoAlpha: 1, y: 0, duration: 1, stagger: 0.1 }, "-=0.8")
    .to(".scroll-cue", { autoAlpha: 1, y: 0, duration: 1 }, "-=0.7")
    .add(startRotator, "-=1.2");
}

/* ---------------- Role rotator ---------------- */
function startRotator() {
  const items = $$("#rotator span");
  let i = 0;
  items[0].classList.add("is-active");
  if (reduced) return;
  setInterval(() => {
    const cur = items[i];
    cur.classList.remove("is-active");
    cur.classList.add("is-out");
    setTimeout(() => cur.classList.remove("is-out"), 700);
    i = (i + 1) % items.length;
    items[i].classList.add("is-active");
  }, 2600);
}

/* ---------------- Three.js hero ---------------- */
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

function createHero() {
  const canvas = $("#heroCanvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const group = new THREE.Group();
  scene.add(group);

  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.26 },
    uFreq: { value: 0.9 },
    uMouse: { value: new THREE.Vector2() },
  };
  const R = 1.55;
  const blob = new THREE.Mesh(
    new THREE.IcosahedronGeometry(R, 48),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uAmp; uniform float uFreq; uniform vec2 uMouse;
        varying vec3 vNormal; varying vec3 vView; varying float vNoise;
        ${NOISE}
        float disp(vec3 n){
          float t = uTime * 0.28;
          float a = snoise(n * uFreq + vec3(t, t * 0.7, -t));
          float b = snoise(n * uFreq * 2.3 - vec3(t * 0.6)) * 0.35;
          float m = dot(n.xy, uMouse) * 0.18;
          return (a + b) * uAmp + m;
        }
        vec3 P(vec3 p){ vec3 n = normalize(p); return n * (${R.toFixed(2)} + disp(n)); }
        void main(){
          vec3 n = normalize(position);
          vec3 t = normalize(abs(n.y) < 0.99 ? cross(n, vec3(0.0,1.0,0.0)) : cross(n, vec3(1.0,0.0,0.0)));
          vec3 b = cross(n, t);
          vec3 p0 = P(position);
          vec3 pa = P(position + t * 0.01);
          vec3 pb = P(position + b * 0.01);
          vec3 nn = normalize(cross(pa - p0, pb - p0));
          vNoise = disp(n);
          vec4 mv = modelViewMatrix * vec4(p0, 1.0);
          vNormal = normalize(normalMatrix * nn);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormal; varying vec3 vView; varying float vNoise;
        vec3 pal(float t){
          vec3 a = vec3(0.78, 0.60, 0.70);
          vec3 b = vec3(0.24, 0.20, 0.24);
          vec3 c = vec3(1.0, 1.0, 1.0);
          vec3 d = vec3(0.00, 0.12, 0.30);
          return a + b * cos(6.28318 * (c * t + d));
        }
        void main(){
          vec3 n = normalize(vNormal);
          vec3 v = normalize(vView);
          float f = pow(1.0 - max(dot(n, v), 0.0), 2.2);
          vec3 iri = pal(vNoise * 0.9 + f * 0.7 + n.y * 0.15 + uTime * 0.03);
          vec3 base = vec3(0.10, 0.05, 0.10);
          vec3 l1 = normalize(vec3(-0.6, 0.8, 0.7));
          vec3 l2 = normalize(vec3(0.8, -0.4, 0.5));
          float d1 = max(dot(n, l1), 0.0);
          float d2 = max(dot(n, l2), 0.0);
          float spec = pow(max(dot(reflect(-l1, n), v), 0.0), 40.0);
          vec3 col = mix(base, iri, 0.35 + d1 * 0.55);
          col += vec3(0.79, 0.70, 1.0) * d2 * 0.25;
          col += iri * f * 1.1;
          col += vec3(1.0, 0.92, 0.95) * spec * 0.7;
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  group.add(blob);

  // Thin orbit ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.006, 8, 220),
    new THREE.MeshBasicMaterial({ color: 0xf2b8c6, transparent: true, opacity: 0.35 })
  );
  ring.rotation.set(1.2, 0.2, 0.3);
  group.add(ring);
  const ring2 = ring.clone();
  ring2.material = ring.material.clone();
  ring2.material.color = new THREE.Color(0xc9b3ff);
  ring2.material.opacity = 0.2;
  ring2.scale.setScalar(1.18);
  ring2.rotation.set(1.6, -0.5, 0);
  group.add(ring2);

  // Orbiting satellite
  const sat = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), new THREE.MeshBasicMaterial({ color: 0xecc9a1 }));
  ring.add(sat);

  // Particles
  const dotTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.3, "rgba(255,255,255,.6)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const COUNT = window.innerWidth < 700 ? 350 : 800;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const palette = [new THREE.Color(0xf2b8c6), new THREE.Color(0xecc9a1), new THREE.Color(0xc9b3ff), new THREE.Color(0xffffff)];
  for (let i = 0; i < COUNT; i++) {
    const r = 2.6 + Math.random() * 6;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * 0.7, r * Math.cos(ph) - 2], i * 3);
    const c = palette[(Math.random() * palette.length) | 0];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ size: 0.06, map: dotTex, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  scene.add(points);

  // Layout: blob sits right on desktop, centred behind text on mobile
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const mobile = w < 820;
    group.position.x = mobile ? 1.2 : 2.35;
    group.userData.y0 = mobile ? 1.5 : 0.05;
    group.userData.baseScale = mobile ? 0.8 : 1;
    canvas.style.opacity = mobile ? 0.55 : 1;
  }
  layout();
  window.addEventListener("resize", layout);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = -((e.clientY / window.innerHeight) * 2 - 1);
  });

  let visible = true;
  new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe($("#hero"));

  const scrollState = { p: 0 };
  const clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    if (!visible) return;
    const t = clock.getElapsedTime();
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    uniforms.uTime.value = reduced ? 2 : t;
    uniforms.uMouse.value.set(mouse.x, mouse.y);
    const bs = group.userData.baseScale || 1;
    blob.scale.setScalar(bs);
    ring.scale.setScalar(bs);
    ring2.scale.setScalar(bs * 1.18);
    blob.rotation.y = t * 0.08 + mouse.x * 0.4;
    blob.rotation.x = mouse.y * 0.3;
    ring.rotation.z = t * 0.25;
    sat.position.set(Math.cos(t * 0.9) * 2.55, Math.sin(t * 0.9) * 2.55, 0);
    ring2.rotation.z = -t * 0.12;
    points.rotation.y = t * 0.015 + mouse.x * 0.08;
    points.rotation.x = mouse.y * 0.05;
    group.position.y += (group.userData.y0 - scrollState.p * 1.6 - group.position.y) * 0.1;
    group.rotation.z = scrollState.p * 0.6;
    camera.position.z = 9 + scrollState.p * 2;
    renderer.render(scene, camera);
  }
  group.position.y = group.userData.y0;
  tick();

  ScrollTrigger.create({
    trigger: "#hero", start: "top top", end: "bottom top", scrub: true,
    onUpdate: (s) => (scrollState.p = s.progress),
  });
  return { group, uniforms };
}

let hero3d;
try {
  hero3d = createHero();
} catch (err) {
  console.warn("WebGL unavailable, hero falls back to gradient", err);
  hero3d = { group: { scale: { x: 1, y: 1, z: 1 } } };
}

/* ---------------- Nav behaviour ---------------- */
const nav = $("#nav");
let lastY = 0;
ScrollTrigger.create({
  start: 0, end: "max",
  onUpdate: (self) => {
    const y = self.scroll();
    nav.classList.toggle("is-scrolled", y > 40);
    nav.classList.toggle("is-hidden", y > lastY && y > 500 && !document.body.classList.contains("menu-open"));
    lastY = y;
    $("#progressBar").style.transform = `scaleX(${self.progress})`;
  },
});
["about", "skills", "experience", "work", "contact"].forEach((id) => {
  ScrollTrigger.create({
    trigger: "#" + id, start: "top 50%", end: "bottom 50%",
    onToggle: (s) => s.isActive && $$(".nav__links a").forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + id)),
  });
});

const burger = $("#burger");
function closeMenu() {
  document.body.classList.remove("menu-open");
  burger.setAttribute("aria-expanded", "false");
  $("#menu").setAttribute("aria-hidden", "true");
  lenis && !document.body.classList.contains("is-loading") && lenis.start();
}
burger.addEventListener("click", () => {
  const open = !document.body.classList.contains("menu-open");
  if (!open) return closeMenu();
  document.body.classList.add("menu-open");
  burger.setAttribute("aria-expanded", "true");
  $("#menu").setAttribute("aria-hidden", "false");
  lenis && lenis.stop();
  gsap.fromTo("#menu nav a", { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.06, duration: 0.9, ease: "expo.out", delay: 0.25 });
});

/* ---------------- Marquee (scroll-velocity aware) ---------------- */
$$(".marquee__row").forEach((row) => {
  const track = $(".marquee__track", row);
  row.append(track.cloneNode(true));
  const dir = Number(row.dataset.dir);
  let x = dir > 0 ? -track.offsetWidth : 0;
  let boost = 0;
  ScrollTrigger.create({ onUpdate: (s) => (boost = Math.min(Math.abs(s.getVelocity()) / 300, 6)) });
  gsap.ticker.add(() => {
    if (reduced) return;
    const w = track.offsetWidth;
    x += dir * (0.6 + boost);
    boost *= 0.94;
    if (x <= -w) x += w;
    if (x >= 0) x -= w;
    row.style.transform = `translate3d(${x}px,0,0)`;
  });
});

/* ---------------- Section reveals ---------------- */
$$(".split-words").forEach((el) => {
  const words = splitWords(el);
  gsap.set(words, { yPercent: 110 });
  ScrollTrigger.create({
    trigger: el, start: "top 85%", once: true,
    onEnter: () => gsap.to(words, { yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.05 }),
  });
});

$$(".reveal").forEach((el) => {
  gsap.set(el, { autoAlpha: 0, y: 50 });
  if (el.classList.contains("skill-card")) return;
  ScrollTrigger.create({
    trigger: el, start: "top 88%", once: true,
    onEnter: () => gsap.to(el, { autoAlpha: 1, y: 0, duration: 1.2, ease: "expo.out" }),
  });
});
ScrollTrigger.batch(".skill-card", {
  start: "top 90%", once: true,
  onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.08, overwrite: true }),
});

// About paragraph: words light up as you scroll
const leadWords = splitPlainWords($("#aboutLead"));
if (!reduced) {
  gsap.to(leadWords, {
    opacity: 1, stagger: 0.1, ease: "none",
    scrollTrigger: { trigger: "#aboutLead", start: "top 80%", end: "bottom 45%", scrub: 0.6 },
  });
}

// Counters
$$("[data-count]").forEach((el) => {
  const end = parseFloat(el.dataset.count);
  const dec = parseInt(el.dataset.decimals || "0", 10);
  const s = { v: 0 };
  ScrollTrigger.create({
    trigger: el, start: "top 90%", once: true,
    onEnter: () => gsap.to(s, { v: end, duration: 2, ease: "power3.out", onUpdate: () => (el.textContent = s.v.toFixed(dec)) }),
  });
});

// Timeline fill
gsap.to("#timelineFill", {
  scaleY: 1, ease: "none",
  scrollTrigger: { trigger: ".timeline", start: "top 70%", end: "bottom 60%", scrub: true },
});

// Contact glow parallax
gsap.fromTo(".contact__glow", { yPercent: 30, scale: 0.8 }, { yPercent: 0, scale: 1, ease: "none", scrollTrigger: { trigger: ".contact", start: "top bottom", end: "bottom bottom", scrub: true } });

/* ---------------- Pointer effects ---------------- */
if (finePointer && !reduced) {
  document.documentElement.classList.add("has-cursor");
  const cursor = $(".cursor");
  const dot = $(".cursor__dot"), ring = $(".cursor__ring");
  const dx = gsap.quickTo(dot, "x", { duration: 0.08 }), dy = gsap.quickTo(dot, "y", { duration: 0.08 });
  const rx = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3" });
  window.addEventListener("pointermove", () => cursor.classList.add("is-ready"), { once: true });
  window.addEventListener("pointermove", (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
  document.addEventListener("pointerover", (e) => cursor.classList.toggle("is-hover", !!e.target.closest("a, button, [data-tilt], .skill-card li")));

  // Magnetic buttons
  $$("[data-magnetic]").forEach((el) => {
    const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.3);
      yTo((e.clientY - r.top - r.height / 2) * 0.4);
    });
    el.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
  });

  // 3D tilt
  $$("[data-tilt]").forEach((el) => {
    el.style.transformPerspective = "1000px";
    const rX = gsap.quickTo(el, "rotationX", { duration: 0.8, ease: "power3" });
    const rY = gsap.quickTo(el, "rotationY", { duration: 0.8, ease: "power3" });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      rY((px - 0.5) * 10);
      rX(-(py - 0.5) * 8);
      el.style.setProperty("--mx", px * 100 + "%");
      el.style.setProperty("--my", py * 100 + "%");
    });
    el.addEventListener("pointerleave", () => { rX(0); rY(0); });
  });

  // Card spotlight
  $$("[data-spot]").forEach((el) =>
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", e.clientX - r.left + "px");
      el.style.setProperty("--my", e.clientY - r.top + "px");
    })
  );
}

/* ---------------- Live mockup: AI Interview Agent ---------------- */
function aiDemo() {
  const chat = $("#aiChat"), skills = $("#aiSkills"), status = $("#aiStatus"), credits = $("#aiCredits"), scan = $(".ai__scan");
  const found = ["Node.js", "Express", "MongoDB", "React", "JWT", "Razorpay", "Nginx", "TypeScript"];
  const script = [
    { who: "ai", text: "Your résumé mentions Razorpay and Cashfree. How do you make sure a payment is never recorded twice?" },
    { who: "me", text: "I verify the webhook signature and make the handler idempotent on the order ID." },
    { who: "ai", text: "Nice. Next: walk me through how your Express middleware enforces admin-only routes." },
    { who: "me", text: "It verifies the JWT, then checks the role claim before calling next()." },
    { who: "ai", text: "Strong answer. Last one: how would you run a Node API in production on a VPS?" },
  ];
  let alive = true, credit = 12;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function type(el, text) {
    const caret = document.createElement("span");
    caret.className = "caret";
    el.append(caret);
    for (const ch of text) {
      if (!alive) return;
      caret.before(ch);
      await wait(reduced ? 0 : 16);
    }
    caret.remove();
  }
  async function loop() {
    while (alive) {
      chat.innerHTML = ""; skills.innerHTML = ""; credit = 12; credits.textContent = credit;
      status.textContent = "Analysing…"; status.className = ""; scan.classList.remove("done");
      for (const s of found) { await wait(220); const t = document.createElement("span"); t.textContent = s; skills.append(t); }
      status.textContent = "8 skills found"; status.className = "ok"; scan.classList.add("done");
      credit -= 1; credits.textContent = credit; credits.classList.add("bump"); setTimeout(() => credits.classList.remove("bump"), 300);
      for (const m of script) {
        await wait(m.who === "ai" ? 700 : 1100);
        const el = document.createElement("div");
        el.className = "msg msg--" + m.who;
        if (m.who === "ai") el.innerHTML = "<small>AI INTERVIEWER</small>";
        chat.append(el);
        if (m.who === "ai") await type(el, m.text); else el.append(m.text);
        while (chat.children.length > 4) chat.firstElementChild.remove();
      }
      await wait(3200);
    }
  }
  return { start: () => { alive = true; loop(); }, stop: () => (alive = false) };
}

/* ---------------- Live mockup: Auction ---------------- */
function auctionDemo() {
  const priceEl = $("#auctionPrice"), list = $("#auctionList"), timerEl = $("#auctionTimer"), bidsEl = $("#auctionBids");
  const people = [["AK", "#f2b8c6"], ["SN", "#ecc9a1"], ["PV", "#c9b3ff"], ["MJ", "#9be6b9"], ["DR", "#f6a6a6"]];
  let price = 12400, bids = 18, secs = 299, iv1, iv2;
  const fmt = (n) => "₹" + n.toLocaleString("en-IN");
  function addBid(animate = true) {
    const [ini, color] = people[(Math.random() * people.length) | 0];
    price += [100, 200, 250, 500][(Math.random() * 4) | 0];
    bids += 1;
    const li = document.createElement("li");
    li.innerHTML = `<span class="av" style="background:${color}">${ini}</span><span>${ini === "AK" ? "Aarav K." : ini === "SN" ? "Sana N." : ini === "PV" ? "Pooja V." : ini === "MJ" ? "Manav J." : "Divya R."}</span><small>just now</small><b>${fmt(price)}</b>`;
    if (!animate) li.style.animation = "none";
    list.prepend(li);
    [...list.children].slice(1).forEach((x) => ($("small", x).textContent = "a moment ago"));
    while (list.children.length > 5) list.lastElementChild.remove();
    priceEl.textContent = fmt(price);
    bidsEl.textContent = bids + " bids";
    priceEl.classList.remove("flash"); void priceEl.offsetWidth; priceEl.classList.add("flash");
  }
  for (let i = 0; i < 3; i++) addBid(false);
  return {
    start() {
      clearInterval(iv1); clearInterval(iv2);
      iv1 = setInterval(() => addBid(), 2300);
      iv2 = setInterval(() => {
        secs = secs <= 0 ? 299 : secs - 1;
        timerEl.textContent = String((secs / 60) | 0).padStart(2, "0") + ":" + String(secs % 60).padStart(2, "0");
      }, 1000);
    },
    stop() { clearInterval(iv1); clearInterval(iv2); },
  };
}

const ai = aiDemo(), auction = auctionDemo();
ScrollTrigger.create({ trigger: "#project-ai", start: "top 85%", end: "bottom top", onToggle: (s) => (s.isActive ? ai.start() : ai.stop()) });
ScrollTrigger.create({ trigger: "#project-auction", start: "top 85%", end: "bottom top", onToggle: (s) => (s.isActive ? auction.start() : auction.stop()) });

/* ---------------- Copy email ---------------- */
$("#copyEmail").addEventListener("click", async (e) => {
  const email = e.currentTarget.dataset.email;
  const toast = $("#toast");
  try { await navigator.clipboard.writeText(email); toast.textContent = "Email copied to clipboard"; }
  catch { window.location.href = "mailto:" + email; return; }
  toast.classList.add("is-on");
  setTimeout(() => toast.classList.remove("is-on"), 2200);
});

// GitHub links: replace "#" with real repo URLs when available
$$("[data-github]").forEach((a) => {
  if (a.getAttribute("href") === "#") a.addEventListener("click", (e) => { e.preventDefault(); e.stopImmediatePropagation(); });
});

/* ---------------- Go ---------------- */
runLoader().then(intro);
window.addEventListener("load", () => ScrollTrigger.refresh());
