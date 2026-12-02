import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.dirname(fileURLToPath(import.meta.url));
const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "data.js"), "utf8"), sandbox, { filename: "data.js" });
vm.runInContext(fs.readFileSync(path.join(root, "assess.js"), "utf8"), sandbox, { filename: "assess.js" });
vm.runInContext(fs.readFileSync(path.join(root, "engine.js"), "utf8"), sandbox, { filename: "engine.js" });

const data = sandbox.SET19;
const game = sandbox.TFT.create(data);

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("PASS", name);
  } catch (err) {
    console.error("FAIL", name);
    throw err;
  }
}

function namesOf(ids) {
  return ids.map((id) => {
    const u = game.byId[id];
    return u ? `${u.display}${u.unlock ? "(锁)" : ""}` : id;
  }).join(", ");
}

function allSuggestedIds(rec) {
  const out = new Set();
  (rec.next || []).forEach((r) => out.add(r.id));
  (rec.plans || []).forEach((p) => (p.adds || []).forEach((a) => out.add(typeof a === "string" ? a : a.id)));
  (rec.swaps || []).forEach((s) => out.add(s.inn));
  return out;
}

// ============================================================================
// 10-Scenario Set 19 Meta Self-Test Benchmark (DataTFT & Mobalytics comps)
// Covers: Vertical High Traits, Multi-Trait Flex Web, Low-Cost Reroll,
//         In-System High-Cost Upgrades, Emblem Pivots, and Locked-Unit Gating.
// ============================================================================

