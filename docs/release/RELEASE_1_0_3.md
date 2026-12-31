# PetalPal 1.0.3：上架照着做（2026-12-29）

1.0.3 比 1.0.2 多一个原生功能（下课提醒的本地通知），所以必须是新的安装包。其余新功能也能通过热更新发给 1.0.2。

## 顺序（不能换）

1. 合并 `feat/timetable`。
2. 生产数据库加两张表：`202612280003_class_timetable`、`202612290001_tea_recipes`（只加表，不改旧数据）。
3. Render → PetalPal_v2 部署合并后的 commit。
4. 网页版：构建 → 上传 → 上线。
5. 打包：iOS 1.0.3 (7)，安卓 1.0.3 (2)。EAS 的 `PETALPAL_IOS_BUILD_NUMBER`、`PETALPAL_ANDROID_VERSION_CODE` 先加一。
6. 送审。**App Store 同一时间只能有一个版本在审**：1.0.2 还在审时，1.0.3 只能先放 TestFlight；1.0.2 上架后再建 1.0.3。

## 2026-12-29 上线后修的两件事

- **网页上喝茶是空白的。** GitHub 构建网页时用 `npm ci --ignore-scripts`，跳过了 `mobile/patches` 里我们对画图库的修改，所以线上花园也一直没有用上“更流畅”的那部分。现在 `scripts/build-cloudflare-web.mjs` 打包前自己打补丁，打不上就停；`npm run hotfix` 也一样。商店安装包由 EAS 构建，会正常运行安装脚本。
- **小花仙的 AI 回应由 Render 的 `AI_EVENT_REPLY_MODEL` 控制**：值填 `claude-haiku-5-5` 打开，删掉就关；想要更好的文笔可改填 `claude-sonnet-5-6`（单价约 20 倍，先看每人每月花费上限够不够）。只对同意了 AI 的用户生效；超出次数或花费上限、超时、内容不合规时，自动用写好的话。关掉不需要重新部署代码。

## 2026-12-29 流畅度（画质不变）

在 M2 Mac 的浏览器里测，2 倍清晰度、夜里：

| | 之前 | 现在 |
|---|---|---|
| 花园一帧用显卡多久 | 28–38 毫秒 | 6.7 毫秒 |
| 拖动花园 | 约 25 帧 | 60 帧 |
| 喝茶 | 25–30 帧 | 60 帧 |
| 开关喝茶 9 次后的内存 | 193 → 400 MB，一直涨 | 到 231 MB 就不再涨 |

- 秋千灯笼的 10 个光晕、月亮床和狗屋的影子，以前每帧都重新模糊一遍，现在只画一次（`SoftSprite everywhere`）。瀑布口的岸边一笔画完。
- 喝茶夜景的 11 只萤火虫各画各的小方块，不再让整个屏幕每个点都算一遍。
- 喝茶盖住花园时，秋千的灯不再让花园在下面偷偷重画。喝茶关掉后马上归还图片。
- 新旧画面逐点比过：255 级里最多差 2 级。
- 真手机还没测。都是 JS 改动，热更新就能送到手机。

## 2026-12-30 每一页都量过一遍（画质不变，只改网页）

在 M2 Mac 的浏览器里测，手机大小的窗口：

| | 之前 | 现在 |
|---|---|---|
| 信箱 | 约 10 帧 | 60 帧 |
| 折信、展信 | 卡 0.2 秒 | 不卡 |
| 走进凉亭 | 卡住 1.2 秒 | 0.04 秒 |
| 关掉盖住花园的页面 | 卡 0.1 秒 | 0.03 秒 |
| 进出凉亭 14 次 | 多占约 95 MB，不刷新不还 | 不再增加 |
| 树屋开一次月书 | 多占约 14 MB，不刷新不还 | 不再增加 |

