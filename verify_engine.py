"""
verify_engine.py — Automated Formula, Constellation, Rotation, and Benchmark Suite
for data.js + engine.js (v7.3.50 Hu Tao + Pingmo + Yelan + Zhongli).

Executes Node.js directly against data.js and engine.js in the same directory
and validates Genshin mechanics, C0-C6 progressions, and Gold-Budget optimizer speed.
"""

import json
import subprocess
import sys
from pathlib import Path

WORKDIR = Path(__file__).resolve().parent


def run_node_script(js_body: str) -> dict:
    """Execute a JS snippet in Node with GENSHIN_DATA and DPS_ENGINE loaded."""
    wrapper = f"""
const DATA = require("./data.js");
const ENG = require("./engine.js");
const out = (() => {{
{js_body}
}})();
console.log(JSON.stringify(out));
"""
    proc = subprocess.run(
        ["node", "-e", wrapper],
        cwd=str(WORKDIR),
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"Node execution failed (rc={proc.returncode}):\nSTDERR:\n{proc.stderr}\nSTDOUT:\n{proc.stdout}")
    return json.loads(proc.stdout)


def approx_eq(a: float, b: float, tol: float = 1e-4, msg: str = "") -> None:
    if abs(a - b) > tol:
        raise AssertionError(f"{msg}: expected {b}, got {a} (diff={abs(a-b)})")


