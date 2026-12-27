import { createHash } from "node:crypto";
import flowerDB from "../data/flowerDB.js";
import { generateFlowerMetadata } from "./flower-engine.js";
import { awaitsPlanting } from "./garden-response.js";
import { CANONICAL_PRIMARY_GARDEN_MOODS, isSupportedPrimaryGardenMood, speciesCodeForName, speciesPoolForPrimary, EXCLUDED_SECONDARY_EMOTIONS, SECONDARY_EMOTION_LABELS } from "./flower-variant-config.js";
import { selectFlowerSecondaryEmotions } from "./secondary-emotion-selector.js";

const productLabels = new Set(SECONDARY_EMOTION_LABELS.filter((label) => !EXCLUDED_SECONDARY_EMOTIONS.includes(label)));

export function canonicalEventLabels(result, primaryGardenMood) {
  const labels = result?.labels;
  if (!Array.isArray(labels) || labels.length > 2 || new Set(labels).size !== labels.length || labels.some((label) => !productLabels.has(label))) return null;
  const selected = selectFlowerSecondaryEmotions({ primaryGardenMood, candidates: labels, selectionPolicy: "llm" });
  return selected.length === labels.length && selected.every((item, index) => item.label === labels[index]) ? labels : null;
}

export function previewEventFlower({ userId, localDate, primaryGardenMood, labels = [], recentFlowers = [] }) {
  if (!isSupportedPrimaryGardenMood(primaryGardenMood)) return null;
  const { pool: options } = speciesPoolForPrimary(primaryGardenMood, flowerDB);
  return generateFlowerMetadata({
    options, primaryGardenMood, localDate, userId, recentFlowers,
    secondaryEmotions: selectFlowerSecondaryEmotions({ primaryGardenMood, candidates: labels, selectionPolicy: "llm" })
  });
}

// The mood pools hold exactly the species the Garden can draw (lib/flower-variant-config.js).
const speciesWithArt = new Set(CANONICAL_PRIMARY_GARDEN_MOODS.flatMap((mood) => speciesPoolForPrimary(mood, flowerDB).pool.map(({ speciesCode }) => speciesCode)));

// An early Event may still hold a flower the Garden has no art for (Blue Rose, Lotus, Cherry Blossom …):
// the app shows an emoji and refuses to plant it. Until it is planted it becomes a flower of the same
// mood that has art, always the same one for that flower, so what the owner sees is what gets planted
// (lib/flower-placement.js stores it then). A planted flower, or one with art, is returned as it is.
export function withPlantableSpecies(flower) {
  if (!awaitsPlanting(flower) || speciesWithArt.has(flower.speciesCode || speciesCodeForName(flower.name))) return flower;
  if (!CANONICAL_PRIMARY_GARDEN_MOODS.includes(flower.mood)) return flower;
  const { pool } = speciesPoolForPrimary(flower.mood, flowerDB);
  if (!pool.length) return flower;
  const { name, meaning, img, speciesCode } = pool[createHash("sha256").update(`plantable:${flower.id}`).digest().readUInt32BE(0) % pool.length];
  return { ...flower, name, meaning, img, speciesCode };
}
