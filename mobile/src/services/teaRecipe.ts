import type { TeaDrink } from './eventReply';
import type { AppLocale } from './locale';

// What stands in the floating cabinet, and what it makes (owner, 2026-12-29: hot and cold drinks one can really make: tea,
// coffee, milk tea, juice). Anything can go in the pot, but only what is on the MENU below is a drink; the rest is a 'dark brew'
// (黑暗料理; owner, 2026-12-31), which she warns about first and which costs a Bond point if it is drunk.
export type TeaIngredient = 'coffee' | 'leaves' | 'matcha' | 'flowers' | 'milk' | 'honey' | 'lemon' | 'orange' | 'strawberry' | 'blueberry' | 'mint' | 'ice';
/** Shelf by shelf, from the top left; four stand on a shelf. */
export const TEA_INGREDIENTS: readonly TeaIngredient[] = ['coffee', 'leaves', 'matcha', 'flowers', 'milk', 'honey', 'lemon', 'orange', 'strawberry', 'blueberry', 'mint', 'ice'];
export const SHELF_HOLDS = 4, POT_HOLDS = 4;

const NAME: Record<AppLocale, Record<TeaIngredient, string>> = {
  en: { coffee: 'coffee beans', leaves: 'black tea', matcha: 'matcha', flowers: 'dried flowers', milk: 'milk', honey: 'honey', lemon: 'lemon', orange: 'orange', strawberry: 'strawberries', blueberry: 'blueberries', mint: 'mint', ice: 'ice' },
  'zh-Hans': { coffee: '咖啡豆', leaves: '红茶', matcha: '抹茶', flowers: '干花', milk: '牛奶', honey: '蜂蜜', lemon: '柠檬', orange: '橙子', strawberry: '草莓', blueberry: '蓝莓', mint: '薄荷', ice: '冰块' },
};
export const ingredientName = (item: TeaIngredient, locale: AppLocale) => NAME[locale][item];
/** With ice in the pot the water is poured cold, and it is drunk from a glass. */
export const isIced = (pot: readonly TeaIngredient[]) => pot.includes('ice');
const FRUIT: readonly TeaIngredient[] = ['lemon', 'orange', 'strawberry', 'blueberry'];


