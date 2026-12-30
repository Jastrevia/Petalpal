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

## 热更新发给谁

`app.json` 现在是 1.0.3，所以不加参数只会发给 1.0.3。还在用 1.0.2 的人要单独发一次：

```bash
npm run hotfix -- --for 1.0.2 "说明"
npm run hotfix -- "说明"
```

能收热更新的旧版本写在 `mobile/release-config.cjs` 的 `UPDATABLE_VERSIONS`。以后的代码如果用到 1.0.2 没有的原生功能，就把它删掉。

## 更新说明（App Store “What's New” / Google Play “Release notes”，都在 500 字以内）

**简体中文**

```
· 小花仙会回应你写下的事：开心时恭喜你，紧张、生气、迷茫、难过时陪你待一会儿
· 新活动「课程表」：点一下就能加课，下课时可以让小花仙提醒你休息
· 新活动「和小花仙喝茶」：十二种材料，三十六款食谱，等你一一解锁
· 羊年的六只小羊会来到花园里
· 信箱多了目录，哪封没读、哪封有礼物，一眼就能看到
· 花园更流畅，修好了一些小问题
```

**English**

```
• PPL answers what you write: she congratulates you on good news, and keeps you company when you are nervous, angry, lost or sad
• New: a class timetable. Tap to add a class, and let PPL remind you to rest when it ends
• New: tea with PPL. Twelve ingredients and thirty-six recipes to find
• Six lambs come to the Garden for the Year of the Goat
• Your Mailbox now lists every letter, so you can see what is unread and what holds a gift
• A smoother Garden, and small fixes
```

## 给审核员的话（加在原来的 Review Notes 后面）

```
New in 1.0.3: Garden > Activities > Class timetable can remind the user when a class ends. These are local notifications scheduled on the device; there are no push notifications. Permission is asked only after the user turns the reminder on, and no reward depends on it.
```

## 真机上要试的（电脑上试不了）

- 课程表 → 提醒：打开后系统才问权限；设一节几分钟后结束的课，锁屏，等通知。
- 拒绝权限后，课程表其他功能照常。
- 喝茶：拖材料、倒水、音乐盒；静音时没有声音。
