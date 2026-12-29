import type { TeaDrink } from './eventReply';
import type { AppLocale } from './locale';

// What stands in the floating cabinet, and what it makes (owner, 2026-12-29: hot and cold drinks one can really make: tea,
// coffee, milk tea, juice). Everything goes with everything: there is no wrong cup.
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

/** The server's name for it (lib/fairy-tea.js). */
export function drinkOf(pot: readonly TeaIngredient[]): TeaDrink {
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
  // Strawberry in matcha would turn it to mud: there it only warms it.
  const dyes = pot.map(item => (item === 'strawberry' && pot.includes('matcha') ? [DYE[item][0], DYE[item][1], DYE[item][2], .6] : DYE[item])), sum = dyes.reduce((all, dye) => all + dye[3], 0);
  return [0, 1, 2].map(channel => (sum ? dyes.reduce((all, dye) => all + dye[channel] * dye[3], 0) / sum / 255 : .93)) as [number, number, number];
}
/** How much it hides what is behind it: milk and matcha are cloudy, juice and coffee a little, tea is clear. */
export const teaBody = (pot: readonly TeaIngredient[]) => (pot.includes('milk') || pot.includes('matcha') ? .95 : ['orange', 'strawberry', 'blueberry', 'coffee'].some(item => pot.includes(item as TeaIngredient)) ? .89 : .8);

const WORDS: Record<TeaIngredient, readonly [string, string]> = { honey: ['蜂蜜', 'honey'], mint: ['薄荷', 'mint'], lemon: ['柠檬', 'lemon'], orange: ['香橙', 'orange'], strawberry: ['草莓', 'strawberry'], blueberry: ['蓝莓', 'blueberry'], flowers: ['花香', 'flower'],
  coffee: ['咖啡', 'coffee'], leaves: ['红茶', 'tea'], matcha: ['抹茶', 'matcha'], milk: ['牛奶', 'milk'], ice: ['冰', 'iced'] };
/** The drink itself, and which of its things that name already says. */
function drinkName(has: (item: TeaIngredient) => boolean, fruit: readonly TeaIngredient[], iced: boolean): [readonly [string, string], TeaIngredient[]] {
  const milk = has('milk');
  if (has('coffee') && has('leaves')) return [milk ? ['鸳鸯奶茶', 'coffee milk tea'] : ['红茶咖啡', 'tea coffee'], ['coffee', 'leaves', 'milk']];
  if (has('coffee')) return [milk ? ['拿铁', 'latte'] : ['咖啡', 'coffee'], ['coffee', 'milk']];
  if (has('matcha') && has('leaves')) return [milk ? ['抹茶奶茶', 'matcha milk tea'] : ['抹茶红茶', 'matcha black tea'], ['matcha', 'leaves', 'milk']];
  if (has('matcha')) return [milk ? ['抹茶拿铁', 'matcha latte'] : ['抹茶', 'matcha'], ['matcha', 'milk']];
  if (has('leaves')) return [milk ? ['奶茶', 'milk tea'] : ['红茶', 'black tea'], ['leaves', 'milk']];
  if (milk) return [!iced && !fruit.length && !has('honey') && !has('flowers') && !has('mint') ? ['热牛奶', 'warm milk'] : ['牛奶', 'milk'], ['milk']];
  if (has('flowers')) return [['花茶', 'flower tea'], ['flowers']];
  if (fruit.length === 1 && has('lemon')) return [['柠檬水', 'lemonade'], ['lemon']];
  if (fruit.length === 1 && has('orange')) return [['橙汁', 'orange juice'], ['orange']];
  if (fruit.length) return [['汁', 'juice'], []];
  if (has('mint')) return [['薄荷茶', 'mint tea'], ['mint']];
  return has('honey') ? [['蜂蜜水', 'honey water'], ['honey']] : [['水', 'water'], []];
}
/** 冰蜂蜜柠檬红茶, 抹茶拿铁, 草莓牛奶, 冰橙汁: as a menu writes it. */
export function teaName(pot: readonly TeaIngredient[], locale: AppLocale): string {
  const has = (item: TeaIngredient) => pot.includes(item), iced = isIced(pot), [main, said] = drinkName(has, FRUIT.filter(has), iced), at = locale === 'zh-Hans' ? 0 : 1;
  const more = (['ice', 'honey', 'mint', 'lemon', 'orange', 'strawberry', 'blueberry', 'flowers', 'matcha'] as const).filter(item => has(item) && !said.includes(item)).map(item => WORDS[item][at]);
  if (at === 0) return [...more, main[0]].join('');
  const name = [...more, main[1]].join(' ');
  return name[0].toUpperCase() + name.slice(1);
}