// Every drink people really make from these, without its ice and honey, which go into any of them. What is not here is not a drink:
// milk curdles with lemon or orange, and two berries drown a black tea. Add one only after finding it on a real menu or in a recipe.
interface Drink { made: readonly TeaIngredient[]; name: Record<AppLocale, string> }
const drink = (made: string, zh: string, en: string): Drink => ({ made: made.split(' ') as TeaIngredient[], name: { en, 'zh-Hans': zh } });
export const TEA_MENU: readonly Drink[] = [
  drink('coffee', '咖啡', 'coffee'), drink('coffee milk', '拿铁', 'latte'), drink('coffee orange', '香橙美式', 'orange americano'), drink('coffee lemon', '柠檬咖啡', 'lemon coffee'),
  drink('coffee milk mint', '薄荷拿铁', 'mint latte'), drink('coffee milk flowers', '花香拿铁', 'flower latte'), drink('coffee leaves milk', '鸳鸯奶茶', 'yuanyang milk tea'), drink('coffee matcha milk', '抹茶咖啡拿铁', 'matcha coffee latte'),
  drink('matcha', '抹茶', 'matcha'), drink('matcha milk', '抹茶拿铁', 'matcha latte'), drink('matcha milk strawberry', '草莓抹茶拿铁', 'strawberry matcha latte'), drink('matcha lemon', '抹茶柠檬水', 'matcha lemonade'),
  drink('leaves', '红茶', 'black tea'), drink('leaves milk', '奶茶', 'milk tea'), drink('leaves milk strawberry', '草莓奶茶', 'strawberry milk tea'), drink('leaves milk flowers', '花香奶茶', 'flower milk tea'),
  drink('leaves lemon', '柠檬红茶', 'lemon black tea'), drink('leaves orange', '香橙红茶', 'orange black tea'), drink('leaves strawberry', '草莓红茶', 'strawberry black tea'), drink('leaves blueberry', '蓝莓红茶', 'blueberry black tea'),
  drink('leaves mint', '薄荷红茶', 'mint black tea'), drink('leaves flowers', '花香红茶', 'flower black tea'), drink('leaves lemon mint', '薄荷柠檬红茶', 'mint lemon black tea'), drink('leaves lemon orange', '香橙柠檬红茶', 'orange lemon black tea'),
  drink('leaves lemon strawberry', '草莓柠檬红茶', 'strawberry lemon black tea'), drink('leaves lemon blueberry', '蓝莓柠檬红茶', 'blueberry lemon black tea'), drink('leaves mint strawberry', '薄荷草莓红茶', 'mint strawberry black tea'), drink('leaves mint blueberry', '薄荷蓝莓红茶', 'mint blueberry black tea'),
  drink('leaves orange strawberry', '水果茶', 'fruit tea'), drink('leaves lemon orange strawberry', '满杯水果茶', 'full fruit tea'),
  drink('milk', '牛奶', 'milk'), drink('milk strawberry', '草莓牛奶', 'strawberry milk'), drink('milk blueberry', '蓝莓牛奶', 'blueberry milk'), drink('milk strawberry blueberry', '莓果牛奶', 'berry milk'), drink('milk flowers', '花香牛奶', 'flower milk'),
  drink('flowers', '花茶', 'flower tea'), drink('flowers lemon', '柠檬花茶', 'lemon flower tea'), drink('flowers mint', '薄荷花茶', 'mint flower tea'), drink('mint', '薄荷茶', 'mint tea'),
  drink('lemon', '柠檬水', 'lemonade'), drink('lemon mint', '薄荷柠檬水', 'mint lemonade'), drink('lemon orange', '香橙柠檬水', 'orange lemonade'), drink('lemon strawberry', '草莓柠檬水', 'strawberry lemonade'), drink('lemon blueberry', '蓝莓柠檬水', 'blueberry lemonade'),
  drink('lemon strawberry mint', '薄荷草莓柠檬水', 'mint strawberry lemonade'), drink('lemon blueberry mint', '薄荷蓝莓柠檬水', 'mint blueberry lemonade'), drink('lemon strawberry blueberry', '莓果柠檬水', 'berry lemonade'),
  drink('orange', '橙汁', 'orange juice'), drink('strawberry', '草莓汁', 'strawberry juice'), drink('blueberry', '蓝莓汁', 'blueberry juice'), drink('orange strawberry', '草莓橙汁', 'strawberry orange juice'), drink('orange blueberry', '蓝莓橙汁', 'blueberry orange juice'),
  drink('strawberry blueberry', '莓果汁', 'berry juice'), drink('orange strawberry blueberry', '莓果橙汁', 'berry orange juice'),
  drink('honey', '蜂蜜水', 'honey water'),
];
const anywhere = (item: TeaIngredient) => item === 'ice' || item === 'honey';
/** The drink in the pot, or null: then it is only ice, not finished yet, or a dark brew. */
export function drinkIn(pot: readonly TeaIngredient[]): Drink | null {
  const base = pot.filter(item => !anywhere(item)), made: TeaIngredient[] = base.length ? base : pot.includes('honey') ? ['honey'] : [];
  return made.length ? TEA_MENU.find(each => each.made.length === made.length && each.made.every(item => made.includes(item))) ?? null : null;
}
/** Not a drink yet, but one or two more things make it one: the shortest way there. */
export function almost(pot: readonly TeaIngredient[]): { add: TeaIngredient[]; pot: TeaIngredient[] } | null {
  const base = pot.filter(item => !anywhere(item));
  if (!base.length || drinkIn(pot)) return null;
  const ways = TEA_MENU.filter(each => base.every(item => each.made.includes(item))).map(each => each.made.filter(item => !pot.includes(item))).filter(add => pot.length + add.length <= POT_HOLDS).sort((a, b) => a.length - b.length);
  return ways.length ? { add: ways[0], pot: [...pot, ...ways[0]] } : null;
}
/** Something is in it, and it is no drink. */
export const isDark = (pot: readonly TeaIngredient[]) => pot.some(item => item !== 'ice') && !drinkIn(pot);

