# Google Play：照着填就行（2026-12-25）

截图和宣传图在 主仓库文件夹的 `app-store/1.0.2/google-play/`（不提交）。下面每块都能直接复制。

## 1. 创建应用

| 字段 | 填 |
|---|---|
| App name | `PetalPal` |
| Default language | English (United States)，再加 Chinese (Simplified) |
| App or game | App |
| Free or paid | Free |
| Category | Lifestyle |
| Email | contact@jastrevia.com |
| Privacy policy | https://app.jastrevia.com/legal/privacy.html |

## 2. 商店文字

**Short description（80 字内）**

```
A painted garden for your days: write a moment, pick a mood, grow a flower.
```

```
写下一件小事，选一个心情，它就在你的手绘花园里开成一朵花。
```

**Full description**：和 App Store 同一份（英文、中文都一样），只有一处要改：别出现 iPhone、Apple、App Store。

## 3. 应用内容（App content，每项都要填完才能发布）

| 项目 | 选 |
|---|---|
| Privacy policy | 上面的链接 |
| App access | “All or some functionality is restricted” → 加一条说明，填审核账号的用户名和密码（只在后台填） |
| Ads | No |
| Content rating | 问卷类别选 “All other app types”；用户之间能互动：**Yes**；能分享位置给别人：No；暴力、色情、赌博、毒品：No；有用户生成内容并有举报、拉黑：Yes |
| Target audience | 只勾 **18 and over** |
| News app / Government app / Financial features | No |
| Health apps | 勾 “Stress management, relaxation, mental acuity” 类；不是医疗器械，不给诊断 |
| Data safety | 见下一节 |

App access 的说明（英文）：

```
Sign in with the name and password below (no email or code needed).
AI is off by default. To try it: Me > AI & privacy.
To report or block: open a friend's Garden or a message.
To delete the account: Me > Privacy & support > Delete Account.
There is nothing to buy in this version.
```

## 4. Data safety（数据安全）

- Does your app collect or share user data? **Yes**
- Encrypted in transit? **Yes**
- Can users request deletion? **Yes** → 链接 https://app.jastrevia.com/legal/account-deletion.html
- 账号怎么建立：Username and password（邮箱可选连接）

| 类型 | Collected | Shared | 可选吗 | 用途 |
|---|---|---|---|---|
| Name（账号名） | Yes | No | 必需 | App functionality, Account management |
| Email address | Yes | No | 可选 | Account management |
| User IDs | Yes | No | 必需 | App functionality, Account management |
| Approximate location | Yes | No | 可选（花园天气） | App functionality |
| Photos | Yes | No | 可选（日记封面） | App functionality |
| Voice or sound recordings | Yes，勾 “processed ephemerally” | No | 可选 | App functionality |
| Other in-app messages（朋友留言） | Yes | No | 可选 | App functionality |
| Other user-generated content（事件、日记、心情） | Yes | No | 必需 | App functionality, Personalization |
| Health info（心情） | Yes | No | 必需 | App functionality |
| Crash logs / Diagnostics | Yes | No | 必需 | Analytics |

“Shared” 填 No 的理由：Cloudflare、Anthropic、Firebase 是替我们处理数据的服务商，Google 的定义里不算分享；朋友看到留言是用户自己发起的。

## 5. 封闭测试（现在就要开始，14 天算不快）

1. 后台 → Testing → Closed testing → 建一个 track，上传 AAB。
2. 建一个邮箱列表，放 **至少 12 人**（多放几个，15～20 个更稳；要是谷歌账号）。
3. 把 opt-in 链接发给他们：点“Become a tester”→ 从 Play 装上 → **14 天内不要退出测试**，期间打开用一用。
4. 满 14 天后，Dashboard 出现 “Apply for production”：写清楚测试者怎么找的、收到什么反馈、改了什么。