def main() -> int:
    print("=== 1. Contract & Metadata Check ===")
    meta = run_node_script("""
      const cfg = ENG.getDefaultConfig();
      const gDefault = ENG.calcGoldCost(cfg);
      const minCfg = ENG.getDefaultConfig();
      minCfg.hutao.c = 0; minCfg.hutao.weapon = "fjords_r5";
      minCfg.pingmo.c = 0; minCfg.pingmo.weapon = "fav_lance_r5";
      minCfg.yelan.c = 0; minCfg.yelan.weapon = "fav_warbow_r5";
      minCfg.zhongli.c = 0; minCfg.zhongli.weapon = "black_tassel_r5";
      const gMin = ENG.calcGoldCost(minCfg);
      const maxCfg = ENG.getDefaultConfig();
      for (const a of ["hutao", "pingmo", "yelan", "zhongli"]) maxCfg[a].c = 6;
      const gMaxR1 = ENG.calcGoldCost(maxCfg);
      const max48Cfg = ENG.getDefaultConfig();
      for (const a of ["hutao", "pingmo", "yelan", "zhongli"]) { max48Cfg[a].c = 6; max48Cfg[a].refinement = 5; }
      const gMax48 = ENG.calcGoldCost(max48Cfg);
      const fourStarR1 = ENG.getDefaultConfig();
      fourStarR1.hutao.c = 0; fourStarR1.hutao.weapon = "fjords_r5"; fourStarR1.hutao.refinement = 1;
      fourStarR1.pingmo.c = 0; fourStarR1.pingmo.weapon = "fav_lance_r5"; fourStarR1.pingmo.refinement = 1;
      fourStarR1.yelan.c = 0; fourStarR1.yelan.weapon = "fav_warbow_r5"; fourStarR1.yelan.refinement = 1;
      fourStarR1.zhongli.c = 0; fourStarR1.zhongli.weapon = "black_tassel_r5"; fourStarR1.zhongli.refinement = 1;
      const gMinR1 = ENG.calcGoldCost(fourStarR1);
      return {
        phase: DATA.meta.phase,
        weaponsMeta: ENG.WEAPONS_META,
        conMetaCounts: Object.fromEntries(Object.entries(ENG.CONSTELLATION_META).map(([k, v]) => [k, v.length])),
        cfg, gDefault, gMin, gMinR1, gMax: gMaxR1, gMax48
      };
    """)
    assert meta["phase"] == "4_REFINEMENT_R1_R5", meta["phase"]
    for a in ("hutao", "pingmo", "yelan", "zhongli"):
        wlist = meta["weaponsMeta"][a]
        assert len(wlist) == 2, f"{a} weapon count={len(wlist)}"
        assert [w["gold"] for w in wlist] == [0, 1], f"{a} golds={[w['gold'] for w in wlist]}"
        for w in wlist:
            assert isinstance(w["isFiveStar"], bool)
            assert w["defaultRefinement"] == (1 if w["isFiveStar"] else 5)
            assert len(w["refinementBriefs"]) == 5
        assert meta["conMetaCounts"][a] == 6, f"{a} conMeta={meta['conMetaCounts'][a]}"
    assert meta["cfg"]["rotation"]["includeQ"] is True, "Default includeQ should be True (两轮一 Q)"
    assert meta["gMin"]["total"] == 4 and meta["gMinR1"]["total"] == 4
    assert meta["gDefault"]["total"] == 9
    assert meta["gMax"]["total"] == 32 and meta["gMax48"]["total"] == 48
    print(f"OK: Gold range {meta['gMin']['total']}..{meta['gMax']['total']} (R1) / {meta['gMax48']['total']} (R5), 4* R1==R5==4金, default={meta['gDefault']['total']}")

    print("\n=== 2. Default Config Simulation & Formula Parity ===")
    base = run_node_script("""
      const cfg = ENG.getDefaultConfig();
      const sim = ENG.simulate(cfg);
      const sampleHits = sim.hits.filter(h =>
        h.label.includes("4A#1 CA") || h.label.includes("4A#1 N1") ||
        h.label.includes("天极共鸣 #1") || h.label.includes("树下琴 #1") || h.label.includes("W1-A1")
      );
      return { simSummary: {
        totalDmg: sim.totalDmg, dps: sim.dps, critTotalDmg: sim.critTotalDmg,
        goldCost: sim.goldCost, selectedSands: sim.selectedSands,
        resolvedPanels: sim.resolvedPanels, byActor: sim.byActor, bySegment: sim.bySegment,
        hutaoMetrics: sim.hutaoMetrics, cleansingUsed: sim.cleansingUsed,
        activeBuffsSummary: sim.activeBuffsSummary, warnings: sim.warnings,
        hitCount: sim.hits.length
      }, sampleHits };
    """)
    ss = base["simSummary"]
    print(f"Default ({ss['goldCost']['total']}金, Lv110, FPS解锁): totalDmg={ss['totalDmg']:,.1f}, DPS={ss['dps']:,.1f}, sands={ss['selectedSands']}")
    print(f"Hu Tao Metrics: fits9s={ss['hutaoMetrics']['fitsIn9sE']}, eTimer={ss['hutaoMetrics']['eTimerElapsed']}s, CA={ss['hutaoMetrics']['caVaped']}/{ss['hutaoMetrics']['caTotal']}, NA={ss['hutaoMetrics']['naVaped']}/{ss['hutaoMetrics']['naTotal']}")
    print(f"ByActor shares: " + ", ".join(f"{k}={v['sharePct']:.1f}%" for k, v in ss["byActor"].items()))
    print(f"Zhongli Panel HP={ss['resolvedPanels']['zhongli']['hp']} (Sig+P4 cap=40000), Pingmo ATK={ss['resolvedPanels']['pingmo']['atk']}")
    assert ss["hutaoMetrics"]["fitsIn9sE"] is True
    assert ss["hutaoMetrics"]["caTotal"] == 8 and ss["hutaoMetrics"]["caVaped"] >= 4
    assert ss["hutaoMetrics"]["naTotal"] == 22
    assert ss["resolvedPanels"]["hutao"]["atkInE"] > 3500
    assert set(ss["bySegment"].keys()) == {"setup", "seg1", "seg2", "post"}
    assert set(ss["byActor"].keys()) == {"hutao", "pingmo", "yelan", "zhongli"}
    # Check DEFMult at Lv110 vs Lv90 char (0 shred): 190 / 400 = 0.475; RESMult with -0.30 shred on 0.10 base = 1.10
    # Verify Zhongli 13519 does NOT buff off-field Pingmo or Yelan
    pm_hit = next(h for h in base["sampleHits"] if h["actor"] == "pingmo")
    yl_hit = next(h for h in base["sampleHits"] if h["actor"] == "yelan")
    ht_ca1 = next(h for h in base["sampleHits"] if h["label"] == "4A#1 CA")
    print(f"Sample DMG%: HuTao CA1={ht_ca1['dmgBonus']*100:.1f}%, Pingmo T3={pm_hit['dmgBonus']*100:.1f}%, Yelan W1A1={yl_hit['dmgBonus']*100:.1f}%")
    assert ht_ca1["dmgBonus"] > yl_hit["dmgBonus"], "Active Hu Tao must receive Zhongli 13519 while off-field Yelan does not"

    print("\n=== 2B. Verifier Audit Regression Tests (Fixes #1-#5) ===")
    audit = run_node_script("""
      const c1 = ENG.getDefaultConfig();
      const sC1 = ENG.simulate(c1);
      const c0 = ENG.getDefaultConfig(); c0.hutao.c = 0;
      const sC0 = ENG.simulate(c0);

      const c60 = ENG.getDefaultConfig(); c60.rotation.fpsUnlock = false;
      const s60 = ENG.simulate(c60);
      const physHits = s60.hits.filter(h => h.actor === "hutao" && h.element === "Physical");

      const lotusPav = sC1.hits.filter(h => h.actor === "pingmo" && (h.label.includes("池中荷") || h.label.includes("山中亭")));

      const cNoSt = ENG.getDefaultConfig(); cNoSt.rotation.steleHitsBoss = false;
      const sNoSt = ENG.simulate(cNoSt);
      const empyNoSt = sNoSt.hits.filter(h => h.label.includes("天极共鸣"));
      const resNoSt = sNoSt.hits.filter(h => h.label.includes("岩脊共鸣"));

      const cPmC3 = ENG.getDefaultConfig(); cPmC3.pingmo.c = 3;
      const cPmC4 = ENG.getDefaultConfig(); cPmC4.pingmo.c = 4;
      const qPmC3 = ENG.simulate(cPmC3).hits.find(h => h.label === "萍末 Q");
      const qPmC4 = ENG.simulate(cPmC4).hits.find(h => h.label === "萍末 Q");
      const cYlC2 = ENG.getDefaultConfig(); cYlC2.yelan.c = 2;
      const sYlC2 = ENG.simulate(cYlC2);

      return {
        c1Umbra: sC1.hutaoMetrics.umbraCaAvg,
        c0Umbra: sC0.hutaoMetrics.umbraCaAvg,
        physCount: physHits.length,
        maxPhysDmgBonus: physHits.length ? Math.max(...physHits.map(h => h.dmgBonus)) : 0,
        lotusPavCount: lotusPav.length,
        empyNoStCount: empyNoSt.length,
        resNoStCount: resNoSt.length,
        qPmC3Dmg: qPmC3.expectedDmg,
        qPmC4Dmg: qPmC4.expectedDmg,
        ylC0Vape: sC1.hutaoMetrics.caVaped,
        ylC2Vape: sYlC2.hutaoMetrics.caVaped
      };
    """)
    assert audit["c1Umbra"] > 0 and audit["c0Umbra"] == 0.0, f"Timeline cache Umbra leak: {audit}"
    assert audit["physCount"] >= 4 and audit["maxPhysDmgBonus"] < 1.0, f"Physical DMG% leak in 60fps: {audit}"
    assert audit["lotusPavCount"] <= 7, f"Too many Lotus+Pavilion hits sharing 2.4s Enigma pool: {audit['lotusPavCount']}"
    assert audit["empyNoStCount"] >= 6 and audit["resNoStCount"] == 0, f"steleHitsBoss=false scope wrong: {audit}"
    approx_eq(audit["qPmC4Dmg"], audit["qPmC3Dmg"], tol=1e-3, msg="Pingmo C4 DEF shred must not buff pre-Enigma Pingmo Q cast")
    assert audit["ylC2Vape"] > audit["ylC0Vape"], f"Yelan C2 must improve CA Vape rate: {audit}"
    print(f"Audit Regressions OK: C0_umbra=0, PhysMaxDmg%={audit['maxPhysDmgBonus']*100:.1f}%, Lotus+Pav={audit['lotusPavCount']}, NoStele Empyrean={audit['empyNoStCount']}/Res={audit['resNoStCount']}, PmQ_C3==C4={audit['qPmC4Dmg']:.1f}, YlVape C0={audit['ylC0Vape']}->C2={audit['ylC2Vape']}")

    print("\n=== 3. Toggles & Constellation Matrix (C0-C6 All 4 Characters) ===")
    matrix = run_node_script("""
      const results = {};
      function simMod(fn) {
        const c = ENG.getDefaultConfig();
        fn(c);
        const s = ENG.simulate(c);
        return {
          dps: s.dps, totalDmg: s.totalDmg, sands: s.selectedSands,
          htShare: s.byActor.hutao.sharePct, fits9s: s.hutaoMetrics.fitsIn9sE,
          caVaped: s.hutaoMetrics.caVaped, warnings: s.warnings.length
        };
      }
      results.fps60 = simMod(c => { c.rotation.fpsUnlock = false; });
      results.noStele = simMod(c => { c.rotation.steleHitsBoss = false; });
      results.noQ = simMod(c => { c.rotation.includeQ = false; });
      results.manual36 = simMod(c => { c.hutao.rollMode = "manual"; });
      results.rolls12 = simMod(c => { c.hutao.rolls = 12; });
      results.rolls48 = simMod(c => { c.hutao.rolls = 48; });
      results.hpSands = simMod(c => { c.hutao.sands = "hp_pct"; });
      results.emSands = simMod(c => { c.hutao.sands = "em"; });
      results.enemyLv100 = simMod(c => { c.enemy.level = 100; });
      results.fjords = simMod(c => { c.hutao.weapon = "fjords_r5"; c.hutao.refinement = 5; });
      results.favLance = simMod(c => { c.pingmo.weapon = "fav_lance_r5"; c.pingmo.refinement = 5; });
      results.favBow = simMod(c => { c.yelan.weapon = "fav_warbow_r5"; c.yelan.refinement = 5; });
      results.blackTassel = simMod(c => { c.zhongli.weapon = "black_tassel_r5"; c.zhongli.refinement = 5; });

      results.cons = {};
      for (const a of ["hutao", "pingmo", "yelan", "zhongli"]) {
        results.cons[a] = [];
        for (let lv = 0; lv <= 6; lv++) {
          const r = simMod(c => { c[a].c = lv; });
          results.cons[a].push({ c: lv, dps: r.dps, totalDmg: r.totalDmg });
        }
      }
      return results;
    """)
    assert matrix["fps60"]["fits9s"] is False and matrix["fps60"]["dps"] < ss["dps"]
    assert matrix["noStele"]["dps"] < ss["dps"]
    assert ss["dps"] > matrix["noQ"]["dps"], "Default two-rotation Q must exceed noQ"
    assert matrix["cons"]["hutao"][4]["dps"] > matrix["cons"]["hutao"][3]["dps"] + 1000.0, "Hu Tao C4 (+450% Q) must strictly beat C3 with 两轮一Q"
    assert matrix["cons"]["hutao"][5]["dps"] > matrix["cons"]["hutao"][4]["dps"] + 200.0, "Hu Tao C5 (Lv13 Q) must strictly beat C4 with 两轮一Q"
    assert matrix["rolls12"]["dps"] < ss["dps"] < matrix["rolls48"]["dps"]
    # Lv100 DEFMult 190/390 vs Lv110 190/400 => +2.564% exact ratio check
    approx_eq(matrix["enemyLv100"]["dps"] / ss["dps"], (190.0 / 390.0) / (190.0 / 400.0), tol=1e-4, msg="Lv100/Lv110 DEF ratio")
    print(f"Checks OK: 60fps DPS={matrix['fps60']['dps']:,.0f}, noStele={matrix['noStele']['dps']:,.0f}, noQ={matrix['noQ']['dps']:,.0f}, Fjords={matrix['fjords']['dps']:,.0f}")
    print(f"Weapons 0-gold: Fjords={matrix['fjords']['dps']:,.0f} (vs Homa {ss['dps']:,.0f}), FavLance={matrix['favLance']['dps']:,.0f}, FavBow={matrix['favBow']['dps']:,.0f}, BlackTassel={matrix['blackTassel']['dps']:,.0f}")

    for a in ("hutao", "pingmo", "yelan", "zhongli"):
        arr = matrix["cons"][a]
        line = " -> ".join(f"C{x['c']}:{x['dps']:,.0f}" for x in arr)
        print(f"  {a} C0..C6: {line}")
        for idx in range(1, len(arr)):
            assert arr[idx]["dps"] >= arr[idx - 1]["dps"] - 1e-6, f"{a} C{idx} dropped DPS!"

    # Verify Pingmo C4 DEF shred ratio (~+18.69% on Lv110 when all hits in 6s shred)
    pm_c3 = matrix["cons"]["pingmo"][3]["dps"]
    pm_c4 = matrix["cons"]["pingmo"][4]["dps"]
    c4_gain = pm_c4 / pm_c3 - 1.0
    print(f"Pingmo C3->C4 gain = +{c4_gain*100:.2f}% (theoretical full-uptime 30% DEF shred at Lv110 = +18.69%)")
    assert 0.175 < c4_gain < 0.195, f"Unexpected Pingmo C4 gain {c4_gain}"

    print("\n=== 4. Gold-Budget Optimizer & Speed Benchmark (<= 300ms target) ===")
    opt_bench = run_node_script("""
      const cfg = ENG.getDefaultConfig();
      const res8  = ENG.optimizeGoldBudget(cfg, { targetGold: 8,  useCurrentAsFloor: false, maxConstellation: 6, topN: 10 });
      const res12 = ENG.optimizeGoldBudget(cfg, { targetGold: 12, useCurrentAsFloor: false, maxConstellation: 6, topN: 10 });
      const res20 = ENG.optimizeGoldBudget(cfg, { targetGold: 20, useCurrentAsFloor: false, maxConstellation: 6, topN: 10 });
      const res32 = ENG.optimizeGoldBudget(cfg, { targetGold: 32, useCurrentAsFloor: false, maxConstellation: 6, topN: 10 });
      const resFloor = ENG.optimizeGoldBudget(cfg, { targetGold: 14, useCurrentAsFloor: true, maxConstellation: 4, topN: 5 });
      return {
        b8:  { ms: res8.elapsedMs, evals: res8.totalEvaluated, top1: res8.topBuilds[0], curveLen: res8.curveByGold.length, topLen: res8.topBuilds.length },
        b12: { ms: res12.elapsedMs, evals: res12.totalEvaluated, top1: res12.topBuilds[0], curve: res12.curveByGold.map(r => ({ g: r.gold, dps: r.bestDps, lbl: r.bestLabel, up: r.upgradeFromPrev })) },
        b20: { ms: res20.elapsedMs, evals: res20.totalEvaluated, top1: { gold: res20.topBuilds[0].gold, dps: res20.topBuilds[0].dps, label: res20.topBuilds[0].label } },
        b32: { ms: res32.elapsedMs, evals: res32.totalEvaluated, top1: { gold: res32.topBuilds[0].gold, dps: res32.topBuilds[0].dps, label: res32.topBuilds[0].label } },
        floor: { minG: resFloor.minGold, tgtG: resFloor.targetGold, top1: resFloor.topBuilds[0].label, cLen: resFloor.curveByGold.length }
      };
    """)
    for key in ("b8", "b12", "b20", "b32"):
        b = opt_bench[key]
        t1 = b["top1"]
        print(f"  target={key}: {b['ms']} ms, evals={b['evals']}, #1 ({t1['label']} @ {t1.get('gold', '?')}金) = {t1['dps']:,.1f} DPS")
        assert b["ms"] < 300.0, f"{key} exceeded 300ms budget ({b['ms']}ms)!"

    print("\n--- Optimal Gold Curve 4..12 ---")
    prev_d = 0.0
    for row in opt_bench["b12"]["curve"]:
        print(f"  {row['g']:2d}金: {row['dps']:9,.1f} DPS | {row['lbl']} | +{row['up']}")
        assert row["dps"] >= prev_d - 1.0, f"Non-monotonic curve at {row['g']}金"
        prev_d = row["dps"]

    print(f"\nFloor check (minG={opt_bench['floor']['minG']}, tgtG={opt_bench['floor']['tgtG']}): {opt_bench['floor']['top1']}")

    print("\n=== 5. Weapon Refinement (R1-R5) Scaling & 48-Gold Optimizer Benchmark ===")
    ref_res = run_node_script("""
      const weaponsToTest = [
        ["hutao", "homa_r1"],
        ["hutao", "fjords_r5"],
        ["yelan", "elegy_r1"],
        ["pingmo", "pingmo_sig_r1"],
        ["zhongli", "zhongli_sig_r1"]
      ];
      const progression = {};
      for (const [actor, wid] of weaponsToTest) {
        progression[wid] = [];
        for (let r = 1; r <= 5; r++) {
          const cfg = ENG.getDefaultConfig();
          cfg[actor].weapon = wid;
          cfg[actor].refinement = r;
          const sim = ENG.simulate(cfg);
          progression[wid].push({ r, dps: sim.dps, gold: sim.goldCost.total });
        }
      }

      const floorCfg = ENG.getDefaultConfig();
      floorCfg.hutao.refinement = 3; // Homa R3 floor -> 11 gold
      const floorRefRes = ENG.optimizeGoldBudget(floorCfg, { targetGold: 16, useCurrentAsFloor: true, maxRefinement: 5, topN: 5 });

      const opt48 = ENG.optimizeGoldBudget(ENG.getDefaultConfig(), {
        targetGold: 48,
        useCurrentAsFloor: false,
        maxConstellation: 6,
        maxRefinement: 5,
        topN: 10
      });

      return {
        progression,
        floorRef: {
          minGold: floorRefRes.minGold,
          top1Cfg: floorRefRes.topBuilds[0].config,
          top1Lbl: floorRefRes.topBuilds[0].label
        },
        opt48: {
          ms: opt48.elapsedMs,
          evals: opt48.totalEvaluated,
          minGold: opt48.minGold,
          targetGold: opt48.targetGold,
          curveLen: opt48.curveByGold.length,
          top1: { gold: opt48.topBuilds[0].gold, dps: opt48.topBuilds[0].dps, label: opt48.topBuilds[0].label },
          curveMilestones: opt48.curveByGold.filter(x => [4, 9, 12, 16, 24, 32, 40, 48].includes(x.gold)).map(x => ({ g: x.gold, dps: x.bestDps, lbl: x.bestLabel })),
          curveRaw: opt48.curveByGold.map(x => ({ g: x.gold, dps: x.bestDps }))
        }
      };
    """)

    for wid, rows in ref_res["progression"].items():
        summary_str = " -> ".join(f"R{x['r']}({x['gold']}金):{x['dps']:,.0f}" for x in rows)
        print(f"  {wid}: {summary_str}")
        for idx in range(1, len(rows)):
            assert rows[idx]["dps"] > rows[idx - 1]["dps"] + 100.0, f"{wid} R{idx+1} did not strictly increase DPS!"
        if wid == "fjords_r5":
            assert all(x["gold"] == 8 for x in rows), f"4-star Fjords gold changed across R1..R5: {rows}"
        else:
            assert [x["gold"] for x in rows] == [9, 10, 11, 12, 13], f"5-star {wid} gold mismatch: {rows}"

    assert ref_res["floorRef"]["minGold"] == 11
    assert ref_res["floorRef"]["top1Cfg"]["hutao"]["refinement"] >= 3
    print(f"Floor refinement lock OK (Homa R3 minGold=11): top1={ref_res['floorRef']['top1Lbl']}")

    o48 = ref_res["opt48"]
    print(f"48-Gold Optimizer (maxRef=5): {o48['ms']} ms, evals={o48['evals']}, curveLen={o48['curveLen']}, #1={o48['top1']['label']} ({o48['top1']['dps']:,.1f} DPS)")
    assert o48["ms"] < 400.0, f"48-gold maxRef=5 exceeded 400ms budget ({o48['ms']}ms)!"
    assert o48["curveLen"] == 45 and o48["top1"]["gold"] == 48
    # Verify maxRef=5 at 12金 matches or exceeds maxRef=1 at 12金 (no beam downgrade regression)
    b12_r1 = opt_bench["b12"]["top1"]["dps"]
    b12_r5 = next(x["dps"] for x in o48["curveMilestones"] if x["g"] == 12)
    assert b12_r5 >= b12_r1 - 1.0, f"maxRef=5 @ 12金 ({b12_r5:.1f}) regressed below maxRef=1 @ 12金 ({b12_r1:.1f})"
    prev_48 = 0.0
    for cRow in o48["curveRaw"]:
        assert cRow["dps"] >= prev_48 - 1.0, f"Non-monotonic 48-gold curve at {cRow['g']}金"
        prev_48 = cRow["dps"]
    for m in o48["curveMilestones"]:
        print(f"  {m['g']:2d}金: {m['dps']:10,.1f} DPS | {m['lbl']}")

    print("\n=== 6. Standing (basePanel) & Full-Buff (fullBuffPanel) Panel Parity ===")
    panel_res = run_node_script("""
      const cDef = ENG.getDefaultConfig();
      const sDef = ENG.simulate(cDef);

      const cHt0 = ENG.getDefaultConfig(); cHt0.hutao.c = 0;
      const sHt0 = ENG.simulate(cHt0);

      const cFj = ENG.getDefaultConfig(); cFj.hutao.weapon = "fjords_r5"; cFj.hutao.refinement = 5;
      const sFj = ENG.simulate(cFj);

      const cPm1 = ENG.getDefaultConfig(); cPm1.pingmo.c = 1;
      const sPm1 = ENG.simulate(cPm1);

      const cPm6 = ENG.getDefaultConfig(); cPm6.pingmo.c = 6;
      const sPm6 = ENG.simulate(cPm6);

      const cYl1 = ENG.getDefaultConfig(); cYl1.yelan.c = 1;
      const sYl1 = ENG.simulate(cYl1);

      const cYl2 = ENG.getDefaultConfig(); cYl2.yelan.c = 2;
      const sYl2 = ENG.simulate(cYl2);

      const cYl4 = ENG.getDefaultConfig(); cYl4.yelan.c = 4;
      const sYl4 = ENG.simulate(cYl4);

      const cZl2 = ENG.getDefaultConfig(); cZl2.zhongli.c = 2;
      const sZl2 = ENG.simulate(cZl2);

      const cZl5 = ENG.getDefaultConfig(); cZl5.zhongli.refinement = 5;
      const sZl5 = ENG.simulate(cZl5);

      const cEl5 = ENG.getDefaultConfig(); cEl5.yelan.refinement = 5;
      const sEl5 = ENG.simulate(cEl5);

      const cPmS5 = ENG.getDefaultConfig(); cPmS5.pingmo.refinement = 5;
      const sPmS5 = ENG.simulate(cPmS5);

      const cNoSt = ENG.getDefaultConfig(); cNoSt.rotation.steleHitsBoss = false;
      const sNoSt = ENG.simulate(cNoSt);

      const cMax48 = ENG.getDefaultConfig();
      for (const a of ["hutao", "pingmo", "yelan", "zhongli"]) { cMax48[a].c = 6; cMax48[a].refinement = 5; }
      const sMax48 = ENG.simulate(cMax48);

      const c60 = ENG.getDefaultConfig(); c60.rotation.fpsUnlock = false;
      const s60 = ENG.simulate(c60);

      const cCont = ENG.getDefaultConfig();
      cCont.pingmo.rolls = 4; cCont.pingmo.weapon = "fav_lance_r5"; cCont.pingmo.refinement = 5; cCont.rotation.steleHitsBoss = false;
      const sCont = ENG.simulate(cCont);

      const cHt2 = ENG.getDefaultConfig(); cHt2.hutao.c = 2;
      const sHt2 = ENG.simulate(cHt2);
      const cHt1 = ENG.getDefaultConfig(); cHt1.hutao.c = 1;
      const sHt1 = ENG.simulate(cHt1);

      const cPm1Fav = ENG.getDefaultConfig(); cPm1Fav.pingmo.c = 1; cPm1Fav.pingmo.weapon = "fav_lance_r5"; cPm1Fav.pingmo.refinement = 5; cPm1Fav.rotation.steleHitsBoss = false;
      const sPm1Fav = ENG.simulate(cPm1Fav);
      const cPm0Fav = ENG.getDefaultConfig(); cPm0Fav.pingmo.c = 0; cPm0Fav.pingmo.weapon = "fav_lance_r5"; cPm0Fav.pingmo.refinement = 5; cPm0Fav.rotation.steleHitsBoss = false;
      const sPm0Fav = ENG.simulate(cPm0Fav);

      const cNoQ = ENG.getDefaultConfig(); cNoQ.rotation.includeQ = false;
      const sNoQ = ENG.simulate(cNoQ);

      const cHt3 = ENG.getDefaultConfig(); cHt3.hutao.c = 3;
      const sHt3 = ENG.simulate(cHt3);
      const cHt4 = ENG.getDefaultConfig(); cHt4.hutao.c = 4;
      const sHt4 = ENG.simulate(cHt4);
      const cHt5 = ENG.getDefaultConfig(); cHt5.hutao.c = 5;
      const sHt5 = ENG.simulate(cHt5);

      function hitLastCa(s) {
        return s.hits.filter(h => h.actor === "hutao" && h.category === "CA").slice(-1)[0];
      }

      return {
        def: {
          totalDmg: sDef.totalDmg,
          panels: sDef.resolvedPanels,
          lastCa: hitLastCa(sDef),
          qHit: sDef.hits.find(h => h.actor === "hutao" && h.category === "Q"),
          bbLate: sDef.hits.filter(h => h.label.includes("血梅香")).slice(-1)[0],
          buffs: sDef.activeBuffsSummary
        },
        noQ: { totalDmg: sNoQ.totalDmg },
        htQCons: {
          q3: sHt3.hits.find(h => h.actor === "hutao" && h.category === "Q").expectedDmg,
          q4: sHt4.hits.find(h => h.actor === "hutao" && h.category === "Q").expectedDmg,
          q5: sHt5.hits.find(h => h.actor === "hutao" && h.category === "Q").expectedDmg
        },
        ht0: { panels: sHt0.resolvedPanels, lastCa: hitLastCa(sHt0) },
        fj:  { panels: sFj.resolvedPanels },
        fps60: {
          panels: s60.resolvedPanels,
          inECr: s60.hits.find(h => h.label === "4A#1 CA").cr,
          physTailCr: s60.hits.find(h => h.actor === "hutao" && h.element === "Physical").cr
        },
        cont: { panels: sCont.resolvedPanels },
        ht2vs1: {
          n1Diff: sHt2.hits.find(h => h.label === "4A#1 N1").expectedDmg - sHt1.hits.find(h => h.label === "4A#1 N1").expectedDmg,
          n2Diff: sHt2.hits.find(h => h.label === "4A#1 N2").expectedDmg - sHt1.hits.find(h => h.label === "4A#1 N2").expectedDmg,
          ca1Diff: sHt2.hits.find(h => h.label === "4A#1 CA").expectedDmg - sHt1.hits.find(h => h.label === "4A#1 CA").expectedDmg
        },
        pm1Stacks: {
          qRatio: sPm1Fav.hits.find(h => h.label === "萍末 Q").expectedDmg / sPm0Fav.hits.find(h => h.label === "萍末 Q").expectedDmg,
          lotus1Ratio: sPm1Fav.hits.find(h => h.label === "萍末 池中荷 #1").expectedDmg / sPm0Fav.hits.find(h => h.label === "萍末 池中荷 #1").expectedDmg,
          zith1Ratio: sPm1Fav.hits.find(h => h.label === "萍末 树下琴 #1").expectedDmg / sPm0Fav.hits.find(h => h.label === "萍末 树下琴 #1").expectedDmg
        },
        pm1: { panels: sPm1.resolvedPanels },
        pm6: { panels: sPm6.resolvedPanels },
        yl1: { panels: sYl1.resolvedPanels },
        yl2: { panels: sYl2.resolvedPanels },
        yl4: { panels: sYl4.resolvedPanels },
        zl2: { panels: sZl2.resolvedPanels },
        zl5: { panels: sZl5.resolvedPanels },
        el5: { panels: sEl5.resolvedPanels },
        pmS5:{ panels: sPmS5.resolvedPanels },
        noSt:{ panels: sNoSt.resolvedPanels },
        max48:{ panels: sMax48.resolvedPanels, lastCa: hitLastCa(sMax48) }
      };
    """)

    elem_map = {"hutao": "火伤加成", "pingmo": "水伤加成", "yelan": "水伤加成", "zhongli": "岩伤加成"}
    req_base = {"hp", "atk", "cr", "cd", "em", "er", "elemDmg", "elemName"}
    req_full = req_base | {"extraDmgNote", "buffTags"}
    req_legacy = {"hp", "atk", "def", "em", "er", "cr", "cd", "elemDmg", "sands", "goblet", "circlet", "rolls"}

    def_p = panel_res["def"]["panels"]
    for a in ("hutao", "pingmo", "yelan", "zhongli"):
        row = def_p[a]
        assert req_legacy.issubset(row.keys()), f"{a} missing legacy keys"
        assert req_base.issubset(row["basePanel"].keys()), f"{a} missing basePanel keys"
        assert req_full.issubset(row["fullBuffPanel"].keys()), f"{a} missing fullBuffPanel keys"
        assert row["basePanel"]["elemName"] == elem_map[a] and row["fullBuffPanel"]["elemName"] == elem_map[a]
        assert isinstance(row["fullBuffPanel"]["extraDmgNote"], str) and len(row["fullBuffPanel"]["extraDmgNote"]) > 5
        assert isinstance(row["fullBuffPanel"]["buffTags"], list) and len(row["fullBuffPanel"]["buffTags"]) >= 5
        assert row["basePanel"]["hp"] == row["hp"] and row["basePanel"]["em"] == row["em"]
        assert row["basePanel"]["cr"] == row["cr"] and row["basePanel"]["cd"] == row["cd"]
        assert row["basePanel"]["er"] == row["er"] and row["basePanel"]["elemDmg"] == row["elemDmg"]
        # Non-Homa standing ATK matches legacy atk exactly
        if a != "hutao":
            assert row["basePanel"]["atk"] == row["atk"], f"{a} basePanel.atk != legacy atk"

    # Homa permanent 0.8% HP -> ATK in basePanel.atk; combat fullBuffPanel.atk === atkInE
    ht_def_b, ht_def_f = def_p["hutao"]["basePanel"], def_p["hutao"]["fullBuffPanel"]
    expected_ht_base_atk = round(def_p["hutao"]["atk"] + 27331 * 0.008)
    assert abs(ht_def_b["atk"] - round(def_p["hutao"]["atk"] + ht_def_b["hp"] * 0.008)) <= 1
    assert ht_def_f["atk"] == def_p["hutao"]["atkInE"], "Default C1 Hu Tao fullBuffPanel.atk != atkInE"
    assert panel_res["ht0"]["panels"]["hutao"]["fullBuffPanel"]["atk"] == panel_res["ht0"]["panels"]["hutao"]["atkInE"], "C0 Hu Tao fullBuffPanel.atk != atkInE"
    assert panel_res["max48"]["panels"]["hutao"]["fullBuffPanel"]["atk"] == panel_res["max48"]["panels"]["hutao"]["atkInE"], "C6 Hu Tao fullBuffPanel.atk != atkInE"

    # Hu Tao elemDmg matches peak non-C1 Pyro DMG% (accounting for Yelan A4 ramp from hit t=13.05s -> peak 50%/90%)
    for key, ht_c, yl_c in [("def", 1, 0), ("ht0", 0, 0), ("max48", 6, 6)]:
        p = panel_res[key]["panels"]["hutao"]
        ca = panel_res[key]["lastCa"]
        yl_elapsed = ca["time"] - 3.85
        yl_a4_peak = 90.0 if yl_c >= 2 else 50.0
        yl_a4_hit = min(yl_a4_peak, (24.0 if yl_c >= 2 else 0.0) + 1.0 + 3.5 * yl_elapsed)
        expected_non_c1_at_peak = ca["dmgBonus"] * 100.0 - (33.0 if ht_c >= 1 else 0.0) + (yl_a4_peak - yl_a4_hit)
        approx_eq(p["fullBuffPanel"]["elemDmg"], expected_non_c1_at_peak, tol=0.1, msg=f"{key} Hu Tao fullBuffPanel.elemDmg parity")

    # Fjords R5 permanent +240 EM in basePanel.em (+ Elegy +100 -> +340 in fullBuffPanel.em)
    fj_ht = panel_res["fj"]["panels"]["hutao"]
    assert fj_ht["basePanel"]["atk"] == fj_ht["atk"], "Fjords has no HP->ATK base passive"
    assert fj_ht["basePanel"]["em"] >= 240 and fj_ht["fullBuffPanel"]["em"] == fj_ht["basePanel"]["em"] + 100

    # Helper: combat buff delta (fullBuff - base) isolates exact active buffs even when KQMC substats rebalance
    def combat_delta(res_key: str, actor: str, stat: str) -> float:
        p = panel_res[res_key]["panels"][actor]
        return float(p["fullBuffPanel"][stat]) - float(p["basePanel"][stat])

    # Pingmo C1 (+50% baseAtk self) & Pingmo C6 (+100% CDMG to all 4 actors)
    pm1_f = panel_res["pm1"]["panels"]["pingmo"]["fullBuffPanel"]
    approx_eq(combat_delta("pm1", "pingmo", "atk") - combat_delta("def", "pingmo", "atk"), (358.7676 + 674.334546) * 0.50, tol=2.0, msg="Pingmo C1 +50% self ATK")
    assert pm1_f["atk"] >= 3000, f"Pingmo C1 expected >=3000 combat ATK for C1 cap, got {pm1_f['atk']}"
    pm6_p = panel_res["pm6"]["panels"]
    for a in ("pingmo", "yelan", "zhongli"):
        approx_eq(combat_delta("pm6", a, "cd"), 100.0, tol=0.1, msg=f"Pingmo C6 +100% CDMG on {a}")
    assert any("C4" in t for t in pm6_p["hutao"]["fullBuffPanel"]["buffTags"])

    # Yelan C1 (+80 EM), C2 (+40% on-field / +24% off-field A4 peak), C4 (+30% baseHp)
    for a in ("pingmo", "zhongli"):
        approx_eq(combat_delta("yl1", a, "em") - combat_delta("def", a, "em"), 80.0, tol=1.0, msg=f"Yelan C1 +80 EM on {a}")
    approx_eq(combat_delta("yl2", "hutao", "elemDmg") - combat_delta("def", "hutao", "elemDmg"), 40.0, tol=0.2, msg="Yelan C2 A4 +40% Hu Tao")
    approx_eq(combat_delta("yl2", "pingmo", "elemDmg") - combat_delta("def", "pingmo", "elemDmg"), 24.0, tol=0.2, msg="Yelan C2 A4 +24% off-field Pingmo")
    approx_eq(combat_delta("yl4", "zhongli", "hp"), 14695.0932 * 0.30, tol=2.0, msg="Yelan C4 +30% Zhongli HP")

    # Zhongli C2 (+50% on-field Hu Tao ONLY) & Zhongli 13519 R1->R5 (continuous HP/1000*2.10% up to 84% on Hu Tao & Zhongli ONLY)
    approx_eq(combat_delta("zl2", "hutao", "elemDmg") - combat_delta("def", "hutao", "elemDmg"), 50.0, tol=0.2, msg="Zhongli C2 +50% on Hu Tao")
    approx_eq(combat_delta("zl2", "pingmo", "elemDmg") - combat_delta("def", "pingmo", "elemDmg"), 0.0, tol=0.2, msg="Zhongli C2 must NOT buff off-field Pingmo")
    zl5_hp = panel_res["zl5"]["panels"]["zhongli"]["fullBuffPanel"]["hp"]
    assert zl5_hp >= 40000, f"Continuous optimizer scoring should push Zhongli R5 Sig >= 40,000 HP, got {zl5_hp}"
    expected_zl5_gain = min(84.0, (zl5_hp / 1000.0) * 2.10) - 42.0
    approx_eq(combat_delta("zl5", "hutao", "elemDmg") - combat_delta("def", "hutao", "elemDmg"), expected_zl5_gain, tol=0.2, msg="Zhongli 13519 R1->R5 Geo Contract on Hu Tao")
    approx_eq(combat_delta("zl5", "zhongli", "elemDmg") - combat_delta("def", "zhongli", "elemDmg"), expected_zl5_gain, tol=0.2, msg="Zhongli 13519 R1->R5 Geo Contract on Zhongli")
    approx_eq(combat_delta("zl5", "pingmo", "elemDmg") - combat_delta("def", "pingmo", "elemDmg"), 0.0, tol=0.2, msg="Zhongli 13519 must NOT buff off-field Pingmo")
    # Continuous Pingmo A4 check below 2500 ATK cap (rolls=4 Fav Lance noStele -> continuous (atk/100)*1.6%, not floored)
    cont_pm = panel_res["cont"]["panels"]["pingmo"]["fullBuffPanel"]
    expected_cont_elem = 46.6 + 30.0 + 30.0 + min(40.0, (cont_pm["atk"] / 100.0) * 1.6)
    approx_eq(cont_pm["elemDmg"], expected_cont_elem, tol=0.15, msg="Continuous Pingmo A4 scaling below cap")
    # Hu Tao C2 Blood Blossom applied on 4A#1 N1 -> 0 diff on N1, >0 on N2+ and CA1+
    approx_eq(panel_res["ht2vs1"]["n1Diff"], 0.0, tol=1e-4, msg="Hu Tao C2 4A#1 N1 applies BB without pre-existing BB bonus")
    assert panel_res["ht2vs1"]["n2Diff"] > 4000.0 and panel_res["ht2vs1"]["ca1Diff"] > 5000.0, f"Hu Tao C2 N2+/CA1+ should get BB MaxHP bonus: {panel_res['ht2vs1']}"
    # Pingmo C1 distinct 6s scenery stacks ramp strictly Q (0 Enigma) < Lotus #1 (2 distinct) < Zithersong #1 (3 distinct)
    pm1s = panel_res["pm1Stacks"]
    assert 1.0 < pm1s["qRatio"] < pm1s["lotus1Ratio"] < pm1s["zith1Ratio"], f"Pingmo C1 distinct scenery stacks unexpected: {pm1s}"
    # At max48 (Yelan C4 +30% HP pushes Zhongli >40k), 13519 R5 hits exact +84.0% cap: Hu Tao max48 elemDmg = 61.6+7.5+44+40+30+48+84+90+50 = 455.1
    assert panel_res["max48"]["panels"]["zhongli"]["fullBuffPanel"]["hp"] >= 40000
    approx_eq(panel_res["max48"]["panels"]["hutao"]["fullBuffPanel"]["elemDmg"], 455.1, tol=0.2, msg="Max48 Hu Tao fullBuffPanel.elemDmg hits exact 84% Zhongli Sig cap")

    # Elegy R1->R5 (+60 self EM on Yelan basePanel, +100 party EM on fullBuffPanel) & Pingmo Sig R1->R5 (+28% elemDmg)
    el5_p = panel_res["el5"]["panels"]
    assert el5_p["yelan"]["basePanel"]["em"] - def_p["yelan"]["basePanel"]["em"] == 60
    approx_eq(combat_delta("el5", "hutao", "em") - combat_delta("def", "hutao", "em"), 100.0, tol=1.0, msg="Elegy R1->R5 +100 party EM")
    approx_eq(combat_delta("pmS5", "hutao", "elemDmg") - combat_delta("def", "hutao", "elemDmg"), 28.0, tol=0.2, msg="Pingmo Sig R1->R5 +28% Hu Tao")
    approx_eq(combat_delta("pmS5", "pingmo", "elemDmg") - combat_delta("def", "pingmo", "elemDmg"), 28.0, tol=0.2, msg="Pingmo Sig R1->R5 +28% Pingmo")

    # Hu Tao A1 (+12% CR during Paramita Papilio [tHtE, eEnd] for all Qixuan incl. Hu Tao herself)
    approx_eq(panel_res["def"]["lastCa"]["cr"] * 100.0, ht_def_b["cr"] + 12.0, tol=0.15, msg="Hu Tao in-E hit must get A1 +12% CR")
    approx_eq(panel_res["def"]["bbLate"]["cr"] * 100.0, ht_def_b["cr"], tol=0.15, msg="Post-E Blood Blossom must NOT get A1 +12% CR")
    approx_eq(panel_res["fps60"]["inECr"] * 100.0, panel_res["fps60"]["panels"]["hutao"]["basePanel"]["cr"] + 12.0, tol=0.15, msg="60fps in-E hit gets A1 +12% CR")
    approx_eq(panel_res["fps60"]["physTailCr"] * 100.0, panel_res["fps60"]["panels"]["hutao"]["basePanel"]["cr"], tol=0.15, msg="60fps Physical post-E tail must NOT get A1 +12% CR")
    approx_eq(ht_def_f["cr"], ht_def_b["cr"] + 12.0, tol=0.1, msg="C1 Hu Tao fullBuffPanel.cr === basePanel.cr + 12.0")
    approx_eq(panel_res["ht0"]["panels"]["hutao"]["fullBuffPanel"]["cr"], panel_res["ht0"]["panels"]["hutao"]["basePanel"]["cr"] + 12.0, tol=0.1, msg="C0 Hu Tao fullBuffPanel.cr === basePanel.cr + 12.0")
    assert ht_def_f["cr"] <= 100.5 and fj_ht["fullBuffPanel"]["cr"] <= 100.5, f"Auto 36-roll overcapped CR: Homa={ht_def_f['cr']}%, Fjords={fj_ht['fullBuffPanel']['cr']}%"
    assert "胡桃A1+12%暴击" in ht_def_f["buffTags"], "Hu Tao fullBuffPanel.buffTags missing 胡桃A1+12%暴击"
    assert any("含胡桃" in b.get("effect", "") and "+12%暴击" in b.get("effect", "") for b in panel_res["def"]["buffs"]), "activeBuffsSummary missing Hu Tao A1 self+team description"

    # Hu Tao C6 + A1 peak CR/CD in max48 (+12% A1 + 100% C6 = +112% CR; overcap converted at 1.5x up to +150% CD)
    m48_ht_b, m48_ht_f = panel_res["max48"]["panels"]["hutao"]["basePanel"], panel_res["max48"]["panels"]["hutao"]["fullBuffPanel"]
    approx_eq(m48_ht_f["cr"] - m48_ht_b["cr"], 112.0, tol=0.1, msg="Hu Tao C6 + A1 (+112% CR)")
    assert m48_ht_f["cd"] > m48_ht_b["cd"] + 250.0, "Hu Tao C6 + Grand Accord + Pingmo C6 + overcap CR->CDMG expected >+250%"

    # Hu Tao 两轮一Q (0.5x single-pass Q weighting) parity & C4/C5 scaling
    q_hit = panel_res["def"]["qHit"]
    assert q_hit["label"] == "胡桃 Q (安神秘法·两轮一Q)", q_hit["label"]
    assert "两轮一Q均摊×0.5" in q_hit["notes"] and "单发期望" in q_hit["notes"], q_hit["notes"]
    q_diff = panel_res["def"]["totalDmg"] - panel_res["noQ"]["totalDmg"]
    approx_eq(q_diff, q_hit["expectedDmg"], tol=1.0, msg="includeQ:true vs false diff equals exact 0.5x Q hit")
    assert panel_res["htQCons"]["q4"] > panel_res["htQCons"]["q3"] * 1.60, "C4 Q should gain +450% ATK (~+73%)"
    assert panel_res["htQCons"]["q5"] > panel_res["htQCons"]["q4"] * 1.07, "C5 Q Lv13 should gain ~+8%"

    # steleHitsBoss = false removes Tenacity 4pc (+20% ATK) from fullBuffPanel
    approx_eq(combat_delta("noSt", "pingmo", "atk") - combat_delta("def", "pingmo", "atk"), -(358.7676 + 674.334546) * 0.20, tol=2.0, msg="steleHitsBoss=false removes Tenacity 4pc ATK")

    print(f"OK: All 4 actors' basePanel & fullBuffPanel verified! Default Hu Tao {ht_def_b['atk']}->{ht_def_f['atk']} ATK, {ht_def_b['cr']}%->{ht_def_f['cr']}% CR (in-E A1), {ht_def_b['elemDmg']}%->{ht_def_f['elemDmg']}% Pyro; Max48 Hu Tao {m48_ht_f['cr']}%/{m48_ht_f['cd']}%/{m48_ht_f['elemDmg']}%")

    print("\nALL PHASE 4 REFINEMENT, PANEL PARITY & OPTIMIZER VERIFICATION CHECKS PASSED!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
