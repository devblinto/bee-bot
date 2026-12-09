// M4 F4.4 Find in the conversation (2026-11-16). Ctrl F opens the Find bar at the top right of the transcript.
// Matches are highlighted in the rendered transcript; Enter / Shift Enter move, Esc closes.
// Prototype limit: it searches what is on screen, so steps inside a closed work log aren't found (the spec opens those).
(() => {
  const S = BB.S, esc = BB.esc;
  S.find = { open: false, q: "", i: 0, view: "" };
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const viewKey = () => S.view.type + ":" + (S.view.id || "");
  const inConversation = () => S.view.type === "chat" || S.view.type === "room";
  const scope = () => document.querySelector("#main .transcript");
  const placeholder = () => (S.view.type === "room" ? "Find in this room" : "Find in this chat");
  let hits = [], sayTimer = null, returnFocus = null;

  function clear() {
    document.querySelectorAll("mark.find-hit").forEach((m) => m.replaceWith(document.createTextNode(m.textContent)));
    const r = scope(); r && r.normalize();
  }
  function highlight(scrollTo) {
    clear(); hits = [];
    const root = scope(), q = S.find.q.trim().toLowerCase();
    if (root && q) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.toLowerCase().includes(q) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
      const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const n of nodes) {
        let t = n;
        while (t && t.nodeValue.toLowerCase().includes(q)) {
          const at = t.nodeValue.toLowerCase().indexOf(q);
          const m = t.splitText(at); const rest = m.splitText(q.length);
          const mark = document.createElement("mark"); mark.className = "find-hit"; m.replaceWith(mark); mark.appendChild(m);
          hits.push(mark); t = rest;
        }
      }
    }
    if (S.find.i >= hits.length) S.find.i = 0;
    hits.forEach((h, k) => h.classList.toggle("current", k === S.find.i));
    updateBar();
    if (scrollTo && hits.length) hits[S.find.i].scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
  }
  function updateBar() {
    const bar = document.querySelector(".find-bar"); if (!bar) return;
    const has = !!S.find.q.trim(), n = hits.length;
    const c = bar.querySelector(".find-count"); c.hidden = !has; c.textContent = n ? `${S.find.i + 1} of ${n}` : "No matches";
    bar.querySelectorAll("[data-act=findprev],[data-act=findnext]").forEach((b) => (b.disabled = !n));
  }
  const announce = () => { clearTimeout(sayTimer); sayTimer = setTimeout(() => { if (S.find.open && S.find.q.trim()) BB.say(hits.length ? `${S.find.i + 1} of ${hits.length} matches` : "No matches"); }, 400); };

  function inject(focus) {
    const main = document.getElementById("main"); if (!main || main.querySelector(".find-bar")) return;
    const bar = document.createElement("div");
    bar.className = "find-bar"; bar.setAttribute("role", "search"); bar.setAttribute("aria-label", "Find in conversation");
    bar.innerHTML = `${icon("Search")}<input id="find-q" type="text" autocomplete="off" spellcheck="false" aria-label="${placeholder()}" placeholder="${placeholder()}" value="${esc(S.find.q)}">
      <span class="find-count" hidden></span><span class="find-div" aria-hidden="true"></span>
      <button class="icon-btn" data-act="findprev" aria-label="Previous match" data-tip="Previous (Shift Enter)" data-tip-pos="below">${icon("Chevron up")}</button>
      <button class="icon-btn" data-act="findnext" aria-label="Next match" data-tip="Next (Enter)" data-tip-pos="below">${icon("Chevron down")}</button>
      <button class="icon-btn" data-act="findclose" aria-label="Close find" data-tip="Close (Esc)" data-tip-pos="below">${icon("Close")}</button>`;
    const head = main.querySelector(".page-head"); (head ? head.after(bar) : main.prepend(bar));
    const inp = bar.querySelector("#find-q");
    inp.oninput = () => { S.find.q = inp.value; S.find.i = 0; highlight(true); announce(); };
    inp.onkeydown = (e) => {
      if (e.key === "Enter") { e.preventDefault(); BB.acts[e.shiftKey ? "findprev" : "findnext"](); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); BB.acts.findclose(); }
    };
    if (focus) { inp.focus(); inp.setSelectionRange(focus.start, focus.end); }
  }

  BB.acts.findopen = () => {
    if (!inConversation()) return;
    if (S.find.open) { const i = document.getElementById("find-q"); if (i) { i.focus(); i.select(); } return; }
    returnFocus = document.activeElement;
    const sel = (window.getSelection && String(window.getSelection()).trim()) || "";
    S.find = { open: true, q: sel && sel.length < 80 && !sel.includes("\n") ? sel : "", i: 0, view: viewKey() };
    inject({ start: 0, end: S.find.q.length }); highlight(true); if (S.find.q) announce();
  };
  BB.acts.findclose = () => {
    if (!S.find.open) return;
    S.find.open = false; S.find.q = ""; clear(); hits = [];
    const bar = document.querySelector(".find-bar"); bar && bar.remove();
    const back = returnFocus && returnFocus !== document.body && document.contains(returnFocus) ? returnFocus : document.getElementById("msg");
    back && back.focus();
  };
  const step = (d) => { if (!hits.length) return; S.find.i = (S.find.i + d + hits.length) % hits.length; highlight(true); announce(); };
  BB.acts.findnext = () => step(1);
  BB.acts.findprev = () => step(-1);

  // Re-renders replace the DOM: keep the bar, its caret and the highlights.
  let wasFocused = null;
  BB.beforeRender.push(() => {
    const i = document.getElementById("find-q");
    wasFocused = i && document.activeElement === i ? { start: i.selectionStart, end: i.selectionEnd } : null;
  });
  BB.afterRender.push(() => {
    if (!S.find.open) return;
    if (!inConversation() || viewKey() !== S.find.view) { S.find.open = false; S.find.q = ""; hits = []; return; } // leaving the chat closes find
    inject(wasFocused); highlight(false);
  });

  // Ctrl F opens (or re-selects); Esc closes before the chat's own Esc (which stops the bot).
  BB.keys.unshift((e, mod) => {
    if (mod && !e.shiftKey && e.key.toLowerCase() === "f" && inConversation()) { e.preventDefault(); BB.acts.findopen(); return true; }
    if (e.key === "Escape" && S.find.open && !S.overlay && !S.menu) { e.preventDefault(); BB.acts.findclose(); return true; }
    return false;
  });
})();
