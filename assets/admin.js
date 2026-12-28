/* tipdash Admin Tools · Paste tip sheet (2.2b, 0.40.2): moved unchanged out of index.html's main script and loaded
 * the first time it's opened (index.html TD.load("admin"), cache-busted with ?v=<VERSION>).
 * This is a plain script in the page's global scope: it uses index.html's BUILD, BATCH, STATE, $, esc,
 * api … by name, and its function declarations replace the placeholders index.html keeps for its
 * entry points (pasteSheetPreview, pasteSheetConfirm). Don't turn it into a module or wrap it in a closure.
 */

  /* ---------- Paste tip sheet (owner · Admin Tools · POST /api/owner/import-tips) ---------- */
  const PASTE_SHEET={guildId:null, text:"", preview:null, sheetHash:null, apiPending:false, logOnly:false, dryRunOk:false};
  const PASTE_LIVE_MAX=20;
  const PASTE_HISTORY_MAX=1000;
  function pasteSheetLogOnly(){
    const h=$("paste-sheet-mode-history");
    return !!(h&&h.checked);
  }

  function parseTipSheetYamlFrontmatter(raw){
    const text=String(raw||"").replace(/^\uFEFF/,"");
    const m=text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    const meta={};
    let body=text;
    if(m){
      body=m[2];
      m[1].split(/\r?\n/).forEach(line=>{
        const t=line.trim(); if(!t||t.startsWith("#")) return;
        const i=t.indexOf(":");
        if(i<0) return;
        const k=t.slice(0,i).trim().toLowerCase();
        let v=t.slice(i+1).trim();
        if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'"))) v=v.slice(1,-1);
        meta[k]=v;
      });
    }
    return {meta:meta, body:body};
  }
  function splitTipSheetRow(line){
    if(line.indexOf("\t")>=0) return line.split("\t").map(function(c){ return c.trim(); });
    return line.split(/ {2,}|\t/).map(function(c){ return c.trim(); });
  }
  // 6.5: a sheet whose first line starts "kind," (no tab) is the CSV template, filled in.
  // Same detection as TipBot's parse_tipsheet; TSV / two-space sheets are read as before.
  function splitCsvRow(line){
    const out=[]; let cur="", q=false;
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if(q){
        if(ch==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else q=false; }
        else cur+=ch;
      }else if(ch==='"') q=true;
      else if(ch===","){ out.push(cur.trim()); cur=""; }
      else cur+=ch;
    }
    out.push(cur.trim());
    return out;
  }
  function parseTipSheetHistory(raw){
    const parsedFm=parseTipSheetYamlFrontmatter(raw);
    const meta=parsedFm.meta, body=parsedFm.body;
    const lines=body.split(/\r?\n/).map(function(l){ return l.trimEnd(); }).filter(function(l){ return l.trim() && !l.trim().startsWith("#"); });
    const csvMode=lines.length>0 && lines[0].indexOf("\t")<0 && /^date,/i.test(lines[0].trim());
    if(csvMode){
      for(let i=0;i<lines.length;i++) lines[i]=splitCsvRow(lines[i]).join("\t");
    }
    const errors=[], warnings=[], rows=[];
    const seenGroups=new Set();
    let header=null;
    for(let i=0;i<lines.length;i++){
      const cells=splitTipSheetRow(lines[i]);
      const low=cells.map(function(c){ return String(c||"").toLowerCase(); });
      if(!header && low[0]==="date"){ header=low; continue; }
      const get=function(name, idx){
        if(header){ const hi=header.indexOf(name); return hi>=0?(cells[hi]||""):""; }
        return cells[idx]!=null?cells[idx]:"";
      };
      const kind=String(get("kind",2)||"SINGLE").toUpperCase();
      const rowNum=i+1;
      if(kind!=="SINGLE" && kind!=="MULTI"){
        errors.push({row:rowNum, message:"kind must be SINGLE or MULTI", hard:true});
        continue;
      }
      const date=get("date",0), sport=get("sport",1), game=get("game",3), selection=get("selection",4);
      const bet_type=get("bet_type",5), oddsRaw=get("odds",6), unitsRaw=get("units",7);
      const result=String(get("result",8)||"").trim();
      const profitRaw=get("profit_units",9), group=String(get("group",10)||"").trim(), note=get("note",11);
      const odds=oddsRaw===""?null:Number(oddsRaw);
      const units=unitsRaw===""?null:Number(unitsRaw);
      const profit_units=profitRaw===""?null:Number(profitRaw);
      const missing=[];
      if(!date) missing.push("date");
      if(!sport) missing.push("sport");
      if(!game) missing.push("game");
      if(!selection) missing.push("selection");
      const followOn=kind==="MULTI" && seenGroups.has(group);
      if(units==null){
        if(!followOn) warnings.push({row:rowNum, message:"missing units — server may default", hard:false});
      }else if(!Number.isFinite(units)||units<=0) missing.push("units");
      if(odds!=null && Number.isFinite(odds) && odds<=1) warnings.push({row:rowNum, message:"odds ≤ 1 — will be ignored", hard:false});
      if(kind==="MULTI" && group) seenGroups.add(group);
      if(kind==="MULTI" && !group) missing.push("group");
      const hard=missing.length>0;
      if(hard) errors.push({row:rowNum, message:"Incomplete: missing "+missing.join(", "), hard:true});
      rows.push({row:rowNum, kind:kind, date:date, sport:sport, game:game, selection:selection, bet_type:bet_type, odds:odds, units:units, result:result, profit_units:profit_units, group:kind==="MULTI"?group:"", note:note, hard:hard, missing:missing, settled:!!result});
    }
    const singles=[], multiMap=new Map();
    rows.forEach(function(r){
      if(r.kind==="SINGLE"){
        singles.push({kind:"SINGLE", date:r.date, sport:r.sport, game_name:r.game, selection:r.selection, bet_type:r.bet_type, odds:r.odds, units:r.units, result:r.result, profit_units:r.profit_units, note:r.note, rows:[r.row], hard:r.hard, settled:r.settled, errors:r.hard?[r.missing.join(", ")]:[]});
      }else{
        if(!multiMap.has(r.group)) multiMap.set(r.group,{kind:"MULTI", group:r.group, date:r.date, sport:r.sport, legs:[], rows:[], hard:false, errors:[], settled:true});
        const m=multiMap.get(r.group);
        m.legs.push({selection:r.selection, game:r.game, bet_type:r.bet_type, odds:r.odds, units:r.units, result:r.result, profit_units:r.profit_units, note:r.note});
        m.rows.push(r.row);
        if(!r.settled) m.settled=false;
        if(r.hard){ m.hard=true; m.errors.push("row "+r.row+": "+(r.missing||[]).join(", ")); }
      }
    });
    const multis=Array.from(multiMap.values()).map(function(m){
      const first=function(k){ const hit=m.legs.find(function(l){ return l[k]!=null&&l[k]!==""&&Number.isFinite(Number(l[k])); }); return hit?Number(hit[k]):(m.legs[0]&&m.legs[0][k]!=null?m.legs[0][k]:null); };
      const odds=first("odds");
      const units=first("units")||1;
      const games=[];
      m.legs.forEach(function(l){ if(l.game && games.indexOf(l.game)<0) games.push(l.game); });
      const hard=m.hard || m.legs.length<2;
      const errs=m.errors.slice();
      if(m.legs.length<2){ errs.push("MULTI needs ≥2 legs"); errors.push({row:m.rows[0]||0, message:"MULTI group "+m.group+" needs ≥2 legs", hard:true}); }
      return {kind:"MULTI", group:m.group, date:m.date, sport:m.sport, game_name:games.length===1?games[0]:(games.length+" games"), selection:m.legs.map(function(l){ return l.selection; }).join(" · "), bet_type:m.legs[0]&&m.legs[0].bet_type, odds:odds, units:units, legs:m.legs, rows:m.rows, hard:hard, errors:errs, settled:m.settled};
    });
    const tips=singles.concat(multis);
    const tipCount=tips.length;
    if(tipCount>PASTE_HISTORY_MAX) errors.push({row:0, message:"Too many tips (max "+PASTE_HISTORY_MAX+")", hard:true});
    const hardErrors=errors.filter(function(e){ return e.hard; });
    const settledCount=tips.filter(function(t){ return t.settled; }).length;
    return {mode:"history", meta:meta, rows:rows, singles:singles, multis:multis, tips:tips, errors:errors, hardErrors:hardErrors, warnings:warnings, tipCount:tipCount, settledCount:settledCount, pendingCount:tipCount-settledCount, ok:hardErrors.length===0 && tipCount>0 && tipCount<=PASTE_HISTORY_MAX};
  }
  function parsePasteSheet(text){
    return pasteSheetLogOnly()?parseTipSheetHistory(text):parseTipSheet(text);
  }
  // Same rules as TipBot's _sheet_legs: "1st Qtr Points" is Points for Q1, "Double Double NO"
  // is Under 0.5 (Yes is Over), and "A & B" on a Double Double row is one leg per player.
  function sheetLegs(player, stat, line, side){
    const EP=typeof TBEspnProps!=="undefined"?TBEspnProps:null;   // espn-props.js (page global)
    let period="", st=String(stat||"").trim(), ln=line, sd=side;
    const sp=EP?EP.splitPeriodText(st):{period:""};
    if(sp.period&&sp.rest){ period=sp.period; st=sp.rest; }
    const dd=EP?EP.parseDoubleDouble(st):null;
    let names=[player];
    if(dd){
      st="Double Double";
      const yn=String(sd||"").trim().toLowerCase();
      sd=dd.side||(yn==="no"?"Under":yn==="yes"?"Over":sd);
      if(ln==null) ln=0.5;
      const parts=String(player||"").split(/\s+(?:&|and)\s+/i).map(function(x){ return x.trim(); }).filter(Boolean);
      if(parts.length>1) names=parts;
    }
    return names.map(function(n){ const l={player:n, stat:st, line:ln, side:sd}; if(period) l.period=period; return l; });
  }
  function parseTipSheet(raw){
    const parsedFm=parseTipSheetYamlFrontmatter(raw);
    const meta=parsedFm.meta, body=parsedFm.body;
    const lines=body.split(/\r?\n/).map(function(l){ return l.trimEnd(); }).filter(function(l){ return l.trim() && !l.trim().startsWith("#"); });
    const csvMode=lines.length>0 && lines[0].indexOf("\t")<0 && /^kind,/i.test(lines[0].trim());
    if(csvMode){
      for(let i=0;i<lines.length;i++) lines[i]=splitCsvRow(lines[i]).join("\t");
    }
    const errors=[];
    const rows=[];
    const seenGroups=new Set();
    let header=null;
    for(let i=0;i<lines.length;i++){
      const cells=splitTipSheetRow(lines[i]);
      const low=cells.map(function(c){ return String(c||"").toLowerCase(); });
      if(!header && low[0]==="kind"){ header=low; continue; }
      const get=function(name, idx){
        if(header){ const hi=header.indexOf(name); return hi>=0?(cells[hi]||""):""; }
        return cells[idx]!=null?cells[idx]:"";
      };
      const kind=String(get("kind",0)||"").toUpperCase();
      const rowNum=i+1;
      if(kind!=="SINGLE" && kind!=="MULTI"){
        errors.push({row:rowNum, message:"kind must be SINGLE or MULTI", hard:true});
        continue;
      }
      const game=get("game",1), player=get("player",2);
      const lineRaw=get("line",4), oddsRaw=get("odds",6), unitsRaw=get("units",7), group=get("group",8);
      const legs=sheetLegs(player, get("stat",3), lineRaw===""?null:Number(lineRaw), get("side",5));
      const stat=legs[0].stat, side=legs[0].side, line=legs[0].line;
      const odds=oddsRaw===""?null:Number(oddsRaw);
      const units=unitsRaw===""?null:Number(unitsRaw);
      const missing=[];
      if(!game) missing.push("game");
      if(!player) missing.push("player");
      if(!stat) missing.push("stat");
      if(line==null||!Number.isFinite(line)) missing.push("line");
      if(!side) missing.push("side");
      // Like TipBot's parse_tipsheet: later rows of a MULTI may leave odds/units blank
      // (the tip's odds and units come from its first row that has them).
      const followOn=kind==="MULTI" && seenGroups.has(String(group||"").trim());
      if(odds==null ? !followOn : (!Number.isFinite(odds)||odds<=1)) missing.push("odds");
      if(units==null ? !followOn : (!Number.isFinite(units)||units<=0)) missing.push("units");
      if(kind==="MULTI" && String(group||"").trim()) seenGroups.add(String(group).trim());
      if(kind==="MULTI" && !String(group||"").trim()) missing.push("group");
      const hard=missing.length>0;
      if(hard) errors.push({row:rowNum, message:"Incomplete: missing "+missing.join(", "), hard:true});
      rows.push({row:rowNum, kind:kind, game:game, player:player, stat:stat, line:line, side:side, odds:odds, units:units, group:kind==="MULTI"?String(group||"").trim():"", hard:hard, missing:missing, legs:legs});
    }
    const singles=[];
    const multiMap=new Map();
    rows.forEach(function(r){
      if(r.kind==="SINGLE"){
        singles.push({kind:"SINGLE", game_name:r.game, odds:r.odds, units:r.units, legs:r.legs.map(function(l){ return Object.assign({}, l, {game:r.game}); }), rows:[r.row], hard:r.hard, errors:r.hard?[r.missing.join(", ")]:[]});
      }else{
        if(!multiMap.has(r.group)) multiMap.set(r.group,{kind:"MULTI", group:r.group, legs:[], rows:[], hard:false, errors:[]});
        const m=multiMap.get(r.group);
        r.legs.forEach(function(l){ m.legs.push(Object.assign({}, l, {game:r.game,odds:r.odds,units:r.units})); });
        m.rows.push(r.row);
        if(r.hard){ m.hard=true; m.errors.push("row "+r.row+": "+(r.missing||[]).join(", ")); }
      }
    });
    const multis=Array.from(multiMap.values()).map(function(m){
      // The tip's price, not a product of rows: TipBot takes the first odds/units given.
      const first=function(k){ const hit=m.legs.find(function(l){ return l[k]!=null&&Number.isFinite(Number(l[k])); }); return hit?Number(hit[k]):null; };
      const odds=first("odds")||0;
      const units=first("units")||1;
      const games=[];
      m.legs.forEach(function(l){ if(l.game && games.indexOf(l.game)<0) games.push(l.game); });
      const hard=m.hard || m.legs.length<2;
      const errs=m.errors.slice();
      if(m.legs.length<2){ errs.push("MULTI needs ≥2 legs"); errors.push({row:m.rows[0]||0, message:"MULTI group "+m.group+" needs ≥2 legs", hard:true}); }
      return {kind:"MULTI", group:m.group, game_name:games.length===1?games[0]:(games.length+" games"), odds:Math.round(odds*100)/100, units:units, legs:m.legs.map(function(l){ const o={player:l.player,stat:l.stat,line:l.line,side:l.side,game:l.game}; if(l.period) o.period=l.period; return o; }), rows:m.rows, hard:hard, errors:errs};
    });
    const tipCount=singles.length+multis.length;
    if(tipCount>PASTE_LIVE_MAX) errors.push({row:0, message:"Too many tips (max "+PASTE_LIVE_MAX+" for live post)", hard:true});
    const hardErrors=errors.filter(function(e){ return e.hard; });
    return {mode:"live", meta:meta, rows:rows, singles:singles, multis:multis, tips:singles.concat(multis), errors:errors, hardErrors:hardErrors, tipCount:tipCount, ok:hardErrors.length===0 && tipCount>0 && tipCount<=PASTE_LIVE_MAX};
  }
  async function sheetHash(text){
    const norm=String(text||"").replace(/\r\n/g,"\n").trim();
    try{
      if(typeof crypto!=="undefined" && crypto.subtle){
        const buf=await crypto.subtle.digest("SHA-256", new TextEncoder().encode(norm));
        return Array.from(new Uint8Array(buf)).map(function(b){ return b.toString(16).padStart(2,"0"); }).join("").slice(0,40);
      }
    }catch(e){}
    let h=2166136261>>>0;
    for(let i=0;i<norm.length;i++){ h^=norm.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
    return ("00000000"+h.toString(16)).slice(-8)+"-"+norm.length;
  }
  function renderPastePreview(parsed){
    const box=$("paste-preview");
    if(!box) return;
    if(!parsed || (!parsed.tips.length && !parsed.errors.length)){
      box.innerHTML='<div class="empty">Nothing to preview — paste a TipSheet and hit Preview.</div>';
      return;
    }
    const hist=parsed.mode==="history";
    const metaBits=[];
    if(!hist){
      if(parsed.meta.guild) metaBits.push("guild "+parsed.meta.guild);
      if(parsed.meta.channel) metaBits.push("#"+parsed.meta.channel);
      if(parsed.meta.memo) metaBits.push(parsed.meta.memo);
      if(parsed.meta.trickle_seconds!=null && parsed.meta.trickle_seconds!=="") metaBits.push("trickle "+parsed.meta.trickle_seconds+"s");
    }
    let html="";
    if(metaBits.length) html+='<div style="font-size:var(--t-foot);color:var(--faint);margin-bottom:4px">'+esc(metaBits.join(" · "))+'</div>';
    if(parsed.hardErrors.length){
      html+='<div class="tbwarn" style="margin-bottom:8px">'+parsed.hardErrors.length+' row error'+(parsed.hardErrors.length===1?"":"s")+' — fix before confirm.</div>';
    }
    const warnN=(parsed.warnings||[]).length;
    if(warnN) html+='<div class="tbwarn" style="margin-bottom:8px;border-left-color:var(--accent)">'+warnN+' warning'+(warnN===1?"":"s")+'</div>';
    if(hist){
      parsed.tips.forEach(function(t){
        const meta=[];
        if(t.date) meta.push(esc(t.date));
        if(t.sport) meta.push(esc(t.sport));
        if(t.settled) meta.push("settled"); else meta.push("pending");
        const price=t.odds!=null&&Number.isFinite(Number(t.odds))?esc(String(t.odds)):"—";
        html+='<div class="paste-card'+(t.hard?' paste-card--err':'')+'"><div class="paste-card-hd"><span class="paste-card-kind">'+(t.kind==="MULTI"?"MULTI":"HISTORY")+'</span><span class="paste-card-meta">'+meta.join(" · ")+' · '+esc(String(t.units))+'u · '+price+'</span></div>';
        html+='<div style="font-weight:700;font-size:var(--t-sub);margin-bottom:4px">'+esc(t.game_name||"")+'</div>';
        if(t.kind==="MULTI"){
          (t.legs||[]).forEach(function(l){
            html+='<div class="paste-leg">'+esc(l.selection)+(l.bet_type?(' · '+esc(l.bet_type)):"")+(l.result?(' · '+esc(l.result)):"")+'</div>';
          });
        }else{
          html+='<div class="paste-leg">'+esc(t.selection)+(t.bet_type?(' · '+esc(t.bet_type)):"")+(t.result?(' · '+esc(t.result)):"")+'</div>';
        }
        if(t.profit_units!=null&&Number.isFinite(Number(t.profit_units))) html+='<div class="paste-leg" style="color:var(--muted)">Profit '+esc(String(t.profit_units))+'u</div>';
        if(t.note) html+='<div class="paste-leg" style="color:var(--faint)">'+esc(t.note)+'</div>';
        if(t.hard) html+='<div class="paste-err">'+esc((t.errors||["Incomplete"]).join("; "))+'</div>';
        html+='</div>';
      });
    }else{
      parsed.singles.forEach(function(t){
        html+='<div class="paste-card'+(t.hard?' paste-card--err':'')+'"><div class="paste-card-hd"><span class="paste-card-kind">SINGLE</span><span class="paste-card-meta">'+esc(String(t.units))+'u @ '+esc(String(t.odds))+'</span></div>';
        html+='<div style="font-weight:700;font-size:var(--t-sub);margin-bottom:4px">'+esc(t.game_name||"")+'</div>';
        (t.legs||[]).forEach(function(l){
          html+='<div class="paste-leg">'+esc(l.player)+' · '+(l.period?esc(l.period)+' ':'')+esc(l.stat)+' '+esc(String(l.side))+' '+esc(String(l.line))+'</div>';
        });
        if(t.hard) html+='<div class="paste-err">Incomplete row</div>';
        html+='</div>';
      });
      parsed.multis.forEach(function(t){
        html+='<div class="paste-card paste-card--multi'+(t.hard?' paste-card--err':'')+'"><div class="paste-card-hd"><span class="paste-card-kind">MULTI · '+esc(t.group||"")+'</span><span class="paste-card-meta">'+(t.legs||[]).length+' legs · '+esc(String(t.units))+'u @ ~'+esc(String(t.odds))+'</span></div>';
        html+='<div style="font-weight:700;font-size:var(--t-sub);margin-bottom:4px">'+esc(t.game_name||"")+'</div>';
        (t.legs||[]).forEach(function(l){
          html+='<div class="paste-leg">'+esc(l.player)+' · '+(l.period?esc(l.period)+' ':'')+esc(l.stat)+' '+esc(String(l.side))+' '+esc(String(l.line))+(l.game&&l.game!==t.game_name?' <span style="color:var(--faint)">('+esc(l.game)+')</span>':'')+'</div>';
        });
        if(t.hard) html+='<div class="paste-err">'+esc((t.errors||["Incomplete"]).join("; "))+'</div>';
        html+='</div>';
      });
    }
    if(!html) html='<div class="empty">No tips parsed.</div>';
    box.innerHTML=html;
    const conf=$("paste-confirm");
    if(conf){
      const needDry=PASTE_SHEET.logOnly;
      const block=!parsed.ok || parsed.hardErrors.length>0 || parsed.tipCount===0 || (needDry && !PASTE_SHEET.dryRunOk);
      conf.disabled=block;
      conf.style.opacity=block?".45":"1";
      conf.style.cursor=block?"not-allowed":"pointer";
    }
    const sum=$("paste-summary");
    if(sum){
      if(hist){
        sum.textContent=parsed.tipCount+" tip"+(parsed.tipCount===1?"":"s")+" · "+parsed.settledCount+" settled · "+parsed.pendingCount+" pending"+(warnN?" · "+warnN+" warning"+(warnN===1?"":"s"):"")+(parsed.hardErrors.length?" · "+parsed.hardErrors.length+" error"+(parsed.hardErrors.length===1?"":"s"):"");
      }else{
        sum.textContent=parsed.tipCount+" tip"+(parsed.tipCount===1?"":"s")+" · "+parsed.singles.length+" single · "+parsed.multis.length+" multi"+(parsed.hardErrors.length?" · "+parsed.hardErrors.length+" error"+(parsed.hardErrors.length===1?"":"s"):"");
      }
    }
  }
  function syncPasteSheetMode(){
    const logOnly=pasteSheetLogOnly();
    PASTE_SHEET.logOnly=logOnly;
    PASTE_SHEET.dryRunOk=false;
    PASTE_SHEET.preview=null;
    const call=$("paste-sheet-callout");
    if(call) call.hidden=!logOnly;
    const conf=$("paste-confirm");
    if(conf) conf.textContent=logOnly?"Confirm log":"Confirm import";
    const prev=$("paste-preview");
    if(prev) prev.innerHTML="";
    const sum=$("paste-summary");
    if(sum) sum.textContent="";
    if(conf){ conf.disabled=true; conf.style.opacity=".45"; conf.style.cursor="not-allowed"; }
    const ta=$("paste-sheet-ta");
    if(ta){
      ta.placeholder=logOnly
        ?"date,sport,kind,game,selection,bet_type,odds,units,result,profit_units,group,note\n2024-03-01,Racing,SINGLE,Flemington R1,Mugatu,win,3.2,1,win,2.2,,"
        :"---\nguild: …\nchannel: tips\nmemo: Optional sheet note\ntrickle_seconds: 8\n---\nkind\tgame\tplayer\tstat\tline\tside\todds\tunits\tgroup\nSINGLE\tSydney Swans v Fremantle\tChad Warner\tDisposals\t24.5\tOver\t1.85\t1\t";
    }
  }
  function bindPasteSheetUi(guildId){
    const body=$("pastesheetbody");
    if(!body||body.dataset.pasteUi==="1") return;
    body.dataset.pasteUi="1";
    const chrome=document.createElement("div");
    chrome.className="paste-sheet-chrome";
    chrome.innerHTML='<div class="paste-sheet-mode" role="radiogroup" aria-label="Import mode">'
      +'<label class="paste-sheet-mode-opt"><input type="radio" name="paste-sheet-mode" id="paste-sheet-mode-live" value="live" checked> Post live tips</label>'
      +'<label class="paste-sheet-mode-opt"><input type="radio" name="paste-sheet-mode" id="paste-sheet-mode-history" value="history"> Log historical tips (no Discord post)</label>'
      +'</div>'
      +'<div id="paste-sheet-callout" class="paste-sheet-callout tbwarn" hidden>Silent log only — saves directly to this server\'s tip history. Nothing will be posted to Discord.</div>'
      +'<div class="paste-sheet-file-row"><label class="paste-sheet-file-btn" for="paste-sheet-file">Choose CSV file</label>'
      +'<input type="file" id="paste-sheet-file" accept=".csv,.txt" hidden>'
      +'<span id="paste-sheet-file-name" class="paste-sheet-file-name"></span></div>';
    const ta=$("paste-sheet-ta");
    if(ta) body.insertBefore(chrome, ta);
    else body.insertBefore(chrome, body.firstChild);
    body.querySelectorAll('input[name="paste-sheet-mode"]').forEach(function(inp){
      inp.addEventListener("change", function(){ syncPasteSheetMode(); });
    });
    const file=$("paste-sheet-file");
    if(file){
      file.addEventListener("change", function(){
        const f=file.files&&file.files[0];
        const nameEl=$("paste-sheet-file-name");
        if(!f){ if(nameEl) nameEl.textContent=""; return; }
        if(nameEl) nameEl.textContent=f.name;
        const reader=new FileReader();
        reader.onload=function(){ const t=$("paste-sheet-ta"); if(t) t.value=String(reader.result||""); PASTE_SHEET.dryRunOk=false; };
        reader.readAsText(f);
      });
    }
    syncPasteSheetMode();
    void guildId;
  }
  async function pasteSheetPreview(guildId){
    bindPasteSheetUi(guildId);
    const ta=$("paste-sheet-ta"), msg=$("paste-sheet-msg");
    const text=(ta&&ta.value)||"";
    const logOnly=pasteSheetLogOnly();
    PASTE_SHEET.logOnly=logOnly;
    PASTE_SHEET.dryRunOk=false;
    if(!text.trim()){ if(msg){ msg.style.color="var(--faint)"; msg.textContent="Paste a TipSheet first."; } return; }
    const parsed=parsePasteSheet(text);
    PASTE_SHEET.guildId=guildId;
    PASTE_SHEET.text=text;
    PASTE_SHEET.preview=parsed;
    PASTE_SHEET.sheetHash=await sheetHash(text);
    const gid=String(guildId);
    renderPastePreview(parsed);
    if(msg){ msg.style.color="var(--faint)"; msg.textContent="Previewing…"; }
    const payload={text:text, dry_run:true, guild_id:gid};
    if(logOnly) payload.log_only=true;
    try{
      const r=await api("/api/owner/import-tips",{
        method:"POST",
        headers:{"Content-Type":"application/json","Idempotency-Key":"dry-"+gid+"-"+PASTE_SHEET.sheetHash},
        body:JSON.stringify(payload),
        idempotent:true
      });
      const raw=await r.text();
      let j=null; try{ j=raw?JSON.parse(raw):null; }catch(e){ j=null; }
      if(r.status===404){
        PASTE_SHEET.apiPending=true;
        if(logOnly) PASTE_SHEET.dryRunOk=false;
        if(msg){ msg.style.color="var(--warn,#e0a04a)"; msg.textContent="API pending deploy — client preview only. Confirm will retry TipBot."; }
        renderPastePreview(parsed);
        return;
      }
      PASTE_SHEET.apiPending=false;
      if(r.ok && j){
        const srvErrs=j.errors || (j.preview&&j.preview.errors) || [];
        const srvWarns=j.warnings || (j.preview&&j.preview.warnings) || (j.summary&&j.summary.warnings) || [];
        if(Array.isArray(srvWarns) && srvWarns.length){
          srvWarns.forEach(function(e){
            const row=e.row||e.line||0;
            const message=e.message||e.error||String(e);
            if(!parsed.warnings) parsed.warnings=[];
            parsed.warnings.push({row:row, message:message, hard:false});
          });
        }
        if(Array.isArray(srvErrs) && srvErrs.length){
          srvErrs.forEach(function(e){
            const row=e.row||e.line||0;
            const message=e.message||e.error||String(e);
            parsed.errors.push({row:row, message:message, hard:e.hard!==false});
            if(e.hard!==false) parsed.hardErrors.push({row:row, message:message, hard:true});
          });
          parsed.ok=parsed.hardErrors.length===0 && parsed.tipCount>0;
        }
        if(logOnly){
          const sm=j.summary||{};
          if(sm.settled!=null) parsed.settledCount=Number(sm.settled);
          if(sm.pending!=null) parsed.pendingCount=Number(sm.pending);
          const total=sm.total??sm.tips;
          if(total!=null) parsed.tipCount=Number(total);
          PASTE_SHEET.dryRunOk=Boolean(j.ok&&j.log_only)&&parsed.ok&&parsed.hardErrors.length===0;
        }
        renderPastePreview(parsed);
        if(msg){
          msg.style.color="var(--faint)";
          const bits=[j.message||("Dry-run ok · "+parsed.tipCount+" tip(s)")];
          if(logOnly && parsed.settledCount!=null) bits.push(parsed.settledCount+" settled · "+parsed.pendingCount+" pending");
          if((parsed.warnings||[]).length) bits.push((parsed.warnings||[]).length+" warning"+(((parsed.warnings||[]).length===1)?"":"s"));
          msg.textContent=bits.join(" · ");
        }
      }else{
        if(logOnly) PASTE_SHEET.dryRunOk=false;
        renderPastePreview(parsed);
        if(msg){ msg.style.color="#f0857f"; msg.textContent=(j&&(j.message||j.error))||("Dry-run failed (HTTP "+r.status+")"); }
      }
    }catch(e){
      if(e&&e.unauth){ renderLogin("Session expired."); return; }
      if(logOnly) PASTE_SHEET.dryRunOk=false;
      renderPastePreview(parsed);
      if(msg){ msg.style.color="var(--warn,#e0a04a)"; msg.textContent="Couldn't reach TipBot — showing client preview."; }
    }
  }
  async function pasteSheetConfirm(guildId){
    bindPasteSheetUi(guildId);
    const msg=$("paste-sheet-msg"), conf=$("paste-confirm");
    const logOnly=pasteSheetLogOnly();
    PASTE_SHEET.logOnly=logOnly;
    const text=PASTE_SHEET.text || (($("paste-sheet-ta")||{}).value)||"";
    const parsed=PASTE_SHEET.preview || parsePasteSheet(text);
    if(!parsed.ok || parsed.hardErrors.length || (logOnly && !PASTE_SHEET.dryRunOk)){
      if(msg){ msg.style.color="#f0857f"; msg.textContent=logOnly&&!PASTE_SHEET.dryRunOk?"Preview successfully first.":"Fix incomplete rows before confirm."; }
      return;
    }
    if(!text.trim()){ if(msg) msg.textContent="Nothing to import."; return; }
    const prog=SubmitProgress.open({
      btn:conf, anchor:msg, id:"sheetprog",
      busyLabel:logOnly?"Logging…":"Importing…", sendingLabel:logOnly?"Logging tips…":"Importing tip sheet…",
    });
    if(msg){ msg.style.color="var(--faint)"; msg.textContent=logOnly?"Logging…":"Importing…"; }
    const hash=PASTE_SHEET.sheetHash || await sheetHash(text);
    const gid=String(guildId);
    const payload={text:text, dry_run:false, guild_id:gid};
    if(logOnly) payload.log_only=true;
    function loggedCount(resp, fallback){
      if(Number.isFinite(resp.logged_count)) return resp.logged_count;
      if(Array.isArray(resp.logged)) return resp.logged.length;
      const n=Number(resp.logged);
      return Number.isFinite(n)?n:(fallback||0);
    }
    try{
      const r=await api("/api/owner/import-tips",{
        method:"POST",
        headers:{"Content-Type":"application/json","Idempotency-Key":"sheet-"+gid+"-"+hash},
        body:JSON.stringify(payload),
        idempotent:true, retries:4, onAttempt:prog.onAttempt
      });
      const raw=await r.text();
      let j=null; try{ j=raw?JSON.parse(raw):null; }catch(e){ j=null; }
      if(r.status===404){
        if(msg){ msg.style.color="var(--warn,#e0a04a)"; msg.textContent="API pending deploy — TipBot /api/owner/import-tips not live yet."; }
        toast("API pending deploy");
        prog.fail("API pending deploy");
        return;
      }
      if(r.ok && j && (j.ok!==false)){
        if(logOnly){
          const q=loggedCount(j, parsed.tipCount);
          prog.ok("Logged "+q+" tip(s)");
          if(msg){ msg.style.color="var(--win-ink)"; msg.textContent=(j.message||("Logged "+q+" tip(s)"))+(j.replayed?" (replayed)":""); }
          toast((q!=null?q+" tip(s) logged":"Log complete"),"success");
          if(window.NDConfirmPop) NDConfirmPop.show({label:String(q)+" logged", color:"#2eaf62"});
        }else{
          const q=j.queued!=null?j.queued:(j.count!=null?j.count:(j.tips_queued!=null?j.tips_queued:parsed.tipCount));
          prog.ok("Queued "+q+" tip(s)");
          if(msg){ msg.style.color="var(--win-ink)"; msg.textContent=(j.message||("Queued "+q+" tip(s)"))+(j.replayed?" (replayed)":""); }
          toast((q!=null?q+" tip(s) queued":"Import queued"),"success");
          if(window.NDConfirmPop) NDConfirmPop.show({label:String(q)+" queued", color:"#2eaf62"});
        }
        loadDetail(guildId);
        return;
      }
      const im=(j&&(j.message||j.error||j.detail))||("Import failed (HTTP "+r.status+")");
      if(msg){ msg.style.color="#f0857f"; msg.textContent=im; }
      prog.fail(im);
    }catch(e){
      if(e&&e.unauth) return renderLogin("Session expired.");
      if(msg){ msg.style.color="#f0857f"; msg.textContent="Couldn't reach TipBot."; }
      prog.fail("Couldn't reach TipBot.");
    }
  }
  async function pasteSheetTemplate(){
    bindPasteSheetUi();
    const msg=$("paste-sheet-msg");
    const logOnly=pasteSheetLogOnly();
    const path=logOnly?"/api/owner/tipsheet-template?mode=history":"/api/owner/tipsheet-template";
    try{
      const r=await api(path);
      if(r.status===404){
        if(msg){ msg.style.color="var(--warn,#e0a04a)"; msg.textContent="This needs TipBot's latest deploy. Retry with the button once it's live."; }
        return;
      }
      if(!r.ok){
        if(msg){ msg.style.color="#f0857f"; msg.textContent=r.status===403?"Owner only.":"Couldn't get the template (HTTP "+r.status+")."; }
        return;
      }
      const text=await r.text();
      const url=URL.createObjectURL(new Blob([text],{type:"text/csv"}));
      const a=document.createElement("a");
      a.href=url; a.download=logOnly?"tipsheet-history-template.csv":"tipsheet-template.csv";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); }, 2000);
      if(msg){ msg.style.color="var(--faint)"; msg.textContent="Template downloaded. Fill it in, then paste the rows (or the whole file) above."; }
    }catch(e){
      if(e&&e.unauth) return renderLogin("Session expired.");
      if(msg){ msg.style.color="#f0857f"; msg.textContent="Couldn't reach TipBot."; }
    }
  }
  if (typeof window !== "undefined" && window.TD && window.TD.loaded) window.TD.loaded["admin"] = true;
  TD.loaded.admin=true;
