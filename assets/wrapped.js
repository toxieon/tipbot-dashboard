/* TipBot Wrapped beta card. Hidden unless GET /api/wrapped/status returns allowed:true.
   403/404 and any other miss leave Home unchanged. No console output. */
(function (root) {
  "use strict";

  var PERIODS = [
    { key: "30d", label: "Last 30 Days" },
    { key: "90d", label: "Last 90 Days" },
    { key: "ytd", label: "Year to Date" },
  ];
  var POLL_MS = 6000;
  var POLL_LIMIT_MS = 4 * 60 * 1000;
  var RACING_RE = /^(racing|horse ?racing|horseracing|horses?|gallops|thoroughbreds?|harness)$/i;

  var ctx = null;
  var status = null;
  var allowed = false;
  var period = "30d";
  var sport = "";
  var mode = "auto";
  var guildId = "";
  var jobId = "";
  var jobState = "";
  var busy = false;
  var errorText = "";
  var pollTimer = null;
  var pollStarted = 0;
  var refreshSeq = 0;
  var jobSeq = 0;
  var cssReady = false;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function isRacingSport(name) {
    return RACING_RE.test(String(name || "").trim());
  }

  function asList(v) {
    return Array.isArray(v) ? v.filter(function (x) { return x != null && String(x).trim() !== ""; }).map(function (x) { return String(x); }) : [];
  }

  function truthy(v) {
    return v === true || v === 1 || v === "1" || v === "true";
  }

  function statusHidden(httpStatus, body) {
    if (httpStatus === 403 || httpStatus === 404 || httpStatus === 401) return true;
    if (!(httpStatus >= 200 && httpStatus < 300)) return true;
    if (!body || typeof body !== "object") return true;
    return body.allowed !== true;
  }

  function sportsOf(body) {
    var sports = asList(body && body.sports);
    var racingSports = asList(body && (body.racing_sports || body.racingSports));
    racingSports.forEach(function (s) {
      if (sports.indexOf(s) === -1) sports.push(s);
    });
    return sports;
  }

  function racingAvailable(body) {
    if (!body) return false;
    if (truthy(body.racing) || truthy(body.horse_racing) || truthy(body.has_racing) || truthy(body.racing_channel)) return true;
    var kind = String(body.channel || body.channel_type || body.kind || body.channel_kind || "").toLowerCase();
    if (kind.indexOf("rac") !== -1 || kind === "horse") return true;
    var modes = asList(body.modes || body.available_modes).map(function (m) { return m.toLowerCase(); });
    if (modes.indexOf("racing") !== -1) return true;
    var def = String(body.mode || body.default_mode || "").toLowerCase();
    if (def === "racing") return true;
    return sportsOf(body).some(isRacingSport);
  }

  function sportsAvailable(body) {
    if (!body) return true;
    if (body.has_sports === false) return false;
    var modes = asList(body.modes || body.available_modes).map(function (m) { return m.toLowerCase(); });
    if (modes.length && modes.indexOf("sports") === -1 && modes.indexOf("auto") === -1) return false;
    var sports = sportsOf(body).filter(function (s) { return !isRacingSport(s); });
    if (racingAvailable(body) && !sports.length && body.has_sports !== true) return false;
    return true;
  }

  function defaultMode(body) {
    var raw = String((body && (body.mode || body.default_mode)) || "").toLowerCase();
    if (raw === "sports" || raw === "racing" || raw === "auto") return raw;
    if (racingAvailable(body) && !sportsAvailable(body)) return "racing";
    if (sportsAvailable(body) && !racingAvailable(body)) return "sports";
    return "auto";
  }

  function clampMode(body, chosen) {
    var want = String(chosen || "").toLowerCase();
    if (want === "racing" && !racingAvailable(body)) want = defaultMode(body);
    if (want === "sports" && !sportsAvailable(body)) want = defaultMode(body);
    if (want === "sports" || want === "racing" || want === "auto") return want;
    return defaultMode(body);
  }

  function resolvedMode(body, chosen, chosenSport) {
    if (chosenSport && isRacingSport(chosenSport) && racingAvailable(body)) return "racing";
    var want = clampMode(body, chosen);
    if (want === "sports" || want === "racing") return want;
    if (racingAvailable(body) && !sportsAvailable(body)) return "racing";
    if (sportsAvailable(body) && !racingAvailable(body)) return "sports";
    return "auto";
  }

  function titleFor(body, chosenMode) {
    var m = resolvedMode(body, chosenMode, sport);
    if (m === "racing") return "Racing Wrapped (Beta)";
    return "TipBot Wrapped (Beta)";
  }

  function statusPath(gid) {
    return "/api/wrapped/status" + (gid ? ("?guild_id=" + encodeURIComponent(gid)) : "");
  }

  function renderPayload(opts) {
    opts = opts || {};
    var body = {
      period: opts.period || "30d",
      sport: opts.sport ? opts.sport : null,
      mode: opts.mode || "auto",
    };
    if (opts.guildId) body.guild_id = String(opts.guildId);
    return body;
  }

  function jobPath(id) {
    return "/api/wrapped/jobs/" + encodeURIComponent(id);
  }

  function downloadPath(id) {
    return jobPath(id) + "/download";
  }

  function jobIdOf(body) {
    if (!body || typeof body !== "object") return "";
    return String(body.job_id || body.jobId || body.id || "");
  }

  function jobStatusOf(body) {
    return String((body && (body.status || body.state)) || "").toLowerCase();
  }

  function jobDone(st) {
    return st === "completed" || st === "complete" || st === "done" || st === "ready" || st === "success";
  }

  function jobFailed(st) {
    return st === "failed" || st === "error" || st === "cancelled" || st === "canceled";
  }

  function fewTipsMessage(text) {
    var t = String(text || "").toLowerCase();
    return /too few|not enough|insufficient|few settled|no settled/.test(t);
  }

  function fewTipsCode(body) {
    if (!body || typeof body !== "object") return false;
    var code = String(body.code || body.error || body.error_code || body.errorCode || "").toLowerCase();
    return /too[_-]?few|not[_-]?enough|insufficient|few[_-]?settled|no[_-]?settled|min[_-]?tips/.test(code);
  }

  function errorFrom(httpStatus, body, fallback) {
    var msg = "";
    if (body && typeof body === "object") msg = body.message || body.error || body.detail || body.reason || "";
    if (typeof msg !== "string") msg = "";
    if (fewTipsCode(body) || fewTipsMessage(msg)) {
      return msg || "Not enough settled tips in that period to make a recap.";
    }
    return msg || fallback || "Couldn't generate the recap video.";
  }

  function stopPoll() {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  function injectCss() {
    if (cssReady || !root.document) return;
    if (root.document.getElementById("tb-wrapped-css")) {
      cssReady = true;
      return;
    }
    var style = root.document.createElement("style");
    style.id = "tb-wrapped-css";
    style.textContent =
      ".home-wrapped{cursor:default;margin:0 0 8px;max-width:100%;box-sizing:border-box}" +
      ".home-wrapped:hover{transform:none}" +
      ".home-wrapped .wr-lead{margin:10px 0 0;color:var(--muted);font-size:var(--t-sub)}" +
      ".home-wrapped .wr-periods{display:flex;gap:6px;margin:14px 0 0;padding:4px;background:var(--card2);border:1px solid var(--line);border-radius:999px}" +
      ".home-wrapped .wr-period{flex:1 1 0;min-width:0;min-height:44px;border:0;background:transparent;color:var(--muted);font:inherit;font-weight:650;font-size:12px;line-height:1.2;border-radius:999px;cursor:pointer;padding:8px 4px;white-space:nowrap}" +
      ".home-wrapped .wr-period[aria-pressed=\"true\"]{background:var(--accent);color:var(--on-accent,#fff)}" +
      ".home-wrapped .wr-row{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}" +
      ".home-wrapped .wr-row label{flex:1 1 140px;min-width:0;display:flex;flex-direction:column;gap:4px;color:var(--muted);font-size:var(--t-foot)}" +
      ".home-wrapped select{width:100%;min-height:44px;box-sizing:border-box;background:var(--bg2);color:var(--txt);border:1px solid var(--line);border-radius:var(--r-md);padding:8px 12px;font:inherit}" +
      ".home-wrapped .wr-actions{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}" +
      ".home-wrapped .wr-actions .btn,.home-wrapped .wr-actions .ghost{min-height:44px}" +
      ".home-wrapped .wr-status{margin:10px 0 0;color:var(--muted);font-size:var(--t-sub)}" +
      ".home-wrapped .wr-status.err{color:var(--loss-ink,var(--loss))}" +
      ".home-wrapped .wr-dl{display:inline-flex;align-items:center;justify-content:center}";
    (root.document.head || root.document.documentElement).appendChild(style);
    cssReady = true;
  }

  function guilds() {
    if (!ctx || typeof ctx.guilds !== "function") return [];
    try { return ctx.guilds() || []; } catch (e) { return []; }
  }

  function pickGuild() {
    var list = guilds();
    if (guildId && list.some(function (g) { return String(g.guild_id) === String(guildId); })) return String(guildId);
    if (ctx && typeof ctx.activeGuildId === "function") {
      try {
        var active = ctx.activeGuildId();
        if (active) return String(active);
      } catch (e) {}
    }
    if (list.length) return String(list[0].guild_id);
    return "";
  }

  function homeEl() {
    if (!root.document) return null;
    var ov = root.document.getElementById("overview");
    if (!ov || ov.hidden) return null;
    return ov;
  }

  function unmountCard() {
    if (!root.document) return;
    var card = root.document.getElementById("home-wrapped");
    if (card && card.parentNode) card.parentNode.removeChild(card);
  }

  function clearJob() {
    stopPoll();
    jobSeq += 1;
    jobId = "";
    jobState = "";
    busy = false;
    errorText = "";
    pollStarted = 0;
  }

  function hide() {
    clearJob();
    allowed = false;
    status = null;
    unmountCard();
  }

  function periodButtons() {
    return PERIODS.map(function (p) {
      return '<button type="button" class="wr-period" data-wr-period="' + p.key + '" aria-pressed="' + (period === p.key ? "true" : "false") + '">' + esc(p.label) + "</button>";
    }).join("");
  }

  function sportOptions(body) {
    var sports = sportsOf(body).filter(function (s) {
      var m = resolvedMode(body, mode, "");
      if (m === "racing") return isRacingSport(s);
      if (m === "sports") return !isRacingSport(s);
      return true;
    });
    var html = '<option value="">All Sports</option>';
    sports.forEach(function (s) {
      html += '<option value="' + esc(s) + '"' + (sport === s ? " selected" : "") + ">" + esc(s) + "</option>";
    });
    return html;
  }

  function guildOptions() {
    var list = guilds();
    if (list.length < 2) return "";
    var current = pickGuild();
    return '<label>Server<select id="wr-guild" aria-label="Server">' + list.map(function (g) {
      var id = String(g.guild_id);
      var name = g.display_name || "Server";
      return '<option value="' + esc(id) + '"' + (id === current ? " selected" : "") + ">" + esc(name) + "</option>";
    }).join("") + "</select></label>";
  }

  function modeToggle(body) {
    if (!(racingAvailable(body) && sportsAvailable(body))) return "";
    var m = mode === "sports" || mode === "racing" ? mode : "auto";
    function btn(key, label) {
      return '<button type="button" class="wr-period" data-wr-mode="' + key + '" aria-pressed="' + (m === key ? "true" : "false") + '">' + label + "</button>";
    }
    return '<div class="wr-periods" role="group" aria-label="Recap type">' + btn("auto", "Auto") + btn("sports", "Sports") + btn("racing", "Racing") + "</div>";
  }

  function cardHtml() {
    var racingOnly = racingAvailable(status) && !sportsAvailable(status);
    var showSports = !racingOnly && resolvedMode(status, mode, sport) !== "racing";
    var title = titleFor(status, mode);
    var lead = racingOnly || resolvedMode(status, mode, sport) === "racing"
      ? "A 9:16 racing recap video of settled tips."
      : "A 9:16 recap video of settled tips.";
    var html = '<div class="row1"><div><div class="sname">' + esc(title) + '</div><div class="sgid">Recap video</div></div><span class="plan">beta</span></div>'
      + '<p class="wr-lead">' + lead + "</p>"
      + '<div class="wr-periods" role="group" aria-label="Period">' + periodButtons() + "</div>"
      + modeToggle(status)
      + '<div class="wr-row">'
      + guildOptions()
      + (showSports ? '<label>Sport<select id="wr-sport" aria-label="Sport">' + sportOptions(status) + "</select></label>" : "")
      + "</div>"
      + '<div class="wr-actions">';
    if (jobState === "completed" && jobId) {
      html += '<button type="button" class="btn wr-dl" id="wr-download">Download MP4</button>'
        + '<button type="button" class="ghost" id="wr-again">Generate again</button>';
    } else {
      html += '<button type="button" class="btn" id="wr-generate"' + (busy ? " disabled" : "") + ">"
        + (busy ? "Rendering…" : "Generate Wrapped Video") + "</button>";
    }
    html += "</div>";
    if (busy) html += '<p class="wr-status" id="wr-status" role="status">Rendering your 9:16 recap video (~1–2 min)...</p>';
    else if (errorText) html += '<p class="wr-status err" id="wr-status" role="alert">' + esc(errorText) + "</p>";
    else if (jobState === "completed") html += '<p class="wr-status" id="wr-status" role="status">Your recap video is ready.</p>';
    return html;
  }

  function bindCard(card) {
    card.querySelectorAll("[data-wr-period]").forEach(function (btn) {
      btn.onclick = function () {
        period = btn.getAttribute("data-wr-period") || "30d";
        clearJob();
        paint();
      };
    });
    card.querySelectorAll("[data-wr-mode]").forEach(function (btn) {
      btn.onclick = function () {
        mode = clampMode(status, btn.getAttribute("data-wr-mode") || "auto");
        if (mode === "racing") sport = "";
        clearJob();
        paint();
      };
    });
    var sportSel = card.querySelector("#wr-sport");
    if (sportSel) sportSel.onchange = function () {
      sport = sportSel.value || "";
      clearJob();
      paint();
    };
    var guildSel = card.querySelector("#wr-guild");
    if (guildSel) guildSel.onchange = function () {
      guildId = guildSel.value || "";
      clearJob();
      sport = "";
      mode = "auto";
      refresh({ resetMode: true });
    };
    var gen = card.querySelector("#wr-generate");
    if (gen) gen.onclick = function () { startRender(); };
    var again = card.querySelector("#wr-again");
    if (again) again.onclick = function () {
      jobId = "";
      jobState = "";
      errorText = "";
      startRender();
    };
    var dl = card.querySelector("#wr-download");
    if (dl) dl.onclick = function () { downloadJob(); };
  }

  function paint() {
    injectCss();
    var ov = homeEl();
    if (!ov || !allowed || (ctx && ctx.viewAs && ctx.viewAs())) {
      unmountCard();
      return;
    }
    var card = root.document.getElementById("home-wrapped");
    if (!card) {
      card = root.document.createElement("div");
      card.id = "home-wrapped";
      card.className = "scard home-wrapped";
      card.setAttribute("aria-label", titleFor(status, mode));
      var racingTile = ov.querySelector(".home-racing-tile");
      var statsTile = ov.querySelector(".home-stats-tile");
      if (racingTile) ov.insertBefore(card, racingTile);
      else if (statsTile && statsTile.nextSibling) ov.insertBefore(card, statsTile.nextSibling);
      else ov.appendChild(card);
    }
    card.innerHTML = cardHtml();
    bindCard(card);
  }

  function mountHome(ov) {
    if (!allowed) return;
    if (ov && ov.hidden) return;
    paint();
  }

  async function readJson(r) {
    try { return await r.json(); } catch (e) { return null; }
  }

  async function refresh(opts) {
    opts = opts || {};
    if (!ctx || typeof ctx.api !== "function") return false;
    if (ctx.viewAs && ctx.viewAs()) {
      hide();
      return false;
    }
    if (ctx.signedIn && !ctx.signedIn()) {
      hide();
      return false;
    }
    var seq = ++refreshSeq;
    var gid = pickGuild();
    var switched = !!(opts.resetMode || (guildId && gid && String(guildId) !== String(gid)));
    if (switched) {
      clearJob();
      sport = "";
    }
    guildId = gid;
    var r;
    try {
      r = await ctx.api(statusPath(gid), { retries: 1, timeoutMs: 12000 });
    } catch (e) {
      if (seq !== refreshSeq) return false;
      hide();
      return false;
    }
    if (seq !== refreshSeq) return false;
    var http = r && r.status;
    var body = r ? await readJson(r) : null;
    if (seq !== refreshSeq) return false;
    if (statusHidden(http, body)) {
      hide();
      return false;
    }
    allowed = true;
    status = body;
    mode = switched ? defaultMode(body) : clampMode(body, mode === "sports" || mode === "racing" || mode === "auto" ? mode : defaultMode(body));
    if (sport && sportsOf(body).indexOf(sport) === -1) sport = "";
    paint();
    return true;
  }

  async function startRender() {
    if (!allowed || !ctx || busy) return;
    var seq = ++jobSeq;
    busy = true;
    errorText = "";
    jobId = "";
    jobState = "queued";
    paint();
    var payload = renderPayload({
      period: period,
      sport: sport,
      mode: resolvedMode(status, mode, sport),
      guildId: pickGuild(),
    });
    var r;
    try {
      r = await ctx.api("/api/wrapped/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        timeoutMs: 20000,
      });
    } catch (e) {
      if (seq !== jobSeq) return;
      busy = false;
      jobState = "failed";
      errorText = "Couldn't generate the recap video.";
      paint();
      return;
    }
    if (seq !== jobSeq) return;
    var body = await readJson(r);
    if (seq !== jobSeq) return;
    if (!r || !r.ok) {
      busy = false;
      jobState = "failed";
      errorText = errorFrom(r && r.status, body, "Couldn't generate the recap video.");
      paint();
      return;
    }
    var id = jobIdOf(body);
    if (!id) {
      busy = false;
      jobState = "failed";
      errorText = errorFrom(r.status, body, "Couldn't generate the recap video.");
      paint();
      return;
    }
    jobId = id;
    pollStarted = Date.now();
    pollJob(seq);
  }

  async function pollJob(seq) {
    if (seq !== jobSeq || !jobId || !ctx) return;
    if (Date.now() - pollStarted > POLL_LIMIT_MS) {
      busy = false;
      jobState = "failed";
      errorText = "The recap video took too long. Try again.";
      paint();
      return;
    }
    var id = jobId;
    var r;
    try {
      r = await ctx.api(jobPath(id), { retries: 1, timeoutMs: 12000 });
    } catch (e) {
      if (seq !== jobSeq || jobId !== id) return;
      pollTimer = setTimeout(function () { pollJob(seq); }, POLL_MS);
      return;
    }
    if (seq !== jobSeq || jobId !== id) return;
    var body = await readJson(r);
    if (seq !== jobSeq || jobId !== id) return;
    if (r && (r.status === 403 || r.status === 404)) {
      busy = false;
      jobState = "failed";
      errorText = "Couldn't generate the recap video.";
      paint();
      return;
    }
    var st = jobStatusOf(body);
    if (jobDone(st)) {
      busy = false;
      jobState = "completed";
      errorText = "";
      paint();
      return;
    }
    if (jobFailed(st) || (r && !r.ok && r.status >= 400)) {
      busy = false;
      jobState = "failed";
      errorText = errorFrom(r && r.status, body, "Couldn't generate the recap video.");
      paint();
      return;
    }
    jobState = st || "running";
    paint();
    pollTimer = setTimeout(function () { pollJob(seq); }, POLL_MS);
  }

  async function downloadJob() {
    if (!jobId || !ctx) return;
    var seq = jobSeq;
    var id = jobId;
    errorText = "";
    var r;
    try {
      r = await ctx.api(downloadPath(id), { retries: 1, timeoutMs: 120000 });
    } catch (e) {
      if (seq !== jobSeq || jobId !== id) return;
      errorText = "Couldn't download the recap video.";
      paint();
      return;
    }
    if (seq !== jobSeq || jobId !== id) return;
    if (!r || !r.ok) {
      var body = await readJson(r);
      if (seq !== jobSeq || jobId !== id) return;
      errorText = errorFrom(r && r.status, body, "Couldn't download the recap video.");
      paint();
      return;
    }
    var blob;
    try { blob = await r.blob(); } catch (e) {
      if (seq !== jobSeq || jobId !== id) return;
      errorText = "Couldn't download the recap video.";
      paint();
      return;
    }
    if (seq !== jobSeq || jobId !== id) return;
    var name = resolvedMode(status, mode, sport) === "racing" ? "racing-wrapped.mp4" : "tipbot-wrapped.mp4";
    var url = URL.createObjectURL(blob);
    var a = root.document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    root.document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
  }

  function bind(next) {
    ctx = next || null;
  }

  var apiExport = {
    PERIODS: PERIODS,
    POLL_MS: POLL_MS,
    bind: bind,
    refresh: refresh,
    hide: hide,
    mountHome: mountHome,
    paint: paint,
    statusHidden: statusHidden,
    statusPath: statusPath,
    renderPayload: renderPayload,
    jobPath: jobPath,
    downloadPath: downloadPath,
    racingAvailable: racingAvailable,
    sportsAvailable: sportsAvailable,
    defaultMode: defaultMode,
    clampMode: clampMode,
    resolvedMode: resolvedMode,
    titleFor: titleFor,
    sportsOf: sportsOf,
    isRacingSport: isRacingSport,
    jobIdOf: jobIdOf,
    jobDone: jobDone,
    jobFailed: jobFailed,
    errorFrom: errorFrom,
    allowed: function () { return allowed; },
  };

  root.TBWrapped = apiExport;
  if (typeof module !== "undefined" && module.exports) module.exports = apiExport;
})(typeof window !== "undefined" ? window : globalThis);