/** The server's name for it (lib/fairy-tea.js). */
export function drinkOf(pot: readonly TeaIngredient[]): TeaDrink {
  if (isDark(pot)) return 'dark-brew';
  const has = (item: TeaIngredient) => pot.includes(item), fruit = FRUIT.filter(has);
  if (has('coffee')) return has('milk') ? 'latte' : 'coffee';
  if (has('matcha')) return 'matcha';
  if (has('leaves')) return has('milk') ? 'milk-tea' : 'black-tea';
  if (has('milk')) return 'milk';
  if (has('flowers') || !fruit.length) return 'flower-tea';
  return fruit.length === 1 && has('lemon') ? 'lemonade' : 'juice';
}

// Colour and how strongly it colours: coffee, tea, matcha and milk take over, fruit is bright, flowers and honey only tint.
const DYE: Record<TeaIngredient, readonly [number, number, number, number]> = { coffee: [128, 64, 18, 8], leaves: [198, 96, 24, 5], matcha: [118, 158, 40, 5], flowers: [244, 160, 128, 2], milk: [250, 238, 216, 4], honey: [238, 164, 40, 1],
  lemon: [246, 214, 72, 1], orange: [252, 158, 36, 3], strawberry: [232, 74, 78, 3], blueberry: [124, 74, 152, 3], mint: [206, 220, 150, 1], ice: [236, 246, 250, 0] };
/** The colour of what is in the pot, 0 to 1 each, as the water's shader takes it. */
export function teaColour(pot: readonly TeaIngredient[]): [number, number, number] {
  if (isDark(pot) && !almost(pot)) return [.27, .23, .17]; // everyone can see what it is
  // Strawberry in matcha would turn it to mud: there it only warms it.
  const dyes = pot.map(item => (item === 'strawberry' && pot.includes('matcha') ? [DYE[item][0], DYE[item][1], DYE[item][2], .6] : DYE[item])), sum = dyes.reduce((all, dye) => all + dye[3], 0);
  return [0, 1, 2].map(channel => (sum ? dyes.reduce((all, dye) => all + dye[channel] * dye[3], 0) / sum / 255 : .93)) as [number, number, number];
}
/** How much it hides what is behind it: milk and matcha are cloudy, juice and coffee a little, tea is clear. */
export const teaBody = (pot: readonly TeaIngredient[]) => (pot.includes('milk') || pot.includes('matcha') || isDark(pot) ? .95 : ['orange', 'strawberry', 'blueberry', 'coffee'].some(item => pot.includes(item as TeaIngredient)) ? .89 : .8);

/** 冰蜂蜜柠檬红茶, 抹茶拿铁, 热牛奶, 冰橙汁: as a menu writes it. */
export function teaName(pot: readonly TeaIngredient[], locale: AppLocale): string {
  const found = drinkIn(pot), iced = isIced(pot), honey = pot.includes('honey') && found?.made[0] !== 'honey', zh = locale === 'zh-Hans';
  if (!found) return zh ? '黑暗料理' : 'Mystery brew';
  const only = found.made.length === 1 && !honey ? found.made[0] : null;
  if (only === 'milk' && !iced) return zh ? '热牛奶' : 'Warm milk';
  if (only === 'coffee' && iced) return zh ? '冰美式' : 'Iced americano';
  if (zh) return `${iced ? '冰' : ''}${honey ? '蜂蜜' : ''}${found.name[locale]}`;
  const name = [iced ? 'iced' : '', honey ? 'honey' : '', found.name[locale]].filter(Boolean).join(' ');
  return name[0].toUpperCase() + name.slice(1);
}
