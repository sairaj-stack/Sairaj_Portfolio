/* A self-contained version of the AnantWebs gallery editor. Every open
   starts with a fresh template. Changes never leave this dialog. */
(() => {
  "use strict";
  function mount(holder) {
    const template = document.getElementById("anant-demo");
    holder.replaceChildren(template.content.cloneNode(true));
    const root = holder.querySelector(".aw");
    const find = selector => root.querySelector(selector);
    const control = name => find('[data-aw="'+name+'"]');
    const setting = name => find('[name="'+name+'"]');
    const panel = find(".aw-panel");
    const page = find(".aw-page");
    const form = find(".aw-config");
    const modules = find(".aw-modules");
    const menu = find(".aw-menu");
    const search = find(".aw-search");
    const cards = [...root.querySelectorAll(".aw-cards > div")];
    const notice = find(".aw-tools p");
    const small = () => matchMedia("(max-width: 800px)").matches;
    let returnTo;
    let saved = {heading:setting("heading").value,columns:"3",search:false,title:true,description:false};
    const setMenu = open => {
      menu.hidden = !open;
      control("menu").setAttribute("aria-expanded",String(open));
    };
    function filter() {
      const query = search.hidden ? "" : search.value.trim().toLowerCase();
      for (const card of cards) {
        const text = card.dataset.search+" "+card.textContent.toLowerCase();
        card.hidden = !text.includes(query);
      }
      find(".aw-empty").hidden = cards.some(card => !card.hidden);
    }
    function render(model) {
      const title = find(".aw-title");
      title.hidden = !model.title;
      title.textContent = model.heading;
      find(".aw-cards").style.setProperty("--aw-cols",model.columns);
      search.hidden = !model.search;
      if (search.hidden) search.value = "";
      for (const card of cards) card.querySelector("p").hidden = !model.description;
      filter();
    }
    function read() {
      return {
        heading:setting("heading").value, columns:setting("columns").value,
        search:setting("search").checked,title:setting("title").checked,
        description:setting("description").checked
      };
    }
    function restore() {
      setting("heading").value = saved.heading;
      setting("columns").value = saved.columns;
      for (const name of ["search","title","description"]) setting(name).checked = saved[name];
      render(saved);
    }
    function closePanel(focus = true) {
      if (panel.hidden) return;
      panel.hidden = true;
      page.inert = false;
      root.classList.remove("aw-open");
      control("mode").disabled = false;
      restore();
      if (focus) returnTo?.focus({preventScroll:true});
    }
    function openPanel(config, button) {
      if (panel.hidden) returnTo = button;
      panel.hidden = false;
      panel.scrollTop = 0;
      form.hidden = !config;
      modules.hidden = config;
      const heading = find(".aw-panel-top strong");
      heading.textContent = config ? "Module Config — Articles Gallery" : "Modules — content";
      root.classList.add("aw-open");
      if (small()) page.inert = true;
      control("mode").disabled = small();
      heading.focus({preventScroll:true});
    }
    function mode(preview) {
      if (!panel.hidden && !form.hidden) saved = read();
      closePanel(false);
      root.classList.toggle("aw-preview",preview);
      control("mode").textContent = preview ? "Edit page" : "Preview page";
      notice.textContent = preview ? "Page preview" : "Try a layout. Changes stay in this demo.";
      control("mode").focus({preventScroll:true});
    }
    search.addEventListener("input",filter);
    form.addEventListener("input", () => render(read()));
    form.addEventListener("change", () => render(read()));
    form.addEventListener("submit", event => {
      event.preventDefault();
      saved = read();
      closePanel();
      notice.textContent = "Gallery updated in this demo.";
    });
    control("copy").addEventListener("input",e => { find(".aw-copy").textContent = e.target.value; });
    root.addEventListener("click", event => {
      const button = event.target.closest("[data-aw]");
      const action = button?.dataset.aw;
      if (action !== "menu") setMenu(false);
      switch(action) {
        case "menu": setMenu(menu.hidden); break;
        case "edit": mode(false); break;
        case "preview": mode(true); break;
        case "mode": mode(!root.classList.contains("aw-preview")); break;
        case "reset": mount(holder); holder.querySelector('[data-aw="reset"]').focus({preventScroll:true}); break;
        case "modules":
          find(".aw-modules [data-aw=add]").textContent = find(".aw-extra").hidden ? "+ Add" : "Edit";
          openPanel(false,button); break;
        case "settings": openPanel(true,button); break;
        case "close": closePanel(); break;
        case "add":
          closePanel(false);
          find(".aw-extra").hidden = false;
          if (!control("copy").value) control("copy").value = "Welcome to our website";
          find(".aw-copy").textContent = control("copy").value;
          control("copy").focus();
          control("copy").select();
          notice.textContent = "Edit the text, then preview the page.";
          break;
        case "remove":
          find(".aw-extra").hidden = true;
          control("copy").value = "";
          control("modules").focus({preventScroll:true});
          notice.textContent = "Article removed from this demo.";
          break;
      }
    });
    root.onkeydown = e => {
      if (e.key !== "Escape") return;
      if (!menu.hidden) {setMenu(false);control("menu").focus();}
      else if (!panel.hidden) closePanel();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(() => {
        page.inert = control("mode").disabled = !panel.hidden && small();
      });
      observer.observe(root);
      const cleanup = () => observer.disconnect();
      holder.closest("dialog").addEventListener("close",cleanup,{once:true});
      control("reset").addEventListener("click",cleanup,{once:true});
    }
    render(saved);
  }
  window.mountAnant = mount;
})();
