/* ==========================================================================
   胡萍夜钟 · 启玄体系 DPS 计算与金数寻优器 — Frontend Controller (app.js)
   100% Offline, Vanilla JS, Classic Script (file:// compatible)
   Consumes window.DPS_ENGINE & window.GENSHIN_DATA
   ========================================================================== */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // Static Team Display Metadata (Fixed 4-Char Qixuan Team)
  // --------------------------------------------------------------------------
  const CHAR_ORDER = ["hutao", "pingmo", "yelan", "zhongli"];

  const CHAR_INFO = {
    hutao: {
      id: "hutao",
      name: "胡桃",
      short: "胡",
      glyph: "胡",
      artifact: "炽烈的炎之魔女 4件套",
      artifactShort: "魔女4",
      color: "#ef5343",
      colorSoft: "#ff8070",
      chipClass: "b-chip-hutao",
      badgeClass: "badge-pyro"
    },
    pingmo: {
      id: "pingmo",
      name: "萍末",
      short: "萍",
      glyph: "萍",
      artifact: "遥天 4件套",
      artifactShort: "遥天4",
      color: "#38cfa9",
      colorSoft: "#72e7ca",
      chipClass: "b-chip-pingmo",
      badgeClass: "badge-jade"
    },
    yelan: {
      id: "yelan",
      name: "夜兰",
      short: "夜",
      glyph: "夜",
      artifact: "绝缘之旗印 4件套",
      artifactShort: "绝缘4",
      color: "#3d9cff",
      colorSoft: "#78bdff",
      chipClass: "b-chip-yelan",
      badgeClass: "badge-hydro"
    },
    zhongli: {
      id: "zhongli",
      name: "钟离",
      short: "钟",
      glyph: "钟",
      artifact: "千岩牢固 4件套",
      artifactShort: "千岩4",
      color: "#e0a73e",
      colorSoft: "#f4ca72",
      chipClass: "b-chip-zhongli",
      badgeClass: "badge-geo"
    }
  };

  const SEGMENT_META = [
    { key: "setup", label: "前置准备", desc: "钟离E · 萍末EQ · 夜兰EQ", color: "#3d9cff" },
    { key: "seg1", label: "3×(4A+重击)", desc: "胡桃站场前段（12A + 3Z）", color: "#ef5343" },
    { key: "seg2", label: "5×(2A+重击)", desc: "胡桃站场后段（10A + 5Z）", color: "#e6bc6e" },
    { key: "post", label: "收尾结算", desc: "尾刀 Q（两轮一Q）/ 残余协同伤害", color: "#38cfa9" }
  ];

  const MANUAL_ROLL_KEYS = [
    { key: "cr", label: "暴击率" },
    { key: "cd", label: "暴击伤害" },
    { key: "em", label: "元素精通" },
    { key: "hp_pct", label: "大生命" },
    { key: "atk_pct", label: "大攻击" }
  ];

  // Fallback metadata only used if data.js/engine.js have not been generated yet
  const FALLBACK_WEAPONS_META = {
    hutao: [
      { id: "fjords_r5", name: "精五峡湾长歌", gold: 0, brief: "4星精5 · 暴击率 + 高额元素精通" },
      { id: "homa_r1", name: "护摩之杖 R1", gold: 1, brief: "5星专武 · 暴伤 + 生命转攻击" }
    ],
    pingmo: [
      { id: "fav_lance_r5", name: "西风长枪 R5", gold: 0, brief: "4星精5 · 高充能 + 全队产球" },
      { id: "pingmo_sig_r1", name: "萍末专武 R1", gold: 1, brief: "5星专武 · 启玄体系增益" }
    ],
    yelan: [
      { id: "fav_warbow_r5", name: "西风猎弓 R5", gold: 0, brief: "4星精5 · 充能循环保障" },
      { id: "elegy_r1", name: "终末嗟叹之诗 R1", gold: 1, brief: "5星辅助弓 · 全队精通与攻击加成" }
    ],
    zhongli: [
      { id: "black_tassel_r5", name: "黑缨枪 R5", gold: 0, brief: "3星精5 · 高额生命值厚盾" },
      { id: "zhongli_sig_r1", name: "钟离新专 R1", gold: 1, brief: "5星专武 · 护盾与全队增益" }
    ]
  };

  const FALLBACK_DEFAULT_CONFIG = {
    hutao: {
      c: 1,
      weapon: "homa_r1",
      refinement: 1,
      sands: "auto",
      rolls: 36,
      rollMode: "auto",
      manualRolls: { cr: 12, cd: 14, em: 4, hp_pct: 6, atk_pct: 0 }
    },
    pingmo: { c: 0, weapon: "pingmo_sig_r1", refinement: 1, rolls: 28 },
    yelan: { c: 0, weapon: "elegy_r1", refinement: 1, rolls: 28 },
    zhongli: { c: 0, weapon: "zhongli_sig_r1", refinement: 1, rolls: 28 },
    enemy: { level: 110, baseRes: 0.10 },
    rotation: { fpsUnlock: true, includeQ: true, steleHitsBoss: true, duration: 19.0 }
  };

  // --------------------------------------------------------------------------
  // Application State
  // --------------------------------------------------------------------------
  const state = {
    engineReady: false,
    config: null,
    simResult: null,
    activeTab: "calc",
    panelMode: "base", // "base" | "fullbuff"
    hitsExpanded: false,
    hitFilters: { actor: "all", segment: "all", reaction: "all" },
    optOptions: {
      targetGold: 12,
      useCurrentAsFloor: false,
      maxConstellation: 6,
      maxRefinement: 1,
      topN: 10
    },
    optResult: null,
    optDirty: true,
    inspectedGold: null,
    toastTimer: null
  };

  // --------------------------------------------------------------------------
  // Utility Helpers
  // --------------------------------------------------------------------------
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clamp(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function formatInt(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    return Math.round(n).toLocaleString("zh-CN");
  }

  function formatWan(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    if (Math.abs(n) >= 10000) {
      return (n / 10000).toFixed(2) + "万";
    }
    return Math.round(n).toLocaleString("zh-CN");
  }

  function formatPct(val, digits) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    const d = typeof digits === "number" ? digits : 1;
    return (n * 100).toFixed(d) + "%";
  }

  function formatPanelPct(val, digits) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    const d = typeof digits === "number" ? digits : 1;
    // engine.js resolvedPanels returns percentage points (e.g. 99, 267.1, 175.1, 61.6)
    return n.toFixed(d) + "%";
  }

  function formatRatioPct(val, digits) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    const d = typeof digits === "number" ? digits : 1;
    // engine.js hits returns decimal ratios (e.g. cr=0.8451, cd=2.939, dmgBonus=2.468)
    return (n * 100).toFixed(d) + "%";
  }

  function formatSharePct(val, digits) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    const d = typeof digits === "number" ? digits : 1;
    const pct = Math.abs(n) <= 1.001 ? n * 100 : n;
    return pct.toFixed(d) + "%";
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2600);
  }

  // --------------------------------------------------------------------------
  // Engine Metadata Adapters
  // --------------------------------------------------------------------------
  function getEngine() {
    return window.DPS_ENGINE || null;
  }

  function getWeaponsMeta(charId) {
    const eng = getEngine();
    if (eng && eng.WEAPONS_META && Array.isArray(eng.WEAPONS_META[charId]) && eng.WEAPONS_META[charId].length) {
      return eng.WEAPONS_META[charId];
    }
    return FALLBACK_WEAPONS_META[charId] || [];
  }

  function findWeapon(charId, weaponId) {
    const list = getWeaponsMeta(charId);
    return list.find(function (w) { return w.id === weaponId; }) || list[0] || { id: weaponId, name: weaponId, gold: 0, brief: "" };
  }

  function isFiveStarWeapon(w) {
    if (!w) return false;
    if (typeof w.isFiveStar === "boolean") return w.isFiveStar;
    if (Number(w.rarity) === 5) return true;
    return Number(w.gold) > 0;
  }

  function getDefaultRefinement(w) {
    if (w && Number.isFinite(Number(w.defaultRefinement))) {
      return clamp(Math.round(Number(w.defaultRefinement)), 1, 5);
    }
    return isFiveStarWeapon(w) ? 1 : 5;
  }

  function getWeaponGoldCost(w, refinement) {
    if (!isFiveStarWeapon(w)) return 0;
    const r = Number.isFinite(Number(refinement)) ? clamp(Math.round(Number(refinement)), 1, 5) : getDefaultRefinement(w);
    return r;
  }

  function getWeaponRefBrief(w, refinement) {
    if (!w) return "";
    const r = clamp(Math.round(Number(refinement) || getDefaultRefinement(w)), 1, 5);
    if (Array.isArray(w.refinementBriefs) && w.refinementBriefs[r - 1]) {
      return w.refinementBriefs[r - 1];
    }
    return w.brief || "";
  }

  function getWeaponShortName(charId, weaponId) {
    const w = findWeapon(charId, weaponId);
    let name = (w && w.name) ? String(w.name) : String(weaponId || "");
    name = name.replace(/^精[一二三四五1-5]/, "").replace(/\s*R[1-5]$/i, "").trim();
    if (name.indexOf("护摩") !== -1) return "护摩";
    if (name.indexOf("峡湾") !== -1) return "峡湾";
    if (name.indexOf("终末") !== -1) return "终末";
    if (name.indexOf("西风") !== -1) return "西风";
    if (name.indexOf("黑缨") !== -1) return "黑缨";
    if (charId === "zhongli" && isFiveStarWeapon(w)) {
      return name.indexOf("岩之契") !== -1 ? "岩之契" : "岩专";
    }
    if (charId === "pingmo" && isFiveStarWeapon(w)) {
      return "萍专";
    }
    if (name.length > 5) return name.slice(0, 4);
    return name || (isFiveStarWeapon(w) ? "专武" : "0金");
  }

  function getConstellationMeta(charId, c) {
    if (c <= 0) {
      return { c: 0, name: "零命基础", brief: "基础天赋机制完整（Lv90 · 天赋 10/10/10）" };
    }
    const eng = getEngine();
    const meta = eng && eng.CONSTELLATION_META ? eng.CONSTELLATION_META[charId] : null;
    if (Array.isArray(meta)) {
      const found = meta.find(function (item) { return Number(item.c) === Number(c); });
      if (found) return found;
    } else if (meta && typeof meta === "object" && meta[c]) {
      return meta[c];
    }
    return { c: c, name: "第 " + c + " 命", brief: "已激活至 " + c + " 命效果" };
  }

  function getConstellationTooltip(charId, currentC) {
    if (currentC <= 0) return "当前 0 命";
    const lines = [];
    for (let i = 1; i <= currentC; i++) {
      const m = getConstellationMeta(charId, i);
      lines.push("C" + i + " " + (m.name || "") + "：" + (m.brief || ""));
    }
    return lines.join("\n");
  }

  function calcGoldFallback(cfg) {
    const breakdown = {};
    let total = 0;
    CHAR_ORDER.forEach(function (cid) {
      const cCfg = cfg[cid] || { c: 0, weapon: "" };
      const w = findWeapon(cid, cCfg.weapon);
      const g = 1 + (Number(cCfg.c) || 0) + getWeaponGoldCost(w, cCfg.refinement);
      breakdown[cid] = g;
      total += g;
    });
    return { total: total, breakdown: breakdown };
  }

  function getGoldCost(cfg) {
    const eng = getEngine();
    if (eng && typeof eng.calcGoldCost === "function") {
      try {
        const res = eng.calcGoldCost(cfg);
        if (res && typeof res.total === "number") return res;
      } catch (e) {
        console.warn("calcGoldCost error:", e);
      }
    }
    return calcGoldFallback(cfg);
  }

  function getDefaultConfigSafe() {
    const eng = getEngine();
    let cfg = FALLBACK_DEFAULT_CONFIG;
    if (eng && typeof eng.getDefaultConfig === "function") {
      try {
        cfg = eng.getDefaultConfig();
      } catch (e) {
        console.warn("getDefaultConfig error:", e);
      }
    }
    return ensureConfigShape(deepClone(cfg));
  }

  function ensureConfigShape(cfg) {
    const base = deepClone(FALLBACK_DEFAULT_CONFIG);
    const out = Object.assign({}, base, cfg || {});
    CHAR_ORDER.forEach(function (cid) {
      const rawChar = (cfg && cfg[cid]) || {};
      out[cid] = Object.assign({}, base[cid], rawChar);
      const weapons = getWeaponsMeta(cid);
      if (weapons.length && !weapons.some(function (w) { return w.id === out[cid].weapon; })) {
        out[cid].weapon = weapons[weapons.length - 1].id;
      }
      const activeW = findWeapon(cid, out[cid].weapon);
      if (rawChar.refinement !== undefined && rawChar.refinement !== null && Number.isFinite(Number(rawChar.refinement))) {
        out[cid].refinement = clamp(Math.round(Number(rawChar.refinement)), 1, 5);
      } else {
        out[cid].refinement = getDefaultRefinement(activeW);
      }
    });
    out.hutao.manualRolls = Object.assign(
      {},
      base.hutao.manualRolls,
      (cfg && cfg.hutao && cfg.hutao.manualRolls) || {}
    );
    out.enemy = Object.assign({}, base.enemy, (cfg && cfg.enemy) || {});
    out.rotation = Object.assign({}, base.rotation, (cfg && cfg.rotation) || {});
    return out;
  }

  // Normalize simulate() sub-fields flexibly
  function extractActorDmg(byActor, charId) {
    if (!byActor || byActor[charId] === undefined || byActor[charId] === null) return 0;
    const v = byActor[charId];
    if (typeof v === "number") return v;
    if (typeof v === "object") return Number(v.expectedDmg ?? v.totalDmg ?? v.dmg ?? v.damage ?? 0);
    return 0;
  }

  function extractSegmentDmg(bySegment, segKey) {
    if (!bySegment || bySegment[segKey] === undefined || bySegment[segKey] === null) return 0;
    const v = bySegment[segKey];
    if (typeof v === "number") return v;
    if (typeof v === "object") return Number(v.expectedDmg ?? v.totalDmg ?? v.dmg ?? v.damage ?? 0);
    return 0;
  }

  function extractPanelStat(panel, keys) {
    if (!panel || typeof panel !== "object") return null;
    for (let i = 0; i < keys.length; i++) {
      const val = panel[keys[i]];
      if (val !== undefined && val !== null && Number.isFinite(Number(val))) {
        return Number(val);
      }
    }
    return null;
  }

  function formatSandsLabel(val) {
    if (!val) return "--";
    const s = String(val).toLowerCase();
    if (s === "em" || s.indexOf("精通") !== -1) return "精通沙";
    if (s === "hp_pct" || s === "hp" || s.indexOf("生命") !== -1) return "生命沙";
    if (s === "auto") return "自动最优";
    return String(val);
  }

  function formatSegmentLabel(seg) {
    const found = SEGMENT_META.find(function (m) { return m.key === seg; });
    return found ? found.label : (seg || "--");
  }

  function formatActorName(actor) {
    return CHAR_INFO[actor] ? CHAR_INFO[actor].name : (actor || "--");
  }

  function isVaporizeReaction(reaction) {
    if (!reaction) return false;
    const s = String(reaction).toLowerCase();
    return s.indexOf("vap") !== -1 || s.indexOf("蒸发") !== -1;
  }

  function formatReactionLabel(reaction) {
    if (!reaction) return "—";
    const s = String(reaction).toLowerCase();
    if (s === "none" || s === "-" || s === "无") return "—";
    if (s.indexOf("vap") !== -1 || s.indexOf("蒸发") !== -1) return "蒸发";
    return String(reaction);
  }

  function formatElementLabel(el) {
    if (!el) return "";
    const map = {
      pyro: "火",
      hydro: "水",
      geo: "岩",
      anemo: "风",
      electro: "雷",
      cryo: "冰",
      dendro: "草",
      physical: "物",
      phys: "物"
    };
    const key = String(el).toLowerCase();
    return map[key] || String(el);
  }

  function formatCharBuildTag(cid, cc) {
    const info = CHAR_INFO[cid];
    const c = Number(cc && cc.c) || 0;
    const w = findWeapon(cid, cc && cc.weapon);
    const ref = clamp(Math.round(Number((cc && cc.refinement) ?? getDefaultRefinement(w))), 1, 5);
    const wShort = getWeaponShortName(cid, cc && cc.weapon);
    if (isFiveStarWeapon(w)) {
      return info.short + " " + c + "+" + ref + " " + wShort;
    }
    return info.short + " " + c + "+0 " + wShort + "R" + ref;
  }

  function renderBuildChipsHtml(cfg) {
    if (!cfg) return "";
    return '<div class="build-chips">' + CHAR_ORDER.map(function (cid) {
      const info = CHAR_INFO[cid];
      const cc = cfg[cid] || { c: 0, weapon: "" };
      return '<span class="b-chip ' + info.chipClass + '">' +
        escapeHtml(formatCharBuildTag(cid, cc)) +
        "</span>";
    }).join("") + "</div>";
  }

  function formatBuildShortText(cfg) {
    if (!cfg) return "";
    return CHAR_ORDER.map(function (cid) {
      const cc = cfg[cid] || { c: 0, weapon: "" };
      return formatCharBuildTag(cid, cc);
    }).join(" / ");
  }

  function getDefaultElemName(cid) {
    if (cid === "hutao") return "火伤加成";
    if (cid === "zhongli") return "岩伤加成";
    return "水伤加成";
  }

  function getActorPanelPair(cid) {
    const panels = (state.simResult && state.simResult.resolvedPanels) || {};
    const raw = panels[cid] || {};
    const base = (raw.basePanel && typeof raw.basePanel === "object") ? raw.basePanel : raw;
    const full = (raw.fullBuffPanel && typeof raw.fullBuffPanel === "object") ? raw.fullBuffPanel : raw;
    const isFull = state.panelMode === "fullbuff";
    return {
      raw: raw,
      base: base,
      full: full,
      active: isFull ? full : base,
      isFull: isFull
    };
  }

  function buildCharPanelBlockInnerHtml(cid) {
    const pair = getActorPanelPair(cid);
    const act = pair.active || {};
    const base = pair.base || {};
    const isFull = pair.isFull;

    const elemLabel = act.elemName || base.elemName || getDefaultElemName(cid);
    const statDefs = [
      { k: "生命值", keys: ["hp", "maxHp", "totalHp"], type: "int" },
      { k: "攻击力", keys: ["atk", "finalAtk", "atkInE"], type: "int" },
      { k: "暴击率", keys: ["cr", "critRate"], type: "pct" },
      { k: "暴击伤害", keys: ["cd", "critDmg"], type: "pct" },
      { k: "元素精通", keys: ["em", "elementalMastery"], type: "int" },
      { k: "元素充能", keys: ["er", "energyRecharge"], type: "pct" },
      { k: elemLabel, keys: ["elemDmg", "pyroDmg", "dmgBonus"], type: "pct", fullSpan: true }
    ];

    const cellsHtml = statDefs.map(function (def) {
      const actVal = extractPanelStat(act, def.keys);
      const baseVal = extractPanelStat(base, def.keys);
      const valStr = actVal !== null
        ? (def.type === "pct" ? formatPanelPct(actVal, 1) : formatInt(actVal))
        : "--";

      let boosted = false;
      let deltaHtml = "";
      if (isFull && actVal !== null && baseVal !== null) {
        const diff = actVal - baseVal;
        if (diff > 0.05) {
          boosted = true;
          const dStr = def.type === "pct" ? ("+" + diff.toFixed(1) + "%") : ("+" + formatInt(diff));
          deltaHtml = '<span class="stat-delta num">' + dStr + "</span>";
        }
      }

      const cls = "char-stat-cell" + (def.fullSpan ? " full-span" : "") + (boosted ? " stat-boosted" : "");
      return (
        '<div class="' + cls + '">' +
          '<span class="char-stat-k">' + escapeHtml(def.k) + "</span>" +
          '<div class="char-stat-v-row">' +
            '<span class="char-stat-v num">' + escapeHtml(valStr) + "</span>" +
            deltaHtml +
          "</div>" +
        "</div>"
      );
    }).join("");

    let extraHtml = "";
    if (isFull) {
      if (act.extraDmgNote) {
        extraHtml += '<div class="char-extra-note">' + escapeHtml(act.extraDmgNote) + "</div>";
      }
      if (Array.isArray(act.buffTags) && act.buffTags.length) {
        extraHtml += '<div class="char-buff-tags">' + act.buffTags.map(function (tag) {
          return '<span class="char-buff-chip">' + escapeHtml(tag) + "</span>";
        }).join("") + "</div>";
      }
    }

    const modeBadgeCls = isFull ? "badge-pyro" : "badge-neutral";
    const modeBadgeText = isFull ? "实战满 Buff" : "站街面板";

    return (
      '<div class="char-panel-head">' +
        "<span>角色属性面板</span>" +
        '<span class="badge ' + modeBadgeCls + '">' + modeBadgeText + "</span>" +
      "</div>" +
      '<div class="char-panel-grid">' + cellsHtml + "</div>" +
      extraHtml
    );
  }

  function syncPanelModeToggleUI() {
    const isFull = state.panelMode === "fullbuff";
    const btnBase = document.getElementById("btn-panel-base");
    const btnFull = document.getElementById("btn-panel-fullbuff");
    if (btnBase) {
      btnBase.classList.toggle("active", !isFull);
      btnBase.setAttribute("aria-pressed", String(!isFull));
    }
    if (btnFull) {
      btnFull.classList.toggle("active", isFull);
      btnFull.setAttribute("aria-pressed", String(isFull));
    }
  }

  function setPanelMode(mode) {
    const next = mode === "fullbuff" ? "fullbuff" : "base";
    if (state.panelMode === next) return;
    state.panelMode = next;
    syncPanelModeToggleUI();
    updateCardMiniStatsInPlace();
    renderHutaoPanelPreview();
    if (state.simResult) {
      renderTeamPanelsTable(state.simResult);
    }
  }

  // --------------------------------------------------------------------------
  // Rendering: Character Cards (Tab 1)
  // --------------------------------------------------------------------------
  function renderCharacterCards() {
    const grid = document.getElementById("characterGrid");
    if (!grid) return;

    const goldInfo = getGoldCost(state.config);

    grid.innerHTML = CHAR_ORDER.map(function (cid) {
      const info = CHAR_INFO[cid];
      const cCfg = state.config[cid];
      const weapons = getWeaponsMeta(cid);
      const cMeta = getConstellationMeta(cid, cCfg.c);
      const cTooltip = getConstellationTooltip(cid, cCfg.c);
      const activeWeapon = findWeapon(cid, cCfg.weapon);
      const activeRef = clamp(Math.round(Number(cCfg.refinement ?? getDefaultRefinement(activeWeapon))), 1, 5);
      const isActive5Star = isFiveStarWeapon(activeWeapon);
      const charGold = (goldInfo.breakdown && goldInfo.breakdown[cid] !== undefined)
        ? goldInfo.breakdown[cid]
        : (1 + (cCfg.c || 0) + getWeaponGoldCost(activeWeapon, activeRef));
      const charCodeTag = (cCfg.c || 0) + "+" + (isActive5Star ? activeRef : 0);

      // Constellation buttons C0-C6
      let constBtnsHtml = "";
      for (let i = 0; i <= 6; i++) {
        const activeCls = Number(cCfg.c) === i ? " active" : "";
        constBtnsHtml += '<button type="button" class="const-btn' + activeCls + '" data-action="set-const" data-char="' + cid + '" data-c="' + i + '">C' + i + "</button>";
      }

      // Weapon buttons
      const weaponBtnsHtml = weapons.map(function (w) {
        const isSelected = cCfg.weapon === w.id;
        const activeCls = isSelected ? " active" : "";
        const is5 = isFiveStarWeapon(w);
        const wGold = isSelected ? getWeaponGoldCost(w, activeRef) : (is5 ? 1 : 0);
        const gCls = is5 ? "g1" : "g0";
        const gText = isSelected
          ? (wGold + "金")
          : (is5 ? "1-5金" : "0金");
        const previewBrief = getWeaponRefBrief(w, isSelected ? activeRef : getDefaultRefinement(w));
        return (
          '<button type="button" class="weapon-btn' + activeCls + '" data-action="set-weapon" data-char="' + cid + '" data-weapon="' + escapeHtml(w.id) + '" title="' + escapeHtml(w.name + "：" + previewBrief) + '">' +
            '<div class="weapon-top">' +
              '<span class="weapon-name">' + escapeHtml(w.name) + "</span>" +
              '<span class="weapon-gold num ' + gCls + '">' + gText + "</span>" +
            "</div>" +
            '<span class="weapon-brief">' + escapeHtml(previewBrief) + "</span>" +
          "</button>"
        );
      }).join("");

      // Refinement selector R1-R5
      let refBtnsHtml = "";
      for (let r = 1; r <= 5; r++) {
        const rCls = activeRef === r ? " active" : "";
        refBtnsHtml += '<button type="button" class="ref-btn' + rCls + '" data-action="set-refinement" data-char="' + cid + '" data-ref="' + r + '">精' + r + "</button>";
      }
      const activeRefBrief = getWeaponRefBrief(activeWeapon, activeRef);

      // Substat rolls row (Hu Tao shows summary chip linking to below panel; teammates have direct slider)
      let rollsHtml = "";
      if (cid === "hutao") {
        const modeTxt = cCfg.rollMode === "manual" ? "手动微调" : "自动最优";
        const sandsTxt = state.simResult && state.simResult.selectedSands
          ? formatSandsLabel(state.simResult.selectedSands)
          : formatSandsLabel(cCfg.sands);
        rollsHtml =
          '<div class="char-rolls-row">' +
            '<div class="block-label-row">' +
              "<span>圣遗物练度（下方可精调）</span>" +
              '<span class="badge badge-pyro num">' + escapeHtml(cCfg.rolls + "词条 · " + sandsTxt + " · " + modeTxt) + "</span>" +
            "</div>" +
          "</div>";
      } else {
        rollsHtml =
          '<div class="char-rolls-row">' +
            '<div class="block-label-row">' +
              "<span>圣遗物有效词条</span>" +
              '<span class="char-rolls-val num" id="rollsVal_' + cid + '">' + escapeHtml(cCfg.rolls) + " 词条</span>" +
            "</div>" +
            '<div class="char-rolls-ctrl">' +
              '<input type="range" min="12" max="40" step="1" value="' + escapeHtml(cCfg.rolls) + '" data-action="set-teammate-rolls" data-char="' + cid + '" />' +
            "</div>" +
          "</div>";
      }

      // Per-Character Panel Readout (basePanel vs fullBuffPanel)
      const panelBlockHtml = buildCharPanelBlockInnerHtml(cid);

    return (
      '<article class="char-card" data-char="' + cid + '">' +
        '<div class="char-head">' +
          '<div class="char-identity">' +
            '<div class="char-avatar">' + info.glyph + "</div>" +
            "<div>" +
              '<div class="char-name-row">' +
                '<span class="char-name">' + info.name + "</span>" +
                '<span class="badge ' + info.badgeClass + '">' + info.artifactShort + "</span>" +
              "</div>" +
              '<div class="char-artifact">' + info.artifact + "</div>" +
            "</div>" +
          "</div>" +
          '<div class="char-gold-pill num" title="' + escapeHtml(charCodeTag + " · 共 " + charGold + " 金") + '">' + charCodeTag + " · " + charGold + "金</div>" +
        "</div>" +

        "<div>" +
          '<div class="block-label-row">' +
            "<span>命之座</span>" +
            '<span class="mini-hint num">当前 C' + cCfg.c + "</span>" +
          "</div>" +
          '<div class="const-bar">' + constBtnsHtml + "</div>" +
          '<div class="const-brief" title="' + escapeHtml(cTooltip) + '">' +
            "<strong>" + (cCfg.c > 0 ? ("C" + cCfg.c + " " + escapeHtml(cMeta.name || "")) : escapeHtml(cMeta.name || "零命基础")) + "：</strong>" +
            escapeHtml(cMeta.brief || "") +
          "</div>" +
        "</div>" +

        "<div>" +
          '<div class="block-label-row">' +
            "<span>武器与精炼（" + (isActive5Star ? ("5★ 精" + activeRef + " = " + activeRef + "金") : "非5★ = 0金") + "）</span>" +
          "</div>" +
          '<div class="weapon-grid">' + weaponBtnsHtml + "</div>" +
          '<div class="ref-row">' +
            '<span class="ref-label">精炼等级</span>' +
            '<div class="ref-bar">' + refBtnsHtml + "</div>" +
          "</div>" +
          '<div class="weapon-passive-box">' +
            "<strong>" + escapeHtml(activeWeapon.name) + " R" + activeRef + "：</strong>" +
            escapeHtml(activeRefBrief) +
          "</div>" +
        "</div>" +

        rollsHtml +

        '<div class="char-panel-block" id="miniStats_' + cid + '">' + panelBlockHtml + "</div>" +
      "</article>"
    );
    }).join("");
  }

  // --------------------------------------------------------------------------
  // Sync Control Inputs from State (Hu Tao Rolls, Rotation, Enemy)
  // --------------------------------------------------------------------------
  function syncConfigControls() {
    const cfg = state.config;
    const sim = state.simResult;

    // Hu Tao Sands segmented buttons
    document.querySelectorAll("#htSandsToggle .seg-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-sands") === cfg.hutao.sands);
    });

    const resolvedSandsBadge = document.getElementById("htSandsResolvedBadge");
    if (resolvedSandsBadge) {
      const picked = sim && sim.selectedSands ? formatSandsLabel(sim.selectedSands) : formatSandsLabel(cfg.hutao.sands);
      const circletRaw = sim && sim.resolvedPanels && sim.resolvedPanels.hutao && sim.resolvedPanels.hutao.circlet;
      const circletTxt = circletRaw === "cr" ? " · 暴击头" : (circletRaw === "cd" ? " · 暴伤头" : "");
      resolvedSandsBadge.textContent = "当前采用：" + picked + circletTxt + (cfg.hutao.sands === "auto" ? "（自动选优）" : "");
    }

    // Hu Tao Rolls slider & numeric input
    const htRange = document.getElementById("htRollsRange");
    const htInput = document.getElementById("htRollsInput");
    if (htRange) htRange.value = cfg.hutao.rolls;
    if (htInput) htInput.value = cfg.hutao.rolls;
    document.querySelectorAll("[data-ht-rolls]").forEach(function (btn) {
      btn.classList.toggle("active", Number(btn.getAttribute("data-ht-rolls")) === Number(cfg.hutao.rolls));
    });

    // Hu Tao Roll Mode toggle
    document.querySelectorAll("#htRollModeToggle .seg-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-roll-mode") === cfg.hutao.rollMode);
    });

    const autoBox = document.getElementById("htAutoRollsBox");
    const manualBox = document.getElementById("htManualRollsBox");
    if (autoBox && manualBox) {
      const isManual = cfg.hutao.rollMode === "manual";
      autoBox.classList.toggle("hidden", isManual);
      manualBox.classList.toggle("hidden", !isManual);
    }

    // Auto Rolls Pills
    const autoPills = document.getElementById("htAutoRollsPills");
    if (autoPills) {
      const optRolls = (sim && sim.hutaoMetrics && sim.hutaoMetrics.optimalRollsUsed) || null;
      autoPills.innerHTML = MANUAL_ROLL_KEYS.map(function (item) {
        const val = optRolls && optRolls[item.key] !== undefined ? optRolls[item.key] : "--";
        return (
          '<div class="roll-pill">' +
            '<span class="roll-pill-k">' + item.label + "</span>" +
            '<span class="roll-pill-v num">' + escapeHtml(val) + "</span>" +
          "</div>"
        );
      }).join("");
    }

    // Manual Rolls Inputs & Sum Badge
    let manualSum = 0;
    MANUAL_ROLL_KEYS.forEach(function (item) {
      const val = Number(cfg.hutao.manualRolls[item.key]) || 0;
      manualSum += val;
      const inp = document.getElementById("manualRoll_" + item.key);
      if (inp && Number(inp.value) !== val) {
        inp.value = val;
      }
    });
    const sumBadge = document.getElementById("manualRollsSumBadge");
    if (sumBadge) {
      const mismatch = manualSum !== Number(cfg.hutao.rolls);
      sumBadge.textContent = "已分配 " + manualSum + " / " + cfg.hutao.rolls + " 词条";
      sumBadge.classList.toggle("mismatch", mismatch);
    }

    // Hu Tao Live Panel Preview
    renderHutaoPanelPreview();

    // Rotation & Enemy Controls
    const tFps = document.getElementById("toggleFpsUnlock");
    const tQ = document.getElementById("toggleIncludeQ");
    const tStele = document.getElementById("toggleSteleHits");
    if (tFps) tFps.checked = !!cfg.rotation.fpsUnlock;
    if (tQ) tQ.checked = !!cfg.rotation.includeQ;
    if (tStele) tStele.checked = !!cfg.rotation.steleHitsBoss;

    const rotRange = document.getElementById("rotDurationRange");
    const rotInput = document.getElementById("rotDurationInput");
    if (rotRange) rotRange.value = cfg.rotation.duration;
    if (rotInput) rotInput.value = Number(cfg.rotation.duration).toFixed(1);

    const lvlRange = document.getElementById("enemyLevelRange");
    const lvlInput = document.getElementById("enemyLevelInput");
    if (lvlRange) lvlRange.value = cfg.enemy.level;
    if (lvlInput) lvlInput.value = cfg.enemy.level;
    document.querySelectorAll("[data-enemy-lvl]").forEach(function (btn) {
      btn.classList.toggle("active", Number(btn.getAttribute("data-enemy-lvl")) === Number(cfg.enemy.level));
    });

    const resPct = Math.round(Number(cfg.enemy.baseRes) * 100);
    const resRange = document.getElementById("enemyResRange");
    const resInput = document.getElementById("enemyResInput");
    if (resRange) resRange.value = clamp(resPct, -20, 70);
    if (resInput) resInput.value = resPct;
    document.querySelectorAll("[data-enemy-res]").forEach(function (btn) {
      btn.classList.toggle("active", Number(btn.getAttribute("data-enemy-res")) === resPct);
    });

    // Update Optimizer mirror & floor hint
    updateOptimizerEnvMirror();
  }

  function renderHutaoPanelPreview() {
    const wrap = document.getElementById("htPanelPreview");
    if (!wrap) return;
    const pair = getActorPanelPair("hutao");
    const p = pair.active || {};
    const isFull = pair.isFull;

    setText("htPanelPreviewTitle", isFull ? "胡桃实战满 Buff 面板实时预览" : "胡桃站街面板实时预览");

    const hp = extractPanelStat(p, ["hp", "maxHp", "totalHp"]);
    const atk = extractPanelStat(p, ["atk", "atkInE", "eAtk", "combatAtk", "finalAtk"]);
    const em = extractPanelStat(p, ["em", "combatEm", "elementalMastery"]);
    const cr = extractPanelStat(p, ["cr", "critRate", "combatCr"]);
    const cd = extractPanelStat(p, ["cd", "critDmg", "combatCd"]);
    const pyro = extractPanelStat(p, ["elemDmg", "pyroDmg", "dmgBonus", "pyroBonus"]);

    const cells = [
      { k: "最大生命", v: hp !== null ? formatInt(hp) : "--" },
      { k: isFull ? "满Buff攻击" : "站街攻击", v: atk !== null ? formatInt(atk) : "--" },
      { k: "元素精通", v: em !== null ? formatInt(em) : "--" },
      { k: "暴击率", v: cr !== null ? formatPanelPct(cr, 1) : "--" },
      { k: "暴击伤害", v: cd !== null ? formatPanelPct(cd, 1) : "--" },
      { k: "火伤加成", v: pyro !== null ? formatPanelPct(pyro, 1) : "--" }
    ];

    wrap.innerHTML = cells.map(function (c) {
      return (
        '<div class="preview-cell">' +
          '<span class="preview-cell-k">' + c.k + "</span>" +
          '<span class="preview-cell-v num">' + escapeHtml(c.v) + "</span>" +
        "</div>"
      );
    }).join("");
  }

  // --------------------------------------------------------------------------
  // Rendering: Results Dashboard (Tab 1)
  // --------------------------------------------------------------------------
  function renderDashboard() {
    const sim = state.simResult;
    const goldInfo = getGoldCost(state.config);
    const goldTotal = (sim && typeof sim.goldCost === "number")
      ? sim.goldCost
      : ((sim && sim.goldCost && typeof sim.goldCost.total === "number") ? sim.goldCost.total : goldInfo.total);

    // Header telemetry pills
    const hdrGold = document.getElementById("hdrGold");
    const hdrDps = document.getElementById("hdrDps");
    if (hdrGold) hdrGold.textContent = goldTotal + " 金";
    if (hdrDps) hdrDps.textContent = sim ? formatInt(sim.dps) : "--";

    if (!sim) return;

    const duration = Number(sim.rotationDuration || state.config.rotation.duration || 19);
    const totalDmg = Number(sim.totalDmg || 0);
    const dps = Number(sim.dps || (duration > 0 ? totalDmg / duration : 0));
    const critTotal = Number(sim.critTotalDmg || 0);
    const htDmg = extractActorDmg(sim.byActor, "hutao");
    const htShare = totalDmg > 0 ? htDmg / totalDmg : 0;

    // KPI Cards
    setText("kpiDps", formatInt(dps));
    setText("kpiDpsSub", "轴长 " + duration.toFixed(1) + "s · " + (state.config.rotation.fpsUnlock ? "解帧 9s 全覆盖" : "60fps KQM 严苛轴"));
    setText("kpiTotalDmg", formatInt(totalDmg));
    setText("kpiCritDmgSub", "约 " + formatWan(totalDmg) + (critTotal > 0 ? (" · 满暴击 " + formatWan(critTotal)) : ""));
    setText("kpiGoldCost", goldTotal + " 金");
    setText(
      "kpiGoldBreakdown",
      "胡 " + goldInfo.breakdown.hutao + " · 萍 " + goldInfo.breakdown.pingmo + " · 夜 " + goldInfo.breakdown.yelan + " · 钟 " + goldInfo.breakdown.zhongli
    );
    setText("kpiDpsPerGold", goldTotal > 0 ? formatInt(dps / goldTotal) : "--");
    setText("kpiHutaoShareSub", "胡桃伤害占比：" + (htShare * 100).toFixed(1) + "%");

    // Warnings
    renderWarnings(sim);

    // 4-Char Contribution Donut + Bars
    renderActorContribution(sim, totalDmg, duration);

    // Segment Breakdown
    renderSegmentBreakdown(sim, totalDmg);

    // Hu Tao Metrics & Cleansing
    renderCoreMetricsAndCleansing(sim);

    // Active Buffs & Team Panels Table
    renderActiveBuffs(sim);
    renderTeamPanelsTable(sim);

    // Hit-by-Hit Log
    renderHitsSection(sim);
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function renderWarnings(sim) {
    const wrap = document.getElementById("warningsContainer");
    if (!wrap) return;

    const items = [];
    if (Array.isArray(sim.warnings)) {
      sim.warnings.forEach(function (w) {
        if (!w) return;
        if (typeof w === "string") {
          items.push({ level: "warn", text: w });
        } else if (typeof w === "object") {
          items.push({ level: w.level || w.type || "warn", text: w.message || w.text || JSON.stringify(w) });
        }
      });
    }

    if (state.config.hutao.rollMode === "manual") {
      const mSum = MANUAL_ROLL_KEYS.reduce(function (acc, item) {
        return acc + (Number(state.config.hutao.manualRolls[item.key]) || 0);
      }, 0);
      if (mSum !== Number(state.config.hutao.rolls)) {
        items.push({
          level: "warn",
          text: "提示：当前手动分配胡桃词条总计为 " + mSum + " 词条，与上方设定的 " + state.config.hutao.rolls + " 词条不一致（模拟按手动词条明细计算）。"
        });
      }
    }

    if (!items.length) {
      wrap.classList.add("hidden");
      wrap.innerHTML = "";
      return;
    }

    wrap.classList.remove("hidden");
    wrap.innerHTML = items.map(function (it) {
      const isDanger = it.level === "error" || it.level === "danger";
      return (
        '<div class="warning-item' + (isDanger ? " danger" : "") + '">' +
          '<span class="warning-icon">' + (isDanger ? "✕" : "⚠") + "</span>" +
          "<span>" + escapeHtml(it.text) + "</span>" +
        "</div>"
      );
    }).join("");
  }

  function renderActorContribution(sim, totalDmg, duration) {
    const donutWrap = document.getElementById("actorDonutWrap");
    const barsWrap = document.getElementById("actorBarsWrap");
    setText("actorTotalTag", "总计 " + formatWan(totalDmg));
    if (!donutWrap || !barsWrap) return;

    const entries = CHAR_ORDER.map(function (cid) {
      const dmg = extractActorDmg(sim.byActor, cid);
      const share = totalDmg > 0 ? dmg / totalDmg : 0;
      const dps = duration > 0 ? dmg / duration : 0;
      return { cid: cid, info: CHAR_INFO[cid], dmg: dmg, share: share, dps: dps };
    });

    // Pure SVG Donut Chart
    const size = 184;
    const cx = size / 2;
    const cy = size / 2;
    const r = 64;
    const strokeW = 22;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    const arcsHtml = entries.map(function (e) {
      const dashLen = Math.max(0, e.share * circ);
      const gap = e.share > 0.01 ? 1.8 : 0;
      const visibleLen = Math.max(0, dashLen - gap);
      const circle =
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + e.info.color +
        '" stroke-width="' + strokeW + '" stroke-dasharray="' + visibleLen.toFixed(2) + " " + (circ - visibleLen).toFixed(2) +
        '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + " " + cy + ')">' +
        "<title>" + escapeHtml(e.info.name + "：" + formatInt(e.dmg) + " (" + (e.share * 100).toFixed(1) + "%)") + "</title>" +
        "</circle>";
      offset += dashLen;
      return circle;
    }).join("");

    donutWrap.innerHTML =
      '<svg viewBox="0 0 ' + size + " " + size + '" width="180" height="180" role="img" aria-label="四角色伤害占比">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="' + strokeW + '" />' +
        arcsHtml +
        '<text x="' + cx + '" y="' + (cy - 6) + '" text-anchor="middle" fill="#a8a39a" font-size="11">单轮总伤</text>' +
        '<text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" fill="#f7d794" font-size="17" font-weight="800" class="num">' + escapeHtml(formatWan(totalDmg)) + "</text>" +
      "</svg>";

    // Horizontal Bars
    barsWrap.innerHTML = entries.map(function (e) {
      const pctStr = (e.share * 100).toFixed(1) + "%";
      return (
        '<div class="actor-bar-row">' +
          '<div class="actor-bar-head">' +
            '<span class="actor-name-tag">' +
              '<span class="color-dot" style="background:' + e.info.color + '"></span>' +
              e.info.name +
            "</span>" +
            '<span class="actor-numbers num">' +
              "<strong>" + formatInt(e.dmg) + "</strong> · " + formatInt(e.dps) + "/s · <strong>" + pctStr + "</strong>" +
            "</span>" +
          "</div>" +
          '<div class="bar-track">' +
            '<div class="bar-fill" style="width:' + Math.max(0.5, e.share * 100).toFixed(2) + "%;background:" + e.info.color + '"></div>' +
          "</div>" +
        "</div>"
      );
    }).join("");
  }

  function renderSegmentBreakdown(sim, totalDmg) {
    const bar = document.getElementById("segmentStackedBar");
    const list = document.getElementById("segmentList");
    if (!bar || !list) return;

    const segs = SEGMENT_META.map(function (meta) {
      const dmg = extractSegmentDmg(sim.bySegment, meta.key);
      const share = totalDmg > 0 ? dmg / totalDmg : 0;
      return Object.assign({}, meta, { dmg: dmg, share: share });
    });

    bar.innerHTML = segs.map(function (s) {
      if (s.share <= 0) return "";
      return '<div class="seg-slice" style="width:' + (s.share * 100).toFixed(2) + "%;background:" + s.color + '" title="' + escapeHtml(s.label + "：" + formatInt(s.dmg) + " (" + (s.share * 100).toFixed(1) + "%)") + '"></div>';
    }).join("");

    list.innerHTML = segs.map(function (s) {
      return (
        '<div class="segment-row">' +
          '<div class="segment-meta">' +
            '<span class="color-dot" style="background:' + s.color + '"></span>' +
            "<div>" +
              '<div class="segment-title">' + s.label + "</div>" +
              '<div class="segment-sub">' + s.desc + "</div>" +
            "</div>" +
          "</div>" +
          '<div class="bar-track">' +
            '<div class="bar-fill" style="width:' + (s.share * 100).toFixed(2) + "%;background:" + s.color + '"></div>' +
          "</div>" +
          '<div class="segment-val num">' +
            "<strong>" + formatInt(s.dmg) + "</strong>" +
            "<span>" + (s.share * 100).toFixed(1) + "%</span>" +
          "</div>" +
        "</div>"
      );
    }).join("");
  }

  function renderCoreMetricsAndCleansing(sim) {
    const m = sim.hutaoMetrics || {};
    const eBadge = document.getElementById("eWindowBadge");
    if (eBadge) {
      const fits = m.fitsIn9sE !== false;
      eBadge.className = "badge " + (fits ? "badge-ok" : "badge-warn");
      eBadge.textContent = fits ? "9s 蝶舞全覆盖 ✓" : "超出 9s 蝶舞窗 ⚠";
    }

    const caVaped = Number(m.caVaped || 0);
    const caTotal = Number(m.caTotal || 0);
    const naVaped = Number(m.naVaped || 0);
    const naTotal = Number(m.naTotal || 0);
    const caRate = caTotal > 0 ? ((caVaped / caTotal) * 100).toFixed(1) + "%" : "--";
    const naRate = naTotal > 0 ? ((naVaped / naTotal) * 100).toFixed(1) + "%" : "--";

    const eTime = m.eTimerElapsed !== undefined ? Number(m.eTimerElapsed).toFixed(2) + " s" : "--";
    const stamUsed = m.staminaUsed !== undefined ? Math.round(Number(m.staminaUsed)) + " 点" : "--";
    const stamStatus = m.staminaFeasible === false ? "体力吃紧 ⚠（建议 C1 或跳取消）" : "体力充裕 ✓";

    const metricsGrid = document.getElementById("hutaoMetricsGrid");
    if (metricsGrid) {
      const cards = [
        {
          k: "4层蝶影蒸发重击均伤",
          v: m.umbraCaAvg ? formatInt(m.umbraCaAvg) : "--",
          sub: "启玄 4 层叠满高爆发重击期望"
        },
        {
          k: "常规蒸发重击均伤",
          v: m.nonUmbraCaAvg ? formatInt(m.nonUmbraCaAvg) : "--",
          sub: "非 4 层蝶影状态重击期望"
        },
        {
          k: "重击 / 普攻蒸发率",
          v: caRate + " / " + naRate,
          sub: "重击 " + caVaped + "/" + caTotal + " · 普攻 " + naVaped + "/" + naTotal
        },
        {
          k: "E 轴耗时与体力审计",
          v: eTime + " · " + stamUsed,
          sub: stamStatus
        }
      ];

      metricsGrid.innerHTML = cards.map(function (c) {
        return (
          '<div class="sub-metric-box">' +
            '<div class="sub-metric-k">' + c.k + "</div>" +
            '<div class="sub-metric-v num">' + escapeHtml(c.v) + "</div>" +
            '<div class="sub-metric-sub">' + escapeHtml(c.sub) + "</div>" +
          "</div>"
        );
      }).join("");
    }

    // Cleansing Used
    const cleansing = sim.cleansingUsed || {};
    let totalCleanse = 0;
    const cGrid = document.getElementById("cleansingGrid");
    if (cGrid) {
      cGrid.innerHTML = CHAR_ORDER.map(function (cid) {
        const raw = cleansing[cid];
        const count = typeof raw === "number" ? raw : (raw && typeof raw === "object" ? Number(raw.used ?? raw.count ?? 0) : 0);
        totalCleanse += count;
        return (
          '<div class="cleansing-pill">' +
            '<span class="cleansing-pill-name">' + CHAR_INFO[cid].name + "</span>" +
            '<span class="cleansing-pill-val num">' + count + " 次</span>" +
          "</div>"
        );
      }).join("");
    }
    setText("cleansingTotalTag", "全队合计：" + totalCleanse + " 次");
  }

  function renderActiveBuffs(sim) {
    const listEl = document.getElementById("activeBuffsList");
    const badgeEl = document.getElementById("buffCountBadge");
    if (!listEl) return;

    const buffs = Array.isArray(sim.activeBuffsSummary) ? sim.activeBuffsSummary : [];
    if (badgeEl) badgeEl.textContent = buffs.length + " 项";

    if (!buffs.length) {
      listEl.innerHTML = '<span class="mini-hint">暂无增益明细</span>';
      return;
    }

    listEl.innerHTML = buffs.map(function (b) {
      if (typeof b === "string") {
        const colonIdx = b.indexOf("：");
        if (colonIdx > 0 && colonIdx < 16) {
          return '<div class="buff-tag"><span class="buff-tag-source">' + escapeHtml(b.slice(0, colonIdx)) + "</span><span>" + escapeHtml(b.slice(colonIdx + 1)) + "</span></div>";
        }
        return '<div class="buff-tag">' + escapeHtml(b) + "</div>";
      }
      if (b && typeof b === "object") {
        const src = b.source || "";
        const name = b.name || b.title || "";
        const eff = b.effect || b.detail || b.value || b.desc || "";
        const head = [src, name].filter(Boolean).join(" · ");
        return (
          '<div class="buff-tag">' +
            (head ? '<span class="buff-tag-source">' + escapeHtml(head) + "</span>" : "") +
            "<span>" + escapeHtml(eff) + "</span>" +
          "</div>"
        );
      }
      return "";
    }).join("");
  }

  function renderTeamPanelsTable(sim) {
    const tbody = document.getElementById("teamPanelsBody");
    if (!tbody) return;
    const isFull = state.panelMode === "fullbuff";
    const modeBadge = document.getElementById("teamPanelsModeBadge");
    if (modeBadge) {
      modeBadge.className = "badge " + (isFull ? "badge-pyro" : "badge-neutral");
      modeBadge.textContent = isFull ? "当前：实战满 Buff 面板" : "当前：站街面板";
    }

    function tdStat(actVal, baseVal, isPct) {
      const str = actVal !== null ? (isPct ? formatPanelPct(actVal, 1) : formatInt(actVal)) : "--";
      const boosted = isFull && actVal !== null && baseVal !== null && (actVal - baseVal > 0.05);
      return '<td class="num' + (boosted ? " td-boosted" : "") + '">' + escapeHtml(str) + "</td>";
    }

    tbody.innerHTML = CHAR_ORDER.map(function (cid) {
      const info = CHAR_INFO[cid];
      const pair = getActorPanelPair(cid);
      const p = pair.active || {};
      const b = pair.base || {};

      return (
        "<tr>" +
          '<td><span class="actor-name-tag"><span class="color-dot" style="background:' + info.color + '"></span>' + info.name + "</span></td>" +
          tdStat(extractPanelStat(p, ["hp", "maxHp"]), extractPanelStat(b, ["hp", "maxHp"]), false) +
          tdStat(extractPanelStat(p, ["atk", "atkInE"]), extractPanelStat(b, ["atk", "atkInE"]), false) +
          tdStat(extractPanelStat(p, ["em"]), extractPanelStat(b, ["em"]), false) +
          tdStat(extractPanelStat(p, ["cr"]), extractPanelStat(b, ["cr"]), true) +
          tdStat(extractPanelStat(p, ["cd"]), extractPanelStat(b, ["cd"]), true) +
          tdStat(extractPanelStat(p, ["er"]), extractPanelStat(b, ["er"]), true) +
          tdStat(extractPanelStat(p, ["elemDmg", "pyroDmg", "dmgBonus"]), extractPanelStat(b, ["elemDmg", "pyroDmg", "dmgBonus"]), true) +
        "</tr>"
      );
    }).join("");
  }

  function renderHitsSection(sim) {
    const hits = Array.isArray(sim && sim.hits) ? sim.hits : [];
    setText("hitsCountBadge", hits.length + " 跳");

    const bodyWrap = document.getElementById("hitsBodyWrap");
    const chevron = document.getElementById("hitsChevron");
    const toggleLbl = document.getElementById("hitsToggleLabel");
    const header = document.getElementById("hitsToggleHeader");

    if (bodyWrap) bodyWrap.classList.toggle("hidden", !state.hitsExpanded);
    if (chevron) chevron.classList.toggle("open", state.hitsExpanded);
    if (toggleLbl) toggleLbl.textContent = state.hitsExpanded ? "收起明细" : "点击展开明细";
    if (header) header.setAttribute("aria-expanded", String(state.hitsExpanded));

    if (!state.hitsExpanded) return;

    const filtered = hits.filter(function (h) {
      if (state.hitFilters.actor !== "all" && h.actor !== state.hitFilters.actor) return false;
      if (state.hitFilters.segment !== "all" && h.segment !== state.hitFilters.segment) return false;
      if (state.hitFilters.reaction === "vape" && !isVaporizeReaction(h.reaction)) return false;
      return true;
    });

    setText("hitsFilterSummary", "显示 " + filtered.length + " / " + hits.length + " 条");

    const tbody = document.getElementById("hitsTableBody");
    if (!tbody) return;

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="12" class="empty-cell">当前筛选条件下无伤害记录</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (h) {
      const info = CHAR_INFO[h.actor] || { name: h.actor, color: "#a8a39a" };
      const tNum = Number(h.time);
      const timeStr = (h.time !== undefined && h.time !== null && Number.isFinite(tNum)) ? tNum.toFixed(2) + "s" : "--";
      const isVape = isVaporizeReaction(h.reaction);
      const reactHtml = isVape
        ? '<span class="vape-pill">' + escapeHtml(formatReactionLabel(h.reaction)) + "</span>"
        : '<span class="mini-hint">' + escapeHtml(formatReactionLabel(h.reaction)) + "</span>";
      const elCat = [formatElementLabel(h.element), h.category].filter(Boolean).join(" · ");
      const dmgBonusStr = h.dmgBonus !== undefined && h.dmgBonus !== null ? formatRatioPct(h.dmgBonus, 1) : "--";
      const crCdStr = (h.cr !== undefined && h.cd !== undefined)
        ? (formatRatioPct(h.cr, 0) + " / " + formatRatioPct(h.cd, 0))
        : "--";

      return (
        "<tr>" +
          '<td class="num">' + timeStr + "</td>" +
          '<td><span class="actor-name-tag"><span class="color-dot" style="background:' + info.color + '"></span>' + escapeHtml(info.name) + "</span></td>" +
          "<td>" + escapeHtml(formatSegmentLabel(h.segment)) + "</td>" +
          "<td>" + escapeHtml(h.label || "--") + "</td>" +
          "<td>" + escapeHtml(elCat || "--") + "</td>" +
          "<td>" + reactHtml + "</td>" +
          '<td class="right num"><strong>' + formatInt(h.expectedDmg) + "</strong></td>" +
          '<td class="right num">' + formatInt(h.critDmg) + "</td>" +
          '<td class="right num">' + formatInt(h.nonCritDmg) + "</td>" +
          '<td class="right num">' + dmgBonusStr + "</td>" +
          '<td class="right num">' + crCdStr + "</td>" +
          '<td class="notes-cell">' + escapeHtml(h.notes || "") + "</td>" +
        "</tr>"
      );
    }).join("");
  }

  // --------------------------------------------------------------------------
  // Tab 2: Gold-Budget Optimizer
  // --------------------------------------------------------------------------
  function updateOptimizerEnvMirror() {
    const mirror = document.getElementById("optEnvMirror");
    if (mirror && state.config) {
      const cfg = state.config;
      const tags = [
        "胡桃 " + cfg.hutao.rolls + "词条(" + (cfg.hutao.rollMode === "manual" ? "手动" : "自动") + ")",
        "队友 " + cfg.pingmo.rolls + "/" + cfg.yelan.rolls + "/" + cfg.zhongli.rolls + "词条",
        "怪Lv" + cfg.enemy.level + " · " + Math.round(cfg.enemy.baseRes * 100) + "%抗",
        cfg.rotation.fpsUnlock ? "解帧9s全覆盖" : "60fps严苛轴",
        cfg.rotation.includeQ ? "两轮一Q(0.5×)" : "不含尾刀Q",
        "轴长" + Number(cfg.rotation.duration).toFixed(1) + "s"
      ];
      mirror.innerHTML = tags.map(function (t) {
        return '<span class="badge badge-neutral">' + escapeHtml(t) + "</span>";
      }).join("");
    }

    const maxC = clamp(state.optOptions.maxConstellation, 0, 6);
    const maxRef = clamp(state.optOptions.maxRefinement, 1, 5);
    const maxPossibleGold = 4 * (1 + maxC + maxRef);

    const floorHint = document.getElementById("optFloorHint");
    if (floorHint && state.config) {
      if (state.optOptions.useCurrentAsFloor) {
        const g = getGoldCost(state.config).total;
        floorHint.textContent = "已锁定起点：" + g + " 金（" + formatBuildShortText(state.config) + "）";
      } else {
        floorHint.textContent = "当前从 4 金（全 0+0）自由寻优";
      }
    }

    // Sync target gold bounds, label, presets & selects
    setText("optTargetGoldLabel", "目标总金数预算（4 金 ～ " + maxPossibleGold + " 金）");
    const range = document.getElementById("optTargetGoldRange");
    const inp = document.getElementById("optTargetGoldInput");
    if (range) {
      range.max = String(maxPossibleGold);
      range.value = state.optOptions.targetGold;
    }
    if (inp) {
      inp.max = String(maxPossibleGold);
      inp.value = state.optOptions.targetGold;
    }
    const maxCSel = document.getElementById("optMaxConstSelect");
    if (maxCSel) maxCSel.value = String(maxC);
    const maxRSel = document.getElementById("optMaxRefSelect");
    if (maxRSel) maxRSel.value = String(maxRef);

    document.querySelectorAll("[data-opt-gold]").forEach(function (btn) {
      const g = Number(btn.getAttribute("data-opt-gold"));
      btn.classList.toggle("hidden", g > maxPossibleGold);
      btn.classList.toggle("active", g === Number(state.optOptions.targetGold));
    });
  }

  function runGoldOptimizer() {
    const eng = getEngine();
    if (!eng || typeof eng.optimizeGoldBudget !== "function") {
      setText("optMetaStats", "引擎尚未加载");
      return;
    }

    let maxC = clamp(state.optOptions.maxConstellation, 0, 6);
    let maxRef = clamp(state.optOptions.maxRefinement, 1, 5);

    if (state.optOptions.useCurrentAsFloor) {
      // Ensure caps are at least as high as the locked floor's constellations & 5* refinements
      let raisedCap = false;
      CHAR_ORDER.forEach(function (cid) {
        const cc = state.config[cid];
        if (Number(cc.c) > maxC) {
          maxC = Number(cc.c);
          raisedCap = true;
        }
        const w = findWeapon(cid, cc.weapon);
        if (isFiveStarWeapon(w) && Number(cc.refinement) > maxRef) {
          maxRef = Number(cc.refinement);
          raisedCap = true;
        }
      });
      if (raisedCap) {
        state.optOptions.maxConstellation = maxC;
        state.optOptions.maxRefinement = maxRef;
        showToast("已按当前锁定下限自动放宽命座/精炼上限至 C" + maxC + " / R" + maxRef);
      }
    }

    const maxPossibleGold = 4 * (1 + maxC + maxRef);
    const currentGold = getGoldCost(state.config).total;
    const minAllowed = state.optOptions.useCurrentAsFloor ? currentGold : 4;

    let target = clamp(state.optOptions.targetGold, 4, 48);
    if (target < minAllowed) {
      target = minAllowed;
      state.optOptions.targetGold = target;
    }
    if (target > maxPossibleGold) {
      target = maxPossibleGold;
      state.optOptions.targetGold = target;
      showToast("受限于最高 C" + maxC + " / R" + maxRef + "，目标预算已自动调整为上限 " + maxPossibleGold + " 金");
    }
    updateOptimizerEnvMirror();

    try {
      const t0 = performance.now();
      const res = eng.optimizeGoldBudget(deepClone(state.config), {
        targetGold: target,
        useCurrentAsFloor: !!state.optOptions.useCurrentAsFloor,
        maxConstellation: maxC,
        maxRefinement: maxRef,
        topN: state.optOptions.topN || 10
      });
      const elapsed = res && res.elapsedMs !== undefined ? res.elapsedMs : Math.round(performance.now() - t0);
      state.optResult = Object.assign({}, res, { elapsedMs: elapsed });
      state.optDirty = false;
      state.inspectedGold = target;
      renderOptimizerResults();
    } catch (err) {
      console.error("optimizeGoldBudget failed:", err);
      setText("optMetaStats", "寻优运行异常：" + err.message);
    }
  }

  function renderOptimizerResults() {
    const res = state.optResult;
    if (!res) return;

    const evalTxt = (res.totalEvaluated !== undefined ? "已评估 " + formatInt(res.totalEvaluated) + " 组方案" : "寻优完成") +
      " · 耗时 " + Number(res.elapsedMs || 0).toFixed(0) + " ms";
    setText("optMetaStats", evalTxt);

    const topBuilds = Array.isArray(res.topBuilds) ? res.topBuilds : [];
    const curve = Array.isArray(res.curveByGold) ? res.curveByGold : [];

    // Best Hero Card
    const heroSec = document.getElementById("optBestHero");
    if (heroSec) {
      if (topBuilds.length > 0) {
        const best = topBuilds[0];
        const baseDps = curve.length > 0 ? Number(curve[0].bestDps || 0) : 0;
        const gainVsBase = baseDps > 0 ? ((best.dps - baseDps) / baseDps) * 100 : 0;

        heroSec.classList.remove("hidden");
        setText("optBestGoldBadge", (best.gold || res.targetGold) + " 金最优解");
        setText(
          "optBestGainTag",
          curve.length > 1 && baseDps > 0
            ? ("较 " + curve[0].gold + "金起点提升 +" + gainVsBase.toFixed(1) + "%")
            : "当前起点配置"
        );
        const bestLabelEl = document.getElementById("optBestLabel");
        if (bestLabelEl) {
          bestLabelEl.innerHTML = best.config ? renderBuildChipsHtml(best.config) : escapeHtml(best.label || "--");
        }
        setText("optBestSummary", best.summary || best.label || "");
        setText("optBestDps", formatInt(best.dps));
        setText("optBestTotalDmg", formatWan(best.totalDmg));
        setText("optBestHutaoShare", formatSharePct(best.hutaoShare, 1));
      } else {
        heroSec.classList.add("hidden");
      }
    }

    // SVG Curve Chart
    renderOptimizerCurveSvg(curve, res.targetGold);

    // Top-10 Table
    renderOptimizerTopTable(topBuilds, res.targetGold);

    // Marginal Upgrade Path Table
    renderOptimizerCurveTable(curve, res.targetGold);
  }

  function renderOptimizerCurveSvg(curve, targetGold) {
    const wrap = document.getElementById("optCurveChartWrap");
    if (!wrap) return;

    if (!curve.length) {
      wrap.innerHTML = '<div class="empty-state">当前条件下暂无可绘制的金数成长曲线。</div>';
      return;
    }

    // Enrich with unambiguous deltaDps & deltaPct from consecutive bestDps
    const pts = curve.map(function (row, idx) {
      const prev = idx > 0 ? curve[idx - 1] : null;
      const dps = Number(row.bestDps || 0);
      const deltaDps = prev ? (dps - Number(prev.bestDps || 0)) : 0;
      const deltaPct = prev && Number(prev.bestDps) > 0
        ? (deltaDps / Number(prev.bestDps)) * 100
        : 0;
      return Object.assign({}, row, {
        dps: dps,
        calcDeltaDps: deltaDps,
        calcDeltaPct: deltaPct
      });
    });

    const W = 920;
    const H = 310;
    const padL = 74;
    const padR = 46;
    const padT = 28;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const dpsVals = pts.map(function (p) { return p.dps; });
    const rawMin = Math.min.apply(null, dpsVals);
    const rawMax = Math.max.apply(null, dpsVals);
    const span = Math.max(1000, rawMax - rawMin);
    const yMin = Math.max(0, Math.floor((rawMin - span * 0.14) / 5000) * 5000);
    const yMax = Math.ceil((rawMax + span * 0.12) / 5000) * 5000;
    const ySpan = Math.max(1, yMax - yMin);

    const maxDeltaPct = Math.max(10, Math.max.apply(null, pts.map(function (p) { return p.calcDeltaPct; })));

    function xPos(idx) {
      if (pts.length === 1) return padL + plotW / 2;
      return padL + (idx / (pts.length - 1)) * plotW;
    }

    function yPos(dps) {
      return padT + (1 - (dps - yMin) / ySpan) * plotH;
    }

    // Horizontal Grid Lines (5 ticks)
    let gridHtml = "";
    const tickCount = 4;
    for (let t = 0; t <= tickCount; t++) {
      const frac = t / tickCount;
      const val = yMin + frac * ySpan;
      const y = padT + (1 - frac) * plotH;
      gridHtml +=
        '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="rgba(255,255,255,0.07)" stroke-dasharray="4 4" />' +
        '<text x="' + (padL - 10) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="#8d877e" font-size="11" class="num">' + formatInt(val) + "</text>";
    }

    // Marginal % Gain Background Bars
    const barW = Math.min(26, Math.max(8, (plotW / Math.max(pts.length, 4)) * 0.42));
    const barsHtml = pts.map(function (p, idx) {
      if (idx === 0 || p.calcDeltaPct <= 0) return "";
      const bh = (p.calcDeltaPct / maxDeltaPct) * (plotH * 0.36);
      const bx = xPos(idx) - barW / 2;
      const by = padT + plotH - bh;
      return (
        '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + bh.toFixed(1) +
        '" rx="3" fill="rgba(239, 83, 67, 0.24)" stroke="rgba(255, 128, 112, 0.38)" stroke-width="1">' +
        "<title>" + p.gold + "金单金提升：+" + p.calcDeltaPct.toFixed(1) + "%</title>" +
        "</rect>"
      );
    }).join("");

    // Area + Curve Polyline
    const coords = pts.map(function (p, idx) {
      return { x: xPos(idx), y: yPos(p.dps), p: p };
    });

    const linePath = coords.map(function (c, i) {
      return (i === 0 ? "M" : "L") + c.x.toFixed(1) + " " + c.y.toFixed(1);
    }).join(" ");

    const areaPath =
      linePath +
      " L" + coords[coords.length - 1].x.toFixed(1) + " " + (padT + plotH).toFixed(1) +
      " L" + coords[0].x.toFixed(1) + " " + (padT + plotH).toFixed(1) + " Z";

    // X-axis labels & Nodes
    const labelStep = pts.length > 18 ? 2 : 1;
    const nodesHtml = coords.map(function (c, idx) {
      const isTarget = Number(c.p.gold) === Number(targetGold);
      const isPeakGain = idx > 0 && c.p.calcDeltaPct >= 8;
      const r = isTarget ? 6.5 : (isPeakGain ? 5 : 4);
      const fill = isTarget ? "#ef5343" : "#f7d794";
      const showXLabel = (idx % labelStep === 0) || idx === coords.length - 1 || isTarget;
      const showTopVal = isTarget || idx === 0 || (pts.length <= 12 && idx % 2 === 0);

      return (
        (showXLabel
          ? '<text x="' + c.x.toFixed(1) + '" y="' + (H - 16) + '" text-anchor="middle" fill="' + (isTarget ? "#f7d794" : "#9c968d") + '" font-size="11" font-weight="' + (isTarget ? "700" : "400") + '" class="num">' + c.p.gold + "金</text>"
          : "") +
        (isTarget
          ? '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="12" fill="rgba(239, 83, 67, 0.22)" />'
          : "") +
        '<circle class="chart-node" data-curve-gold="' + c.p.gold + '" cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="#12131c" stroke-width="2">' +
          "<title>" + escapeHtml(c.p.gold + "金 · DPS " + formatInt(c.p.dps) + (idx > 0 ? (" (+" + c.p.calcDeltaPct.toFixed(1) + "%)") : "") + "\n" + (c.p.upgradeFromPrev || c.p.bestLabel || "")) + "</title>" +
        "</circle>" +
        (showTopVal
          ? '<text x="' + c.x.toFixed(1) + '" y="' + (c.y - 12).toFixed(1) + '" text-anchor="middle" fill="' + (isTarget ? "#ffb29f" : "#d8d1c5") + '" font-size="10.5" font-weight="' + (isTarget ? "700" : "600") + '" class="num">' + formatWan(c.p.dps) + "</text>"
          : "")
      );
    }).join("");

    wrap.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="金数最优 DPS 成长曲线">' +
        "<defs>" +
          '<linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#e6bc6e" stop-opacity="0.34" />' +
            '<stop offset="100%" stop-color="#e6bc6e" stop-opacity="0.01" />' +
          "</linearGradient>" +
        "</defs>" +
        gridHtml +
        '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="rgba(230,188,110,0.28)" />' +
        barsHtml +
        '<path d="' + areaPath + '" fill="url(#goldAreaGrad)" />' +
        '<path d="' + linePath + '" fill="none" stroke="#f3ce83" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />' +
        nodesHtml +
      "</svg>";

    // Bind hover / click inspect
    wrap.querySelectorAll("[data-curve-gold]").forEach(function (node) {
      const g = Number(node.getAttribute("data-curve-gold"));
      node.addEventListener("mouseenter", function () { updateChartInspectBar(pts, g); });
      node.addEventListener("click", function () { updateChartInspectBar(pts, g); });
    });

    const initGold = pts.some(function (p) { return Number(p.gold) === Number(state.inspectedGold); })
      ? state.inspectedGold
      : pts[pts.length - 1].gold;
    updateChartInspectBar(pts, initGold);
  }

  function updateChartInspectBar(pts, gold) {
    const bar = document.getElementById("optChartTooltipBar");
    if (!bar) return;
    const idx = pts.findIndex(function (p) { return Number(p.gold) === Number(gold); });
    if (idx < 0) return;
    const p = pts[idx];
    state.inspectedGold = p.gold;

    const deltaHtml = idx > 0
      ? (' · 较上金 <strong class="num">+' + formatInt(p.calcDeltaDps) + " DPS (+" + p.calcDeltaPct.toFixed(1) + "%)</strong>")
      : " · 起点基准";
    const upgHtml = p.upgradeFromPrev ? (" · 升级项：<strong>" + escapeHtml(p.upgradeFromPrev) + "</strong>") : "";
    const buildTxt = p.bestConfig ? formatBuildShortText(p.bestConfig) : (p.bestLabel || "--");

    bar.innerHTML =
      "<div>" +
        '<span class="badge badge-gold num">' + p.gold + " 金</span> " +
        "<strong>" + escapeHtml(buildTxt) + "</strong> · " +
        '最优 DPS <strong class="num">' + formatInt(p.dps) + "</strong>" +
        deltaHtml +
        upgHtml +
      "</div>" +
      (p.bestConfig
        ? '<button type="button" class="btn-load" data-load-curve-gold="' + p.gold + '">载入此 ' + p.gold + " 金配置</button>"
        : "");
  }

  function renderOptimizerTopTable(topBuilds, targetGold) {
    const titleSuffix = topBuilds.length >= 10
      ? ("Top-" + topBuilds.length + " 推荐配置排行")
      : ("推荐配置排行（共 " + topBuilds.length + " 组）");
    setText("optTopTableTitle", "目标预算 " + targetGold + " 金 " + titleSuffix);
    const tbody = document.getElementById("optTopBuildsBody");
    if (!tbody) return;

    if (!topBuilds.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">当前预算与限制下未找到可行配置（请调高目标金数或放宽命座上限）</td></tr>';
      return;
    }

    const bestDps = Number(topBuilds[0].dps || 1);

    tbody.innerHTML = topBuilds.map(function (b, idx) {
      const rank = b.rank || (idx + 1);
      const rankCls = rank <= 3 ? (" rank-" + rank) : "";
      const gapPct = bestDps > 0 ? ((Number(b.dps || 0) - bestDps) / bestDps) * 100 : 0;
      const gapStr = idx === 0 ? "最优基准" : (gapPct.toFixed(2) + "%");
      const sharePct = formatSharePct(b.hutaoShare, 1);
      const chipsHtml = b.config ? renderBuildChipsHtml(b.config) : escapeHtml(b.label || "--");

      return (
        '<tr class="' + (idx === 0 ? "row-highlight" : "") + '">' +
          '<td><span class="rank-badge num' + rankCls + '">' + rank + "</span></td>" +
          "<td>" + chipsHtml + "</td>" +
          '<td class="right num"><strong>' + formatInt(b.dps) + "</strong></td>" +
          '<td class="right num">' + formatWan(b.totalDmg) + "</td>" +
          '<td class="right num">' + (idx === 0 ? '<span class="gold-text">' + gapStr + "</span>" : gapStr) + "</td>" +
          '<td class="right num">' + sharePct + "</td>" +
          '<td class="notes-cell">' + escapeHtml(b.summary || b.label || "") + "</td>" +
          '<td class="center"><button type="button" class="btn-load" data-load-top-idx="' + idx + '">一键载入查看明细</button></td>' +
        "</tr>"
      );
    }).join("");
  }

  function renderOptimizerCurveTable(curve, targetGold) {
    const tbody = document.getElementById("optCurveTableBody");
    if (!tbody) return;

    if (!curve.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">暂无逐金升级路径数据</td></tr>';
      return;
    }

    const rows = curve.map(function (row, idx) {
      const prev = idx > 0 ? curve[idx - 1] : null;
      const dps = Number(row.bestDps || 0);
      const deltaDps = prev ? (dps - Number(prev.bestDps || 0)) : 0;
      const deltaPct = prev && Number(prev.bestDps) > 0 ? (deltaDps / Number(prev.bestDps)) * 100 : 0;
      return Object.assign({}, row, { dps: dps, calcDeltaDps: deltaDps, calcDeltaPct: deltaPct, idx: idx });
    });

    const maxPct = Math.max(8, Math.max.apply(null, rows.map(function (r) { return r.calcDeltaPct; })));

    tbody.innerHTML = rows.map(function (r) {
      const isTarget = Number(r.gold) === Number(targetGold);
      const barPct = r.idx > 0 ? clamp((r.calcDeltaPct / maxPct) * 100, 0, 100) : 0;
      const isHighGain = r.calcDeltaPct >= 8;
      const chipsHtml = r.bestConfig ? renderBuildChipsHtml(r.bestConfig) : escapeHtml(r.bestLabel || "--");

      return (
        '<tr class="' + (isTarget ? "row-highlight" : "") + '">' +
          '<td class="num"><span class="badge ' + (isTarget ? "badge-gold" : "badge-neutral") + '">' + r.gold + " 金</span></td>" +
          "<td>" + chipsHtml + "</td>" +
          "<td>" + escapeHtml(r.idx === 0 ? "起点配置" : (r.upgradeFromPrev || "--")) + "</td>" +
          '<td class="right num"><strong>' + formatInt(r.dps) + "</strong></td>" +
          '<td class="right num">' + (r.idx === 0 ? "—" : ("+" + formatInt(r.calcDeltaDps))) + "</td>" +
          '<td class="right num">' +
            (r.idx === 0
              ? "—"
              : ('<div class="gain-bar-cell">' +
                  '<div class="gain-mini-track"><div class="gain-mini-fill' + (isHighGain ? " high" : "") + '" style="width:' + barPct.toFixed(1) + '%"></div></div>' +
                  '<strong class="' + (isHighGain ? "gold-text" : "") + '">+' + r.calcDeltaPct.toFixed(1) + "%</strong>" +
                "</div>")) +
          "</td>" +
          '<td class="center">' +
            (r.bestConfig
              ? '<button type="button" class="btn-load" data-load-curve-gold="' + r.gold + '">载入</button>'
              : "—") +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  // --------------------------------------------------------------------------
  // Load Config into Tab 1 (from Optimizer or Presets)
  // --------------------------------------------------------------------------
  function loadConfigIntoCalculator(newCfg, toastLabel) {
    if (!newCfg) return;
    // Merge cleanly preserving non-overridden fields if partial
    const merged = ensureConfigShape(deepClone(newCfg));
    state.config = merged;
    recomputeAndRender();
    switchTab("calc");
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("已载入配置：" + (toastLabel || formatBuildShortText(merged)));
  }

  function applyQuickPreset(presetId) {
    const cfg = deepClone(state.config);
    if (presetId === "default") {
      state.config = getDefaultConfigSafe();
      recomputeAndRender();
      showToast("已恢复默认配置");
      return;
    }

    if (presetId === "f2p4") {
      CHAR_ORDER.forEach(function (cid) {
        const w0 = getWeaponsMeta(cid).find(function (w) { return !isFiveStarWeapon(w); }) || getWeaponsMeta(cid)[0];
        cfg[cid].c = 0;
        if (w0) {
          cfg[cid].weapon = w0.id;
          cfg[cid].refinement = getDefaultRefinement(w0);
        }
      });
      state.config = cfg;
      recomputeAndRender();
      showToast("已切换至 4金 全0+0 平民配置");
      return;
    }

    if (presetId === "mid12") {
      // 12金主流: 胡1+1(3) + 萍2+1(4) + 夜1+1(3) + 钟0+1(2) = 12金
      const cPlan = { hutao: 1, pingmo: 2, yelan: 1, zhongli: 0 };
      CHAR_ORDER.forEach(function (cid) {
        const w1 = getWeaponsMeta(cid).find(function (w) { return isFiveStarWeapon(w); }) || getWeaponsMeta(cid)[0];
        cfg[cid].c = cPlan[cid];
        if (w1) {
          cfg[cid].weapon = w1.id;
          cfg[cid].refinement = 1;
        }
      });
      state.config = cfg;
      recomputeAndRender();
      showToast("已切换至 12金 主流配置");
      return;
    }

    if (presetId === "max32") {
      CHAR_ORDER.forEach(function (cid) {
        const w1 = getWeaponsMeta(cid).find(function (w) { return isFiveStarWeapon(w); }) || getWeaponsMeta(cid)[0];
        cfg[cid].c = 6;
        if (w1) {
          cfg[cid].weapon = w1.id;
          cfg[cid].refinement = 1;
        }
      });
      state.config = cfg;
      recomputeAndRender();
      showToast("已切换至 32金 满命精1配置");
      return;
    }

    if (presetId === "max48") {
      CHAR_ORDER.forEach(function (cid) {
        const w1 = getWeaponsMeta(cid).find(function (w) { return isFiveStarWeapon(w); }) || getWeaponsMeta(cid)[0];
        cfg[cid].c = 6;
        if (w1) {
          cfg[cid].weapon = w1.id;
          cfg[cid].refinement = 5;
        }
      });
      state.config = cfg;
      recomputeAndRender();
      showToast("已切换至 48金 满命满精配置");
    }
  }

  // --------------------------------------------------------------------------
  // Core Simulation Cycle
  // --------------------------------------------------------------------------
  function recomputeAndRender(skipRebuildCards) {
    state.optDirty = true;
    const eng = getEngine();
    if (eng && typeof eng.simulate === "function") {
      try {
        state.simResult = eng.simulate(deepClone(state.config));
        hideStatusBanner();
      } catch (err) {
        console.error("simulate() error:", err);
        showStatusBanner("计算引擎模拟异常：" + err.message, false);
      }
    } else {
      state.simResult = null;
    }

    if (!skipRebuildCards) {
      renderCharacterCards();
    } else {
      updateCardMiniStatsInPlace();
    }
    syncConfigControls();
    renderDashboard();
  }

  function updateCardMiniStatsInPlace() {
    CHAR_ORDER.forEach(function (cid) {
      const box = document.getElementById("miniStats_" + cid);
      if (!box) return;
      box.innerHTML = buildCharPanelBlockInnerHtml(cid);
    });
  }

  function showStatusBanner(msg, isInfo) {
    const el = document.getElementById("engineStatusBanner");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    el.classList.toggle("info", !!isInfo);
  }

  function hideStatusBanner() {
    const el = document.getElementById("engineStatusBanner");
    if (!el) return;
    el.classList.add("hidden");
  }

  // --------------------------------------------------------------------------
  // Tab Switching
  // --------------------------------------------------------------------------
  function switchTab(tabName) {
    state.activeTab = tabName;
    const isCalc = tabName === "calc";
    document.getElementById("tabBtnCalc").classList.toggle("active", isCalc);
    document.getElementById("tabBtnCalc").setAttribute("aria-selected", String(isCalc));
    document.getElementById("tabBtnOpt").classList.toggle("active", !isCalc);
    document.getElementById("tabBtnOpt").setAttribute("aria-selected", String(!isCalc));

    document.getElementById("panelCalc").classList.toggle("active", isCalc);
    document.getElementById("panelOptimizer").classList.toggle("active", !isCalc);

    if (!isCalc && state.engineReady && (state.optDirty || !state.optResult)) {
      runGoldOptimizer();
    }
  }

  // --------------------------------------------------------------------------
  // Event Wiring
  // --------------------------------------------------------------------------
  function bindEvents() {
    // Tab navigation
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    // Reset Default
    const btnReset = document.getElementById("btnResetDefault");
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        applyQuickPreset("default");
      });
    }

    // Panel Mode Toggle (站街面板 / 实战满 Buff 面板)
    const btnPanelBase = document.getElementById("btn-panel-base");
    const btnPanelFull = document.getElementById("btn-panel-fullbuff");
    if (btnPanelBase) {
      btnPanelBase.addEventListener("click", function () { setPanelMode("base"); });
    }
    if (btnPanelFull) {
      btnPanelFull.addEventListener("click", function () { setPanelMode("fullbuff"); });
    }

    // Quick Presets
    document.querySelectorAll("[data-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyQuickPreset(btn.getAttribute("data-preset"));
      });
    });

    // Character Grid delegated clicks & slider inputs
    const charGrid = document.getElementById("characterGrid");
    if (charGrid) {
      charGrid.addEventListener("click", function (e) {
        const target = e.target.closest("[data-action]");
        if (!target) return;
        const action = target.getAttribute("data-action");
        const cid = target.getAttribute("data-char");
        if (!cid || !state.config[cid]) return;

        if (action === "set-const") {
          state.config[cid].c = clamp(target.getAttribute("data-c"), 0, 6);
          recomputeAndRender();
        } else if (action === "set-weapon") {
          const newWId = target.getAttribute("data-weapon");
          if (state.config[cid].weapon !== newWId) {
            state.config[cid].weapon = newWId;
            state.config[cid].refinement = getDefaultRefinement(findWeapon(cid, newWId));
            recomputeAndRender();
          }
        } else if (action === "set-refinement") {
          state.config[cid].refinement = clamp(target.getAttribute("data-ref"), 1, 5);
          recomputeAndRender();
        }
      });

      charGrid.addEventListener("input", function (e) {
        const target = e.target;
        if (target && target.getAttribute("data-action") === "set-teammate-rolls") {
          const cid = target.getAttribute("data-char");
          const val = clamp(target.value, 12, 40);
          state.config[cid].rolls = val;
          const lbl = document.getElementById("rollsVal_" + cid);
          if (lbl) lbl.textContent = val + " 词条";
          recomputeAndRender(true);
        }
      });

      charGrid.addEventListener("change", function (e) {
        const target = e.target;
        if (target && target.getAttribute("data-action") === "set-teammate-rolls") {
          recomputeAndRender(false);
        }
      });
    }

    // Hu Tao Sands Toggle
    const sandsWrap = document.getElementById("htSandsToggle");
    if (sandsWrap) {
      sandsWrap.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-sands]");
        if (!btn) return;
        state.config.hutao.sands = btn.getAttribute("data-sands");
        recomputeAndRender();
      });
    }

    // Hu Tao Rolls Slider + Input + Mini Presets
    function setHutaoRolls(val) {
      state.config.hutao.rolls = clamp(val, 12, 48);
      recomputeAndRender();
    }

    const htRollsRange = document.getElementById("htRollsRange");
    const htRollsInput = document.getElementById("htRollsInput");
    if (htRollsRange) {
      htRollsRange.addEventListener("input", function () { setHutaoRolls(htRollsRange.value); });
    }
    if (htRollsInput) {
      htRollsInput.addEventListener("change", function () { setHutaoRolls(htRollsInput.value); });
    }
    document.querySelectorAll("[data-ht-rolls]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setHutaoRolls(btn.getAttribute("data-ht-rolls"));
      });
    });

    // Hu Tao Roll Mode Toggle
    const modeWrap = document.getElementById("htRollModeToggle");
    if (modeWrap) {
      modeWrap.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-roll-mode]");
        if (!btn) return;
        const mode = btn.getAttribute("data-roll-mode");
        if (mode === "manual" && state.config.hutao.rollMode !== "manual") {
          copyOptimalRollsToManual(false);
        }
        state.config.hutao.rollMode = mode;
        recomputeAndRender();
      });
    }

    function copyOptimalRollsToManual(switchMode) {
      const optRolls = state.simResult && state.simResult.hutaoMetrics && state.simResult.hutaoMetrics.optimalRollsUsed;
      if (optRolls && typeof optRolls === "object") {
        MANUAL_ROLL_KEYS.forEach(function (item) {
          if (optRolls[item.key] !== undefined) {
            state.config.hutao.manualRolls[item.key] = Math.max(0, Math.round(Number(optRolls[item.key]) || 0));
          }
        });
      }
      if (switchMode) {
        state.config.hutao.rollMode = "manual";
      }
    }

    const btnCopyAuto = document.getElementById("btnCopyAutoToManual");
    if (btnCopyAuto) {
      btnCopyAuto.addEventListener("click", function () {
        copyOptimalRollsToManual(true);
        recomputeAndRender();
        showToast("已将当前最优分配复制至手动词条");
      });
    }

    const btnFillOpt = document.getElementById("btnFillOptimalManual");
    if (btnFillOpt) {
      btnFillOpt.addEventListener("click", function () {
        // Temporarily simulate auto mode to obtain optimal rolls for current total rolls
        const eng = getEngine();
        if (eng && typeof eng.simulate === "function") {
          const probe = deepClone(state.config);
          probe.hutao.rollMode = "auto";
          try {
            const probeRes = eng.simulate(probe);
            const optR = probeRes && probeRes.hutaoMetrics && probeRes.hutaoMetrics.optimalRollsUsed;
            if (optR) {
              MANUAL_ROLL_KEYS.forEach(function (item) {
                state.config.hutao.manualRolls[item.key] = Math.max(0, Math.round(Number(optR[item.key]) || 0));
              });
              recomputeAndRender();
              showToast("已按当前 " + state.config.hutao.rolls + " 词条最优解填充");
              return;
            }
          } catch (e) {
            console.warn(e);
          }
        }
        copyOptimalRollsToManual(false);
        recomputeAndRender();
      });
    }

    // Manual Rolls Steppers & Direct Inputs
    document.querySelectorAll(".roll-stepper").forEach(function (stepper) {
      const stat = stepper.getAttribute("data-stat");
      const inp = stepper.querySelector('input[type="number"]');
      stepper.querySelectorAll(".step-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const delta = Number(btn.getAttribute("data-delta")) || 0;
          const next = clamp((Number(state.config.hutao.manualRolls[stat]) || 0) + delta, 0, 35);
          state.config.hutao.manualRolls[stat] = next;
          recomputeAndRender();
        });
      });
      if (inp) {
        inp.addEventListener("change", function () {
          state.config.hutao.manualRolls[stat] = clamp(inp.value, 0, 35);
          recomputeAndRender();
        });
      }
    });

    // Rotation Switches
    const tFps = document.getElementById("toggleFpsUnlock");
    if (tFps) {
      tFps.addEventListener("change", function () {
        state.config.rotation.fpsUnlock = tFps.checked;
        recomputeAndRender();
      });
    }
    const tQ = document.getElementById("toggleIncludeQ");
    if (tQ) {
      tQ.addEventListener("change", function () {
        state.config.rotation.includeQ = tQ.checked;
        recomputeAndRender();
      });
    }
    const tStele = document.getElementById("toggleSteleHits");
    if (tStele) {
      tStele.addEventListener("change", function () {
        state.config.rotation.steleHitsBoss = tStele.checked;
        recomputeAndRender();
      });
    }

    // Rotation Duration
    function setRotDuration(v) {
      state.config.rotation.duration = clamp(v, 14, 30);
      recomputeAndRender();
    }
    const rotRange = document.getElementById("rotDurationRange");
    const rotInput = document.getElementById("rotDurationInput");
    if (rotRange) rotRange.addEventListener("input", function () { setRotDuration(rotRange.value); });
    if (rotInput) rotInput.addEventListener("change", function () { setRotDuration(rotInput.value); });

    // Enemy Level
    function setEnemyLevel(v) {
      state.config.enemy.level = Math.round(clamp(v, 90, 120));
      recomputeAndRender();
    }
    const lvlRange = document.getElementById("enemyLevelRange");
    const lvlInput = document.getElementById("enemyLevelInput");
    if (lvlRange) lvlRange.addEventListener("input", function () { setEnemyLevel(lvlRange.value); });
    if (lvlInput) lvlInput.addEventListener("change", function () { setEnemyLevel(lvlInput.value); });
    document.querySelectorAll("[data-enemy-lvl]").forEach(function (btn) {
      btn.addEventListener("click", function () { setEnemyLevel(btn.getAttribute("data-enemy-lvl")); });
    });

    // Enemy Base RES (%)
    function setEnemyResPct(pct) {
      state.config.enemy.baseRes = clamp(pct, -50, 90) / 100;
      recomputeAndRender();
    }
    const resRange = document.getElementById("enemyResRange");
    const resInput = document.getElementById("enemyResInput");
    if (resRange) resRange.addEventListener("input", function () { setEnemyResPct(resRange.value); });
    if (resInput) resInput.addEventListener("change", function () { setEnemyResPct(resInput.value); });
    document.querySelectorAll("[data-enemy-res]").forEach(function (btn) {
      btn.addEventListener("click", function () { setEnemyResPct(btn.getAttribute("data-enemy-res")); });
    });

    // Collapsible Hits Log
    const hitsHeader = document.getElementById("hitsToggleHeader");
    if (hitsHeader) {
      function toggleHits() {
        state.hitsExpanded = !state.hitsExpanded;
        renderHitsSection(state.simResult);
      }
      hitsHeader.addEventListener("click", toggleHits);
      hitsHeader.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleHits();
        }
      });
    }

    // Hits Filters
    const fActor = document.getElementById("filterHitActor");
    const fSeg = document.getElementById("filterHitSegment");
    const fReact = document.getElementById("filterHitReaction");
    if (fActor) {
      fActor.addEventListener("change", function () {
        state.hitFilters.actor = fActor.value;
        renderHitsSection(state.simResult);
      });
    }
    if (fSeg) {
      fSeg.addEventListener("change", function () {
        state.hitFilters.segment = fSeg.value;
        renderHitsSection(state.simResult);
      });
    }
    if (fReact) {
      fReact.addEventListener("change", function () {
        state.hitFilters.reaction = fReact.value;
        renderHitsSection(state.simResult);
      });
    }

    // ---- Tab 2: Optimizer Controls ----
    function setOptTargetGold(g, autoRun) {
      const maxG = 4 * (1 + clamp(state.optOptions.maxConstellation, 0, 6) + clamp(state.optOptions.maxRefinement, 1, 5));
      state.optOptions.targetGold = Math.round(clamp(g, 4, maxG));
      updateOptimizerEnvMirror();
      if (autoRun) runGoldOptimizer();
    }

    const optRange = document.getElementById("optTargetGoldRange");
    const optInput = document.getElementById("optTargetGoldInput");
    if (optRange) {
      optRange.addEventListener("input", function () {
        setOptTargetGold(optRange.value, false);
      });
      optRange.addEventListener("change", function () {
        setOptTargetGold(optRange.value, true);
      });
    }
    if (optInput) {
      optInput.addEventListener("change", function () {
        setOptTargetGold(optInput.value, true);
      });
    }
    document.querySelectorAll("[data-opt-gold]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setOptTargetGold(btn.getAttribute("data-opt-gold"), true);
      });
    });

    const optMaxConst = document.getElementById("optMaxConstSelect");
    if (optMaxConst) {
      optMaxConst.addEventListener("change", function () {
        state.optOptions.maxConstellation = clamp(optMaxConst.value, 0, 6);
        runGoldOptimizer();
      });
    }

    const optMaxRef = document.getElementById("optMaxRefSelect");
    if (optMaxRef) {
      optMaxRef.addEventListener("change", function () {
        state.optOptions.maxRefinement = clamp(optMaxRef.value, 1, 5);
        runGoldOptimizer();
      });
    }

    const optFloor = document.getElementById("optUseFloorToggle");
    if (optFloor) {
      optFloor.addEventListener("change", function () {
        state.optOptions.useCurrentAsFloor = optFloor.checked;
        updateOptimizerEnvMirror();
        runGoldOptimizer();
      });
    }

    const btnRunOpt = document.getElementById("btnRunOptimizer");
    if (btnRunOpt) {
      btnRunOpt.addEventListener("click", function () {
        runGoldOptimizer();
      });
    }

    const btnLoadBest = document.getElementById("btnLoadBestBuild");
    if (btnLoadBest) {
      btnLoadBest.addEventListener("click", function () {
        if (state.optResult && state.optResult.topBuilds && state.optResult.topBuilds[0]) {
          const b = state.optResult.topBuilds[0];
          loadConfigIntoCalculator(b.config, b.gold + "金最优解：" + formatBuildShortText(b.config));
        }
      });
    }

    // Delegated "Load Config" buttons in Tab 2 (Top-10 table, Curve table, Chart Inspect bar)
    const panelOpt = document.getElementById("panelOptimizer");
    if (panelOpt) {
      panelOpt.addEventListener("click", function (e) {
        const topBtn = e.target.closest("[data-load-top-idx]");
        if (topBtn && state.optResult && Array.isArray(state.optResult.topBuilds)) {
          const idx = Number(topBtn.getAttribute("data-load-top-idx"));
          const build = state.optResult.topBuilds[idx];
          if (build && build.config) {
            loadConfigIntoCalculator(build.config, "#" + (build.rank || (idx + 1)) + " " + formatBuildShortText(build.config));
          }
          return;
        }

        const curveBtn = e.target.closest("[data-load-curve-gold]");
        if (curveBtn && state.optResult && Array.isArray(state.optResult.curveByGold)) {
          const g = Number(curveBtn.getAttribute("data-load-curve-gold"));
          const row = state.optResult.curveByGold.find(function (r) { return Number(r.gold) === g; });
          if (row && row.bestConfig) {
            loadConfigIntoCalculator(row.bestConfig, g + "金最优：" + formatBuildShortText(row.bestConfig));
          }
        }
      });
    }
  }

  // --------------------------------------------------------------------------
  // Bootstrap
  // --------------------------------------------------------------------------
  function init() {
    const eng = getEngine();
    state.engineReady = !!(eng && typeof eng.simulate === "function");
    state.config = getDefaultConfigSafe();

    bindEvents();

    if (!state.engineReady) {
      showStatusBanner(
        "提示：未检测到计算引擎（data.js / engine.js）。请确认两者与 index.html 位于同一目录，待引擎就绪后刷新页面即可实时计算。",
        true
      );
      renderCharacterCards();
      syncConfigControls();
    } else {
      recomputeAndRender();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
