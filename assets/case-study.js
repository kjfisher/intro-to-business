/* Case study engine for Intro to Business.
   A page defines a CASE object and calls CaseStudy.run(CASE, document.getElementById("cs")).

   CASE = {
     id: "u1-corner-slice-digital",        // used for saving progress in this browser
     title, kicker,                         // shown on the summary
     story: { title, paras: [[sentence, ...], ...], extra: "<html>" },
        // a sentence is "text" or ["key", "text"]; keys default to "p.s"
     steps: [ step, ... ]
   }
   Step types (all take q, and optional help, kicker, story to swap the case file):
     mc     { parts: [{ q, options: [{ t, ok, fb }] }], why, explain: { q, frame, starter, min } }
            (or the shorthand { q, options } for one part)
     sort   { bins: [{ id, label, def }], items: [{ t, bin, why }], cols }
     clue   { answers: ["key"], need: 1, why }    // tap sentence(s) in the case file
     write  { frame, starter, min, checks: [{ label, test: (text) => bool }] }
     custom { render(el, api), summary(ans) => [{ q, a, ok }] }
*/
window.CaseStudy = (() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const words = (t) => (t.trim().match(/\S+/g) || []).length;
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function run(CASE, mount) {
    const KEY = "cs:" + CASE.id;
    let S = store.get(KEY);
    const fresh = () => ({ name: "", period: "", at: 0, max: 0, done: {}, ans: {}, hl: [] });
    const hadSave = !!(S && S.ans && Object.keys(S.ans).length);
    if (!S || !S.ans) S = fresh();
    const save = () => store.set(KEY, S);

    mount.innerHTML = "";
    // ---------- start card ----------
    const start = el("div", "card cs-start no-print");
    start.innerHTML = `
      <h2 style="margin-top:0">Before you start</h2>
      <p class="muted" style="margin:0">Add your name so it shows on your summary page. Your work saves in this browser as you go.</p>
      <div class="row">
        <div class="field"><label for="csName">Name</label><input class="cs-in" id="csName" autocomplete="name"></div>
        <div class="field"><label for="csPeriod">Period</label><input class="cs-in" id="csPeriod"></div>
      </div>
      <button id="csGo">${hadSave ? "Continue where I left off" : "Open the case"}</button>
      ${hadSave ? '<button class="ghost" id="csReset">Start over</button>' : ""}`;
    mount.appendChild(start);
    const nameIn = start.querySelector("#csName"), perIn = start.querySelector("#csPeriod");
    nameIn.value = S.name || ""; perIn.value = S.period || "";

    // ---------- layout ----------
    const layout = el("div", "cs-layout"); layout.hidden = true;
    const fileCard = el("aside", "card casefile");
    const stepCard = el("section", "card");
    layout.append(fileCard, stepCard);
    mount.appendChild(layout);
    const sumCard = el("div", "card"); sumCard.hidden = true;
    mount.appendChild(sumCard);

    function begin() {
      S.name = nameIn.value.trim(); S.period = perIn.value.trim(); save();
      start.hidden = true; layout.hidden = false;
      go(Math.min(S.at || 0, CASE.steps.length - 1));
    }
    start.querySelector("#csGo").onclick = begin;
    const resetBtn = start.querySelector("#csReset");
    if (resetBtn) resetBtn.onclick = () => {
      if (resetBtn.dataset.sure) { store.del(KEY); S = fresh(); S.name = nameIn.value.trim(); S.period = perIn.value.trim(); begin(); return; }
      resetBtn.dataset.sure = 1; resetBtn.textContent = "Tap again to erase my answers";
    };

    // ---------- case file ----------
    let storyShown = null, clueCtl = null;
    function renderStory(story) {
      if (storyShown === story) return;
      storyShown = story;
      fileCard.innerHTML = `<details open><summary><h2>${esc(story.title || "Case file")}</h2></summary>
        <div class="story">${story.paras.map((p, pi) => "<p>" + p.map((s, si) => {
          const k = Array.isArray(s) ? s[0] : pi + "." + si, t = Array.isArray(s) ? s[1] : s;
          return `<span class="sent" data-k="${esc(k)}">${esc(t)}</span>`;
        }).join(" ") + "</p>").join("")}</div>
        ${story.extra || ""}
        <p class="cs-tip">Tip: tap a sentence to highlight it as evidence. You can drop highlighted sentences into your written answers.</p></details>`;
      paintHl();
    }
    const hlKey = (k) => (storyShown && storyShown.id ? storyShown.id + ":" : "") + k;
    function paintHl() { fileCard.querySelectorAll(".sent").forEach((s) => s.classList.toggle("hl", S.hl.includes(hlKey(s.dataset.k)))); }
    fileCard.addEventListener("click", (e) => {
      const s = e.target.closest(".sent"); if (!s) return;
      if (clueCtl && clueCtl.active()) return clueCtl.tap(s);
      const k = hlKey(s.dataset.k), i = S.hl.indexOf(k);
      if (i >= 0) S.hl.splice(i, 1); else S.hl.push(k);
      save(); paintHl();
    });
    function highlightedText() {
      return [...fileCard.querySelectorAll(".sent.hl")].map((s) => s.textContent.trim());
    }

    // ---------- steps ----------
    let cur = 0;
    function go(i) {
      cur = i; S.at = i; S.max = Math.max(S.max || 0, i); save();
      const step = CASE.steps[i];
      renderStory(step.story || CASE.story);
      fileCard.classList.toggle("cluemode", step.type === "clue" && !S.done[i]);
      clueCtl = null;
      fileCard.querySelectorAll(".sent").forEach((s) => s.classList.remove("pick", "right", "wrong"));
      stepCard.innerHTML = "";
      const top = el("div", "cs-top");
      const dots = el("div", "dots");
      CASE.steps.forEach((_, k) => {
        const d = el("button", "dot" + (S.done[k] ? " done" : "") + (k === i ? " cur" : ""), k + 1);
        d.setAttribute("aria-label", "Step " + (k + 1)); d.disabled = k > S.max;
        d.onclick = () => go(k);
        dots.appendChild(d);
      });
      top.appendChild(dots);
      stepCard.appendChild(top);
      stepCard.appendChild(el("div", "step-kicker", esc(step.kicker || `Step ${i + 1} of ${CASE.steps.length}`)));
      if (step.q) stepCard.appendChild(el("div", "step-q", step.q));
      if (step.help) stepCard.appendChild(el("p", "step-help", step.help));
      const body = el("div"); stepCard.appendChild(body);
      const fb = el("div"); fb.setAttribute("aria-live", "polite"); stepCard.appendChild(fb);
      const nav = el("div", "cs-nav");
      const back = el("button", "ghost", "Back"); back.disabled = i === 0; back.onclick = () => go(i - 1);
      const next = el("button", "", i === CASE.steps.length - 1 ? "See my summary" : "Next");
      next.onclick = () => (i === CASE.steps.length - 1 ? showSummary() : go(i + 1));
      nav.append(back, next); stepCard.appendChild(nav);
      const api = {
        saved: S.ans[i], done: !!S.done[i],
        save(a) { S.ans[i] = a; save(); },
        complete(a) { if (a !== undefined) S.ans[i] = a; S.done[i] = true; save(); next.disabled = false; dots.children[i].classList.add("done"); fileCard.classList.remove("cluemode"); },
        uncomplete() { S.done[i] = false; save(); next.disabled = true; dots.children[i].classList.remove("done"); },
        feedback(html, good) { fb.innerHTML = html ? `<div class="feedback ${good ? "good" : "bad"}">${html}</div>` : ""; },
        highlighted: highlightedText,
        file: fileCard,
        setClue(c) { clueCtl = c; },
      };
      next.disabled = !S.done[i];
      if (step.pre) { const pre = el("div"); body.appendChild(pre); step.pre(pre, api); }
      (TYPES[step.type] || TYPES.custom).render(step, body, api);
      if (window.matchMedia("(max-width: 860px)").matches && i !== 0) stepCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // ---------- summary ----------
    function scoreOf() {
      let got = 0, of = 0;
      CASE.steps.forEach((st, k) => { const a = S.ans[k]; if (a && a.pts) { got += a.pts[0]; of += a.pts[1]; } });
      return [got, of];
    }
    function items() {
      const out = [];
      CASE.steps.forEach((st, k) => {
        const a = S.ans[k]; if (!a) return;
        const t = TYPES[st.type] || TYPES.custom;
        (t.summary(st, a) || []).forEach((x) => out.push(x));
      });
      return out;
    }
    function showSummary() {
      layout.hidden = true; sumCard.hidden = false;
      const [got, of] = scoreOf(), list = items();
      const date = new Date().toLocaleDateString();
      sumCard.innerHTML = `
        <span class="tag no-print">Summary</span>
        <div class="sum-head"><div><h2 style="margin:0">${esc(CASE.title)}</h2><div class="muted small">${esc(CASE.kicker || "")}</div></div>
          <div class="small" style="text-align:right"><strong>${esc(S.name || "Name: ________")}</strong><br>${S.period ? "Period " + esc(S.period) + " · " : ""}${date}</div></div>
        ${of ? `<p><strong>Checked answers: ${got} / ${of}</strong></p>` : ""}
        ${list.map((x) => `<div class="sum-item"><div class="q">${x.q}${x.ok === true ? '<span class="mark ok">✓</span>' : x.ok === false ? '<span class="mark no">✗</span>' : ""}</div><div class="a">${esc(x.a || "(no answer)")}</div></div>`).join("")}
        <div class="sum-actions">
          <button id="csPrint">Print or save as PDF</button>
          <button class="ghost" id="csCopy">Copy my answers</button>
          <button class="ghost" id="csBack">Back to the case</button>
        </div>
        <div class="toast" id="csToast" aria-live="polite"></div>
        <p class="small muted no-print">Copy your answers to paste them into your class assignment, or print and turn them in.</p>`;
      sumCard.querySelector("#csPrint").onclick = () => window.print();
      sumCard.querySelector("#csBack").onclick = () => { sumCard.hidden = true; layout.hidden = false; go(cur); };
      sumCard.querySelector("#csCopy").onclick = () => {
        const strip = (h) => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent; };
        const txt = `${CASE.title}\n${S.name || ""}${S.period ? " · Period " + S.period : ""} · ${date}\n${of ? `Checked answers: ${got} / ${of}\n` : ""}\n` +
          list.map((x) => `${strip(x.q)}${x.ok === true ? " ✓" : x.ok === false ? " ✗" : ""}\n${x.a || "(no answer)"}\n`).join("\n");
        const ok = () => (sumCard.querySelector("#csToast").textContent = "Copied! Paste it into your assignment.");
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, () => fallback(txt, ok)); else fallback(txt, ok);
      };
      window.scrollTo(0, 0);
    }
    function fallback(txt, ok) {
      const t = document.createElement("textarea"); t.value = txt; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); try { document.execCommand("copy"); ok(); } catch (e) {} t.remove();
    }
  }

  // ---------- step types ----------
  const TYPES = {};

  TYPES.mc = {
    render(step, body, api) {
      const parts = step.parts || [{ q: null, options: step.options }];
      const picks = api.saved ? api.saved.picks.slice() : parts.map(() => null);
      const groups = parts.map((p, pi) => {
        const wrap = el("div", "part");
        if (p.q) wrap.appendChild(el("div", "q-label", p.q));
        const ch = el("div", "choices" + (p.options.some((o) => o.t.length > 28) ? " stack" : ""));
        p.options.forEach((o, oi) => { const b = el("button", "", esc(o.t)); b.dataset.oi = oi; ch.appendChild(b); });
        ch.addEventListener("click", (e) => {
          const b = e.target.closest("button"); if (!b || b.disabled) return;
          ch.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on");
          picks[pi] = +b.dataset.oi; check.disabled = picks.some((x) => x === null);
        });
        wrap.appendChild(ch); body.appendChild(wrap);
        return ch;
      });
      const check = el("button", "", step.opinion ? "Lock in my choice" : "Check"); check.disabled = true; check.style.marginTop = "6px";
      body.appendChild(check);
      const exWrap = el("div");
      body.appendChild(exWrap);
      function reveal(a) {
        check.remove();
        if (step.opinion) {
          groups.forEach((ch, pi) => ch.querySelectorAll("button").forEach((b) => { b.disabled = true; b.classList.toggle("on", +b.dataset.oi === a.picks[pi]); }));
          const fbs = parts.map((p, pi) => p.options[a.picks[pi]].fb).filter(Boolean);
          api.feedback(fbs.length || step.why ? `${fbs.join(" ")} ${step.why || ""}` : "", true);
        } else groups.forEach((ch, pi) => ch.querySelectorAll("button").forEach((b) => {
          const o = parts[pi].options[+b.dataset.oi]; b.disabled = true; b.classList.remove("on");
          if (o.ok) b.classList.add("right"); else if (+b.dataset.oi === a.picks[pi]) b.classList.add("wrong");
        }));
        if (!step.opinion) {
        const fbs = parts.map((p, pi) => p.options[a.picks[pi]].fb).filter(Boolean);
        api.feedback(`<strong>${a.ok ? "Correct!" : a.pts[0] ? "Partly right." : "Not quite."}</strong> ${fbs.join(" ")} ${step.why || ""}`, a.ok);
        }
        if (step.explain) {
          api.save(a);
          TYPES.write.render(Object.assign({ min: 12 }, step.explain, { inline: true }), exWrap, {
            saved: a.explainAns, done: false,
            save(x) { a.explainAns = x; api.save(a); },
            complete(x) { a.explainAns = x; api.complete(a); },
            uncomplete() { api.uncomplete(); },
            feedback() {}, highlighted: api.highlighted,
          });
        } else api.complete(a);
      }
      check.onclick = () => {
        let got = 0; parts.forEach((p, pi) => { if (p.options[picks[pi]].ok) got++; });
        reveal(step.opinion ? { picks } : { picks, ok: got === parts.length, pts: [got, parts.length] });
      };
      if (api.saved) {
        groups.forEach((ch, pi) => { const b = ch.querySelector(`[data-oi="${picks[pi]}"]`); if (b) b.classList.add("on"); });
        reveal(api.saved);
      }
    },
    summary(step, a) {
      const parts = step.parts || [{ q: step.q, options: step.options }];
      const out = parts.map((p, pi) => ({ q: (step.sumPrefix || "") + (p.q || step.q), a: p.options[a.picks[pi]].t, ok: step.opinion ? undefined : !!p.options[a.picks[pi]].ok })).map((x) => Object.assign(x, { q: x.q.replace(/<[^>]+>/g, "") }));
      if (step.explain && a.explainAns) out.push({ q: step.explain.q || "Explain", a: a.explainAns.text });
      return out;
    },
  };

  TYPES.sort = {
    render(step, body, api) {
      const placed = api.saved ? api.saved.placed.slice() : [];
      body.appendChild(el("p", "small muted", "<strong>Tap a card</strong>, then tap where it belongs."));
      const tray = el("div", "tray"); body.appendChild(tray);
      const bins = el("div", "bins"); bins.style.setProperty("--cols", step.cols || 2); body.appendChild(bins);
      step.bins.forEach((b) => {
        const x = el("button", "bin", `<strong>${esc(b.label)}</strong>${b.def ? `<span class="def">${esc(b.def)}</span>` : ""}<span class="in"></span>`);
        x.dataset.b = b.id; bins.appendChild(x);
      });
      const order = api.saved && api.saved.order ? api.saved.order : step.items.map((_, k) => k).sort(() => Math.random() - 0.5);
      let sel = null;
      function put(p) {
        const it = step.items[p.i];
        const tag = el("span", "placed" + (p.ok ? "" : " miss"), (p.ok ? "✓ " : "✗ ") + esc(it.t));
        bins.querySelector(`[data-b="${it.bin}"] .in`).appendChild(tag);
      }
      order.forEach((k) => {
        if (placed.some((p) => p.i === k)) return;
        const c = el("button", "chip", esc(step.items[k].t)); c.dataset.i = k; tray.appendChild(c);
      });
      placed.forEach(put);
      tray.addEventListener("click", (e) => {
        const c = e.target.closest(".chip"); if (!c) return;
        if (sel) sel.classList.remove("on");
        sel = sel === c ? null : c; if (sel) sel.classList.add("on");
        bins.querySelectorAll(".bin").forEach((b) => b.classList.toggle("ready", !!sel));
      });
      bins.addEventListener("click", (e) => {
        const b = e.target.closest(".bin"); if (!b) return;
        if (!sel) return api.feedback("Tap a card first, then tap where it belongs.", false);
        const i = +sel.dataset.i, it = step.items[i], ok = it.bin === b.dataset.b;
        const p = { i, bin: b.dataset.b, ok }; placed.push(p); put(p);
        const name = (id) => step.bins.find((x) => x.id === id).label;
        api.feedback(ok ? `<strong>Correct!</strong> ${esc(it.t)}: ${esc(name(it.bin))}. ${it.why || ""}`
          : `<strong>Not quite.</strong> ${esc(it.t)} goes in <strong>${esc(name(it.bin))}</strong>, not ${esc(name(b.dataset.b))}. ${it.why || ""}`, ok);
        sel.remove(); sel = null; bins.querySelectorAll(".bin").forEach((x) => x.classList.remove("ready"));
        const a = { placed, order, pts: [placed.filter((x) => x.ok).length, step.items.length] };
        if (placed.length === step.items.length) {
          api.complete(a);
          if (step.done) api.feedback(`<strong>All sorted: ${a.pts[0]} of ${a.pts[1]} right.</strong> ${step.done}`, a.pts[0] >= a.pts[1] - 1);
        } else api.save(a);
      });
    },
    summary(step, a) {
      return step.bins.map((b) => ({
        q: (step.sumLabel || "") + b.label,
        a: a.placed.filter((p) => step.items[p.i].bin === b.id).map((p) => step.items[p.i].t + (p.ok ? "" : " (missed at first)")).join("; "),
      })).concat([{ q: step.q.replace(/<[^>]+>/g, ""), a: `${a.pts[0]} of ${a.pts[1]} sorted correctly on the first try`, ok: a.pts[0] === a.pts[1] }]);
    },
  };

  TYPES.clue = {
    render(step, body, api) {
      const need = step.need || 1;
      let picks = api.saved ? api.saved.picks.slice() : [];
      const status = el("p", "small muted", ""); body.appendChild(status);
      const check = el("button", "", "Check my clue"); check.disabled = true; body.appendChild(check);
      const sents = () => [...api.file.querySelectorAll(".sent")];
      function paint() {
        sents().forEach((s) => s.classList.toggle("pick", picks.includes(s.dataset.k)));
        status.innerHTML = picks.length ? `Picked: ${picks.map((k) => "“" + esc(sents().find((s) => s.dataset.k === k).textContent.slice(0, 60)) + "…”").join(" ")}` : `Tap ${need === 1 ? "the sentence" : need + " sentences"} in the case file.`;
        check.disabled = picks.length < need;
      }
      let active = !api.saved;
      api.setClue({ active: () => active, tap(s) { const k = s.dataset.k; if (picks.includes(k)) picks = picks.filter((x) => x !== k); else { picks.push(k); if (picks.length > need) picks.shift(); } paint(); } });
      function reveal(a) {
        active = false; check.remove();
        sents().forEach((s) => { s.classList.remove("pick"); if (step.answers.includes(s.dataset.k)) s.classList.add("right"); else if (a.picks.includes(s.dataset.k)) s.classList.add("wrong"); });
        status.innerHTML = a.ok ? "" : "The green sentence is the clue.";
        api.feedback(`<strong>${a.ok ? "Good detective work!" : "Not quite."}</strong> ${step.why || ""}`, a.ok);
        api.complete(a);
      }
      check.onclick = () => {
        const ok = picks.every((k) => step.answers.includes(k));
        reveal({ picks, ok, pts: [ok ? 1 : 0, 1], text: picks.map((k) => sents().find((s) => s.dataset.k === k).textContent).join(" ") });
      };
      if (api.saved) reveal(api.saved); else paint();
    },
    summary(step, a) { return [{ q: (step.sumPrefix || "") + (step.sumQ || step.q).replace(/<[^>]+>/g, ""), a: a.text, ok: a.ok }]; },
  };

  TYPES.write = {
    render(step, body, api) {
      const min = step.min == null ? 15 : step.min;
      if (step.inline && step.q) body.appendChild(el("div", "q-label", step.q));
      if (step.frame) body.appendChild(el("div", "frame", step.frame));
      const ta = el("textarea", "cs-write"); ta.placeholder = step.placeholder || "Type your answer here.";
      ta.setAttribute("aria-label", (step.q || "Your answer").replace(/<[^>]+>/g, ""));
      ta.value = api.saved ? api.saved.text : "";
      const tools = el("div", "tools");
      if (step.starter) { const b = el("button", "ghost", "Use the sentence starter"); b.onclick = () => { ta.value = (ta.value ? ta.value.trimEnd() + "\n" : "") + step.starter; ta.focus(); upd(); }; tools.appendChild(b); }
      const ev = el("button", "ghost", "Insert highlighted evidence");
      ev.onclick = () => {
        const h = api.highlighted();
        if (!h.length) { hint.textContent = "First tap a sentence in the case file to highlight it."; return; }
        const add = h.filter((t) => !ta.value.includes(t)).map((t) => `"${t}"`).join(" ");
        if (add) {
          // insert at the cursor (inside empty quotes from the starter, if the cursor is there)
          let at = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
          if (document.activeElement !== ta) { const q = ta.value.indexOf('""'); at = q >= 0 ? q : ta.value.length; }
          let ins = add;
          if (ta.value.slice(at, at + 2) === '""') { ins = add; ta.value = ta.value.slice(0, at) + ins + ta.value.slice(at + 2); }
          else { const pre = ta.value.slice(0, at), sp = pre && !/\s$/.test(pre) ? " " : ""; ta.value = pre + sp + ins + ta.value.slice(at); }
          const pos = ta.value.indexOf(ins) + ins.length; ta.focus(); ta.setSelectionRange(pos, pos);
        } else ta.focus();
        upd();
      };
      tools.appendChild(ev);
      const hint = el("span", "small muted"); hint.style.alignSelf = "center"; tools.appendChild(hint);
      body.append(ta, tools);
      const checks = [{ label: `At least ${min} words`, test: (t) => words(t) >= min }].concat(step.checks || []);
      const ul = el("ul", "checklist"); body.appendChild(ul);
      checks.forEach((c) => ul.appendChild(el("li", "", esc(c.label))));
      let tmr;
      function upd() {
        const t = ta.value;
        checks.forEach((c, k) => ul.children[k].classList.toggle("met", !!c.test(t)));
        hint.textContent = "";
        clearTimeout(tmr);
        tmr = setTimeout(() => { const a = { text: t }; if (words(t) >= min) api.complete(a); else { api.save(a); api.uncomplete(); } }, 250);
      }
      ta.addEventListener("input", upd);
      checks.forEach((c, k) => ul.children[k].classList.toggle("met", !!c.test(ta.value)));
      if (api.saved && words(api.saved.text) >= min) api.complete(api.saved);
    },
    summary(step, a) { return [{ q: (step.sumQ || step.q).replace(/<[^>]+>/g, ""), a: a.text }]; },
  };

  TYPES.num = {
    render(step, body, api) {
      const vals = api.saved ? api.saved.vals.slice() : step.parts.map(() => "");
      const ins = step.parts.map((p, k) => {
        const f = el("div", "field");
        f.innerHTML = `<label>${p.q}</label><div style="display:flex;align-items:center;gap:6px;max-width:220px">${p.prefix ? `<strong>${esc(p.prefix)}</strong>` : ""}<input class="cs-in" type="number" inputmode="decimal" step="any">${p.suffix ? `<strong>${esc(p.suffix)}</strong>` : ""}</div>`;
        body.appendChild(f);
        const i = f.querySelector("input"); i.value = vals[k];
        i.oninput = () => { vals[k] = i.value; check.disabled = vals.some((v) => v === ""); };
        i.onkeydown = (e) => { if (e.key === "Enter" && !check.disabled) check.click(); };
        return i;
      });
      const check = el("button", "", "Check"); check.disabled = vals.some((v) => v === ""); body.appendChild(check);
      function reveal(a) {
        check.remove();
        ins.forEach((i, k) => { i.disabled = true; i.style.borderColor = a.okk[k] ? "var(--good)" : "var(--bad)"; i.style.background = a.okk[k] ? "var(--good-bg)" : "var(--bad-bg)"; });
        const msgs = step.parts.map((p, k) => (a.okk[k] ? "<strong>Right.</strong> " : "<strong>Answer:</strong> ") + (p.why || `The answer is ${p.prefix || ""}${p.answer}${p.suffix || ""}.`));
        api.feedback(`<strong>${a.ok ? "Correct!" : a.pts[0] ? "Partly right." : "Not quite."}</strong><br>${msgs.join("<br>")}`, a.ok);
        api.complete(a);
      }
      check.onclick = () => {
        const okk = step.parts.map((p, k) => Math.abs(parseFloat(vals[k]) - p.answer) <= (p.tol || 0.01));
        const got = okk.filter(Boolean).length;
        reveal({ vals, okk, ok: got === okk.length, pts: [got, okk.length] });
      };
      if (api.saved) reveal(api.saved);
    },
    summary(step, a) { return step.parts.map((p, k) => ({ q: (step.sumPrefix || "") + p.q.replace(/<[^>]+>/g, ""), a: `${p.prefix || ""}${a.vals[k]}${p.suffix || ""}`, ok: a.okk[k] })); },
  };

  TYPES.custom = {
    render(step, body, api) { step.render(body, api); },
    summary(step, a) { return step.summary ? step.summary(a) : []; },
  };

  // helpers pages can use
  const has = {
    number: (t) => /\d/.test(t),
    numbers: (n) => (t) => (t.match(/\d+(\.\d+)?%?/g) || []).length >= n,
    any: (list) => (t) => list.some((w) => t.toLowerCase().includes(w)),
    quote: (t) => /["“][^"”]{3,}["”]/.test(t),
    count: (list, n) => (t) => list.filter((w) => t.toLowerCase().includes(w)).length >= n,
  };
  return { run, esc, has, words };
})();