test("1. Vertical Ionic Spark (4/8 Lv8): detects vertical Ionic Spark, tops in-system unlocked cores, blocks unrelated locked units", () => {
  const board = [
    { id: "DA_Elise19", star: 2, items: [] },
    { id: "DA_Yunara19", star: 2, items: ["DA_GuinsoosRageblade", "DA_InfinityEdge"] },
    { id: "DA_Annie19", star: 2, items: ["DA_WarmogsArmor"] },
    { id: "DA_Lux19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "auto", allowLocked: true });
  assert.equal(rec.system.archetype, "vertical", "archetype: " + JSON.stringify(rec.system));
  assert.equal(rec.system.primaryIds[0], "DA_IonicSpark19", "primary should be Ionic Spark");

  const nextIds = rec.next.map((r) => r.id);
  const top3 = nextIds.slice(0, 3);
  const ionicNext = new Set(["DA_Shyvana19", "DA_Aurora19", "DA_Briar19", "DA_Jinx19", "DA_Tibbers19"]);
  assert.ok(top3.every((id) => ionicNext.has(id)), "top 3 nextBuys should all be Ionic Spark units, got: " + namesOf(nextIds));
  assert.equal(game.byId[nextIds[0]].unlock, null, "rank #1 should prefer unlocked Ionic Spark unit over locked ties, got: " + namesOf(nextIds));
  assert.equal(rec.next[0].systemTag, "体系核心");

  const all = allSuggestedIds(rec);
  for (const bad of ["DA_Ashe19", "DA_Kayle19", "DA_Vayne19", "DA_Thresh19", "DA_Zac19", "DA_Alune19", "DA_Samira19"]) {
    assert.equal(all.has(bad), false, `unrelated locked unit ${bad} leaked into Ionic Spark recommendations`);
  }
  assert.ok(rec.plans[0].board.filter((e) => game.byId[e.id].traits.includes("DA_IonicSpark19")).length >= 7,
    "top plan should push vertical 7 Ionic Spark: " + namesOf(rec.plans[0].adds.map((a) => a.id)));
});

test("2. Vertical Pentakill (4/8 Lv8): detects vertical Pentakill, ranks Viego & Kayle top 2, blocks unrelated Zac/Ashe", () => {
  const board = [
    { id: "DA_Olaf19", star: 2, items: [] },
    { id: "DA_Gnar19", star: 2, items: [] },
    { id: "DA_Karthus19", star: 1, items: [] },
    { id: "DA_Yorick19", star: 1, items: ["DA_WarmogsArmor"] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "auto", allowLocked: true });
  assert.equal(rec.system.archetype, "vertical");
  assert.equal(rec.system.primaryIds[0], "DA_Pentakill19");

  const nextIds = rec.next.map((r) => r.id);
  assert.ok(nextIds.slice(0, 2).includes("DA_Viego19"), "Viego (unlocked Pentakill) must be top 2: " + namesOf(nextIds));
  assert.ok(nextIds.slice(0, 2).includes("DA_Kayle19"), "Kayle (board-related Pentakill 4/4) must be top 2: " + namesOf(nextIds));

  const all = allSuggestedIds(rec);
  for (const bad of ["DA_Zac19", "DA_Ashe19", "DA_Jinx19", "DA_Alune19", "DA_Thresh19"]) {
    assert.equal(all.has(bad), false, `unrelated locked unit ${bad} leaked into Pentakill`);
  }
});

test("3. Vertical K/DA (4/8 Lv8, 6* K/DA): detects vertical K/DA, ranks Leona/Gragas/Evelynn top 3, blocks unrelated Vayne/Ashe", () => {
  const board = [
    { id: "DA_Neeko19", star: 2, items: [] },
    { id: "DA_Lillia19", star: 2, items: [] },
    { id: "DA_Kaisa19", star: 1, items: ["DA_GuinsoosRageblade"] },
    { id: "DA_Ahri19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "auto", allowLocked: true });
  assert.equal(rec.system.archetype, "vertical");
  assert.equal(rec.system.primaryIds[0], "DA_KDA19");

  const nextIds = rec.next.map((r) => r.id);
  const kdaRem = new Set(["DA_Leona19", "DA_Gragas19", "DA_Evelynn19"]);
  assert.ok(nextIds.slice(0, 3).every((id) => kdaRem.has(id)), "top 3 nextBuys should be remaining K/DA units (Leona/Gragas/Evelynn), got: " + namesOf(nextIds));
  assert.equal(nextIds[0], "DA_Leona19", "Leona (unlocked 4c tank, hits K/DA 7* + Bodyguard 2) should be #1, got: " + namesOf(nextIds));

  const all = allSuggestedIds(rec);
  for (const bad of ["DA_Vayne19", "DA_Ashe19", "DA_Jinx19", "DA_Kayle19", "DA_Zac19"]) {
    assert.equal(all.has(bad), false, `unrelated locked unit ${bad} leaked into K/DA`);
  }
});

test("4. Jazz Multi-Trait Flex Web (5/8 Lv8): detects flex_web, prioritizes multi-trait bridges, blocks unrelated locked units", () => {
  const board = [
    { id: "DA_Lucian19", star: 2, items: ["DA_InfinityEdge"] },
    { id: "DA_Bard19", star: 2, items: [] },
    { id: "DA_Galio19", star: 1, items: ["DA_WarmogsArmor"] },
    { id: "DA_Neeko19", star: 2, items: [] },
    { id: "DA_Ekko19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "auto", allowLocked: true });
  assert.equal(rec.system.archetype, "flex_web", "archetype: " + JSON.stringify(rec.system));
  assert.ok(rec.system.primaryIds.includes("DA_Jazz19"), "Jazz should be primary: " + JSON.stringify(rec.system));

  const nextIds = rec.next.map((r) => r.id);
  const all = allSuggestedIds(rec);
  for (const bad of ["DA_Ashe19", "DA_Jinx19", "DA_Kayle19", "DA_Vayne19", "DA_Zac19", "DA_Thresh19"]) {
    assert.equal(all.has(bad), false, `unrelated locked unit ${bad} leaked into Jazz Flex`);
  }
  // Top flex picks should activate at least 1 trait (ideally 2 traits or bridge tags)
  const topBuy = rec.next[0];
  assert.ok(topBuy && topBuy.reasons.length > 0, "top Jazz Flex buy must advance/activate traits: " + JSON.stringify(topBuy));
  const bestPlanActiveTraits = rec.plans[0].traits.length;
  assert.ok(bestPlanActiveTraits >= 5, "Jazz Flex plan should build >= 5 active traits, got " + bestPlanActiveTraits + ": " + rec.plans[0].traits.join(", "));
});

test("5. Malzahar Prodigy (5/8 Lv8): detects Prodigy core (not low-cost Ionic Spark), prioritizes Alune & Ahri, blocks unrelated Yasuo", () => {
  const board = [
    { id: "DA_Neeko19", star: 2, items: [] },
    { id: "DA_Lux19", star: 2, items: [] },
    { id: "DA_Malzahar19", star: 3, items: ["DA_BlueBuff", "DA_RabadonsDeathcap"] },
    { id: "DA_Ekko19", star: 2, items: [] },
    { id: "DA_Leona19", star: 1, items: ["DA_WarmogsArmor"] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "auto", allowLocked: true });
  assert.equal(rec.system.primaryIds[0], "DA_Prodigy19", "Prodigy must be #1 primary: " + JSON.stringify(rec.system));

  const nextIds = rec.next.map((r) => r.id);
  assert.equal(nextIds[0], "DA_Alune19", "Alune (hits Prodigy 5 + Manager 2!) must be #1: " + namesOf(nextIds));
  assert.ok(!nextIds.slice(0, 3).includes("DA_Elise19") && !nextIds.slice(0, 3).includes("DA_Yunara19"),
    "1-cost Ionic Spark units must not crowd top 3 at Lv8 Malzahar Prodigy: " + namesOf(nextIds));
  assert.equal(allSuggestedIds(rec).has("DA_Yasuo19"), false, "Yasuo (needs 6* TD/Mosher, board only has 2* Ekko) must be blocked");
});

test("6. Hyperpop Reroll (3/6 Lv6): detects reroll, ranks Tristana #1 (Hyperpop 3->4), blocks unrelated Ashe/Vayne", () => {
  const board = [
    { id: "DA_Ziggs19", star: 2, items: ["DA_BlueBuff"] },
    { id: "DA_Kobuko19", star: 2, items: ["DA_WarmogsArmor"] },
    { id: "DA_Lulu19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, { level: 6, mode: "auto", allowLocked: true });
  assert.equal(rec.system.archetype, "reroll", "archetype: " + JSON.stringify(rec.system));
  assert.equal(rec.system.primaryIds[0], "DA_GlitterBomb19");

  const nextIds = rec.next.map((r) => r.id);
  assert.equal(nextIds[0], "DA_Tristana19", "Tristana (Hyperpop 3->4) must be #1: " + namesOf(nextIds));
  assert.equal(allSuggestedIds(rec).has("DA_Ashe19"), false, "unrelated Ashe must not appear in Hyperpop");
});

test("7. Full-Board In-System High-Cost Upgrade Swaps (8/8 Lv8): prefers replacing low-cost unit with in-system 4-cost over off-system splash", () => {
  // 8/8 Lv8 Ionic Spark board holding 1-cost Elise + 1-cost Yunara + 2-cost filler; unlocked 4-cost Shyvana/Aurora available!
  const board = [
    { id: "DA_Elise19", star: 1, items: [] },
    { id: "DA_Yunara19", star: 2, items: ["DA_GuinsoosRageblade"] },
    { id: "DA_Annie19", star: 2, items: ["DA_WarmogsArmor", "DA_GargoyleStoneplate"], mark: "tank" },
    { id: "DA_Lux19", star: 2, items: [] },
    { id: "DA_Briar19", star: 2, items: [] },
    { id: "DA_Jinx19", star: 2, items: ["DA_InfinityEdge", "DA_LastWhisper"], mark: "carry" },
    { id: "DA_Neeko19", star: 1, items: [] },
    { id: "DA_Kennen19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "auto", allowLocked: true });
  assert.equal(rec.system.primaryIds[0], "DA_IonicSpark19");
  assert.ok(rec.swaps.length > 0, "full 8/8 board should offer upgrade swaps");
  const topSwap = rec.swaps[0];
  const inUnit = game.byId[topSwap.inn];
  const outUnit = game.byId[topSwap.out];
  assert.ok(inUnit.cost > outUnit.cost, `top swap should upgrade cost (${outUnit.display}${outUnit.cost} -> ${inUnit.display}${inUnit.cost})`);
  const ionicUpgrade = rec.swaps.slice(0, 2).some((s) => game.byId[s.inn].traits.includes("DA_IonicSpark19"));
  assert.ok(ionicUpgrade, "top 2 swaps should prioritize in-system Ionic Spark upgrade (Shyvana/Aurora/Tibbers), got: " +
    rec.swaps.map((s) => `${game.byId[s.out].display}->${game.byId[s.inn].display}(${s.systemTag})`).join(" | "));
});

test("8. Heartsteel Fast-8/9 (4/8 Lv8 fast8): detects fast_high, prioritizes 4-cost Heartsteel & related Alune", () => {
  const board = [
    { id: "DA_Sett19", star: 2, items: [] },
    { id: "DA_Ezreal19", star: 2, items: [] },
    { id: "DA_KSante19", star: 2, items: ["DA_WarmogsArmor"] },
    { id: "DA_Yone19", star: 2, items: ["DA_Bloodthirster", "DA_TitansResolve"] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "fast8", allowLocked: true });
  assert.equal(rec.system.archetype, "fast_high", "archetype: " + JSON.stringify(rec.system));
  assert.equal(rec.system.primaryIds[0], "DA_Heartsteel19");

  const nextIds = rec.next.map((r) => r.id);
  assert.ok(nextIds.slice(0, 2).includes("DA_Alune19"), "Alune (4c Heartsteel 4->5, board has 4 Heartsteel!) must be top 2: " + namesOf(nextIds));
  assert.equal(allSuggestedIds(rec).has("DA_Ashe19"), false, "unrelated Ashe blocked");
  assert.equal(allSuggestedIds(rec).has("DA_Jinx19"), false, "unrelated Jinx blocked");
});

test("9. Vertical Classical / Virtuosos (4/8 Lv8): detects Classical vertical, recommends Thresh/Samira, blocks unrelated locked", () => {
  const board = [
    { id: "DA_Katarina19", star: 2, items: [] },
    { id: "DA_Nasus19", star: 2, items: ["DA_WarmogsArmor"] },
    { id: "DA_RenataGlasc19", star: 1, items: [] },
    { id: "DA_Jhin19", star: 2, items: ["DA_InfinityEdge"] }
  ];
  const rec = game.recommend(board, { level: 8, mode: "auto", allowLocked: true });
  assert.equal(rec.system.archetype, "vertical");
  assert.equal(rec.system.primaryIds[0], "DA_Virtuosos19");

  const nextIds = rec.next.map((r) => r.id);
  const classRem = new Set(["DA_Thresh19", "DA_Samira19"]);
  assert.ok(nextIds.slice(0, 2).some((id) => classRem.has(id)), "Classical board should recommend Thresh/Samira in top 2: " + namesOf(nextIds));
  const all = allSuggestedIds(rec);
  for (const bad of ["DA_Ashe19", "DA_Jinx19", "DA_Kayle19", "DA_Vayne19", "DA_Zac19"]) {
    assert.equal(all.has(bad), false, `unrelated locked unit ${bad} leaked into Classical`);
  }
});

test("10. Emblem-Driven System Pivot (2/8 Lv8 + Pentakill Emblem): elevates Pentakill to primary & recommends Pentakill cores", () => {
  const board = [
    { id: "DA_Olaf19", star: 1, items: [] },
    { id: "DA_Annie19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, {
    level: 8,
    mode: "auto",
    allowLocked: true,
    emblems: { DA_Pentakill19: 1 }
  });
  assert.equal(rec.system.primaryIds[0], "DA_Pentakill19", "Pentakill Emblem must elevate Pentakill to #1 primary: " + JSON.stringify(rec.system));
  const nextIds = rec.next.map((r) => r.id);
  const pentaUnits = new Set(["DA_Yorick19", "DA_Viego19", "DA_Karthus19", "DA_Gnar19", "DA_Kayle19"]);
  assert.ok(nextIds.slice(0, 3).filter((id) => pentaUnits.has(id)).length >= 2,
    "top 3 nextBuys should pivot strongly into Pentakill units, got: " + namesOf(nextIds));
});

test("11. Lv10 10/10 Vertical Ocean Song (user screenshot repro): zero negative E swaps, recommends 5-cost cap swaps even when dropping 7->5 vertical", () => {
  const board = [
    { id: "DA_Zoe19", star: 1, items: [] },
    { id: "DA_Ashe19", star: 1, items: [] },
    { id: "DA_Zac19", star: 1, items: [] },
    { id: "DA_Rell19", star: 1, items: [] },
    { id: "DA_Renekton19", star: 1, items: [] },
    { id: "DA_Nunu19", star: 1, items: [] },
    { id: "DA_Graves19", star: 1, items: [] },
    { id: "DA_Taliyah19", star: 1, items: [] },
    { id: "DA_Syndra19", star: 1, items: [] },
    { id: "DA_Mel19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, { level: 10, mode: "auto", allowLocked: true, focusId: "DA_Ashe19" });
  assert.equal(rec.system.archetype, "vertical", "7 Ocean Song should be vertical: " + JSON.stringify(rec.system));
  assert.equal(rec.system.primaryIds[0], "DA_OceanSong19");

  // ZERO negative-rated recommendations anywhere!
  assert.ok(rec.swaps.every((s) => s.assessment.score.mid >= 0), "no negative-rated swaps allowed: " + JSON.stringify(rec.swaps.map((s) => [s.out, s.inn, s.assessment.score.mid])));
  assert.ok(rec.plans.every((p) => p.assessment.score.mid >= 0), "no negative-rated plans allowed");
  assert.ok(!rec.swaps.some((s) => game.byId[s.inn].cost < game.byId[s.out].cost), "never downgrade 5-cost to 3-cost Swain");

  // Should recommend 5-cost legendary upgrades (e.g. Zeri / Twisted Fate / Vi) even when trimming 7->5 Ocean Song
  assert.ok(rec.swaps.length >= 2, "Lv10 vertical board should still offer 5-cost cap swaps, got: " + rec.swaps.length);
  assert.ok(rec.swaps.some((s) => game.byId[s.inn].cost >= 5 && s.systemTag === "5费上限"),
    "should include 5-cost vertical cap swaps: " + rec.swaps.map((s) => `${game.byId[s.out].display}->${game.byId[s.inn].display}[${s.systemTag}]`).join(" | "));
  // Focus unit Ashe must never be dropped
  assert.ok(!rec.swaps.some((s) => s.out === "DA_Ashe19"), "focusId Ashe must never be swapped out");
});

test("12. Lv10 Vertical with Prismatic Quest ON (or explicit traitTarget): strictly forbids dropping vertical trait for 5-costs", () => {
  const board = [
    { id: "DA_Elise19", star: 1, items: [] },
    { id: "DA_Yunara19", star: 2, items: [] },
    { id: "DA_Annie19", star: 2, items: [] },
    { id: "DA_Lux19", star: 2, items: [] },
    { id: "DA_Briar19", star: 2, items: [] },
    { id: "DA_Shyvana19", star: 2, items: ["DA_WarmogsArmor"], mark: "tank" },
    { id: "DA_Jinx19", star: 2, items: ["DA_InfinityEdge"], mark: "carry" },
    { id: "DA_Aurora19", star: 2, items: [] },
    { id: "DA_Gwen19", star: 2, items: [] },
    { id: "DA_Tibbers19", star: 2, items: [] }
  ];
  // Without prismatic: 10 Ionic Spark can trim low-cost Elise/Yunara/Lux for 5-cost legendaries
  const noPrism = game.recommend(board, { level: 10, mode: "auto", allowLocked: true, prismatic: {} });
  assert.ok(noPrism.swaps.some((s) => game.byId[s.inn].cost >= 5), "without prismatic, Lv10 Ionic Spark suggests 5-cost swaps");

  // With prismatic enabled on Ionic Spark: NEVER suggest dropping Ionic Spark below 10!
  const withPrism = game.recommend(board, { level: 10, mode: "auto", allowLocked: true, prismatic: { DA_IonicSpark19: true } });
  const dropsIonic = withPrism.swaps.some((s) =>
    s.board.filter((e) => game.byId[e.id].traits.includes("DA_IonicSpark19")).length < 10
  );
  assert.equal(dropsIonic, false, "with prismatic quest ON, must NEVER drop Ionic Spark 10: " +
    withPrism.swaps.map((s) => `${game.byId[s.out].display}->${game.byId[s.inn].display}`).join(" | "));
});

test("13. Lv9 Vertical Priority Order: normal no-drop 5-cost upgrade strictly outranks vertical-dropping 5-cost swaps", () => {
  // 9/9 Lv9 board: 7 Ionic Spark + 1-cost non-Ionic filler Neeko + Ekko.
  // Swapping filler Neeko -> normal 5-cost (no Ionic Spark drop!) MUST outrank swapping Elise -> 5-cost (drops 7->5 Ionic Spark)!
  const board = [
    { id: "DA_Elise19", star: 1, items: [] },
    { id: "DA_Yunara19", star: 2, items: [] },
    { id: "DA_Annie19", star: 2, items: [] },
    { id: "DA_Lux19", star: 2, items: [] },
    { id: "DA_Briar19", star: 2, items: [] },
    { id: "DA_Shyvana19", star: 2, items: ["DA_WarmogsArmor"], mark: "tank" },
    { id: "DA_Jinx19", star: 2, items: ["DA_InfinityEdge"], mark: "carry" },
    { id: "DA_Neeko19", star: 1, items: [] },
    { id: "DA_Kennen19", star: 1, items: [] }
  ];
  const rec = game.recommend(board, { level: 9, mode: "auto", allowLocked: true });
  assert.ok(rec.swaps.length >= 2, "Lv9 board should have swaps");
  // Rank #1 MUST be a Tier-0 (non-dropping) upgrade (swapTier 0, NOT flexDrop)
  assert.ok(!rec.swaps[0].flexDrop, "normal breakpoint-preserving upgrade must outrank vertical-dropping 5-cost swap, got #1: " +
    `${game.byId[rec.swaps[0].out].display}->${game.byId[rec.swaps[0].inn].display}[${rec.swaps[0].systemTag}]`);
  // Any flexDrop swaps must appear strictly after all Tier-0 swaps
  let seenFlex = false;
  for (const sw of rec.swaps) {
    if (sw.flexDrop) seenFlex = true;
    else assert.equal(seenFlex, false, "no Tier-0 swap may appear after a flexDrop swap");
  }
});

test("14. Lv8/Lv9 Core-Role Completeness: non-reroll boards always include >=1 4c+ tank and >=1 4c+ carry without locked leaks", () => {
  const isTank = (u) => !!u && u.roleGroup === "tank";
  const isCarry = (u) => !!u && (
    u.roleGroup === "marksman" || u.roleGroup === "caster" || u.roleGroup === "assassin" || u.roleGroup === "fighter" ||
    (u.roleGroup === "specialist" && u.lane === "back")
  );

  const cases = [
    { name: "Empty Lv8 auto", board: [], ctx: { level: 8, mode: "auto", allowLocked: true } },
    { name: "Empty Lv9 fast8", board: [], ctx: { level: 9, mode: "fast8", allowLocked: false } },
    {
      name: "Ionic Spark 2* low-cost Lv8",
      board: [
        { id: "DA_Elise19", star: 2, items: [] },
        { id: "DA_Yunara19", star: 2, items: [] },
        { id: "DA_Annie19", star: 2, items: [] },
        { id: "DA_Lux19", star: 2, items: [] }
      ],
      ctx: { level: 8, mode: "auto", allowLocked: true }
    },
    {
      name: "Jazz 3u Lv9",
      board: [
        { id: "DA_Lucian19", star: 2, items: [] },
        { id: "DA_Bard19", star: 2, items: [] },
        { id: "DA_MissFortune19", star: 1, items: [] }
      ],
      ctx: { level: 9, mode: "auto", allowLocked: true }
    },
    {
      name: "Hyperpop 3u (no direct shared-trait 4c tank) Lv8",
      board: [
        { id: "DA_Tristana19", star: 2, items: [] },
        { id: "DA_Lulu19", star: 2, items: [] },
        { id: "DA_SeraphineIndie19", star: 2, items: [] }
      ],
      ctx: { level: 8, mode: "auto", allowLocked: true }
    },
    {
      name: "Empty targetTraitCount=7 Lv8",
      board: [],
      ctx: { level: 8, mode: "auto", allowLocked: true, targetTraitCount: 7 }
    }
  ];

  for (const tc of cases) {
    const rec = game.recommend(tc.board, Object.assign({}, tc.ctx));
    assert.ok(rec.plans.length > 0, `${tc.name} should return plans`);
    for (const plan of rec.plans) {
      assert.ok(plan.assessment && plan.assessment.score.mid >= 0, `${tc.name} plan ${plan.title} must not be negative`);
      if (plan.board.length < 6) continue;
      const units = plan.board.map((e) => game.byId[e.id]);
      const has4cTank = units.some((u) => isTank(u) && u.cost >= 4);
      const has4cCarry = units.some((u) => isCarry(u) && u.cost >= 4);
      assert.ok(has4cTank, `${tc.name} plan "${plan.title}" missing 4c+ tank: ${namesOf(plan.board.map((e) => e.id))}`);
      assert.ok(has4cCarry, `${tc.name} plan "${plan.title}" missing 4c+ carry: ${namesOf(plan.board.map((e) => e.id))}`);
    }
  }

  // Hyperpop 3u must never leak unrelated locked 4c/5c units (Jinx shares Hitmaker with Tristana, so test truly unrelated ones)
  const hyperRec = game.recommend(
    [
      { id: "DA_Tristana19", star: 2, items: [] },
      { id: "DA_Lulu19", star: 2, items: [] },
      { id: "DA_SeraphineIndie19", star: 2, items: [] }
    ],
    { level: 8, mode: "auto", allowLocked: true }
  );
  const hyperSuggested = allSuggestedIds(hyperRec);
  for (const bad of ["DA_Zac19", "DA_Ashe19", "DA_Thresh19", "DA_Kayle19", "DA_Samira19", "DA_Vayne19", "DA_Alune19", "DA_Yasuo19"]) {
    assert.equal(hyperSuggested.has(bad), false, `unrelated locked unit ${bad} leaked into Hyperpop 3u Lv8`);
  }
});

test("15. Lv8/Lv9 Frontline-Carry Balance: avoids severe tank-stacking or single-tank boards on standard starts", () => {
  const isTank = (u) => !!u && u.roleGroup === "tank";
  const isCarry = (u) => !!u && (
    u.roleGroup === "marksman" || u.roleGroup === "caster" || u.roleGroup === "assassin" || u.roleGroup === "fighter" ||
    (u.roleGroup === "specialist" && u.lane === "back")
  );

  // All-tank 3u K/DA start at Lv8 should balance carries & tanks cleanly
  const kdaTankStart = game.recommend(
    [
      { id: "DA_Lillia19", star: 2, items: [] },
      { id: "DA_Neeko19", star: 2, items: [] },
      { id: "DA_Gragas19", star: 2, items: [] }
    ],
    { level: 8, mode: "auto", allowLocked: true }
  );
  const kdaTop = kdaTankStart.plans[0];
  assert.ok(kdaTop, "K/DA tank start has top plan");
  const kdaTanks = kdaTop.board.filter((e) => isTank(game.byId[e.id])).length;
  const kdaCarries = kdaTop.board.filter((e) => isCarry(game.byId[e.id])).length;
  assert.ok(kdaTanks <= 4 && kdaCarries >= 2, `K/DA tank start #0 should be balanced (T<=4, C>=2), got T=${kdaTanks} C=${kdaCarries}`);

  // Empty Lv8 auto openings should never be 6-tank / 1-carry boards
  const emptyLv8 = game.recommend([], { level: 8, mode: "auto", allowLocked: false });
  for (const p of emptyLv8.plans) {
    const t = p.board.filter((e) => isTank(game.byId[e.id])).length;
    const c = p.board.filter((e) => isCarry(game.byId[e.id])).length;
    assert.ok(t <= 4 && t >= 2 && c >= 2, `Empty Lv8 opening "${p.title}" unbalanced: T=${t} C=${c}`);
  }

  // Jazz 3u Lv9 should have >= 2 real tanks and >= 2 carries on all plans
  const jazzLv9 = game.recommend(
    [
      { id: "DA_Lucian19", star: 2, items: [] },
      { id: "DA_Bard19", star: 2, items: [] },
      { id: "DA_MissFortune19", star: 1, items: [] }
    ],
    { level: 9, mode: "auto", allowLocked: true }
  );
  for (const p of jazzLv9.plans) {
    const t = p.board.filter((e) => isTank(game.byId[e.id])).length;
    const c = p.board.filter((e) => isCarry(game.byId[e.id])).length;
    assert.ok(t >= 2 && t <= 4 && c >= 2, `Jazz Lv9 "${p.title}" unbalanced: T=${t} C=${c}`);
  }
});

test("16. Reroll & Low-Level Non-Regression: mode=reroll and level<8 are not forced into 4-cost cores", () => {
  const rerollLv8 = game.recommend(
    [
      { id: "DA_Ziggs19", star: 2, items: [] },
      { id: "DA_Kobuko19", star: 2, items: [] }
    ],
    { level: 8, mode: "reroll", allowLocked: true }
  );
  assert.ok(rerollLv8.plans.length > 0, "reroll Lv8 returns plans");
  const lowAdds = rerollLv8.plans[0].adds.filter((a) => game.byId[a.id].cost <= 3).length;
  assert.ok(lowAdds >= 4, `reroll Lv8 should stay focused on <=3-cost units, got lowAdds=${lowAdds}`);

  const lv6Auto = game.recommend(
    [
      { id: "DA_Ziggs19", star: 2, items: [] },
      { id: "DA_Kobuko19", star: 2, items: [] }
    ],
    { level: 6, mode: "auto", allowLocked: true }
  );
  assert.ok(lv6Auto.plans.length > 0, "Lv6 auto returns plans");
  assert.ok(lv6Auto.plans[0].adds.filter((a) => game.byId[a.id].cost <= 3).length >= 3, "Lv6 auto is not forced to stack 4-costs");
});

console.log(`All ${passed} Set 19 meta system-model benchmarks passed!`);
