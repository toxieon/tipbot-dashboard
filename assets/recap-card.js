/* Recap card on a server page: the daily and weekly result, laid out like the Discord post.
   GET /api/auto-recap/card?guild_id=&kind=daily|weekly&period=  (TipBot 0.122.1+). Reads only.
   Loads when the section is first opened; arrows step one day or week at a time. */
(function (root) {
  "use strict";

  var KINDS = [["daily", "Daily"], ["weekly", "Weekly"]];
  var MARK = { W: ["win", "won"], L: ["loss", "lost"], P: ["part", "partial win"], "-": ["void", "push or void"] };

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function units(v) {
    var n = Math.round((Number(v) || 0) * 100) / 100;
    return (n > 0 ? "+" : n < 0 ? "\u2212" : "") + Math.abs(n).toFixed(2);
  }
  function tone(v) {
    var n = Math.round((Number(v) || 0) * 100) / 100;
    return n > 0 ? "pos" : n < 0 ? "neg" : "";
  }
  function count(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  function strip(marks) {
    var list = String(marks || "").split(""), wins = list.filter(function (m) { return m === "W"; }).length;
    if (!list.length) return "";
    return '<span class="rc-strip" role="img" aria-label="' + wins + " of " + count(list.length, "bet") + ' won">'
      + list.map(function (m) { return '<i class="rc-' + (MARK[m] || MARK["-"])[0] + '"></i>'; }).join("") + "</span>";
  }

  function tierRow(name, t) {
    return '<div class="rc-tier"><span class="rc-k">' + name + '</span><b class="' + tone(t.units) + '">' + units(t.units)
      + ' U</b><span class="rc-sub">' + t.wins + "/" + t.bets + "</span></div>";
  }

  function bodyHtml(d) {
    var s = d && d.summary;
    if (!s) return '<div class="empty">' + (d && d.live ? "Nothing settled yet." : "No tips were settled.") + "</div>";
    var back = (Number(s.pushes) || 0) + (Number(s.voids) || 0), weekly = d.kind === "weekly", t = s.tiers;
    var head = [count(s.bets, "bet"), count(s.wins, "winner"), Number(s.strike_rate).toFixed(1) + "% strike"];
    if (back) head.push(back + " void/push");
    if (weekly) head.push(units(s.roi).replace(/\d$/, "") + "% ROI");
    var h = '<div class="rc-net ' + tone(s.net_units) + '">' + units(s.net_units) + ' U</div>'
      + '<div class="rc-sub">' + head.join(" \u00b7 ") + "</div>";
    if (weekly) {
      h += '<div class="rc-days">' + (s.days || []).map(function (r) {
        return '<div class="rc-day"><span class="rc-k">' + esc(r.day) + "</span>"
          + (r.graded ? strip(r.marks) + '<b class="' + tone(r.units) + '">' + units(r.units) + "</b>"
            : '<span class="rc-none">\u2013</span>') + "</div>";
      }).join("") + "</div>";
    } else {
      h += '<div class="rc-row">' + (t && t.free.graded && t.extra.graded
        ? strip(t.free.marks) + '<span class="rc-gap" aria-hidden="true"></span>' + strip(t.extra.marks)
        : strip(s.marks)) + "</div>";
    }
    if (t) h += '<div class="rc-tiers">' + tierRow("Free", t.free) + tierRow("Premium", t.premium) + "</div>";
    var foot = [];
    var b = s.best;
    if (b) foot.push(["Best", esc(b.name || b.label) + (b.odds ? " @ " + Number(b.odds).toFixed(2) : ""), b.units]);
    if ((s.tipsters || []).length > 1) s.tipsters.slice(0, 3).forEach(function (p, i) {
      foot.push([i ? "" : "Top tipsters", esc(p.username), p.units]);
    });
    if (s.month) foot.push([esc(s.month.label) + " so far", count(Number(s.month.bets) || 0, "bet"), s.month.units]);
    if (weekly && s.prev && s.prev.graded) foot.push(["Week before", count(s.prev.graded, "tip"), s.prev.net_units]);
    if (foot.length) h += '<div class="rc-foot">' + foot.map(function (f) {
      return '<div class="rc-line"><span class="rc-k">' + f[0] + '</span><span class="rc-what">' + f[1]
        + '</span><b class="' + tone(f[2]) + '">' + units(f[2]) + " U</b></div>";
    }).join("") + "</div>";
    return h;
  }

  function barHtml(kind, d) {
    var nav = d && d.ok;
    return '<div class="rc-bar"><div class="tabs rc-tabs">' + KINDS.map(function (k) {
      return '<button type="button" class="tab' + (k[0] === kind ? " active" : "") + '" data-rc-kind="' + k[0]
        + '" aria-pressed="' + (k[0] === kind) + '">' + k[1] + "</button>";
    }).join("") + '</div><div class="rc-nav"><button type="button" class="ghost" data-rc-go="prev" aria-label="Earlier"'
      + (nav && d.prev ? "" : " disabled") + '>\u2039</button><span class="rc-when">' + esc(nav ? d.label : "\u2026")
      + (nav && d.live ? ' <span class="rc-sub">so far</span>' : "")
      + '</span><button type="button" class="ghost" data-rc-go="next" aria-label="Later"' + (nav && d.next ? "" : " disabled")
      + ">\u203a</button></div></div>";
  }

  function mount(box, opts) {
    if (!box) return;
    var kind = "daily", data = null, turn = 0;
    function paint(inner) {
      box.innerHTML = barHtml(kind, data) + '<div class="rc-body" aria-live="polite">' + inner + "</div>";
      box.querySelectorAll("[data-rc-kind]").forEach(function (b) {
        b.onclick = function () { if (b.dataset.rcKind !== kind) { kind = b.dataset.rcKind; load(""); } };
      });
      box.querySelectorAll("[data-rc-go]").forEach(function (b) {
        b.onclick = function () { if (data && data[b.dataset.rcGo]) load(data[b.dataset.rcGo]); };
      });
    }
    function fail(text, period) {
      paint('<div class="empty">' + text + ' <button type="button" class="ghost sm" data-rc-retry>Try again</button></div>');
      box.querySelector("[data-rc-retry]").onclick = function () { load(period); };
    }
    async function load(period) {
      var mine = ++turn;
      data = null;
      paint('<div class="empty">Loading\u2026</div>');
      try {
        var r = await opts.api("/api/auto-recap/card?guild_id=" + encodeURIComponent(opts.gid) + "&kind=" + kind
          + (period ? "&period=" + encodeURIComponent(period) : ""));
        if (mine !== turn) return;
        if (r.status === 404) return paint('<div class="empty">Recaps aren\u2019t available for this server yet.</div>');
        var j = await r.json();
        if (mine !== turn) return;
        if (!j || !j.ok) return fail("Couldn\u2019t load the recap.", period);
        data = j;
        paint(bodyHtml(j));
      } catch (e) {
        if (mine !== turn) return;
        if (e && e.unauth) { if (opts.onUnauth) opts.onUnauth(); return; }
        fail("Couldn\u2019t reach the bot.", period);
      }
    }
    return load("");
  }

  var api = { mount: mount, bodyHtml: bodyHtml, barHtml: barHtml, units: units };
  root.TBRecapCard = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
