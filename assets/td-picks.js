/* NFL TD picks: a personal tab for people the owner has granted the feature.
   window.TBTdPicks + CommonJS for node --test. Data comes from GET /api/me/td-picks
   and is only ever the signed-in person's own; the server is the lock (404 for
   everyone else). Nothing here is shown unless /api/me lists "td_picks".
   A pick is a hit when the player scored a non-passing TD. Day = US Eastern kickoff date. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TBTdPicks = api;
  if (root && root.TD && root.TD.loaded) root.TD.loaded["td-picks"] = true;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  var FEATURE = "td_picks";
  var PATH = "/api/me/td-picks";
  var POS_ORDER = ["QB", "RB", "FB", "WR", "TE"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DOW = ["M", "T", "W", "T", "F", "S", "S"];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pct(a, b) { return b ? Math.round((a / b) * 1000) / 10 : null; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function signed(n) { return (n > 0 ? "+" : "") + n; }

  /** Only https images from the ESPN CDN are ever drawn. */
  function safeImg(url) { return /^https:\/\/a\.espncdn\.com\//.test(String(url || "")) ? String(url) : ""; }

  function hasFeature(me) {
    return !!me && Array.isArray(me.user_features) && me.user_features.indexOf(FEATURE) >= 0;
  }

  function adapt(payload) {
    var games = payload && Array.isArray(payload.games) ? payload.games : [];
    return games.filter(function (g) { return g && g.id && /^\d{4}-\d{2}-\d{2}$/.test(String(g.day || "")); }).map(function (g) {
      return {
        id: String(g.id), day: String(g.day), kickoff: String(g.kickoff || ""), week: Number(g.week) || null,
        away: g.away || {}, home: g.home || {},
        picks: (Array.isArray(g.picks) ? g.picks : []).map(function (p) {
          var base = Number(p.base);
          return { id: String(p.id), n: String(p.n || ""), p: String(p.p || ""), j: String(p.j || ""), t: String(p.t || ""),
            td: p.td == null ? null : (Number(p.td) || 0), base: p.base != null && Number.isFinite(base) ? base : null };
        })
      };
    });
  }

  function outcome(p) { return p.td == null ? "pending" : (p.td > 0 ? "hit" : "miss"); }

  function tally(picks) {
    var hits = 0, misses = 0, pending = 0, exp = 0, expN = 0;
    picks.forEach(function (p) {
      var o = outcome(p);
      if (o === "hit") hits++; else if (o === "miss") misses++; else pending++;
      if (o !== "pending" && p.base != null) { exp += p.base; expN++; }
    });
    var graded = hits + misses;
    return { picks: picks.length, hits: hits, misses: misses, pending: pending, net: hits - misses,
      strike_pct: pct(hits, graded), expected_hits: round2(exp), expected_pct: expN ? Math.round((exp / expN) * 1000) / 10 : null,
      edge_hits: expN ? round2(hits - exp) : null };
  }

  function totals(games) {
    var all = []; games.forEach(function (g) { all = all.concat(g.picks); });
    var t = tally(all);
    t.games_seen = games.length;
    t.games_picked = games.filter(function (g) { return g.picks.length; }).length;
    return t;
  }

  function byDay(games) {
    var map = {};
    games.forEach(function (g) { (map[g.day] = map[g.day] || []).push(g); });
    return Object.keys(map).sort().map(function (date) {
      var picks = []; map[date].forEach(function (g) { picks = picks.concat(g.picks); });
      var t = tally(picks); t.date = date; t.games = map[date]; return t;
    });
  }

  function byPosition(games) {
    var map = {};
    games.forEach(function (g) { g.picks.forEach(function (p) { var k = p.p || "Other"; (map[k] = map[k] || []).push(p); }); });
    var rank = function (k) { var i = POS_ORDER.indexOf(k); return i < 0 ? 99 : i; };
    return Object.keys(map).map(function (pos) { var t = tally(map[pos]); t.pos = pos; return t; })
      .sort(function (a, b) { return rank(a.pos) - rank(b.pos) || b.picks - a.picks; });
  }

  function tone(day) {
    if (!day || !day.picks) return "none";
    if (day.hits + day.misses === 0) return day.pending ? "pending" : "none";
    return day.net > 0 ? "win" : (day.net < 0 ? "loss" : "even");
  }

  /** Mondays-first month grid. Cells are null for padding, else {date, day (stats or null)}. */
  function monthGrid(year, month, days) {
    var byDate = {}; days.forEach(function (d) { byDate[d.date] = d; });
    var first = new Date(Date.UTC(year, month, 1));
    var lead = (first.getUTCDay() + 6) % 7;
    var n = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    var cells = []; for (var i = 0; i < lead; i++) cells.push(null);
    for (var d = 1; d <= n; d++) {
      var date = year + "-" + String(month + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      cells.push({ date: date, n: d, day: byDate[date] || null });
    }
    while (cells.length % 7) cells.push(null);
    return cells;
  }

  function monthsOf(days) {
    var seen = {}, out = [];
    days.forEach(function (d) { var k = d.date.slice(0, 7); if (!seen[k]) { seen[k] = 1; out.push({ y: +k.slice(0, 4), m: +k.slice(5, 7) - 1 }); } });
    return out;
  }

  function prettyDay(date) {
    var p = date.split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()] + " " + p[2] + " " + MONTHS[p[1] - 1].slice(0, 3);
  }

  var CSS = ".tdp{max-width:760px;margin:0 auto}.tdp h1{margin:0 0 4px}.tdp .sub{color:var(--muted);font-size:var(--t-sub);margin:0 0 14px}"
    + ".tdp .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}"
    + ".tdp .tile{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}.tdp .tile b{display:block;font-size:22px;font-variant-numeric:tabular-nums}"
    + ".tdp .tile span{color:var(--muted);font-size:12px}.tdp .win{color:var(--win)}.tdp .loss{color:var(--loss)}"
    + ".tdp .card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:14px}.tdp h2{font-size:15px;margin:0 0 10px}"
    + ".tdp .mh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.tdp .mh button{background:var(--card2);border:1px solid var(--line);color:var(--txt);border-radius:8px;min-width:44px;min-height:44px;cursor:pointer}"
    + ".tdp .mh button:disabled{opacity:.35;cursor:default}.tdp .grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.tdp .dow{color:var(--faint);font-size:11px;text-align:center}"
    + ".tdp .cell{aspect-ratio:1;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--faint);font-size:11px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0}"
    + ".tdp .cell.has{background:var(--card2);border-color:var(--line);color:var(--txt);cursor:pointer;min-height:44px}.tdp .cell.has b{font-size:14px;font-variant-numeric:tabular-nums}"
    + ".tdp .cell.win{background:rgba(46,175,98,.18);border-color:rgba(46,175,98,.5)}.tdp .cell.loss{background:rgba(229,89,95,.18);border-color:rgba(229,89,95,.5)}"
    + ".tdp .cell.win b{color:var(--win)}.tdp .cell.loss b{color:var(--loss)}.tdp .cell.sel{outline:2px solid var(--accent)}"
    + ".tdp table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}.tdp th{color:var(--muted);font-weight:500;text-align:right;font-size:12px;padding:4px 6px}.tdp th:first-child,.tdp td:first-child{text-align:left}.tdp td{text-align:right;padding:8px 6px;border-top:1px solid var(--line)}"
    + ".tdp .game{border-top:1px solid var(--line);padding:10px 0}.tdp .game:first-child{border-top:0}.tdp .teams{display:flex;align-items:center;gap:8px;font-weight:600}.tdp .teams img{width:26px;height:26px;object-fit:contain}"
    + ".tdp .pk{display:flex;justify-content:space-between;gap:8px;padding:6px 0 0 34px;font-size:14px}.tdp .pk i{font-style:normal;color:var(--muted);font-size:12px}.tdp .skip{color:var(--faint);font-size:13px;padding:6px 0 0 34px}"
    + ".tdp .note{color:var(--faint);font-size:12px;margin:0 0 20px}";

  function renderBody(games, state) {
    var days = byDay(games), t = totals(games), pos = byPosition(games);
    var months = monthsOf(days);
    if (state.month == null || state.month >= months.length) state.month = months.length - 1;
    var mo = months[state.month], cells = mo ? monthGrid(mo.y, mo.m, days) : [];
    var above = t.edge_hits;
    var h = '<div class="tiles">'
      + '<div class="tile"><b class="' + (t.net > 0 ? "win" : t.net < 0 ? "loss" : "") + '">' + signed(t.net) + "</b><span>Hits minus misses</span></div>"
      + '<div class="tile"><b>' + t.hits + "–" + t.misses + "</b><span>Hits–misses" + (t.pending ? " · " + t.pending + " pending" : "") + "</span></div>"
      + '<div class="tile"><b>' + (t.strike_pct == null ? "—" : t.strike_pct + "%") + "</b><span>Strike rate" + (t.expected_pct != null ? " · chance " + t.expected_pct + "%" : "") + "</span></div></div>";
    if (above != null) h += '<p class="sub">' + (above >= 0 ? "+" : "") + above + " hits against the " + t.expected_hits + " you would expect by chance at the same positions.</p>";
    if (mo) {
      h += '<div class="card"><div class="mh"><button type="button" data-m="-1" aria-label="Previous month"' + (state.month === 0 ? " disabled" : "") + '>‹</button><b>' + MONTHS[mo.m] + " " + mo.y + '</b><button type="button" data-m="1" aria-label="Next month"' + (state.month >= months.length - 1 ? " disabled" : "") + ">›</button></div>"
        + '<div class="grid">' + DOW.map(function (d) { return '<div class="dow">' + d + "</div>"; }).join("");
      cells.forEach(function (c) {
        if (!c) { h += "<div></div>"; return; }
        if (!c.day) { h += '<div class="cell">' + c.n + "</div>"; return; }
        var tn = tone(c.day);
        h += '<button type="button" class="cell has ' + (tn === "win" || tn === "loss" ? tn : "") + (state.day === c.date ? " sel" : "") + '" data-day="' + esc(c.date) + '" aria-label="' + esc(prettyDay(c.date)) + ", " + signed(c.day.net) + '">'
          + "<span>" + c.n + "</span><b>" + (c.day.hits + c.day.misses ? signed(c.day.net) : "·") + "</b></button>";
      });
      h += "</div></div>";
    }
    var sel = days.filter(function (d) { return d.date === state.day; })[0];
    if (sel) {
      h += '<div class="card"><h2>' + esc(prettyDay(sel.date)) + " · " + sel.hits + "–" + sel.misses + (sel.pending ? " · " + sel.pending + " pending" : "") + "</h2>";
      sel.games.forEach(function (g) {
        var a = g.away || {}, hm = g.home || {};
        var img = function (x) { var u = safeImg(x.logo); return u ? '<img src="' + esc(u) + '" alt="" loading="lazy" decoding="async">' : ""; };
        h += '<div class="game"><div class="teams">' + img(a) + esc(a.ab || "") + " @ " + img(hm) + esc(hm.ab || "") + "</div>";
        if (!g.picks.length) h += '<div class="skip">No pick</div>';
        g.picks.forEach(function (p) {
          var o = outcome(p);
          h += '<div class="pk"><span>' + esc(p.n) + " <i>" + esc(p.p) + (p.t ? " · " + esc(p.t) : "") + "</i></span><b class=\"" + (o === "hit" ? "win" : o === "miss" ? "loss" : "") + '">'
            + (o === "pending" ? "Pending" : o === "hit" ? (p.td >= 2 ? p.td + " TDs" : "TD") : "No TD") + "</b></div>";
        });
        h += "</div>";
      });
      h += "</div>";
    }
    if (pos.length) {
      h += '<div class="card"><h2>By position</h2><table><thead><tr><th>Pos</th><th>Picks</th><th>Hits</th><th>Strike</th><th>Chance</th></tr></thead><tbody>'
        + pos.map(function (r) { return "<tr><td>" + esc(r.pos) + "</td><td>" + r.picks + "</td><td>" + r.hits + "</td><td>" + (r.strike_pct == null ? "—" : r.strike_pct + "%") + "</td><td>" + (r.expected_pct == null ? "—" : r.expected_pct + "%") + "</td></tr>"; }).join("")
        + "</tbody></table></div>";
    }
    h += '<p class="note">Passing touchdowns do not count. Days are US Eastern kickoff dates.</p>';
    return h;
  }

  /** Mounts into el. opts: {call(path,init)->Promise<Response>, onBack(), onUnavailable()}. */
  function mount(el, opts) {
    opts = opts || {};
    var d = el.ownerDocument;
    if (!d.getElementById("tdp-css")) { var st = d.createElement("style"); st.id = "tdp-css"; st.textContent = CSS; d.head.appendChild(st); }
    var state = { month: null, day: null }, games = [];
    var shell = '<div class="back" id="tdp-back">← Back</div><div class="tdp"><h1>NFL TD picks</h1><p class="sub" id="tdp-sub">Loading…</p><div id="tdp-body"></div></div>';
    el.innerHTML = shell;
    var back = el.querySelector("#tdp-back"); if (back) back.onclick = function () { if (opts.onBack) opts.onBack(); };
    var body = el.querySelector("#tdp-body"), sub = el.querySelector("#tdp-sub");
    function paint() {
      sub.textContent = "Your anytime touchdown scorer picks, graded.";
      body.innerHTML = renderBody(games, state);
      Array.prototype.forEach.call(body.querySelectorAll("[data-m]"), function (b) { b.onclick = function () { state.month += Number(b.getAttribute("data-m")); state.day = null; paint(); }; });
      Array.prototype.forEach.call(body.querySelectorAll("[data-day]"), function (b) { b.onclick = function () { var v = b.getAttribute("data-day"); state.day = state.day === v ? null : v; paint(); }; });
    }
    return Promise.resolve(opts.call(PATH, { retries: 1, timeoutMs: 15000 })).then(function (r) {
      if (r && r.status === 404) { if (opts.onUnavailable) opts.onUnavailable(); return false; }
      if (!r || !r.ok) { sub.textContent = "Couldn't load this right now. Try again in a moment."; return false; }
      return r.json().then(function (data) {
        games = adapt(data);
        if (!games.length) { sub.textContent = "No picks have been added yet."; body.innerHTML = ""; return true; }
        var days = byDay(games); state.day = days.length ? days[days.length - 1].date : null;
        paint(); return true;
      });
    }).catch(function (e) {
      if (e && e.unauth) throw e;
      sub.textContent = "Couldn't load this right now. Try again in a moment."; return false;
    });
  }

  return { FEATURE: FEATURE, PATH: PATH, hasFeature: hasFeature, adapt: adapt, outcome: outcome, tally: tally, totals: totals, byDay: byDay,
    byPosition: byPosition, tone: tone, monthGrid: monthGrid, monthsOf: monthsOf, prettyDay: prettyDay, safeImg: safeImg, renderBody: renderBody, mount: mount };
});
