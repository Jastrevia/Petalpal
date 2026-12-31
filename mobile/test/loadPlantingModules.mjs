import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
export function loadPlantingModules(storage, react, nativeStorage, web = true, dependencies = {}, development = false) {
  const cache = new Map();
  const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
    '../src/components/garden/planting');
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    if (file.endsWith('.json')) {
      module.exports = JSON.parse(fs.readFileSync(file, 'utf8'));
      return module.exports;
    }
    const requireLocal = (request) => {
      if (request in dependencies) return dependencies[request];
      if (request === 'react' && react) return react;
      if (request === 'expo-router' && react) return { useFocusEffect: (fn) => react.useEffect(fn, [fn]) };
      if (request === '@react-native-async-storage/async-storage') return nativeStorage ?? {};
      // Native-only packages that Node cannot load: the installed version is unknown and OTA updates are off.
      if (request === 'expo-location') return { Accuracy: { Lowest: 1 }, requestForegroundPermissionsAsync: async () => ({ granted: false }) };
      if (request === 'expo-application') return { nativeApplicationVersion: null, nativeBuildVersion: null, applicationId: null };
      if (request === 'expo-updates') return { isEnabled: false, channel: null, updateId: null, isEmbeddedLaunch: true };
      // The tea table is drawn with Skia and gestures, which Node cannot load either; teaTable.test.mjs covers it.
      if (/\/TeaTogether$/.test(request)) return { TeaTogether: 'TeaTogether' };
      // The feelings around flowers are drawn with Skia and Reanimated; flowerFeelings.test.mjs covers them.
      if (/\/FlowerFeelings$/.test(request)) return { FeelingLayer: 'FeelingLayer', FeelingsBehindFlowers: 'FeelingsBehindFlowers', feelingSeed: () => 1, useFeelings: () => null };
      if (/\/PetalRain$/.test(request)) return { PetalRain: 'PetalRain' }; // moved by Reanimated
      if (request.startsWith('@/assets/') || /\.(png|webp)$/.test(request)) return request;
      if (request.startsWith('.')) {
        let target = path.resolve(path.dirname(file), request);
        if (!path.extname(target)) target += fs.existsSync(target + '.ts') ? '.ts' : '.tsx';
        return load(target);
      }
      return require(request);
    };
    const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    const run = vm.runInNewContext('(function(exports, require, module) {\n' + outputText + '\n})', {
      ...(web ? { localStorage: storage, window: { localStorage: storage } } : {}), console, Uint8Array, URL, setTimeout,
      process: { env: dependencies.env ?? {} }, __DEV__: development, fetch: dependencies.fetch ?? globalThis.fetch,
      ...(dependencies.globalThis ? { globalThis: dependencies.globalThis } : {}),
      ...(dependencies.runtimeGlobals ?? {}),
    }, { filename: file });
    run(module.exports, requireLocal, module);
    return module.exports;
  }
  return (name) => {
    const file = path.join(directory, name);
    return load(file + (fs.existsSync(file + '.ts') ? '.ts' : '.tsx'));
  };
}
