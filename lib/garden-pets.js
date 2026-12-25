// The Garden pets' wardrobe and food. Accessories are cut from the Accessory Design Collection
// sheets (light and Noble); ids are stable API keys the app maps to artwork in
// mobile/assets/garden/pets/accessories. Rules and routes: docs/product/FAIRY_CLOSENESS_API.md.
import { stableFraction } from "./fairy-runtime.js";

export const GARDEN_PETS = Object.freeze(["puppy", "hedgehog", "butterfly", "rabbit", "bluebird", "maltese"]);
// A pet that wears only its own pieces (its art is painted for them alone), kept under these
// catalog ids, per slot its light set's then its Noble set's: the Maltese has a flower clip, a
// lilac capelet and a pink bow with charms, and the Noble headpiece, violet capelet and crystal clasp.
// The puppy and Xiaobai are the only pets that dress (owner, 2026-11-06): two pieces per slot each,
// one per painted set (the puppy's set 2 and set 1, Xiaobai's light set and Noble set).
export const PET_OWN_PIECES = Object.freeze({
  puppy: Object.freeze({
    hat: Object.freeze(["flower-sprig", "golden-circlet"]),
    collar: Object.freeze(["petal-capelet", "midnight-cape"]),
    pendant: Object.freeze(["crystal-drop", "crystal-spire"])
  }),
  maltese: Object.freeze({
    hat: Object.freeze(["flower-sprig", "golden-circlet"]),
    collar: Object.freeze(["petal-capelet", "midnight-cape"]),
    pendant: Object.freeze(["crystal-drop", "crystal-spire"])
  })
});
export const ACCESSORY_ROWS = Object.freeze(["hat", "collar", "pendant"]);
// Holiday pieces a dog can wear: a gift of its holiday's letter (lib/mail-letters.js HOLIDAY_PIECES),
// never opened by a level. Each is worn alone and kept in its slot of the outfit. Only pieces whose
// dressed animation is painted belong here.
const wear = (id, row, en, zh) => Object.freeze({ id, row, name: Object.freeze({ en, "zh-Hans": zh }) });
// The sets both dogs share, in calendar order (mobile holidayArt.ts HOLIDAY_PIECES).
const SHARED_WEAR = [wear("rose-garland", "collar", "Rose Garland", "玫瑰花环"), wear("spring-cape", "collar", "Brocade Cape", "大红锦披风"), wear("mooncake-clip", "hat", "Mooncake Clip", "月饼发夹")];
export const HOLIDAY_WEAR = Object.freeze({
  puppy: Object.freeze([...SHARED_WEAR, wear("holly-wreath", "collar", "Christmas Star", "圣诞星星")]),
  maltese: Object.freeze([...SHARED_WEAR, wear("christmas-bell", "pendant", "Christmas Bell", "圣诞铃铛")])
});
const holidayWear = (petId, id) => HOLIDAY_WEAR[petId]?.find(piece => piece.id === id) ?? null;
// The holiday pieces an owner's opened letters gave: "petId:id".
export async function ownedHolidayPieces(tx, userId) {
  const letters = await tx.mailDelivery.findMany({ where: { userId, letterId: { startsWith: "mail-holiday-" }, claimedAt: { not: null } }, select: { granted: true } });
  return new Set(letters.flatMap(letter => letter.granted?.pieces ?? []).map(piece => `${piece.petId}:${piece.id}`));
}
const holidayWorn = (row, petId, owned) => ACCESSORY_ROWS.map(slot => holidayWear(petId, row?.[slot]))
  .find(piece => piece && row[piece.row] === piece.id && owned.has(`${petId}:${piece.id}`))?.id ?? null;

