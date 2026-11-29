/* Shared helpers for the class games (Corners, Duel, Vault). Needs /assets/bank.js and /assets/bank-extra.js. */
window.G = (() => {
  const UNITS = { 1: "Unit 1 · Intro to Business", 2: "Unit 2 · Entrepreneurship", 3: "Unit 3 · Consumer Behavior and Marketing", 4: "Unit 4 · Economics", 5: "Unit 5 · Accounting", final: "Final review · All units" };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const B = (window.BANK || []).filter((q) => q.w && q.w.length >= 1);
  const unitParam = () => { const u = new URLSearchParams(location.search).get("unit"); return /^[1-5]$/.test(u || "") ? u : u === "final" ? "final" : null; };
  // questions for a unit ("final" = every unit), each with 4 shuffled choices and the index of the right one
  function pool(unit, opts) {
    opts = opts || {};
    let qs = B.filter((q) => unit === "final" || q.u === +unit);
    if (opts.noVocab) qs = qs.filter((q) => q.t !== "Vocabulary");
    return shuffle(qs).map(choices);
  }
  function choices(q) {
    const o = shuffle([q.a].concat(q.w.slice(0, 3)));
    return Object.assign({}, q, { o, r: o.indexOf(q.a) });
  }
  // a row of unit buttons; calls onPick(unit)
  function unitPicker(el, cur, onPick, withFinal) {
    const list = ["1", "2", "3", "4", "5"].concat(withFinal === false ? [] : ["final"]);
    el.innerHTML = list.map((u) => `<button type="button" data-u="${u}" class="${u === cur ? "on" : ""}">${u === "final" ? "All units" : "Unit " + u}</button>`).join("");
    el.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; el.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); onPick(b.dataset.u); };
  }
  function fullscreen(on) {
    try {
      if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement) document.exitFullscreen();
    } catch (e) {}
  }
  return { UNITS, esc, shuffle, B, pool, choices, unitParam, unitPicker, fullscreen };
})();
