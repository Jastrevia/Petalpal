import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// EAS Update takes at most 1000 files in one update, and the app has over 1300 (2026-12-30: no update could be published). What
// the installed app already carries need not be sent: it looks in its own package for whatever an update leaves out, by the
// file's hash (expo-updates 57, both phones). So only new and changed files go along.
export const MOST_FILES = 950;

export function readEmbedded(root, name) {
  const file = path.join(root, 'embedded-assets', `${name}.json`);
  if (!existsSync(file)) throw new Error(`Nobody has noted what the ${name} build carries. Run  node scripts/recordBuildAssets.mjs <EAS build id>  first`);
  const { hashes } = JSON.parse(readFileSync(file, 'utf8'));
  if (!hashes?.length) throw new Error(`embedded-assets/${name}.json is empty`);
  return new Set(hashes);
}

/** `assets`: the values of one platform's assetmap.json (the two platforms use some files of their own). `embedded`: the hashes in its package. */
export function filesToSend(assets, embedded) {
  return assets.filter(asset => !asset.fileHashes.every(hash => embedded.has(hash)));
}

/** As patterns for `updates.assetPatternsToBeBundled`: these files and no others. */
export function patternsFor(assets, root) {
  const patterns = [...new Set(assets.map(asset => asset.files[0]))].map(file => path.relative(root, file).split(path.sep).join('/').replace(/[\\$^*+?()[\]{}|!@]/g, '\\$&'));
  // An empty list would mean every file.
  return patterns.length ? patterns : ['no-new-files'];
}

/** An exported update: every file the app may ask for is in it or in the installed package. Returns how many files it carries. */
export function checkUpdate(dir, platform, embedded) {
  const sent = new Set(JSON.parse(readFileSync(path.join(dir, 'metadata.json'), 'utf8')).fileMetadata[platform].assets.map(asset => path.basename(asset.path)));
  for (const hash of sent) if (!existsSync(path.join(dir, 'assets', hash))) throw new Error(`The update names a file it does not hold: ${hash}`);
  // A picture in several sizes needs only one of them on the phone.
  const lost = Object.values(JSON.parse(readFileSync(path.join(dir, 'assetmap.json'), 'utf8')))
    .filter(asset => !asset.fileHashes.some(hash => sent.has(hash) || embedded.has(hash)));
  if (lost.length) throw new Error(`${lost.length} files are neither in the update nor in the app, the first is ${lost[0].name}.${lost[0].type}`);
  if (sent.size > MOST_FILES) throw new Error(`${sent.size} files: more than one update can carry`);
  return sent.size;
}