const a = (id, row, collection, en, zh) => Object.freeze({ id, row, collection, name: { en, "zh-Hans": zh } });
// In the order of the sheets: row by row, left to right.
export const PET_ACCESSORIES = Object.freeze([
  a("lilac-beret", "hat", "light", "Lilac Beret", "紫藤贝雷帽"),
  a("straw-sun-hat", "hat", "light", "Straw Sun Hat", "草编遮阳帽"),
  a("sage-bonnet", "hat", "light", "Sage Bonnet", "鼠尾草小帽"),
  a("blossom-wreath", "hat", "light", "Blossom Wreath", "花环"),
  a("flower-sprig", "hat", "light", "Flower Sprig", "鬓边花枝"),
  a("starlit-plume-cap", "hat", "noble", "Starlit Plume Cap", "星羽军帽"),
  a("midnight-hood", "hat", "noble", "Midnight Hood", "午夜兜帽"),
  a("golden-circlet", "hat", "noble", "Golden Circlet", "金叶头环"),
  a("voyager-goggles", "hat", "noble", "Voyager Goggles", "旅人风镜帽"),
  a("laurel-crown", "hat", "noble", "Laurel Crown", "月桂冠"),
  a("petal-capelet", "collar", "light", "Petal Capelet", "花瓣小披肩"),
  a("lilac-cape", "collar", "light", "Lilac Cape", "紫藤披风"),
  a("bell-bow", "collar", "light", "Bell Bow", "铃铛蝴蝶结"),
  a("cream-ruffle", "collar", "light", "Cream Ruffle", "奶油荷叶领"),
  a("sage-capelet", "collar", "light", "Sage Capelet", "鼠尾草披肩"),
  a("star-capelet", "collar", "noble", "Star Capelet", "星辰小披肩"),
  a("midnight-cape", "collar", "noble", "Midnight Cape", "午夜披风"),
  a("gilded-wing-collar", "collar", "noble", "Gilded Wing Collar", "金翼领"),
  a("star-mantle", "collar", "noble", "Star Mantle", "星夜斗篷"),
  a("crystal-drop", "pendant", "light", "Crystal Drop", "水晶坠"),
  a("glow-lantern", "pendant", "light", "Glow Lantern", "暖光小灯笼"),
  a("lilac-clover", "pendant", "light", "Lilac Clover", "紫色四叶坠"),
  a("crescent-bloom", "pendant", "light", "Crescent Bloom", "花月弯钩"),
  a("little-spellbook", "pendant", "light", "Little Spellbook", "小魔法书"),
  a("sealed-letter", "pendant", "light", "Sealed Letter", "花封信笺"),
  a("compass-star", "pendant", "noble", "Compass Star", "罗盘星"),
  a("crescent-crystal", "pendant", "noble", "Crescent Crystal", "新月水晶"),
  a("gilded-tome", "pendant", "noble", "Gilded Tome", "鎏金书册"),
  a("noble-lantern", "pendant", "noble", "Noble Lantern", "贵族提灯"),
  a("hourglass", "pendant", "noble", "Hourglass", "沙漏"),
  a("crystal-spire", "pendant", "noble", "Crystal Spire", "水晶尖坠"),
  a("gilded-feather", "pendant", "noble", "Gilded Feather", "金羽坠")
]);
export const ACCESSORIES_BY_ID = new Map(PET_ACCESSORIES.map(item => [item.id, item]));

// The pieces a Fairy Bond level opens (owner, 2026-11-06): only the golden puppy and Xiaobai dress,
// each in its own six pieces (PET_OWN_PIECES), twelve in all, each pet's unlocked on its own. From
// Lv 4 on, every level opens exactly one piece not opened yet, drawn at random from all twelve, so
// none repeats and the last one opens at Lv 15 (every piece by Lv 16 at the latest). A cape is the
// biggest change to a pet, so it is the rarest draw; necklaces the commonest: with every piece still
// there the first draw is a hat 40%, a necklace 50%, a cape 10%, and later draws weigh what is left
// the same way. Fixed per owner and worked out from the level alone: nothing is stored or migrated,
// and a level never changes what it gave.
export const DRESS_FROM_LEVEL = 4;
export const DRESS_WEIGHTS = Object.freeze({ hat: 4, pendant: 5, collar: 1 });
export const DRESS_PIECES = Object.freeze(Object.entries(PET_OWN_PIECES).flatMap(([petId, slots]) =>
  ACCESSORY_ROWS.flatMap(row => slots[row].map(id => Object.freeze({ petId, id, row, key: `${petId}:${id}` })))));
