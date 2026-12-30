/* Grain, vignette and scroll-scrubbed framing. Skipped motion for reduced-motion users. */
(() => {
  "use strict";
  for (const name of ["fx-vignette", "fx-grain"]) {
    const el = document.createElement("div");
    el.className = name;
    el.setAttribute("aria-hidden", "true");
    document.body.append(el);
  }
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  // [selector, fraction of the viewport over which the move plays]
  const groups = [
    [".experience-section>.container, #about>.about-grid, #about>.education-grid, .contact-card", .65],
    [".section-heading h2, .contact-main h2", .45],
    [".project", .7]
  ];
  const items = groups.flatMap(([selector, span]) =>
    [...document.querySelectorAll(selector)].map(el => ({el, span, box: el.closest(".section-heading, .project, .contact-main, section")})));
  items.forEach(({el, span}) => { if (span === .65) el.classList.add("js-dolly"); });
  let id = 0;
  function update() {
    id = 0;
    if (reduce.matches || navigator.connection?.saveData) return;
    // Measure an untransformed parent for dolly blocks so the motion cannot feed back.
    const values = items.map(({el, span, box}) => {
      const target = span === .65 ? el.parentElement : box;
      let top = target.getBoundingClientRect().top;
      if (span === .65) top = el.offsetTop + (el.offsetParent || document.body).getBoundingClientRect().top;
      return Math.max(0, Math.min(1, (innerHeight - top) / (innerHeight * span)));
    });
    items.forEach(({el}, i) => el.style.setProperty("--p", values[i].toFixed(3)));
  }
  const request = () => { if (!id) id = requestAnimationFrame(update); };
  function configure() {
    root.classList.toggle("fx", !reduce.matches && !navigator.connection?.saveData);
    request();
  }
  addEventListener("scroll", request, {passive: true});
  addEventListener("resize", request);
  document.querySelectorAll(".filter").forEach(b => b.addEventListener("click", request));
  addEventListener("pointermove", e => {
    if (reduce.matches || e.pointerType !== "mouse" || scrollY > innerHeight*.4) return;
    root.style.setProperty("--mx", (e.clientX / innerWidth - .5).toFixed(2));
    root.style.setProperty("--my", (e.clientY / innerHeight - .5).toFixed(2));
  }, {passive: true});
  navigator.connection?.addEventListener?.("change",configure);
  reduce.addEventListener("change", configure);
  configure();
})();

