# HarmonyOS (鸿蒙) — feasibility and progress

Status (2026-11-08): **Not started on purpose: a native HarmonyOS NEXT app is not built.**
iOS stays the main platform and Android comes second (see [android.md](android.md)); HarmonyOS
was only to be built if PetalPal meets the platform's requirements and the current code can be
reused unchanged. Today neither holds. This page records why and what would change the answer.

## Two kinds of Huawei phones

| Phone system | Runs Android apps? | What PetalPal needs |
|---|---|---|
| EMUI, HarmonyOS 2–4 (most Huawei phones sold outside China) | Yes, AOSP-compatible | Nothing extra: the Android build (`android.md`) installs as is. Listing it on AppGallery as an Android app is optional and needs a Huawei developer account. |
| HarmonyOS NEXT / HarmonyOS 5+ (mainly China mainland) | No (only through a user-installed compatibility layer) | A separate native app (`.hap`, ArkTS / ArkUI), signed through AppGallery Connect. |

So "鸿蒙" in this page means HarmonyOS NEXT.

## Requirement check (2026-11-08, from public sources; recheck before any decision)

### 1. Reusing the current code — NOT MET
- PetalPal is Expo SDK 57 + React Native 0.86 (`mobile/package.json`). Expo does not support
  HarmonyOS; React Native runs there only through RNOH (React Native for OpenHarmony), whose
  released lines are 0.72, 0.77, 0.82 and 0.84 (latest seen: 0.84.1). There is no 0.86 line.
- The Garden depends on `@shopify/react-native-skia` 2.6.2 (with our iOS texture patch),
  Reanimated 4.5 / Worklets, Gesture Handler, Screens, and Expo modules (router, audio,
  image-picker, secure-store, file-system, image, symbols, splash, …). Only some have community
  HarmonyOS ports, and those follow RNOH's React Native versions, not ours.
- Doing it would mean a second app on an older React Native with re-implemented native pieces,
  or downgrading the shared code. Both put the iOS app's stability and Garden quality at risk,
  which the owner ruled out.

### 2. Distribution and compliance — NOT MET today
- **App filing (APP备案, MIIT).** Apps distributed in China mainland must be filed. Huawei's
  guide has an option for an app run by an entity outside China whose servers are only outside
  mainland China ("您的APP服务器不在中国大陆"), so filing itself may be possible for PetalPal
  (Render in Oregon, Prisma Postgres us-west-1, Cloudflare). The legal publisher is still
  unconfirmed (`docs/release/STORE_SUBMISSION_CHECKLIST.md`).
- **Generative AI.** Weekly/Monthly reflections and Event insights call Anthropic models
  through Cloudflare AI Gateway. Public generative-AI features offered in China must use a model
  service filed with the Cyberspace Administration (CAC) and be registered (登记), with the
  filing number shown in the app. Anthropic's models are not filed in China, and app stores have
  removed unfiled AI apps before. PetalPal does not meet this.
- **Sign-in in China.** Sign-in and sign-up depend on Firebase Auth (`identitytoolkit` /
  `securetoken.googleapis.com`), which is blocked in China mainland (the same cause as the web
  sign-in failures for friends in China). A China listing would not work without a different
  identity provider.
- **Personal data.** Journals, Events and AI memories are stored in the United States. Serving
  China-mainland users would also bring PIPL cross-border transfer duties.

### Decision
Requirements are not met, so per the owner's instruction **we do not build a HarmonyOS NEXT app**.
No code, dependency or configuration was changed for HarmonyOS.

## What would have to change first (in this order)
1. Owner decides to serve China mainland, with a confirmed legal publisher.
2. A sign-in path that works in China (see the China login options in the integration notes).
3. AI features either turned off for China or moved to a CAC-filed model, with registration and
   the in-app notice; legal review of PIPL cross-border transfer.
4. RNOH supports our React Native line (0.86 or later) and the Garden's native libraries
   (Skia with our texture budget, Reanimated 4/Worklets, Gesture Handler), measured on a real
   HarmonyOS device for picture quality, frame rate and heat — never by lowering quality.
5. Then: Huawei developer account (real-name verified), app filing, AppGallery Connect project,
   signing, and a separate `harmony/` app shell that reuses the shared JavaScript unchanged.

## Sources
- Huawei: APP核准（APP备案）指引 — https://developer.huawei.com/consumer/cn/doc/app/50130-FAQ
- Huawei: HarmonyOS app release guide — https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-publish-app
- Huawei: HarmonyOS app registration guide and FAQs — https://forums.developer.huawei.com/forumPortal/en/topic/0205205672275672024
- RNOH repository — https://gitcode.com/openharmony-sig/ohos_react_native
- Huawei × Software Mansion on RNOH — https://swmansion.com/blog/huawei-x-software-mansion-bringing-react-native-support-to-harmonyos-next-82e02bd75549/
- RNOH 0.84 release report (2026-09) — https://news.sina.cn/sx/2026-09-15/detail-inirwmwa6988630.d.html
- CAC generative AI filing and registration notice — https://www.cac.gov.cn/2024-04/02/c_1713729983803145.htm
- Expo HarmonyOS support request (unofficial) — https://github.com/stablyai/orca/issues/15440

These are public pages read on 2026-11-08, not legal advice. Recheck them before any decision.
