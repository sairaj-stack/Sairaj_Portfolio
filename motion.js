/* GSAP and Lenis enhance native navigation without taking over touch,
   keyboard navigation, browser history or reduced-motion layouts. */
(() => {
  "use strict";
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const preferences = gsap.matchMedia();
  const header = document.getElementById("header");
  const reel = document.querySelector(".reel");
  const lightweight = navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType || "");
  if (lightweight) return;
  preferences.add("(prefers-reduced-motion: no-preference) and (pointer: fine) and (min-width: 761px)", () => {
    if (!window.Lenis) return;
    const lenis = new Lenis({lerp:.115,smoothWheel:true,syncTouch:false,autoRaf:false});
    window.portfolioLenis = lenis;
    if (document.querySelector("#preview[open]")) lenis.stop();
    const render = seconds => lenis.raf(seconds * 1000);
    lenis.on("scroll",ScrollTrigger.update);
    gsap.ticker.add(render);
    gsap.ticker.lagSmoothing(0);
    function go(e) {
      const link = e.target.closest('a[href^="#"]');
      if (!link || link.matches(".skip") || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      const section = document.getElementById(link.hash.slice(1));
      if (!section) return;
      e.preventDefault();
      if (location.hash !== link.hash) {
        try { history.pushState(null,"",link.hash); }
        catch { /* Some browsers restrict history for local files. */ }
      }
      // A long jump through the laptop reveal gets more time than a small one.
      const distance = Math.abs(section.getBoundingClientRect().top);
      lenis.scrollTo(section, {
        offset:-header.offsetHeight,
        duration:Math.min(1.9,.65+distance/innerHeight*.28),
        easing:t => 1-Math.pow(1-t,3),
        onComplete() {
          section.setAttribute("tabindex","-1");
          section.focus({preventScroll:true});
          section.addEventListener("blur", () => section.removeAttribute("tabindex"),{once:true});
        }
      });
    }
    document.addEventListener("click",go);
    return () => {
      document.removeEventListener("click",go);
      gsap.ticker.remove(render);
      lenis.destroy();
      window.portfolioLenis = null;
    };
  });

  preferences.add("(prefers-reduced-motion: no-preference)", () => {
    const scrub = (trigger,start,end) => ({trigger,start,end,scrub:.22,invalidateOnRefresh:true});
    gsap.from(".tech-orbit span", {
      y:46,scale:.56,rotation:-20,stagger:.06,ease:"power2.out",
      scrollTrigger:scrub(reel, () => document.querySelector(".travel-spacer").offsetHeight*.74,
        () => Math.max(1,document.querySelector(".travel-spacer").offsetHeight))
    });
    document.querySelectorAll(".mini-laptop").forEach(el => {
      gsap.fromTo(el, {rotationX:15,scale:.82,yPercent:12}, {
        rotationX:0,scale:1,yPercent:0,ease:"power1.out",scrollTrigger:scrub(el.closest("article"),"top 96%","top 42%")
      });
    });
    gsap.from(".role-points li",{
      opacity:.35,x:18,stagger:.18,ease:"power2.out",
      scrollTrigger:scrub(".role-points","top 95%","bottom 78%")
    });
    gsap.fromTo(".about-photo img",{scale:1.21,yPercent:5},{
      scale:1,yPercent:0,ease:"none",scrollTrigger:scrub(".about-photo","top bottom","bottom 32%")
    });
    gsap.fromTo(".timeline",{"--fill":0},{"--fill":1,ease:"none",
      scrollTrigger:scrub(".timeline","top 84%","bottom 56%")});
    gsap.from(".skill-icon",{y:17,rotation:-12,scale:.85,stagger:.17,
      scrollTrigger:scrub(".skills-panel","top 80%","bottom 76%")});
  });
  let frame;
  function refresh() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      window.portfolioLenis?.resize();
      ScrollTrigger.refresh();
    });
  }
  document.addEventListener("projectschange",refresh);
  document.fonts?.ready.then(refresh);
  window.addEventListener("pageshow",refresh);
})();
