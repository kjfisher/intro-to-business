/* MBA Lab page logic: framework pages (/mba-lab/f.html?id=...), the hub (/mba-lab/), and badges.
   Needs /assets/mba.js loaded first. Progress lives only on this device (localStorage "mbalab-v1"). */
(function () {
  const M = window.MBA;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const words = (t) => (String(t).trim().match(/\S+/g) || []).length;
  const MIN_WORDS = 25;

  const load = () => { const s = M.store.get(); s.f = s.f || {}; return s; };
  let S = load();
  const save = () => M.store.set(S);
  const rec = (id) => (S.f[id] = S.f[id] || {});
  const isDone = (id) => !!(S.f[id] && S.f[id].done);
  const core = () => M.F.filter((f) => f.essential);
  const summary = () => {
    const done = M.F.filter((f) => isDone(f.id)).length;
    const coreDone = core().every((f) => isDone(f.id));
    return { done, total: M.F.length, coreDone, cap: !!(S.cap && S.cap.done) };
  };

  /* ---------- diagrams ---------- */
  function diagram(f) {
    const d = f.diagram || {};
    if (d.type === "grid") return `<div class="dia">${d.axes ? `<p class="axes">${d.axes.map(esc).join(" &nbsp;·&nbsp; ")}</p>` : ""}<div class="grid2">${d.items.map(([a, b]) => `<div class="cell"><b>${esc(a)}</b>${esc(b)}</div>`).join("")}</div></div>`;
    if (d.type === "chain") return `<div class="dia"><div class="support">${d.support.map((s) => `<div><b>Support:</b> ${esc(s)}</div>`).join("")}</div><div class="chain">${d.main.map((m) => `<div>${esc(m)}</div>`).join("")}</div><p class="note2">Primary activities run left to right. Support activities help every step.</p></div>`;
    if (d.type === "forces") { const [n, w, e, s] = d.items; return `<div class="dia"><div class="forces"><div class="n">${esc(n)}</div><div class="w">${esc(w)}</div><div class="mid">${esc(d.center)}</div><div class="e">${esc(e)}</div><div class="s">${esc(s)}</div></div></div>`; }
    if (d.type === "cycle") return `<div class="dia"><div class="cycle">${d.items.map((x) => `<div>${esc(x)}</div>`).join("<span>→</span>")}<span>↺</span></div></div>`;
    if (d.type === "tree") return `<div class="dia tree"><div class="root">${esc(d.root)}</div><ul>${d.kids.map((k) => `<li>${esc(k)}</li>`).join("")}</ul>${d.note ? `<p class="note2">${esc(d.note)}</p>` : ""}</div>`;
    if (d.type === "stick") return `<div class="dia">${stickHTML({ wtp: 70, price: 50, cost: 24, wts: 18 })}</div>`;
    return "";
  }
  function stickHTML(v) {
    const H = 240, top = Math.max(v.wtp, v.price, v.cost, v.wts), bot = Math.min(v.wtp, v.price, v.cost, v.wts), span = Math.max(1, top - bot);
    const seg = (a, b) => Math.max(0, ((a - b) / span) * 100);
    const ok = v.wtp >= v.price && v.price >= v.cost && v.cost >= v.wts;
    const labs = [["wtp", `<b>WTP ${M.money(v.wtp)}</b>: the most a customer would pay`], ["price", `<b>Price ${M.money(v.price)}</b>`], ["cost", `<b>Cost ${M.money(v.cost)}</b>`], ["wts", `<b>WTS ${M.money(v.wts)}</b>: the least a supplier or worker would accept`]]
      .map(([k, html]) => ({ y: ((top - v[k]) / span) * H, html })).sort((p, q) => p.y - q.y);
    for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 24) labs[i].y = labs[i - 1].y + 24;
    return `<div class="stickbox"><div class="stick" style="height:${H}px" aria-hidden="true">${ok ? `<div class="cd" style="height:${seg(v.wtp, v.price)}%"></div><div class="fm" style="height:${seg(v.price, v.cost)}%"></div><div class="ss" style="height:${seg(v.cost, v.wts)}%"></div>` : `<div style="height:100%;background:var(--line)"></div>`}</div>
      <div class="sticklabels" style="position:relative;height:${H}px">${labs.map((l) => `<div style="position:absolute;left:0;top:${l.y}px;transform:translateY(-50%);line-height:1.25">${l.html}</div>`).join("")}</div></div>
      <div class="sticklegend"><span style="--c:#1e7a46">Customer delight</span><span style="--c:#2a4a9b">Firm margin</span><span style="--c:#c8553d">Supplier surplus</span></div>`;
  }

  /* ---------- try-its ---------- */
  function trySort(f, el, onDone) {
    const t = f.try, r = rec(f.id); r.sort = r.sort || {};
    el.innerHTML = `<p>${esc(t.prompt)}</p><div id="rows"></div><p class="status" id="tstat" aria-live="polite"></p>`;
    const rows = $("#rows", el);
    t.items.forEach(([txt, ans, why], i) => {
      const row = document.createElement("div"); row.className = "sortrow";
      row.innerHTML = `<div class="t">${esc(txt)}</div><div class="choices">${t.bins.map((b, j) => `<button type="button" data-j="${j}">${esc(b)}</button>`).join("")}</div><div class="why" aria-live="polite"></div>`;
      rows.appendChild(row);
      const btns = $$("button", row), why_ = $(".why", row);
      const lock = (first) => { btns.forEach((b) => { b.disabled = true; if (+b.dataset.j === ans) b.classList.add("right"); }); why_.innerHTML = `<span style="color:var(--good)"><b>${first ? "Yes!" : "Got it."}</b></span> ${esc(why)}`; };
      if (r.sort[i] !== undefined) lock(r.sort[i]);
      btns.forEach((b) => (b.onclick = () => {
        const j = +b.dataset.j;
        if (j === ans) { if (r.sort[i] === undefined) r.sort[i] = !row.dataset.miss; save(); lock(r.sort[i]); status(); }
        else { row.dataset.miss = 1; b.classList.add("wrong"); b.disabled = true; why_.innerHTML = `<span style="color:var(--bad)"><b>Not quite.</b></span> Try another one.`; }
      }));
    });
    function status() {
      const n = Object.keys(r.sort).length, first = Object.values(r.sort).filter(Boolean).length;
      if (n === t.items.length) { $("#tstat", el).textContent = `Done: ${first} of ${t.items.length} right on the first try.`; if (!r.tried) { r.tried = true; save(); } onDone(); }
      else $("#tstat", el).textContent = `${n} of ${t.items.length} sorted.`;
    }
    status();
  }

  function fmt(x, k) {
    if (k === "text") return esc(x);
    if (typeof x !== "number" || !isFinite(x)) return "—";
    if (k === "money") return M.money(x);
    if (k === "money2") return (x < 0 ? "-$" : "$") + Math.abs(x).toFixed(2);
    if (k === "pct") return (Math.round(x * 10) / 10) + "%";
    if (k === "int") return Math.round(x).toLocaleString();
    if (k === "num1") return x.toFixed(1);
    if (k === "num2") return x.toFixed(2);
    if (k === "nps") return (x > 0 ? "+" : "") + Math.round(x);
    return String(x);
  }
  function tryCalc(f, el, onDone) {
    const t = f.try, r = rec(f.id); r.calc = r.calc || {};
    el.innerHTML = `<p>${esc(t.prompt)}</p><div class="calc">${t.inputs.map((i) => `<div><label for="in-${i.k}">${esc(i.label)}</label><div class="in">${i.pre ? `<span>${esc(i.pre)}</span>` : ""}<input id="in-${i.k}" type="number" inputmode="decimal" step="${i.step || "any"}" value="${i.v}">${i.suf ? `<span>${esc(i.suf)}</span>` : ""}</div></div>`).join("")}</div>
      <div class="outs" id="outs" aria-live="polite"></div>${t.stick ? `<div id="stk"></div>` : ""}<p class="hint" id="cnote"></p>
      <h3 style="margin-top:16px">Check yourself</h3><div id="checks"></div><p class="status" id="tstat" aria-live="polite"></p>`;
    const read = () => { const v = {}; t.inputs.forEach((i) => (v[i.k] = parseFloat($("#in-" + i.k, el).value) || 0)); return v; };
    const draw = () => { const v = read(); $("#outs", el).innerHTML = t.outputs.map((o) => `<div><span>${esc(o.label)}</span><b>${fmt(o.f(v), o.fmt)}</b></div>`).join(""); $("#cnote", el).textContent = t.note ? t.note(v) : ""; if (t.stick) $("#stk", el).innerHTML = stickHTML(v); };
    $$(".calc input", el).forEach((i) => (i.oninput = draw)); draw();
    const box = $("#checks", el);
    t.checks.forEach((c, i) => {
      const d = document.createElement("div"); d.className = "check";
      d.innerHTML = `<div>${esc(c.q)}</div><div class="row">${c.pre ? `<span>${esc(c.pre)}</span>` : ""}<input type="text" inputmode="decimal" aria-label="Your answer">${c.suf ? `<span>${esc(c.suf)}</span>` : ""}<button type="button">Check</button></div><div class="why" aria-live="polite"></div>`;
      box.appendChild(d);
      const inp = $("input", d), btn = $("button", d), out = $(".why", d);
      const good = () => { out.innerHTML = `<div class="feedback good"><b>Right!</b> ${esc(c.why)}</div>`; inp.disabled = btn.disabled = true; };
      if (r.calc[i]) { inp.value = c.a; good(); }
      btn.onclick = () => {
        const n = parseFloat(String(inp.value).replace(/[$,%\s]/g, ""));
        if (isFinite(n) && Math.abs(n - c.a) <= (c.tol ?? 0.5)) { r.calc[i] = true; save(); good(); status(); }
        else out.innerHTML = `<div class="feedback bad"><b>Not yet.</b> Check your steps and try again.</div>`;
      };
      inp.onkeydown = (e) => { if (e.key === "Enter") btn.click(); };
    });
    function status() { const n = Object.keys(r.calc).length; if (n === t.checks.length) { $("#tstat", el).textContent = "Both checks done."; if (!r.tried) { r.tried = true; save(); } onDone(); } }
    status();
  }

  function tryBuild(f, el, onDone) {
    const t = f.try, r = rec(f.id); r.build = r.build || {};
    el.innerHTML = `<p>${esc(t.prompt)}</p><div class="build ${t.layout === "grid" ? "grid" : ""}">${t.fields.map((x) => `<div class="${x.wide ? "wide" : ""}"><label for="b-${x.k}">${esc(x.label)}</label><textarea id="b-${x.k}" placeholder="${esc(x.hint)}">${esc(r.build[x.k] || "")}</textarea></div>`).join("")}</div>
      <p class="status" id="tstat" aria-live="polite"></p><div class="noprint"><button type="button" class="ghost" id="bcopy">Copy my answers</button> <span class="hint" id="bmsg" aria-live="polite"></span></div>`;
    const check = () => { const ok = t.fields.every((x) => (r.build[x.k] || "").trim().length >= 5); if (ok) { $("#tstat", el).textContent = t.done || "Done!"; if (!r.tried) { r.tried = true; save(); } onDone(); } else $("#tstat", el).textContent = ""; };
    t.fields.forEach((x) => { const ta = $("#b-" + x.k, el); ta.oninput = () => { r.build[x.k] = ta.value; save(); check(); }; });
    $("#bcopy", el).onclick = async () => { const txt = `${f.name}\n` + t.fields.map((x) => `${x.label} ${r.build[x.k] || ""}`).join("\n"); try { await navigator.clipboard.writeText(txt); $("#bmsg", el).textContent = "Copied."; } catch (e) { $("#bmsg", el).textContent = "Copy didn't work here. Select the text and copy it."; } };
    check();
  }

  /* ---------- framework page ---------- */
  function renderFramework(root) {
    const id = new URLSearchParams(location.search).get("id");
    const f = M.byId(id);
    if (!f) { root.innerHTML = `<h1>Framework not found</h1><p><a href="/mba-lab/">Back to MBA Lab</a></p>`; return; }
    document.title = `${f.name} | MBA Lab | Intro to Business`;
    const i = M.F.indexOf(f), prev = M.F[i - 1], next = M.F[i + 1], r = rec(f.id);
    root.innerHTML = `
      <p class="small noprint"><a href="/mba-lab/">← MBA Lab</a></p>
      <div class="fw-head"><div><span class="tag">${f.essential ? "Core 5 · " : ""}${esc(M.UNITS[f.unit])}</span></div><h1>${esc(f.name)}</h1><p class="lead" style="margin:0">${esc(f.tag)}</p><div class="who">From: ${esc(f.who)}</div></div>
      <nav class="stepnav noprint" aria-label="Sections"><a href="#s1">1 Big idea</a><a href="#s2">2 Glow Up Events</a><a href="#s3">3 Real world</a><a href="#s4">4 Try it</a><a href="#s5">5 Consultant Challenge</a><a href="#s6">6 Talk like an MBA</a></nav>
      <section class="block" id="s1"><h2><span class="num">1</span>The big idea</h2><p class="bigidea">${esc(f.big)}</p>${diagram(f)}</section>
      <section class="block ex" id="s2"><h2><span class="num">2</span>At Glow Up Events</h2>${f.aw.map((p) => `<p>${p}</p>`).join("")}</section>
      <section class="block" id="s3"><h2><span class="num">3</span>In the real world: ${esc(f.real.title)}</h2><p class="real">${esc(f.real.text)}</p></section>
      <section class="block" id="s4"><h2><span class="num">4</span>Try it</h2><div id="try"></div></section>
      <section class="block chal" id="s5"><h2><span class="num">5</span>Consultant Challenge</h2>
        <p style="font-weight:600">${esc(f.challenge.q)}</p><div class="frame"><b>Frame:</b> ${esc(f.challenge.frame)}</div>
        <label for="chal" class="small muted">Your answer (at least ${MIN_WORDS} words). It's saved on this device.</label>
        <textarea id="chal">${esc(r.ch || "")}</textarea>
        <div class="row noprint" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px"><button type="button" id="reveal">Compare with a strong answer</button><button type="button" class="ghost" id="ccopy">Copy my answer</button><span class="hint" id="wc" aria-live="polite"></span></div>
        <div id="look"></div><div id="earn" aria-live="polite"></div></section>
      <section class="block" id="s6"><h2><span class="num">6</span>Talk like an MBA</h2><table class="terms"><tr><th>Term</th><th>Español</th><th>What it means</th></tr>${f.terms.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td><i>${esc(b)}</i></td><td>${esc(c)}</td></tr>`).join("")}</table></section>
      <div class="pager noprint">${prev ? `<a class="btn ghost" href="f.html?id=${prev.id}">← ${esc(prev.name)}</a>` : "<span></span>"}${next ? `<a class="btn ghost" href="f.html?id=${next.id}">${esc(next.name)} →</a>` : `<a class="btn" href="capstone.html">Case competition →</a>`}</div>`;
    const onDone = () => maybeEarn();
    const tryEl = $("#try", root);
    ({ sort: trySort, calc: tryCalc, build: tryBuild }[f.try.type])(f, tryEl, onDone);
    const ta = $("#chal", root), wc = $("#wc", root), rv = $("#reveal", root);
    const upd = () => { const n = words(ta.value); wc.textContent = n >= MIN_WORDS ? `${n} words` : `${n} of ${MIN_WORDS} words`; rv.disabled = n < MIN_WORDS && !r.revealed; };
    ta.oninput = () => { r.ch = ta.value; save(); upd(); };
    const showLook = () => { $("#look", root).innerHTML = `<h3 style="margin-top:14px">A strong answer includes...</h3><p class="small muted" style="margin:0">Check off what your answer does. Add anything you missed.</p><ul class="look">${f.challenge.look.map((l, j) => `<li><label><input type="checkbox" data-j="${j}" ${r.look && r.look[j] ? "checked" : ""}> <span>${esc(l)}</span></label></li>`).join("")}</ul>`;
      $$("#look input", root).forEach((c) => (c.onchange = () => { r.look = r.look || {}; r.look[c.dataset.j] = c.checked; save(); })); };
    rv.onclick = () => { r.revealed = true; save(); showLook(); maybeEarn(); upd(); };
    $("#ccopy", root).onclick = async () => { try { await navigator.clipboard.writeText(`${f.name}: Consultant Challenge\n${f.challenge.q}\n\n${ta.value}`); wc.textContent = "Copied."; } catch (e) { wc.textContent = "Copy didn't work here."; } };
    if (r.revealed) showLook();
    upd();
    function maybeEarn() {
      if (r.tried && r.revealed && words(r.ch || "") >= MIN_WORDS) {
        const first = !r.done; r.done = true; r.at = r.at || new Date().toISOString().slice(0, 10); save();
        const s = summary();
        $("#earn", root).innerHTML = `<div class="earned">🏅 Badge earned: ${esc(f.name)}. ${s.done} of ${s.total} MBA Lab badges.${s.coreDone ? " You've finished the Core 5!" : ""}</div>`;
        if (first && s.coreDone && core().some((c) => c.id === f.id)) { /* finishing the Core 5 */ }
      } else if (!r.tried) $("#earn", root).innerHTML = r.revealed ? `<p class="hint">Finish "Try it" above to earn the badge.</p>` : "";
    }
    maybeEarn();
  }

  /* ---------- hub ---------- */
  function card(f) {
    return `<a class="fw ${f.essential ? "core" : ""}" href="f.html?id=${f.id}">${isDone(f.id) ? `<span class="done">🏅 Done</span>` : ""}<span class="tag">${f.essential ? "Core 5" : esc(String(f.unit) === "T" ? "Toolkit" : "Unit " + f.unit)}</span><h3>${esc(f.name)}</h3><p>${esc(f.tag)}</p></a>`;
  }
  function renderHub(root) {
    const s = summary();
    $("#meter", root).innerHTML = `<div class="bar" aria-hidden="true"><div style="width:${(s.done / s.total) * 100}%"></div></div><b>${s.done} of ${s.total} badges</b>
      <div class="badges"><span class="badge ${s.coreDone ? "on" : ""}">${s.coreDone ? "🏅" : "○"} Core 5</span><span class="badge ${s.done === s.total ? "on" : ""}">${s.done === s.total ? "🏅" : "○"} All 10</span><span class="badge ${s.cap ? "on" : ""}">${s.cap ? "🏅" : "○"} Case competition</span></div>`;
    $("#core", root).innerHTML = core().map(card).join("");
    const rest = M.F.filter((f) => !f.essential);
    $("#more", root).innerHTML = rest.map(card).join("");
    const reset = $("#reset", root); let armed = false;
    if (reset) reset.onclick = () => { if (!armed) { armed = true; reset.textContent = "Click again to clear all MBA Lab progress on this device"; setTimeout(() => { armed = false; reset.textContent = "Clear my MBA Lab progress"; }, 4000); return; } M.store.set({}); S = load(); renderHub(root); reset.textContent = "Cleared."; };
  }

  window.MBAUI = { renderFramework, renderHub, summary, esc, save: () => save(), state: () => S, words };
})();