export const DRESS_ALL_BY_LEVEL = DRESS_FROM_LEVEL + DRESS_PIECES.length - 1;

// Which pieces `level` has opened: "petId:accessoryId" → the level that opened it.
export function unlockedPetPieces(userId, level) {
  const opened = new Map();
  let left = [...DRESS_PIECES];
  for (let at = DRESS_FROM_LEVEL; at <= level && left.length; at++) {
    const total = left.reduce((sum, piece) => sum + DRESS_WEIGHTS[piece.row], 0);
    let roll = stableFraction(`${userId}:${at}:dress`) * total;
    const index = left.findIndex(piece => (roll -= DRESS_WEIGHTS[piece.row]) < 0);
    const piece = left[index === -1 ? left.length - 1 : index];
    opened.set(piece.key, at);
    left = left.filter(item => item !== piece);
  }
  return opened;
}
// One pet's opened pieces: accessory id → level.
export const petUnlocks = (opened, petId) => new Map([...opened].filter(([key]) => key.startsWith(`${petId}:`)).map(([key, at]) => [key.slice(petId.length + 1), at]));

// Per slot, how many of its pieces (both pets') are open, for the Our Bond rewards list.
export const ACCESSORY_BANDS = Object.freeze(["hat", "pendant", "collar"].map(row => Object.freeze({ row, from: DRESS_FROM_LEVEL, to: DRESS_ALL_BY_LEVEL })));

// What the dogs eat (2026-11-23): kibble, their everyday food, and foods that are safe for dogs in
// small amounts, each listed as safe by the AKC or the ASPCA (the app shows how to serve each and
// what dogs must never eat: PetRingMenu.tsx FOOD_TIPS / NEVER_FEED).
export const PET_FOODS = Object.freeze([
  { id: "kibble", name: { en: "Kibble", "zh-Hans": "狗粮" } },
  { id: "carrot", name: { en: "Carrot", "zh-Hans": "胡萝卜" } },
  { id: "blueberries", name: { en: "Blueberries", "zh-Hans": "蓝莓" } },
  { id: "apple", name: { en: "Apple", "zh-Hans": "苹果" } },
  { id: "pumpkin", name: { en: "Pumpkin", "zh-Hans": "南瓜" } },
  { id: "banana", name: { en: "Banana", "zh-Hans": "香蕉" } },
  { id: "strawberries", name: { en: "Strawberries", "zh-Hans": "草莓" } },
  { id: "salmon", name: { en: "Salmon", "zh-Hans": "三文鱼" } },
  { id: "egg", name: { en: "Egg", "zh-Hans": "鸡蛋" } }
]);
const FOOD_IDS = new Set(PET_FOODS.map(food => food.id));
export const isPetFood = id => FOOD_IDS.has(id);
// The treats from before (until 2026-11-23) an owner may still hold count as these foods, so
// nobody loses food; feeding records the new id.
export const LEGACY_FOODS = Object.freeze({ "berry-tart": "blueberries", "flower-cookies": "kibble", "fish-biscuit": "salmon", "honey-seeds": "pumpkin" });
// Gifts are kibble more often than treats: kibble 3 in 11, each treat 1 in 11.
const GIFT_POOL = Object.freeze(["kibble", "kibble", "kibble", ...PET_FOODS.filter(food => food.id !== "kibble").map(food => food.id)]);

export const CHECK_IN_FOODS = 1;
export const LEVEL_UP_FOODS = 5;
export const FIRST_WEEK_FOODS = 3; // on the first planting of each local day (21 at most)
export const FIRST_WEEK_DAYS = 7;

