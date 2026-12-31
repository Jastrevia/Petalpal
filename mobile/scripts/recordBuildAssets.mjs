// Notes which pictures and sounds a finished store build carries, so an OTA update can leave them out (scripts/hotfix.mjs).
// Run it once for every build that people will have:
//
//   node scripts/recordBuildAssets.mjs <EAS build id>
//
// It writes embedded-assets/<version>-<platform>.json. Only the list inside the package is read, a few hundred KB of its 450 MB.
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [id] = process.argv.slice(2);
if (!/^[0-9a-f-]{36}$/.test(id ?? '')) { console.error('Which build?  node scripts/recordBuildAssets.mjs <EAS build id>'); process.exit(1); }
const build = JSON.parse(execFileSync('npx', ['-y', 'eas-cli@27.9.0', 'build:view', id, '--json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
if (build.status !== 'FINISHED') throw new Error(`Build ${id} is ${build.status}`);
const url = build.artifacts.applicationArchiveUrl ?? build.artifacts.buildUrl; // Signed: never printed.

const bytes = async (range) => {
  const response = await fetch(url, { headers: { Range: `bytes=${range}` } });
  if (response.status !== 206) throw new Error(`The package cannot be read in parts (HTTP ${response.status})`);
  return { data: Buffer.from(await response.arrayBuffer()), size: Number(response.headers.get('content-range').split('/')[1]) };
};
// A zip ends with a table of what it holds.
const { data: tail, size } = await bytes('-65557');
const end = tail.lastIndexOf(Buffer.from('504b0506', 'hex'));
if (end < 0) throw new Error('Not a zip package');
const tableAt = tail.readUInt32LE(end + 16), table = (await bytes(`${tableAt}-${tableAt + tail.readUInt32LE(end + 12) - 1}`)).data;
let found = null;
for (let at = 0; at + 46 <= table.length && table.readUInt32LE(at) === 0x02014b50;) {
  const nameLength = table.readUInt16LE(at + 28), name = table.toString('utf8', at + 46, at + 46 + nameLength);
  if (name.endsWith('/app.manifest')) found = { packed: table.readUInt16LE(at + 10) === 8, length: table.readUInt32LE(at + 20), at: table.readUInt32LE(at + 42) };
  at += 46 + nameLength + table.readUInt16LE(at + 30) + table.readUInt16LE(at + 32);
}
if (!found) throw new Error('This package has no app.manifest: it cannot take updates');
const head = (await bytes(`${found.at}-${found.at + 29}`)).data, from = found.at + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
if (from + found.length > size) throw new Error('The package is cut short');
const raw = (await bytes(`${from}-${from + found.length - 1}`)).data;
const hashes = [...new Set(JSON.parse((found.packed ? inflateRawSync(raw) : raw).toString('utf8')).assets.map(asset => asset.packagerHash))].filter(Boolean).sort();
if (!hashes.length) throw new Error('The list in this package is empty');

const platform = build.platform.toLowerCase();
const file = path.join(root, 'embedded-assets', `${build.appVersion}-${platform}${build.buildProfile === 'production' ? '' : `-${build.buildProfile}`}.json`);
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, `${JSON.stringify({ build: id, number: build.appBuildVersion, commit: build.gitCommitHash, hashes }, null, 1)}\n`);
console.log(`${path.relative(root, file)}: ${hashes.length} files`);
