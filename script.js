"use strict";
document.documentElement.classList.add("js");

const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector("#site-nav");
const navLinks = [...nav.querySelectorAll("a")];
function toggleMenu(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  nav.classList.toggle("open", open);
}
menuButton.addEventListener("click", () => toggleMenu(menuButton.getAttribute("aria-expanded") !== "true"));
navLinks.forEach(link => link.addEventListener("click", () => toggleMenu(false)));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    toggleMenu(false); menuButton.focus();
  }
});
document.addEventListener("click", event => {
  if (!event.target.closest(".nav-shell")) toggleMenu(false);
});
matchMedia("(min-width: 761px)").addEventListener("change", event => { if (event.matches) toggleMenu(false); });

const reveals = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) { entry.target.classList.add("visible"); observer.unobserve(entry.target); }
    }
  }, {threshold: 0.08, rootMargin: "0px 0px -20px 0px"});
  reveals.forEach(el => observer.observe(el));
} else reveals.forEach(el => el.classList.add("visible"));

const pageSections = navLinks.map(link => document.querySelector(link.getAttribute("href")));
const progress = document.querySelector(".scroll-progress");
const header = document.querySelector("#header");
let queued = false;
function handleScroll() {
  queued = false;
  header.classList.toggle("scrolled", window.scrollY > 40);
  const total = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.transform = "scaleX(" + (total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0) + ")";
  let active = pageSections[0];
  for (const sec of pageSections) {
    if (sec.getBoundingClientRect().top <= Math.max(header.offsetHeight + 8, window.innerHeight * .32)) active = sec;
  }
  if (total > 0 && window.scrollY >= total - 20) active = pageSections.at(-1);
  navLinks.forEach(link => {
    const isActive = link.getAttribute("href") === "#" + active.id;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current","location"); else link.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(handleScroll); } }, {passive:true});
window.addEventListener("resize", handleScroll);
handleScroll();

const filterButtons = [...document.querySelectorAll(".filter")];
const projects = [...document.querySelectorAll(".project")];
filterButtons.forEach(button => button.addEventListener("click", () => {
  const selection = button.dataset.filter;
  filterButtons.forEach(item => {
    const isActive = item === button;
    item.setAttribute("aria-pressed", String(isActive));
    item.classList.toggle("active", isActive);
  });
  projects.forEach(project => {
    project.hidden = selection !== "all" && !project.dataset.category.split(" ").includes(selection);
    if (!project.hidden) project.classList.add("visible");
  });
  handleScroll();
  document.dispatchEvent(new Event("projectschange"));
}));

const copyButton = document.querySelector("#copy-email");
const copyFeedback = document.querySelector("#copy-feedback");
let copyTimeout;
copyButton.addEventListener("click", async () => {
  const email = "sairaj.watkar2013@gmail.com";
  try {
    if (!navigator.clipboard) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(email);
    copyButton.textContent = "Copied";
    copyFeedback.textContent = "Email address copied.";
  } catch {
    const text = document.createElement("textarea");
    text.value = email; text.setAttribute("readonly", ""); text.style.position = "fixed"; text.style.opacity = "0";
    document.body.append(text); text.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    text.remove(); copyButton.focus();
    copyFeedback.textContent = copied ? "Email address copied." : "You can select and copy the email address above.";
    if (copied) copyButton.textContent = "Copied";
  }
  clearTimeout(copyTimeout);
  copyTimeout = setTimeout(() => { copyButton.textContent = "Copy"; copyFeedback.textContent = ""; }, 2800);
});
document.querySelector("#year").textContent = new Date().getFullYear();

// Links open the image directly on browsers without modal dialog support.
(() => {
  const modal = document.querySelector("#preview");
  if (!modal?.showModal) return;
  const holder = modal.querySelector(".preview-image");
  const type = modal.querySelector(".preview-bar span");
  let opener;
  document.querySelectorAll(".concept-link").forEach(link => {
    link.addEventListener("click", event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      const card = link.closest("article");
      const demo = link.dataset.demo === "anant" && typeof window.mountAnant === "function";
      modal.classList.toggle("has-editor",demo);
      type.textContent = demo ? "Interactive demo" : link.dataset.demo ? "Editor preview" : "Interface concept";
      if (demo) window.mountAnant(holder);
      else {
        const image = card.querySelector(".mini-screen").cloneNode();
        image.removeAttribute("class");
        holder.replaceChildren(image);
      }
      modal.querySelector("h2").textContent = card.querySelector("h3").textContent;
      opener = link;
      modal.showModal();
      window.portfolioLenis?.stop();
      document.documentElement.classList.add("preview-open");
    });
  });
  modal.addEventListener("click", e => {
    if (e.target !== modal) return;
    const rect = modal.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) modal.close();
  });
  modal.addEventListener("close", () => {
    document.documentElement.classList.remove("preview-open");
    window.portfolioLenis?.start();
    opener?.focus({preventScroll:true});
    holder.replaceChildren();
    modal.classList.remove("has-editor");
  });
})();