// Food is a ledger like closeness: one row per food given (+1) or eaten (−1). `awardKey` makes
// each gift count once, however often it is retried. Random but fixed by owner and key.
async function giveFoods(tx, { userId, reason, key, count, localDate }) {
  const data = Array.from({ length: count }, (_, i) => {
    const awardKey = `${key}:${i}`;
    const pick = Math.floor(stableFraction(`${userId}:${awardKey}:food`) * GIFT_POOL.length) % GIFT_POOL.length;
    return { userId, foodId: GIFT_POOL[pick], delta: 1, reason, awardKey, localDate };
  });
  const repeated = await tx.gardenPetFood.findMany({ where: { userId, awardKey: { in: data.map(row => row.awardKey) } }, select: { awardKey: true } });
  const seen = new Set(repeated.map(row => row.awardKey));
  const fresh = data.filter(row => !seen.has(row.awardKey));
  if (fresh.length) await tx.gardenPetFood.createMany({ data: fresh, skipDuplicates: true });
  return fresh.map(row => row.foodId);
}

// A letter's treats (lib/mail-letters.js): given once per letter, keyed by its id.
export const giveMailFood = (tx, { userId, letterId, count, localDate }) =>
  giveFoods(tx, { userId, reason: "MAIL", key: `MAIL:${letterId}`, count, localDate });

export const giveCheckInFood = (tx, { userId, localDate }) =>
  giveFoods(tx, { userId, reason: "CHECK_IN", key: `CHECK_IN:${localDate}`, count: CHECK_IN_FOODS, localDate });

// Five foods per level reached. Given when the owner next looks (levels rise from many places),
// so an owner who was already at a level before pets existed gets those levels' food once too.
export async function syncLevelFoods(tx, { userId, level, localDate }) {
  const given = await tx.gardenPetFood.count({ where: { userId, reason: "LEVEL" } });
  if (given >= (level - 1) * LEVEL_UP_FOODS) return;
  for (let reached = 2; reached <= level; reached++) {
    await giveFoods(tx, { userId, reason: "LEVEL", key: `LEVEL:${reached}`, count: LEVEL_UP_FOODS, localDate });
  }
}

// `firstWeekDay`: today's place in the account's first local days, 0 on the day it was created.
export function giveFirstWeekFood(tx, { userId, localDate, firstWeekDay }) {
  if (firstWeekDay < 0 || firstWeekDay >= FIRST_WEEK_DAYS) return [];
  return giveFoods(tx, { userId, reason: "FIRST_WEEK", key: `FIRST_WEEK:${localDate}`, count: FIRST_WEEK_FOODS, localDate });
}

export async function foodStock(tx, userId) {
  const rows = await tx.gardenPetFood.findMany({ where: { userId }, select: { foodId: true, delta: true } });
  const stock = new Map(PET_FOODS.map(food => [food.id, 0]));
  for (const row of rows) {
    const id = LEGACY_FOODS[row.foodId] ?? row.foodId;
    if (stock.has(id)) stock.set(id, stock.get(id) + row.delta);
  }
  return stock;
}

// One food eaten. Returns the count left, or null when there is none to give.
export async function eatFood(tx, { userId, petId, foodId, localDate, key }) {
  const stock = await foodStock(tx, userId);
  if (!(stock.get(foodId) > 0)) return null;
  await tx.gardenPetFood.create({ data: { userId, foodId, delta: -1, reason: "FEED", awardKey: `FEED:${petId}:${key}`, localDate } });
  return stock.get(foodId) - 1;
}

const NO_OUTFIT = Object.freeze({ hat: null, collar: null, pendant: null });

// What a pet is wearing, leaving out anything no longer in the catalog or not yet opened.
const wornOf = (row, unlocked) => Object.fromEntries(ACCESSORY_ROWS.map(slot => {
  const id = row?.[slot];
  return [slot, id && unlocked.has(id) && ACCESSORIES_BY_ID.get(id)?.row === slot ? id : null];
}));