/* The film: scroll drives the camera, while stars, mist and light keep moving. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d");
  if (!c) return;
  canvas.className = "fx-film";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const image = new Image();
  image.src = "assets/nightfall.webp";
  const reel = document.querySelector(".reel");
  const spacer = reel.querySelector(".travel-spacer");
  const pointer = {x:0,y:0,near:0,depth:0};
  const contact = document.getElementById("contact");
  contact.addEventListener("pointermove",e => {
    if (e.pointerType === "touch") return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.near = 1;
  }, {passive:true});
  contact.addEventListener("pointerleave",() => {pointer.near=0;});
  // Camera keyframes: focus x, focus y, zoom, roll (radians), colour wash
  const shots = [
    [.50, .45, 1.05, 0, "20,30,80"],
    [.28, .62, 1.55, -.025, "10,45,70"],
    [.72, .55, 1.85, .02, "45,25,75"],
    [.55, .30, 1.45, -.015, "70,35,55"],
    [.50, .75, 2.10, 0, "12,20,55"]
  ].map(shot => [...shot.slice(0,4),shot[4].split(",").map(Number)]);
  const stars = Array.from({length: innerWidth < 760 ? 70 : 160}, () =>
    ({x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random()}));
  let w = 0, h = 0, id = 0, cam = null, then = 0;
  const mix = (a, b, t) => a + (b - a) * t;
  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.25, 1920/innerWidth);
    w = innerWidth; h = innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    c.setTransform(d, 0, 0, d, 0, 0);
  }
  function glow(x, y, r, colour) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + colour + ")");
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x-r,y-r,r*2,r*2);
  }
  function frame(now) {
    id = requestAnimationFrame(frame);
    if (now-then < 1000/36 || document.hidden) return;
    const start = reel.offsetTop + (reel.classList.contains("cinema") ? spacer.offsetHeight : reel.offsetHeight - h);
    const dt = Math.min(.05, (now - then) / 1000 || .016);
    then = now;
    if (scrollY < start - h * .1 || !image.naturalWidth) return; // the hero covers the screen
    const total = document.documentElement.scrollHeight - h - start;
    const p = Math.max(0, Math.min(.9999, (scrollY - start) / (total || 1))) * (shots.length - 1);
    const i = Math.floor(p), t = (p - i) * (p - i) * (3 - 2 * (p - i));
    const a = shots[i], b = shots[i + 1];
    const goal = [0, 1, 2, 3].map(k => mix(a[k], b[k], t));
    cam = cam || goal.slice();
    const before = cam[2] + cam[0] + cam[1];
    cam = cam.map((v, k) => v + (goal[k] - v) * (1 - Math.exp(-dt * 4)));
    const speed = Math.min(1, Math.abs(cam[2] + cam[0] + cam[1] - before) / dt);
    const s = now / 1000;
    pointer.depth += (pointer.near - pointer.depth) * dt * 6;
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight) * (cam[2] + .03 * Math.sin(s * .23));
    const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
    c.fillStyle = "#080a12"; c.fillRect(0,0,w,h);
    c.save();
    c.translate(w / 2 + Math.sin(s * .7) * 3, h / 2 + Math.cos(s * .53) * 3); // handheld sway
    c.rotate(cam[3]);
    c.drawImage(image, -(iw - w) * cam[0] - w / 2, -(ih - h) * cam[1] - h / 2, iw, ih);
    c.restore();
    const wash = a[4].map((v,k) => Math.round(mix(v,b[4][k],t)));
    c.fillStyle = "rgba(" + wash.join(",") + ",.22)";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(4,6,16,.58)";
    c.fillRect(0, 0, w, h);
    for (let m = 0; m < 3; m++)
      glow(((s * (12 + m * 7) + m * w * .45 + scrollY * .15) % (w * 1.6)) - w * .3, h * (.6 + m * .16), w * .42, "150,165,220,.09");
    glow(w * (.15 + .7 * p / 4), h * .12, h * .8, "255,190,140," + (.1 + .04 * Math.sin(s)));
    if (pointer.depth > .01) glow(pointer.x,pointer.y,245,"122,151,255,"+(.14*pointer.depth));
    c.strokeStyle = "#e8ecff";
    for (const star of stars) {
      const oz = star.z;
      star.z -= dt * (.035 + speed * .9);
      if (star.z <= .05) { star.z = 1; star.x = Math.random() * 2 - 1; star.y = Math.random() * 2 - 1; continue; }
      c.globalAlpha = (1 - star.z) * .8;
      c.lineWidth = (1 - star.z) * 2.2;
      c.lineCap = "round";
      const x = w / 2 + star.x * w * .25 / star.z, y = h / 2 + star.y * h * .25 / star.z;
      const dx = x-pointer.x, dy = y-pointer.y;
      const shift = pointer.depth*.62*Math.max(0, 1-(dx*dx+dy*dy)/28000);
      c.beginPath();
      c.moveTo(w / 2 + star.x * w * .25 / oz + dx*shift, h / 2 + star.y * h * .25 / oz + dy*shift);
      c.lineTo(x + .5 + dx*shift, y + dy*shift);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  function configure() {
    cancelAnimationFrame(id);
    then = 0;
    size();
    canvas.hidden = reduce.matches || !!navigator.connection?.saveData;
    if (!canvas.hidden) id = requestAnimationFrame(frame);
  }
  addEventListener("resize", size);
  navigator.connection?.addEventListener?.("change",configure);
  reduce.addEventListener("change",configure);
  configure();
})();
