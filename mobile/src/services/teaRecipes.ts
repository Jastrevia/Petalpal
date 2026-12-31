import type { AppLocale } from './locale';
import { drinkIn, teaName, type TeaIngredient } from './teaRecipe';

// The recipe book (图鉴; owner, 2026-12-29: making a new drink unlocks its recipe, and each has a name of its own that still says what it is). A drink from the menu
// (teaRecipe.ts) is one of these if nothing but honey or ice makes it different. The ids are also in lib/tea-recipes.js; a test keeps the two lists the same.
export interface TeaRecipe { id: string; needs: readonly TeaIngredient[]; name: Record<AppLocale, string> }
const recipe = (id: string, needs: string, zh: string, en: string): TeaRecipe => ({ id, needs: needs.split(' ') as TeaIngredient[], name: { en, 'zh-Hans': zh } });
export const TEA_SHELVES: readonly { id: 'tea' | 'matcha' | 'coffee' | 'milk' | 'fruit'; recipes: readonly TeaRecipe[] }[] = [
  { id: 'tea', recipes: [
    recipe('black-tea', 'leaves', '暖阳红茶', 'Sunlit black tea'), recipe('milk-tea', 'leaves milk', '云朵奶茶', 'Cloud milk tea'), recipe('strawberry-milk-tea', 'leaves milk strawberry', '草莓绒绒奶茶', 'Strawberry velvet milk tea'),
    recipe('iced-milk-tea', 'leaves milk ice', '雪山冰奶茶', 'Snowcap iced milk tea'), recipe('orange-black-tea', 'leaves orange', '落日香橙红茶', 'Sunset orange black tea'), recipe('iced-lemon-tea', 'leaves lemon ice', '湖畔冰柠檬茶', 'Lakeside iced lemon tea'),
    recipe('fruit-tea', 'leaves orange strawberry ice', '满园水果茶', 'Fruit garden tea'), recipe('flower-tea', 'flowers', '晨露花茶', 'Morning dew flower tea'), recipe('honey-flower-tea', 'flowers honey', '蜜语花茶', 'Honeyed flower tea'), recipe('mint-tea', 'mint', '微风薄荷茶', 'Breeze mint tea')] },
  { id: 'matcha', recipes: [
    recipe('matcha', 'matcha', '竹影抹茶', 'Bamboo shade matcha'), recipe('matcha-latte', 'matcha milk', '春山抹茶拿铁', 'Spring hill matcha latte'), recipe('strawberry-matcha', 'matcha milk strawberry', '莓山抹茶拿铁', 'Strawberry hill matcha latte'), recipe('iced-matcha-latte', 'matcha milk ice', '薄雪抹茶拿铁', 'Light snow matcha latte')] },
  { id: 'coffee', recipes: [
    recipe('coffee', 'coffee', '清晨咖啡', 'Early morning coffee'), recipe('latte', 'coffee milk', '绵绵拿铁', 'Soft foam latte'), recipe('honey-latte', 'coffee milk honey', '蜜光拿铁', 'Golden honey latte'), recipe('yuanyang', 'coffee leaves milk', '鸳鸯奶茶', 'Yuanyang milk tea'),
    recipe('matcha-coffee', 'coffee matcha milk', '森林抹茶咖啡', 'Forest matcha coffee'), recipe('iced-latte', 'coffee milk ice', '初雪冰拿铁', 'First snow iced latte'), recipe('iced-coffee', 'coffee ice', '夜空冰美式', 'Night sky iced americano'), recipe('orange-americano', 'coffee orange ice', '橙光冰美式', 'Orange glow americano')] },
  { id: 'milk', recipes: [
    recipe('warm-milk', 'milk', '月光热牛奶', 'Moonlight warm milk'), recipe('honey-milk', 'milk honey', '晚安蜂蜜牛奶', 'Good night honey milk'), recipe('strawberry-milk', 'milk strawberry', '粉云草莓牛奶', 'Pink cloud strawberry milk'), recipe('blueberry-milk', 'milk blueberry', '星空蓝莓牛奶', 'Starry blueberry milk')] },
  { id: 'fruit', recipes: [
    recipe('lemon-water', 'lemon', '晴天柠檬水', 'Clear day lemon water'), recipe('honey-lemon', 'lemon honey', '暖心蜂蜜柠檬水', 'Heartwarming honey lemon'), recipe('mint-lemonade', 'lemon mint ice', '夏风薄荷柠檬水', 'Summer breeze mint lemonade'), recipe('orange-juice', 'orange', '太阳橙汁', 'Little sun orange juice'),
    recipe('iced-orange-juice', 'orange ice', '海边冰橙汁', 'Seaside iced orange juice'), recipe('strawberry-juice', 'strawberry', '红宝石草莓汁', 'Ruby strawberry juice'), recipe('blueberry-juice', 'blueberry', '暮色蓝莓汁', 'Dusk blueberry juice'), recipe('berry-juice', 'strawberry blueberry', '莓莓圆舞曲', 'Berry waltz juice'),
    recipe('sunrise', 'orange strawberry blueberry', '朝霞果汁', 'Sunrise juice'), recipe('honey-water', 'honey', '小熊蜂蜜水', 'Little bear honey water')] },
];
export const TEA_RECIPES: readonly TeaRecipe[] = TEA_SHELVES.flatMap(shelf => shelf.recipes);
/** What makes the drink counts before what is only stirred in: with coffee and orange in the pot, it is a coffee. */
const WEIGHT: Record<TeaIngredient, number> = { coffee: 40, matcha: 38, leaves: 36, milk: 20, flowers: 9, strawberry: 8, orange: 8, blueberry: 8, lemon: 7, mint: 5, honey: 4, ice: 1 };
const extra = (item: TeaIngredient) => item === 'honey' || item === 'ice';
/** The recipe in a pot; null for a drink that is not in the book, and for what is no drink. */
export function recipeOf(pot: readonly TeaIngredient[]): TeaRecipe | null {
  const weigh = (each: TeaRecipe) => each.needs.reduce((all, item) => all + WEIGHT[item], 0);
  if (!drinkIn(pot)) return null;
  return TEA_RECIPES.filter(each => each.needs.every(item => pot.includes(item)) && pot.every(item => extra(item) || each.needs.includes(item))).sort((a, b) => weigh(b) - weigh(a))[0] ?? null;
}
/** A recipe followed exactly has its own name; with something more in it, the cup is called after all that is in it. */
export function cupName(pot: readonly TeaIngredient[], locale: AppLocale): string {
  const found = recipeOf(pot);
  return found && found.needs.length === pot.length ? found.name[locale] : teaName(pot, locale);
}