- 信箱的光、花瓣和星星以前每一帧都重新算发光，现在只移动画好的图。
- 凉亭四本书的书脊提前画好放进安装包（`mobile/scripts/pavilion-spines/README.md` 写了怎么重画）。
- 画图库在网页上从不注销关掉的画布，最后一帧和整套图一直留着。现在所有画布关闭时都注销（`forgetWebView`），书页画完就放掉画板（`finishPicture`）。
- 还剩的小停顿：树屋第一次翻开月书时有几下约 0.1 秒（在画书页），打开喝茶时三下约 0.1 秒。
- 真手机还没测。

## 热更新发给谁

`app.json` 现在是 1.0.3，所以不加参数只会发给 1.0.3。还在用 1.0.2 的人要单独发一次：

```bash
npm run hotfix -- --for 1.0.2 "说明"
npm run hotfix -- "说明"
```

能收热更新的旧版本写在 `mobile/release-config.cjs` 的 `UPDATABLE_VERSIONS`。以后的代码如果用到 1.0.2 没有的原生功能，就把它删掉。

## 花的情绪特效和公告（2026-12-29 晚）

- 花园里：AI 从事件里读出的心情（最多两种），会在那朵花身边变成会动的小特效，一共 18 种，可以两两叠加。只有自己看得到，朋友来访只看到花。花的卡片和事件页仍是原来的花。
- 修好：花园开着时从夜里变成白天（或开始下雨），小岛会消失。
- 应用里的公告卡片和“花园里的新东西”那封信，改成和商店里的 1.0（12 月 11 日上架）对比后的全部内容。看过旧公告的人会再弹一次，礼物不会重复领。
- 花的留言：点👎马上算数，3 秒内再点一次就取消；过了 3 秒没取消，才弹出原因和拉黑；3 秒内关掉花的卡片，👎保留、不弹窗。
- 都是 JS 和图片，后端不用部署：网页发布一次，手机热更新。

## 小羊玩耍、同意界面和图鉴图标（2026-12-30 晚）

- 小羊低头顶的动作重画了（六只都是原来的羊）；两只小羊会互相顶，小羊也会找小金毛或马尔济斯玩。小羊脚下没有椭圆阴影。
- 第一次的同意界面把 AI 和花园天气分成两段说清楚：“两个都开启 / 只开启 AI / 先不开启”。后端没开天气时，只问 AI。
- 修好：花园重新加载时，签到卡片下面会叠出同意界面。现在一张一张来。
- 喝茶页的图鉴换成画出来的食谱书。
- 隐私政策写明天气也可以在这个界面开启（生效日期 12 月 30 日）。
- 没有数据库迁移。**后端要部署一次**（`lib/weather.js` 告诉 app 天气能不能用），再发网页，最后手机热更新。
- 真实天气要等 owner 本人接受 MET Norway 条款，并在 Render 填 `WEATHER_USER_AGENT`；没填时一切照旧。

## 更新说明（App Store “What's New” / Google Play “Release notes”，都在 500 字以内）

和商店里现在的 1.0 对比写的。实时天气和 VIP 还没开，没有写。

**简体中文**

```
· 小花仙会回应你写下的事，开心、紧张、生气、难过都可以
· 打开 AI 后，事件里的心情会围着花发光：小太阳、彩虹、小雨，一共十八种
· 新活动「和小花仙喝茶」：十二种材料，三十六款食谱等你解锁
· 新活动「课程表」：点一下就能加课，下课时可以提醒你休息
· 狗狗住进花园，有自己的小屋、九种吃的和节日新衣
· 1 月 1 日起，羊年小羊会来花园，一共六只
· 信箱有了目录，来信会带上小礼物
· 忘记密码可以用邮箱重设
· 花园更流畅，横屏更合适，修好了一些小问题
```

**English**

```
• PPL answers what you write, glad or sad
• With AI on, the feelings in an Event glow around its flower: a small sun, a rainbow, a little rain
• Tea with PPL: 36 recipes to find
• A class timetable, with a rest reminder after class
• The dogs live in your Garden, with a house, nine foods and holiday outfits
• From January 1, lambs for the Year of the Goat
• A Mailbox list, and letters with small gifts
• Reset your password by email
• A smoother Garden, better sideways, and small fixes
```

