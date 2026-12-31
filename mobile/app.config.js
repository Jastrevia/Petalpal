const {appVariant,devBundleId,updateVersion,validateStoreEnvironment}=require('./release-config.cjs');
module.exports=({config})=>{
 const env=process.env;
 // ios-test is the store app too, signed for the team's own registered iPhones and iPads (installed over a cable, no TestFlight).
 // android-test is the store app as an APK, for trying it on real Android phones before Google Play; it gets the same checks.
 if(env.EAS_BUILD_PROFILE==='production'||env.EAS_BUILD_PROFILE==='android-test'||env.EAS_BUILD_PROFILE==='ios-test'||env.PETALPAL_STORE_BUILD==='1')validateStoreEnvironment(env);
 // The dev variant (free Personal Team, docs/usability-testing.md) has its own name, scheme and bundle ID, so it installs beside the store app.
 const dev=appVariant(env)==='dev';
 // OTA hotfixes (EAS Update) reach store builds only; the dev variant never asks the update service.
 const updates=dev?{...config.updates,enabled:false}:{...config.updates};
 // An OTA update carries only the files the installed app lacks (scripts/updateAssets.mjs). Never a build: it carries them all.
 if(env.PETALPAL_UPDATE_FILES&&!env.EAS_BUILD_PROFILE)updates.assetPatternsToBeBundled=JSON.parse(require('node:fs').readFileSync(env.PETALPAL_UPDATE_FILES,'utf8'));
 // An OTA hotfix can also be sent to the store version before this one (scripts/hotfix.mjs --for). Never a build: its version is app.json's.
 const version=env.PETALPAL_UPDATE_FOR&&!env.EAS_BUILD_PROFILE?updateVersion(env.PETALPAL_UPDATE_FOR):config.version;
 // iOS 27 needs the scene life cycle at launch (plugins/withIosSceneLifecycle.js).
 return {...config,version,updates,plugins:[...(config.plugins||[]),'./plugins/withIosSceneLifecycle.js','./plugins/withOptionalHardware.js'],name:dev?'PetalPal Dev':'PetalPal',...(dev?{scheme:'petalpal-dev'}:{}),
  ios:{...config.ios,...(dev?{bundleIdentifier:devBundleId(env)}:env.PETALPAL_IOS_BUNDLE_ID?{bundleIdentifier:env.PETALPAL_IOS_BUNDLE_ID}:{}),...(env.PETALPAL_IOS_BUILD_NUMBER?{buildNumber:env.PETALPAL_IOS_BUILD_NUMBER}:{}),supportsTablet:true},
  android:{...config.android,...(env.PETALPAL_ANDROID_PACKAGE?{package:env.PETALPAL_ANDROID_PACKAGE}:{}),...(env.PETALPAL_ANDROID_VERSION_CODE?{versionCode:Number(env.PETALPAL_ANDROID_VERSION_CODE)}:{})},
 };
};
