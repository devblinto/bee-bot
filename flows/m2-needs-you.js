// M2 Needs you: F2.1 See what needs me, F2.2 Answer an item from the list.
// Assumptions carried from the flow file: Q4 (auto-deny at zero), Q16 (answer from the list), no answers while offline.
(() => {
  const S = BB.S, esc = BB.esc;
  const name = (id) => BB.bot(id).name;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} left`;

  const countdown = (it) => `<span class="countdown" aria-label="${fmt(it.seconds)}"><span class="t">${icon("Waiting", "ic-12")}<span data-cd="${it.id}">${fmt(it.seconds)}</span></span>
    <span class="bar"><i data-cdbar="${it.id}" style="width:${Math.max(0, (it.seconds / 300) * 100)}%"></i></span></span>`;
  function item(it) {
    const off = S.shell === "error";
    const dis = off ? `disabled data-tip="Can’t answer while Claude is unreachable" aria-description="Can’t answer while Claude is unreachable"` : "";
    const answerable = it.type === "command" || it.type === "continuation";
    let actions = "";
    if (answerable) actions = `<span ${off ? `data-tip="Can’t answer while Claude is unreachable" tabindex="0"` : ""}><button class="btn secondary" data-act="answer" data-arg="${it.id}:denied" ${off ? "disabled" : ""}>Deny</button></span>
        <span ${off ? `data-tip="Can’t answer while Claude is unreachable"` : ""}><button class="btn primary" data-act="answer" data-arg="${it.id}:allowed" ${off ? "disabled" : ""}>Allow once</button></span>
        <button class="btn ghost" data-act="go" data-arg="${it.room ? "room:" + it.room : "chat:" + it.bot}">${it.room ? "Open room" : "Open chat"}</button>`;
    // Persona acid test (2026-11-15): say why it can't be answered here, and make Open chat the main action
    else if (it.type === "open") actions = `<button class="btn primary" data-act="go" data-arg="chat:${it.bot}">Open chat</button>`;
    else if (it.type === "expired" || it.type === "handoff") actions = `<button class="btn secondary" data-act="go" data-arg="chat:${it.bot}">Open chat</button>`;
    else actions = `<button class="btn secondary" data-act="${it.kind === "Memory" ? "mempanel" : "go"}" data-arg="${it.kind === "Memory" ? it.bot : "chat:" + it.bot}">${esc(it.verb)}</button><button class="btn ghost" data-act="go" data-arg="chat:${it.bot}">Open chat</button>`;
    return `<article class="ny-item" tabindex="0" data-item="${it.id}" data-key="item-${it.id}" aria-labelledby="t-${it.id}">
      ${BB.avatar(it.bot, 32)}<div class="body">
      <div class="l1"><span class="bn">${name(it.bot)}</span><span class="kind">· ${esc(it.kind)}${it.room ? " · in " + esc((BBData.rooms.find((r) => r.id === it.room) || {}).name || "a room") : ""}</span>${it.type === "continuation" ? countdown(it) : `<span class="caption">${esc(it.age)}</span>`}</div>
      <div class="ttl" id="t-${it.id}">${esc(it.title)}</div>
      ${it.command ? `<div class="code" title="${esc(it.command)}">${esc(it.command)}</div>` : ""}
      ${it.reason ? `<div class="reason">${esc(it.reason)}</div>` : ""}
      ${it.risk ? `<div><span class="badge risk" tabindex="0" data-tip="${name(it.bot)} could run any command without asking">${icon("Full access")}${esc(it.risk)}</span></div>` : ""}
      ${it.type === "open" ? `<div class="caption">Answer in ${name(it.bot)}’s chat · It’s decided with the whole conversation in view.</div>` : ""}
      ${it.type === "expired" ? `<div class="expired">${icon("Paused", "ic-12")}Expired · denied automatically</div>` : ""}
      <div class="actions">${actions}</div>
      ${it.type === "continuation" ? `<div class="caption">Denied automatically when the timer ends.</div>` : ""}
      </div></article>`;
  }
  const group = (label, items, waiting) => items.length ? `<h2 class="ny-group">${label}<span class="count${waiting ? " waiting" : ""}">${items.length}</span></h2>${items.map(item).join("")}` : "";

  BB.views.needs = () => {
    const head = `<header class="page-head">${BB.narrowStart()}<h1>Needs you</h1></header>`;
    if (S.shell === "loading" || S.nyLoading) return head + `<div class="scroll"><div class="column ny-col" aria-busy="true"><span class="sk" style="display:block;width:160px;height:120px;margin-bottom:16px"></span>${[1, 2, 3, 4].map(() => `<span class="sk" style="display:block;height:120px;margin-bottom:16px"></span>`).join("")}</div></div>`;
    if (!S.items.length) return head + `<div class="empty"><span class="ring">${icon("Done", "ic-20")}</span><h2>Nothing needs you</h2><p>When a bot needs your answer, it shows up here.</p></div>`;
    // Order (persona acid test 2026-11-15): countdowns first, soonest first; then oldest first. To review: newest first.
    const mins = (age) => { const m = /^(\d+)\s*([mh])/.exec(age || ""); return m ? +m[1] * (m[2] === "h" ? 60 : 1) : 0; };
    const blocked = S.items.filter((i) => i.group === "blocked").sort((a, b) => (a.seconds != null || b.seconds != null) ? (a.seconds ?? 1e9) - (b.seconds ?? 1e9) : mins(b.age) - mins(a.age));
    const allReview = S.items.filter((i) => i.group === "review").sort((a, b) => mins(a.age) - mins(b.age));
    const review = S.reviewAll || allReview.length <= 5 ? allReview : allReview.slice(0, 5);
    return head + `<div class="scroll"><div class="column ny-col">${group("Waiting on you", blocked, true)}${blocked.length && review.length ? '<div class="ny-gap"></div>' : ""}${group("To review", review, false)}${review.length < allReview.length ? `<button class="btn ghost ny-more" data-act="nyreviewall" data-key="ny-more">Show ${allReview.length - review.length} more</button>` : ""}</div></div>`;
  };

  /* ---------- answering (F2.2): no second confirmation, focus moves on ---------- */
  BB.answer = (id, verdict) => {
    if (S.shell === "error") return;
    const it = S.items.find((i) => i.id === id); if (!it) return;
    const list = [...document.querySelectorAll(".ny-item")]; const idx = list.findIndex((x) => x.dataset.item === id);
    const el = document.querySelector(`[data-item="${id}"]`); if (el) el.classList.add("leaving");
    setTimeout(() => {
      const pos = S.items.indexOf(it);
      S.items = S.items.filter((i) => i.id !== id);
      const word = { allowed: "Allowed once", denied: "Denied", always: "Always allowed", did: "I did it", not: "Not done" }[verdict];
      const msg = `${word} · ${name(it.bot)}`;
      // Heuristic review (2026-11-14): an Allow is held for 5 seconds with Undo before the command is sent.
      // Deny and hand-off answers are sent at once. Engineering to confirm an answer can be held.
      if (verdict === "allowed" || verdict === "always") {
        const finish = () => { if (!S.held[id]) return; delete S.held[id]; t && t.remove(); S.answered[id] = verdict; BB.onAnswered.forEach((f) => f(it, verdict)); BB.render(); };
        const t = BB.toast(msg, { label: "Undo", run: () => {
          if (!S.held[id]) return; clearTimeout(S.held[id].timer); delete S.held[id];
          S.items.splice(Math.min(pos, S.items.length), 0, it); BB.render(); BB.say(`Undone. ${name(it.bot)} is still waiting on you`);
          const back = document.querySelector(`[data-item="${id}"]`); back && back.focus();
        } });
        S.held[id] = { timer: setTimeout(finish, 5000) };
        BB.say(`${msg}. Undo for 5 seconds.`);
      } else {
        S.answered[id] = verdict; BB.toast(msg); BB.say(msg);
        BB.onAnswered.forEach((f) => f(it, verdict));
      }
      BB.render();
      if (S.view.type === "needs") { const rest = [...document.querySelectorAll(".ny-item")]; const nx = rest[Math.min(idx, rest.length - 1)]; if (nx) nx.focus(); else { const h = document.querySelector("#main h1"); h && (h.tabIndex = -1, h.focus()); } }
    }, 200);
  };
  BB.acts.answer = (arg) => { const [id, v] = arg.split(":"); BB.answer(id, v); };
  BB.acts.nyreviewall = () => { S.reviewAll = true; BB.render(); };

  /* ---------- keyboard: J/K move, Enter opens, D denies, Ctrl+Enter allows once ---------- */
  BB.keys.push((e, mod) => {
    if (S.view.type !== "needs" || S.overlay) return false;
    if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.target.closest(".sidebar")) return false;
    const items = [...document.querySelectorAll(".ny-item")]; if (!items.length) return false;
    const cur = e.target.closest(".ny-item");
    if (!mod && (e.key === "j" || e.key === "k")) {
      const i = items.indexOf(cur); const n = e.key === "j" ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
      items[i < 0 ? 0 : n].focus(); e.preventDefault(); return true;
    }
    if (!cur) return false;
    const it = S.items.find((x) => x.id === cur.dataset.item);
    const answerable = it && (it.type === "command" || it.type === "continuation");
    if (!mod && e.key === "Enter" && e.target === cur) { BB.acts.go(it.room ? "room:" + it.room : "chat:" + it.bot); e.preventDefault(); return true; }
    if (!mod && e.key.toLowerCase() === "d" && answerable) { BB.answer(it.id, "denied"); e.preventDefault(); return true; }
    if (mod && e.key === "Enter" && answerable) { BB.answer(it.id, "allowed"); e.preventDefault(); return true; }
    return false;
  });

  /* ---------- live countdown (Q4 assumption: denied at zero, moves to To review) ---------- */
  setInterval(() => {
    for (const it of S.items) {
      if (it.seconds == null || it.group !== "blocked") continue;
      it.seconds -= 1;
      const t = document.querySelector(`[data-cd="${it.id}"]`); if (t) t.textContent = fmt(Math.max(0, it.seconds));
      const b = document.querySelector(`[data-cdbar="${it.id}"]`); if (b) b.style.width = Math.max(0, (it.seconds / 300) * 100) + "%";
      if (it.seconds === 60) BB.say(`${name(it.bot)}’s request has 1 minute left`, true);
      if (it.seconds <= 0) {
        Object.assign(it, { group: "review", type: "expired", age: "now", seconds: null, title: "Max wanted to keep working on the release notes for another 30 minutes" });
        BB.say(`${name(it.bot)}’s request expired and was denied automatically`);
        BB.onAnswered.forEach((f) => f(it, "expired"));
        BB.render();
      }
    }
  }, 1000);
})();

/* ---------- Desktop notification (Q17; persona acid test 2026-11-15) ----------
   Prototype stand-in for the operating system's notification. Bee Bot supplies the avatar, title and body;
   a click opens Needs you with that item focused. It never carries Allow or Deny (principle 9). */
(() => {
  const S = BB.S, esc = BB.esc;
  BB.notify = ({ bot, bots, title, body, item }) => {
    const host = document.getElementById("os-notes") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "os-notes", className: "os-notes" }));
    const n = document.createElement("button"); n.className = "os-note"; n.type = "button";
    n.setAttribute("aria-label", `Bee Bot notification: ${title}. ${body}. Open`);
    const av = bots ? `<span class="os-stack">${bots.slice(0, 3).map((b) => BB.avatar(b, 24)).join("")}</span>` : BB.avatar(bot, 32);
    n.innerHTML = `${av}<span class="os-tx"><span class="os-app"><span>Bee Bot</span><span>now</span></span><b>${esc(title)}</b><span class="os-body">${esc(body)}</span></span>`;
    n.onclick = () => { n.remove(); BB.acts.go("needs"); setTimeout(() => { const el = item && document.querySelector(`[data-item="${item}"]`) || document.querySelector(".ny-item"); el && el.focus(); }, 950); };
    host.appendChild(n); setTimeout(() => n.remove(), 8000);
  };
  BB.acts.notifyone = () => { const it = S.items.find((i) => i.group === "blocked"); if (!it) { BB.toast("Nothing is waiting (prototype)"); return; } BB.notify({ bot: it.bot, title: `${BB.bot(it.bot).name} is waiting on you`, body: it.command ? `Wants to run a command: ${it.command}` : it.title, item: it.id }); };
  BB.acts.notifygroup = () => { const w = S.items.filter((i) => i.group === "blocked"); if (w.length < 2) { BB.acts.notifyone(); return; } const names = [...new Set(w.map((i) => BB.bot(i.bot).name))]; BB.notify({ bots: [...new Set(w.map((i) => i.bot))], title: `${w.length} bots are waiting on you`, body: names.length > 2 ? names.slice(0, -1).join(", ") + " and " + names.slice(-1) : names.join(" and ") }); };
  const baseProto = BB.renderProto;
  BB.renderProto = () => { baseProto(); document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Desktop notification (stand-in)</span><button data-act="notifyone" aria-pressed="false">One bot waiting</button><button data-act="notifygroup" aria-pressed="false">Several bots waiting</button>`); };
})();
