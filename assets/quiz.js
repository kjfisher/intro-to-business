// Shared multiple-choice game engine for the class site.
// Usage: QuizGame({ rounds: 10, pool: [{kind, q, choices, ans, why, hint, extra}], doneMsg: (score, n) => "..." })
// Each pool item: q (question), ans (correct text), choices (array incl. ans) OR wrong (array of distractors), why (explanation).
(function () {
  const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  window.QuizGame = function (cfg) {
    const $ = (id) => document.getElementById(id);
    const root = $(cfg.mount || "quiz");
    root.innerHTML = `
      <div class="card" id="qzGame">
        <div class="scorebar"><span id="qzRound"></span><div class="progress"><div id="qzBar"></div></div><span id="qzScore"></span></div>
        <div class="muted small" id="qzKind"></div>
        <div class="scenario" id="qzQ"></div>
        <div id="qzExtra"></div>
        <div class="choices" id="qzChoices"></div>
        <button id="qzHint" class="ghost">Hint</button>
        <button id="qzNext" style="display:none">Next</button>
        <p class="hint" id="qzHintText" hidden></p>
        <div id="qzFeedback" aria-live="polite"></div>
      </div>
      <div class="card" id="qzDone" hidden style="text-align:center">
        <h2 style="margin-top:0">${cfg.doneTitle || "Nice work!"}</h2>
        <div class="big" id="qzFinal"></div><p id="qzMsg"></p>
        <button id="qzAgain">Play again</button> ${cfg.backHref ? `<a class="btn ghost" href="${cfg.backHref}">Back to the unit</a>` : ""}
      </div>`;
    let deck, i, score;
    const N = () => Math.min(cfg.rounds || 10, cfg.pool.length);
    function start() {
      // balance kinds: round-robin through shuffled kinds
      const byKind = {};
      shuffle(cfg.pool.slice()).forEach((q) => { (byKind[q.kind || ""] = byKind[q.kind || ""] || []).push(q); });
      const kinds = shuffle(Object.keys(byKind)); deck = [];
      while (deck.length < N()) { for (const k of kinds) { if (byKind[k].length && deck.length < N()) deck.push(byKind[k].pop()); } }
      deck = shuffle(deck); i = 0; score = 0; $("qzGame").hidden = false; $("qzDone").hidden = true; show();
    }
    function show() {
      const q = deck[i];
      $("qzRound").textContent = `Question ${i + 1} of ${deck.length}`; $("qzScore").textContent = `Score: ${score}`; $("qzBar").style.width = (i / deck.length) * 100 + "%";
      $("qzKind").textContent = q.kind || ""; $("qzQ").textContent = q.q; $("qzExtra").innerHTML = q.extra || "";
      $("qzHintText").hidden = true; $("qzHintText").textContent = q.hint || cfg.hint || ""; $("qzHint").style.display = (q.hint || cfg.hint) ? "" : "none";
      $("qzFeedback").innerHTML = ""; $("qzNext").style.display = "none"; $("qzChoices").innerHTML = "";
      const choices = q.choices ? (q.keepOrder ? q.choices.slice() : shuffle(q.choices.slice())) : shuffle([q.ans, ...q.wrong]);
      if (choices.some((c) => c.length > 28)) $("qzChoices").style.flexDirection = "column"; else $("qzChoices").style.flexDirection = "";
      choices.forEach((c) => { const b = document.createElement("button"); b.textContent = c; b.dataset.v = c; b.style.textAlign = "left"; b.onclick = () => answer(b, c); $("qzChoices").appendChild(b); });
    }
    function answer(b, c) {
      const q = deck[i], ok = c === q.ans; if (ok) score++;
      $("qzChoices").querySelectorAll("button").forEach((x) => { x.disabled = true; if (x.dataset.v === q.ans) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
      $("qzFeedback").innerHTML = `<div class="feedback ${ok ? "good" : "bad"}"><strong>${ok ? "Correct!" : "Not quite."}</strong> ${ok ? "" : "The answer is: " + q.ans + ". "}${q.why || ""}</div>`;
      $("qzScore").textContent = `Score: ${score}`; $("qzHint").style.display = "none";
      $("qzNext").style.display = ""; $("qzNext").textContent = i + 1 < deck.length ? "Next" : "See my score"; $("qzNext").focus();
    }
    $("qzHint").onclick = () => { $("qzHintText").hidden = false; };
    $("qzNext").onclick = () => {
      i++; if (i < deck.length) return show();
      $("qzBar").style.width = "100%"; $("qzGame").hidden = true; $("qzDone").hidden = false; $("qzFinal").textContent = `${score} / ${deck.length}`;
      $("qzMsg").textContent = cfg.doneMsg ? cfg.doneMsg(score, deck.length) : (score >= deck.length * 0.8 ? "Great job!" : "Keep practicing and play again.");
    };
    $("qzAgain").onclick = start;
    start();
  };
})();
