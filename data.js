/**
 * data.js — Genshin Impact v7.3.50 (Qixuan Accord) Team DPS Dataset
 * Team: Hu Tao / Pingmo / Yelan / Zhongli
 *
 * Verified live from gi.nanoka.cc / static.nanoka.cc v7.3.50
 * (data_hutao.json, data_pingmo.json, data_teammates.json + *_ext.json).
 * Includes full R1-R5 weapon refinement tables for all 8 weapons.
 * Pure classic script (no ES module syntax) for 100% file:// offline compatibility.
 */
(function (root) {
  "use strict";

  var GENSHIN_DATA = {
    meta: {
      gameVersion: "7.3.50",
      phase: "4_REFINEMENT_R1_R5",
      teamName: "胡桃 + 萍末 + 夜兰 + 钟离 (启玄小合仪/大合仪)"
    },

    kqmc: {
      flowerFlatHp: 4780.0,
      featherFlatAtk: 311.0,
      avgRoll: {
        hp_pct: 0.0496,
        atk_pct: 0.0496,
        def_pct: 0.0620,
        em: 19.82,
        er: 0.0551,
        cr: 0.0331,
        cd: 0.0662,
        flat_hp: 253.94,
        flat_atk: 16.54,
        flat_def: 19.68
      },
      mainStatVal: {
        hp_pct: 0.466,
        atk_pct: 0.466,
        def_pct: 0.583,
        em: 186.5,
        er: 0.518,
        cr: 0.311,
        cd: 0.622,
        elem_dmg: 0.466
      },
      maxRollsPerPiece: 6,
      totalPieces: 5
    },

    combatConstants: {
      ampBaseMult: {
        none: 1.0,
        vaporize_reverse: 1.5,
        vaporize_forward: 2.0,
        melt_reverse: 1.5,
        melt_forward: 2.0
      },
      auraDecayRate: 1.0 / 9.5,
      charLevelDefault: 90,
      maxDefReduction: 0.90
    },

    resonance: {
      hydroX2: { hp_pct: 0.25 },
      yelanA1ByDistinctElements: { 1: 0.06, 2: 0.12, 3: 0.18, 4: 0.30 }
    },

    characters: {
      hutao: {
        id: "10000046",
        name: "Hu Tao",
        nameZh: "胡桃",
        element: "Pyro",
        region: "Liyue",
        qixuan: "Radiant Yang",
        level: 90,
        baseStats: {
          hp: 15552.30662,
          atk: 106.43438,
          def: 876.151982,
          cr: 0.05,
          cd: 0.884, // 0.50 + 0.384 ascension
          em: 0,
          er: 1.0
        },
        talents: {
          na: {
            lv10: { n1: 0.836496, n2: 0.860894, n3: 1.089188, n4: 1.171094, ca: 2.42565, caStamina: 25.0 },
            lv13: { n1: 0.980352, n2: 1.008946, n3: 1.2765, n4: 1.372493, ca: 2.8428, caStamina: 25.0 }
          },
          e: {
            duration: 9.0,
            cd: 16.0,
            hpToAtkCapRatio: 4.0,
            bloodBlossomDuration: 8.0,
            bloodBlossomInterval: 4.0,
            lv10: { hpToAtkRatio: 0.06256, bloodBlossomDmg: 1.152 },
            lv13: { hpToAtkRatio: 0.07153, bloodBlossomDmg: 1.36 }
          },
          q: {
            energyCost: 60,
            cd: 15.0,
            lv10: { skillDmg: 4.93952, lowHpDmg: 6.1744 },
            lv13: { skillDmg: 5.64776, lowHpDmg: 7.0597 }
          }
        },
        passives: {
          a1CritRateAllies: 0.12,
          a1Duration: 8.0,
          a4LowHpPyroDmg: 0.44, // v7.3.50 (<50% HP)
          a4MidHpPyroDmg: 0.33,
          p4AccordNaOrigMult: 1.75, // +0.75
          p4AccordCaOrigMult: 1.10, // +0.10
          p4GrandAccordCd: 0.40
        },
        constellations: {
          1: {
            name: "赤团开时斜飞去",
            brief: "E期间重击零体力；小合仪普攻/重击+33%伤，普攻叠蝶影消耗每层+30%ATK、满4层额外+380%ATK（限3次CA）",
            naCaDmgBonus: 0.33,
            umbraAtkPerStack: 0.30,
            umbra4StackExtraAtk: 3.80,
            umbraMaxStacks: 4,
            umbraMaxCasPerE: 3
          },
          2: {
            name: "最不安神晴又复雨",
            brief: "血梅香+10%HP；Q挂血梅香；小合仪普攻挂血梅香且A/重击命中受血梅香敌人分别+3%/3.33%当前HP伤害",
            bbMaxHpBonus: 0.10,
            accordNaMaxHpBonus: 0.03,
            accordCaMaxHpBonus: 0.0333
          },
          3: { name: "逗留采血色", brief: "E技能等级+3（Lv13）", ePlus3: true },
          4: {
            name: "伴君眠花房",
            brief: "击败挂血梅香敌人队友+12%暴击；Q额外造成450%攻击力火伤（v7.3.50）",
            defeatAlliesCr: 0.12,
            qExtraAtkMult: 4.50
          },
          5: { name: "无可奈何燃花作香", brief: "Q技能等级+3（Lv13）", qPlus3: true },
          6: {
            name: "幽蝶能留一缕芳",
            brief: "小合仪：HP<=50%每30s触发10s +100%暴击率，溢出每1%暴击率转+1.5%暴伤（上限+150%暴伤）；本表按30s CD在19s循环中1/2覆盖加权",
            critRateBonus: 1.00,
            overcapCrToCdRatio: 1.50,
            overcapCdMax: 1.50,
            duration: 10.0,
            cd: 30.0
          }
        },
        artifactSet: {
          id: "crimson_witch_4pc",
          name: "炽烈的炎之魔女 4件",
          pyro2pc: 0.15,
          stackPerE: 0.075,
          vapeBonus: 0.15
        }
      },

      pingmo: {
        id: "10000142",
        name: "Pingmo",
        nameZh: "萍末",
        element: "Hydro",
        region: "Liyue",
        qixuan: "Both",
        level: 90,
        baseStats: {
          hp: 12368.3699,
          atk: 358.7676,
          def: 810.8249,
          cr: 0.05,
          cd: 0.884, // 0.50 + 0.384 ascension
          em: 0,
          er: 1.0
        },
        talents: {
          e: {
            duration: 20.0,
            cd: 15.0,
            cleansingDuration: 20.0,
            cleansingMaxStacks: 5,
            enigmaBaseInterval: 3.2,
            lv10: { skillDmg: 1.7712, onFieldRatio: 1.31328, offFieldRatio: 0.5832, atkCap: 2500.0 },
            lv13: { skillDmg: 2.091, onFieldRatio: 1.5504, offFieldRatio: 0.6885, atkCap: 2500.0 }
          },
          q: {
            energyCost: 55,
            cd: 18.0,
            initialStacks: 3,
            zitherBaseInterval: 3.4,
            lv10: { skillDmg: 3.816, type1Dmg: 2.268, type2Dmg: 2.268, type3Dmg: 2.772 },
            lv13: { skillDmg: 4.505, type1Dmg: 2.6775, type2Dmg: 2.6775, type3Dmg: 3.2725 }
          }
        },
        passives: {
          a1IntervalReductionPerLiyue: 0.4,
          a1MaxLiyueStacks: 2,
          lakeLotusBaseCd: 3.0,
          mountainPavilionBaseCd: 4.0,
          a4ElemDmgPer100Atk: 0.016,
          a4MaxElemDmg: 0.40,
          a4Duration: 10.0,
          p4GrandAccordAtkPct: 0.30
        },
        constellations: {
          1: {
            name: "浪迹浮尘步天歌",
            brief: "涤尘ATK上限提至3000；元虚显化叠+10%ATK（至多3层）；A4存服真景+20%ATK（合计+50%自拐ATK）",
            atkCap: 3000.0,
            enigmaAtkPctPerStack: 0.10,
            enigmaMaxStacks: 3,
            a4SelfAtkPct: 0.20
          },
          2: {
            name: "凝神存思越灵河",
            brief: "涤尘增伤改为原本150%；非启玄队友也可共享涤尘层数",
            cleansingEffectMult: 1.5,
            shareAllAllies: true
          },
          3: { name: "云归不识花间客", brief: "E技能等级+3（Lv13）", ePlus3: true },
          4: {
            name: "风起青萍水上沤",
            brief: "元虚显化使附近敌人防御力降低30%，持续6秒（配A1全覆盖）",
            defShred: 0.30,
            defShredDuration: 6.0
          },
          5: { name: "星移斗转华胥梦", brief: "Q技能等级+3（Lv13）", qPlus3: true },
          6: {
            name: "郁仪结璘照古今",
            brief: "全队获得涤尘后3秒内暴伤+100%（A1全程续杯）；Q后8秒水附魔7次普攻+360%ATK",
            partyCleansingCdBonus: 1.00,
            partyCleansingCdDuration: 3.0,
            naInfusionAtkMult: 3.60,
            naInfusionHits: 7
          }
        },
        artifactSet: {
          id: "empyrean_sojourn_4pc",
          name: "遥天奉翠华引 4件",
          er2pc: 0.20,
          eqDmg4pc: 0.25,
          qixuanPartyElemDmg4pc: 0.30,
          duration: 10.0
        }
      },

      yelan: {
        id: "10000060",
        name: "Yelan",
        nameZh: "夜兰",
        element: "Hydro",
        region: "Liyue",
        qixuan: "Profound Yin",
        level: 90,
        baseStats: {
          hp: 14450.1749,
          atk: 243.9619,
          def: 547.9793,
          cr: 0.242, // 0.05 + 0.192 ascension
          cd: 0.50,
          em: 0,
          er: 1.0
        },
        talents: {
          na: {
            lv10: { barbHpPct: 0.208368 },
            lv13: { barbHpPct: 0.24599 }
          },
          e: {
            cd: 10.0,
            lv10: { skillHpPct: 0.407045 },
            lv13: { skillHpPct: 0.480539 }
          },
          q: {
            duration: 15.0,
            cd: 18.0,
            energyCost: 70,
            waveInternalCd: 1.0,
            arrowsPerWave: 3,
            lv10: { castHpPct: 0.131544, arrowHpPct: 0.087696 },
            lv13: { castHpPct: 0.155295, arrowHpPct: 0.10353 }
          }
        },
        passives: {
          a4BaseDmg: 0.01,
          a4PerSec: 0.035,
          a4MaxDmg: 0.50,
          a4AccordOffFieldRatio: 0.60,
          p4AccordBarbHpPct: 0.08,
          p4BarbCd: 4.0,
          p4GrandAccordBarbDmgBonus: 0.60
        },
        constellations: {
          1: {
            name: "与谋者，以局入局",
            brief: "E次数+1；E命中后全队+80精通（15s，v7.3.50）",
            extraECharge: 1,
            partyEmBonus: 80.0,
            partyEmDuration: 15.0
          },
          2: {
            name: "入彀者，多多益善",
            brief: "Q每1.8s额外水箭（14%HP，视作玲珑破局矢）；破局矢每次命中+4%A4增伤与上限（上限+40%）",
            extraArrowHpPct: 0.14,
            extraArrowCd: 1.8,
            a4StackGainPerBarb: 0.04,
            a4StackCap: 0.40
          },
          3: { name: "晃盅者，琼畟药骰", brief: "Q技能等级+3（Lv13）", qPlus3: true },
          4: {
            name: "诓惑者，接树移花",
            brief: "络命丝每个标记全队+15%HP（上限60%）；对单Boss 2×E（含C1）叠2层+30%HP",
            hpPctPerMark: 0.15,
            maxMarks: 4,
            duration: 25.0
          },
          5: { name: "坐庄者，三仙戏法", brief: "E技能等级+3（Lv13）", ePlus3: true },
          6: {
            name: "取胜者，大小通吃",
            brief: "Q后5发运筹破局矢（156%破局矢伤害，视作CA）；小合仪破局矢/玲珑破局矢暴伤+100%",
            mastermindArrows: 5,
            mastermindBarbMult: 1.56,
            accordBarbCdBonus: 1.00
          }
        },
        artifactSet: {
          id: "emblem_4pc",
          name: "绝缘之旗印 4件",
          er2pc: 0.20,
          qDmgPerEr: 0.25,
          qDmgMax: 0.75
        }
      },

      zhongli: {
        id: "10000030",
        name: "Zhongli",
        nameZh: "钟离",
        element: "Geo",
        region: "Liyue",
        qixuan: "Both",
        level: 90,
        baseStats: {
          hp: 14695.0932,
          atk: 251.1373,
          def: 737.8122,
          cr: 0.05,
          cd: 0.50,
          em: 0,
          er: 1.0,
          geoDmgBonus: 0.288
        },
        talents: {
          e: {
            steleDuration: 30.0,
            steleTickInterval: 2.0,
            shieldDuration: 20.0,
            jadeShieldResShred: 0.20,
            lv10: { holdDmg: 1.44, steleDmg: 0.288, resDmg: 0.576 },
            lv13: { holdDmg: 1.70, steleDmg: 0.34, resDmg: 0.68 }
          },
          q: {
            energyCost: 40,
            cd: 12.0,
            lv10: { skillDmg: 8.9972 },
            lv13: { skillDmg: 10.84 }
          }
        },
        passives: {
          a4NaCaPaHpFlat: 0.0139,
          a4SkillHpFlat: 0.019,
          a4BurstHpFlat: 0.33,
          p4EmpyreanHpDmg: 0.259,
          p4EmpyreanCd: 1.8,
          p4ResShredPer1000Hp: 0.0025,
          p4MaxResShred: 0.10,
          p4ResShredDuration: 6.0,
          p4GrandAccordShieldStrength: 0.25
        },
        constellations: {
          1: {
            name: "岩者，六合引之为骨",
            brief: "可同时存在2根岩脊；小合仪2柱范围内天极共鸣伤害提升至130%",
            empyreanDmgMult: 1.30
          },
          2: {
            name: "石者，八荒韫玉而明",
            brief: "Q赋予玉璋护盾；小合仪玉璋护盾庇护下的场上角色造成伤害提高50%",
            shieldedDmgBonus: 0.50
          },
          3: { name: "圭璋，暝仍不移其晖", brief: "E技能等级+3（Lv13）", ePlus3: true },
          4: {
            name: "黄琮，破而不夺其坚",
            brief: "Q范围+20%、石化+2s、伤害+200%，Q后钟离HP+50%（19s紧凑轴默认省Q）",
            qDmgBonus: 2.00,
            qSelfHpBonus: 0.50,
            qSelfHpDuration: 15.0
          },
          5: { name: "苍璧，驱之长昭天理", brief: "Q技能等级+3（Lv13）", qPlus3: true },
          6: {
            name: "金玉，礼予天地四方",
            brief: "护盾受击回血；小合仪岩脊共鸣获天遒煌煌，下击召唤岩枪造成59%HP岩伤（3.8s CD）",
            splendorHpPct: 0.59,
            splendorCd: 3.8
          }
        },
        artifactSet: {
          id: "tenacity_4pc",
          name: "千岩牢固 4件",
          hp2pc: 0.20,
          partyAtk4pc: 0.20,
          shieldStrength4pc: 0.30,
          duration4pc: 3.0
        }
      }
    },

    weapons: {
      hutao: {
        fjords_r5: {
          id: "fjords_r5",
          weaponId: "13424",
          name: "峡湾长歌",
          shortName: "峡湾",
          gold: 0,
          rarity: 4,
          isFiveStar: false,
          defaultRefinement: 5,
          baseAtk: 509.605949,
          substat: { cr: 0.27564 },
          brief: "4★ 0金 · 510白值, 27.6%暴击, 3元素队伍+120~240精通",
          refinementBriefs: [
            "4★ 0金 · 精1：510白值, 27.6%暴击, 3元素队伍 +120 精通",
            "4★ 0金 · 精2：510白值, 27.6%暴击, 3元素队伍 +150 精通",
            "4★ 0金 · 精3：510白值, 27.6%暴击, 3元素队伍 +180 精通",
            "4★ 0金 · 精4：510白值, 27.6%暴击, 3元素队伍 +210 精通",
            "4★ 0金 · 精5：510白值, 27.6%暴击, 3元素队伍 +240 精通"
          ],
          refinements: {
            1: { emAt3DistinctElements: 120.0 },
            2: { emAt3DistinctElements: 150.0 },
            3: { emAt3DistinctElements: 180.0 },
            4: { emAt3DistinctElements: 210.0 },
            5: { emAt3DistinctElements: 240.0 }
          },
          passive: { emAt3DistinctElements: 240.0 }
        },
        homa_r1: {
          id: "homa_r1",
          weaponId: "13501",
          name: "护摩之杖",
          shortName: "护摩",
          gold: 1,
          rarity: 5,
          isFiveStar: true,
          defaultRefinement: 1,
          baseAtk: 608.074597,
          substat: { cd: 0.661536 },
          brief: "5★ 1金/精 · 608白值, 66.2%暴伤, +20%~40%HP, 半血1.8%~3.4%HP转攻",
          refinementBriefs: [
            "5★ 1金 · 精1：+20%HP, 半血总计 1.8%HP转攻击 (0.8%+1.0%)",
            "5★ 2金 · 精2：+25%HP, 半血总计 2.2%HP转攻击 (1.0%+1.2%)",
            "5★ 3金 · 精3：+30%HP, 半血总计 2.6%HP转攻击 (1.2%+1.4%)",
            "5★ 4金 · 精4：+35%HP, 半血总计 3.0%HP转攻击 (1.4%+1.6%)",
            "5★ 5金 · 精5：+40%HP, 半血总计 3.4%HP转攻击 (1.6%+1.8%)"
          ],
          refinements: {
            1: { hpPct: 0.20, hpToAtkBase: 0.008, hpToAtkLowHp: 0.010 },
            2: { hpPct: 0.25, hpToAtkBase: 0.010, hpToAtkLowHp: 0.012 },
            3: { hpPct: 0.30, hpToAtkBase: 0.012, hpToAtkLowHp: 0.014 },
            4: { hpPct: 0.35, hpToAtkBase: 0.014, hpToAtkLowHp: 0.016 },
            5: { hpPct: 0.40, hpToAtkBase: 0.016, hpToAtkLowHp: 0.018 }
          },
          passive: { hpPct: 0.20, hpToAtkBase: 0.008, hpToAtkLowHp: 0.010 }
        }
      },
      pingmo: {
        fav_lance_r5: {
          id: "fav_lance_r5",
          weaponId: "13407",
          name: "西风长枪",
          shortName: "西风",
          gold: 0,
          rarity: 4,
          isFiveStar: false,
          defaultRefinement: 5,
          baseAtk: 564.783724,
          substat: { er: 0.306268 },
          brief: "4★ 0金 · 565白值, 30.6%充能, 暴击产球减全队充能压",
          refinementBriefs: [
            "4★ 0金 · 精1：565白值, 30.6%充能, 暴击60%产球 (12s CD)",
            "4★ 0金 · 精2：565白值, 30.6%充能, 暴击70%产球 (10.5s CD)",
            "4★ 0金 · 精3：565白值, 30.6%充能, 暴击80%产球 (9s CD)",
            "4★ 0金 · 精4：565白值, 30.6%充能, 暴击90%产球 (7.5s CD)",
            "4★ 0金 · 精5：565白值, 30.6%充能, 暴击100%产球 (6s CD)"
          ],
          refinements: {
            1: { critChance: 0.6, cd: 12.0 },
            2: { critChance: 0.7, cd: 10.5 },
            3: { critChance: 0.8, cd: 9.0 },
            4: { critChance: 0.9, cd: 7.5 },
            5: { critChance: 1.0, cd: 6.0 }
          },
          passive: {}
        },
        pingmo_sig_r1: {
          id: "pingmo_sig_r1",
          weaponId: "13518",
          name: "萍末专武 (13518)",
          shortName: "萍专",
          gold: 1,
          rarity: 5,
          isFiveStar: true,
          defaultRefinement: 1,
          baseAtk: 674.334546,
          substat: { cr: 0.220512 },
          brief: "5★ 1金/精 · 674白值, 22.1%暴击, 璃月共享+20%~40%ATK 与 +20%~48%元素伤",
          refinementBriefs: [
            "5★ 1金 · 精1：仙音全队+20%ATK, 仙律全队+20%全元素伤 (+2能量/2s)",
            "5★ 2金 · 精2：仙音全队+25%ATK, 仙律全队+27%全元素伤 (+2能量/2s)",
            "5★ 3金 · 精3：仙音全队+30%ATK, 仙律全队+34%全元素伤 (+2能量/2s)",
            "5★ 4金 · 精4：仙音全队+35%ATK, 仙律全队+41%全元素伤 (+2能量/2s)",
            "5★ 5金 · 精5：仙音全队+40%ATK, 仙律全队+48%全元素伤 (+2能量/2s)"
          ],
          refinements: {
            1: { partyAtkPct: 0.20, atkDur: 20.0, partyElemDmgBonus: 0.20, cadenceDur: 4.0, cadenceTriggerCd: 2.0, energyPerProc: 2.0 },
            2: { partyAtkPct: 0.25, atkDur: 20.0, partyElemDmgBonus: 0.27, cadenceDur: 4.0, cadenceTriggerCd: 2.0, energyPerProc: 2.0 },
            3: { partyAtkPct: 0.30, atkDur: 20.0, partyElemDmgBonus: 0.34, cadenceDur: 4.0, cadenceTriggerCd: 2.0, energyPerProc: 2.0 },
            4: { partyAtkPct: 0.35, atkDur: 20.0, partyElemDmgBonus: 0.41, cadenceDur: 4.0, cadenceTriggerCd: 2.0, energyPerProc: 2.0 },
            5: { partyAtkPct: 0.40, atkDur: 20.0, partyElemDmgBonus: 0.48, cadenceDur: 4.0, cadenceTriggerCd: 2.0, energyPerProc: 2.0 }
          },
          passive: { partyAtkPct: 0.20, atkDur: 20.0, partyElemDmgBonus: 0.20, cadenceDur: 4.0, cadenceTriggerCd: 2.0, energyPerProc: 2.0 }
        }
      },
      yelan: {
        fav_warbow_r5: {
          id: "fav_warbow_r5",
          weaponId: "15401",
          name: "西风猎弓",
          shortName: "西风",
          gold: 0,
          rarity: 4,
          isFiveStar: false,
          defaultRefinement: 5,
          baseAtk: 454.3632,
          substat: { er: 0.612532 },
          brief: "4★ 0金 · 454白值, 61.3%充能, 暴击产无色微粒",
          refinementBriefs: [
            "4★ 0金 · 精1：454白值, 61.3%充能, 暴击60%产球 (12s CD)",
            "4★ 0金 · 精2：454白值, 61.3%充能, 暴击70%产球 (10.5s CD)",
            "4★ 0金 · 精3：454白值, 61.3%充能, 暴击80%产球 (9s CD)",
            "4★ 0金 · 精4：454白值, 61.3%充能, 暴击90%产球 (7.5s CD)",
            "4★ 0金 · 精5：454白值, 61.3%充能, 暴击100%产球 (6s CD)"
          ],
          refinements: {
            1: { critChance: 0.6, cd: 12.0 },
            2: { critChance: 0.7, cd: 10.5 },
            3: { critChance: 0.8, cd: 9.0 },
            4: { critChance: 0.9, cd: 7.5 },
            5: { critChance: 1.0, cd: 6.0 }
          },
          passive: {}
        },
        elegy_r1: {
          id: "elegy_r1",
          weaponId: "15503",
          name: "终末嗟叹之诗",
          shortName: "终末",
          gold: 1,
          rarity: 5,
          isFiveStar: true,
          defaultRefinement: 1,
          baseAtk: 608.0746,
          substat: { er: 0.55128 },
          brief: "5★ 1金/精 · 608白值, 55.1%充能, 自带+60~120精通, 触发+100~200精通与20%~40%ATK",
          refinementBriefs: [
            "5★ 1金 · 精1：自带+60精通; 4枚符印后12s全队 +100精通 +20%ATK",
            "5★ 2金 · 精2：自带+75精通; 4枚符印后12s全队 +125精通 +25%ATK",
            "5★ 3金 · 精3：自带+90精通; 4枚符印后12s全队 +150精通 +30%ATK",
            "5★ 4金 · 精4：自带+105精通; 4枚符印后12s全队 +175精通 +35%ATK",
            "5★ 5金 · 精5：自带+120精通; 4枚符印后12s全队 +200精通 +40%ATK"
          ],
          refinements: {
            1: { selfEm: 60.0, partyEm: 100.0, partyAtkPct: 0.20, duration: 12.0, sigilCd: 0.2, sigilsNeeded: 4 },
            2: { selfEm: 75.0, partyEm: 125.0, partyAtkPct: 0.25, duration: 12.0, sigilCd: 0.2, sigilsNeeded: 4 },
            3: { selfEm: 90.0, partyEm: 150.0, partyAtkPct: 0.30, duration: 12.0, sigilCd: 0.2, sigilsNeeded: 4 },
            4: { selfEm: 105.0, partyEm: 175.0, partyAtkPct: 0.35, duration: 12.0, sigilCd: 0.2, sigilsNeeded: 4 },
            5: { selfEm: 120.0, partyEm: 200.0, partyAtkPct: 0.40, duration: 12.0, sigilCd: 0.2, sigilsNeeded: 4 }
          },
          passive: { selfEm: 60.0, partyEm: 100.0, partyAtkPct: 0.20, duration: 12.0, sigilCd: 0.2, sigilsNeeded: 4 }
        }
      },
      zhongli: {
        black_tassel_r5: {
          id: "black_tassel_r5",
          weaponId: "13303",
          name: "黑缨枪",
          shortName: "黑缨",
          gold: 0,
          rarity: 3,
          isFiveStar: false,
          defaultRefinement: 5,
          baseAtk: 354.3794,
          substat: { hp_pct: 0.469199 },
          brief: "3★ 0金 · 354白值, 46.9%HP, 低门槛满4万HP吃满天极共鸣-10%全抗",
          refinementBriefs: [
            "3★ 0金 · 精1：354白值, 46.9%HP (对史莱姆+40%伤, Boss无额外触发)",
            "3★ 0金 · 精2：354白值, 46.9%HP (对史莱姆+50%伤, Boss无额外触发)",
            "3★ 0金 · 精3：354白值, 46.9%HP (对史莱姆+60%伤, Boss无额外触发)",
            "3★ 0金 · 精4：354白值, 46.9%HP (对史莱姆+70%伤, Boss无额外触发)",
            "3★ 0金 · 精5：354白值, 46.9%HP (对史莱姆+80%伤, Boss无额外触发)"
          ],
          refinements: {
            1: { slimeDmg: 0.4 },
            2: { slimeDmg: 0.5 },
            3: { slimeDmg: 0.6 },
            4: { slimeDmg: 0.7 },
            5: { slimeDmg: 0.8 }
          },
          passive: {}
        },
        zhongli_sig_r1: {
          id: "zhongli_sig_r1",
          weaponId: "13519",
          name: "钟离新专·岩之契 (13519)",
          shortName: "岩专",
          gold: 1,
          rarity: 5,
          isFiveStar: true,
          defaultRefinement: 1,
          baseAtk: 475.5893,
          substat: { cd: 1.10256 },
          brief: "5★ 1金/精 · 476白值, 110.3%暴伤, +16%~32%HP, 4万HP璃月增伤+42%~84%",
          refinementBriefs: [
            "5★ 1金 · 精1：+16%HP; 璃月每千血 +1.05%全伤 (4万HP封顶+42%给钟离与前台)",
            "5★ 2金 · 精2：+20%HP; 璃月每千血 +1.3125%全伤 (4万HP封顶+52.5%给钟离与前台)",
            "5★ 3金 · 精3：+24%HP; 璃月每千血 +1.575%全伤 (4万HP封顶+63%给钟离与前台)",
            "5★ 4金 · 精4：+28%HP; 璃月每千血 +1.8375%全伤 (4万HP封顶+73.5%给钟离与前台)",
            "5★ 5金 · 精5：+32%HP; 璃月每千血 +2.10%全伤 (4万HP封顶+84%给钟离与前台)"
          ],
          refinements: {
            1: { hpPct: 0.16, duration: 20.0, dmgPer1000HpBase: 0.007,   maxDmgBonusBase: 0.28, liyueBonusMult: 1.5, maxHpCapForBuff: 40000.0 },
            2: { hpPct: 0.20, duration: 20.0, dmgPer1000HpBase: 0.00875, maxDmgBonusBase: 0.35, liyueBonusMult: 1.5, maxHpCapForBuff: 40000.0 },
            3: { hpPct: 0.24, duration: 20.0, dmgPer1000HpBase: 0.0105,  maxDmgBonusBase: 0.42, liyueBonusMult: 1.5, maxHpCapForBuff: 40000.0 },
            4: { hpPct: 0.28, duration: 20.0, dmgPer1000HpBase: 0.01225, maxDmgBonusBase: 0.49, liyueBonusMult: 1.5, maxHpCapForBuff: 40000.0 },
            5: { hpPct: 0.32, duration: 20.0, dmgPer1000HpBase: 0.014,   maxDmgBonusBase: 0.56, liyueBonusMult: 1.5, maxHpCapForBuff: 40000.0 }
          },
          passive: { hpPct: 0.16, duration: 20.0, dmgPer1000HpBase: 0.007, maxDmgBonusBase: 0.28, liyueBonusMult: 1.5, maxHpCapForBuff: 40000.0 }
        }
      }
    },

    comboTimings: {
      fpsUnlock: {
        mode: "fpsUnlock",
        eCastToN1: 0.30,
        cycle4ACA: {
          offsets: [0.00, 0.21, 0.46, 1.08],
          caOffset: 1.32,
          cycleDur: 1.65,
          naHitlags: [0.006, 0.006, 0.006, 0.012],
          caHitlag: 0.02
        },
        cycle2ACA: {
          offsets: [0.00, 0.24],
          caOffset: 0.48,
          cycleDur: 0.78,
          naHitlags: [0.006, 0.006],
          caHitlag: 0.02
        },
        qOffsetAfterLastCa: 0.25,
        qHitDelayAfterLastCa: 0.65,
        qCastDur: 0.90
      },
      strict60fps: {
        mode: "strict60fps",
        eCastToN1: 0.37,
        cycle4ACA: {
          offsets: [0.00, 0.26, 0.56, 1.31],
          caOffset: 1.59,
          cycleDur: 2.03,
          naHitlags: [0.01, 0.01, 0.01, 0.02],
          caHitlag: 0.04
        },
        cycle2ACA: {
          offsets: [0.00, 0.26],
          caOffset: 0.55,
          cycleDur: 0.90,
          naHitlags: [0.01, 0.01],
          caHitlag: 0.04
        },
        qOffsetAfterLastCa: 0.25,
        qHitDelayAfterLastCa: 0.75,
        qCastDur: 1.15
      }
    },

    rotationTimestamps: {
      zlE: 0.0,
      zlEHitOffset: 0.50,
      pmE: 1.0,
      pmEHitOffset: 0.35,
      pmQ: 1.6,
      pmQHitOffset: 0.55,
      ylE: 2.6,
      ylE1HitOffset: 0.35,
      ylE2HitOffset: 0.75,
      ylQ: 3.4,
      ylQHitOffset: 0.45,
      htE: 4.2
    }
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = GENSHIN_DATA;
  }
  root.GENSHIN_DATA = GENSHIN_DATA;
})(typeof window !== "undefined" ? window : globalThis);
