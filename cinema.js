/* A scroll-controlled camera move. One scroll position drives either WebGL or the original 96 frames. */
(() => {
  "use strict";
  const reel = document.querySelector(".reel");
  const find = selector => reel.querySelector(selector);
  const stage = find(".stage");
  const opening = find(".opening");
  const identity = find(".identity");
  const footer = find(".hero-foot");
  const actions = find(".hero-actions");
  const scenery = find(".scenery");
  const tint = find(".tint");
  const device = find(".device");
  const dock = find(".dock");
  const copy = find(".stack-copy");
  const canvas = find(".device canvas");
  const sky = find(".scenery img");
  const spacer = find(".travel-spacer");
  const work = document.querySelector("#work");
  const grid = work.querySelector(".project-grid");
  const cards = [...grid.querySelectorAll(".project")];
  const wide = matchMedia("(min-width: 961px) and (min-height: 600px)");
  const tech = find(".tech-orbit");
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-height: 575px), (max-width: 305px)");
  const connection = navigator.connection;
  const last = 95;
  const supportsReel = ctx && CSS.supports("height", "100svh") &&
    CSS.supports("position", "sticky") && "inert" in HTMLElement.prototype;
  const clamp = t => Math.max(0, Math.min(1, t));
  const blend = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const frameURL = i => "assets/sequence/f" + String(i).padStart(2, "0") + ".webp";
  const local = location.protocol === "file:";
  const frameData = new Map();
  const decoded = new Map();
  const loading = new Set();
  const decoding = new Set();
  const unavailable = new Set();
  let wanted = 0, painted = -1, direction = 1, enabled = false, broken = false;
  let layout, displayed = 0, target = 0, lastTick = 0, tickId = 0, resizeId = 0;
  let sequenceStarted = false, generation = 0;

  let studio = null, waiting = false, noGPU = false;
  let presentation = false, centers = [], framesDirty = false;

  // A local file cannot reliably upload a file:// texture to WebGL. The
  // composited sequence also supports machines without hardware acceleration.
  function resetFrames() {
    generation++;
    for (const image of decoded.values()) release(image);
    decoded.clear(); decoding.clear(); loading.clear(); frameData.clear();
    painted = -1;
    framesDirty = false;
    lastComposite = "";
    wanted = 0;
  }
  function abandonStudio() {
    noGPU = true;
    studio?.dispose();
    studio = null;
    canvas.hidden = false;
    if (enabled) {
      scheduleFrames();
      draw(displayed);
    }
  }
  function prepareStudio() {
    if (!presentation || !window.makeStudio || !window.WebGL2RenderingContext ||
        noGPU || local || studio || waiting || (navigator.deviceMemory && navigator.deviceMemory <= 2)) return;
    waiting = true;
    window.makeStudio(device, sky, abandonStudio).then(value => {
      waiting = false;
      if (!value) { noGPU = true; return; }
      if (!enabled || !presentation || noGPU) { value.dispose(); return; }
      studio = value;
      studio.resize(layout.w);
      draw(displayed);
      if (studio) {
        canvas.hidden = true;
        resetFrames();
      }
    }).catch(() => { waiting = false; abandonStudio(); });
  }
  function arrange(show) {
    if (show === presentation) return;
    presentation = show;
    reel.classList.toggle("show-work",show);
    if (show) reel.append(work);
    else {
      reel.after(work);
      studio?.dispose();
      studio = null;
      canvas.hidden = false;
    }
  }
  function measureProjects() {
    if (!presentation) { centers = []; return; }
    // offsetTop ignores transforms used by entrance animations.
    centers = cards.filter(card => !card.hidden).map(card => ({
      image:card.querySelector(".mini-screen"),
      overview:card.querySelector(".aw-overview"),
      pos:layout.h * .47 + grid.offsetTop + card.offsetTop + card.offsetHeight/2
    }));
  }
  function sequenceAt(advance, into) {
    const result = {a:sky,b:null,mix:0,slide:0};
    if (!presentation || !centers.length || !into) return result;
    let idx = 0;
    const loaded = img => img?.complete && img.naturalWidth;
    const first = loaded(centers[0].overview) ? centers[0].overview : centers[0].image;
    if (into < 1) {
      if (loaded(first)) {
        result.b = first;
        result.mix = ease(.62,.98,advance/layout.h);
      }
      return result;
    }
    while (idx < centers.length-1 && advance >= centers[idx+1].pos) idx++;
    const now = centers[idx], next = centers[idx+1];
    // The portfolio opens the gallery controls as its first project comes
    // into focus. Both images are local and work on either renderer.
    if (idx === 0 && loaded(now.overview) && loaded(now.image) && advance < now.pos) {
      result.a = now.overview;
      result.b = now.image;
      result.mix = ease(layout.h,now.pos,advance);
      return result;
    }
    if (loaded(now.image)) result.a = now.image;
    result.slide = idx;
    if (next) {
      const f = (advance-now.pos) / (next.pos-now.pos);
      result.slide += ease(.05, .95, f);
      if (loaded(next.image)) {
        result.b = next.image;
        result.mix = ease(.31,.69,f);
      }
    }
    return result;
  }
  let lastComposite = "";
  function composite(screen) {
    const front = decoded.get(0);
    if (!front || painted !== 0) return;
    if (screen.a === sky && !screen.mix && !framesDirty) return;
    const key = [screen.a.src,screen.b?.src,screen.mix.toFixed(3)].join("|");
    if (key === lastComposite) return;
    lastComposite = key;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(front,0,0,canvas.width,canvas.height);
    framesDirty = screen.a !== sky || screen.mix > 0;
    const width = canvas.width / 1.56, height = width * 9/16;
    const rect = [(canvas.width-width)/2,(canvas.height-height)/2,width,height];
    if (screen.a !== sky) ctx.drawImage(screen.a,...rect);
    if (screen.b && screen.mix > 0) {
      ctx.globalAlpha = screen.mix;
      ctx.drawImage(screen.b,...rect);
      ctx.globalAlpha = 1;
    }
  }

  // Store compressed frames separately. Keep only a small moving window decoded.
  function neighborhood() {
    if (!sequenceStarted && wanted === 0) return [0];
    const list = [wanted, 0, last];
    const reach = innerWidth <= 760 ? 4 : 7;
    for (let n = 1; n <= reach; n++) {
      list.push(wanted + n * direction);
      if (n <= 3) list.push(wanted - n * direction);
    }
    return [...new Set(list)].filter(i => i >= 0 && i <= last);
  }
  function release(frame) {
    if (frame && frame.close) frame.close();
  }
  function paint() {
    if (!enabled || studio || decoded.size === 0) return;
    let closest = -1, min = 100;
    for (const i of decoded.keys()) {
      const d = Math.abs(i - wanted);
      if (d < min) { min = d; closest = i; }
    }
    if (painted === closest || (painted >= 0 && Math.abs(painted - wanted) <= min)) return;
    const image = decoded.get(closest);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    painted = closest;
    lastComposite = "";
    framesDirty = false;
  }
  function releaseUnused(list) {
    for (const [i, image] of decoded) {
      if (i !== painted && !list.includes(i)) {
        release(image);
        decoded.delete(i);
      }
    }
  }
  function decodeImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }
  async function decode(i, epoch) {
    decoding.add(i);
    let url;
    try {
      let image;
      if (!local && window.createImageBitmap) {
        try {
          const options = innerWidth < 680 ? {resizeWidth: 800, resizeHeight: 560, resizeQuality: "low"} : {};
          image = await createImageBitmap(frameData.get(i), options);
        } catch { /* Use the native image decoder below. */ }
      }
      if (!image) {
        url = local ? frameURL(i) : URL.createObjectURL(frameData.get(i));
        image = await decodeImage(url);
      }
      if (epoch !== generation || !enabled) { release(image); return; }
      decoded.set(i, image);
      paint();
      if (i === 0) draw(displayed);
    } catch {
      if (epoch === generation) failed(i);
    } finally {
      if (url && !local) URL.revokeObjectURL(url);
      if (epoch === generation) { decoding.delete(i); scheduleFrames(); }
    }
  }
  async function load(i, epoch) {
    loading.add(i);
    try {
      const response = await fetch(frameURL(i), {cache:"force-cache"});
      if (!response.ok) throw new Error("Missing animation frame");
      const blob = await response.blob();
      if (epoch === generation) frameData.set(i, blob);
    } catch {
      if (epoch === generation) failed(i);
    } finally {
      if (epoch === generation) { loading.delete(i); scheduleFrames(); }
    }
  }
  function failed(i) {
    unavailable.add(i);
    if (i === 0 || i === last || unavailable.size > 6) {
      broken = true;
      configure();
    }
  }
  // Prioritize the exact pose on a fast flick. Fill the gaps after key poses.
  const prefetch = [];
  for (const step of [12, 6, 3, 1]) {
    for (let i = 0; i <= last; i += step) if (!prefetch.includes(i)) prefetch.push(i);
  }
  function scheduleFrames() {
    if (!enabled || studio) return;
    const nearby = neighborhood();
    releaseUnused(nearby);
    for (const i of nearby) {
      if (decoding.size >= 3) break;
      if (unavailable.has(i) || decoded.has(i) || decoding.has(i)) continue;
      if (local || frameData.has(i)) decode(i, generation);
    }
    if (local) return;
    const list = sequenceStarted ? nearby.concat(prefetch) : nearby;
    for (const i of list) {
      if (loading.size >= 5) break;
      if (!frameData.has(i) && !loading.has(i) && !unavailable.has(i)) load(i, generation);
    }
  }
  function selectFrame(i) {
    if (wanted === i) return;
    direction = Math.sign(i - wanted);
    wanted = i;
    paint();
    scheduleFrames();
  }
  function draw(raw) {
    const {w, h, x, y, endWidth, sceneWidth, span} = layout;
    const p = clamp(raw);
    const advance = presentation ? Math.max(0,raw-1) * layout.length : 0;
    const progress = advance/h;
    const into = ease(.13,.99,progress);
    const exitStack = ease(.025,.51,progress);
    const screen = sequenceAt(advance,into);
    const fade = ease(.012, .235, p);
    const pull = ease(.02, .56, p);
    const travel = ease(.49, .965, p);
    const enterText = ease(.72, .965, p);
    const orbit = ease(.315, .975, p);
    const start = sceneWidth * 1.56; // Display measures 1 world unit in a 1.56-unit camera frustum.
    const middle = Math.min(w * .91, h * 1.19);
    const width = blend(start * Math.pow(middle / start, pull), endWidth, travel);
    const filmWidth = blend(width, Math.min(span*.655, h*1.19), into);
    const dx = blend(x * travel, span*.22, into);
    const dy = blend(blend(-.024 * h * pull, y, travel), h*.028, into);
    const scale = filmWidth / start;
    if (studio) {
      try { studio.render(orbit,into,screen.slide,screen.a,screen.b,screen.mix); }
      catch { abandonStudio(); return; }
    } else {
      if (!sequenceStarted && p > .005) { sequenceStarted = true; scheduleFrames(); }
      const pose = Math.round(last * orbit * (1 - ease(.12,.62,progress)));
      selectFrame(pose);
      if (pose === 0 && (advance > 0 || framesDirty)) composite(screen);
    }
    const ready = !!studio || decoded.has(0);
    const cut = ready ? ease(.16, .305, p) : ease(.56, .72, p);
    device.style.transform = 'translate(-50%, -50%) translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + filmWidth / w + ')';
    device.style.opacity = ready ? String(ease(.01,.095,p)) : "0";
    tech.style.opacity = String(ease(.76, .98,p) * (1 - exitStack));
    stage.style.setProperty("--backdrop",String(1 - ease(.12,.9,progress)));
    scenery.style.setProperty("--drift",String(1-ease(.01,.16,p)));
    scenery.style.transform = 'translate(-50%, -50%) translate3d(0,' + dy + 'px,0) scale(' + scale + ')';
    scenery.style.opacity = String(1 - cut);
    opening.style.setProperty("--phone-cover", String(1 - ease(.012,.13,p)));
    tint.style.opacity = String(1 - ease(.015,.255,p));
    identity.style.opacity = String(1 - fade);
    identity.style.transform = 'translate3d(0,' + (-h * .08 * fade) + 'px,0) scale(' + (1 - .17 * fade) + ')';
    footer.style.opacity = String(1 - ease(0, .125, p));
    const off = p > .19;
    if (actions.inert !== off) actions.inert = off;
    if (footer.inert !== (p > .1)) footer.inert = p > .1;
    opening.style.pointerEvents = off ? 'none' : '';
    copy.style.opacity = String(enterText * (1 - exitStack));
    copy.style.transform = 'translate3d(0,' + ((1 - enterText) * 38 - exitStack*h*.17) + 'px,0)';
  }
  // A time-based low-pass filter keeps trackpads and mouse wheels consistent.
  function step(now) {
    tickId = 0;
    if (!enabled) return;
    const delta = lastTick ? Math.min(50, now - lastTick) : 16;
    lastTick = now;
    displayed += (target - displayed) * (1 - Math.exp(-delta / (window.portfolioLenis ? 23 : 55)));
    if (Math.abs(displayed - target) < .00025) displayed = target;
    draw(displayed);
    if (displayed !== target) tickId = requestAnimationFrame(step);
    else { lastTick = 0; stage.classList.remove("moving"); }
  }
  function position() {
    return Math.min(layout.limit,Math.max(0,(scrollY-layout.start)/layout.length));
  }
  let scrubber = null;
  function follow(progress) {
    if (!enabled) return;
    target = typeof progress === "number" ? progress * layout.limit : position();
    if (target === displayed || tickId) return;
    stage.classList.add("moving");
    tickId = requestAnimationFrame(step);
  }
  function teardown() {
    enabled = false;
    scrubber?.kill();
    scrubber = null;
    cancelAnimationFrame(tickId);
    tickId = lastTick = 0;
    arrange(false);
    resetFrames();
    stage.style.removeProperty("--backdrop");
    tech.removeAttribute("style");
    stage.classList.remove("moving");
    reel.classList.remove("cinema");
    for (const el of [opening, identity, footer, device, scenery, tint, copy]) el.removeAttribute("style");
    footer.inert = actions.inert = false;
  }
  function configure() {
    const restrict = broken || reduce.matches || compact.matches || connection?.saveData ||
        /(^|-)2g$/.test(connection?.effectiveType || "");
    if (!supportsReel || restrict) { if (enabled) teardown(); return; }
    reel.classList.add("cinema");
    arrange(wide.matches);
    const bounds = stage.getBoundingClientRect();
    const dest = dock.getBoundingClientRect();
    const words = {top:bounds.top+copy.offsetTop,bottom:bounds.top+copy.offsetTop+copy.offsetHeight};
    const strip = reel.getBoundingClientRect();
    // Fall back to normal document flow if the reader uses large text.
    if (Math.min(dest.top, words.top) < bounds.top + 45 || Math.max(dest.bottom, words.bottom) > bounds.bottom + 2 ||
        identity.offsetHeight > bounds.height - 116 || spacer.offsetHeight < 1) {
      teardown(); return;
    }
    const w = bounds.width, h = bounds.height;
    layout = {
      w, h, start:strip.top + scrollY, length:spacer.offsetHeight, span:work.offsetWidth,
      limit:presentation ? (strip.height-h)/spacer.offsetHeight : 1,
      x:dest.left - bounds.left + (dest.width - w) / 2,
      y:dest.top - bounds.top + (dest.height - h) / 2,
      endWidth:dest.width, sceneWidth:Math.max(w,h*16/9)+1
    };
    scenery.style.width = layout.sceneWidth + 'px';
    enabled = true;
    measureProjects();
    if (window.ScrollTrigger && window.gsap) {
      // ScrollTrigger maps the sticky scene, including the currently filtered
      // gallery, onto a continuous reversible camera track.
      if (scrubber) scrubber.refresh();
      else {
        gsap.registerPlugin(ScrollTrigger);
        scrubber = ScrollTrigger.create({
          trigger:reel, start:() => layout.start,
          end:() => layout.start + layout.length*layout.limit,
          onUpdate:self => follow(self.progress)
        });
      }
    }
    if (studio) studio.resize(layout.w);
    else prepareStudio();
    displayed = target = position();
    draw(displayed);
    scheduleFrames();
  }
  function refresh() {
    cancelAnimationFrame(resizeId);
    resizeId = requestAnimationFrame(configure);
  }
  configure();
  document.addEventListener("projectschange",refresh);
  for (const img of work.querySelectorAll(".mini-screen, .aw-overview")) {
    img.addEventListener("load",() => { if (enabled && presentation && displayed > 1) draw(displayed); });
  }
  if (window.ResizeObserver) new ResizeObserver(refresh).observe(work);
  window.addEventListener("scroll", () => { if (!scrubber) follow(); }, {passive:true});
  window.addEventListener("resize", refresh);
  window.addEventListener("pageshow", refresh);
  reduce.addEventListener("change", refresh);
  connection?.addEventListener?.("change", refresh);
  document.fonts?.ready.then(refresh);
})();
