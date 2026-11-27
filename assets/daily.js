/* Shared helpers for the Daily Agenda, Warm-Ups, and Exit Tickets. Needs /assets/lessons.js first.
   Nothing here is sent anywhere. A student's name is remembered in this browser only. */
window.Daily = (() => {
  const L = window.LESSONS;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const parse = (s) => new Date(s + "T12:00:00");
  const fmt = (s, long) => { if (!s) return "No class"; const d = parse(s); return (long ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()] : D[d.getDay()]) + ", " + M[d.getMonth()] + " " + d.getDate(); };
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const byN = (n) => L.find((l) => l.n === +n);

  /* Which lesson is "today"? Returns { lesson, day: "a"|"b", exact: bool, note } */
  function today(prefDay, now) {
    const t = iso(now || new Date());
    for (const d of [prefDay || "a", prefDay === "b" ? "a" : "b"]) {
      const l = L.find((x) => x[d] === t);
      if (l) return { lesson: l, day: d, exact: true };
    }
    const d = prefDay || "a";
    const next = L.find((x) => x[d] && x[d] > t);
    if (next) return { lesson: next, day: d, exact: false, note: (t < L[0].a ? "The semester hasn't started yet." : "No class today.") + ` Showing the next ${d.toUpperCase()}-day lesson.` };
    return { lesson: L[L.length - 1], day: d, exact: false, note: "The semester is over. Showing the last lesson." };
  }

  function qr(el, text, px) {
    if (typeof qrcode !== "function") { el.textContent = text; return; }
    const q = qrcode(0, "M"); q.addData(text); q.make();
    const n = q.getModuleCount(), quiet = 2, size = n + quiet * 2;
    let path = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    el.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${px || 220}" height="${px || 220}" shape-rendering="crispEdges" role="img" aria-label="QR code for ${esc(text)}"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  }

  /* Render auto-checked questions. qs: [{k:"mc"|"num"|"txt"|"fig", ...}]. onDone(result) after Submit. */
  function quiz(el, qs, opts) {
    opts = opts || {};
    const ans = qs.map(() => null);
    el.innerHTML = "";
    const items = qs.map((q, i) => {
      const box = document.createElement("div"); box.className = "dq";
      if (q.k === "fig") { box.innerHTML = q.html; box.classList.add("fig"); el.appendChild(box); return box; }
      const label = `<div class="dq-q">${esc(q.q)}</div>`;
      if (q.k === "mc") {
        box.innerHTML = label + `<div class="choices${q.o.some((o) => o.length > 22) ? " stack" : ""}">${q.o.map((o, j) => `<button type="button" data-j="${j}">${esc(o)}</button>`).join("")}</div>`;
        box.querySelector(".choices").addEventListener("click", (e) => {
          const b = e.target.closest("button"); if (!b || b.disabled) return;
          box.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on");
          ans[i] = +b.dataset.j; sync();
        });
      } else if (q.k === "num") {
        box.innerHTML = label + `<div class="dq-num">${q.pre ? `<b>${esc(q.pre)}</b>` : ""}<input class="cs-in" type="text" inputmode="decimal" autocomplete="off" aria-label="${esc(q.q)}">${q.suf ? `<b>${esc(q.suf)}</b>` : ""}</div>`;
        const inp = box.querySelector("input");
        inp.addEventListener("input", () => { ans[i] = inp.value.trim() === "" ? null : inp.value; sync(); });
      } else {
        box.innerHTML = label + `<textarea class="cs-write" rows="3" aria-label="${esc(q.q)}"></textarea>`;
        const ta = box.querySelector("textarea");
        ta.addEventListener("input", () => { ans[i] = ta.value.trim() ? ta.value : null; sync(); });
      }
      el.appendChild(box); return box;
    });
    const go = document.createElement("button"); go.type = "button"; go.className = "dq-submit"; go.textContent = opts.submit || "Submit";
    el.appendChild(go);
    const need = qs.map((q, i) => (q.k === "fig" ? -1 : i)).filter((i) => i >= 0);
    function sync() { go.disabled = need.some((i) => ans[i] === null); }
    sync();
    const toNum = (v) => parseFloat(String(v).replace(/[$,%\s]/g, ""));
    go.onclick = () => {
      let got = 0, of = 0;
      const res = qs.map((q, i) => {
        if (q.k === "fig" || q.k === "txt") return { q, a: ans[i] };
        if (q.k === "mc" && q.a < 0) return { q, a: q.o[ans[i]] };
        of++;
        const ok = q.k === "mc" ? ans[i] === q.a : Math.abs(toNum(ans[i]) - q.a) < 0.01;
        if (ok) got++;
        return { q, a: q.k === "mc" ? q.o[ans[i]] : ans[i], ok };
      });
      // lock and mark
      qs.forEach((q, i) => {
        const box = items[i]; if (q.k === "fig") return;
        box.querySelectorAll("button, input, textarea").forEach((x) => (x.disabled = true));
        if (q.k === "mc" && q.a >= 0) box.querySelectorAll("button").forEach((b) => { b.classList.remove("on"); if (+b.dataset.j === q.a) b.classList.add("right"); else if (+b.dataset.j === ans[i]) b.classList.add("wrong"); });
        if (q.k === "mc" && q.a < 0) box.querySelector(`[data-j="${ans[i]}"]`).classList.add("on");
        if (q.k === "num") { const r = res[i]; const inp = box.querySelector("input"); inp.style.borderColor = r.ok ? "var(--good)" : "var(--bad)"; inp.style.background = r.ok ? "var(--good-bg)" : "var(--bad-bg)"; }
        const r = res[i];
        if (r.ok === false || (r.ok && q.why)) {
          const fb = document.createElement("div"); fb.className = "feedback " + (r.ok ? "good" : "bad");
          fb.innerHTML = r.ok ? esc(q.why) : `<strong>Answer:</strong> ${q.k === "mc" ? esc(q.o[q.a]) : esc((q.pre || "") + q.a.toLocaleString() + (q.suf ? " " + q.suf : ""))}${q.why ? ". " + esc(q.why) : ""}`;
          box.appendChild(fb);
        }
      });
      go.remove();
      if (opts.onDone) opts.onDone({ got, of, res });
    };
  }

  return { L, esc, store, fmt, iso, byN, today, qr, quiz, parse };
})();
