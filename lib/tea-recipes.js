// The tea recipe book (docs/items/INTERACTIONS.md). The app knows what each recipe is made of
// (mobile/src/services/teaRecipes.ts); the server only keeps which ones an owner has made, so the book follows the
// account. A recipe gives nothing, so the app's word is enough.
import { TeaError } from "./fairy-tea.js";

export const TEA_RECIPE_IDS = Object.freeze(["black-tea", "milk-tea", "strawberry-milk-tea", "iced-milk-tea", "orange-black-tea",
  "iced-lemon-tea", "fruit-tea", "flower-tea", "honey-flower-tea", "mint-tea", "matcha", "matcha-latte", "strawberry-matcha",
  "iced-matcha-latte", "coffee", "latte", "honey-latte", "yuanyang", "matcha-coffee", "iced-latte", "iced-coffee",
  "orange-americano", "warm-milk", "honey-milk", "strawberry-milk", "blueberry-milk", "lemon-water", "honey-lemon",
  "mint-lemonade", "orange-juice", "iced-orange-juice", "strawberry-juice", "blueberry-juice", "berry-juice", "sunrise", "honey-water"]);

export async function teaRecipes(db, userId) {
  const rows = await db.fairyTeaRecipe.findMany({ where: { userId }, orderBy: { madeAt: "asc" }, select: { recipe: true } });
  return rows.map(row => row.recipe).filter(id => TEA_RECIPE_IDS.includes(id));
}

export async function keepTeaRecipes(db, userId, body) {
  const made = body?.recipes;
  if (!body || typeof body !== "object" || Object.keys(body).some(key => key !== "recipes") || !Array.isArray(made)
    || !made.length || made.length > TEA_RECIPE_IDS.length || !made.every(id => TEA_RECIPE_IDS.includes(id))) {
    throw new TeaError("Unknown recipe", 400, "TEA_RECIPE_INVALID");
  }
  await db.fairyTeaRecipe.createMany({ data: [...new Set(made)].map(recipe => ({ userId, recipe })), skipDuplicates: true });
  return teaRecipes(db, userId);
}