export async function petsSummary(tx, { userId, level, locale }) {
  const opened = unlockedPetPieces(userId, level), planned = unlockedPetPieces(userId, DRESS_ALL_BY_LEVEL);
  const anyPet = new Map();
  for (const [key, at] of opened) { const id = key.split(":")[1]; if (!anyPet.has(id) || at < anyPet.get(id)) anyPet.set(id, at); }
  const stock = await foodStock(tx, userId);
  const rows = await tx.gardenPetOutfit.findMany({ where: { userId } });
  const gifts = await ownedHolidayPieces(tx, userId);
  return {
    locale, level,
    // `unlocked` here: opened for either pet (an older app); `petPieces` says for which.
    accessories: PET_ACCESSORIES.map(item => ({
      id: item.id, row: item.row, collection: item.collection, name: item.name[locale],
      unlocked: anyPet.has(item.id), unlockedAtLevel: anyPet.get(item.id) ?? null
    })),
    petPieces: Object.fromEntries(Object.keys(PET_OWN_PIECES).map(petId => {
      const mine = petUnlocks(opened, petId);
      return [petId, Object.fromEntries(Object.values(PET_OWN_PIECES[petId]).flat().map(id => [id, mine.get(id) ?? null]))];
    })),
    // The level each of a pet's pieces opens at (all of them, opened or not), so a locked piece can say when.
    pieceLevels: Object.fromEntries(Object.keys(PET_OWN_PIECES).map(petId => [petId, Object.fromEntries(petUnlocks(planned, petId))])),
    outfits: Object.fromEntries(GARDEN_PETS.map(petId => [petId, wornOf(rows.find(row => row.petId === petId), petUnlocks(opened, petId))])),
    // The holiday pieces each dog has, and the one it wears (null: none). Apart from `outfits`, which
    // leaves them out: an app from before them would draw a cape for a piece it does not know.
    holidayPieces: Object.fromEntries(Object.entries(HOLIDAY_WEAR).map(([petId, pieces]) => [petId,
      pieces.filter(piece => gifts.has(`${petId}:${piece.id}`)).map(piece => ({ id: piece.id, row: piece.row, name: piece.name[locale] }))])),
    holidayWorn: Object.fromEntries(Object.keys(HOLIDAY_WEAR).map(petId => [petId, holidayWorn(rows.find(row => row.petId === petId), petId, gifts)])),
    // The owner's names for the dressing pets (null: their own) and when each may be renamed again.
    petNames: Object.fromEntries(Object.keys(PET_OWN_PIECES).map(petId => {
      const row = rows.find(item => item.petId === petId);
      return [petId, { name: row?.name ?? null, nextRenameAt: nextRenameAt(row)?.toISOString() ?? null }];
    })),
    foods: PET_FOODS.map(food => ({ id: food.id, name: food.name[locale], count: stock.get(food.id) }))
  };
}

// Sets a pet's outfit. `outfit` is checked by the caller's shape check; a piece that is not
// opened, or in the wrong row, answers an error name instead of saving.
export async function setPetOutfit(tx, { userId, petId, outfit, level }) {
  const unlocked = petUnlocks(unlockedPetPieces(userId, level), petId);
  const holiday = ACCESSORY_ROWS.map(slot => ({ slot, piece: holidayWear(petId, outfit[slot]) })).find(item => item.piece);
  if (holiday) {
    if (holiday.piece.row !== holiday.slot) return { error: "UNKNOWN_ACCESSORY" };
    if (!(await ownedHolidayPieces(tx, userId)).has(`${petId}:${holiday.piece.id}`)) return { error: "ACCESSORY_LOCKED" };
    outfit = { [holiday.slot]: holiday.piece.id }; // worn alone
  }
  for (const slot of ACCESSORY_ROWS) {
    const id = outfit[slot];
    if (id === null || id === undefined || holiday) continue;
    if (ACCESSORIES_BY_ID.get(id)?.row !== slot) return { error: "UNKNOWN_ACCESSORY" };
    // Only the puppy and Xiaobai dress, each in its own pieces; any other pet can only take things off.
    if (!PET_OWN_PIECES[petId]?.[slot].includes(id)) return { error: "UNKNOWN_ACCESSORY" };
    if (!unlocked.has(id)) return { error: "ACCESSORY_LOCKED" };
  }
  const data = { ...NO_OUTFIT, ...outfit };
  await tx.gardenPetOutfit.upsert({ where: { userId_petId: { userId, petId } }, create: { userId, petId, ...data }, update: data });
  return { outfit: data };
}