## 给审核员的话（加在原来的 Review Notes 后面）

```
New in 1.0.3: Garden > Activities > Class timetable can remind the user when a class ends. These are local notifications scheduled on the device; there are no push notifications. Permission is asked only after the user turns the reminder on, and no reward depends on it.
```

## 真机上要试的（电脑上试不了）

- 课程表 → 提醒：打开后系统才问权限；设一节几分钟后结束的课，锁屏，等通知。
- 拒绝权限后，课程表其他功能照常。
- 喝茶：拖材料、倒水、音乐盒；静音时没有声音。
- 内存（iPhone、iPad）：花园停着 10 分钟、点 6 次刷新、开关喝茶 3 次，内存不能一直涨。

## iPhone 和 iPad 的内存（2026-12-30）

- 量到的：iPad Pro 11（第 4 代，1.0.3 测试版 b9bb96ff）刚开 1.93 GB，后来 3.05 GB；Mac 上的 1.0.2 开了三天半，
  6.4 GB，其中 4 GB 是 214,637 张没放掉的小贴图。
- 原因：安卓上修过的几处内存问题，当时只在安卓上打开：移动动物脚下的模糊阴影、关掉花园时清空 Skia 的缓存、定时回收。
- 改法：现在 iPhone 和 iPad 也一样（`SoftSprite.tsx`、`GardenCanvas.tsx`、`gardenNativeFrames.ts` 和 Skia 补丁）；
  iOS 提醒内存不足时，也清空缓存。画面不变。
- 原生部分要新的安装包才有；JS 部分可以随 OTA 更新。iPad 上量过（2da886e5）：停着稳定在 1.4 GB 左右，
  刷新花园 5 次后是 1.5 到 1.6 GB，不再一直涨。

## iPhone 和 iPad 拖动、缩放花园（2026-12-30）

iPad Pro 11（第 4 代，M2，120 Hz 屏）上量的，镜头自己动，只走手指能拖到的范围：

| | 之前 | 现在 |
|---|---|---|
| 拖动、放大后拖动 | 63–66 帧，忽快忽慢；机器热了只剩 27–37 帧 | 稳定 60 帧 |
| 两指缩放 | 43 帧 | 稳定 60 帧 |
| 不限帧时最多能画多少 | 63–66 帧 | 约 100 帧（省下的就是热量和电） |

- 原因一：安卓和网页早就有的省显卡画法（水面、波纹、花瓣、萤火虫、瀑布水花、草地分两步画），iPhone 和 iPad 一直没用上。现在都用。
- 原因二：被小岛完全盖住的水也在画，占全部水面的三成。现在不画（`water/coveredWater.ts`，只给 iPhone 和 iPad；安卓没量过，没开）。小岛的图或位置改了，要重跑 `scripts/garden-covered-water.py`，测试会提醒。
- 原因三：120 Hz 的屏幕上花园追着 120 帧画，追不上，还把 iPad 烫到系统降速。现在隔一次画一次，间隔均匀。
- 缩放时先用存好的底图，快不够用时提前换新的（`snapshotRunsOut`），手停下就是最清晰的。
- 画质：被小岛盖住的地方，颜色最多差 2/255（算出来的）；其余画法和安卓、网页上线的一样。
- iPad 发烫后连续拖 1 分钟没有重新量过。iPhone 还没量过。

## 发更新（OTA）前必须做的（2026-12-30）

- 一次更新最多 1000 个文件，app 有 1300 多个。`npm run hotfix` 现在只带安装包里没有的；以前的写法发不出去。
- 每个上架包打好后，记下它带了哪些文件，并提交：`node scripts/recordBuildAssets.mjs <EAS build id>`
  （iOS 和安卓各一次，写进 `mobile/embedded-assets/`）。没有清单，脚本会停下。
- 发之前先检查，不会发布：`npm run hotfix -- --check --for 1.0.2`。1.0.2 查过：iOS 102 个、安卓 98 个文件，不缺图。
