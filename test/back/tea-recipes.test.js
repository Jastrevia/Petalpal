import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { keepTeaRecipes, TEA_RECIPE_IDS, teaRecipes } from "../../lib/tea-recipes.js";

const USER = "user_1762000000001";
function fakeDb() {
  const rows = [];
  return { rows, fairyTeaRecipe: {
    findMany: async ({ where }) => rows.filter(row => row.userId === where.userId),
    createMany: async ({ data, skipDuplicates }) => { assert.equal(skipDuplicates, true); for (const row of data) if (!rows.some(had => had.userId === row.userId && had.recipe === row.recipe)) rows.push(row); }
  } };
}

test("a recipe is kept once, for its own owner only", async () => {
  const db = fakeDb();
  assert.deepEqual(await teaRecipes(db, USER), []);
  assert.deepEqual(await keepTeaRecipes(db, USER, { recipes: ["latte", "matcha", "latte"] }), ["latte", "matcha"]);
  assert.deepEqual(await keepTeaRecipes(db, USER, { recipes: ["matcha", "sunrise"] }), ["latte", "matcha", "sunrise"]);
  assert.deepEqual(await teaRecipes(db, "user_1762000000002"), []);
});

test("only known recipes, and nothing else, are taken", async () => {
  const db = fakeDb();
  for (const body of [null, [], {}, { recipes: [] }, { recipes: "latte" }, { recipes: ["beer"] }, { recipes: ["latte"], userId: "someone" }, { recipes: [{ id: "latte" }] }, { recipes: Array(37).fill("latte") }]) {
    await assert.rejects(keepTeaRecipes(db, USER, body), { code: "TEA_RECIPE_INVALID", status: 400 });
  }
  assert.equal(db.rows.length, 0);
});

test("the app's recipe book has the same recipes", () => {
  const source = readFileSync(new URL("../../mobile/src/services/teaRecipes.ts", import.meta.url), "utf8");
  assert.deepEqual([...source.matchAll(/recipe\('([a-z-]+)'/g)].map(found => found[1]).sort(), [...TEA_RECIPE_IDS].sort());
  assert.equal(TEA_RECIPE_IDS.length, 36);
});