// Names (owner, 2026-11-06): the owner may rename the golden puppy and Xiaobai from Collection, but
// not often: once per pet every PET_RENAME_DAYS days. 1–12 characters after tidying (NFKC, single
// spaces); the route also runs the community content check. null means the pet's own name.
export const PET_NAME_MAX = 12;
export const PET_RENAME_DAYS = 7;
const RENAME_MS = PET_RENAME_DAYS * 24 * 60 * 60 * 1000;
export const tidyPetName = value => (typeof value === "string" ? value.normalize("NFKC").replace(/\s+/g, " ").trim() : "");
export function petNameProblem(value) {
  const name = tidyPetName(value);
  if (!name || [...name].length > PET_NAME_MAX || /[\p{Cc}\p{Cf}]/u.test(name)) return "PET_NAME_INVALID";
  return null;
}
const nextRenameAt = row => (row?.nameChangedAt ? new Date(row.nameChangedAt.getTime() + RENAME_MS) : null);

export async function renamePet(tx, { userId, petId, name, now = new Date() }) {
  if (!PET_OWN_PIECES[petId]) return { error: "UNKNOWN_PET" };
  if (petNameProblem(name)) return { error: "PET_NAME_INVALID" };
  const clean = tidyPetName(name);
  const row = await tx.gardenPetOutfit.findFirst({ where: { userId, petId } });
  const next = nextRenameAt(row);
  if (next && next > now) return { error: "RENAME_TOO_SOON", nextRenameAt: next.toISOString() };
  await tx.gardenPetOutfit.upsert({ where: { userId_petId: { userId, petId } },
    create: { userId, petId, ...NO_OUTFIT, name: clean, nameChangedAt: now }, update: { name: clean, nameChangedAt: now } });
  return { petId, name: clean, nextRenameAt: new Date(now.getTime() + RENAME_MS).toISOString() };
}

// Owned / total per reward band, for the levels list on Our Bond.
// What each level from Lv 2 to `maxLevel` brings the pets, so Our Bond can show it before it is
// reached: LEVEL_UP_FOODS treats (syncLevelFoods), and from DRESS_FROM_LEVEL the one outfit piece
// that level opens. The piece is fixed per owner (unlockedPetPieces), so the preview never lies.
export function petLevelRewards(userId, maxLevel, locale = "en") {
  const opened = unlockedPetPieces(userId, Math.min(maxLevel, DRESS_ALL_BY_LEVEL));
  const byLevel = new Map([...opened].map(([key, level]) => [level, DRESS_PIECES.find(piece => piece.key === key)]));
  return Array.from({ length: Math.max(0, maxLevel - 1) }, (_, i) => {
    const level = i + 2, piece = byLevel.get(level);
    return { level, foods: LEVEL_UP_FOODS, piece: piece ? { petId: piece.petId, id: piece.id, row: piece.row,
      name: ACCESSORIES_BY_ID.get(piece.id)?.name[locale] ?? piece.id } : null };
  });
}

export const accessoryBandProgress = (userId, level) => {
  const opened = unlockedPetPieces(userId, level);
  return ACCESSORY_BANDS.map(band => {
    const row = DRESS_PIECES.filter(piece => piece.row === band.row);
    return { row: band.row, from: band.from, to: band.to, owned: row.filter(piece => opened.has(piece.key)).length, total: row.length };
  });
};
