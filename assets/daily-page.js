/* Page logic for /warm-ups/ and /exit-tickets/. The page sets window.MODE = "warm" or "exit". */
(() => {
  const { L, esc, store, fmt, byN, today, quiz } = window.Daily;
  const MODE = window.MODE, isExit = MODE === "exit";
  const NAME = isExit ? "Exit Ticket" : "Warm-Up";
  const root = document.getElementById("app");
  const params = new URLSearchParams(location.search);
  const n = params.get("l");

  function dates(l) { return `A-day ${fmt(l.a)} · B-day ${l.b ? fmt(l.b) : "no class"}`; }

  if (n && byN(n)) single(byN(n)); else list();

  function single(l) {
    document.title = `${NAME} ${l.n}: ${l.t} | Intro to Business`;
    const who = store.get("daily:who", { name: "", per: "" });
    const prev = byN(l.n - 1), next = byN(l.n + 1);
    root.innerHTML = `
      <span class="tag">${NAME} · Lesson ${l.n}</span>
      <h1>${esc(isExit ? l.t : l.warm.t)}</h1>
      <p class="lead">${isExit ? esc(UNIT_NAMES[l.u]) : esc(l.t) + " · " + esc(UNIT_NAMES[l.u])}</p>
      <p class="small muted" style="margin-top:0">${dates(l)}</p>
      <div class="card" id="work">
        <div class="who"><div class="field"><label for="nm">Name</label><input class="cs-in" id="nm" autocomplete="name"></div>
          <div class="field"><label for="pr">Period</label><input class="cs-in" id="pr"></div></div>
        <div id="body"></div>
      </div>
      <p class="small" style="margin-top:16px">${prev ? `<a href="?l=${prev.n}">← Lesson ${prev.n}</a>` : ""} ${prev && next ? " · " : ""} ${next ? `<a href="?l=${next.n}">Lesson ${next.n} →</a>` : ""} · <a href="./">All ${NAME.toLowerCase()}s</a></p>`;
    const nm = root.querySelector("#nm"), pr = root.querySelector("#pr");
    nm.value = who.name; pr.value = who.per;
    const saveWho = () => store.set("daily:who", { name: nm.value.trim(), per: pr.value.trim() });
    nm.oninput = pr.oninput = saveWho;
    const body = root.querySelector("#body");

    if (isExit) {
      if (!l.exit.length) { body.innerHTML = `<p class="lead" style="margin:0">No exit ticket today${l.kind === "test" ? ": it's a test day" : ""}. Nice work!</p>`; return; }
      const box = document.createElement("div"); body.appendChild(box);
      quiz(box, l.exit, { submit: "Submit my exit ticket", onDone: (r) => done(l, r, nm, pr) });
    } else {
      const w = l.warm;
      body.insertAdjacentHTML("beforeend", `<p style="font-size:1.1rem;margin-top:0">${esc(w.p)}</p>${w.say ? `<div class="say"><strong>Say it:</strong> ${esc(w.say)}</div>` : ""}`);
      const qs = (w.q || []).slice();
      if (!w.q) qs.push({ k: "txt", q: "Your answer" });
      const box = document.createElement("div"); body.appendChild(box);
      quiz(box, qs, { submit: "I'm done", onDone: (r) => done(l, r, nm, pr) });
    }
  }

  function done(l, r, nm, pr) {
    const name = nm.value.trim(), per = pr.value.trim();
    nm.disabled = pr.disabled = true;
    const pct = r.of ? r.got / r.of : 1;
    const cls = pct >= 0.8 ? "" : pct >= 0.5 ? " mid" : " low";
    const now = new Date();
    const stamp = now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) + " · " + now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const card = document.createElement("div");
    card.className = "result" + cls;
    card.innerHTML = `
      <div class="nm">${esc(name || "Add your name above")}${per ? " · Period " + esc(per) : ""}</div>
      <div class="meta">${NAME} · Lesson ${l.n}: ${esc(l.t)}</div>
      ${r.of ? `<div class="big">${r.got} / ${r.of}</div>` : `<div class="big">✓ Done</div>`}
      <div class="stamp">${stamp}</div>
      <p style="margin:10px 0 0">${isExit ? "Show this screen to your teacher on your way out." : "Nice! Get ready for today's lesson."}</p>`;
    const work = document.getElementById("work");
    work.parentNode.insertBefore(card, work);
    if (isExit && l.play && l.play.length) {
      const more = document.createElement("p"); more.className = "small";
      more.innerHTML = "More practice: " + l.play.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join(" · ");
      work.appendChild(more);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function list() {
    const pref = store.get("agenda:day", "a");
    const t = today(pref);
    let unit = store.get("daily:filter", "all");
    root.innerHTML = `
      <span class="tag">Every lesson</span>
      <h1>Daily ${NAME}s</h1>
      <p class="lead">${isExit ? "Answer at the end of class and show your result screen on the way out." : "Answer at the start of class."} Scan the QR code on the Daily Agenda, or pick a lesson below.</p>
      <p><a class="btn" href="?l=${t.lesson.n}">${t.exact ? "Today's" : "Next"} ${NAME.toLowerCase()}: Lesson ${t.lesson.n}</a> <a class="btn ghost" href="/agenda/">Daily Agenda</a></p>
      <div class="filters" id="f"></div>
      <div class="card" id="rows"></div>`;
    const units = ["all", 0, 1, 2, 3, 4, 5, 6];
    const f = root.querySelector("#f");
    units.forEach((u) => { const b = document.createElement("button"); b.textContent = u === "all" ? "All" : u === 0 ? "Welcome" : u === 6 ? "Final review" : "Unit " + u; b.dataset.u = u; f.appendChild(b); });
    f.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; unit = b.dataset.u === "all" ? "all" : +b.dataset.u; store.set("daily:filter", unit); draw(); };
    function draw() {
      f.querySelectorAll("button").forEach((b) => b.classList.toggle("on", String(b.dataset.u) === String(unit)));
      root.querySelector("#rows").innerHTML = L.filter((l) => unit === "all" || l.u === unit).map((l) => {
        const none = isExit && !l.exit.length;
        return `<div class="lrow${l.n === t.lesson.n ? " today" : ""}"><span class="ln">${l.n}</span><div><div class="lt">${esc(isExit ? l.t : l.warm.t)}</div><div class="ld">${isExit ? "" : esc(l.t) + " · "}${dates(l)}</div></div>${none ? `<span class="small muted">No ticket</span>` : `<a class="btn ghost" href="?l=${l.n}">Open</a>`}</div>`;
      }).join("");
    }
    draw();
  }
})();
