# 上架被拒风险：以审核员的眼光过一遍（2026-12-25）

结论先说：代码能解决的已经解决。**没有人能保证 100% 通过**：审核是人做的，国内版还取决于备案和 AI 登记，这两件不由我们决定。

## 一、已经改好的（本分支）

| 审核员会看到什么 | 依据 | 改法 |
|---|---|---|
| 使用条款写着“仅限邀请的内测”，App 却已公开上架 | App Review 2.2（不收测试版） | 删掉，测试会拦住“beta / 内测”字样 |
| 隐私政策说“我们从不接触你的密码”，而用名字登录的账号密码（哈希）存在我们服务器 | App Review 5.1.1；Google Play 用户数据政策 | 照实写；没有邮箱的账号怎么申请删除也写了 |
| 中文说“不保留已删除账号的备份”，英文说最多 30 天 | 同上 | 中英一致：最多 30 天 |
| 没写团队会阅读用户反馈 | 同上 | 补上 |
| 安卓版的会员文字全是 Apple ID、App Store | Google Play 元数据与付款政策 | 按商店显示 |
| iOS 隐私清单只写了崩溃数据 | App Privacy | 补齐：名字、邮箱、用户 ID、内容、照片、录音、客服、大致位置、购买记录 |
| 删除账号后 RevenueCat 还留着记录 | 5.1.1(v) | 一起删除 |
| “即将开放”字样、没有做完的页面（小花仙做茶、聚会、换装等只有后端） | 2.1（完整性） | App 里没有任何入口；旧链接打不开；多余文字已删 |

## 二、本来就符合的（核对过代码）

- 注册前同意条款；可以举报用户、留言、AI 内容；可以拉黑；有人工处理页面（苹果 1.2、Google 用户生成内容政策）。
- AI 默认关闭；开启前写明发给谁（Cloudflare、Anthropic）、发什么（苹果 5.1.2(i)，2025-11 起明确要求）。AI 内容能在 App 里举报（Google AI 生成内容政策）。
- 删除账号在 App 里就能完成，另有网页说明。
- 没有第三方登录，所以不需要“通过 Apple 登录”。
- 目标 SDK 36（Google 2026-08-31 起要求）；NDK 27（16 KB 页，2027-02-01 起不支持就不能更新）；图片约 362 MB，低于 Google Play 基础包 500 MB 的上限。

## 三、只有你能办，且会决定时间的

| 事 | 为什么急 |
|---|---|
| **Google Play：个人开发者账号要先做封闭测试，12 个人连续参加 14 天**，之后申请正式发布，审核一般 7 天内 | 从开始那天算，最快约 3 周。想 1 月上线，现在就要开始找人 |
| Google Play 后台：数据安全表、内容分级、目标年龄（18+）、健康类应用声明 | 心情记录填“情绪/压力管理”类最稳妥；答案照 `STORE_PRIVACY_WORKSHEETS.md` |
| App Store：App 隐私里有会员之后要加“购买记录” | 1.0.1 先不带会员，不用加 |
| 国内：App 备案（1～3 周） | 没有备案号，苹果中国区和国内安卓商店都不能上 |
| 国内：AI 登记 | 由网信办审批，个人能不能办要当面问。所以准备了**不带 AI 的第一版**，备案一下来就能交 |
| 国内安卓商店：软件著作权 | 多数商店要；普通登记 1～2 个月。没有的先上不要求的商店 |

## 四、提交时写给审核员的话（英文，直接复制）

> PetalPal is a private journal: write a small moment, pick a mood, and a flower grows in your Garden.
> It gives no diagnosis or medical advice. Sign in with the review account's name and password (no email needed).
> AI is off until the person turns it on; the question names the services used. To try it: Me → AI & privacy.
> Report or block: open a friend's Garden or a message → ⋯. Delete the account: Me → Delete Account.
> There is nothing to buy in this version.

## 五、鸿蒙

- 华为**旧系统**（鸿蒙 4 及以前）能直接装安卓版，不用另做；你家那台荣耀就是这样测的。
- **鸿蒙 5 以后（NEXT）** 不能装安卓 App，要用华为的语言重做。我们用的 React Native 0.86 和花园的图形库都没有对应版本，
  硬做等于另写一个 App，1 月不可能，建议先不做。细节见 [hongmeng.md](../../hongmeng.md)。

## 来源（2026-12-25 查）

- Google Play：[包大小](https://support.google.com/googleplay/android-developer/answer/9859372)、[封闭测试](https://support.google.com/googleplay/android-developer/answer/14151465)、[目标 SDK](https://support.google.com/googleplay/android-developer/answer/11926878)、[AI 内容](https://support.google.com/googleplay/android-developer/answer/13985936)、[用户内容](https://support.google.com/googleplay/android-developer/answer/9876937)、[健康类](https://support.google.com/googleplay/android-developer/answer/12261419)、[16 KB](https://developer.android.com/guide/practices/page-sizes)
- Apple：[近期要求](https://developer.apple.com/news/upcoming-requirements/)、[审核指南更新](https://developer.apple.com/news/?id=ey6d8onl)
- 网信办：[生成式 AI 备案与登记](https://www.cac.gov.cn/2024-04/02/c_1713729983803145.htm)

软著要求和办理时长来自一般经验和第三方文章，没有找到各商店 2026 年的官方原文，提交前以各商店后台为准。
