/* Quest Kit · live HTML labs for Tredence GenAI Nov26
 * A trainer page includes:   <script src="/labs/_kit/quest.js" defer></script>
 * and one config block:      <script type="application/json" id="quest-config">{...}</script>
 * Questions render into      <div data-quest="m1"></div>   (scenario / choice / text questions of module m1)
 *                            <div data-quest-quiz="m1"></div> (module quiz of m1)
 * Every answer is saved on the hub the moment it is given (participant = the lab VM it comes from),
 * gives XP on screen, and the trainer sees it live on /arena/live.
 */
(function () {
  "use strict";
  var API = (window.QUEST_API || "/arena") + "/api/live";
  var XP = { right: 20, wrong: 5, text: 15 };
  var RANKS = [[0, "Rookie"], [60, "Explorer"], [150, "Analyst"], [260, "Builder"], [400, "Architect"], [600, "GenAI Master"]];
  var cfg, me = null, preview = true, answered = {}, pageXP = 0, totalXP = 0, combo = 0;

  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rank(x) { var r = RANKS[0][1]; RANKS.forEach(function (k) { if (x >= k[0]) r = k[1]; }); return r; }
  function nextRank(x) { for (var i = 0; i < RANKS.length; i++) if (RANKS[i][0] > x) return RANKS[i]; return null; }

  function css() {
    var s = document.createElement("style");
    s.textContent = [
      ".qk-hud{position:fixed;top:12px;right:12px;z-index:9999;background:#111827;color:#f9fafb;border-radius:14px;padding:10px 14px;font:14px/1.35 system-ui,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);min-width:210px}",
      ".qk-hud b{font-size:18px}.qk-hud .qk-r{color:#fbbf24;font-weight:700}.qk-hud .qk-bar{height:6px;background:#374151;border-radius:4px;margin-top:6px;overflow:hidden}.qk-hud .qk-bar i{display:block;height:100%;background:#fbbf24;transition:width .6s}",
      ".qk-hud .qk-s{font-size:12px;color:#9ca3af}.qk-min{cursor:pointer;float:right;color:#9ca3af;margin-left:8px}",
      ".qk-prev{position:fixed;left:0;right:0;bottom:0;z-index:9998;background:#b45309;color:#fff;text-align:center;padding:6px;font:13px system-ui,sans-serif}",
      ".qk-card{background:#fff;color:#111827;border:1px solid #e5e7eb;border-left:5px solid #6366f1;border-radius:12px;padding:16px 18px;margin:16px 0;font:15px/1.5 system-ui,Segoe UI,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.06)}",
      ".qk-card.qk-scenario{border-left-color:#f59e0b}.qk-card.qk-text{border-left-color:#10b981}.qk-card.qk-quiz{border-left-color:#ec4899}",
      ".qk-tag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#6b7280;margin-bottom:6px}",
      ".qk-story{background:#fffbeb;border-radius:8px;padding:10px 12px;margin:6px 0 10px;color:#78350f}",
      ".qk-ask{font-weight:600;margin:4px 0 10px}",
      ".qk-opt{display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border:1px solid #d1d5db;border-radius:9px;background:#f9fafb;color:#111827;font:inherit;cursor:pointer;transition:all .15s}",
      ".qk-opt:hover:not([disabled]){border-color:#6366f1;background:#eef2ff}.qk-opt[disabled]{cursor:default}",
      ".qk-opt.qk-right{background:#dcfce7;border-color:#16a34a}.qk-opt.qk-wrong{background:#fee2e2;border-color:#dc2626}",
      ".qk-exp{margin-top:10px;padding:10px 12px;border-radius:8px;background:#f3f4f6;display:none}.qk-done .qk-exp{display:block}",
      ".qk-card textarea{width:100%;min-height:90px;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:8px;font:inherit;color:#111827;background:#fff}",
      ".qk-btn{margin-top:8px;padding:8px 16px;border:0;border-radius:8px;background:#4f46e5;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer}.qk-btn[disabled]{background:#9ca3af;cursor:default}",
      ".qk-note{font-size:13px;color:#6b7280;margin-left:8px}",
      ".qk-qhead{display:flex;justify-content:space-between;align-items:center;gap:8px}.qk-score{font-weight:700;color:#be185d}",
      ".qk-qitem{border-top:1px dashed #e5e7eb;padding-top:10px;margin-top:10px}",
      ".qk-toast{position:fixed;right:24px;top:110px;z-index:10000;font:800 22px system-ui,sans-serif;color:#16a34a;text-shadow:0 1px 0 #fff;animation:qkup 1.4s ease-out forwards;pointer-events:none}",
      ".qk-toast.qk-meh{color:#d97706}@keyframes qkup{0%{opacity:0;transform:translateY(10px)}15%{opacity:1}100%{opacity:0;transform:translateY(-50px)}}",
      ".qk-confetti{position:fixed;top:-10px;width:9px;height:14px;z-index:10001;pointer-events:none;animation:qkfall 2.2s linear forwards}@keyframes qkfall{to{transform:translateY(105vh) rotate(720deg);opacity:.7}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function hud() {
    var h = $(".qk-hud");
    if (!h) { h = document.createElement("div"); h.className = "qk-hud"; document.body.appendChild(h); }
    var total = allQuestions().length, done = Object.keys(answered).length;
    var nr = nextRank(pageXP), base = 0;
    RANKS.forEach(function (k) { if (pageXP >= k[0]) base = k[0]; });
    var pct = nr ? Math.round(100 * (pageXP - base) / (nr[0] - base)) : 100;
    h.innerHTML = '<span class="qk-min" title="hide">–</span>' +
      '<div class="qk-s">' + esc(me ? me.name : "Preview") + "</div>" +
      '<div><b>' + pageXP + " XP</b> · <span class='qk-r'>" + rank(pageXP) + "</span>" + (combo >= 2 ? " · 🔥" + combo : "") + "</div>" +
      '<div class="qk-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="qk-s">' + done + " / " + total + " answered" + (nr ? " · " + (nr[0] - pageXP) + " XP to " + nr[1] : " · top rank!") + "</div>";
    $(".qk-min", h).onclick = function () { h.style.display = "none"; };
  }

  function toast(text, meh) {
    var t = document.createElement("div"); t.className = "qk-toast" + (meh ? " qk-meh" : ""); t.textContent = text;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1500);
  }
  function confetti() {
    var colors = ["#f59e0b", "#10b981", "#6366f1", "#ec4899", "#ef4444"];
    for (var i = 0; i < 60; i++) {
      var c = document.createElement("div"); c.className = "qk-confetti";
      c.style.left = Math.random() * 100 + "vw"; c.style.background = colors[i % colors.length];
      c.style.animationDelay = Math.random() * 0.6 + "s"; document.body.appendChild(c);
      (function (el) { setTimeout(function () { el.remove(); }, 3200); })(c);
    }
  }

  function allQuestions() {
    var out = [];
    (cfg.modules || []).forEach(function (m) {
      (m.questions || []).forEach(function (q) { out.push({ m: m, q: q, kind: q.type || "choice" }); });
      (m.quiz || []).forEach(function (q) { out.push({ m: m, q: q, kind: "quiz" }); });
    });
    return out;
  }
  function totals() {
    var a = 0, t = 0;
    allQuestions().forEach(function (x) { if (x.kind === "text") t++; else a++; });
    return { auto: a, text: t };
  }

  // ---- saving (with a retry queue so a network blip never loses an answer)
  var QKEY = function () { return "quest-queue-" + cfg.page; };
  function queueGet() { try { return JSON.parse(localStorage.getItem(QKEY()) || "[]"); } catch (e) { return []; } }
  function queueSet(v) { try { localStorage.setItem(QKEY(), JSON.stringify(v)); } catch (e) {} }

  function post(body) {
    return fetch(API + "/answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.detail || r.status); return j; }); });
  }
  function send(x, answer, correct) {
    var t = totals();
    var body = { page: cfg.page, day: cfg.day, title: cfg.title, module: x.m.id, qid: x.q.id, kind: x.kind,
      prompt: (x.q.story ? x.q.story + " | " : "") + (x.q.ask || ""), answer: answer, correct: correct,
      auto_total: t.auto, text_total: t.text };
    if (preview) return Promise.resolve({ saved: false, preview: true });
    return post(body).then(function (j) {
      if (j.total_xp != null) totalXP = j.total_xp;
      if (j.page_xp != null) { pageXP = j.page_xp; hud(); }
      return j;
    }).catch(function (e) {
      if (/at least|day|needed/i.test(String(e.message))) throw e;   // a real problem with the answer: show it
      var q = queueGet(); q.push(body); queueSet(q); return { saved: false, queued: true };
    });
  }
  function flush() {
    var q = queueGet(); if (!q.length || preview) return;
    var b = q[0];
    post(b).then(function () { queueSet(queueGet().slice(1)); flush(); }).catch(function () {});
  }

  // ---- rendering
  function choiceCard(x, holder) {
    var q = x.q, kind = x.kind;
    var div = document.createElement("div");
    div.className = kind === "quiz" ? "qk-qitem" : "qk-card qk-" + kind;
    var tag = kind === "scenario" ? "🧭 Scenario" : kind === "quiz" ? "" : "⚡ Quick check";
    div.innerHTML = (tag ? '<div class="qk-tag">' + tag + "</div>" : "") +
      (q.story ? '<div class="qk-story">' + esc(q.story) + "</div>" : "") +
      '<div class="qk-ask">' + esc(q.ask) + "</div>" +
      (q.options || []).map(function (o, i) { return '<button class="qk-opt" data-i="' + i + '">' + String.fromCharCode(65 + i) + ". " + esc(o) + "</button>"; }).join("") +
      '<div class="qk-exp"></div>';
    holder.appendChild(div);
    function show(i, right) {
      div.classList.add("qk-done");
      $$(".qk-opt", div).forEach(function (b) {
        b.disabled = true;
        var bi = +b.dataset.i;
        if (bi === +q.answer) b.classList.add("qk-right");
        if (bi === i && !right) b.classList.add("qk-wrong");
      });
      $(".qk-exp", div).innerHTML = (right ? "✅ <b>Correct.</b> " : "❌ <b>Not quite.</b> ") + esc(q.explain || "");
    }
    var prev = answered[q.id];
    if (prev) { var pi = (q.options || []).indexOf(prev.answer); show(pi, !!prev.correct); }
    $$(".qk-opt", div).forEach(function (b) {
      b.onclick = function () {
        if (answered[q.id]) return;
        var i = +b.dataset.i, right = i === +q.answer;
        answered[q.id] = { answer: q.options[i], correct: right ? 1 : 0 };
        show(i, right);
        combo = right ? combo + 1 : 0;
        var gain = right ? XP.right : XP.wrong;
        if (preview) { pageXP += gain; hud(); }
        toast("+" + gain + " XP" + (right && combo >= 3 ? " 🔥" : ""), !right);
        send(x, q.options[i], right).then(function () { hud(); if (kind === "quiz") quizScore(x.m.id); });
        hud();
      };
    });
    return div;
  }

  function textCard(x, holder) {
    var q = x.q, min = +q.min || 20;
    var div = document.createElement("div");
    div.className = "qk-card qk-text";
    div.innerHTML = '<div class="qk-tag">✍️ Your thinking</div><div class="qk-ask">' + esc(q.ask) + "</div>" +
      (q.hint ? '<div class="qk-note" style="margin:0 0 6px">' + esc(q.hint) + "</div>" : "") +
      '<textarea placeholder="Write your answer (at least ' + min + ' characters)"></textarea>' +
      '<div><button class="qk-btn">Submit</button><span class="qk-note"></span></div>';
    holder.appendChild(div);
    var ta = $("textarea", div), btn = $(".qk-btn", div), note = $(".qk-note:last-child", div);
    if (answered[q.id]) { ta.value = answered[q.id].answer || ""; btn.textContent = "Update"; note.textContent = "Saved ✔"; }
    btn.onclick = function () {
      var v = ta.value.trim();
      if (v.length < min) { note.textContent = "Please write at least " + min + " characters (" + v.length + " so far)."; return; }
      var first = !answered[q.id];
      btn.disabled = true;
      send(x, v, null).then(function (j) {
        answered[q.id] = { answer: v };
        if (first) { if (preview) pageXP += XP.text; toast("+" + XP.text + " XP"); }
        note.textContent = j.queued ? "Saved on this computer, will send when online" : j.preview ? "Preview - not saved" : first ? "Saved ✔" : "Updated ✔";
        btn.textContent = "Update"; btn.disabled = false; hud();
      }).catch(function (e) { note.textContent = String(e.message); btn.disabled = false; });
    };
  }

  function quizScore(mid) {
    var m = (cfg.modules || []).filter(function (k) { return k.id === mid; })[0]; if (!m || !m.quiz) return;
    var box = document.querySelector('[data-quest-quiz="' + mid + '"] .qk-score'); if (!box) return;
    var got = 0, done = 0;
    m.quiz.forEach(function (q) { if (answered[q.id]) { done++; if (answered[q.id].correct) got++; } });
    box.textContent = done < m.quiz.length ? done + " / " + m.quiz.length + " answered" : "Score: " + got + " / " + m.quiz.length;
    if (done === m.quiz.length && !box.dataset.cel) {
      box.dataset.cel = 1;
      if (got === m.quiz.length) { confetti(); toast("Perfect quiz! 🏆"); } else if (got / m.quiz.length >= 0.7) toast("Quiz done 🎯");
    }
  }

  function holderFor(attr, mid) {
    var h = document.querySelector("[" + attr + '="' + mid + '"]');
    if (h) return h;
    h = document.createElement("div"); h.setAttribute(attr, mid);
    var sec = document.getElementById(mid) || document.querySelector("main") || document.body;
    sec.appendChild(h); return h;
  }

  function render() {
    (cfg.modules || []).forEach(function (m) {
      if ((m.questions || []).length) {
        var h = holderFor("data-quest", m.id); h.innerHTML = "";
        m.questions.forEach(function (q) {
          var x = { m: m, q: q, kind: q.type || "choice" };
          if (x.kind === "text") textCard(x, h); else choiceCard(x, h);
        });
      }
      if ((m.quiz || []).length) {
        var qh = holderFor("data-quest-quiz", m.id); qh.innerHTML = "";
        var card = document.createElement("div"); card.className = "qk-card qk-quiz";
        card.innerHTML = '<div class="qk-qhead"><div class="qk-tag">🏁 ' + esc(m.title || m.id) + " · module quiz</div><span class=\"qk-score\"></span></div>";
        qh.appendChild(card);
        m.quiz.forEach(function (q) { choiceCard({ m: m, q: q, kind: "quiz" }, card); });
        quizScore(m.id);
      }
    });
    hud();
  }

  function start() {
    var el = document.getElementById("quest-config");
    if (!el) { console.warn("quest.js: no <script id=quest-config> found"); return; }
    try { cfg = JSON.parse(el.textContent); } catch (e) { alert("Quest config is not valid JSON: " + e.message); return; }
    if (!cfg.page || !cfg.day) { alert("Quest config needs 'page' and 'day'"); return; }
    css();
    fetch(API + "/whoami", { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return { pid: null }; })
      .then(function (w) {
        if (w.pid) { me = w; preview = false; totalXP = w.total_xp || 0; }
        if (preview) {
          var b = document.createElement("div"); b.className = "qk-prev";
          b.textContent = "Preview mode - answers are NOT saved. Participants: open this page on your lab computer.";
          document.body.appendChild(b);
          return { answers: [] };
        }
        return fetch(API + "/mine?page=" + encodeURIComponent(cfg.page), { cache: "no-store" }).then(function (r) { return r.json(); });
      })
      .then(function (m) {
        (m.answers || []).forEach(function (a) { answered[a.qid] = a; });
        pageXP = m.page_xp || 0;
        render(); flush(); setInterval(flush, 10000);
      });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
