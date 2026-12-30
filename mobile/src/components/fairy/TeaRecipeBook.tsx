import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppLocale } from '../../services/locale';
import { ingredientName } from '../../services/teaRecipe';
import { TEA_RECIPES, TEA_SHELVES, type TeaRecipe } from '../../services/teaRecipes';

const PICTURES = require('@/assets/activities/tea/recipes.webp'), ACROSS = 6;
const COPY = {
  en: { title: 'Our recipe book', count: (n: number, all: number) => `${n} of ${all} made`, close: 'Close', unknown: 'Not made yet', hint: (name: string) => `Something with ${name}`, all: 'Every one of them, made together.',
    shelf: { tea: 'Tea', matcha: 'Matcha', coffee: 'Coffee', milk: 'Milk', fruit: 'Fruit and honey' } },
  'zh-Hans': { title: '我们的饮品图鉴', count: (n: number, all: number) => `已解锁 ${n} / ${all}`, close: '关闭', unknown: '还没做过', hint: (name: string) => `会用到${name}`, all: '全都一起做过啦。',
    shelf: { tea: '茶', matcha: '抹茶', coffee: '咖啡', milk: '牛奶', fruit: '果汁与蜂蜜' } },
};

/** A recipe's picture; unmade, only its shape. */
export function RecipePicture({ recipe, size, made = true }: { recipe: TeaRecipe; size: number; made?: boolean }) {
  const at = TEA_RECIPES.indexOf(recipe), rows = Math.ceil(TEA_RECIPES.length / ACROSS);
  return <View accessible={false} style={{ width: size, height: size, overflow: 'hidden' }}>
    <Image source={PICTURES} accessible={false} resizeMode="stretch" style={[{ position: 'absolute', width: size * ACROSS, height: size * rows, left: -(at % ACROSS) * size, top: -Math.floor(at / ACROSS) * size }, made ? null : styles.shape]} />
  </View>;
}

/** The recipe book (图鉴): what they have made together, and the shapes of what they have not. Lies over the tea table. */
export function TeaRecipeBook({ made, locale, onClose }: { made: readonly string[]; locale: AppLocale; onClose: () => void }) {
  const copy = COPY[locale], { width, height } = useWindowDimensions(), inset = useSafeAreaInsets();
  const sheet = Math.min(720, width - inset.left - inset.right - 24), across = Math.max(2, Math.floor((sheet - 34 + 10) / 104)), card = (sheet - 34 - (across - 1) * 10) / across, picture = Math.min(card - 14, 112);
  return <View accessibilityViewIsModal style={styles.over}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={StyleSheet.absoluteFill} />
    <View testID="tea-book" style={[styles.sheet, { width: sheet, maxHeight: height - inset.top - inset.bottom - 24, marginTop: inset.top, marginBottom: inset.bottom }]}>
      <View style={styles.head}>
        <View style={styles.titles}><Text accessibilityRole="header" style={styles.title}>{copy.title}</Text><Text testID="tea-book-count" style={styles.count}>{copy.count(made.length, TEA_RECIPES.length)}</Text></View>
        <Pressable testID="tea-book-close" accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.shelves}>
        {TEA_SHELVES.map(shelf => <View key={shelf.id} style={styles.shelf}>
          <Text accessibilityRole="header" style={styles.shelfName}>{copy.shelf[shelf.id]}</Text>
          <View style={styles.cards}>{shelf.recipes.map(recipe => { const known = made.includes(recipe.id);
            return <View key={recipe.id} testID={`recipe-${recipe.id}`} accessible style={[styles.card, { width: card }, known ? null : styles.blank]}>
              <RecipePicture recipe={recipe} size={picture} made={known} />
              <Text style={[styles.name, known ? null : styles.quiet]}>{known ? recipe.name[locale] : copy.unknown}</Text>
              <Text style={styles.needs}>{known ? recipe.needs.map(item => ingredientName(item, locale)).join(locale === 'zh-Hans' ? '、' : ', ') : copy.hint(ingredientName(recipe.needs[recipe.needs.length - 1], locale))}</Text>
            </View>; })}</View>
        </View>)}
        {made.length === TEA_RECIPES.length ? <Text style={[styles.count, styles.all]}>{copy.all}</Text> : null}
      </ScrollView>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  shape: { tintColor: '#B9AB88', opacity: .38 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1F332C80' },
  sheet: { borderRadius: 26, overflow: 'hidden', backgroundColor: '#FAF5E8', borderWidth: 1, borderColor: '#CBB17C' },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 12, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#CBB17C55' },
  titles: { flex: 1, gap: 2 },
  title: { fontFamily: 'serif', fontSize: 22, lineHeight: 29, color: '#163F45' },
  count: { fontSize: 13.5, lineHeight: 19, color: '#5B7064' },
  all: { textAlign: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 22, lineHeight: 26, color: '#163F45' },
  shelves: { padding: 16, gap: 18 },
  shelf: { gap: 9 },
  shelfName: { fontFamily: 'serif', fontSize: 17, lineHeight: 23, color: '#163F45' },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { alignItems: 'center', paddingHorizontal: 6, paddingTop: 8, paddingBottom: 11, borderRadius: 16, borderWidth: 1, borderColor: '#CBB17C80', backgroundColor: '#FFFCF4' },
  blank: { borderColor: '#CBB17C40', backgroundColor: '#F6F0E0' },
  name: { marginTop: 4, fontFamily: 'serif', fontSize: 15.5, lineHeight: 21, textAlign: 'center', color: '#163F45' },
  quiet: { color: '#6B7A6F' },
  needs: { fontSize: 12, lineHeight: 17, textAlign: 'center', color: '#5B7064' },
});
