(() => {
  const tabs = ["about", "experience", "boring", "portfolio", "classic"];
  const panels = Object.fromEntries(tabs.map(t => [t, document.getElementById("tab-" + t)]));
  const typed = document.getElementById("typed");
  const log = document.getElementById("log");
  const cli = document.getElementById("cli");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = null;
  let typingTimer = null;

  /* ---------- typing effect for the command line ---------- */
  function typeCmd(text) {
    clearInterval(typingTimer);
    if (reduced) { typed.textContent = text; return; }
    typed.textContent = "";
    let i = 0;
    typingTimer = setInterval(() => {
      typed.textContent = text.slice(0, ++i);
      if (i >= text.length) clearInterval(typingTimer);
    }, 38);
  }

  /* ---------- tab switching ---------- */
  function show(tab, { scroll = true, keepQuery = false } = {}) {
    if (!panels[tab]) tab = "about";
    if (!keepQuery && q) { q.value = ""; clearMarks(); qWrap.classList.remove("active"); }
    if (tab === current) return;
    current = tab;
    tabs.forEach(t => (panels[t].hidden = t !== tab));
    document.querySelectorAll(".tabs a").forEach(a =>
      a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    typeCmd(panels[tab].dataset.cmd);
    if (location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab);
    const activeTab = document.querySelector('.tabs a[aria-current="page"]');
    if (activeTab) activeTab.scrollIntoView({ block: "nearest", inline: "center" });
    if (tab === "about") setTimeout(initMap, 0);
    if (scroll) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }

  // sections that live inside a tab (old #story links land here too)
  const anchors = { story: "about", project: "about", skills: "boring" };
  function jump(id) {
    show(anchors[id] || "about", { scroll: false });
    setTimeout(() => document.getElementById(id).scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }), 60);
  }
  const route = h => (anchors[h] ? jump(h) : show(h));

  document.querySelectorAll("[data-tab]").forEach(a =>
    a.addEventListener("click", e => { e.preventDefault(); show(a.dataset.tab); }));
  window.addEventListener("hashchange", () => route(location.hash.slice(1)));

  /* ---------- my story: map ---------- */
  let map = null;
  function initMap() {
    if (map || !window.L) { map && map.invalidateSize(); return; }
    const el = document.getElementById("map");
    const QIL = [35.57913, 45.37223], SLE = [35.5613, 45.4373], BOS = [42.3601, -71.0589];
    const touch = matchMedia("(pointer: coarse)").matches;
    // on phones, one-finger drags scroll the page until the map is tapped
    map = L.map(el, { center: QIL, zoom: 13, scrollWheelZoom: false, worldCopyJump: true, dragging: !touch });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    const pin = (ll, label, alt) => L.marker(ll, {
      icon: L.divIcon({ className: "pin" + (alt ? " alt" : ""), iconSize: [0, 0],
        html: `${alt ? "" : '<i class="ghost"></i>'}<i></i><span class="pin-label">${label}</span>` }),
      keyboard: false,
    }).addTo(map);
    pin(QIL, "QILYASAN");
    pin(BOS, "BOSTON", true);
    const line = L.polyline([QIL, BOS], { color: "#ececec", weight: 2, dashArray: "6 8", opacity: 0 }).addTo(map);
    const views = {
      qilyasan: () => map.flyTo(QIL, 13, { animate: !reduced }),
      slemani: () => map.flyTo(SLE, 11, { animate: !reduced }),
      boston: () => map.flyTo(BOS, 12, { animate: !reduced }),
      journey: () => map.flyToBounds(L.latLngBounds([QIL, BOS]).pad(0.15), { animate: !reduced }),
    };
    const btns = [...document.querySelectorAll(".brut-btns button")];
    btns.forEach(b => b.addEventListener("click", () => {
      btns.forEach(x => x.setAttribute("aria-pressed", x === b));
      line.setStyle({ opacity: b.dataset.view === "journey" ? 0.9 : 0 });
      views[b.dataset.view]();
    }));
    const state = document.getElementById("map-state");
    const cur = document.getElementById("map-cursor");
    const live = on => { el.classList.toggle("live", on); state.classList.toggle("on", on); state.textContent = on ? "COLOR" : "B/W"; };
    el.addEventListener("mouseenter", () => live(true));
    el.addEventListener("mouseleave", () => live(false));
    el.addEventListener("focus", () => { live(true); map.scrollWheelZoom.enable(); });
    el.addEventListener("blur", () => { live(false); map.scrollWheelZoom.disable(); });
    map.on("click", () => { map.scrollWheelZoom.enable(); map.dragging.enable(); live(true); });
    map.on("mousemove", e => { cur.textContent = `${e.latlng.lat.toFixed(4)} , ${e.latlng.lng.toFixed(4)}`; });
  }

  /* ---------- search (top prompt) ---------- */
  const q = document.getElementById("q");
  const qWrap = q.parentElement;
  const results = document.getElementById("results");
  const tabOf = el => el.closest(".panel").id.replace("tab-", "");
  const labelOf = el => {
    const h = el.querySelector("h1, h2, h3, span");
    const org = el.querySelector(".org");
    let t = (h ? h.textContent : "").replace(/^#\s*/, "").trim();
    if (org) t += " @ " + org.textContent.trim();
    return t;
  };
  // every block a visitor might be looking for
  const units = [
    ...document.querySelectorAll("#tab-about .hero, #project, .story-text, #tab-about .brut, #music, #tab-boring .block, #tab-experience .job, #gallery li, #tab-classic")
  ].map(el => ({
    el,
    tab: tabOf(el),
    label: el.matches("#tab-about .hero") ? "Contact" : el.matches("#music") ? "Spotify" : el.matches("#project") ? "Ficsation" : el.matches(".brut") ? "Map" : el.matches(".story-text") ? "My Story" : el.matches(".downloads") ? "Resume" : labelOf(el),
    body: el.textContent.replace(/\s+/g, " ").trim(),
    get text() { return (el.dataset.keywords || "") + " " + this.body; },
  }));
  let hits = [];
  let sel = 0;

  function search(term) {
    const words = term.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return units
      .map(u => {
        const hay = u.text.toLowerCase(), lab = u.label.toLowerCase();
        if (!words.every(w => hay.includes(w) || u.tab.includes(w))) return null;
        let score = 0;
        words.forEach(w => {
          if (lab.includes(w)) score += 3;
          if (u.tab.startsWith(w)) score += 2;
          if (new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(hay)) score += 2;
          if (hay.includes(w)) score += 1;
        });
        return { u, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .map(r => r.u);
  }

  function snippet(text, word) {
    const i = text.toLowerCase().indexOf(word);
    if (i < 0) return esc(text.slice(0, 80));
    const start = Math.max(0, i - 30);
    const s = text.slice(start, i + 60);
    const re = new RegExp("(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
    return (start ? "…" : "") + esc(s).replace(re, "<mark>$1</mark>");
  }

  function render() {
    const term = q.value.trim();
    qWrap.classList.toggle("active", q.value.length > 0 || document.activeElement === q);
    if (!term) { results.hidden = true; q.setAttribute("aria-expanded", "false"); return; }
    hits = search(term).slice(0, 8);
    sel = 0;
    const first = term.toLowerCase().split(/\s+/)[0];
    results.innerHTML = hits.length
      ? hits.map((h, i) =>
          `<li role="option" id="r${i}" data-i="${i}"${i === sel ? ' class="on" aria-selected="true"' : ""}>` +
          `<span class="sec">${h.tab}/</span><b>${esc(h.label)}</b><span class="snip">${snippet(h.body, first)}</span></li>`).join("")
      : `<li class="none">no matches for "${esc(term)}". try: klaviyo, mcp, python, education, art</li>`;
    results.hidden = false;
    q.setAttribute("aria-expanded", "true");
    q.setAttribute("aria-activedescendant", hits.length ? "r0" : "");
  }

  function move(d) {
    if (!hits.length) return;
    sel = (sel + d + hits.length) % hits.length;
    results.querySelectorAll("li").forEach((li, i) => {
      li.classList.toggle("on", i === sel);
      li.setAttribute("aria-selected", i === sel);
    });
    q.setAttribute("aria-activedescendant", "r" + sel);
    results.children[sel].scrollIntoView({ block: "nearest" });
  }

  function clearMarks() {
    document.querySelectorAll("main .panel mark").forEach(m => m.replaceWith(m.textContent));
    document.querySelectorAll("main .panel").forEach(p => p.normalize());
  }
  function markIn(el, words) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const re = new RegExp("(" + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "ig");
    nodes.forEach(n => {
      if (!re.test(n.nodeValue) || n.parentElement.closest("script, style, mark")) return;
      re.lastIndex = 0;
      const span = document.createElement("span");
      span.innerHTML = esc(n.nodeValue).replace(re, "<mark>$1</mark>");
      n.replaceWith(...span.childNodes);
    });
  }

  function go(i) {
    const h = hits[i];
    if (!h) return;
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    results.hidden = true;
    q.setAttribute("aria-expanded", "false");
    clearMarks();
    show(h.tab, { scroll: false, keepQuery: true });
    markIn(h.el, words);
    h.el.classList.remove("found"); void h.el.offsetWidth; h.el.classList.add("found");
    setTimeout(() => h.el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" }), 30);
  }

  q.addEventListener("input", render);
  q.addEventListener("focus", render);
  q.addEventListener("blur", () => setTimeout(() => { results.hidden = true; qWrap.classList.toggle("active", q.value.length > 0); }, 150));
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Escape") { q.value = ""; clearMarks(); render(); q.blur(); }
  });
  document.getElementById("search").addEventListener("submit", e => { e.preventDefault(); go(sel); });
  results.addEventListener("mousedown", e => {
    const li = e.target.closest("li[data-i]");
    if (li) { e.preventDefault(); go(+li.dataset.i); }
  });

  /* ---------- keyboard shortcuts ---------- */
  document.addEventListener("keydown", e => {
    if (!lb.hidden) return;
    const inInput = document.activeElement === cli || document.activeElement === q;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!inInput && /^[1-5]$/.test(e.key)) { show(tabs[+e.key - 1]); return; }
    if (!inInput && e.key === "/") { e.preventDefault(); window.scrollTo({ top: 0 }); q.focus(); }
    if (!inInput && e.key === ":") { e.preventDefault(); cli.focus(); cli.scrollIntoView({ block: "center" }); }
  });

  /* ---------- tiny shell ---------- */
  const history_ = [];
  let hIdx = 0;
  const say = (cls, html) => {
    const p = document.createElement("p");
    p.className = "line " + cls;
    p.innerHTML = html;
    log.appendChild(p);
  };
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const commands = {
    help: () =>
      "available commands:\n" +
      "  whoami       home\n" +
      "  project      what I'm building now\n" +
      "  boring       resume: summary, education, skills\n" +
      "  work         work history\n" +
      "  story        where I come from\n" +
      "  art          art portfolio\n" +
      "  prev         previous version of this site\n" +
      "  skills       jump to skills\n" +
      "  search <kw>  find a keyword anywhere on the site\n" +
      "  resume       open the PDF resume\n" +
      "  github       open github.com/Jazny\n" +
      "  email        write me an email\n" +
      "  spotify      what I'm listening to\n" +
      "  linkedin     open linkedin.com/in/sonaz-jazny\n" +
      "  ls           list sections\n" +
      "  clear        clear this log\n" +
      "tip: press 1-5 to switch tabs, / to search the site, : to focus this prompt",
    project: () => { jump("project"); return "Ficsation, in development"; },
    boring: () => { show("boring"); return "cat resume.txt (you asked for it)"; },
    whoami: () => { show("about"); return "Sonaz Jazny, AI Enablement Engineer @ Klaviyo, Boston MA"; },
    about: () => commands.whoami(),
    experience: () => { show("experience"); return "opening experience.log"; },
    story: () => { jump("story"); return "reading my_story.md"; },
    portfolio: () => { show("portfolio"); return "listing ./portfolio"; },
    classic: () => { show("classic"); return "checking out v1-handwritten"; },
    skills: () => {
      jump("skills");
      return "MCP servers, LLM agents, Python, TypeScript, C#, ASP.NET, Angular, Kubernetes, Azure, Kafka";
    },
    resume: () => { window.open("resources/sjazny.pdf", "_blank", "noopener"); return "opening sjazny.pdf"; },
    github: () => { window.open("https://github.com/Jazny", "_blank", "noopener"); return "opening github.com/Jazny"; },
    linkedin: () => { window.open("https://www.linkedin.com/in/sonaz-jazny", "_blank", "noopener"); return "opening linkedin.com/in/sonaz-jazny"; },
    spotify: () => { window.open("https://open.spotify.com/user/jazzyquinn", "_blank", "noopener"); return "opening spotify: jazzyquinn"; },
    email: () => { location.href = "mailto:sjazny@gmail.com"; return "sjazny@gmail.com"; },
    ls: () => "home/  work.log  boring/  art/  prev/  sjazny.pdf",
    pwd: () => "/home/sonaz",
    date: () => new Date().toString(),
    echo: args => esc(args.join(" ")),
    sudo: () => "nice try.",
    exit: () => "there is no escape. try 'classic' instead.",
    search: args => {
      if (!args.length) return "usage: search &lt;keyword&gt;";
      q.value = args.join(" "); render();
      const n = hits.length;
      if (n) go(0);
      return n ? `${n} match${n > 1 ? "es" : ""}. jumped to the first one` : `no matches for "${esc(args.join(" "))}"`;
    },
    find: args => commands.search(args),
    grep: args => commands.search(args),
    work: () => commands.experience(),
    art: () => commands.portfolio(),
    prev: () => commands.classic(),
    clear: () => { log.innerHTML = ""; return null; },
  };
  commands.cd = args => {
    const target = (args[0] || "").replace(/[./]/g, "").toLowerCase();
    if (!target || target === "~") return commands.whoami();
    if (target === "home") return commands.whoami();
    if (commands[target] && tabs.includes(target === "whoami" ? "about" : target)) return commands[target]();
    return `cd: no such directory: ${esc(args[0])}`;
  };
  commands.cat = args => {
    const f = (args[0] || "").toLowerCase();
    if (f.startsWith("experience")) return commands.experience();
    if (f.startsWith("sjazny")) return commands.resume();
    if (f.startsWith("my_story") || f.startsWith("story")) return commands.story();
    return f ? `cat: ${esc(args[0])}: no such file` : "usage: cat &lt;file&gt;";
  };

  document.getElementById("prompt").addEventListener("submit", e => {
    e.preventDefault();
    const raw = cli.value.trim();
    cli.value = "";
    if (!raw) return;
    history_.push(raw); hIdx = history_.length;
    const [name, ...args] = raw.split(/\s+/);
    say("in", "~ $ " + esc(raw));
    const fn = commands[name.toLowerCase()];
    if (!fn) { say("err", `command not found: <b>${esc(name)}</b>. try 'help'`); }
    else { const out = fn(args); if (out) say("out", out); }
    cli.scrollIntoView({ block: "nearest" });
  });

  cli.addEventListener("keydown", e => {
    if (e.key === "ArrowUp" && hIdx > 0) { cli.value = history_[--hIdx]; e.preventDefault(); }
    else if (e.key === "ArrowDown") { hIdx = Math.min(history_.length, hIdx + 1); cli.value = history_[hIdx] || ""; e.preventDefault(); }
    else if (e.key === "Tab") {
      const v = cli.value.toLowerCase();
      const hit = v && Object.keys(commands).find(c => c.startsWith(v));
      if (hit) { cli.value = hit; e.preventDefault(); }
    }
    else if (e.key === "Escape") cli.blur();
  });

  /* ---------- lightbox ---------- */
  const lb = document.getElementById("lightbox");
  const lbImg = lb.querySelector("img");
  const lbCap = lb.querySelector("figcaption");
  const items = [...document.querySelectorAll("#gallery button")];
  let idx = 0;
  let lastFocus = null;

  function openLb(i) {
    idx = (i + items.length) % items.length;
    const b = items[idx];
    const title = b.querySelector("span").textContent;
    lbImg.src = b.querySelector("img").src; // show thumb instantly
    const full = new Image();
    full.onload = () => { if (items[idx] === b) lbImg.src = full.src; };
    full.src = b.dataset.full;
    lbImg.alt = title;
    lbCap.innerHTML = `<b>${esc(title)}</b>  [${idx + 1}/${items.length}]`;
    if (lb.hidden) { lastFocus = document.activeElement; lb.hidden = false; document.body.style.overflow = "hidden"; lb.querySelector(".lb-close").focus(); }
  }
  function closeLb() { lb.hidden = true; document.body.style.overflow = ""; lastFocus && lastFocus.focus(); }

  items.forEach((b, i) => b.addEventListener("click", () => openLb(i)));
  lb.querySelector(".lb-close").addEventListener("click", closeLb);
  lb.querySelector(".lb-prev").addEventListener("click", () => openLb(idx - 1));
  lb.querySelector(".lb-next").addEventListener("click", () => openLb(idx + 1));
  lb.addEventListener("click", e => { if (e.target === lb) closeLb(); });
  document.addEventListener("keydown", e => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    else if (e.key === "ArrowLeft") openLb(idx - 1);
    else if (e.key === "ArrowRight") openLb(idx + 1);
  });

  /* ---------- photo deck ---------- */
  document.querySelectorAll(".deck").forEach(deck => {
    let cards = [...deck.querySelectorAll("img")];
    let busy = false, timer = null;
    const layout = () => cards.forEach((c, i) => c.style.setProperty("--i", i));
    layout();
    const next = () => {
      if (busy) return;
      const top = cards[0];
      if (reduced) { cards.push(cards.shift()); layout(); return; }
      busy = true;
      top.classList.add("flip");
      setTimeout(() => { cards.push(cards.shift()); layout(); }, 330);
      setTimeout(() => { top.classList.remove("flip"); busy = false; }, 720);
    };
    const start = () => { if (!timer && !reduced) { next(); timer = setInterval(next, 1700); } };
    const stop = () => { clearInterval(timer); timer = null; };
    deck.addEventListener("mouseenter", start);
    deck.addEventListener("mouseleave", stop);
    // touch and keyboard: each tap fans the deck and deals the next photo
    deck.addEventListener("click", () => { deck.classList.add("open"); next(); });
    deck.addEventListener("blur", () => deck.classList.remove("open"));
    // warm the lazy images so the first shuffle doesn't flash
    deck.addEventListener("pointerenter", () => cards.forEach(c => (c.loading = "eager")), { once: true });
  });

  /* ---------- job descriptions: preview, then print ---------- */
  document.querySelectorAll(".job").forEach((job, n) => {
    const list = job.querySelector(".list");
    if (!list || list.children.length < 2) return;
    list.id = list.id || "desc-" + n;
    job.classList.add("clip");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "print";
    btn.setAttribute("aria-controls", list.id);
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = "PRINT DESCRIPTION";
    list.after(btn);
    btn.addEventListener("click", () => {
      const open = job.classList.toggle("open");
      btn.setAttribute("aria-expanded", open);
      btn.textContent = open ? "CLOSE" : "PRINT DESCRIPTION";
    });
  });

  /* ---------- spotify crate ---------- */
  const sp = document.getElementById("spotify");
  if (sp) {
    const np = document.getElementById("np");
    const crate = [...document.querySelectorAll(".deckr-crate button")];
    crate.forEach(b => b.addEventListener("click", () => {
      crate.forEach(x => x.setAttribute("aria-selected", x === b));
      sp.src = `https://open.spotify.com/embed/playlist/${b.dataset.pl}?utm_source=generator&theme=0`;
      sp.title = "Spotify playlist: " + b.textContent;
      np.textContent = b.textContent;
    }));
  }

  /* ---------- name: letters stamp in ---------- */
  const slab = document.querySelector(".slab");
  if (slab) {
    const text = slab.textContent;
    slab.textContent = "";
    [...text].forEach((ch, i) => {
      const s = document.createElement("span");
      s.className = "ch";
      s.setAttribute("aria-hidden", "true");
      s.textContent = ch === " " ? "\u00a0" : ch;
      s.style.setProperty("--d", i * 45 + "ms");
      slab.appendChild(s);
    });
  }

  /* ---------- boot ---------- */
  route(location.hash.slice(1) || "about");
})();
