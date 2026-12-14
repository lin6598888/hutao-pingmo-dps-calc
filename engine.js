/**
 * engine.js — Genshin Impact v7.3.50 (Qixuan Accord) Calculation & Gold-Budget Optimizer
 * Team: Hu Tao / Pingmo / Yelan / Zhongli
 *
 * Exposes window.DPS_ENGINE (and module.exports for Node parity tests):
 *   - WEAPONS_META
 *   - CONSTELLATION_META
 *   - getDefaultConfig()
 *   - calcGoldCost(config)
 *   - simulate(config)
 *   - optimizeGoldBudget(config, options)
 */
(function (root) {
  "use strict";

  var DATA = root.GENSHIN_DATA || (typeof require === "function" ? require("./data.js") : null);
  if (!DATA) {
    throw new Error("engine.js requires window.GENSHIN_DATA (load data.js before engine.js)");
  }

  var ACTORS = ["hutao", "pingmo", "yelan", "zhongli"];

  // -------------------------------------------------------------------------
  // Public Metadata Contracts
  // -------------------------------------------------------------------------

  function buildWeaponsMeta() {
    var out = {};
    for (var i = 0; i < ACTORS.length; i++) {
      var a = ACTORS[i];
      var wMap = DATA.weapons[a];
      var list = [];
      var keys = Object.keys(wMap);
      for (var k = 0; k < keys.length; k++) {
        var w = wMap[keys[k]];
        list.push({
          id: w.id,
          weaponId: w.weaponId,
          name: w.name,
          shortName: w.shortName || w.name,
          gold: w.gold,
          rarity: w.rarity,
          isFiveStar: Boolean(w.isFiveStar),
          defaultRefinement: w.defaultRefinement || (w.isFiveStar ? 1 : 5),
          brief: w.brief,
          refinementBriefs: w.refinementBriefs ? w.refinementBriefs.slice() : []
        });
      }
      out[a] = list;
    }
    return out;
  }

  function buildConstellationMeta() {
    var out = {};
    for (var i = 0; i < ACTORS.length; i++) {
      var a = ACTORS[i];
      var cMap = DATA.characters[a].constellations;
      var list = [];
      for (var c = 1; c <= 6; c++) {
        list.push({ c: c, name: cMap[c].name, brief: cMap[c].brief });
      }
      out[a] = list;
    }
    return out;
  }

  var WEAPONS_META = buildWeaponsMeta();
  var CONSTELLATION_META = buildConstellationMeta();

  function resolveRefinement(actor, ac) {
    var w = ac && DATA.weapons[actor][ac.weapon];
    var defRef = w ? (w.defaultRefinement || (w.isFiveStar ? 1 : 5)) : 1;
    if (!ac || ac.refinement == null) return defRef;
    return clamp(ac.refinement | 0, 1, 5);
  }

  function getWeaponPassive(actor, weaponId, refinement) {
    var w = DATA.weapons[actor][weaponId];
    if (!w) return {};
    var r = clamp(refinement != null ? (refinement | 0) : (w.defaultRefinement || (w.isFiveStar ? 1 : 5)), 1, 5);
    if (w.refinements && w.refinements[r]) return w.refinements[r];
    return w.passive || {};
  }

  function getDefaultConfig() {
    return {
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
  }

  function cloneConfig(cfg) {
    return {
      hutao: {
        c: clamp(cfg.hutao.c | 0, 0, 6),
        weapon: cfg.hutao.weapon,
        refinement: resolveRefinement("hutao", cfg.hutao),
        sands: cfg.hutao.sands || "auto",
        rolls: cfg.hutao.rolls != null ? Number(cfg.hutao.rolls) : 36,
        rollMode: cfg.hutao.rollMode || "auto",
        manualRolls: Object.assign({ cr: 12, cd: 14, em: 4, hp_pct: 6, atk_pct: 0 }, cfg.hutao.manualRolls || {})
      },
      pingmo: { c: clamp(cfg.pingmo.c | 0, 0, 6), weapon: cfg.pingmo.weapon, refinement: resolveRefinement("pingmo", cfg.pingmo), rolls: cfg.pingmo.rolls != null ? Number(cfg.pingmo.rolls) : 28 },
      yelan: { c: clamp(cfg.yelan.c | 0, 0, 6), weapon: cfg.yelan.weapon, refinement: resolveRefinement("yelan", cfg.yelan), rolls: cfg.yelan.rolls != null ? Number(cfg.yelan.rolls) : 28 },
      zhongli: { c: clamp(cfg.zhongli.c | 0, 0, 6), weapon: cfg.zhongli.weapon, refinement: resolveRefinement("zhongli", cfg.zhongli), rolls: cfg.zhongli.rolls != null ? Number(cfg.zhongli.rolls) : 28 },
      enemy: {
        level: cfg.enemy && cfg.enemy.level != null ? Number(cfg.enemy.level) : 110,
        baseRes: cfg.enemy && cfg.enemy.baseRes != null ? Number(cfg.enemy.baseRes) : 0.10
      },
      rotation: {
        fpsUnlock: cfg.rotation && cfg.rotation.fpsUnlock !== undefined ? Boolean(cfg.rotation.fpsUnlock) : true,
        includeQ: cfg.rotation && cfg.rotation.includeQ !== undefined ? Boolean(cfg.rotation.includeQ) : true,
        steleHitsBoss: cfg.rotation && cfg.rotation.steleHitsBoss !== undefined ? Boolean(cfg.rotation.steleHitsBoss) : true,
        duration: cfg.rotation && cfg.rotation.duration != null ? Number(cfg.rotation.duration) : 19.0
      }
    };
  }

  function calcGoldCost(config) {
    var breakdown = {};
    var total = 0;
    for (var i = 0; i < ACTORS.length; i++) {
      var a = ACTORS[i];
      var ac = config[a];
      var w = DATA.weapons[a][ac.weapon];
      if (!w) {
        throw new Error("Unknown weapon " + ac.weapon + " for " + a);
      }
      var ref = resolveRefinement(a, ac);
      var weaponGold = w.isFiveStar ? ref : 0;
      var cost = 1 + clamp(ac.c | 0, 0, 6) + weaponGold;
      breakdown[a] = cost;
      total += cost;
    }
    return { total: total, breakdown: breakdown };
  }

  // -------------------------------------------------------------------------
  // Low-Level Math & Damage Formula Helpers
  // -------------------------------------------------------------------------

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function computeDefMult(charLv, enemyLv, defRed, defIgn) {
    var effRed = clamp(defRed, 0.0, DATA.combatConstants.maxDefReduction);
    var effIgn = clamp(defIgn, 0.0, 1.0);
    var num = charLv + 100.0;
    return num / (num + (enemyLv + 100.0) * (1.0 - effRed) * (1.0 - effIgn));
  }

  function computeResMult(baseRes, resShred) {
    var eff = baseRes - resShred;
    if (eff < 0.0) return 1.0 - eff * 0.5;
    if (eff < 0.75) return 1.0 - eff;
    return 1.0 / (4.0 * eff + 1.0);
  }

  function computeReactionMult(reaction, em, reactionDmgBonus) {
    if (!reaction || reaction === "none") return 1.0;
    var base = DATA.combatConstants.ampBaseMult[reaction] || 1.0;
    var ampBonus = em > 0.0 ? (2.78 * em) / (em + 1400.0) : 0.0;
    return base * (1.0 + ampBonus + (reactionDmgBonus || 0.0));
  }

  function computeHutaoEAtk(totalHp, baseAtk, ratio) {
    var raw = totalHp * ratio;
    var cap = baseAtk * DATA.characters.hutao.talents.e.hpToAtkCapRatio;
    return raw > cap ? { atk: cap, capped: true } : { atk: raw, capped: false };
  }

  function getHutaoC6Weight(dur) {
    if (dur >= DATA.characters.hutao.constellations[6].cd - 1e-6) return 1.0;
    return 1.0 / Math.ceil(DATA.characters.hutao.constellations[6].cd / Math.max(1.0, dur));
  }

  // -------------------------------------------------------------------------
  // Exact Aura & ICD Simulator
  // -------------------------------------------------------------------------

  function createIcdTracker() {
    var state = Object.create(null);
    return {
      checkAndAdvance: function (group, time) {
        if (!group) return true;
        var entry = state[group];
        if (!entry) {
          state[group] = { t0: time, count: 0 };
          return true;
        }
        if (time - entry.t0 >= 2.5 - 1e-9) {
          entry.t0 = time;
          entry.count = 0;
          return true;
        }
        entry.count += 1;
        return (entry.count % 3) === 0;
      }
    };
  }

  function createAuraSimulator() {
    var elem = null;
    var units = 0.0;
    var lastT = 0.0;
    var decayRate = DATA.combatConstants.auraDecayRate;

    function decayTo(t) {
      if (elem === null || units <= 0.0) {
        elem = null;
        units = 0.0;
        lastT = t;
        return;
      }
      var dt = t > lastT ? t - lastT : 0.0;
      units = Math.max(0.0, units - dt * decayRate);
      if (units <= 1e-6) {
        elem = null;
        units = 0.0;
      }
      lastT = t;
    }

    return {
      peekReaction: function (t, hitElem) {
        decayTo(t);
        if (elem === "Hydro" && hitElem === "Pyro") return "vaporize_reverse";
        if (elem === "Pyro" && hitElem === "Hydro") return "vaporize_forward";
        return "none";
      },
      processHit: function (t, hitElem, hitUnits, applies) {
        decayTo(t);
        if (!applies || hitUnits <= 0.0 || hitElem === "Physical") return "none";
        if (elem === null) {
          if (hitElem === "Pyro" || hitElem === "Hydro") {
            elem = hitElem;
            units = 0.8 * hitUnits;
          }
          return "none";
        }
        if (hitElem === elem) {
          units = Math.max(units, 0.8 * hitUnits);
          return "none";
        }
        if (elem === "Hydro" && hitElem === "Pyro") {
          units -= 0.5 * hitUnits;
          if (units <= 1e-6) { elem = null; units = 0.0; }
          return "vaporize_reverse";
        }
        if (elem === "Pyro" && hitElem === "Hydro") {
          units -= 2.0 * hitUnits;
          if (units <= 1e-6) { elem = null; units = 0.0; }
          return "vaporize_forward";
        }
        if (hitElem === "Geo") {
          units -= 0.5 * hitUnits;
          if (units <= 1e-6) { elem = null; units = 0.0; }
          return "none";
        }
        return "none";
      }
    };
  }

  // -------------------------------------------------------------------------
  // Rotation Timeline & Aura Schedule Cache
  // -------------------------------------------------------------------------

  var _timelineCache = Object.create(null);

  function computeDynamicEEnd(eStart, eDur, naHits, hitlagList) {
    var totalLag = 0.0;
    for (var i = 0; i < naHits.length; i++) {
      if (naHits[i] <= eStart + eDur + totalLag + 1e-9) {
        totalLag += hitlagList[i];
      } else {
        break;
      }
    }
    return eStart + eDur + totalLag;
  }

  function getOrBuildTimeline(sigKey, rotCfg, ylC, zlC) {
    if (_timelineCache[sigKey]) return _timelineCache[sigKey];

    var ts = DATA.rotationTimestamps;
    var dur = rotCfg.duration || 19.0;
    var timing = rotCfg.fpsUnlock ? DATA.comboTimings.fpsUnlock : DATA.comboTimings.strict60fps;

    var tZlEHit = ts.zlE + ts.zlEHitOffset;
    var tPmEHit = ts.pmE + ts.pmEHitOffset;
    var tPmQHit = ts.pmQ + ts.pmQHitOffset;
    var tYlE1Hit = ts.ylE + ts.ylE1HitOffset;
    var tYlE2Hit = ylC >= 1 ? (ts.ylE + ts.ylE2HitOffset) : null;
    var tYlQHit = ts.ylQ + ts.ylQHitOffset;
    var tHtE = ts.htE;

    var htRaw = [];
    var naTimes = [];
    var naLags = [];
    var cursor = tHtE + timing.eCastToN1;
    var cyc4 = timing.cycle4ACA;
    var cyc2 = timing.cycle2ACA;

    function pushCycle(segName, cycleSpec, cycleLabel, caOrder, naCount) {
      var t0 = cursor;
      for (var k = 0; k < naCount; k++) {
        var tHit = t0 + cycleSpec.offsets[k];
        htRaw.push({
          time: tHit, actor: "hutao", segment: segName,
          label: cycleLabel + " N" + (k + 1), category: "NA",
          naIndex: k + 1, caOrder: caOrder, icdGroup: "HuTao_NA",
          units: 1.0, onField: "hutao"
        });
        naTimes.push(tHit);
        naLags.push(cycleSpec.naHitlags[k]);
      }
      var tCa = t0 + cycleSpec.caOffset;
      htRaw.push({
        time: tCa, actor: "hutao", segment: segName,
        label: cycleLabel + " CA", category: "CA",
        caOrder: caOrder, icdGroup: null,
        units: 1.0, onField: "hutao"
      });
      cursor = t0 + cycleSpec.cycleDur;
      return tCa;
    }

    var firstCaTime = null;
    var lastCaTime = 0;
    for (var c4 = 1; c4 <= 3; c4++) {
      var caT = pushCycle("seg1", cyc4, "4A#" + c4, c4, 4);
      if (firstCaTime === null) firstCaTime = caT;
      lastCaTime = caT;
    }
    for (var c2 = 1; c2 <= 5; c2++) {
      lastCaTime = pushCycle("seg2", cyc2, "2A#" + c2, 3 + c2, 2);
    }

    var eEnd = computeDynamicEEnd(tHtE, DATA.characters.hutao.talents.e.duration, naTimes, naLags);

    var hitlagBeforeLastCa = 0.0;
    for (var n = 0; n < naTimes.length; n++) {
      if (naTimes[n] <= lastCaTime + 1e-9) hitlagBeforeLastCa += naLags[n];
    }
    var eTimerElapsed = (lastCaTime - tHtE) - hitlagBeforeLastCa;

    var rawEvents = [];
    var firstInfusedCa = null;
    var lastInfusedCa = null;
    var eInfusedHitCount = 0;
    var caInECount = 0;

    for (var i = 0; i < htRaw.length; i++) {
      var ev = htRaw[i];
      var inE = ev.time >= tHtE - 1e-9 && ev.time <= eEnd + 1e-9;
      ev.inE = inE;
      ev.element = inE ? "Pyro" : "Physical";
      if (!inE) {
        ev.icdGroup = null;
        ev.units = 0.0;
      } else {
        eInfusedHitCount++;
        if (ev.category === "CA") {
          caInECount++;
          if (firstInfusedCa === null) firstInfusedCa = ev.time;
          lastInfusedCa = ev.time;
        }
      }
      rawEvents.push(ev);
    }

    var tHtEnd = cursor;
    if (rotCfg.includeQ) {
      var qTime = lastCaTime + timing.qHitDelayAfterLastCa;
      var qInE = qTime <= eEnd + 1e-9;
      rawEvents.push({
        time: qTime, actor: "hutao", segment: (qTime - lastCaTime < 0.8 ? "seg2" : "post"),
        label: "胡桃 Q (安神秘法·两轮一Q)", category: "Q", element: "Pyro",
        icdGroup: null, units: 0.0, passiveAuraOnly: true, onField: "hutao", inE: qInE
      });
    }

    function onFieldAt(t) {
      if (t < ts.pmE - 1e-9) return "zhongli";
      if (t < ts.ylE - 1e-9) return "pingmo";
      if (t < tHtE - 1e-9) return "yelan";
      if (t <= tHtEnd + 1e-9) return "hutao";
      return "yelan";
    }

    var seg2Start = tHtE + timing.eCastToN1 + 3 * cyc4.cycleDur - 1e-6;
    function segmentAt(t) {
      if (t < tHtE - 1e-9) return "setup";
      if (t < seg2Start) return "seg1";
      if (t <= tHtEnd + 1e-9) return "seg2";
      return "post";
    }

    // Hu Tao Blood Blossom ticks
    if (firstInfusedCa !== null) {
      var bbT = firstInfusedCa + 4.0;
      var bbMax = Math.min((lastInfusedCa || firstInfusedCa) + 8.0, dur);
      var bbIdx = 1;
      while (bbT <= bbMax + 1e-9) {
        rawEvents.push({
          time: bbT, actor: "hutao", segment: segmentAt(bbT),
          label: "血梅香 #" + bbIdx, category: "E", element: "Pyro",
          icdGroup: "HuTao_BloodBlossom", units: 0.0, reactionOverride: "none",
          onField: onFieldAt(bbT), inE: bbT <= eEnd + 1e-9
        });
        bbT += 4.0;
        bbIdx++;
      }
    }

    // Zhongli E Hold + Stele ticks + P4 Empyrean (0U Geo) + C6 Spear (0U Geo)
    rawEvents.push({
      time: tZlEHit, actor: "zhongli", segment: "setup",
      label: "钟离 长E", category: "E", element: "Geo",
      icdGroup: "Zhongli_E", units: 1.0, onField: "zhongli", eRole: "hold"
    });

    var zlSteleTicks = [];
    var tSt = tZlEHit + 2.0;
    var stIdx = 1;
    var lastEmpyreanT = -10.0;
    var lastC6SpearT = -10.0;
    while (tSt <= dur - 0.05) {
      var segSt = segmentAt(tSt);
      var ofSt = onFieldAt(tSt);
      if (rotCfg.steleHitsBoss) {
        zlSteleTicks.push(tSt);
        rawEvents.push({
          time: tSt, actor: "zhongli", segment: segSt,
          label: "岩脊共鸣 #" + stIdx, category: "E", element: "Geo",
          icdGroup: "Zhongli_Stele", units: 1.0, onField: ofSt, eRole: "res"
        });
      }
      if (tSt - lastEmpyreanT >= 1.8 - 1e-9) {
        lastEmpyreanT = tSt;
        rawEvents.push({
          time: tSt + 0.02, actor: "zhongli", segment: segSt,
          label: "启玄天极共鸣 #" + stIdx, category: "Proc", element: "Geo",
          icdGroup: null, units: 0.0, reactionOverride: "none",
          onField: ofSt, procRole: "empyrean"
        });
      }
      if (zlC >= 6 && tSt - lastC6SpearT >= 3.8 - 1e-9) {
        lastC6SpearT = tSt;
        rawEvents.push({
          time: tSt + 0.08, actor: "zhongli", segment: segSt,
          label: "钟离C6 天遒煌煌 #" + stIdx, category: "Proc", element: "Geo",
          icdGroup: null, units: 0.0, reactionOverride: "none",
          onField: ofSt, procRole: "zlC6Spear"
        });
      }
      tSt += 2.0;
      stIdx++;
    }

    // Pingmo E, Q, and 3 Vista Types (with A1 2+ Liyue allies)
    rawEvents.push({
      time: tPmEHit, actor: "pingmo", segment: "setup",
      label: "萍末 E", category: "E", element: "Hydro",
      icdGroup: null, units: 1.0, onField: "pingmo", pmRole: "e"
    });
    rawEvents.push({
      time: tPmQHit, actor: "pingmo", segment: "setup",
      label: "萍末 Q", category: "Q", element: "Hydro",
      icdGroup: null, units: 1.0, onField: "pingmo", pmRole: "q"
    });

    var pmEnigmaEvents = [];
    var pmRealmEnd = Math.min(tPmQHit + 20.0, dur - 0.05);

    // T3 Arbored Zithersong (Q extra Enigma manifestation every 2.6s w/ A1)
    var zithT = tPmQHit + 2.65;
    var zIdx = 1;
    while (zithT <= pmRealmEnd) {
      pmEnigmaEvents.push({ time: zithT, type: "t3" });
      rawEvents.push({
        time: zithT, actor: "pingmo", segment: segmentAt(zithT),
        label: "萍末 树下琴 #" + zIdx, category: "Q", element: "Hydro",
        icdGroup: "Pingmo_GadgetAttack", units: 1.0, onField: onFieldAt(zithT), pmRole: "t3"
      });
      zithT += 2.6;
      zIdx++;
    }

    // E-realm shared Enigma spawn pool (2.4s interval w/ A1) matched to earliest off-CD Lotus (2.2s) or Pavilion (3.2s)
    var eqTriggerTimes = [tYlE1Hit, tYlQHit];
    if (tYlE2Hit !== null) eqTriggerTimes.push(tYlE2Hit);
    for (var s = 0; s < zlSteleTicks.length; s++) eqTriggerTimes.push(zlSteleTicks[s]);
    if (firstInfusedCa !== null) {
      var bbTrigT = firstInfusedCa + 4.0;
      while (bbTrigT <= Math.min((lastInfusedCa || firstInfusedCa) + 8.0, pmRealmEnd)) {
        eqTriggerTimes.push(bbTrigT);
        bbTrigT += 4.0;
      }
    }
    eqTriggerTimes.sort(function (a, b) { return a - b; });

    var lastLotusT = -10.0;
    var lastPavilionT = -10.0;
    var lotusIdx = 1;
    var pavIdx = 1;
    var enigmaSpawnT = tPmEHit;

    while (enigmaSpawnT <= pmRealmEnd) {
      var minReadyT = Math.max(enigmaSpawnT, tPmQHit + 0.05);
      var candLotusT = null;
      for (var hi = 0; hi < htRaw.length; hi++) {
        var hT = htRaw[hi].time;
        if (hT >= minReadyT - 1e-9 && hT <= pmRealmEnd && hT - lastLotusT >= 2.2 - 1e-9) {
          candLotusT = hT;
          break;
        }
      }
      var candPavT = null;
      for (var qi = 0; qi < eqTriggerTimes.length; qi++) {
        var qT = eqTriggerTimes[qi];
        if (qT >= minReadyT - 1e-9 && qT <= pmRealmEnd && qT - lastPavilionT >= 3.2 - 1e-9) {
          candPavT = qT;
          break;
        }
      }

      if (candLotusT !== null && (candPavT === null || candLotusT <= candPavT)) {
        lastLotusT = candLotusT;
        var tT1 = candLotusT + 0.03;
        pmEnigmaEvents.push({ time: tT1, type: "t1" });
        rawEvents.push({
          time: tT1, actor: "pingmo", segment: segmentAt(tT1),
          label: "萍末 池中荷 #" + lotusIdx, category: "Q", element: "Hydro",
          icdGroup: "Pingmo_GadgetAttack", units: 1.0, onField: onFieldAt(tT1), pmRole: "t1"
        });
        lotusIdx++;
      } else if (candPavT !== null) {
        lastPavilionT = candPavT;
        var tT2 = candPavT + 0.03;
        pmEnigmaEvents.push({ time: tT2, type: "t2" });
        rawEvents.push({
          time: tT2, actor: "pingmo", segment: segmentAt(tT2),
          label: "萍末 山中亭 #" + pavIdx, category: "Q", element: "Hydro",
          icdGroup: "Pingmo_GadgetAttack", units: 1.0, onField: onFieldAt(tT2), pmRole: "t2"
        });
        pavIdx++;
      }
      enigmaSpawnT += 2.4;
    }
    pmEnigmaEvents.sort(function (a, b) { return a.time - b.time; });

    // Yelan E1 (+ E2 if C1+) and Q
    rawEvents.push({
      time: tYlE1Hit, actor: "yelan", segment: "setup",
      label: "夜兰 E", category: "E", element: "Hydro",
      icdGroup: null, units: 1.0, onField: "yelan", ylRole: "e"
    });
    if (tYlE2Hit !== null) {
      rawEvents.push({
        time: tYlE2Hit, actor: "yelan", segment: "setup",
        label: "夜兰 E (C1第二段)", category: "E", element: "Hydro",
        icdGroup: null, units: 1.0, onField: "yelan", ylRole: "e"
      });
    }
    rawEvents.push({
      time: tYlQHit, actor: "yelan", segment: "setup",
      label: "夜兰 Q", category: "Q", element: "Hydro",
      icdGroup: null, units: 2.0, onField: "yelan", ylRole: "q"
    });

    var ylQEnd = Math.min(tYlQHit + 15.0, dur - 0.05);
    var lastWaveTrig = -10.0;
    var lastBarbT = -10.0;
    var lastC2ArrowT = -10.0;
    var waveIdx = 1;
    var barbIdx = 1;
    var c2Idx = 1;

    var naOnly = [];
    for (var j = 0; j < htRaw.length; j++) {
      if (htRaw[j].category === "NA") naOnly.push(htRaw[j]);
    }
    // Yelan C6 fires 5 Mastermind Barbs in post_combo after Hu Tao leaves field
    var yelanC6Start = Math.max(tHtEnd + 0.40, 13.8);
    var yelanC6Barbs = [];
    if (ylC >= 6) {
      for (var m = 0; m < 5; m++) {
        var mt = yelanC6Start + m * 0.28;
        if (mt <= dur - 0.15) {
          yelanC6Barbs.push(mt);
          rawEvents.push({
            time: mt, actor: "yelan", segment: "post",
            label: "夜兰C6 运筹破局矢 #" + (m + 1), category: "CA", element: "Hydro",
            icdGroup: "Yelan_MastermindBarb", units: 1.0, onField: "yelan", ylRole: "c6Barb"
          });
        }
      }
    }

    var allNaForYelan = naOnly.slice();
    for (var mb = 0; mb < yelanC6Barbs.length; mb++) {
      allNaForYelan.push({ time: yelanC6Barbs[mb], onFieldOverride: "yelan" });
    }
    allNaForYelan.sort(function (a, b) { return a.time - b.time; });

    for (var w = 0; w < allNaForYelan.length; w++) {
      var trig = allNaForYelan[w];
      if (trig.time >= tYlQHit && trig.time <= ylQEnd && trig.time - lastWaveTrig >= 1.0 - 1e-9) {
        lastWaveTrig = trig.time;
        var wt = trig.time + 0.12;
        if (wt > dur - 0.05) continue;
        var ofW = trig.onFieldOverride || onFieldAt(wt);
        var segW = segmentAt(wt);
        for (var ar = 1; ar <= 3; ar++) {
          rawEvents.push({
            time: wt + (ar - 1) * 0.015, actor: "yelan", segment: segW,
            label: "夜兰Q协同 W" + waveIdx + "-A" + ar, category: "Q", element: "Hydro",
            icdGroup: "Yelan_ElementalBurst", units: 1.0, onField: ofW, ylRole: "qArrow"
          });
        }
        var bt = wt + 0.05;
        if (bt - lastBarbT >= 4.0 - 1e-9 && bt <= dur - 0.05) {
          lastBarbT = bt;
          rawEvents.push({
            time: bt, actor: "yelan", segment: segW,
            label: "夜兰P4 玲珑破局矢 #" + barbIdx, category: "Q", element: "Hydro",
            icdGroup: null, units: 1.0, onField: ofW, ylRole: "p4Barb"
          });
          barbIdx++;
        }
        if (ylC >= 2 && wt - lastC2ArrowT >= 1.8 - 1e-9) {
          lastC2ArrowT = wt;
          var c2t = wt + 0.065;
          if (c2t <= dur - 0.05) {
            rawEvents.push({
              time: c2t, actor: "yelan", segment: segW,
              label: "夜兰C2 额外破局矢 #" + c2Idx, category: "Q", element: "Hydro",
              icdGroup: null, units: 1.0, onField: ofW, ylRole: "c2Arrow"
            });
            c2Idx++;
          }
        }
        waveIdx++;
      }
    }

    for (var idx = 0; idx < rawEvents.length; idx++) rawEvents[idx]._seq = idx;
    rawEvents.sort(function (a, b) {
      if (Math.abs(a.time - b.time) > 1e-9) return a.time - b.time;
      return a._seq - b._seq;
    });

    // Exact Aura/ICD simulation + Elegy 4-Sigil activation pass
    var icd = createIcdTracker();
    var aura = createAuraSimulator();
    var barbHitsSeen = 0;
    var elegySigils = 0;
    var lastSigilT = -10.0;
    var tElegyStart = 999.0;

    for (var eIdx = 0; eIdx < rawEvents.length; eIdx++) {
      var e = rawEvents[eIdx];
      var applies = icd.checkAndAdvance(e.icdGroup, e.time);
      var reaction = e.passiveAuraOnly
        ? aura.peekReaction(e.time, e.element)
        : aura.processHit(e.time, e.element, e.units, applies);
      if (e.reactionOverride) reaction = e.reactionOverride;
      e.appliesElem = applies;
      e.reaction = reaction;

      if (e.actor === "yelan") {
        if ((e.category === "E" || e.category === "Q") && tElegyStart > 100.0 && e.time - lastSigilT >= 0.2 - 1e-9) {
          lastSigilT = e.time;
          elegySigils++;
          if (elegySigils >= 4) tElegyStart = e.time;
        }
        if (e.ylRole === "p4Barb" || e.ylRole === "c2Arrow" || e.ylRole === "c6Barb") {
          barbHitsSeen++;
        }
      }
      e.barbStacksAtHit = barbHitsSeen;
      e.yelanQElapsed = e.time >= tYlQHit && e.time <= ylQEnd + 1e-9 ? (e.time - tYlQHit) : -1.0;
    }

    var built = {
      events: rawEvents,
      pmEnigmaEvents: pmEnigmaEvents,
      zlSteleTicks: zlSteleTicks,
      timestamps: {
        tZlEHit: tZlEHit, tPmEHit: tPmEHit, tPmQHit: tPmQHit,
        tYlE1Hit: tYlE1Hit, tYlE2Hit: tYlE2Hit, tYlQHit: tYlQHit,
        tHtE: tHtE, eEnd: eEnd, tHtEnd: tHtEnd,
        tElegyStart: tElegyStart, tElegyEnd: tElegyStart + 12.0,
        tCadenceStart: tHtE + timing.eCastToN1,
        tCadenceEnd: Math.max(tHtEnd + 4.0, (yelanC6Barbs.length ? yelanC6Barbs[yelanC6Barbs.length - 1] + 4.0 : 0)),
        firstCaTime: firstCaTime, lastCaTime: lastCaTime
      },
      hutaoTimingMeta: {
        eTimerElapsed: eTimerElapsed,
        fitsIn9sE: eTimerElapsed <= DATA.characters.hutao.talents.e.duration + 1e-6 && eInfusedHitCount === 30,
        eInfusedHitCount: eInfusedHitCount,
        caInECount: caInECount
      }
    };

    _timelineCache[sigKey] = built;
    return built;
  }

  // -------------------------------------------------------------------------
  // Stat Panel Resolution & Optimal Artifact Substat Allocator
  // -------------------------------------------------------------------------

  function computeSingleStatMaxRoll(stat, sands, goblet, circlet) {
    var overlap = 0;
    if (sands === stat) overlap++;
    if (goblet === stat) overlap++;
    if (circlet === stat) overlap++;
    return Math.max(0, (DATA.kqmc.totalPieces - overlap) * DATA.kqmc.maxRollsPerPiece);
  }

  function buildBaseStatBlock(actor, weaponId, refinement, sands, goblet, circlet) {
    var ch = DATA.characters[actor];
    var w = DATA.weapons[actor][weaponId];
    var kq = DATA.kqmc;

    var sb = {
      baseHp: ch.baseStats.hp,
      hpPct: 0.0,
      flatHp: kq.flowerFlatHp,
      baseAtk: ch.baseStats.atk + w.baseAtk,
      atkPct: 0.0,
      flatAtk: kq.featherFlatAtk,
      baseDef: ch.baseStats.def,
      defPct: 0.0,
      flatDef: 0.0,
      em: ch.baseStats.em || 0.0,
      er: ch.baseStats.er || 1.0,
      cr: ch.baseStats.cr || 0.05,
      cd: ch.baseStats.cd || 0.50,
      dmgAll: 0.0,
      dmgElem: ch.baseStats.geoDmgBonus || 0.0,
      dmgE: 0.0,
      dmgQ: 0.0,
      vapeBonus: 0.0
    };

    var ws = w.substat || {};
    if (ws.hp_pct) sb.hpPct += ws.hp_pct;
    if (ws.atk_pct) sb.atkPct += ws.atk_pct;
    if (ws.em) sb.em += ws.em;
    if (ws.er) sb.er += ws.er;
    if (ws.cr) sb.cr += ws.cr;
    if (ws.cd) sb.cd += ws.cd;

    var mainStats = [sands, goblet, circlet];
    for (var i = 0; i < mainStats.length; i++) {
      var m = mainStats[i];
      var val = kq.mainStatVal[m];
      if (m === "hp_pct") sb.hpPct += val;
      else if (m === "atk_pct") sb.atkPct += val;
      else if (m === "em") sb.em += val;
      else if (m === "er") sb.er += val;
      else if (m === "cr") sb.cr += val;
      else if (m === "cd") sb.cd += val;
      else if (m === "elem_dmg") sb.dmgElem += val;
    }

    if (actor === "hutao") {
      sb.dmgElem += ch.artifactSet.pyro2pc;
      sb.vapeBonus += ch.artifactSet.vapeBonus;
    } else if (actor === "pingmo") {
      sb.er += ch.artifactSet.er2pc;
      sb.dmgE += ch.artifactSet.eqDmg4pc;
      sb.dmgQ += ch.artifactSet.eqDmg4pc;
    } else if (actor === "yelan") {
      sb.er += ch.artifactSet.er2pc;
    } else if (actor === "zhongli") {
      sb.hpPct += ch.artifactSet.hp2pc;
    }

    sb.hpPct += DATA.resonance.hydroX2.hp_pct;
    if (actor === "yelan") {
      sb.hpPct += DATA.resonance.yelanA1ByDistinctElements[3];
    }

    // Weapon self passives (R1-R5)
    var pas = getWeaponPassive(actor, weaponId, refinement);
    if (actor === "hutao") {
      if (pas.hpPct) sb.hpPct += pas.hpPct;
      if (pas.emAt3DistinctElements) sb.em += pas.emAt3DistinctElements;
    } else if (actor === "yelan") {
      if (pas.selfEm) sb.em += pas.selfEm;
    } else if (actor === "zhongli") {
      if (pas.hpPct) sb.hpPct += pas.hpPct;
    }

    return sb;
  }

  function estimateHutaoAvgEnv(config, timeline, pingmoAtkEst, zlSigDmgBonus) {
    var htC = config.hutao.c;
    var pmC = config.pingmo.c;
    var ylC = config.yelan.c;
    var zlC = config.zhongli.c;
    var htPas = getWeaponPassive("hutao", config.hutao.weapon, config.hutao.refinement);
    var pmPas = getWeaponPassive("pingmo", config.pingmo.weapon, config.pingmo.refinement);
    var ylPas = getWeaponPassive("yelan", config.yelan.weapon, config.yelan.refinement);
    var zlData = DATA.characters.zhongli;
    var pmData = DATA.characters.pingmo;
    var htData = DATA.characters.hutao;

    var extHpPct = ylC >= 4 ? (ylC >= 1 ? 0.30 : 0.15) : 0.0;

    var extAtkPct = pmData.passives.p4GrandAccordAtkPct; // +30% Grand Accord
    if (config.rotation.steleHitsBoss) extAtkPct += zlData.artifactSet.partyAtk4pc; // Tenacity +20%
    if (pmPas.partyAtkPct) extAtkPct += pmPas.partyAtkPct; // Pingmo Sig Adeptal Melody
    if (ylPas.partyAtkPct) {
      var elegyFrac = ylC >= 1 ? 0.90 : 0.72;
      extAtkPct += ylPas.partyAtkPct * elegyFrac;
    }

    var extEm = 0.0;
    if (ylPas.partyEm) {
      extEm += ylPas.partyEm * (ylC >= 1 ? 0.90 : 0.72);
    }
    if (ylC >= 1) extEm += DATA.characters.yelan.constellations[1].partyEmBonus;

    var extCd = htData.passives.p4GrandAccordCd; // +40% Grand Accord
    if (pmC >= 6) extCd += pmData.constellations[6].partyCleansingCdBonus;

    var extDmgAll = htData.passives.a4LowHpPyroDmg + htData.artifactSet.stackPerE;
    extDmgAll += pmData.artifactSet.qixuanPartyElemDmg4pc;
    extDmgAll += Math.min(pmData.passives.a4MaxElemDmg, (pingmoAtkEst / 100.0) * pmData.passives.a4ElemDmgPer100Atk);
    if (pmPas.partyElemDmgBonus) extDmgAll += pmPas.partyElemDmgBonus;
    extDmgAll += 0.19 + (ylC >= 2 ? 0.14 : 0.0); // Yelan A4 avg across E
    if (zlC >= 2) extDmgAll += zlData.constellations[2].shieldedDmgBonus; // Zhongli C2 shielded active char +50%
    extDmgAll += zlSigDmgBonus;

    var pmAtkCap = pmC >= 1 ? pmData.constellations[1].atkCap : pmData.talents.e.lv10.atkCap;
    var pmLv = pmC >= 3 ? "lv13" : "lv10";
    var pmC2Mult = pmC >= 2 ? pmData.constellations[2].cleansingEffectMult : 1.0;
    var cleanFlat = Math.min(pingmoAtkEst, pmAtkCap) * pmData.talents.e[pmLv].onFieldRatio * pmC2Mult;

    var htLv = htC >= 3 ? "lv13" : "lv10";
    var eRatio = htData.talents.e[htLv].hpToAtkRatio;
    var c1Dmg = htC >= 1 ? htData.constellations[1].naCaDmgBonus : 0.0;

    return {
      extHpPct: extHpPct, extAtkPct: extAtkPct, extEm: extEm,
      extCd: extCd, extDmgAll: extDmgAll,
      cleanFlat: cleanFlat, eRatio: eRatio, c1Dmg: c1Dmg,
      htPas: htPas, htC: htC, vapeBonus: htData.artifactSet.vapeBonus,
      c6Weight: getHutaoC6Weight(config.rotation.duration || 19.0),
      caVapeFrac: timeline.hutaoTimingMeta.fitsIn9sE ? 1.0 : 0.9,
      naVapeFrac: 0.45
    };
  }

  function scoreHutaoBuildClosedForm(sb, rolls, env) {
    var kq = DATA.kqmc.avgRoll;
    var hpPct = sb.hpPct + env.extHpPct + (rolls.hp_pct || 0) * kq.hp_pct;
    var atkPct = sb.atkPct + env.extAtkPct + (rolls.atk_pct || 0) * kq.atk_pct;
    var em = sb.em + env.extEm + (rolls.em || 0) * kq.em;
    var crInE = sb.cr + (rolls.cr || 0) * kq.cr + DATA.characters.hutao.passives.a1CritRateAllies;
    var cdBase = sb.cd + env.extCd + (rolls.cd || 0) * kq.cd;

    var hp = sb.baseHp * (1.0 + hpPct) + sb.flatHp;
    var homaFlat = 0.0;
    if (env.htPas.hpToAtkBase) {
      homaFlat = hp * (env.htPas.hpToAtkBase + env.htPas.hpToAtkLowHp);
    }
    var eAtk = computeHutaoEAtk(hp, sb.baseAtk, env.eRatio).atk;
    var atk = sb.baseAtk * (1.0 + atkPct) + sb.flatAtk + homaFlat + eAtk;

    var critMult = 1.0 + clamp(crInE, 0.0, 1.0) * Math.max(0.0, cdBase);
    if (env.htC >= 6) {
      var c6Cr = crInE + DATA.characters.hutao.constellations[6].critRateBonus;
      var over = clamp(c6Cr - 1.0, 0.0, 1.0);
      var c6Cd = cdBase + over * DATA.characters.hutao.constellations[6].overcapCrToCdRatio;
      var c6CritMult = 1.0 + clamp(c6Cr, 0.0, 1.0) * Math.max(0.0, c6Cd);
      critMult = env.c6Weight * c6CritMult + (1.0 - env.c6Weight) * critMult;
    }

    var dmgMult = 1.0 + sb.dmgElem + env.extDmgAll + env.c1Dmg;
    var vapeMult = 1.5 * (1.0 + (2.78 * em) / (em + 1400.0) + env.vapeBonus);

    var caBase = atk * (2.42565 * 1.10) + env.cleanFlat * 0.65 + (env.htC >= 1 ? atk * 1.875 : 0.0) + (env.htC >= 2 ? hp * 0.0333 : 0.0);
    var naBase = atk * (0.97 * 1.75) + env.cleanFlat * 0.55 + (env.htC >= 2 ? hp * 0.03 : 0.0);

    var caReact = env.caVapeFrac * vapeMult + (1.0 - env.caVapeFrac);
    var naReact = env.naVapeFrac * vapeMult + (1.0 - env.naVapeFrac);

    return dmgMult * critMult * (8.0 * caBase * caReact + 22.0 * naBase * naReact);
  }

  var _htBuildCache = Object.create(null);
  var _htBuildCacheCount = 0;

  function optimizeHutaoRollsAndSands(config, timeline, pingmoAtkEst, zlSigDmgBonus) {
    var htCfg = config.hutao;
    var htRef = resolveRefinement("hutao", htCfg);
    var targetRolls = clamp(Math.round(htCfg.rolls), 0, 60);
    var env = estimateHutaoAvgEnv(config, timeline, pingmoAtkEst, zlSigDmgBonus);
    var cacheKey = null;
    if (htCfg.rollMode !== "manual") {
      cacheKey = [
        htCfg.c, htCfg.weapon, htRef, htCfg.sands, targetRolls,
        config.rotation.fpsUnlock ? 1 : 0,
        Math.round(env.extHpPct * 1e4), Math.round(env.extAtkPct * 1e4),
        Math.round(env.extEm * 10), Math.round(env.extCd * 1e4),
        Math.round(env.extDmgAll * 1e4), Math.round(env.cleanFlat * 10),
        Math.round(env.c6Weight * 1e4)
      ].join("|");
      var cached = _htBuildCache[cacheKey];
      if (cached) {
        var sbCached = buildBaseStatBlock("hutao", htCfg.weapon, htRef, cached.sands, cached.goblet, cached.circlet);
        return { sands: cached.sands, goblet: cached.goblet, circlet: cached.circlet, sb: sbCached, rolls: cached.rolls, score: cached.score };
      }
    }

    var sandsChoices = htCfg.sands === "auto" ? ["em", "hp_pct"] : [htCfg.sands];
    var circletChoices = ["cr", "cd"];
    var statsOrder = ["cr", "cd", "em", "hp_pct", "atk_pct"];

    var best = null;
    for (var s = 0; s < sandsChoices.length; s++) {
      var sands = sandsChoices[s];
      for (var ci = 0; ci < circletChoices.length; ci++) {
        var circlet = circletChoices[ci];
        var sb = buildBaseStatBlock("hutao", htCfg.weapon, htRef, sands, "elem_dmg", circlet);
        var rolls;
        var caps = {
          cr: computeSingleStatMaxRoll("cr", sands, "elem_dmg", circlet),
          cd: computeSingleStatMaxRoll("cd", sands, "elem_dmg", circlet),
          em: computeSingleStatMaxRoll("em", sands, "elem_dmg", circlet),
          hp_pct: computeSingleStatMaxRoll("hp_pct", sands, "elem_dmg", circlet),
          atk_pct: computeSingleStatMaxRoll("atk_pct", sands, "elem_dmg", circlet)
        };

        if (htCfg.rollMode === "manual") {
          rolls = Object.assign({ cr: 0, cd: 0, em: 0, hp_pct: 0, atk_pct: 0 }, htCfg.manualRolls);
        } else {
          rolls = { cr: 0, cd: 0, em: 0, hp_pct: 0, atk_pct: 0 };
          for (var step = 0; step < targetRolls; step++) {
            var bestStat = null;
            var bestScore = -1;
            for (var st = 0; st < statsOrder.length; st++) {
              var sk = statsOrder[st];
              if (rolls[sk] >= caps[sk]) continue;
              rolls[sk] += 1;
              var sc = scoreHutaoBuildClosedForm(sb, rolls, env);
              rolls[sk] -= 1;
              if (sc > bestScore) { bestScore = sc; bestStat = sk; }
            }
            if (!bestStat) break;
            rolls[bestStat] += 1;
          }
        }

        var finalScore = scoreHutaoBuildClosedForm(sb, rolls, env);
        if (!best || finalScore > best.score) {
          best = { sands: sands, goblet: "elem_dmg", circlet: circlet, sb: sb, rolls: rolls, score: finalScore };
        }
      }
    }
    if (cacheKey && best) {
      if (_htBuildCacheCount > 4096) { _htBuildCache = Object.create(null); _htBuildCacheCount = 0; }
      _htBuildCache[cacheKey] = { sands: best.sands, goblet: best.goblet, circlet: best.circlet, rolls: best.rolls, score: best.score };
      _htBuildCacheCount++;
    }
    return best;
  }

  var _tmBuildCache = Object.create(null);
  var _tmBuildCacheCount = 0;

  function optimizeTeammateBuild(actor, config, envExt) {
    var ac = config[actor];
    var ref = resolveRefinement(actor, ac);
    var targetRolls = clamp(Math.round(ac.rolls), 0, 60);
    var tmKey = [
      actor, ac.c, ac.weapon, ref, targetRolls,
      Math.round(envExt.hpPct * 1e4), Math.round(envExt.atkPct * 1e4),
      Math.round(envExt.cr * 1e4), Math.round(envExt.cd * 1e4)
    ].join("|");
    var tmCached = _tmBuildCache[tmKey];
    if (tmCached) {
      var sbTm = buildBaseStatBlock(actor, ac.weapon, ref, tmCached.sands, tmCached.goblet, tmCached.circlet);
      return { sands: tmCached.sands, goblet: tmCached.goblet, circlet: tmCached.circlet, sb: sbTm, rolls: tmCached.rolls, score: tmCached.score };
    }

    var kq = DATA.kqmc.avgRoll;
    var pas = getWeaponPassive(actor, ac.weapon, ref);

    var sandsOpt = actor === "pingmo" ? "atk_pct" : "hp_pct";
    var gobletOpts = actor === "zhongli" ? ["elem_dmg", "hp_pct"] : ["elem_dmg"];
    var circletOpts = actor === "zhongli" ? ["cr", "cd", "hp_pct"] : ["cr", "cd"];
    var erFloor = actor === "yelan" ? (ac.c >= 1 ? 1.50 : 1.75) : (actor === "pingmo" ? 1.40 : 1.00);

    var best = null;
    for (var gi = 0; gi < gobletOpts.length; gi++) {
      var goblet = gobletOpts[gi];
      for (var ci = 0; ci < circletOpts.length; ci++) {
        var circlet = circletOpts[ci];
        var sb = buildBaseStatBlock(actor, ac.weapon, ref, sandsOpt, goblet, circlet);

        var rolls = { hp_pct: 0, atk_pct: 0, cr: 0, cd: 0, er: 0 };
        var caps = {
          hp_pct: computeSingleStatMaxRoll("hp_pct", sandsOpt, goblet, circlet),
          atk_pct: computeSingleStatMaxRoll("atk_pct", sandsOpt, goblet, circlet),
          cr: computeSingleStatMaxRoll("cr", sandsOpt, goblet, circlet),
          cd: computeSingleStatMaxRoll("cd", sandsOpt, goblet, circlet),
          er: computeSingleStatMaxRoll("er", sandsOpt, goblet, circlet)
        };

        var rem = targetRolls;
        while (rem > 0 && sb.er + rolls.er * kq.er < erFloor - 1e-6 && rolls.er < caps.er) {
          rolls.er++;
          rem--;
        }

        var offStats = actor === "pingmo" ? ["atk_pct", "cr", "cd"]
                     : actor === "yelan" ? ["hp_pct", "cr", "cd", "er"]
                     : ["hp_pct", "cr", "cd"];

        function evalTeamCharScore() {
          var hp = sb.baseHp * (1.0 + sb.hpPct + envExt.hpPct + rolls.hp_pct * kq.hp_pct) + sb.flatHp;
          var atk = sb.baseAtk * (1.0 + sb.atkPct + envExt.atkPct + rolls.atk_pct * kq.atk_pct) + sb.flatAtk;
          var er = sb.er + rolls.er * kq.er;
          var cr = clamp(sb.cr + envExt.cr + rolls.cr * kq.cr, 0.0, 1.0);
          var cd = sb.cd + envExt.cd + rolls.cd * kq.cd;
          var critM = 1.0 + cr * cd;

          if (actor === "pingmo") {
            var cap = ac.c >= 1 ? 3000.0 : 2500.0;
            var a4Atk = Math.min(2500.0, atk);
            var cleanAtk = Math.min(cap, atk);
            var teamSupport = cleanAtk * 28.0 * (ac.c >= 2 ? 1.5 : 1.0) + (a4Atk / 100.0) * 0.016 * 3200000.0;
            var personal = atk * 26.0 * (1.0 + sb.dmgElem + sb.dmgQ) * critM;
            return personal + teamSupport;
          }
          if (actor === "yelan") {
            var qDmg = Math.min(0.75, er * 0.25);
            return hp * 3.8 * (1.0 + sb.dmgElem + qDmg) * critM;
          }
          var cappedHp = Math.min(40000.0, hp);
          var resShredVal = (cappedHp / 1000.0) * 0.0025 * 2200000.0;
          var sigVal = 0.0;
          var zlSigSelfDmg = 0.0;
          if (pas.dmgPer1000HpBase) {
            var sigEff = Math.min(pas.maxDmgBonusBase * pas.liyueBonusMult, (cappedHp / 1000.0) * pas.dmgPer1000HpBase * pas.liyueBonusMult);
            sigVal = sigEff * 920000.0;
            zlSigSelfDmg = sigEff;
          }
          var zlPers = (hp * 2.5 + atk * 4.5) * (1.0 + sb.dmgElem + zlSigSelfDmg) * critM;
          return zlPers + resShredVal + sigVal;
        }

        for (var r = 0; r < rem; r++) {
          var bStat = null;
          var bVal = -1;
          for (var si = 0; si < offStats.length; si++) {
            var sk = offStats[si];
            if (rolls[sk] >= caps[sk]) continue;
            rolls[sk]++;
            var v = evalTeamCharScore();
            rolls[sk]--;
            if (v > bVal) { bVal = v; bStat = sk; }
          }
          if (!bStat) break;
          rolls[bStat]++;
        }

        var finScore = evalTeamCharScore();
        if (!best || finScore > best.score) {
          best = { sands: sandsOpt, goblet: goblet, circlet: circlet, sb: sb, rolls: rolls, score: finScore };
        }
      }
    }
    if (best) {
      if (_tmBuildCacheCount > 4096) { _tmBuildCache = Object.create(null); _tmBuildCacheCount = 0; }
      _tmBuildCache[tmKey] = { sands: best.sands, goblet: best.goblet, circlet: best.circlet, rolls: best.rolls, score: best.score };
      _tmBuildCacheCount++;
    }
    return best;
  }

  function commitRollsToStatBlock(sb, rolls) {
    var kq = DATA.kqmc.avgRoll;
    var keys = Object.keys(rolls);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var count = rolls[k] || 0;
      if (count === 0) continue;
      if (k === "hp_pct") sb.hpPct += count * kq.hp_pct;
      else if (k === "atk_pct") sb.atkPct += count * kq.atk_pct;
      else if (k === "em") sb.em += count * kq.em;
      else if (k === "er") sb.er += count * kq.er;
      else if (k === "cr") sb.cr += count * kq.cr;
      else if (k === "cd") sb.cd += count * kq.cd;
    }
    return sb;
  }

  // -------------------------------------------------------------------------
  // Full Team Hit-by-Hit Rotation Simulator
  // -------------------------------------------------------------------------

  function evaluateTeamSimulation(config, timeline, resolvedBuilds, collectDetailed) {
    var htC = config.hutao.c;
    var pmC = config.pingmo.c;
    var ylC = config.yelan.c;
    var zlC = config.zhongli.c;
    var rotCfg = config.rotation;
    var dur = rotCfg.duration || 19.0;
    var enemyLv = config.enemy.level;
    var baseRes = config.enemy.baseRes;
    var ts = timeline.timestamps;

    var htSb = resolvedBuilds.hutao.sb;
    var pmSb = resolvedBuilds.pingmo.sb;
    var ylSb = resolvedBuilds.yelan.sb;
    var zlSb = resolvedBuilds.zhongli.sb;

    var htPas = getWeaponPassive("hutao", config.hutao.weapon, config.hutao.refinement);
    var pmPas = getWeaponPassive("pingmo", config.pingmo.weapon, config.pingmo.refinement);
    var ylPas = getWeaponPassive("yelan", config.yelan.weapon, config.yelan.refinement);
    var zlPas = getWeaponPassive("zhongli", config.zhongli.weapon, config.zhongli.refinement);

    var htData = DATA.characters.hutao;
    var pmData = DATA.characters.pingmo;
    var ylData = DATA.characters.yelan;
    var zlData = DATA.characters.zhongli;

    var htNaLv = htData.talents.na.lv10;
    var htELv = htData.talents.e[htC >= 3 ? "lv13" : "lv10"];
    var htQLv = htData.talents.q[htC >= 5 ? "lv13" : "lv10"];
    var pmELv = pmData.talents.e[pmC >= 3 ? "lv13" : "lv10"];
    var pmQLv = pmData.talents.q[pmC >= 5 ? "lv13" : "lv10"];
    var ylELv = ylData.talents.e[ylC >= 5 ? "lv13" : "lv10"];
    var ylQLv = ylData.talents.q[ylC >= 3 ? "lv13" : "lv10"];
    var ylNaLv = ylData.talents.na.lv10;
    var zlELv = zlData.talents.e[zlC >= 3 ? "lv13" : "lv10"];

    var steleActive = rotCfg.steleHitsBoss;
    var tTenEnd = steleActive ? 100.0 : ts.tZlEHit + 3.0;
    var c6Weight = getHutaoC6Weight(dur);

    var tC4Start = timeline.pmEnigmaEvents.length > 0 ? timeline.pmEnigmaEvents[0].time : 999.0;

    function getPingmoC1SelfAtkPctAt(t) {
      if (pmC < 1) return 0.0;
      var pct = t >= ts.tPmQHit - 1e-9 ? pmData.constellations[1].a4SelfAtkPct : 0.0;
      var hasT1 = false, hasT2 = false, hasT3 = false;
      for (var p = 0; p < timeline.pmEnigmaEvents.length; p++) {
        var pe = timeline.pmEnigmaEvents[p];
        if (pe.time <= t + 1e-9 && t - pe.time <= 6.0 + 1e-9) {
          if (pe.type === "t1") hasT1 = true;
          else if (pe.type === "t2") hasT2 = true;
          else if (pe.type === "t3") hasT3 = true;
        }
      }
      var eStacks = (hasT1 ? 1 : 0) + (hasT2 ? 1 : 0) + (hasT3 ? 1 : 0);
      return pct + Math.min(pmData.constellations[1].enigmaMaxStacks, eStacks) * pmData.constellations[1].enigmaAtkPctPerStack;
    }

    function getPingmoAtkAt(t) {
      var extraPct = 0.0;
      if (t >= ts.tZlEHit && t <= tTenEnd) extraPct += zlData.artifactSet.partyAtk4pc;
      if (pmPas.partyAtkPct && t >= ts.tPmEHit && t <= ts.tPmEHit + 20.0) {
        extraPct += pmPas.partyAtkPct;
      }
      if (t >= ts.tPmEHit) extraPct += pmData.passives.p4GrandAccordAtkPct;
      if (ylPas.partyAtkPct && t >= ts.tElegyStart && t <= ts.tElegyEnd) {
        extraPct += ylPas.partyAtkPct;
      }
      extraPct += getPingmoC1SelfAtkPctAt(t);
      return pmSb.baseAtk * (1.0 + pmSb.atkPct + extraPct) + pmSb.flatAtk;
    }

    function getYelanC4HpAt(t) {
      if (ylC < 4) return 0.0;
      var marks = 0;
      if (t >= ts.tYlE1Hit) marks++;
      if (ts.tYlE2Hit !== null && t >= ts.tYlE2Hit) marks++;
      return marks * ylData.constellations[4].hpPctPerMark;
    }

    // Zhongli HP & Geo Contract (13519) value evaluated with active Shield HP
    var zlHpNominal = zlSb.baseHp * (1.0 + zlSb.hpPct + getYelanC4HpAt(ts.tHtE)) + zlSb.flatHp;
    var p4ResShred = Math.min(zlData.passives.p4MaxResShred, (zlHpNominal / 1000.0) * zlData.passives.p4ResShredPer1000Hp);

    var zlSigDmgBonus = 0.0;
    if (zlPas.dmgPer1000HpBase) {
      var rawSig = (zlHpNominal / 1000.0) * zlPas.dmgPer1000HpBase * zlPas.liyueBonusMult;
      zlSigDmgBonus = Math.min(zlPas.maxDmgBonusBase * zlPas.liyueBonusMult, rawSig);
    }

    var umbraStacks = 0;
    var umbraCasUsed = 0;
    var bbApplied = false;
    var cleansingStacks = { hutao: 0, pingmo: 0, yelan: 0, zhongli: 0 };
    var cleansingUsed = { hutao: 0, pingmo: 0, yelan: 0, zhongli: 0 };
    var lastCleanGainT = -10.0;
    var enigmaCursor = 0;
    var qGrantedCleansing = false;

    var pmAtkCap = pmC >= 1 ? pmData.constellations[1].atkCap : pmData.talents.e.lv10.atkCap;
    var pmC2Mult = pmC >= 2 ? pmData.constellations[2].cleansingEffectMult : 1.0;

    var byActor = {};
    for (var ai = 0; ai < ACTORS.length; ai++) {
      byActor[ACTORS[ai]] = { expectedDmg: 0, critDmg: 0, nonCritDmg: 0, dps: 0, sharePct: 0, hitCount: 0, vapeHits: 0 };
    }
    var bySegment = {
      setup: { expectedDmg: 0, critDmg: 0, nonCritDmg: 0, sharePct: 0, dps: 0, hitCount: 0 },
      seg1:  { expectedDmg: 0, critDmg: 0, nonCritDmg: 0, sharePct: 0, dps: 0, hitCount: 0 },
      seg2:  { expectedDmg: 0, critDmg: 0, nonCritDmg: 0, sharePct: 0, dps: 0, hitCount: 0 },
      post:  { expectedDmg: 0, critDmg: 0, nonCritDmg: 0, sharePct: 0, dps: 0, hitCount: 0 }
    };

    var hitsOut = collectDetailed ? [] : null;
    var totalExpected = 0.0;
    var totalCrit = 0.0;
    var umbraCaSum = 0.0, umbraCaCnt = 0;
    var nonUmbraCaSum = 0.0, nonUmbraCaCnt = 0;
    var caVaped = 0, caTotal = 0, naVaped = 0, naTotal = 0;

    var events = timeline.events;

    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      var t = ev.time;

      if (!qGrantedCleansing && t >= ts.tPmQHit - 1e-9) {
        qGrantedCleansing = true;
        lastCleanGainT = ts.tPmQHit;
        for (var k = 0; k < ACTORS.length; k++) {
          cleansingStacks[ACTORS[k]] = Math.min(5, cleansingStacks[ACTORS[k]] + 3);
        }
      }
      while (enigmaCursor < timeline.pmEnigmaEvents.length && timeline.pmEnigmaEvents[enigmaCursor].time <= t + 1e-9) {
        lastCleanGainT = timeline.pmEnigmaEvents[enigmaCursor].time;
        for (var m = 0; m < ACTORS.length; m++) {
          cleansingStacks[ACTORS[m]] = Math.min(5, cleansingStacks[ACTORS[m]] + 1);
        }
        enigmaCursor++;
      }

      var act = ev.actor;
      var sb = act === "hutao" ? htSb : (act === "pingmo" ? pmSb : (act === "yelan" ? ylSb : zlSb));

      var isPhysical = (ev.element === "Physical");
      var hpPct = sb.hpPct + getYelanC4HpAt(t);
      var atkPct = sb.atkPct;
      var em = sb.em;
      var er = sb.er;
      var cr = sb.cr;
      var cd = sb.cd;
      var dmgBonus = sb.dmgAll + (isPhysical ? 0.0 : sb.dmgElem);

      if (ev.category === "E") dmgBonus += sb.dmgE;
      else if (ev.category === "Q") dmgBonus += sb.dmgQ;

      if (t >= ts.tZlEHit && t <= tTenEnd) {
        atkPct += zlData.artifactSet.partyAtk4pc;
      }
      // Pingmo Sig 13518: Adeptal Melody & Adeptal Cadence (R1-R5), 100% shared to party
      if (pmPas.partyAtkPct && t >= ts.tPmEHit && t <= ts.tPmEHit + 20.0) {
        atkPct += pmPas.partyAtkPct;
      }
      if (!isPhysical && pmPas.partyElemDmgBonus && t >= ts.tCadenceStart && t <= ts.tCadenceEnd) {
        dmgBonus += pmPas.partyElemDmgBonus;
      }
      if (!isPhysical && t >= ts.tPmEHit) {
        dmgBonus += pmData.artifactSet.qixuanPartyElemDmg4pc;
      }
      if (t >= ts.tPmEHit) {
        atkPct += pmData.passives.p4GrandAccordAtkPct;
      }
      if (ylPas.partyAtkPct && t >= ts.tElegyStart && t <= ts.tElegyEnd) {
        atkPct += ylPas.partyAtkPct;
        em += ylPas.partyEm;
      }
      if (ylC >= 1 && t >= ts.tYlE1Hit && t <= (ts.tYlE2Hit !== null ? ts.tYlE2Hit : ts.tYlE1Hit) + ylData.constellations[1].partyEmDuration) {
        em += ylData.constellations[1].partyEmBonus;
      }

      var pmAtkNow = getPingmoAtkAt(t);
      if (!isPhysical && t >= ts.tPmQHit) {
        dmgBonus += Math.min(pmData.passives.a4MaxElemDmg, (pmAtkNow / 100.0) * pmData.passives.a4ElemDmgPer100Atk);
      }
      if (ev.yelanQElapsed >= 0.0) {
        var c2Bonus = ylC >= 2 ? Math.min(0.40, ev.barbStacksAtHit * 0.04) : 0.0;
        var rawA4 = Math.min(0.50 + c2Bonus, 0.01 + c2Bonus + 0.035 * ev.yelanQElapsed);
        dmgBonus += (act === ev.onField ? rawA4 : rawA4 * 0.60);
      }
      if (t >= ts.tHtE && (act !== "hutao" || ev.inE)) {
        cr += htData.passives.a1CritRateAllies;
      }
      // Zhongli C2 Accord: Jade Shielded ON-FIELD character ONLY (+50% DMG)
      if (zlC >= 2 && act === ev.onField && t >= ts.tZlEHit) {
        dmgBonus += zlData.constellations[2].shieldedDmgBonus;
      }
      // Zhongli Sig 13519: Geo Contract applies to Zhongli (both on/off-field) AND active on-field character ONLY
      if (zlSigDmgBonus > 0.0 && t >= ts.tZlEHit && (act === "zhongli" || act === ev.onField)) {
        dmgBonus += zlSigDmgBonus;
      }
      if (pmC >= 6 && t - lastCleanGainT <= 3.0 + 1e-9) {
        cd += pmData.constellations[6].partyCleansingCdBonus;
      }

      var totalHp = sb.baseHp * (1.0 + hpPct) + sb.flatHp;
      var totalAtk;

      if (act === "hutao") {
        cd += htData.passives.p4GrandAccordCd;
        if (ev.element === "Pyro") {
          dmgBonus += htData.passives.a4LowHpPyroDmg;
          if (t >= ts.tHtE && t <= ts.tHtE + 10.0 + 1e-9) dmgBonus += htData.artifactSet.stackPerE;
        }
        if (htC >= 1 && (ev.category === "NA" || ev.category === "CA") && ev.inE) {
          dmgBonus += htData.constellations[1].naCaDmgBonus;
        }
        var homaFlat = 0.0;
        if (htPas.hpToAtkBase) {
          homaFlat = totalHp * (htPas.hpToAtkBase + htPas.hpToAtkLowHp);
        }
        var eConv = ev.inE ? computeHutaoEAtk(totalHp, sb.baseAtk, htELv.hpToAtkRatio).atk : 0.0;
        totalAtk = sb.baseAtk * (1.0 + atkPct) + sb.flatAtk + homaFlat + eConv;
      } else if (act === "pingmo") {
        atkPct += getPingmoC1SelfAtkPctAt(t);
        totalAtk = sb.baseAtk * (1.0 + atkPct) + sb.flatAtk;
      } else if (act === "yelan") {
        if (ev.category === "Q") {
          dmgBonus += Math.min(ylData.artifactSet.qDmgMax, er * ylData.artifactSet.qDmgPerEr);
        }
        if (ev.ylRole === "p4Barb" || ev.ylRole === "c2Arrow" || ev.ylRole === "c6Barb") {
          if (t >= ts.tPmEHit) dmgBonus += ylData.passives.p4GrandAccordBarbDmgBonus;
          if (ylC >= 6) cd += ylData.constellations[6].accordBarbCdBonus;
        }
        totalAtk = sb.baseAtk * (1.0 + atkPct) + sb.flatAtk;
      } else {
        totalAtk = sb.baseAtk * (1.0 + atkPct) + sb.flatAtk;
      }

      var baseDmg = 0.0;
      var flatBonus = 0.0;
      var noteParts = [];
      var isUmbraCaThisHit = false;

      if (act === "hutao") {
        if (ev.category === "NA") {
          var multN = htNaLv["n" + ev.naIndex] * (ev.inE ? htData.passives.p4AccordNaOrigMult : 1.0);
          baseDmg = totalAtk * multN;
          if (htC >= 1 && ev.inE && umbraCasUsed < 3 && umbraStacks < 4) umbraStacks++;
          if (htC >= 2 && ev.inE) {
            if (bbApplied) flatBonus += totalHp * htData.constellations[2].accordNaMaxHpBonus;
            bbApplied = true;
          }
        } else if (ev.category === "CA") {
          var multCa = htNaLv.ca * (ev.inE ? htData.passives.p4AccordCaOrigMult : 1.0);
          baseDmg = totalAtk * multCa;
          if (htC >= 1 && ev.inE && umbraCasUsed < 3 && umbraStacks > 0) {
            var uMult = umbraStacks * 0.30 + (umbraStacks >= 4 ? 3.80 : 0.0);
            flatBonus += totalAtk * uMult;
            noteParts.push("蝶影" + umbraStacks + "层+" + Math.round(uMult * 100) + "%ATK");
            isUmbraCaThisHit = true;
            umbraStacks = 0;
            umbraCasUsed++;
          }
          if (htC >= 2 && ev.inE) {
            if (bbApplied) flatBonus += totalHp * htData.constellations[2].accordCaMaxHpBonus;
            bbApplied = true;
          }
        } else if (ev.category === "Q") {
          baseDmg = totalAtk * (htQLv.lowHpDmg + (htC >= 4 ? htData.constellations[4].qExtraAtkMult : 0.0));
          if (htC >= 2) bbApplied = true;
        } else {
          baseDmg = totalAtk * htELv.bloodBlossomDmg;
          if (htC >= 2) flatBonus += totalHp * htData.constellations[2].bbMaxHpBonus;
        }
      } else if (act === "pingmo") {
        var pMult = ev.pmRole === "e" ? pmELv.skillDmg
                  : ev.pmRole === "q" ? pmQLv.skillDmg
                  : ev.pmRole === "t1" ? pmQLv.type1Dmg
                  : ev.pmRole === "t2" ? pmQLv.type2Dmg
                  : pmQLv.type3Dmg;
        baseDmg = totalAtk * pMult;
      } else if (act === "yelan") {
        var yMult = ev.ylRole === "e" ? ylELv.skillHpPct
                  : ev.ylRole === "q" ? ylQLv.castHpPct
                  : ev.ylRole === "qArrow" ? ylQLv.arrowHpPct
                  : ev.ylRole === "p4Barb" ? ylData.passives.p4AccordBarbHpPct
                  : ev.ylRole === "c2Arrow" ? ylData.constellations[2].extraArrowHpPct
                  : ylNaLv.barbHpPct * ylData.constellations[6].mastermindBarbMult;
        baseDmg = totalHp * yMult;
      } else {
        if (ev.eRole === "hold") {
          baseDmg = totalAtk * zlELv.holdDmg;
          flatBonus += totalHp * zlData.passives.a4SkillHpFlat;
        } else if (ev.eRole === "res") {
          baseDmg = totalAtk * zlELv.resDmg;
          flatBonus += totalHp * zlData.passives.a4SkillHpFlat;
        } else if (ev.procRole === "empyrean") {
          var empMult = zlData.passives.p4EmpyreanHpDmg * (zlC >= 1 ? zlData.constellations[1].empyreanDmgMult : 1.0);
          baseDmg = totalHp * empMult;
        } else if (ev.procRole === "zlC6Spear") {
          baseDmg = totalHp * zlData.constellations[6].splendorHpPct;
        }
      }

      var isOnFieldTrigger = (act === ev.onField) && (ev.category === "NA" || ev.category === "CA" || ev.category === "PA");
      var isOffFieldTrigger = (act !== ev.onField) && (ev.category === "E" || ev.category === "Q");
      if ((isOnFieldTrigger || isOffFieldTrigger) && cleansingStacks[act] > 0) {
        cleansingStacks[act]--;
        cleansingUsed[act]++;
        var cRatio = isOnFieldTrigger ? pmELv.onFieldRatio : pmELv.offFieldRatio;
        var cleanBonus = Math.min(pmAtkCap, pmAtkNow) * cRatio * pmC2Mult;
        flatBonus += cleanBonus;
        noteParts.push("涤尘+" + Math.round(cleanBonus));
      }

      var reactDmgBonus = (act === "hutao" && ev.reaction.indexOf("vaporize") === 0) ? sb.vapeBonus : 0.0;
      var reactMult = computeReactionMult(ev.reaction, em, reactDmgBonus);
      var defRed = (pmC >= 4 && t >= tC4Start) ? pmData.constellations[4].defShred : 0.0;
      var defMult = computeDefMult(90, enemyLv, defRed, 0.0);

      var resShred = 0.0;
      if (t >= ts.tZlEHit) resShred += zlData.talents.e.jadeShieldResShred;
      if (t >= ts.tZlEHit + 2.02) resShred += p4ResShred;
      var resMult = computeResMult(baseRes, resShred);

      var effCr = clamp(cr, 0.0, 1.0);
      var effCd = Math.max(0.0, cd);
      var baseCritMult = 1.0 + effCd;
      var baseExpectedCritMult = 1.0 + effCr * effCd;

      // Hu Tao C6 weighted 1/2 rotation average (30s CD vs 19s rotation)
      var finalCritMultForCrit = baseCritMult;
      var finalExpectedCritMult = baseExpectedCritMult;
      var displayCr = effCr;
      var displayCd = effCd;

      if (act === "hutao" && htC >= 6 && t >= ts.tHtE && t <= ts.tHtE + 10.0) {
        var c6Cr = cr + htData.constellations[6].critRateBonus;
        var overCr = clamp(c6Cr - 1.0, 0.0, 1.0);
        var c6Cd = effCd + overCr * htData.constellations[6].overcapCrToCdRatio;
        var c6ExpMult = 1.0 + clamp(c6Cr, 0.0, 1.0) * c6Cd;
        finalExpectedCritMult = c6Weight * c6ExpMult + (1.0 - c6Weight) * baseExpectedCritMult;
        finalCritMultForCrit = c6Weight * (1.0 + c6Cd) + (1.0 - c6Weight) * baseCritMult;
        displayCr = c6Weight * 1.0 + (1.0 - c6Weight) * effCr;
        displayCd = c6Weight * c6Cd + (1.0 - c6Weight) * effCd;
        noteParts.push("C6加权" + Math.round(c6Weight * 100) + "%");
      }

      var totalBase = baseDmg + flatBonus;
      var dmgMult = 1.0 + dmgBonus;
      var nonCritDmg = totalBase * dmgMult * reactMult * defMult * resMult;
      var critDmg = nonCritDmg * finalCritMultForCrit;
      var expectedDmg = nonCritDmg * finalExpectedCritMult;

      if (act === "hutao" && ev.category === "Q") {
        var fullQExpected = expectedDmg;
        noteParts.push("两轮一Q均摊×0.5 (单发期望 " + Math.round(fullQExpected) + ")");
        expectedDmg *= 0.5;
        critDmg *= 0.5;
        nonCritDmg *= 0.5;
      }

      totalExpected += expectedDmg;
      totalCrit += critDmg;

      var ba = byActor[act];
      ba.expectedDmg += expectedDmg;
      ba.critDmg += critDmg;
      ba.nonCritDmg += nonCritDmg;
      ba.hitCount += 1;
      if (ev.reaction !== "none") ba.vapeHits += 1;

      var bs = bySegment[ev.segment];
      bs.expectedDmg += expectedDmg;
      bs.critDmg += critDmg;
      bs.nonCritDmg += nonCritDmg;
      bs.hitCount += 1;

      if (act === "hutao") {
        if (ev.category === "CA") {
          caTotal++;
          if (ev.reaction !== "none") caVaped++;
          if (isUmbraCaThisHit) { umbraCaSum += expectedDmg; umbraCaCnt++; }
          else { nonUmbraCaSum += expectedDmg; nonUmbraCaCnt++; }
        } else if (ev.category === "NA") {
          naTotal++;
          if (ev.reaction !== "none") naVaped++;
        }
      }

      if (collectDetailed) {
        hitsOut.push({
          time: Number(t.toFixed(3)),
          actor: act,
          segment: ev.segment,
          label: ev.label,
          category: ev.category,
          element: ev.element,
          reaction: ev.reaction,
          expectedDmg: expectedDmg,
          critDmg: critDmg,
          nonCritDmg: nonCritDmg,
          dmgBonus: dmgBonus,
          cr: displayCr,
          cd: displayCd,
          notes: noteParts.join("; ")
        });
      }
    }

    for (var j = 0; j < ACTORS.length; j++) {
      var kAct = ACTORS[j];
      byActor[kAct].dps = byActor[kAct].expectedDmg / dur;
      byActor[kAct].sharePct = totalExpected > 0 ? (byActor[kAct].expectedDmg / totalExpected) * 100.0 : 0.0;
    }
    var segKeys = ["setup", "seg1", "seg2", "post"];
    for (var sk = 0; sk < segKeys.length; sk++) {
      var kSeg = segKeys[sk];
      bySegment[kSeg].dps = bySegment[kSeg].expectedDmg / dur;
      bySegment[kSeg].sharePct = totalExpected > 0 ? (bySegment[kSeg].expectedDmg / totalExpected) * 100.0 : 0.0;
    }

    var htTotalStamina = (htC >= 1 ? 0 : 25 * 8) + 18 * 7;
    var htMeta = timeline.hutaoTimingMeta;

    return {
      totalDmg: totalExpected,
      dps: totalExpected / dur,
      critTotalDmg: totalCrit,
      byActor: byActor,
      bySegment: bySegment,
      hutaoMetrics: {
        umbraCaAvg: umbraCaCnt > 0 ? umbraCaSum / umbraCaCnt : 0.0,
        nonUmbraCaAvg: nonUmbraCaCnt > 0 ? nonUmbraCaSum / nonUmbraCaCnt : 0.0,
        caVaped: caVaped,
        caTotal: caTotal,
        naVaped: naVaped,
        naTotal: naTotal,
        eTimerElapsed: Number(htMeta.eTimerElapsed.toFixed(2)),
        fitsIn9sE: htMeta.fitsIn9sE,
        staminaUsed: htTotalStamina,
        staminaFeasible: htC >= 1 || htTotalStamina <= 240,
        optimalRollsUsed: resolvedBuilds.hutao.rolls
      },
      cleansingUsed: cleansingUsed,
      hits: hitsOut
    };
  }

  // -------------------------------------------------------------------------
  // Public simulate(config) Entrypoint
  // -------------------------------------------------------------------------

  function resolveAllBuilds(cfg, timeline) {
    var pmPas = getWeaponPassive("pingmo", cfg.pingmo.weapon, cfg.pingmo.refinement);
    var zlPas = getWeaponPassive("zhongli", cfg.zhongli.weapon, cfg.zhongli.refinement);
    var ylPas = getWeaponPassive("yelan", cfg.yelan.weapon, cfg.yelan.refinement);
    var ylC = cfg.yelan.c;

    var teamHp = ylC >= 4 ? (ylC >= 1 ? 0.30 : 0.15) : 0.0;
    var teamAtk = DATA.characters.pingmo.passives.p4GrandAccordAtkPct
                + (cfg.rotation.steleHitsBoss ? DATA.characters.zhongli.artifactSet.partyAtk4pc : 0.0)
                + (pmPas.partyAtkPct ? pmPas.partyAtkPct : 0.0)
                + (ylPas.partyAtkPct ? ylPas.partyAtkPct * 0.8 : 0.0);
    var teamCd = cfg.pingmo.c >= 6 ? DATA.characters.pingmo.constellations[6].partyCleansingCdBonus : 0.0;
    var ext = { hpPct: teamHp, atkPct: teamAtk, cr: 0.12, cd: teamCd };

    var pmBuild = optimizeTeammateBuild("pingmo", cfg, ext);
    var ylBuild = optimizeTeammateBuild("yelan", cfg, ext);
    var zlBuild = optimizeTeammateBuild("zhongli", cfg, ext);

    commitRollsToStatBlock(pmBuild.sb, pmBuild.rolls);
    commitRollsToStatBlock(ylBuild.sb, ylBuild.rolls);
    commitRollsToStatBlock(zlBuild.sb, zlBuild.rolls);

    var pmC1Atk = cfg.pingmo.c >= 1 ? 0.50 : 0.0;
    var pmAtkApprox = pmBuild.sb.baseAtk * (1.0 + pmBuild.sb.atkPct + teamAtk + pmC1Atk) + pmBuild.sb.flatAtk;
    var zlHpApprox = zlBuild.sb.baseHp * (1.0 + zlBuild.sb.hpPct + teamHp) + zlBuild.sb.flatHp;
    var zlSigDmgBonus = 0.0;
    if (zlPas.dmgPer1000HpBase) {
      var rawS = (zlHpApprox / 1000.0) * zlPas.dmgPer1000HpBase * zlPas.liyueBonusMult;
      zlSigDmgBonus = Math.min(zlPas.maxDmgBonusBase * zlPas.liyueBonusMult, rawS);
    }

    var htBuild = optimizeHutaoRollsAndSands(cfg, timeline, pmAtkApprox, zlSigDmgBonus);
    commitRollsToStatBlock(htBuild.sb, htBuild.rolls);

    return {
      hutao: htBuild, pingmo: pmBuild, yelan: ylBuild, zhongli: zlBuild,
      pmAtkApprox: pmAtkApprox, zlHpApprox: zlHpApprox, zlSigDmgBonus: zlSigDmgBonus
    };
  }

  function fmtPctTag(valPct) {
    var r = Math.round(valPct * 10) / 10;
    return Math.abs(r - Math.round(r)) < 1e-6 ? String(Math.round(r)) : r.toFixed(1);
  }

  function formatResolvedPanels(cfg, builds) {
    var htData = DATA.characters.hutao;
    var pmData = DATA.characters.pingmo;
    var ylData = DATA.characters.yelan;
    var zlData = DATA.characters.zhongli;

    var htC = cfg.hutao.c;
    var pmC = cfg.pingmo.c;
    var ylC = cfg.yelan.c;
    var zlC = cfg.zhongli.c;

    var htRef = resolveRefinement("hutao", cfg.hutao);
    var pmRef = resolveRefinement("pingmo", cfg.pingmo);
    var ylRef = resolveRefinement("yelan", cfg.yelan);
    var zlRef = resolveRefinement("zhongli", cfg.zhongli);

    var htPas = getWeaponPassive("hutao", cfg.hutao.weapon, htRef);
    var pmPas = getWeaponPassive("pingmo", cfg.pingmo.weapon, pmRef);
    var ylPas = getWeaponPassive("yelan", cfg.yelan.weapon, ylRef);
    var zlPas = getWeaponPassive("zhongli", cfg.zhongli.weapon, zlRef);

    var steleActive = Boolean(cfg.rotation && cfg.rotation.steleHitsBoss);
    var extHpPct = ylC >= 4 ? (ylC >= 1 ? 2 : 1) * ylData.constellations[4].hpPctPerMark : 0.0;
    var sharedAtkPct = pmData.passives.p4GrandAccordAtkPct
                     + (steleActive ? zlData.artifactSet.partyAtk4pc : 0.0)
                     + (pmPas.partyAtkPct ? pmPas.partyAtkPct : 0.0)
                     + (ylPas.partyAtkPct ? ylPas.partyAtkPct : 0.0);
    var sharedEm = (ylPas.partyEm ? ylPas.partyEm : 0.0)
                 + (ylC >= 1 ? ylData.constellations[1].partyEmBonus : 0.0);
    var pmC6Cd = pmC >= 6 ? pmData.constellations[6].partyCleansingCdBonus : 0.0;

    // Peak Pingmo combat ATK (full 3 Enigma stacks + A4 self ATK at C1+) & A4 DMG%
    var pmSb = builds.pingmo.sb;
    var pmC1SelfAtkPct = pmC >= 1
      ? (pmData.constellations[1].a4SelfAtkPct + pmData.constellations[1].enigmaMaxStacks * pmData.constellations[1].enigmaAtkPctPerStack)
      : 0.0;
    var pmCombatAtk = pmSb.baseAtk * (1.0 + pmSb.atkPct + sharedAtkPct + pmC1SelfAtkPct) + pmSb.flatAtk;
    var pmA4Peak = Math.min(pmData.passives.a4MaxElemDmg, (pmCombatAtk / 100.0) * pmData.passives.a4ElemDmgPer100Atk);
    var pmAtkCap = pmC >= 1 ? pmData.constellations[1].atkCap : pmData.talents.e.lv10.atkCap;
    var pmC2Mult = pmC >= 2 ? pmData.constellations[2].cleansingEffectMult : 1.0;
    var pmELv = pmData.talents.e[pmC >= 3 ? "lv13" : "lv10"];
    var pmCleansingOnField = Math.min(pmAtkCap, pmCombatAtk) * pmELv.onFieldRatio * pmC2Mult;
    var pmCleansingOffField = Math.min(pmAtkCap, pmCombatAtk) * pmELv.offFieldRatio * pmC2Mult;

    // Peak Zhongli combat HP, P4 Shred, & Geo Contract (13519)
    var zlSb = builds.zhongli.sb;
    var zlCombatHp = zlSb.baseHp * (1.0 + zlSb.hpPct + extHpPct) + zlSb.flatHp;
    var p4ResShred = Math.min(zlData.passives.p4MaxResShred, (zlCombatHp / 1000.0) * zlData.passives.p4ResShredPer1000Hp);
    var totalResShred = zlData.talents.e.jadeShieldResShred + p4ResShred;
    var zlSigDmgBonus = 0.0;
    if (zlPas.dmgPer1000HpBase) {
      zlSigDmgBonus = Math.min(
        zlPas.maxDmgBonusBase * zlPas.liyueBonusMult,
        (zlCombatHp / 1000.0) * zlPas.dmgPer1000HpBase * zlPas.liyueBonusMult
      );
    }

    var ylA4PeakOnField = ylC >= 2
      ? (ylData.passives.a4MaxDmg + ylData.constellations[2].a4StackCap)
      : ylData.passives.a4MaxDmg;
    var ylA4PeakOffField = ylA4PeakOnField * ylData.passives.a4AccordOffFieldRatio;
    var set15050 = pmData.artifactSet.qixuanPartyElemDmg4pc;
    var pmSigElem = pmPas.partyElemDmgBonus ? pmPas.partyElemDmgBonus : 0.0;

    var elemNames = {
      hutao: "火伤加成",
      pingmo: "水伤加成",
      yelan: "水伤加成",
      zhongli: "岩伤加成"
    };

    function appendSharedTeamTags(tags, actor) {
      if (steleActive) {
        tags.push(actor === "zhongli" ? "千岩4+20%攻/盾强+30%" : "千岩4+20%攻");
      }
      if (pmPas.partyAtkPct) {
        tags.push("萍专R" + pmRef + "+" + fmtPctTag(pmPas.partyAtkPct * 100) + "%攻/+" + fmtPctTag(pmPas.partyElemDmgBonus * 100) + "%伤");
      }
      if (ylPas.partyAtkPct) {
        tags.push("终末R" + ylRef + "+" + Math.round(ylPas.partyEm) + "精/+" + fmtPctTag(ylPas.partyAtkPct * 100) + "%攻");
      }
      if (ylC >= 1) tags.push("夜兰C1+80精通");
      if (ylC >= 4) tags.push("夜兰C4+" + fmtPctTag(extHpPct * 100) + "%生命");
      if (pmC >= 4) tags.push("萍末C4-30%减防");
      if (pmC >= 6) tags.push("萍末C6+100%暴伤");
    }

    var out = {};
    for (var i = 0; i < ACTORS.length; i++) {
      var a = ACTORS[i];
      var b = builds[a];
      var sb = b.sb;
      var elemName = elemNames[a];

      var hp = sb.baseHp * (1.0 + sb.hpPct) + sb.flatHp;
      var atk = sb.baseAtk * (1.0 + sb.atkPct) + sb.flatAtk;
      var def = sb.baseDef * (1.0 + sb.defPct) + sb.flatDef;

      // Standing panel ATK includes Homa's unconditional Max HP -> ATK passive
      var standingAtk = atk + (a === "hutao" && htPas.hpToAtkBase ? hp * htPas.hpToAtkBase : 0.0);
      var basePanel = {
        hp: Math.round(hp),
        atk: Math.round(standingAtk),
        cr: Number((sb.cr * 100).toFixed(1)),
        cd: Number((sb.cd * 100).toFixed(1)),
        em: Math.round(sb.em),
        er: Number((sb.er * 100).toFixed(1)),
        elemDmg: Number((sb.dmgElem * 100).toFixed(1)),
        elemName: elemName
      };

      var fullBuffPanel;
      var combatHp = sb.baseHp * (1.0 + sb.hpPct + extHpPct) + sb.flatHp;
      var tags = [];
      var notes = [];

      if (a === "hutao") {
        var htELv = htData.talents.e[htC >= 3 ? "lv13" : "lv10"];
        var homaFlat = htPas.hpToAtkBase ? combatHp * (htPas.hpToAtkBase + htPas.hpToAtkLowHp) : 0.0;
        var eConv = computeHutaoEAtk(combatHp, sb.baseAtk, htELv.hpToAtkRatio).atk;
        var atkInE = Math.round(sb.baseAtk * (1.0 + sb.atkPct + sharedAtkPct) + sb.flatAtk + homaFlat + eConv);

        var htC6Cr = htC >= 6 ? htData.constellations[6].critRateBonus : 0.0;
        var htFullCr = sb.cr + htData.passives.a1CritRateAllies + htC6Cr;
        var htC6OvercapCd = htC >= 6
          ? clamp(htFullCr - 1.0, 0.0, 1.0) * htData.constellations[6].overcapCrToCdRatio
          : 0.0;
        var htFullCd = sb.cd + htData.passives.p4GrandAccordCd + pmC6Cd + htC6OvercapCd;
        var htFullEm = sb.em + sharedEm;
        var zlC2Bonus = zlC >= 2 ? zlData.constellations[2].shieldedDmgBonus : 0.0;
        var htFullElem = sb.dmgElem + htData.artifactSet.stackPerE + htData.passives.a4LowHpPyroDmg
                       + pmA4Peak + set15050 + pmSigElem + zlSigDmgBonus + ylA4PeakOnField + zlC2Bonus;

        tags.push("胡桃E转攻+" + Math.round(eConv));
        if (homaFlat > 0) tags.push("护摩R" + htRef + "半血总转攻+" + Math.round(homaFlat));
        if (cfg.hutao.weapon === "fjords_r5" && htPas.emAt3DistinctElements) {
          tags.push("峡湾R" + htRef + "+" + Math.round(htPas.emAt3DistinctElements) + "精通(常驻)");
        }
        tags.push("大合仪+30%攻/+40%暴伤");
        tags.push("胡桃A1+12%暴击");
        tags.push("胡桃A4+44%火/魔女4+7.5%火");
        tags.push("萍末A4+" + fmtPctTag(pmA4Peak * 100) + "%伤");
        tags.push("遥天4+30%伤");
        if (zlSigDmgBonus > 0) tags.push("岩专R" + zlRef + "+" + fmtPctTag(zlSigDmgBonus * 100) + "%伤");
        tags.push("夜兰A4峰值+" + fmtPctTag(ylA4PeakOnField * 100) + "%伤");
        if (htC >= 1) tags.push("胡桃C1+33%AZ伤");
        if (htC >= 6) {
          tags.push("胡桃C6峰+100%暴击" + (htC6OvercapCd > 0 ? "/+" + fmtPctTag(htC6OvercapCd * 100) + "%暴伤" : ""));
        }
        if (zlC >= 2) tags.push("钟离C2+50%前台伤");
        appendSharedTeamTags(tags, a);

        notes.push("P4散花 普攻175%/重击110%独立乘区");
        if (htC >= 1) notes.push("C1 A/重击+33%伤·前3CA满层蝶影+500%ATK");
        if (htC >= 2) notes.push("C2 A+3%HP/Z+3.33%HP/梅香+10%HP");
        if (htC >= 4) notes.push("C4 Q+450%ATK");
        if (htC >= 6) notes.push("C6峰值+100%暴击(DPS按" + Math.round(getHutaoC6Weight(cfg.rotation.duration || 19.0) * 100) + "%覆盖加权)");
        notes.push("魔女4蒸发+15%");
        notes.push("涤尘+" + Math.round(pmCleansingOnField) + "(前台)");
        notes.push("全队减抗-" + fmtPctTag(totalResShred * 100) + "%");
        if (pmC >= 4) notes.push("萍末C4 -30%减防");

        fullBuffPanel = {
          hp: Math.round(combatHp),
          atk: atkInE,
          cr: Number((htFullCr * 100).toFixed(1)),
          cd: Number((htFullCd * 100).toFixed(1)),
          em: Math.round(htFullEm),
          er: basePanel.er,
          elemDmg: Number((htFullElem * 100).toFixed(1)),
          elemName: elemName,
          extraDmgNote: notes.join(" · "),
          buffTags: tags
        };
      } else if (a === "pingmo") {
        var pmFullCr = sb.cr + htData.passives.a1CritRateAllies;
        var pmFullCd = sb.cd + pmC6Cd;
        var pmFullEm = sb.em + sharedEm;
        var pmFullElem = sb.dmgElem + pmA4Peak + set15050 + pmSigElem + ylA4PeakOffField;

        tags.push("大合仪+30%攻");
        tags.push("胡桃A1+12%暴击");
        tags.push("萍末A4+" + fmtPctTag(pmA4Peak * 100) + "%伤");
        tags.push("遥天4+30%伤/+25%EQ");
        tags.push("夜兰后台A4峰值+" + fmtPctTag(ylA4PeakOffField * 100) + "%伤");
        if (pmC >= 1) tags.push("萍末C1+50%攻(上限3000)");
        if (pmC >= 2) tags.push("萍末C2涤尘1.5x");
        appendSharedTeamTags(tags, a);

        notes.push("遥天4 E/Q+25%伤");
        notes.push("涤尘+" + Math.round(pmCleansingOffField) + "(后台E/Q)" + (pmC >= 2 ? "[1.5x]" : ""));
        notes.push("全队减抗-" + fmtPctTag(totalResShred * 100) + "%");
        if (pmC >= 4) notes.push("C4 -30%减防");
        if (pmC >= 6) notes.push("C6 Q后水附魔普攻");

        fullBuffPanel = {
          hp: Math.round(combatHp),
          atk: Math.round(pmCombatAtk),
          cr: Number((pmFullCr * 100).toFixed(1)),
          cd: Number((pmFullCd * 100).toFixed(1)),
          em: Math.round(pmFullEm),
          er: basePanel.er,
          elemDmg: Number((pmFullElem * 100).toFixed(1)),
          elemName: elemName,
          extraDmgNote: notes.join(" · "),
          buffTags: tags
        };
      } else if (a === "yelan") {
        var ylFullAtk = sb.baseAtk * (1.0 + sb.atkPct + sharedAtkPct) + sb.flatAtk;
        var ylFullCr = sb.cr + htData.passives.a1CritRateAllies;
        var ylFullCd = sb.cd + pmC6Cd;
        var ylFullEm = sb.em + sharedEm;
        var ylFullElem = sb.dmgElem + pmA4Peak + set15050 + pmSigElem + ylA4PeakOffField;
        var emblemQDmg = Math.min(ylData.artifactSet.qDmgMax, sb.er * ylData.artifactSet.qDmgPerEr);

        tags.push("绝缘4 Q+" + fmtPctTag(emblemQDmg * 100) + "%伤");
        tags.push("大合仪+30%攻/破局矢+60%伤");
        tags.push("胡桃A1+12%暴击");
        tags.push("萍末A4+" + fmtPctTag(pmA4Peak * 100) + "%伤");
        tags.push("遥天4+30%伤");
        tags.push("夜兰后台A4峰值+" + fmtPctTag(ylA4PeakOffField * 100) + "%伤");
        if (ylC >= 2) tags.push("夜兰C2额外破局矢/A4上限+40%");
        if (ylC >= 6) tags.push("夜兰C6 5发运筹矢+100%暴伤");
        appendSharedTeamTags(tags, a);

        notes.push("绝缘4 Q+" + fmtPctTag(emblemQDmg * 100) + "%伤");
        notes.push("大合仪破局矢+60%伤");
        if (ylC >= 6) notes.push("C6/小合仪破局矢+100%暴伤");
        notes.push("涤尘+" + Math.round(pmCleansingOffField) + "(后台Q)");
        notes.push("全队减抗-" + fmtPctTag(totalResShred * 100) + "%");
        if (pmC >= 4) notes.push("萍末C4 -30%减防");

        fullBuffPanel = {
          hp: Math.round(combatHp),
          atk: Math.round(ylFullAtk),
          cr: Number((ylFullCr * 100).toFixed(1)),
          cd: Number((ylFullCd * 100).toFixed(1)),
          em: Math.round(ylFullEm),
          er: basePanel.er,
          elemDmg: Number((ylFullElem * 100).toFixed(1)),
          elemName: elemName,
          extraDmgNote: notes.join(" · "),
          buffTags: tags
        };
      } else {
        var zlFullAtk = sb.baseAtk * (1.0 + sb.atkPct + sharedAtkPct) + sb.flatAtk;
        var zlFullCr = sb.cr + htData.passives.a1CritRateAllies;
        var zlFullCd = sb.cd + pmC6Cd;
        var zlFullEm = sb.em + sharedEm;
        var zlFullElem = sb.dmgElem + pmA4Peak + set15050 + pmSigElem + zlSigDmgBonus + ylA4PeakOffField;

        if (zlSigDmgBonus > 0) tags.push("岩专R" + zlRef + "+" + fmtPctTag(zlSigDmgBonus * 100) + "%伤");
        tags.push("大合仪+30%攻/盾强+25%");
        tags.push("胡桃A1+12%暴击");
        tags.push("萍末A4+" + fmtPctTag(pmA4Peak * 100) + "%伤");
        tags.push("遥天4+30%伤");
        tags.push("夜兰后台A4峰值+" + fmtPctTag(ylA4PeakOffField * 100) + "%伤");
        appendSharedTeamTags(tags, a);

        notes.push("全队减抗-" + fmtPctTag(totalResShred * 100) + "%(护盾20%+天极" + fmtPctTag(p4ResShred * 100) + "%)");
        notes.push(steleActive ? "盾强+25%+千岩30%" : "盾强+25%(贴脸柱关闭仅前3s千岩)");
        notes.push("涤尘+" + Math.round(pmCleansingOffField) + "(后台E)");
        if (zlC >= 1) notes.push("C1双柱天极130%");
        if (zlC >= 2) notes.push("C2前台+50%伤");
        if (zlC >= 4) notes.push("C4开Q+50%HP(19s紧凑轴省Q未计)");
        if (zlC >= 6) notes.push("C6天遒煌煌59%HP岩枪");
        if (pmC >= 4) notes.push("萍末C4 -30%减防");

        fullBuffPanel = {
          hp: Math.round(zlCombatHp),
          atk: Math.round(zlFullAtk),
          cr: Number((zlFullCr * 100).toFixed(1)),
          cd: Number((zlFullCd * 100).toFixed(1)),
          em: Math.round(zlFullEm),
          er: basePanel.er,
          elemDmg: Number((zlFullElem * 100).toFixed(1)),
          elemName: elemName,
          extraDmgNote: notes.join(" · "),
          buffTags: tags
        };
      }

      var row = {
        hp: basePanel.hp,
        atk: Math.round(atk),
        def: Math.round(def),
        em: basePanel.em,
        er: basePanel.er,
        cr: basePanel.cr,
        cd: basePanel.cd,
        elemDmg: basePanel.elemDmg,
        sands: b.sands,
        goblet: b.goblet,
        circlet: b.circlet,
        rolls: b.rolls,
        basePanel: basePanel,
        fullBuffPanel: fullBuffPanel
      };
      if (a === "hutao") {
        row.atkInE = fullBuffPanel.atk;
      }
      out[a] = row;
    }
    return out;
  }

  function simulateInternal(cfg, collectDetailed) {
    var rot = cfg.rotation;
    var ylC = cfg.yelan.c;
    var zlC = cfg.zhongli.c;
    var sigKey = [
      rot.fpsUnlock ? 1 : 0,
      rot.includeQ ? 1 : 0,
      rot.steleHitsBoss ? 1 : 0,
      rot.duration,
      ylC >= 1 ? 1 : 0,
      ylC >= 2 ? 1 : 0,
      ylC >= 6 ? 1 : 0,
      zlC >= 6 ? 1 : 0
    ].join("|");

    var timeline = getOrBuildTimeline(sigKey, rot, ylC, zlC);
    var builds = resolveAllBuilds(cfg, timeline);
    var sim = evaluateTeamSimulation(cfg, timeline, builds, collectDetailed);
    var goldCost = calcGoldCost(cfg);

    if (!collectDetailed) {
      return {
        totalDmg: sim.totalDmg,
        dps: sim.dps,
        goldCost: goldCost,
        byActor: sim.byActor
      };
    }

    var warnings = [];
    if (!sim.hutaoMetrics.fitsIn9sE) {
      warnings.push("60帧严格手速模式下，胡桃第9秒E结束时共命中 " + timeline.hutaoTimingMeta.eInfusedHitCount + "/30 次攻击，尾部平A/重击转白字（已计入），开启「解锁帧率」可完整打满9秒E！");
    }
    if (!sim.hutaoMetrics.staminaFeasible) {
      warnings.push("胡桃 0 命 8 次重击 + 冲刺总耗体 " + sim.hutaoMetrics.staminaUsed + " 点，可能面临体力吃紧（可关注 1 命质变）。");
    }
    if (!rot.steleHitsBoss) {
      warnings.push("已关闭「钟离岩柱贴脸共鸣」：仅保留长E初始触发的 3s 千岩 4 件套，关闭岩脊周期 1U 共鸣伤害与后台千岩续杯（启玄天极共鸣 0U 伤害与至多 10% 减抗仍围绕前台生效）。");
    }
    if (cfg.hutao.rollMode === "manual") {
      var m = cfg.hutao.manualRolls;
      var sum = (m.cr || 0) + (m.cd || 0) + (m.em || 0) + (m.hp_pct || 0) + (m.atk_pct || 0);
      if (sum !== cfg.hutao.rolls) {
        warnings.push("手动词条总数为 " + sum + "，与左侧滑块设置 " + cfg.hutao.rolls + " 不一致（已按手动明细计算）。");
      }
    }
    if (cfg.hutao.c >= 6) {
      warnings.push("胡桃 C6（30s CD vs " + rot.duration + "s 轮转）已按 1/" + Math.ceil(30.0 / rot.duration) + " 循环稳态期望（加权覆盖 " + Math.round(getHutaoC6Weight(rot.duration) * 100) + "%）精确计算。");
    }

    var activeBuffsSummary = [
      { source: "启玄小合仪", name: "胡桃P4·散花 / 钟离P4·天极 / 夜兰P4·掷玉", effect: "胡桃E普攻175%/重击110%原伤；岩脊0U共鸣25.9%HP+" + Math.round(Math.min(10, (builds.zlHpApprox / 1000.0) * 0.25) * 10) / 10 + "%全减抗；夜兰4sCD破局矢8%HP" },
      { source: "启玄大合仪", name: "30s 双属性大合仪", effect: "全队+30%ATK、胡桃+40%暴伤、破局矢+60%伤、盾强+25%" },
      { source: "胡桃天赋 A1", name: "蝶隐之时（启玄共享）", effect: "彼岸蝶舞期间全队启玄(含胡桃)+12%暴击，结束后队友持续8s" },
      { source: "萍末辅助", name: "涤尘(上限" + (cfg.pingmo.c >= 1 ? 3000 : 2500) + "ATK) + A4 + 遥天4", effect: "独立5层涤尘 + A4至多+40%全伤 + 启玄+30%全伤" + (cfg.pingmo.c >= 2 ? "（C2涤尘1.5倍）" : "") },
      { source: "双水共鸣 / 钟离盾", name: "愈疗之水 + 玉璋护盾", effect: "全队+25%HP；护盾-20%全抗" + (rot.steleHitsBoss ? " + 千岩4(+20%ATK)" : "") }
    ];
    if (cfg.yelan.weapon === "elegy_r1") {
      var ylRef = resolveRefinement("yelan", cfg.yelan);
      var ylPas = getWeaponPassive("yelan", "elegy_r1", ylRef);
      activeBuffsSummary.push({ source: "夜兰武器", name: "终末嗟叹之诗 R" + ylRef + " (t=" + timeline.timestamps.tElegyStart.toFixed(2) + "s 激活)", effect: "第4枚符印后12s全队+" + Math.round(ylPas.partyEm) + "精通、+" + Math.round(ylPas.partyAtkPct * 100) + "%攻击力" });
    }
    if (cfg.pingmo.weapon === "pingmo_sig_r1") {
      var pmRef = resolveRefinement("pingmo", cfg.pingmo);
      var pmPas = getWeaponPassive("pingmo", "pingmo_sig_r1", pmRef);
      activeBuffsSummary.push({ source: "萍末武器", name: "萍末专武 13518 R" + pmRef + " (100%璃月共享)", effect: "仙音全队+" + Math.round(pmPas.partyAtkPct * 100) + "%ATK；仙律全队+" + Math.round(pmPas.partyElemDmgBonus * 100) + "%全元素伤" });
    }
    if (cfg.zhongli.weapon === "zhongli_sig_r1") {
      var zlRef = resolveRefinement("zhongli", cfg.zhongli);
      activeBuffsSummary.push({ source: "钟离武器", name: "钟离新专·岩之契 13519 R" + zlRef, effect: "实战HP " + Math.round(builds.zlHpApprox) + " -> 钟离与前台+" + (builds.zlSigDmgBonus * 100).toFixed(1) + "%全伤" });
    }
    if (cfg.hutao.c >= 1) activeBuffsSummary.push({ source: "胡桃命座", name: "C1 赤团开时斜飞去", effect: "重击零体力；A/Z+33%伤，前3次CA触发满层蝶影+500%ATK" });
    if (cfg.pingmo.c >= 4) activeBuffsSummary.push({ source: "萍末命座", name: "C4 风起青萍水上沤", effect: "元虚显化降低附近敌人 30% 防御力（全覆盖）" });
    if (cfg.pingmo.c >= 6) activeBuffsSummary.push({ source: "萍末命座", name: "C6 郁仪结璘照古今", effect: "获得涤尘后3秒内全队+100%暴击伤害（A1全续杯）" });
    if (cfg.zhongli.c >= 2) activeBuffsSummary.push({ source: "钟离命座", name: "C2 石者八荒韫玉而明", effect: "小合仪：玉璋护盾庇护下的场上角色+50%伤害" });
    if (cfg.yelan.c >= 4) activeBuffsSummary.push({ source: "夜兰命座", name: "C4 诓惑者接树移花", effect: "单Boss 2×E（含C1）为全队提供 +30% 最大生命值" });

    return {
      totalDmg: sim.totalDmg,
      dps: sim.dps,
      critTotalDmg: sim.critTotalDmg,
      goldCost: goldCost,
      rotationDuration: rot.duration,
      selectedSands: builds.hutao.sands,
      resolvedPanels: formatResolvedPanels(cfg, builds),
      byActor: sim.byActor,
      bySegment: sim.bySegment,
      hutaoMetrics: sim.hutaoMetrics,
      cleansingUsed: sim.cleansingUsed,
      activeBuffsSummary: activeBuffsSummary,
      warnings: warnings,
      hits: sim.hits
    };
  }

  function simulate(config) {
    var cfg = cloneConfig(config);
    return simulateInternal(cfg, true);
  }

  // -------------------------------------------------------------------------
  // Gold-Budget Optimizer (DP + Pairwise Swap Refinement < 250ms)
  // -------------------------------------------------------------------------

  function buildShortLabel(cfg) {
    var zhShort = { hutao: "胡", pingmo: "萍", yelan: "夜", zhongli: "钟" };
    var parts = [];
    for (var i = 0; i < ACTORS.length; i++) {
      var a = ACTORS[i];
      var ac = cfg[a];
      var w = DATA.weapons[a][ac.weapon];
      var ref = resolveRefinement(a, ac);
      var sn = w.shortName || w.name;
      if (w.isFiveStar) {
        parts.push(ac.c + "+" + ref + zhShort[a] + "(" + sn + ")");
      } else {
        parts.push(ac.c + "+0" + zhShort[a] + "(" + sn + "R" + ref + ")");
      }
    }
    return parts.join(" / ");
  }

  function stateSignature(cfg) {
    return [
      cfg.hutao.c, cfg.hutao.weapon, resolveRefinement("hutao", cfg.hutao),
      cfg.pingmo.c, cfg.pingmo.weapon, resolveRefinement("pingmo", cfg.pingmo),
      cfg.yelan.c, cfg.yelan.weapon, resolveRefinement("yelan", cfg.yelan),
      cfg.zhongli.c, cfg.zhongli.weapon, resolveRefinement("zhongli", cfg.zhongli)
    ].join(":");
  }

  function describeUpgrade(prevCfg, curCfg) {
    if (!prevCfg) return "初始低金基底";
    var zhName = { hutao: "胡桃", pingmo: "萍末", yelan: "夜兰", zhongli: "钟离" };
    var diffs = [];
    for (var i = 0; i < ACTORS.length; i++) {
      var a = ACTORS[i];
      var pc = prevCfg[a], cc = curCfg[a];
      var pw = DATA.weapons[a][pc.weapon], cw = DATA.weapons[a][cc.weapon];
      var pr = resolveRefinement(a, pc), cr = resolveRefinement(a, cc);
      var pTxt = (pw.shortName || pw.name) + "R" + pr;
      var cTxt = (cw.shortName || cw.name) + "R" + cr;
      var wChanged = (pc.weapon !== cc.weapon) || (pr !== cr);
      if (pc.c !== cc.c && wChanged) {
        diffs.push(zhName[a] + " C" + pc.c + "+" + pTxt + "→C" + cc.c + "+" + cTxt);
      } else if (pc.c !== cc.c) {
        diffs.push(zhName[a] + " C" + pc.c + "→C" + cc.c);
      } else if (wChanged) {
        diffs.push(zhName[a] + " " + pTxt + "→" + cTxt);
      }
    }
    return diffs.length > 0 ? diffs.join(" · ") : "同配置";
  }

  function optimizeGoldBudget(baseConfig, options) {
    var tStart = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    var opt = options || {};
    var floorCfg = cloneConfig(baseConfig);
    var maxCon = clamp(opt.maxConstellation != null ? (opt.maxConstellation | 0) : 6, 0, 6);
    var maxRef = clamp(opt.maxRefinement != null ? (opt.maxRefinement | 0) : 1, 1, 5);
    var useFloor = Boolean(opt.useCurrentAsFloor);
    var topN = clamp(opt.topN != null ? (opt.topN | 0) : 10, 1, 30);

    var actorOptions = {};
    var minGold = 0;
    var maxGold = 0;

    for (var ai = 0; ai < ACTORS.length; ai++) {
      var a = ACTORS[ai];
      var curC = clamp(floorCfg[a].c | 0, 0, 6);
      var curWId = floorCfg[a].weapon;
      var curWData = DATA.weapons[a][curWId];
      var curRef = resolveRefinement(a, floorCfg[a]);

      var cLow = useFloor ? curC : 0;
      var cHigh = Math.max(cLow, maxCon);
      var wKeys = Object.keys(DATA.weapons[a]);
      var opts = [];
      var aMin = 99, aMax = 0;

      for (var c = cLow; c <= cHigh; c++) {
        for (var wi = 0; wi < wKeys.length; wi++) {
          var wk = wKeys[wi];
          var w = DATA.weapons[a][wk];
          if (w.isFiveStar) {
            var rLow = (useFloor && curWData.isFiveStar) ? curRef : 1;
            var rHigh = Math.max(rLow, maxRef);
            for (var r = rLow; r <= rHigh; r++) {
              var g5 = 1 + c + r;
              opts.push({ c: c, weapon: wk, ref: r, is5: true, gold: g5 });
              if (g5 < aMin) aMin = g5;
              if (g5 > aMax) aMax = g5;
            }
          } else {
            if (useFloor && curWData.isFiveStar) continue;
            var r4 = 5; // R5 strictly dominates at 0 gold
            var g4 = 1 + c;
            opts.push({ c: c, weapon: wk, ref: r4, is5: false, gold: g4 });
            if (g4 < aMin) aMin = g4;
            if (g4 > aMax) aMax = g4;
          }
        }
      }
      actorOptions[a] = opts;
      minGold += aMin;
      maxGold += aMax;
    }

    var targetGold = clamp(opt.targetGold != null ? (opt.targetGold | 0) : minGold + 4, minGold, maxGold);

    var evalCache = Object.create(null);
    var totalEvaluated = 0;

    function evalFast(cfg) {
      var sig = stateSignature(cfg);
      if (evalCache[sig]) return evalCache[sig];
      totalEvaluated++;
      var res = simulateInternal(cfg, false);
      var entry = {
        sig: sig,
        gold: res.goldCost.total,
        dps: res.dps,
        totalDmg: res.totalDmg,
        hutaoShare: res.totalDmg > 0 ? (res.byActor.hutao.expectedDmg / res.totalDmg) * 100.0 : 0.0,
        config: cloneConfig(cfg)
      };
      evalCache[sig] = entry;
      return entry;
    }

    var minState = cloneConfig(floorCfg);
    for (var bi = 0; bi < ACTORS.length; bi++) {
      var a0 = ACTORS[bi];
      var bestMin = actorOptions[a0][0];
      for (var oi = 1; oi < actorOptions[a0].length; oi++) {
        if (actorOptions[a0][oi].gold < bestMin.gold) bestMin = actorOptions[a0][oi];
      }
      minState[a0].c = bestMin.c;
      minState[a0].weapon = bestMin.weapon;
      minState[a0].refinement = bestMin.ref;
    }
    var minRes = evalFast(minState);

    var BEAM_WIDTH = maxRef > 1 ? 10 : 14;
    var buckets = Object.create(null);
    for (var g = minGold; g <= targetGold; g++) buckets[g] = [];
    buckets[minRes.gold].push(minRes);

    function insertBucket(res) {
      if (res.gold < minGold || res.gold > targetGold) return;
      var arr = buckets[res.gold];
      for (var k = 0; k < arr.length; k++) {
        if (arr[k].sig === res.sig) return;
      }
      arr.push(res);
      arr.sort(function (a, b) { return b.dps - a.dps; });
      if (arr.length > BEAM_WIDTH) arr.length = BEAM_WIDTH;
    }

    // Determine min available 5-star refinement for each actor (1 unless floor-locked)
    var minFiveStarRef = {};
    for (var mi = 0; mi < ACTORS.length; mi++) {
      var ma = ACTORS[mi];
      var mMin = 9;
      for (var moi = 0; moi < actorOptions[ma].length; moi++) {
        if (actorOptions[ma][moi].is5 && actorOptions[ma][moi].ref < mMin) mMin = actorOptions[ma][moi].ref;
      }
      minFiveStarRef[ma] = mMin;
    }

    // Forward DP sweep across gold budgets
    for (var gCur = minGold; gCur < targetGold; gCur++) {
      var states = buckets[gCur];
      if (!states || states.length === 0) continue;
      for (var si = 0; si < states.length; si++) {
        var st = states[si].config;
        for (var ai2 = 0; ai2 < ACTORS.length; ai2++) {
          var actorName = ACTORS[ai2];
          var curStA = st[actorName];
          var curW5 = DATA.weapons[actorName][curStA.weapon].isFiveStar;
          var curOptGold = 1 + curStA.c + (curW5 ? curStA.refinement : 0);
          var list = actorOptions[actorName];
          for (var li = 0; li < list.length; li++) {
            var nextOpt = list[li];
            var dGold = nextOpt.gold - curOptGold;
            if (dGold <= 0 || gCur + dGold > targetGold) continue;
            if (maxRef === 1) {
              if (dGold > 4) continue;
            } else {
              // Pruned full-reachability moveset: <=4 cons jump (captures C0->C4 shred), +1 5* ref, or 4*->min5* upgrade
              var sameWeaponAndRef = (nextOpt.is5 === curW5) && (!nextOpt.is5 || nextOpt.ref === curStA.refinement);
              var isConJump = sameWeaponAndRef && (nextOpt.c - curStA.c <= 4);
              var isRefStep = curW5 && nextOpt.is5 && (nextOpt.c === curStA.c) && (nextOpt.ref === curStA.refinement + 1);
              var isWeaponStep = !curW5 && nextOpt.is5 && (nextOpt.ref === minFiveStarRef[actorName]) && (nextOpt.c - curStA.c <= 1);
              if (!isConJump && !isRefStep && !isWeaponStep) continue;
            }
            var cand = cloneConfig(st);
            cand[actorName].c = nextOpt.c;
            cand[actorName].weapon = nextOpt.weapon;
            cand[actorName].refinement = nextOpt.ref;
            insertBucket(evalFast(cand));
          }
        }
      }
    }

    // Bounded coordinate-swap refinement on target bucket
    var targetBucket = buckets[targetGold];
    var swapBeamCount = maxRef > 1 ? 4 : 8;
    for (var ti = 0; ti < Math.min(swapBeamCount, targetBucket.length); ti++) {
      var topCfg = targetBucket[ti].config;
      for (var a1 = 0; a1 < ACTORS.length; a1++) {
        for (var a2 = a1 + 1; a2 < ACTORS.length; a2++) {
          var act1 = ACTORS[a1], act2 = ACTORS[a2];
          var tc1 = topCfg[act1], tc2 = topCfg[act2];
          var gOld1 = 1 + tc1.c + (DATA.weapons[act1][tc1.weapon].isFiveStar ? tc1.refinement : 0);
          var gOld2 = 1 + tc2.c + (DATA.weapons[act2][tc2.weapon].isFiveStar ? tc2.refinement : 0);
          var opts1 = actorOptions[act1], opts2 = actorOptions[act2];
          for (var p1 = 0; p1 < opts1.length; p1++) {
            var o1 = opts1[p1];
            if (Math.abs(o1.gold - gOld1) > 2) continue;
            if (maxRef > 1 && o1.is5 && tc1.weapon === o1.weapon && o1.c !== tc1.c && o1.ref !== tc1.refinement) continue;
            for (var p2 = 0; p2 < opts2.length; p2++) {
              var o2 = opts2[p2];
              if (o1.gold + o2.gold !== gOld1 + gOld2) continue;
              if (maxRef > 1 && o2.is5 && tc2.weapon === o2.weapon && o2.c !== tc2.c && o2.ref !== tc2.refinement) continue;
              var swapCand = cloneConfig(topCfg);
              swapCand[act1].c = o1.c;
              swapCand[act1].weapon = o1.weapon;
              swapCand[act1].refinement = o1.ref;
              swapCand[act2].c = o2.c;
              swapCand[act2].weapon = o2.weapon;
              swapCand[act2].refinement = o2.ref;
              insertBucket(evalFast(swapCand));
            }
          }
        }
      }
    }

    var curveByGold = [];
    var prevBest = null;
    for (var cg = minGold; cg <= targetGold; cg++) {
      var cArr = buckets[cg];
      if (!cArr || cArr.length === 0) continue;
      var bestItem = cArr[0];
      var fullSim = simulate(bestItem.config);
      var dDps = prevBest ? (fullSim.dps - prevBest.bestDps) : 0.0;
      var dPct = prevBest && prevBest.bestDps > 0 ? (dDps / prevBest.bestDps) * 100.0 : 0.0;
      var row = {
        gold: cg,
        bestDps: fullSim.dps,
        bestTotalDmg: fullSim.totalDmg,
        deltaDps: dDps,
        deltaPct: dPct,
        bestConfig: cloneConfig(bestItem.config),
        bestLabel: buildShortLabel(bestItem.config),
        upgradeFromPrev: describeUpgrade(prevBest ? prevBest.bestConfig : null, bestItem.config),
        simResult: fullSim
      };
      curveByGold.push(row);
      prevBest = row;
    }

    var pool = targetBucket.slice();
    if (pool.length < topN) {
      for (var bg = targetGold - 1; bg >= minGold && pool.length < topN * 2; bg--) {
        for (var bi2 = 0; bi2 < buckets[bg].length; bi2++) pool.push(buckets[bg][bi2]);
      }
    }
    pool.sort(function (a, b) { return b.dps - a.dps; });

    var topBuilds = [];
    var seenSigs = Object.create(null);
    for (var tb = 0; tb < pool.length && topBuilds.length < topN; tb++) {
      var pItem = pool[tb];
      if (seenSigs[pItem.sig]) continue;
      seenSigs[pItem.sig] = true;
      var simFull = (prevBest && pItem.sig === stateSignature(prevBest.bestConfig))
        ? prevBest.simResult
        : simulate(pItem.config);
      topBuilds.push({
        rank: topBuilds.length + 1,
        gold: pItem.gold,
        label: buildShortLabel(pItem.config),
        config: cloneConfig(pItem.config),
        dps: simFull.dps,
        totalDmg: simFull.totalDmg,
        hutaoShare: simFull.byActor.hutao.sharePct,
        summary: "总伤 " + Math.round(simFull.totalDmg).toLocaleString("en-US") + " · DPS " + Math.round(simFull.dps).toLocaleString("en-US") + " · 胡桃占比 " + simFull.byActor.hutao.sharePct.toFixed(1) + "%",
        simResult: simFull
      });
    }

    var tEnd = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    return {
      targetGold: targetGold,
      minGold: minGold,
      totalEvaluated: totalEvaluated,
      elapsedMs: Number((tEnd - tStart).toFixed(1)),
      topBuilds: topBuilds,
      curveByGold: curveByGold
    };
  }

  var DPS_ENGINE = {
    WEAPONS_META: WEAPONS_META,
    CONSTELLATION_META: CONSTELLATION_META,
    getDefaultConfig: getDefaultConfig,
    calcGoldCost: calcGoldCost,
    simulate: simulate,
    optimizeGoldBudget: optimizeGoldBudget
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = DPS_ENGINE;
  }
  root.DPS_ENGINE = DPS_ENGINE;
})(typeof window !== "undefined" ? window : globalThis);
