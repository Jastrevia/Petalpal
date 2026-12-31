// Local preview only (npm run web:local). Served by scripts/web-local/start.mjs before the app loads;
// never bundled into the app. Sign-in and every API answer are synthetic: nothing here reaches
// Firebase, the PetalPal servers or real people. Sign in with preview@example.invalid / preview-only.
(function () {
  const API = 'https://api.synthetic.invalid';
  const nativeFetch = window.fetch.bind(window);
  const uid = 'local-preview-owner', email = 'preview@example.invalid';
  let password = 'preview-only'; // (a new preview account sets its own)
  let fairyName = 'PPL'; // (and names its Garden Fairy)
  const preferredLocale = new URLSearchParams(location.search).get('lang') === 'zh-Hans' ? 'zh-Hans' : 'en';
  const user = { id: uid, accountId: 'PP12345678', name: 'Local Preview', avatar: '🦋', email, timezone: 'America/Vancouver', preferredLocale, aiConsent: true };
  // People to find and friend requests, so every state of Friends → Requests can be tried.
  const ago = days => new Date(Date.now() - days * 86400e3).toISOString();
  const people = [
    { id: 'p-jeanc', name: 'JeanC', accountId: 'PP29240943', avatar: '🌷' }, { id: 'p-jeanchou', name: 'JeanChou', accountId: 'PP20731856', avatar: '🪻' },
    { id: 'p-jeanflower', name: 'JeanC_Flower', accountId: 'PP33671204', avatar: '🌸' }, { id: 'p-jeanclover', name: 'JeanClover', accountId: 'PP29840122', avatar: '🍀' },
    { id: 'p-jeanc1212', name: 'JeanC1212', accountId: 'PP44122788', avatar: '🌼' }];
  let incomingRequests = [{ id: 'r-star', senderId: 'p-star', receiverId: uid, status: 'pending', createdAt: ago(1),
    sender: { id: 'p-star', name: 'Star Night', accountId: 'PP55667788', avatar: '🌙' } }];
  const outgoingRequests = [
    { id: 'r-jeanclover', senderId: uid, receiverId: 'p-jeanclover', status: 'pending', createdAt: ago(1), receiver: people[3] },
    { id: 'r-jeanchou', senderId: uid, receiverId: 'p-jeanchou', status: 'pending', createdAt: ago(2), receiver: people[1] }];
  const json = (data, status = 200, delay = 0) => new Promise(resolve => setTimeout(() => resolve(new Response(JSON.stringify(data),
    { status, headers: { 'Content-Type': 'application/json' } })), delay));
  const token = () => {
    const now = Math.floor(Date.now() / 1000);
    const encode = v => btoa(JSON.stringify(v)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid, aud: 'petalpal-synthetic',
      iss: 'https://securetoken.google.com/petalpal-synthetic', email: accountEmail || undefined, email_verified: emailVerified, iat: now, auth_time: now,
      exp: now + 3600, firebase: { sign_in_provider: accountEmail ? 'password' : 'custom' } })}.synthetic`;
  };
  const day = offset => { const d = new Date(); d.setDate(d.getDate() - offset); return d.toISOString().slice(0, 10); };
  let petalDrawn = null;
  // The first-time tour's server record (lib/onboarding-tutorial.js, simplified). The preview owner
  // is an existing account (finished); a new preview account starts the tour. Kept for this tab, so a
  // reload resumes it like another device would; ?tour=new starts it again.
  const TOUR_KEY = 'petalpal-preview-tour';
  const TOUR_ORDER = ['intro.name', 'intro.celebrate', 'garden.zoom', 'event.nav', 'event.write', 'event.mood', 'event.save', 'event.flower',
    'plant.place', 'plant.growth', 'plant.months', 'treehouse.enter', 'treehouse.shelf', 'treehouse.books', 'treehouse.archive', 'treehouse.journal',
    'treehouse.back', 'mailbox', 'friends.nav', 'friends.search', 'friends.house', 'friends.visit', 'friends.return', 'fairy.feed', 'fairy.bond',
    'fairy.keepsakes', 'me.space', 'me.privacy', 'finale', 'done'];
  const freshTour = () => ({ status: 'active', step: 'intro.name', fairyNamed: false, firstEventId: null, firstFlowerId: null, flowerPlanted: false });
  let tour = (() => { try { return JSON.parse(sessionStorage.getItem(TOUR_KEY)); } catch { return null; } })()
    || { status: 'completed', step: 'done', fairyNamed: true, firstEventId: null, firstFlowerId: null, flowerPlanted: true };
  if (new URLSearchParams(location.search).get('tour') === 'new') tour = freshTour();
  if (tour.fairyName) fairyName = tour.fairyName;
  const saveTour = () => { try { sessionStorage.setItem(TOUR_KEY, JSON.stringify({ ...tour, fairyName })); } catch {} };
  const tourView = () => ({ ...tour, fairyName });
  let followAnswered = false; // (her day-after question, answered in this tab)
  const petNames = {}; // (renamed in this preview session)
  const petPieces = [['lilac-beret', 'hat', 'Lilac Beret', '紫藤贝雷帽'], ['straw-sun-hat', 'hat', 'Straw Sun Hat', '草编遮阳帽'], ['sage-bonnet', 'hat', 'Sage Bonnet', '鼠尾草小帽'],
    ['blossom-wreath', 'hat', 'Blossom Wreath', '花环'], ['flower-sprig', 'hat', 'Flower Sprig', '鬓边花枝'], ['starlit-plume-cap', 'hat', 'Starlit Plume Cap', '星羽军帽'],
    ['midnight-hood', 'hat', 'Midnight Hood', '午夜兜帽'], ['golden-circlet', 'hat', 'Golden Circlet', '金叶头环'], ['voyager-goggles', 'hat', 'Voyager Goggles', '旅人风镜帽'],
    ['laurel-crown', 'hat', 'Laurel Crown', '月桂冠'], ['petal-capelet', 'collar', 'Petal Capelet', '花瓣小披肩'], ['lilac-cape', 'collar', 'Lilac Cape', '紫藤披风'],
    ['bell-bow', 'collar', 'Bell Bow', '铃铛蝴蝶结'], ['cream-ruffle', 'collar', 'Cream Ruffle', '奶油荷叶领'], ['sage-capelet', 'collar', 'Sage Capelet', '鼠尾草披肩'],
    ['star-capelet', 'collar', 'Star Capelet', '星辰小披肩'], ['midnight-cape', 'collar', 'Midnight Cape', '午夜披风'], ['gilded-wing-collar', 'collar', 'Gilded Wing Collar', '金翼领'],
    ['star-mantle', 'collar', 'Star Mantle', '星夜斗篷'], ['crystal-drop', 'pendant', 'Crystal Drop', '水晶坠'], ['glow-lantern', 'pendant', 'Glow Lantern', '暖光小灯笼'],
    ['lilac-clover', 'pendant', 'Lilac Clover', '紫色四叶坠'], ['crescent-bloom', 'pendant', 'Crescent Bloom', '花月弯钩'], ['little-spellbook', 'pendant', 'Little Spellbook', '小魔法书'],
    ['sealed-letter', 'pendant', 'Sealed Letter', '花封信笺'], ['compass-star', 'pendant', 'Compass Star', '罗盘星'], ['crescent-crystal', 'pendant', 'Crescent Crystal', '新月水晶'],
    ['gilded-tome', 'pendant', 'Gilded Tome', '鎏金书册'], ['noble-lantern', 'pendant', 'Noble Lantern', '贵族提灯'], ['hourglass', 'pendant', 'Hourglass', '沙漏'],
    ['crystal-spire', 'pendant', 'Crystal Spire', '水晶尖坠'], ['gilded-feather', 'pendant', 'Gilded Feather', '金羽坠']];
  const petOpened = new Set([...petPieces.filter(([, row]) => row === 'hat').map(([id]) => id), 'petal-capelet', 'lilac-cape', 'crystal-drop', 'glow-lantern', 'compass-star', 'crescent-crystal', 'midnight-cape', 'crystal-spire']);
  const petFoods = [['kibble', 'Kibble', '狗粮', 4], ['carrot', 'Carrot', '胡萝卜', 2], ['blueberries', 'Blueberries', '蓝莓', 1], ['apple', 'Apple', '苹果', 1],
    ['pumpkin', 'Pumpkin', '南瓜', 0], ['banana', 'Banana', '香蕉', 1], ['strawberries', 'Strawberries', '草莓', 0], ['salmon', 'Salmon', '三文鱼', 1], ['egg', 'Egg', '鸡蛋', 0]];
  // PetalPal VIP (lib/billing.js): free until a purchase in the preview store (?store=preview).
  let vip = null;
  const billing = () => ({ vip: Boolean(vip), plan: vip, founder: vip === 'LIFETIME', expiresAt: null, willRenew: false, inGracePeriod: false,
    store: vip ? 'APP_STORE' : null, enforced: true,
    benefits: { weeklyAi: Boolean(vip), monthlyAi: Boolean(vip), weeklyAiTrialsLeft: vip ? null : 2, dailyFlowers: vip ? 3 : 2, tarotReadingsPerWeek: vip ? 3 : null } });
  // The holiday pieces the dogs can wear (lib/garden-pets.js HOLIDAY_WEAR): the dog, its slot, the piece, its letter, its name.
  const petHoliday = [...['puppy', 'maltese'].flatMap(pet => [[pet, 'collar', 'rose-garland', 'valentines', 'Rose Garland'], [pet, 'collar', 'spring-cape', 'spring-festival', 'Brocade Cape'], [pet, 'hat', 'mooncake-clip', 'mid-autumn', 'Mooncake Clip']]),
    ['puppy', 'collar', 'holly-wreath', 'christmas', 'Christmas Star'], ['maltese', 'pendant', 'christmas-bell', 'christmas', 'Christmas Bell']];
  const petOutfits = { puppy: { hat: 'lilac-beret', collar: null, pendant: null } };

  // The petal ring follows ?lang= like the rest of the preview (lib/petal-card-draw.js PETAL_TOPICS).
  const petalZh = preferredLocale === 'zh-Hans';
  const petalTopics = [['FORTUNE', 'Today’s guidance', '今日指引'], ['DIRECTION', 'The way ahead', '接下来的方向'], ['LOVE', 'Love', '感情'],
    ['WORK', 'Work & study', '工作与学习'], ['PEOPLE', 'People around you', '人际关系']].map(([id, en, zh]) => ({ id, label: petalZh ? zh : en }));
  // Synthetic staff data for the Staff page preview.
  const staffFeedback = [{ id: 'fbpreview0000', kind: 'BUG', subject: 'Swing stops', message: 'The swing stopped moving after I opened the mailbox twice.', replyEmail: null,
    route: '/', appVersion: '1.0.0', platform: 'ios', status: 'NEW', staffNote: null, createdAt: '2026-11-17T18:20:00.000Z', reviewedAt: null,
    user: { name: 'Lily', accountId: 'PP20481024' } },
    { id: 'fbpreview0001', kind: 'FEATURE', subject: 'Calendar view', message: 'Could the garden calendar show which days I wrote an event?', replyEmail: null,
      route: '/', appVersion: '1.0.0', platform: 'android', status: 'NEW', staffNote: null, createdAt: '2026-12-02T09:10:00.000Z', reviewedAt: null,
      user: { name: 'Mo', accountId: 'PP30517733' } }];
  // Staff letters already sent (lib/mail-letters.js staffLetterStates): the swing bug got a "sorry" letter.
  const staffLetters = { fbpreview0000: { template: 'sorry', claimed: false } };
  let staffReports = [{ id: 'rpreview01', category: 'HARASSMENT', status: 'PENDING', createdAt: '2026-11-17T21:05:00.000Z', aiOutputKind: null, aiOutputId: null,
    reportedUserId: 'user_preview_mallory', messageId: 'mpreview01', message: { id: 'mpreview01', text: 'A rude synthetic garden message', author: 'Mallory' },
    reportedUser: { id: 'user_preview_mallory', name: 'Mallory', accountId: 'PP99990001' } },
    { id: 'rpreview02', category: 'OTHER', status: 'PENDING', createdAt: '2026-11-18T02:40:00.000Z', aiOutputKind: 'weekly', aiOutputId: 'wpreview01',
    reportedUserId: null, messageId: null, message: null, reportedUser: null }];
  let redemptions = [];
  // Avatars (lib/avatar-collection.js rules), kept for this tab so a reload keeps them; a new tab
  // starts with the welcome choice. ?bondLevel=N (1–20, default 2) sets the preview Fairy Bond level.
  const bondLevel = Math.min(20, Math.max(1, Math.floor(Number(new URLSearchParams(location.search).get('bondLevel'))) || 2));
  const numbered = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`);
  const avatarTiers = [[...Array.from({ length: 8 }, (_, i) => `fairy-${i + 1}`), ...numbered('l1', 24)], numbered('l2', 16), numbered('l3', 27)];
  const tierOf = id => avatarTiers.findIndex(ids => ids.includes(id)) + 1;
  const rewardTier = level => (level >= 14 ? 3 : level >= 6 ? 2 : 1);
  const AVATARS_KEY = 'petalpal_local_preview_avatars_v1';
  let avatars = null;
  try { avatars = JSON.parse(sessionStorage.getItem(AVATARS_KEY) || 'null'); } catch { /* storage off: start fresh */ }
  avatars = { welcomed: false, owned: [], selected: null, gifted: [], claims: {}, equipped: null, ...(avatars || {}) };
  if (!avatars.claims || typeof avatars.claims !== 'object' || Array.isArray(avatars.claims)) avatars.claims = {};
  if (!Array.isArray(avatars.owned)) avatars.owned = [];
  if (!Array.isArray(avatars.gifted)) avatars.gifted = [];
  if (avatars.equipped) user.avatar = avatars.equipped;
  const saveAvatars = () => { avatars.equipped = user.avatar; try { sessionStorage.setItem(AVATARS_KEY, JSON.stringify(avatars)); } catch { /* fine */ } };
  const avatarCollection = () => {
    const pending = [];
    for (let level = 2; level <= bondLevel; level += 1) {
      if (avatars.claims[level]) continue;
      const tier = rewardTier(level);
      pending.push({ level, tier, eligible: avatarTiers.flat().filter(id => tierOf(id) <= tier && !avatars.owned.includes(id)).length });
    }
    return { equipped: user.avatar, bondOn: true, level: bondLevel, total: 75, owned: [...avatars.owned],
      tiers: [[1, 1, 32], [2, 6, 16], [3, 14, 27]].map(([tier, unlockLevel, total]) => ({ tier, unlockLevel, total, unlocked: bondLevel >= unlockLevel })),
      welcome: { needed: !avatars.welcomed, selected: avatars.selected, gifted: [...avatars.gifted] }, pending,
      ready: pending.filter(reward => reward.eligible > 0).length, nextRewardLevel: bondLevel < 20 ? bondLevel + 1 : null,
      claims: Object.entries(avatars.claims).map(([level, avatar]) => ({ level: Number(level), avatar: typeof avatar === 'string' ? avatar : avatar?.avatar || '', claimedAt: new Date().toISOString() })) };
  };
  const journals = [[3, 'A slow morning with tea and the window open.'], [12, 'Walked home the long way.'], [35, 'Started a new notebook.'], [330, 'Lanterns at the winter market.']]
    .map(([offset, content], i) => ({ id: 'c' + i, localDate: day(offset), createdAt: day(offset) + 'T18:00:00.000Z',
      journal: { id: 'j' + i, content }, emotionResult: null, flower: null }));
  // Saved-report metadata as GET /ai/reports lists it: newest period first (the Treehouse's Monthly Report archive pages
  // through it by period start). m7 is a saved Monthly row whose narrative had too little to write from: it stays locked.
  const startOf = key => `${key.length === 7 ? key + '-01' : key}T07:00:00.000Z`;
  const report = (id, type, periodKey) => ({ id, type, periodKey, periodStartUtc: startOf(periodKey), periodEndUtc: '', createdAt: '', status: 'COMPLETE' });
  const reports = [report('w0', 'weekly', '2026-10-05'), report('w1', 'weekly', '2026-10-12'), report('w2', 'weekly', '2026-10-19'), report('m10', 'monthly', '2026-10'), report('m9', 'monthly', '2026-09'),
    report('m8', 'monthly', '2026-08'), report('m7', 'monthly', '2026-07'), report('m3', 'monthly', '2026-03'), report('m2512', 'monthly', '2025-12')]
    .sort((a, b) => b.periodStartUtc.localeCompare(a.periodStartUtc));
  // Short Weekly reports (zh-Hans) made offline by the backend renderer from synthetic Events, no model:
  // w2 is Weekly 2.0 (lib/insight-write.js), w1 the same week as the short report before it, w0 a 2.0 week with too few entries.
  const SHORT_WEEKLY = {"w2":[{"kind":"HEADLINE","claim":"说过想跑步，后来也写到了","insightType":"SAID_BEFORE","template":false,"reportVersion":"weekly-2.0","evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"INSIGHT","claim":"10月7日你写下：“我想每天早上跑步。”那之后，你又 1 次写到跑步。","type":"SAID_BEFORE","role":"main","text":"10月7日你写下：“我想每天早上跑步。”那之后，你又 1 次写到跑步。","fact":"10月7日你写下：“我想每天早上跑步。”那之后你又写了 7 条，其中 1 条提到“跑步”。","subject":"跑步","items":[],"quote":{"text":"我想每天早上跑步。","sourceEventId":"e-d","date":"2026-10-07"},"evidence":[{"sourceEventId":"e-d","date":"2026-10-07"},{"sourceEventId":"c-0","date":"2026-10-19"}],"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans","model":"synthetic"},{"kind":"MOOD_CURVE","claim":"周一到周四：开心 1 次、温柔 1 次、低落 1 次。周五到周日：治愈 1 次。","days":["2026-10-19","2026-10-20","2026-10-21","2026-10-22","2026-10-23","2026-10-24","2026-10-25"],"points":[{"date":"2026-10-19","mood":"SUNNY_BLOOM","level":3,"sourceEventId":"c-0"},{"date":"2026-10-20","mood":"GENTLE_BLOOM","level":2,"sourceEventId":"c-1"},{"date":"2026-10-22","mood":"QUIET_BLOOM","level":1,"sourceEventId":"c-2"},{"date":"2026-10-24","mood":"HEALING_BLOOM","level":2,"sourceEventId":"c-3"}],"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"INSIGHT","claim":"这周你记下了这些小事。","type":"SMALL_GOODS","role":"secondary","text":"这周你记下了这些小事。","fact":null,"subject":null,"items":[{"text":"阳光照在河面上。","sourceEventId":"c-0","date":"2026-10-19"},{"text":"给妈妈打了电话。","sourceEventId":"c-1","date":"2026-10-20"}],"quote":null,"evidence":[{"sourceEventId":"c-0","date":"2026-10-19"},{"sourceEventId":"c-1","date":"2026-10-20"}],"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans","model":"synthetic"},{"kind":"INSIGHT","claim":"你问过自己：“我到底想要什么样的生活？”","type":"OPEN_QUESTION","role":"secondary","text":"你问过自己：“我到底想要什么样的生活？”","fact":null,"subject":null,"items":[],"quote":{"text":"我到底想要什么样的生活？","sourceEventId":"c-2","date":"2026-10-22"},"evidence":[{"sourceEventId":"c-2","date":"2026-10-22"}],"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans","model":"synthetic"},{"kind":"INSIGHT","claim":"这五周你 3 次写到“妈妈”，3 次选的都是『温柔』或『开心』。","type":"HIDDEN_LINK","role":"secondary","text":"这五周你 3 次写到“妈妈”，3 次选的都是『温柔』或『开心』。","fact":"这五周你 3 次写到“妈妈”，3 次选的都是『温柔』或『开心』。这五周全部 11 条里，选了『温柔』或『开心』的有 5 条。","subject":"妈妈","items":[],"quote":null,"evidence":[{"sourceEventId":"e-b","date":"2026-09-29"},{"sourceEventId":"e-f","date":"2026-10-13"},{"sourceEventId":"c-1","date":"2026-10-20"}],"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans","model":"synthetic"},{"kind":"THEN_AND_NOW","claim":"9月29日你写道：“妈妈说家里的桂花开了。”10月20日：“她笑得很开心。”","match":"REPEAT","phrase":null,"count":null,"then":{"sourceEventId":"e-b","date":"2026-09-29","quote":"妈妈说家里的桂花开了。"},"now":{"sourceEventId":"c-1","date":"2026-10-20","quote":"她笑得很开心。"},"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"PETAL_CARD","claim":"做了之后，等结果。","cardId":"wands-03","name":"权杖三","line":"做了之后，等结果。","text":"多指事情已经铺开，开始往更大的范围发展，比如合作，或者远方的机会。需要的是远见和耐心。","fact":"这周你选了 4 种心情，每种 1 次。","disclaimer":"花语卡只是陪你回看自己，不是预测，也不能代替专业的帮助。","arc":"MIXED","reason":"你写下“我想每天早上跑步”，之后又 1 次写到它。","insightType":"SAID_BEFORE","evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"QUESTION","claim":"下周跑步的时候，你想留意什么？","template":false,"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"}],"w1":[{"kind":"LINE_OF_WEEK","claim":"阳光照在河面上。","evidenceRefs":[{"sourceEventId":"c-0","sourceMemoryId":"m-0"}],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans","model":"synthetic"},{"kind":"MOOD_CURVE","claim":"周一到周四：开心 1 次、温柔 1 次、低落 1 次。周五到周日：治愈 1 次。","days":["2026-10-19","2026-10-20","2026-10-21","2026-10-22","2026-10-23","2026-10-24","2026-10-25"],"points":[{"date":"2026-10-19","mood":"SUNNY_BLOOM","level":3,"sourceEventId":"c-0"},{"date":"2026-10-20","mood":"GENTLE_BLOOM","level":2,"sourceEventId":"c-1"},{"date":"2026-10-22","mood":"QUIET_BLOOM","level":1,"sourceEventId":"c-2"},{"date":"2026-10-24","mood":"HEALING_BLOOM","level":2,"sourceEventId":"c-3"}],"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"PETAL_CARD","claim":"事情多，在找平衡。","cardId":"pentacles-02","name":"星币二","line":"事情多，在找平衡。","text":"常指时间和钱的安排：工作和生活，收入和开支。情况一直在变，没有一劳永逸的分配。","fact":"这周你选了 4 种心情，每种 1 次。","disclaimer":"花语卡只是陪你回看自己，不是预测，也不能代替专业的帮助。","arc":"MIXED","evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"SIDE_BY_SIDE","claim":"你早上跑了步，也给妈妈打了电话。","evidenceRefs":[{"sourceEventId":"c-0","sourceMemoryId":"m-0"},{"sourceEventId":"c-1","sourceMemoryId":"m-1"}],"aggregateRefs":[],"claims":[{"text":"你早上跑了步，也给妈妈打了电话。","evidenceRefs":[{"sourceEventId":"c-0","sourceMemoryId":"m-0"},{"sourceEventId":"c-1","sourceMemoryId":"m-1"}]}],"contractVersion":"weekly-short-v1","locale":"zh-Hans","model":"synthetic"},{"kind":"THEN_AND_NOW","claim":"9月29日你写道：“妈妈说家里的桂花开了。”10月20日：“她笑得很开心。”","match":"REPEAT","phrase":null,"count":null,"then":{"sourceEventId":"e-b","date":"2026-09-29","quote":"妈妈说家里的桂花开了。"},"now":{"sourceEventId":"c-1","date":"2026-10-20","quote":"她笑得很开心。"},"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"QUESTION","claim":"这周哪一刻你最想再过一遍？","evidenceRefs":[{"sourceEventId":"c-3","sourceMemoryId":"m-3"}],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans","model":"synthetic"}],"w0":[{"kind":"HEADLINE","claim":"这周的花还在长","insightType":null,"template":true,"reportVersion":"weekly-2.0","evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"MOOD_CURVE","claim":"周一到周四：开心 1 次。周五到周日：低落 1 次。","days":["2026-10-05","2026-10-06","2026-10-07","2026-10-08","2026-10-09","2026-10-10","2026-10-11"],"points":[{"date":"2026-10-07","mood":"SUNNY_BLOOM","level":3,"sourceEventId":"e-d"},{"date":"2026-10-10","mood":"QUIET_BLOOM","level":1,"sourceEventId":"e-e"}],"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"},{"kind":"QUESTION","claim":"这周有哪一刻，你想记下来？","template":true,"evidenceRefs":[],"aggregateRefs":[],"contractVersion":"weekly-short-v1","locale":"zh-Hans"}]};
  // 闭环 sections (backend lib/insight-loop.js), synthetic: a followed thread, an answer and a letter on w2.
  { const w2 = SHORT_WEEKLY.w2, meta = { contractVersion: 'weekly-short-v1', locale: 'zh-Hans', evidenceRefs: [], aggregateRefs: [] };
    const at = w2.findIndex(section => section.kind === 'PETAL_CARD' || section.kind === 'QUESTION');
    const ev = w2.find(section => section.kind === 'INSIGHT')?.evidence?.[0];
    w2.splice(at, 0, { kind: 'THREAD', claim: '你在跟进的“跑步”：这周写到 2 次。', threadId: 't1', word: '跑步', count: 2, evidence: ev ? [ev] : [], ...meta },
      ...(ev ? [{ kind: 'ANSWER', claim: 'a', question: '这周有哪一刻，你想记下来？', quote: { text: '早上跑步了五公里。', sourceEventId: ev.sourceEventId, date: ev.date }, ...meta }] : []),
      { kind: 'LETTER', claim: '希望你还在每天早上跑步。', letterId: 'l0', text: '希望你还在每天早上跑步。', writtenOn: '2026-09-01', deliverOn: '2026-10-21', ...meta });
    // M3 types on the secondary pages (synthetic).
    const last = w2.findIndex(section => section.kind === 'INSIGHT' && section.role === 'main');
    w2.splice(last + 1, 0, { kind: 'INSIGHT', type: 'FIRST_TIME', role: 'secondary', text: '这是你第一次写到“面试”。', fact: null, subject: '面试', items: [],
      quote: null, evidence: ev ? [ev] : [], template: true, ...meta },
      { kind: 'INSIGHT', type: 'BODY_SIGNAL', role: 'secondary', text: '这五周你 3 次写到睡眠，3 次选的都是『迷茫』。', fact: null, subject: '睡眠', items: [],
      quote: null, evidence: ev ? [ev] : [], template: true, ...meta });
    SHORT_WEEKLY.w0.splice(SHORT_WEEKLY.w0.findIndex(section => section.kind === 'QUESTION'), 0, { kind: 'UNLOCK', claim: '一周写下 3 条，就能看到这一周的回顾。', needed: 3, ...meta }); }
  const loop = { keeps: [], threads: [{ id: 't1', word: '跑步', insightType: 'SAID_BEFORE', createdAt: '2026-10-01T00:00:00Z' }],
    letters: [{ id: 'l1', text: '下个月记得去看海。', deliverOn: '2026-11-20', createdAt: '2026-10-20T00:00:00Z' }], mutes: ['前任'], next: 2 };
  const collection = () => {
    const cards = new Map();
    for (const [id, sections] of Object.entries(SHORT_WEEKLY)) for (const [i, s] of sections.entries()) if (s.kind === 'PETAL_CARD') {
      if (!cards.has(s.cardId)) cards.set(s.cardId, { cardId: s.cardId, name: s.name, line: s.line, kept: false, appearances: [] });
      cards.get(s.cardId).appearances.push({ reportId: id, periodKey: reports.find(r => r.id === id)?.periodKey ?? '2026-10-19', reason: s.reason ?? null });
      if (loop.keeps.includes(`${id}:${i}`)) cards.get(s.cardId).kept = true;
    }
    const insights = loop.keeps.map(key => key.split(':')).map(([id, i]) => ({ id, i: Number(i), s: SHORT_WEEKLY[id]?.[Number(i)] })).filter(x => x.s?.kind === 'INSIGHT')
      .map(({ id, i, s }) => ({ reportId: id, periodKey: reports.find(r => r.id === id)?.periodKey, index: i, type: s.type, text: s.text, items: s.items ?? [], quote: s.quote ?? null, evidence: s.evidence ?? [] }));
    return { cards: [...cards.values()], insights, threads: loop.threads, letters: loop.letters.map(l => ({ ...l, delivered: l.deliverOn <= today() })), mutes: loop.mutes, today: today() };
  };
  const today = () => new Date().toISOString().slice(0, 10);
  const SHORT_EVENTS = {"e-a":{"content":"今天加班到很晚，有点累。","occurredAt":"2026-09-24T19:00:00Z","mood":"QUIET_BLOOM"},"e-b":{"content":"和妈妈视频聊了一个小时。妈妈说家里的桂花开了。","occurredAt":"2026-09-29T19:00:00Z","mood":"SUNNY_BLOOM"},"e-c":{"content":"不知道接下来该怎么办。","occurredAt":"2026-10-03T19:00:00Z","mood":"DRIFTING_BLOOM"},"e-d":{"content":"我想每天早上跑步。","occurredAt":"2026-10-07T19:00:00Z","mood":"SUNNY_BLOOM"},"e-e":{"content":"下雨了，一整天没出门。","occurredAt":"2026-10-10T19:00:00Z","mood":"QUIET_BLOOM"},"e-f":{"content":"妈妈寄来了自己做的月饼。","occurredAt":"2026-10-13T19:00:00Z","mood":"PEACEFUL_BLOOM"},"e-g":{"content":"论文还没写完。","occurredAt":"2026-10-15T19:00:00Z","mood":"QUIET_BLOOM"},"c-0":{"content":"早上跑步了五公里。阳光照在河面上。","occurredAt":"2026-10-19T16:00:00Z","mood":"SUNNY_BLOOM"},"c-1":{"content":"给妈妈打了电话。她笑得很开心。","occurredAt":"2026-10-20T19:00:00Z","mood":"GENTLE_BLOOM"},"c-2":{"content":"我到底想要什么样的生活？","occurredAt":"2026-10-22T19:00:00Z","mood":"QUIET_BLOOM"},"c-3":{"content":"楼下的面包店送了我一块蛋糕。","occurredAt":"2026-10-24T19:00:00Z","mood":"HEALING_BLOOM"}};
  const ALMANAC_2025 = {"year":2025,"locale":"zh-Hans","entries":124,"daysWritten":124,"title":"你的 2025 花语年鉴","summary":"这一年你在 124 天里写下了 124 条记录。","months":[{"month":"2025-01","days":[{"date":"2025-01-01","mood":"SUNNY_BLOOM","sourceEventId":"y-1"},{"date":"2025-01-02","mood":null,"sourceEventId":null},{"date":"2025-01-03","mood":null,"sourceEventId":null},{"date":"2025-01-04","mood":"HEALING_BLOOM","sourceEventId":"y-2"},{"date":"2025-01-05","mood":null,"sourceEventId":null},{"date":"2025-01-06","mood":null,"sourceEventId":null},{"date":"2025-01-07","mood":"DRIFTING_BLOOM","sourceEventId":"y-3"},{"date":"2025-01-08","mood":null,"sourceEventId":null},{"date":"2025-01-09","mood":null,"sourceEventId":null},{"date":"2025-01-10","mood":"GENTLE_BLOOM","sourceEventId":"y-4"},{"date":"2025-01-11","mood":null,"sourceEventId":null},{"date":"2025-01-12","mood":null,"sourceEventId":null},{"date":"2025-01-13","mood":"PEACEFUL_BLOOM","sourceEventId":"y-5"},{"date":"2025-01-14","mood":null,"sourceEventId":null},{"date":"2025-01-15","mood":null,"sourceEventId":null},{"date":"2025-01-16","mood":"SUNNY_BLOOM","sourceEventId":"y-6"},{"date":"2025-01-17","mood":null,"sourceEventId":null},{"date":"2025-01-18","mood":null,"sourceEventId":null},{"date":"2025-01-19","mood":"QUIET_BLOOM","sourceEventId":"y-7"},{"date":"2025-01-20","mood":null,"sourceEventId":null},{"date":"2025-01-21","mood":null,"sourceEventId":null},{"date":"2025-01-22","mood":"WONDER_BLOOM","sourceEventId":"y-8"},{"date":"2025-01-23","mood":null,"sourceEventId":null},{"date":"2025-01-24","mood":null,"sourceEventId":null},{"date":"2025-01-25","mood":"SUNNY_BLOOM","sourceEventId":"y-9"},{"date":"2025-01-26","mood":null,"sourceEventId":null},{"date":"2025-01-27","mood":null,"sourceEventId":null},{"date":"2025-01-28","mood":"HEALING_BLOOM","sourceEventId":"y-10"},{"date":"2025-01-29","mood":null,"sourceEventId":null},{"date":"2025-01-30","mood":null,"sourceEventId":null},{"date":"2025-01-31","mood":null,"sourceEventId":null}],"entries":10},{"month":"2025-02","days":[{"date":"2025-02-01","mood":"SUNNY_BLOOM","sourceEventId":"y-11"},{"date":"2025-02-02","mood":null,"sourceEventId":null},{"date":"2025-02-03","mood":null,"sourceEventId":null},{"date":"2025-02-04","mood":null,"sourceEventId":null},{"date":"2025-02-05","mood":"HEALING_BLOOM","sourceEventId":"y-12"},{"date":"2025-02-06","mood":null,"sourceEventId":null},{"date":"2025-02-07","mood":null,"sourceEventId":null},{"date":"2025-02-08","mood":null,"sourceEventId":null},{"date":"2025-02-09","mood":"SUNNY_BLOOM","sourceEventId":"y-13"},{"date":"2025-02-10","mood":null,"sourceEventId":null},{"date":"2025-02-11","mood":null,"sourceEventId":null},{"date":"2025-02-12","mood":null,"sourceEventId":null},{"date":"2025-02-13","mood":"HEALING_BLOOM","sourceEventId":"y-14"},{"date":"2025-02-14","mood":null,"sourceEventId":null},{"date":"2025-02-15","mood":null,"sourceEventId":null},{"date":"2025-02-16","mood":null,"sourceEventId":null},{"date":"2025-02-17","mood":"SUNNY_BLOOM","sourceEventId":"y-15"},{"date":"2025-02-18","mood":null,"sourceEventId":null},{"date":"2025-02-19","mood":null,"sourceEventId":null},{"date":"2025-02-20","mood":null,"sourceEventId":null},{"date":"2025-02-21","mood":"HEALING_BLOOM","sourceEventId":"y-16"},{"date":"2025-02-22","mood":null,"sourceEventId":null},{"date":"2025-02-23","mood":null,"sourceEventId":null},{"date":"2025-02-24","mood":null,"sourceEventId":null},{"date":"2025-02-25","mood":"SUNNY_BLOOM","sourceEventId":"y-17"},{"date":"2025-02-26","mood":null,"sourceEventId":null},{"date":"2025-02-27","mood":null,"sourceEventId":null},{"date":"2025-02-28","mood":null,"sourceEventId":null}],"entries":7},{"month":"2025-03","days":[{"date":"2025-03-01","mood":"DRIFTING_BLOOM","sourceEventId":"y-18"},{"date":"2025-03-02","mood":null,"sourceEventId":null},{"date":"2025-03-03","mood":"SUNNY_BLOOM","sourceEventId":"y-19"},{"date":"2025-03-04","mood":null,"sourceEventId":null},{"date":"2025-03-05","mood":"QUIET_BLOOM","sourceEventId":"y-20"},{"date":"2025-03-06","mood":null,"sourceEventId":null},{"date":"2025-03-07","mood":"PEACEFUL_BLOOM","sourceEventId":"y-21"},{"date":"2025-03-08","mood":null,"sourceEventId":null},{"date":"2025-03-09","mood":"DRIFTING_BLOOM","sourceEventId":"y-22"},{"date":"2025-03-10","mood":null,"sourceEventId":null},{"date":"2025-03-11","mood":"SUNNY_BLOOM","sourceEventId":"y-23"},{"date":"2025-03-12","mood":null,"sourceEventId":null},{"date":"2025-03-13","mood":"QUIET_BLOOM","sourceEventId":"y-24"},{"date":"2025-03-14","mood":null,"sourceEventId":null},{"date":"2025-03-15","mood":"PEACEFUL_BLOOM","sourceEventId":"y-25"},{"date":"2025-03-16","mood":null,"sourceEventId":null},{"date":"2025-03-17","mood":"DRIFTING_BLOOM","sourceEventId":"y-26"},{"date":"2025-03-18","mood":null,"sourceEventId":null},{"date":"2025-03-19","mood":"SUNNY_BLOOM","sourceEventId":"y-27"},{"date":"2025-03-20","mood":null,"sourceEventId":null},{"date":"2025-03-21","mood":"QUIET_BLOOM","sourceEventId":"y-28"},{"date":"2025-03-22","mood":null,"sourceEventId":null},{"date":"2025-03-23","mood":"PEACEFUL_BLOOM","sourceEventId":"y-29"},{"date":"2025-03-24","mood":null,"sourceEventId":null},{"date":"2025-03-25","mood":"DRIFTING_BLOOM","sourceEventId":"y-30"},{"date":"2025-03-26","mood":null,"sourceEventId":null},{"date":"2025-03-27","mood":"SUNNY_BLOOM","sourceEventId":"y-31"},{"date":"2025-03-28","mood":null,"sourceEventId":null},{"date":"2025-03-29","mood":null,"sourceEventId":null},{"date":"2025-03-30","mood":null,"sourceEventId":null},{"date":"2025-03-31","mood":null,"sourceEventId":null}],"entries":14},{"month":"2025-04","days":[{"date":"2025-04-01","mood":"WONDER_BLOOM","sourceEventId":"y-32"},{"date":"2025-04-02","mood":null,"sourceEventId":null},{"date":"2025-04-03","mood":null,"sourceEventId":null},{"date":"2025-04-04","mood":"SUNNY_BLOOM","sourceEventId":"y-33"},{"date":"2025-04-05","mood":null,"sourceEventId":null},{"date":"2025-04-06","mood":null,"sourceEventId":null},{"date":"2025-04-07","mood":"HEALING_BLOOM","sourceEventId":"y-34"},{"date":"2025-04-08","mood":null,"sourceEventId":null},{"date":"2025-04-09","mood":null,"sourceEventId":null},{"date":"2025-04-10","mood":"DRIFTING_BLOOM","sourceEventId":"y-35"},{"date":"2025-04-11","mood":null,"sourceEventId":null},{"date":"2025-04-12","mood":null,"sourceEventId":null},{"date":"2025-04-13","mood":"GENTLE_BLOOM","sourceEventId":"y-36"},{"date":"2025-04-14","mood":null,"sourceEventId":null},{"date":"2025-04-15","mood":null,"sourceEventId":null},{"date":"2025-04-16","mood":"PEACEFUL_BLOOM","sourceEventId":"y-37"},{"date":"2025-04-17","mood":null,"sourceEventId":null},{"date":"2025-04-18","mood":null,"sourceEventId":null},{"date":"2025-04-19","mood":"SUNNY_BLOOM","sourceEventId":"y-38"},{"date":"2025-04-20","mood":null,"sourceEventId":null},{"date":"2025-04-21","mood":null,"sourceEventId":null},{"date":"2025-04-22","mood":"QUIET_BLOOM","sourceEventId":"y-39"},{"date":"2025-04-23","mood":null,"sourceEventId":null},{"date":"2025-04-24","mood":null,"sourceEventId":null},{"date":"2025-04-25","mood":"WONDER_BLOOM","sourceEventId":"y-40"},{"date":"2025-04-26","mood":null,"sourceEventId":null},{"date":"2025-04-27","mood":null,"sourceEventId":null},{"date":"2025-04-28","mood":"SUNNY_BLOOM","sourceEventId":"y-41"},{"date":"2025-04-29","mood":null,"sourceEventId":null},{"date":"2025-04-30","mood":null,"sourceEventId":null}],"entries":10},{"month":"2025-05","days":[{"date":"2025-05-01","mood":"PEACEFUL_BLOOM","sourceEventId":"y-42"},{"date":"2025-05-02","mood":null,"sourceEventId":null},{"date":"2025-05-03","mood":null,"sourceEventId":null},{"date":"2025-05-04","mood":null,"sourceEventId":null},{"date":"2025-05-05","mood":"SUNNY_BLOOM","sourceEventId":"y-43"},{"date":"2025-05-06","mood":null,"sourceEventId":null},{"date":"2025-05-07","mood":null,"sourceEventId":null},{"date":"2025-05-08","mood":null,"sourceEventId":null},{"date":"2025-05-09","mood":"PEACEFUL_BLOOM","sourceEventId":"y-44"},{"date":"2025-05-10","mood":null,"sourceEventId":null},{"date":"2025-05-11","mood":null,"sourceEventId":null},{"date":"2025-05-12","mood":null,"sourceEventId":null},{"date":"2025-05-13","mood":"SUNNY_BLOOM","sourceEventId":"y-45"},{"date":"2025-05-14","mood":null,"sourceEventId":null},{"date":"2025-05-15","mood":null,"sourceEventId":null},{"date":"2025-05-16","mood":null,"sourceEventId":null},{"date":"2025-05-17","mood":"PEACEFUL_BLOOM","sourceEventId":"y-46"},{"date":"2025-05-18","mood":null,"sourceEventId":null},{"date":"2025-05-19","mood":null,"sourceEventId":null},{"date":"2025-05-20","mood":null,"sourceEventId":null},{"date":"2025-05-21","mood":"SUNNY_BLOOM","sourceEventId":"y-47"},{"date":"2025-05-22","mood":null,"sourceEventId":null},{"date":"2025-05-23","mood":null,"sourceEventId":null},{"date":"2025-05-24","mood":null,"sourceEventId":null},{"date":"2025-05-25","mood":"PEACEFUL_BLOOM","sourceEventId":"y-48"},{"date":"2025-05-26","mood":null,"sourceEventId":null},{"date":"2025-05-27","mood":null,"sourceEventId":null},{"date":"2025-05-28","mood":null,"sourceEventId":null},{"date":"2025-05-29","mood":null,"sourceEventId":null},{"date":"2025-05-30","mood":null,"sourceEventId":null},{"date":"2025-05-31","mood":null,"sourceEventId":null}],"entries":7},{"month":"2025-06","days":[{"date":"2025-06-01","mood":"HEALING_BLOOM","sourceEventId":"y-49"},{"date":"2025-06-02","mood":null,"sourceEventId":null},{"date":"2025-06-03","mood":"WONDER_BLOOM","sourceEventId":"y-50"},{"date":"2025-06-04","mood":null,"sourceEventId":null},{"date":"2025-06-05","mood":"SUNNY_BLOOM","sourceEventId":"y-51"},{"date":"2025-06-06","mood":null,"sourceEventId":null},{"date":"2025-06-07","mood":"GENTLE_BLOOM","sourceEventId":"y-52"},{"date":"2025-06-08","mood":null,"sourceEventId":null},{"date":"2025-06-09","mood":"HEALING_BLOOM","sourceEventId":"y-53"},{"date":"2025-06-10","mood":null,"sourceEventId":null},{"date":"2025-06-11","mood":"WONDER_BLOOM","sourceEventId":"y-54"},{"date":"2025-06-12","mood":null,"sourceEventId":null},{"date":"2025-06-13","mood":"SUNNY_BLOOM","sourceEventId":"y-55"},{"date":"2025-06-14","mood":null,"sourceEventId":null},{"date":"2025-06-15","mood":"GENTLE_BLOOM","sourceEventId":"y-56"},{"date":"2025-06-16","mood":null,"sourceEventId":null},{"date":"2025-06-17","mood":"HEALING_BLOOM","sourceEventId":"y-57"},{"date":"2025-06-18","mood":null,"sourceEventId":null},{"date":"2025-06-19","mood":"WONDER_BLOOM","sourceEventId":"y-58"},{"date":"2025-06-20","mood":null,"sourceEventId":null},{"date":"2025-06-21","mood":"SUNNY_BLOOM","sourceEventId":"y-59"},{"date":"2025-06-22","mood":null,"sourceEventId":null},{"date":"2025-06-23","mood":"GENTLE_BLOOM","sourceEventId":"y-60"},{"date":"2025-06-24","mood":null,"sourceEventId":null},{"date":"2025-06-25","mood":"HEALING_BLOOM","sourceEventId":"y-61"},{"date":"2025-06-26","mood":null,"sourceEventId":null},{"date":"2025-06-27","mood":"WONDER_BLOOM","sourceEventId":"y-62"},{"date":"2025-06-28","mood":null,"sourceEventId":null},{"date":"2025-06-29","mood":null,"sourceEventId":null},{"date":"2025-06-30","mood":null,"sourceEventId":null}],"entries":14},{"month":"2025-07","days":[{"date":"2025-07-01","mood":"QUIET_BLOOM","sourceEventId":"y-63"},{"date":"2025-07-02","mood":null,"sourceEventId":null},{"date":"2025-07-03","mood":null,"sourceEventId":null},{"date":"2025-07-04","mood":"WONDER_BLOOM","sourceEventId":"y-64"},{"date":"2025-07-05","mood":null,"sourceEventId":null},{"date":"2025-07-06","mood":null,"sourceEventId":null},{"date":"2025-07-07","mood":"SUNNY_BLOOM","sourceEventId":"y-65"},{"date":"2025-07-08","mood":null,"sourceEventId":null},{"date":"2025-07-09","mood":null,"sourceEventId":null},{"date":"2025-07-10","mood":"HEALING_BLOOM","sourceEventId":"y-66"},{"date":"2025-07-11","mood":null,"sourceEventId":null},{"date":"2025-07-12","mood":null,"sourceEventId":null},{"date":"2025-07-13","mood":"DRIFTING_BLOOM","sourceEventId":"y-67"},{"date":"2025-07-14","mood":null,"sourceEventId":null},{"date":"2025-07-15","mood":null,"sourceEventId":null},{"date":"2025-07-16","mood":"GENTLE_BLOOM","sourceEventId":"y-68"},{"date":"2025-07-17","mood":null,"sourceEventId":null},{"date":"2025-07-18","mood":null,"sourceEventId":null},{"date":"2025-07-19","mood":"PEACEFUL_BLOOM","sourceEventId":"y-69"},{"date":"2025-07-20","mood":null,"sourceEventId":null},{"date":"2025-07-21","mood":null,"sourceEventId":null},{"date":"2025-07-22","mood":"SUNNY_BLOOM","sourceEventId":"y-70"},{"date":"2025-07-23","mood":null,"sourceEventId":null},{"date":"2025-07-24","mood":null,"sourceEventId":null},{"date":"2025-07-25","mood":"QUIET_BLOOM","sourceEventId":"y-71"},{"date":"2025-07-26","mood":null,"sourceEventId":null},{"date":"2025-07-27","mood":null,"sourceEventId":null},{"date":"2025-07-28","mood":"WONDER_BLOOM","sourceEventId":"y-72"},{"date":"2025-07-29","mood":null,"sourceEventId":null},{"date":"2025-07-30","mood":null,"sourceEventId":null},{"date":"2025-07-31","mood":null,"sourceEventId":null}],"entries":10},{"month":"2025-08","days":[{"date":"2025-08-01","mood":"GENTLE_BLOOM","sourceEventId":"y-73"},{"date":"2025-08-02","mood":null,"sourceEventId":null},{"date":"2025-08-03","mood":null,"sourceEventId":null},{"date":"2025-08-04","mood":null,"sourceEventId":null},{"date":"2025-08-05","mood":"WONDER_BLOOM","sourceEventId":"y-74"},{"date":"2025-08-06","mood":null,"sourceEventId":null},{"date":"2025-08-07","mood":null,"sourceEventId":null},{"date":"2025-08-08","mood":null,"sourceEventId":null},{"date":"2025-08-09","mood":"GENTLE_BLOOM","sourceEventId":"y-75"},{"date":"2025-08-10","mood":null,"sourceEventId":null},{"date":"2025-08-11","mood":null,"sourceEventId":null},{"date":"2025-08-12","mood":null,"sourceEventId":null},{"date":"2025-08-13","mood":"WONDER_BLOOM","sourceEventId":"y-76"},{"date":"2025-08-14","mood":null,"sourceEventId":null},{"date":"2025-08-15","mood":null,"sourceEventId":null},{"date":"2025-08-16","mood":null,"sourceEventId":null},{"date":"2025-08-17","mood":"GENTLE_BLOOM","sourceEventId":"y-77"},{"date":"2025-08-18","mood":null,"sourceEventId":null},{"date":"2025-08-19","mood":null,"sourceEventId":null},{"date":"2025-08-20","mood":null,"sourceEventId":null},{"date":"2025-08-21","mood":"WONDER_BLOOM","sourceEventId":"y-78"},{"date":"2025-08-22","mood":null,"sourceEventId":null},{"date":"2025-08-23","mood":null,"sourceEventId":null},{"date":"2025-08-24","mood":null,"sourceEventId":null},{"date":"2025-08-25","mood":"GENTLE_BLOOM","sourceEventId":"y-79"},{"date":"2025-08-26","mood":null,"sourceEventId":null},{"date":"2025-08-27","mood":null,"sourceEventId":null},{"date":"2025-08-28","mood":null,"sourceEventId":null},{"date":"2025-08-29","mood":null,"sourceEventId":null},{"date":"2025-08-30","mood":null,"sourceEventId":null},{"date":"2025-08-31","mood":null,"sourceEventId":null}],"entries":7},{"month":"2025-09","days":[{"date":"2025-09-01","mood":"SUNNY_BLOOM","sourceEventId":"y-80"},{"date":"2025-09-02","mood":null,"sourceEventId":null},{"date":"2025-09-03","mood":"QUIET_BLOOM","sourceEventId":"y-81"},{"date":"2025-09-04","mood":null,"sourceEventId":null},{"date":"2025-09-05","mood":"PEACEFUL_BLOOM","sourceEventId":"y-82"},{"date":"2025-09-06","mood":null,"sourceEventId":null},{"date":"2025-09-07","mood":"DRIFTING_BLOOM","sourceEventId":"y-83"},{"date":"2025-09-08","mood":null,"sourceEventId":null},{"date":"2025-09-09","mood":"SUNNY_BLOOM","sourceEventId":"y-84"},{"date":"2025-09-10","mood":null,"sourceEventId":null},{"date":"2025-09-11","mood":"QUIET_BLOOM","sourceEventId":"y-85"},{"date":"2025-09-12","mood":null,"sourceEventId":null},{"date":"2025-09-13","mood":"PEACEFUL_BLOOM","sourceEventId":"y-86"},{"date":"2025-09-14","mood":null,"sourceEventId":null},{"date":"2025-09-15","mood":"DRIFTING_BLOOM","sourceEventId":"y-87"},{"date":"2025-09-16","mood":null,"sourceEventId":null},{"date":"2025-09-17","mood":"SUNNY_BLOOM","sourceEventId":"y-88"},{"date":"2025-09-18","mood":null,"sourceEventId":null},{"date":"2025-09-19","mood":"QUIET_BLOOM","sourceEventId":"y-89"},{"date":"2025-09-20","mood":null,"sourceEventId":null},{"date":"2025-09-21","mood":"PEACEFUL_BLOOM","sourceEventId":"y-90"},{"date":"2025-09-22","mood":null,"sourceEventId":null},{"date":"2025-09-23","mood":"DRIFTING_BLOOM","sourceEventId":"y-91"},{"date":"2025-09-24","mood":null,"sourceEventId":null},{"date":"2025-09-25","mood":"SUNNY_BLOOM","sourceEventId":"y-92"},{"date":"2025-09-26","mood":null,"sourceEventId":null},{"date":"2025-09-27","mood":"QUIET_BLOOM","sourceEventId":"y-93"},{"date":"2025-09-28","mood":null,"sourceEventId":null},{"date":"2025-09-29","mood":null,"sourceEventId":null},{"date":"2025-09-30","mood":null,"sourceEventId":null}],"entries":14},{"month":"2025-10","days":[{"date":"2025-10-01","mood":"SUNNY_BLOOM","sourceEventId":"y-94"},{"date":"2025-10-02","mood":null,"sourceEventId":null},{"date":"2025-10-03","mood":null,"sourceEventId":null},{"date":"2025-10-04","mood":"QUIET_BLOOM","sourceEventId":"y-95"},{"date":"2025-10-05","mood":null,"sourceEventId":null},{"date":"2025-10-06","mood":null,"sourceEventId":null},{"date":"2025-10-07","mood":"WONDER_BLOOM","sourceEventId":"y-96"},{"date":"2025-10-08","mood":null,"sourceEventId":null},{"date":"2025-10-09","mood":null,"sourceEventId":null},{"date":"2025-10-10","mood":"SUNNY_BLOOM","sourceEventId":"y-97"},{"date":"2025-10-11","mood":null,"sourceEventId":null},{"date":"2025-10-12","mood":null,"sourceEventId":null},{"date":"2025-10-13","mood":"HEALING_BLOOM","sourceEventId":"y-98"},{"date":"2025-10-14","mood":null,"sourceEventId":null},{"date":"2025-10-15","mood":null,"sourceEventId":null},{"date":"2025-10-16","mood":"DRIFTING_BLOOM","sourceEventId":"y-99"},{"date":"2025-10-17","mood":null,"sourceEventId":null},{"date":"2025-10-18","mood":null,"sourceEventId":null},{"date":"2025-10-19","mood":"GENTLE_BLOOM","sourceEventId":"y-100"},{"date":"2025-10-20","mood":null,"sourceEventId":null},{"date":"2025-10-21","mood":null,"sourceEventId":null},{"date":"2025-10-22","mood":"PEACEFUL_BLOOM","sourceEventId":"y-101"},{"date":"2025-10-23","mood":null,"sourceEventId":null},{"date":"2025-10-24","mood":null,"sourceEventId":null},{"date":"2025-10-25","mood":"SUNNY_BLOOM","sourceEventId":"y-102"},{"date":"2025-10-26","mood":null,"sourceEventId":null},{"date":"2025-10-27","mood":null,"sourceEventId":null},{"date":"2025-10-28","mood":"QUIET_BLOOM","sourceEventId":"y-103"},{"date":"2025-10-29","mood":null,"sourceEventId":null},{"date":"2025-10-30","mood":null,"sourceEventId":null},{"date":"2025-10-31","mood":null,"sourceEventId":null}],"entries":10},{"month":"2025-11","days":[{"date":"2025-11-01","mood":"DRIFTING_BLOOM","sourceEventId":"y-104"},{"date":"2025-11-02","mood":null,"sourceEventId":null},{"date":"2025-11-03","mood":null,"sourceEventId":null},{"date":"2025-11-04","mood":null,"sourceEventId":null},{"date":"2025-11-05","mood":"QUIET_BLOOM","sourceEventId":"y-105"},{"date":"2025-11-06","mood":null,"sourceEventId":null},{"date":"2025-11-07","mood":null,"sourceEventId":null},{"date":"2025-11-08","mood":null,"sourceEventId":null},{"date":"2025-11-09","mood":"DRIFTING_BLOOM","sourceEventId":"y-106"},{"date":"2025-11-10","mood":null,"sourceEventId":null},{"date":"2025-11-11","mood":null,"sourceEventId":null},{"date":"2025-11-12","mood":null,"sourceEventId":null},{"date":"2025-11-13","mood":"QUIET_BLOOM","sourceEventId":"y-107"},{"date":"2025-11-14","mood":null,"sourceEventId":null},{"date":"2025-11-15","mood":null,"sourceEventId":null},{"date":"2025-11-16","mood":null,"sourceEventId":null},{"date":"2025-11-17","mood":"DRIFTING_BLOOM","sourceEventId":"y-108"},{"date":"2025-11-18","mood":null,"sourceEventId":null},{"date":"2025-11-19","mood":null,"sourceEventId":null},{"date":"2025-11-20","mood":null,"sourceEventId":null},{"date":"2025-11-21","mood":"QUIET_BLOOM","sourceEventId":"y-109"},{"date":"2025-11-22","mood":null,"sourceEventId":null},{"date":"2025-11-23","mood":null,"sourceEventId":null},{"date":"2025-11-24","mood":null,"sourceEventId":null},{"date":"2025-11-25","mood":"DRIFTING_BLOOM","sourceEventId":"y-110"},{"date":"2025-11-26","mood":null,"sourceEventId":null},{"date":"2025-11-27","mood":null,"sourceEventId":null},{"date":"2025-11-28","mood":null,"sourceEventId":null},{"date":"2025-11-29","mood":null,"sourceEventId":null},{"date":"2025-11-30","mood":null,"sourceEventId":null}],"entries":7},{"month":"2025-12","days":[{"date":"2025-12-01","mood":"WONDER_BLOOM","sourceEventId":"y-111"},{"date":"2025-12-02","mood":null,"sourceEventId":null},{"date":"2025-12-03","mood":"SUNNY_BLOOM","sourceEventId":"y-112"},{"date":"2025-12-04","mood":null,"sourceEventId":null},{"date":"2025-12-05","mood":"GENTLE_BLOOM","sourceEventId":"y-113"},{"date":"2025-12-06","mood":null,"sourceEventId":null},{"date":"2025-12-07","mood":"HEALING_BLOOM","sourceEventId":"y-114"},{"date":"2025-12-08","mood":null,"sourceEventId":null},{"date":"2025-12-09","mood":"WONDER_BLOOM","sourceEventId":"y-115"},{"date":"2025-12-10","mood":null,"sourceEventId":null},{"date":"2025-12-11","mood":"SUNNY_BLOOM","sourceEventId":"y-116"},{"date":"2025-12-12","mood":null,"sourceEventId":null},{"date":"2025-12-13","mood":"GENTLE_BLOOM","sourceEventId":"y-117"},{"date":"2025-12-14","mood":null,"sourceEventId":null},{"date":"2025-12-15","mood":"HEALING_BLOOM","sourceEventId":"y-118"},{"date":"2025-12-16","mood":null,"sourceEventId":null},{"date":"2025-12-17","mood":"WONDER_BLOOM","sourceEventId":"y-119"},{"date":"2025-12-18","mood":null,"sourceEventId":null},{"date":"2025-12-19","mood":"SUNNY_BLOOM","sourceEventId":"y-120"},{"date":"2025-12-20","mood":null,"sourceEventId":null},{"date":"2025-12-21","mood":"GENTLE_BLOOM","sourceEventId":"y-121"},{"date":"2025-12-22","mood":null,"sourceEventId":null},{"date":"2025-12-23","mood":"HEALING_BLOOM","sourceEventId":"y-122"},{"date":"2025-12-24","mood":null,"sourceEventId":null},{"date":"2025-12-25","mood":"WONDER_BLOOM","sourceEventId":"y-123"},{"date":"2025-12-26","mood":null,"sourceEventId":null},{"date":"2025-12-27","mood":"SUNNY_BLOOM","sourceEventId":"y-124"},{"date":"2025-12-28","mood":null,"sourceEventId":null},{"date":"2025-12-29","mood":null,"sourceEventId":null},{"date":"2025-12-30","mood":null,"sourceEventId":null},{"date":"2025-12-31","mood":null,"sourceEventId":null}],"entries":14}],"echo":{"word":"室友","count":33,"months":10,"first":{"text":"和室友去公园散步。","sourceEventId":"y-1","date":"2025-01-01"},"last":{"text":"又和室友吃火锅。","sourceEventId":"y-124","date":"2025-12-27"},"line":"这一年你 33 次写到“室友”，前后跨了 10 个月。"},"firsts":[{"word":"图书馆","date":"2025-10-14","sourceEventId":"y-8"}],"goods":[{"text":"阳光很好。","count":31,"sourceEventId":"y-101","date":"2025-10-22"},{"text":"和室友去公园散步。","count":17,"sourceEventId":"y-97","date":"2025-10-10"},{"text":"又和室友吃火锅。","count":16,"sourceEventId":"y-124","date":"2025-12-27"},{"text":"楼下的面包店送了我一块蛋糕。","count":15,"sourceEventId":"y-122","date":"2025-12-23"},{"text":"喝了一杯热可可。","count":14,"sourceEventId":"y-121","date":"2025-12-21"},{"text":"早上去跑步了。","count":14,"sourceEventId":"y-101","date":"2025-10-22"}],"card":{"cardId":"cups-03","name":"圣杯三","line":"这一年，它来了 2 次。","reasons":[{"periodKey":"2025-03-10","reason":"这周你记下了“热可可”和“阳光很好”。"},{"periodKey":"2025-08-04","reason":"这周你记下了“面包店的蛋糕”。"}],"count":2},"moodNames":{"SUNNY_BLOOM":"开心","PEACEFUL_BLOOM":"平静","GENTLE_BLOOM":"温柔","WONDER_BLOOM":"好奇","HEALING_BLOOM":"治愈","QUIET_BLOOM":"低落","DRIFTING_BLOOM":"迷茫","FIRE_BLOOM":"愤怒"}};
  // m10 is Monthly 2.0 (lib/monthly-insights.js), rendered offline from synthetic Events by the real code.
  const MONTHLY_2 = { m10: [{"kind":"MONTH_HEADLINE","reportVersion":"monthly-2.0","contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[],"claim":"“面试”：从『愤怒』到『平静』"},{"kind":"MONTH_GARDEN","claim":"这个月你写了 7 条，落在 7 天里。","days":["2026-10-01","2026-10-02","2026-10-03","2026-10-04","2026-10-05","2026-10-06","2026-10-07","2026-10-08","2026-10-09","2026-10-10","2026-10-11","2026-10-12","2026-10-13","2026-10-14","2026-10-15","2026-10-16","2026-10-17","2026-10-18","2026-10-19","2026-10-20","2026-10-21","2026-10-22","2026-10-23","2026-10-24","2026-10-25","2026-10-26","2026-10-27","2026-10-28","2026-10-29","2026-10-30","2026-10-31"],"dayMoods":[{"date":"2026-10-01","mood":null},{"date":"2026-10-02","mood":"PEACEFUL_BLOOM"},{"date":"2026-10-03","mood":null},{"date":"2026-10-04","mood":null},{"date":"2026-10-05","mood":"SUNNY_BLOOM"},{"date":"2026-10-06","mood":null},{"date":"2026-10-07","mood":null},{"date":"2026-10-08","mood":null},{"date":"2026-10-09","mood":"PEACEFUL_BLOOM"},{"date":"2026-10-10","mood":null},{"date":"2026-10-11","mood":null},{"date":"2026-10-12","mood":null},{"date":"2026-10-13","mood":null},{"date":"2026-10-14","mood":null},{"date":"2026-10-15","mood":"GENTLE_BLOOM"},{"date":"2026-10-16","mood":null},{"date":"2026-10-17","mood":null},{"date":"2026-10-18","mood":null},{"date":"2026-10-19","mood":null},{"date":"2026-10-20","mood":null},{"date":"2026-10-21","mood":"SUNNY_BLOOM"},{"date":"2026-10-22","mood":null},{"date":"2026-10-23","mood":"QUIET_BLOOM"},{"date":"2026-10-24","mood":null},{"date":"2026-10-25","mood":null},{"date":"2026-10-26","mood":null},{"date":"2026-10-27","mood":"HEALING_BLOOM"},{"date":"2026-10-28","mood":null},{"date":"2026-10-29","mood":null},{"date":"2026-10-30","mood":null},{"date":"2026-10-31","mood":null}],"points":[{"date":"2026-10-02","mood":"PEACEFUL_BLOOM","sourceEventId":"o-1"},{"date":"2026-10-05","mood":"SUNNY_BLOOM","sourceEventId":"o-2"},{"date":"2026-10-09","mood":"PEACEFUL_BLOOM","sourceEventId":"o-3"},{"date":"2026-10-15","mood":"GENTLE_BLOOM","sourceEventId":"o-4"},{"date":"2026-10-21","mood":"SUNNY_BLOOM","sourceEventId":"o-5"},{"date":"2026-10-23","mood":"QUIET_BLOOM","sourceEventId":"o-6"},{"date":"2026-10-27","mood":"HEALING_BLOOM","sourceEventId":"o-7"}],"contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[]},{"kind":"MONTH_SPREAD","claim":"权杖三：说过想跑步，后来也写到了 圣杯二：写到“妈妈”的日子，心情多半不错 圣杯三：这周，你记下了几件小事","cards":[{"periodKey":"2026-10-05","cardId":"wands-03","name":"权杖三","line":"做了之后，等结果。","headline":"说过想跑步，后来也写到了","insightType":null,"role":"start"},{"periodKey":"2026-10-12","cardId":"cups-02","name":"圣杯二","line":"","headline":"写到“妈妈”的日子，心情多半不错","insightType":null,"role":"turn"},{"periodKey":"2026-10-19","cardId":"cups-03","name":"圣杯三","line":"","headline":"这周，你记下了几件小事","insightType":null,"role":"now"}],"contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[]},{"kind":"MONTH_CHANGE","word":"面试","numbers":[2,2,2,2],"then":{"sourceEventId":"s-2","date":"2026-09-10","quote":"准备面试到半夜。"},"now":{"sourceEventId":"o-3","date":"2026-10-09","quote":"第二轮面试，聊得很开心。"},"claim":"上个月你 2 次写到“面试”，2 次都是『愤怒』。这个月也写了 2 次，2 次都是『平静』。","contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[]},{"kind":"MONTH_THREADS","claim":"“我想每天早上跑步。” 那一周之后，这个月你又 1 次写到“跑步”。","items":[{"type":"SAID_BEFORE","keyword":"跑步","count":1,"quote":{"text":"我想每天早上跑步。","sourceEventId":"s-4","date":"2026-09-28"},"evidence":[{"sourceEventId":"o-5","date":"2026-10-21"}],"line":"那一周之后，这个月你又 1 次写到“跑步”。"}],"contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[]},{"kind":"MONTH_GOODS","claim":"这个月的小好事：阳光很好。 楼下的面包店送了我一块蛋糕。 早上去跑步了。 妈妈寄来了月饼。 第二轮面试，聊得很开心。 和妈妈打了电话。 喝了一杯热可可。 今天的面试很顺利。","items":[{"text":"阳光很好。","count":2,"sourceEventId":"o-3","date":"2026-10-09"},{"text":"楼下的面包店送了我一块蛋糕。","count":1,"sourceEventId":"o-7","date":"2026-10-27"},{"text":"早上去跑步了。","count":1,"sourceEventId":"o-5","date":"2026-10-21"},{"text":"妈妈寄来了月饼。","count":1,"sourceEventId":"o-4","date":"2026-10-15"},{"text":"第二轮面试，聊得很开心。","count":1,"sourceEventId":"o-3","date":"2026-10-09"},{"text":"和妈妈打了电话。","count":1,"sourceEventId":"o-2","date":"2026-10-05"},{"text":"喝了一杯热可可。","count":1,"sourceEventId":"o-2","date":"2026-10-05"},{"text":"今天的面试很顺利。","count":1,"sourceEventId":"o-1","date":"2026-10-02"}],"contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[]},{"kind":"MONTH_PEOPLE","claim":"“妈妈”：写到 2 次，其中『温柔』1 次。","people":[{"word":"妈妈","count":2,"mood":"温柔","moodCount":1,"evidence":[{"sourceEventId":"o-2","date":"2026-10-05"},{"sourceEventId":"o-4","date":"2026-10-15"}]}],"contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[]},{"kind":"MONTH_QUESTION","contractVersion":"monthly-2.0","locale":"zh-Hans","evidenceRefs":[],"aggregateRefs":[],"claim":"下个月写到“面试”的时候，你想留意什么？"}] };
  // English Monthly 2.0 (m8) and earlier-format Monthly reports (m3 long enough to need several pages, m2512 in 2025):
  // synthetic text written for this preview only.
  MONTHLY_2.m8 = [{"kind": "MONTH_HEADLINE", "reportVersion": "monthly-2.0", "contractVersion": "monthly-2.0", "locale": "en", "claim": "August slowed down: the evenings you wrote about were the ones you kept for yourself."}, {"kind": "MONTH_GARDEN", "claim": "You wrote on 15 days this month. Sunny and Gentle days came most often, and the last week was the fullest.", "days": ["2026-08-01", "2026-08-02", "2026-08-03", "2026-08-04", "2026-08-05", "2026-08-06", "2026-08-07", "2026-08-08", "2026-08-09", "2026-08-10", "2026-08-11", "2026-08-12", "2026-08-13", "2026-08-14", "2026-08-15", "2026-08-16", "2026-08-17", "2026-08-18", "2026-08-19", "2026-08-20", "2026-08-21", "2026-08-22", "2026-08-23", "2026-08-24", "2026-08-25", "2026-08-26", "2026-08-27", "2026-08-28", "2026-08-29", "2026-08-30", "2026-08-31"], "dayMoods": [{"date": "2026-08-01", "mood": "SUNNY_BLOOM"}, {"date": "2026-08-02", "mood": null}, {"date": "2026-08-03", "mood": "GENTLE_BLOOM"}, {"date": "2026-08-04", "mood": "GENTLE_BLOOM"}, {"date": "2026-08-05", "mood": null}, {"date": "2026-08-06", "mood": null}, {"date": "2026-08-07", "mood": "PEACEFUL_BLOOM"}, {"date": "2026-08-08", "mood": null}, {"date": "2026-08-09", "mood": "QUIET_BLOOM"}, {"date": "2026-08-10", "mood": null}, {"date": "2026-08-11", "mood": null}, {"date": "2026-08-12", "mood": "WONDER_BLOOM"}, {"date": "2026-08-13", "mood": null}, {"date": "2026-08-14", "mood": "SUNNY_BLOOM"}, {"date": "2026-08-15", "mood": "SUNNY_BLOOM"}, {"date": "2026-08-16", "mood": null}, {"date": "2026-08-17", "mood": null}, {"date": "2026-08-18", "mood": "HEALING_BLOOM"}, {"date": "2026-08-19", "mood": null}, {"date": "2026-08-20", "mood": "GENTLE_BLOOM"}, {"date": "2026-08-21", "mood": null}, {"date": "2026-08-22", "mood": "DRIFTING_BLOOM"}, {"date": "2026-08-23", "mood": null}, {"date": "2026-08-24", "mood": null}, {"date": "2026-08-25", "mood": "PEACEFUL_BLOOM"}, {"date": "2026-08-26", "mood": null}, {"date": "2026-08-27", "mood": "SUNNY_BLOOM"}, {"date": "2026-08-28", "mood": null}, {"date": "2026-08-29", "mood": "GENTLE_BLOOM"}, {"date": "2026-08-30", "mood": "HEALING_BLOOM"}, {"date": "2026-08-31", "mood": null}], "points": [{"date": "2026-08-01", "mood": "SUNNY_BLOOM", "level": 2, "sourceEventId": "aug-1"}, {"date": "2026-08-03", "mood": "GENTLE_BLOOM", "level": 2, "sourceEventId": "aug-3"}, {"date": "2026-08-04", "mood": "GENTLE_BLOOM", "level": 2, "sourceEventId": "aug-4"}, {"date": "2026-08-07", "mood": "PEACEFUL_BLOOM", "level": 2, "sourceEventId": "aug-7"}, {"date": "2026-08-09", "mood": "QUIET_BLOOM", "level": 2, "sourceEventId": "aug-9"}, {"date": "2026-08-12", "mood": "WONDER_BLOOM", "level": 2, "sourceEventId": "aug-12"}, {"date": "2026-08-14", "mood": "SUNNY_BLOOM", "level": 2, "sourceEventId": "aug-14"}, {"date": "2026-08-15", "mood": "SUNNY_BLOOM", "level": 2, "sourceEventId": "aug-15"}, {"date": "2026-08-18", "mood": "HEALING_BLOOM", "level": 2, "sourceEventId": "aug-18"}, {"date": "2026-08-20", "mood": "GENTLE_BLOOM", "level": 2, "sourceEventId": "aug-20"}, {"date": "2026-08-22", "mood": "DRIFTING_BLOOM", "level": 2, "sourceEventId": "aug-22"}, {"date": "2026-08-25", "mood": "PEACEFUL_BLOOM", "level": 2, "sourceEventId": "aug-25"}, {"date": "2026-08-27", "mood": "SUNNY_BLOOM", "level": 2, "sourceEventId": "aug-27"}, {"date": "2026-08-29", "mood": "GENTLE_BLOOM", "level": 2, "sourceEventId": "aug-29"}, {"date": "2026-08-30", "mood": "HEALING_BLOOM", "level": 2, "sourceEventId": "aug-30"}]}, {"kind": "MONTH_SPREAD", "cards": [{"periodKey": "2026-08-03", "cardId": "cups-02", "name": "Two of Cups", "line": "x", "headline": "A long call with an old friend", "role": "start"}, {"periodKey": "2026-08-10", "cardId": "wands-03", "name": "Three of Wands", "role": "turn", "headline": "Planning the autumn"}, {"periodKey": "2026-08-17", "cardId": "pentacles-02", "name": "Two of Pentacles", "role": "turn"}, {"periodKey": "2026-08-24", "cardId": "cups-03", "name": "Three of Cups", "role": "now", "headline": "Dinner on the balcony"}]}, {"kind": "MONTH_CHANGE", "word": "work", "claim": "In July “work” came with “late”; in August it came with “enough”.", "then": {"quote": "Stayed late again, the office was empty by nine.", "date": "2026-07-21", "sourceEventId": "jul-21"}, "now": {"quote": "Left at six and it felt like enough.", "date": "2026-08-25", "sourceEventId": "aug-25"}}, {"kind": "MONTH_THREADS", "items": [{"type": "RETURN", "keyword": "walk", "count": 4, "line": "Evening walks came back four times after you first wrote about them.", "quote": {"text": "Walked the long way home past the river.", "date": "2026-08-12", "sourceEventId": "aug-12"}}]}, {"kind": "MONTH_GOODS", "items": [{"text": "Tea on the balcony", "count": 3, "date": "2026-08-04", "sourceEventId": "aug-4"}, {"text": "A letter from Grandma", "count": 1, "date": "2026-08-18", "sourceEventId": "aug-18"}, {"text": "Fresh basil from the window box", "count": 2, "date": "2026-08-22", "sourceEventId": "aug-22"}]}, {"kind": "MONTH_PEOPLE", "people": [{"word": "Mia", "count": 4, "mood": "Gentle", "moodCount": 3}, {"word": "Grandma", "count": 2, "mood": "Healing", "moodCount": 2}]}, {"kind": "MONTH_QUESTION", "claim": "Which evening in September would you like to keep just for yourself?"}];
  const MONTHLY_LEGACY = {"m3": {"summary": "March began quietly. You wrote about the first warm afternoon, a borrowed bicycle and the sound of the neighbours’ radio through the wall. Midway through the month the entries grew longer: a disagreement at work that you turned over for several days, a phone call that helped, and a decision to ask for a quieter desk. You noticed that mornings went better when you walked to the station instead of taking the bus, and you came back to that idea four times. March began quietly. You wrote about the first warm afternoon, a borrowed bicycle and the sound of the neighbours’ radio through the wall. Midway through the month the entries grew longer: a disagreement at work that you turned over for several days, a phone call that helped, and a decision to ask for a quieter desk. You noticed that mornings went better when you walked to the station instead of taking the bus, and you came back to that idea four times. March began quietly. You wrote about the first warm afternoon, a borrowed bicycle and the sound of the neighbours’ radio through the wall. Midway through the month the entries grew longer: a disagreement at work that you turned over for several days, a phone call that helped, and a decision to ask for a quieter desk. You noticed that mornings went better when you walked to the station instead of taking the bus, and you came back to that idea four times.", "eventCount": 22, "topTopics": [{"topic": "work", "count": 9}, {"topic": "walking", "count": 6}, {"topic": "family", "count": 4}, {"topic": "sleep", "count": 3}], "trendSignals": {"status": "ok", "eventCountChange": 7, "topicChanges": [{"topic": "work", "previousCount": 4, "currentCount": 9, "change": 5}, {"topic": "walking", "previousCount": 1, "currentCount": 6, "change": 5}]}, "narrativeSections": [{"kind": "SUMMARY", "claim": "A month of small, deliberate changes."}]}, "m2512": {"summary": "December was lit by small things: the lantern market, a long letter you finally sent, and two slow Sundays.", "eventCount": 11, "topTopics": [{"topic": "family", "count": 5}, {"topic": "rest", "count": 3}], "trendSignals": {}, "narrativeSections": []}};
  // As GET /ai/reports/:type/:id returns the saved row: its period, status and narrativeStatus with the report.
  const detail = id => ({ id, summary: 'A gentle week of small routines and quiet walks.', eventCount: 3,
    topTopics: [{ topic: 'garden', count: 2 }], narrativeSections: SHORT_WEEKLY[id] || MONTHLY_2[id] || [], trendSignals: {}, ...MONTHLY_LEGACY[id],
    periodKey: reports.find(r => r.id === id)?.periodKey, status: 'COMPLETE', narrativeStatus: id === 'm7' ? 'INSUFFICIENT_EVIDENCE' : 'GENERATED' });
  const friend = 'local-friend';
  const friendFlower = { id: 'ff1', userId: friend, name: 'Sunflower', speciesCode: 'SUNFLOWER', mood: 'SUNNY_BLOOM', img: 'sunflower.png', worldX: 607, worldY: 1081, regionId: `Land${day(6).slice(5, 7)}`,
    createdAt: day(6) + 'T18:00:00.000Z', supportCount: 1, sourceType: 'EVENT', sourceEventId: 'fe1',
    supportState: { supportedToday: false, canSupport: true }, messages: [] };
  const SIGNED_IN_KEY = 'petalpal_local_preview_signed_in_v1';
  // A name-and-avatar account has no email until one is connected; the link counts as opened on the second check.
  let accountEmail = email, emailVerified = true, emailChecks = 0, hasPassword = true, linked = true;
  let signedIn = false, blocked = false, checkedInToday = false, momentsUnread = true;
  try { signedIn = sessionStorage.getItem(SIGNED_IN_KEY) === 'true'; } catch { /* storage off */ }
  const setSignedIn = val => {
    signedIn = Boolean(val);
    try { sessionStorage.setItem(SIGNED_IN_KEY, signedIn ? 'true' : 'false'); } catch { /* fine */ }
  };
  // Events saved in this preview: each grows a flower; AI "reads" it a few seconds later.
  const ownFlowers = [], events = new Map();
  // An Event's flower species, chosen by the server's own rules (lib/event-flower.js
  // previewEventFlower → lib/flower-variant-config.js speciesPoolForPrimary → lib/flower-engine.js
  // generateFlowerMetadata): the Primary mood's approved pool; the pick is seeded by
  // sha256(`${userId}:${localDate}:${mood}:none`) and skips the owner's recent flower names.
  // POOLS mirrors speciesPoolForPrimary(mood, data/flowerDB.js) exactly; mobile/test/previewFixtures.test.mjs
  // fails if they drift. AI labels never change the species, only its accents.
  const POOLS = {
    SUNNY_BLOOM: [["SUNFLOWER","Sunflower","Happiness","🌻"],["GERBERA_DAISY","Gerbera Daisy","Cheerfulness","🌼"],["COREOPSIS","Coreopsis","Bright days","🌼"],["DAISY","Daisy","Simple joy","🌼"]],
    GENTLE_BLOOM: [["HYDRANGEA","Hydrangea","Heartfelt thanks","💐"]],
    QUIET_BLOOM: [["BLUEBELL","Bluebell","Gentle solitude","🪻"],["ANEMONE","Anemone","Quiet longing","🌸"],["HEATHER","Heather","Holding on","🪻"]],
    HEALING_BLOOM: [["CHAMOMILE","Chamomile","Strength in hard times","🌼"],["SNOWDROP","Snowdrop","Hope","🤍"]],
    FIRE_BLOOM: [["POPPY","Poppy","Burning heart","🌺"],["PETUNIA","Petunia","Restless energy","🌺"],["GENTIAN","Gentian","Standing firm","🪻"]],
    WONDER_BLOOM: [["TULIP","Tulip","Fresh wonder","🌷"],["BIRD_OF_PARADISE","Bird of Paradise","Wonder","🌺"],["YELLOW_DAFFODIL","Yellow Daffodil","New beginnings","🌼"],["WHITE_ROSE","White Rose","An open heart","🤍"]],
    DRIFTING_BLOOM: [["DANDELION","Dandelion","Wishes on the wind","🌼"],["ASTER","Aster","Patience","🪻"],["YELLOW_RAPESEED_FLOWER","Yellow Rapeseed Flower","Gentle drift","🌼"]],
    PEACEFUL_BLOOM: [["LAVENDER","Lavender","Serenity","🪻"],["CHINESE_VIOLET_CRESS","Chinese Violet Cress","Quiet companionship","🪻"],["OLIVE","Olive","Peace","🫒"]],
  };
  async function eventFlowerSpecies(mood, localDate) {
    const options = (POOLS[mood] || []).map(([speciesCode, name, meaning, img]) => ({ speciesCode, name, meaning, img }));
    if (!options.length) return null;
    const digest = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
      .map(byte => byte.toString(16).padStart(2, '0')).join('');
    const seed = await digest(`${uid}:${localDate}:${mood}:none`);
    const fraction = Number.parseInt((await digest(`species:${seed}`)).slice(0, 12), 16) / 0xffffffffffff;
    const recentNames = [...ownFlowers].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 5).map(f => f.name);
    const recent = new Set(recentNames.slice(0, Math.max(0, options.length - 1)));
    const fresh = options.filter(option => !recent.has(option.name));
    const pool = fresh.length ? fresh : options;
    return pool[Math.floor(fraction * pool.length)];
  }
  for (const [id, item] of Object.entries(SHORT_EVENTS)) events.set(id, { id, content: item.content, occurredAt: item.occurredAt,
    localDate: item.occurredAt.slice(0, 10), primaryGardenMood: item.mood, secondaryEmotions: [], emotionStatus: 'SKIPPED' });
  // Flowers already planted in every land (small 1-3, 5, 6; medium 4, 7-9; large 10-12), at spots
  // the app's own validator accepts. Their spot lives on the "server" and never moves.
  const title = code => code.toLowerCase().split('_').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  for (const [i, [month, code, x, y]] of [[1,"TULIP",1268,510],[1,"HYDRANGEA",1040,510],[1,"SUNFLOWER",1230,510],[2,"LAVENDER",1054,799],[2,"POPPY",1054,867],[3,"DAISY",1402,707],[3,"BLUEBELL",1402,775],[3,"ANEMONE",1345,792],[4,"GERBERA_DAISY",1415,134],[4,"SNOWDROP",1358,151],[4,"PETUNIA",1358,219],[4,"WHITE_ROSE",1301,168],[5,"YELLOW_DAFFODIL",1596,255],[5,"CHAMOMILE",1539,272],[6,"ASTER",1861,349],[6,"GENTIAN",2070,349],[6,"COREOPSIS",2070,417],[7,"HEATHER",2265,646],[7,"BIRD_OF_PARADISE",2265,714],[7,"OLIVE",2208,663],[7,"DANDELION",2208,731],[8,"CHINESE_VIOLET_CRESS",2167,1312],[8,"YELLOW_RAPESEED_FLOWER",2167,1380],[8,"TULIP",2110,1261],[9,"HYDRANGEA",1320,1167],[9,"SUNFLOWER",1320,1235],[9,"LAVENDER",1263,1116],[9,"POPPY",1263,1184],[10,"DAISY",607,945],[10,"BLUEBELL",607,1081],[10,"ANEMONE",607,1149],[10,"GERBERA_DAISY",550,1098],[10,"SNOWDROP",550,1166],[11,"PETUNIA",466,785],[11,"WHITE_ROSE",466,853],[11,"YELLOW_DAFFODIL",409,802],[11,"CHAMOMILE",409,870],[12,"ASTER",275,515],[12,"GENTIAN",275,583],[12,"COREOPSIS",218,668]].entries()) {
    const mm = String(month).padStart(2, '0');
    ownFlowers.push({ id: 'g' + i, userId: uid, name: title(code), speciesCode: code, mood: 'PEACEFUL_BLOOM', img: '',
      createdAt: `2026-${mm}-15T18:00:00.000Z`, meaning: 'A preview flower', supportCount: i % 3, worldX: x, worldY: y, regionId: `Land${mm}` });
  }
  // ?feelings: every planted flower grew from an Event AI read two feelings in (one in every fifth), so the lands show their effects.
  if (new URLSearchParams(location.search).has('feelings')) {
    const feelings = ['gratitude', 'sadness', 'joy', 'love', 'anger', 'fear', 'optimism', 'curiosity', 'disappointment', 'excitement', 'caring', 'remorse', 'surprise', 'admiration', 'confusion', 'amusement', 'annoyance', 'disgust'];
    ownFlowers.forEach((flower, i) => { flower.sourceEventId = 'b' + i; flower.sourceEvent = { secondaryEmotions: i % 5 === 4 ? [feelings[i % 18]] : [feelings[i % 18], feelings[(i * 5 + 7) % 18]] }; });
  }
  // Today's plantings: deleting a flower never gives one back.
  let plantedToday = 0;
  const reactions = {};
  const MAILBOX_KEY = 'petalpal-local-preview-mailbox-v1';
  let mailbox = {};
  // The Year of the Goat lambs: two small things done, the New Year's gift still to open (in its letter or on the page).
  const sky = { on: false };
  const lambMode = new URLSearchParams(location.search).get('lambs');
  // The class timetable like lib/class-timetable.js. ?timetable=off: an older server; =full: two weeks' worth of classes; =over: a class that ended two minutes ago.
  const timetableMode = new URLSearchParams(location.search).get('timetable'), clockAt = minutes => { const d = new Date(Date.now() + minutes * 60000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  let timetable = { classes: timetableMode === 'full' ? [['数学', [1, 3, 5], '10:00', '10:50'], ['Introduction to CS', [1, 3, 5], '11:00', '11:50'], ['', [2, 4], '14:00', '15:20'], ['Lab', [2], '18:00', '20:50']]
    .map(([name, days, start, end], index) => ({ id: `c${index}`, name, days, start, end }))
    : timetableMode === 'over' ? [{ id: 'c0', name: 'Maths', days: [new Date().getDay() || 7], start: clockAt(-52), end: clockAt(-2) }] : [], endsOn: null,
    gift: timetableMode ? { id: 'swing-ribbon', name: { en: 'Swing Ribbon', 'zh-Hans': '花之秋千' }, note: { en: 'From my favourite swing. Now you have a place to rest too.', 'zh-Hans': '来自我最喜欢的秋千，现在你也有一个能歇一歇的地方了。' } } : null };
  const lambs = { off: lambMode === 'off', worn: false, done: { 'check-in': 3, event: 1, journal: 2, tea: 0 }, spring: lambMode === 'last',
    rows: lambMode === 'last' ? [['new-year', 'black'], ['check-in', 'white'], ['event', 'grey'], ['journal', 'brown'], ['tea', 'spotted']] : [] };
  const giveLamb = source => {
    const before = lambs.rows.find(row => row[0] === source);
    if (before) return { created: false, lamb: before[1] };
    const pool = ['white', 'black', 'blackface', 'grey', 'brown', 'spotted'].filter(id => !lambs.rows.some(row => row[1] === id));
    const lamb = pool[Math.floor(Math.random() * pool.length)] ?? null;
    if (lamb) lambs.rows.push([source, lamb]);
    return { created: Boolean(lamb), lamb };
  };
  const lambState = () => { const came = id => lambs.rows.some(row => row[0] === id); return { open: true, total: 6, lambs: lambs.rows.map(([source, id]) => ({ id, source, localDate: '2027-01-01' })),
    gifts: [{ id: 'new-year', from: '2027-01-01', open: true, claimed: came('new-year') }, { id: 'spring-festival', from: '2027-02-06', open: lambs.spring, claimed: came('spring-festival') }],
    goals: [['check-in', 3], ['event', 3], ['journal', 2], ['tea', 1]].map(([id, needed]) => ({ id, needed, done: came(id) ? needed : lambs.done[id], claimed: came(id) })),
    frame: { id: 'goat-2027', earned: lambs.rows.length === 6, worn: lambs.worn } }; };
  try { mailbox = JSON.parse(sessionStorage.getItem(MAILBOX_KEY) || '{}') || {}; } catch { /* fine */ }
  const saveMailbox = () => { try { sessionStorage.setItem(MAILBOX_KEY, JSON.stringify(mailbox)); } catch { /* fine */ } };
  let messageSeq = 0;
  let consent = { aiProcessing: false, personalization: false, memoryEnabled: false, createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z' };
  const EMOTIONS = { en: ['calm', 'grateful', 'a little tired'], zh: ['平静', '感激', '有点累'] };
  window.fetch = async (input, options = {}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const method = (options.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const body = options.body || (input instanceof Request ? await input.clone().text() : '');
    let request = {}; try { request = JSON.parse(body); } catch { /* Not JSON. */ }
    const isSyntheticApi = url.origin === API || url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') || url.pathname.startsWith('/users/') || url.pathname.startsWith('/ai/');
    if (url.origin === location.origin && !isSyntheticApi) return nativeFetch(input, options);
    if (url.origin === 'https://identitytoolkit.googleapis.com') {
      if (url.pathname === '/v1/accounts:signInWithPassword') {
        // Like Firebase, the email ignores case and stray spaces (phones capitalise the first letter).
        if (String(request.email || '').trim().toLowerCase() !== email || String(request.password || '').trim() !== password) return json({ error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } }, 400);
        setSignedIn(true); accountEmail = email; emailVerified = true;
        return json({ localId: uid, email, displayName: user.name, registered: true, idToken: token(), refreshToken: 'local-preview-refresh', expiresIn: '3600' });
      }
      if (url.pathname === '/v1/accounts:signInWithCustomToken') {
        setSignedIn(true);
        return json({ idToken: token(), refreshToken: 'local-preview-refresh', expiresIn: '3600', isNewUser: false });
      }
      if (url.pathname === '/v1/accounts:signUp') {
        if (/taken/i.test(request.email)) return json({ error: { code: 400, message: 'EMAIL_EXISTS' } }, 400);
        accountEmail = request.email; emailVerified = false; linked = true;
        return json({ localId: uid, email: accountEmail, idToken: token(), refreshToken: 'local-preview-refresh', expiresIn: '3600' });
      }
      if (url.pathname === '/v1/accounts:lookup') {
        if (accountEmail && !emailVerified && ++emailChecks >= 3) emailVerified = true;
        setSignedIn(true); return json({ users: [{ localId: uid, email: accountEmail || undefined, emailVerified, displayName: user.name, providerUserInfo: linked ? [{ providerId: 'password', rawId: email, email }] : [] }] }); }
      if (url.pathname === '/v1/accounts:sendOobCode') return json({ email: request.email });
      return json({ error: { code: 400, message: 'OPERATION_NOT_ALLOWED' } }, 400);
    }
    if (url.origin === 'https://securetoken.googleapis.com') {
      setSignedIn(true);
      return json({ access_token: token(), id_token: token(), refresh_token: 'local-preview-refresh', expires_in: '3600', token_type: 'Bearer', user_id: uid, project_id: 'petalpal-synthetic' });
    }
    if (url.origin === API || isSyntheticApi) {
      const p = url.pathname.replace(/\/+$/, '');
      let authHeader = '';
      if (options.headers) {
        if (typeof options.headers.get === 'function') {
          authHeader = options.headers.get('authorization') || options.headers.get('Authorization') || '';
        } else {
          authHeader = options.headers.Authorization || options.headers.authorization || '';
        }
      }
      if (!authHeader && input instanceof Request && input.headers) {
        authHeader = input.headers.get?.('authorization') || input.headers.get?.('Authorization') || '';
      }
      if (authHeader.startsWith('Bearer ')) setSignedIn(true);

      // Avatar endpoints in the local preview: always authorized
      if (p === '/api/avatars' && method === 'GET') {
        setSignedIn(true);
        console.log('[Preview API] GET /api/avatars -> 200 OK (total 75 avatars)');
        return json(avatarCollection(), 200, 150);
      }
      if (p === '/api/avatars/welcome' && method === 'POST') {
        setSignedIn(true);
        if (avatars.welcomed) return json({ created: false, ...avatarCollection() });
        if (tierOf(request.avatar) !== 1) return json({ error: 'Choose a Level 1 avatar to begin', code: 'NOT_ELIGIBLE' }, 400);
        const pool = avatarTiers[0].filter(id => id !== request.avatar);
        const gifts = [0, 1, 2].map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        Object.assign(avatars, { welcomed: true, selected: request.avatar, gifted: gifts, owned: [request.avatar, ...gifts] });
        user.avatar = request.avatar; saveAvatars();
        console.log('[Preview API] POST /api/avatars/welcome -> 200 OK');
        return json({ created: true, ...avatarCollection() }, 200, 300);
      }
      if (p === '/api/avatars/claim' && method === 'POST') {
        setSignedIn(true);
        const { level, avatar } = request;
        if (avatars.claims[level] === avatar) return json({ created: false, avatar, level, ...avatarCollection() });
        if (avatars.claims[level]) return json({ error: 'This reward was already claimed', code: 'ALREADY_CLAIMED' }, 409);
        if (!Number.isInteger(level) || level < 2 || level > bondLevel) return json({ error: 'Reach this Fairy Bond level first', code: 'NOT_EARNED' }, 403);
        if (!tierOf(avatar) || tierOf(avatar) > rewardTier(level)) return json({ error: 'Not eligible', code: 'NOT_ELIGIBLE' }, 403);
        if (avatars.owned.includes(avatar)) return json({ error: 'You already have this avatar', code: 'OWNED' }, 409);
        avatars.claims[level] = avatar; avatars.owned.push(avatar); saveAvatars();
        console.log('[Preview API] POST /api/avatars/claim -> 200 OK');
        return json({ created: true, avatar, level, ...avatarCollection() }, 200, 300);
      }
      if (p === '/users/avatar' && method === 'PUT') {
        setSignedIn(true);
        if (tierOf(request.avatar) && !avatars.owned.includes(request.avatar) && request.avatar !== user.avatar) return json({ error: 'Unlock this avatar first', code: 'AVATAR_NOT_OWNED' }, 403);
        user.avatar = request.avatar; saveAvatars();
        console.log('[Preview API] PUT /users/avatar -> 200 OK');
        return json({ id: uid, avatar: user.avatar }, 200, 200);
      }

      if (p === '/auth/register') {
        if (/taken/i.test(request.name)) return json({ error: 'That name is taken. Try another one.', code: 'USERNAME_TAKEN' }, 409);
        user.name = request.name; user.avatar = request.avatar; accountEmail = null; emailVerified = false; emailChecks = 0; linked = false;
        // The sign-up page sets the password and picks an original portrait (so no avatar welcome after).
        hasPassword = typeof request.password === 'string'; if (hasPassword) password = request.password;
        fairyName = request.fairyName || 'PPL';
        tour = freshTour(); saveTour(); // a new account starts the first-time tour
        // Like the server: the chosen portrait plus three random Level 1 avatars as the welcome gift.
        if (avatars) {
          const pool = avatarTiers[0].filter(id => id !== request.avatar);
          const gifts = [0, 1, 2].map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
          Object.assign(avatars, { welcomed: true, selected: request.avatar, gifted: gifts, owned: [request.avatar, ...gifts], claims: {} }); saveAvatars();
        }
        return json({ signInToken: 'local-preview-pass' }, 201);
      }
      if (p === '/auth/password-login') {
        if (![user.name.toLowerCase(), String(user.accountId).toLowerCase()].includes(String(request.login).replace(/^@/, '').toLowerCase()) || request.password !== password) {
          return json({ error: 'Check your name or PP number and password, then try again.', code: 'LOGIN_FAILED' }, 400);
        }
        accountEmail = null; emailVerified = false; emailChecks = 0; linked = false;
        return json({ signInToken: 'local-preview-pass' });
      }
      if (!signedIn) return json({ error: 'Sign in to the local preview first' }, 401);
      if (p === '/auth/recovery') return json({ name: user.name, accountId: user.accountId, email: emailVerified ? accountEmail : null, hasPassword });
      if (p === '/auth/password') { hasPassword = true; return json({ hasPassword }); }
      if (p === '/auth/session') return json({ user });
      if (p === '/ai/reports/weekly/trigger' || p === '/ai/reports/monthly/trigger') return json({ error: 'Reflections are not written in the local preview' }, 409);
      // Weekly 2.0 "不准确 / 隐藏": the mark stays on that insight of the preview report.
      const feedback = p.match(/^\/ai\/reports\/weekly\/([^/]+)\/insights\/(\d+)\/feedback$/);
      if (feedback && method === 'POST') {
        const sections = SHORT_WEEKLY[feedback[1]], section = sections?.[Number(feedback[2])];
        if (section?.kind !== 'INSIGHT') return json({ error: 'Insight not found' }, 404);
        if (request.verdict) section.feedback = request.verdict; else delete section.feedback;
        return json({ narrativeSections: sections });
      }
      // 花语年鉴 (lib/almanac.js): 2025, rendered offline from synthetic Events by the real code.
      if (p === '/ai/almanac') return json({ years: [2025], opensOn: `${new Date().getFullYear()}-12-25` });
      if (p === '/ai/almanac/2025') return json(ALMANAC_2025);
      // 闭环 (lib/insight-loop.js) against the preview's in-memory state.
      if (p === '/ai/insight-collection') return json(collection());
      const keep = p.match(/^\/ai\/reports\/weekly\/([^/]+)\/insights\/(\d+)\/(keep|follow)$/);
      if (keep && method === 'POST') {
        const section = SHORT_WEEKLY[keep[1]]?.[Number(keep[2])];
        if (keep[3] === 'keep') { const key = `${keep[1]}:${keep[2]}`; loop.keeps = loop.keeps.filter(k => k !== key); if (request.kept) loop.keeps.push(key); return json({ kept: request.kept }); }
        if (!section?.subject) return json({ error: 'Not found' }, 404);
        if (loop.threads.length >= 3) return json({ error: 'Limit reached', code: 'INSIGHT_LOOP_LIMIT' }, 409);
        const thread = { id: `t${loop.next++}`, word: section.subject, insightType: section.type, createdAt: new Date().toISOString() };
        loop.threads.push(thread); return json(thread);
      }
      if (/^\/ai\/reports\/weekly\/[^/]+\/answer$/.test(p)) return json({ answered: true });
      if (p.startsWith('/ai/insight-threads/') && method === 'DELETE') { loop.threads = loop.threads.filter(t => t.id !== p.split('/').pop()); return json(true); }
      if (p === '/ai/future-letters' && method === 'POST') { const l = { id: `l${loop.next++}`, text: request.text, deliverOn: request.deliverOn, createdAt: new Date().toISOString() }; loop.letters.push(l); return json(l); }
      if (p.startsWith('/ai/future-letters/') && method === 'DELETE') { loop.letters = loop.letters.filter(l => l.id !== p.split('/').pop()); return json(true); }
      if (p === '/ai/insight-mutes' && method === 'PUT') { loop.mutes = loop.mutes.filter(w => w !== request.word); if (request.muted) loop.mutes.push(request.word); return json({ word: request.word, muted: request.muted }); }
      if (p === `/users/${friend}/flowers/ff1/support` && method === 'POST') { friendFlower.supportCount++; friendFlower.supportState = { supportedToday: true, canSupport: false }; return json(friendFlower); }
      if (p === `/users/${friend}/flowers/ff1/message` && method === 'POST') { friendFlower.messages.push({ id: 'm' + (++messageSeq), text: request.text, userId: uid, authorUserId: uid, author: user.name }); return json(friendFlower); }
      if (p === `/users/me/blocks/${friend}`) { blocked = method === 'PUT'; return json({ success: true }); }
      if (p === '/friends/request' && method === 'POST') {
        const sent = { id: 'r-' + request.receiverId, senderId: uid, receiverId: request.receiverId, status: 'pending', createdAt: new Date().toISOString(),
          receiver: people.find(person => person.id === request.receiverId) };
        outgoingRequests.unshift(sent); return json({ request: sent, message: 'Friend request sent' }, 201, 500);
      }
      const answer = p.match(/^\/friends\/requests\/([^/]+)\/(accept|reject)$/);
      if (answer && method === 'POST') { incomingRequests = incomingRequests.filter(item => item.id !== answer[1]); return json({ message: 'Done' }, 200, 400); }
      // Our Bond and today's petal card, so the calendar check-in and the petal ring can be tried.
      const localDate = new Date().toISOString().slice(0, 10);
      // Today's draw asks a topic first; the preview card lies reversed so the upside-down art can be checked.
      if (p === '/api/petal-cards/draw' && method === 'POST') {
        const label = petalTopics.find(topic => topic.id === request.topic)?.label;
        if (!label) return json({ error: 'topic must be one of the petal card topics' }, 400);
        petalDrawn = { id: 'local-draw', position: request.position, drawnAt: new Date().toISOString(), topic: request.topic, topicLabel: label,
          card: petalZh ? { id: 'major-01', name: '魔术师', line: '手边的东西，已经够开始了。', text: '预览用的牌：在真正的 App 里，这是你今天牌组里的那一张。',
            reversed: true, keywords: ['分心', '犹豫不前', '用错力'], disclaimer: '花语卡只是陪你回看自己，不是预测，也不能代替专业的帮助。' }
          : { id: 'major-01', name: 'The Magician', line: 'What you have is enough to begin.', text: 'A preview card: in the real app this is today\'s card from your deck.',
            reversed: true, keywords: ['scattered focus', 'holding back', 'misdirected effort'], disclaimer: 'For reflection only.' },
          reading: { available: true, needsConsent: false, locked: false, freeLeft: 3, status: 'NONE' } };
        return json({ created: true, locale: preferredLocale, localDate, ...petalDrawn });
      }
      // The reading: a canned one after a short wait (the real one is written by the model on the server). It looks like
      // a VIP's deeper reading: the days of the saved moments it drew on and this week's count (docs/ai/TAROT_AGENT.md).
      if (p === '/api/petal-cards/reading' && method === 'POST') {
        if (!petalDrawn) return json({ error: 'Not found' }, 404);
        const daysAgo = n => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
        petalDrawn.reading = { available: true, needsConsent: false, locked: false, freeLeft: null, weeklyLeft: 2, status: 'READY',
          sources: [{ kind: 'MEMORY', eventDate: daysAgo(3) }, { kind: 'MEMORY', eventDate: daysAgo(9) }], paragraphs: petalZh ? [
          `逆位魔术师放在${petalDrawn.topicLabel}上，意思是你手上的条件其实够用，但力气用得比较散。想做的事不少，每一件都只推进了一点。`,
          '你现在可能同时开着好几件事，哪一件都放不下，也容易怀疑自己是不是准备得还不够。需要留意的是，问题多半不在能力，而在注意力被分得太细。',
          '可以试着今天只选一件已经开了头的事，把它做到一个能停下来的地方。也可以试着把其余的事写在纸上，先放到明天。'] : [
          `The Magician reversed, for ${petalDrawn.topicLabel.toLowerCase()}, means you have what you need, but your effort is spread thin. Several things are under way and each has moved only a little.`,
          'You are probably keeping a few things open at once, unwilling to drop any of them, and you may be wondering whether you are prepared enough. The thing to watch is that the difficulty is more likely divided attention than a lack of ability.',
          'You could try choosing one thing you have already started and taking it to a point where you can stop. You could also try writing the rest down and leaving them for tomorrow.'] };
        return json(petalDrawn.reading, 200, 1500);
      }
      // Redemption codes: any well-formed code works once here (the real codes live on the server).
      if (p === '/api/redeem' && method === 'POST') {
        if (String(request.code || '').replace(/[\s-]/g, '').length !== 20) return json({ error: 'Invalid code', code: 'INVALID_CODE' }, 400, 300);
        if (redemptions.length) return json({ error: 'Already redeemed', code: 'ALREADY_REDEEMED' }, 409, 300);
        redemptions = [{ batch: 'beta-gift-2026-10', reward: 'beta-gift', status: 'pending', redeemedAt: new Date().toISOString() }];
        return json({ created: true, ...redemptions[0] }, 200, 300);
      }
      if (p === '/api/redeem') return json({ redemptions });
      if (p === '/messages/reactions') return json({ reactions: Object.fromEntries((url.searchParams.get('ids') || '').split(',').map(id => [id, reactions[id] ?? { likes: 2, mine: null }])) });
      if (/^\/messages\/[^/]+\/reaction$/.test(p) && method === 'PUT') {
        // Like lib/social-safety.js: set your one reaction (LIKE, DISLIKE) or remove it (null); never on your own message.
        const id = p.split('/')[2], before = reactions[id] ?? { likes: 2, mine: null };
        if (friendFlower.messages.some(message => message.id === id && message.userId === uid)) return json({ error: 'Message is unavailable' }, 404);
        if (![null, 'LIKE', 'DISLIKE'].includes(request.kind)) return json({ error: 'Unsupported request' }, 400);
        reactions[id] = { likes: before.likes - (before.mine === 'LIKE' ? 1 : 0) + (request.kind === 'LIKE' ? 1 : 0), mine: request.kind };
        return json(reactions[id], 200, 250);
      }
      // Like DELETE /messages/:messageId: only the message's author; anyone else gets the same 404.
      if (/^\/messages\/[^/]+$/.test(p) && method === 'DELETE') {
        const id = p.split('/')[2], index = friendFlower.messages.findIndex(message => message.id === id && message.userId === uid);
        if (index < 0) return json({ error: 'Message not found' }, 404);
        friendFlower.messages.splice(index, 1); delete reactions[id];
        return json({ success: true, messageId: id }, 200, 300);
      }
      // Renaming, as the server: once per pet every 7 days, 1–12 characters.
      if (/^\/api\/fairy\/pets\/(puppy|maltese)\/name$/.test(p) && method === 'PUT') {
        const id = p.split('/')[4], name = String(request.name || '').normalize('NFKC').replace(/\s+/g, ' ').trim(), now = Date.now();
        if (!name || [...name].length > 12) return json({ error: 'PET_NAME_INVALID' }, 400);
        const next = petNames[id]?.nextRenameAt;
        if (next && Date.parse(next) > now) return json({ error: 'RENAME_TOO_SOON', nextRenameAt: next }, 429);
        petNames[id] = { name, nextRenameAt: new Date(now + 7 * 86400e3).toISOString() };
        return json({ petId: id, name, nextRenameAt: petNames[id].nextRenameAt });
      }
      if (p === '/api/fairy/check-in' && method === 'POST') {
        const created = !checkedInToday; checkedInToday = true;
        return json({ created, locale: 'en', checkIn: { localDate: day(0), streak: 4, graceUsed: false }, awarded: created ? 2 : 0, levelUp: null,
          keepsakes: created ? [{ id: 'acorn-teacup', rarity: 'COMMON', name: 'Acorn Teacup', note: 'I saved this one for you.', reason: 'DAILY', firstTime: true }] : [] });
      }
      if (p === '/api/activities/timetable') {
        if (timetableMode === 'off') return json({ error: 'Not found' }, 404);
        if (method !== 'PUT') return json(timetable);
        const given = request.classes.length > 0 && !timetable.gift;
        timetable = { classes: request.classes, endsOn: request.endsOn, gift: timetable.gift ?? (given ? { id: 'wisteria-music-box', name: { en: 'Wisteria Music Box', 'zh-Hans': '紫藤音乐盒' },
          note: { en: 'It plays the song the wisteria hums in spring. Wind it when you miss the garden.', 'zh-Hans': '它会放紫藤春天哼的歌，想念花园的时候就转一转。' } } : null) };
        return json({ ...timetable, given }, 200, 400);
      }
      // The Year of the Goat lambs like lib/year-lambs.js. ?lambs=off: an older server; ?lambs=last: one lamb short of all six.
      // The live sky like lib/weather.js: set up, and off until it is turned on. ?sky=off: a server without it.
      if (p === '/api/weather/location' && method === 'PUT') { sky.on = request.location !== null; return json({ enabled: sky.on, available: true, state: 'CLEAR', windy: false }); }
      if (p === '/api/weather') return json({ enabled: sky.on, available: new URLSearchParams(location.search).get('sky') !== 'off', state: sky.on ? 'RAIN' : 'CLEAR', windy: false });
      if (p.startsWith('/api/collection/lambs')) {
        if (lambs.off) return json({ error: 'Not found' }, 404);
        if (method === 'PUT') { lambs.worn = request.worn; return json(lambState()); }
        const source = p.match(/lambs\/([a-z-]+)\/claim$/)?.[1];
        return source ? json({ ...giveLamb(source), ...lambState() }, 200, 500) : json(lambState());
      }
      // Mailbox state like lib/mailbox.js: read, then delete (only once read), for this owner only.
      // Kept for this browser tab (sessionStorage), so a reload shows what a real server would keep.
      if (p === '/mailbox/letters/state') return json({ read: Object.keys(mailbox).filter(id => mailbox[id] === 'read'), deleted: Object.keys(mailbox).filter(id => mailbox[id] === 'deleted') });
      // Personal letters like lib/mail-letters.js, all five delivered at once so each can be looked at;
      // a gift opens once and a letter with an unopened gift cannot be put away.
      const series = [['mail-welcome-1', { foods: 10 }, 6], ['mail-welcome-2', { foods: 5 }, 5], ['mail-welcome-3', { avatarTier: 1 }, 4],
        ['mail-welcome-4', { foods: 5 }, 2], ['mail-welcome-5', { avatarTier: 2 }, 0],
        // Holiday letters (lib/holidays.js): last Mid-Autumn's, already opened; Valentine's, the Spring Festival's and a Christmas one to open.
        ['mail-holiday-valentines-2026', { stamp: 'valentines', foods: 5, pieces: [{ petId: 'puppy', id: 'rose-garland' }, { petId: 'maltese', id: 'rose-garland' }] }, 313, 'valentines', 2026],
        ['mail-holiday-spring-festival-2026', { stamp: 'spring-festival', foods: 5, pieces: [{ petId: 'puppy', id: 'spring-cape' }, { petId: 'maltese', id: 'spring-cape' }] }, 310, 'spring-festival', 2026],
        ['mail-holiday-mid-autumn-2026', { stamp: 'mid-autumn', foods: 5, pieces: [{ petId: 'puppy', id: 'mooncake-clip' }, { petId: 'maltese', id: 'mooncake-clip' }] }, 82, 'mid-autumn', 2026],
        [new URLSearchParams(location.search).get('christmas') === '2027' ? 'mail-holiday-christmas-2027' : 'mail-holiday-christmas-2026', { stamp: 'christmas', foods: 5, pieces: [{ petId: 'puppy', id: 'holly-wreath' }, { petId: 'maltese', id: 'christmas-bell' }] }, 0, 'christmas', new URLSearchParams(location.search).get('christmas') === '2027' ? 2027 : 2026],
        ['mail-holiday-new-year-2027', { stamp: 'new-year', foods: 5, lamb: true }, 0, 'new-year', 2027],
        // Phase 3: a companion letter with the owner's numbers, a come-back letter, the beta thank-you and a staff letter with a note.
        ['mail-companion-30', { foods: 10 }, 3, null, null, { days: 30, flowers: 12, events: 9 }],
        [`mail-back-${day(2)}`, { foods: 5 }, 2],
        ['mail-beta-beta-gift-2026-10', { avatarTier: 3, foods: 10 }, 1],
        // The 1.0.2 update letter: the Garden's card (UpdateNotice.tsx) shows while it is unread.
        ['mail-update-1-0-2', { avatarTier: 2, keepsake: 'RARE', foods: 5 }, 0],
        ['mail-staff-fbpreview0000', { foods: 10 }, 0, null, null, { template: 'sorry', note: '你说的秋千问题，原因是打开两次信箱以后，秋千的动画没有重新开始。现在打开几次都会接着荡了。' }]];
      if (!mailbox['gift:mail-holiday-mid-autumn-2026']) { mailbox['gift:mail-holiday-mid-autumn-2026'] = { foods: Array(5).fill('berry-tart'), avatar: null, stamp: 'mid-autumn',
        pieces: [{ petId: 'puppy', id: 'mooncake-clip' }, { petId: 'maltese', id: 'mooncake-clip' }] }; saveMailbox(); }
      const delivered = id => { const item = series.find(entry => entry[0] === id); if (!item) return null;
        const granted = mailbox[`gift:${id}`] ?? null;
        // Valentine's: two of its three small tasks done; the Spring Festival's: enough.
        // ?christmas=2027: the Christmas letter as it comes from 2027, with small tasks.
        const did = item[0] === 'mail-holiday-christmas-2027' ? ['check-in', 'event'] : { valentines: ['check-in', 'feed'], 'spring-festival': ['check-in', 'feed', 'event'] }[item[3]];
        const tasks = did && !granted?.pieces?.length ? { done: did, needed: 3, until: '2026-02-20', open: true } : null;
        return { id, localDate: day(item[2]), gift: item[1], claimed: Boolean(granted), granted, ...(tasks ? { tasks } : {}), ...(item[3] ? { holiday: item[3], year: item[4] } : {}),
          ...(granted?.keepsake ? { keepsake: { id: granted.keepsake, name: { en: 'Wisteria Music Box', 'zh-Hans': '紫藤音乐盒' },
            note: { en: 'It plays the song the wisteria hums in spring. Wind it when you miss the garden.', 'zh-Hans': '它会放紫藤春天哼的歌，想念花园的时候就转一转。' } } } : {}),
          ...(item[5] ? { details: item[5] } : {}) }; };
      if (p === '/mailbox/mail' && method === 'GET') return json({ letters: series.map(entry => delivered(entry[0])) });
      const claim = p.match(/^\/mailbox\/mail\/([^/]+)\/claim$/);
      if (claim && method === 'POST') {
        const letter = delivered(claim[1]);
        if (!letter) return json({ error: 'Unsupported request' }, 400);
        if (letter.claimed && !(letter.tasks?.done.length >= 3)) return json({ created: false, letter });
        mailbox[`gift:${claim[1]}`] = { foods: Array(letter.gift.foods || 0).fill('berry-tart'), avatar: letter.gift.avatarTier === 3 ? 'l3-05' : letter.gift.avatarTier === 2 ? 'l2-07' : letter.gift.avatarTier === 1 ? 'l1-09' : null,
          ...(letter.gift.lamb ? { lamb: giveLamb('new-year').lamb } : {}),
          ...(letter.gift.keepsake ? { keepsake: 'wisteria-music-box' } : {}),
          ...(letter.gift.stamp ? { stamp: letter.gift.stamp, pieces: letter.tasks && letter.tasks.done.length < 3 ? [] : letter.gift.pieces ?? [] } : {}) };
        saveMailbox(); return json({ created: true, letter: delivered(claim[1]) }, 200, 700);
      }
      const mail = p.match(/^\/mailbox\/letters\/([^/]+)(\/read)?$/);
      if (mail && (method === 'PUT' || method === 'DELETE')) {
        const id = mail[1];
        if (!/^letter-(garden-1|meadow-2|moonbed-3|friend-4|news-5)$/.test(id) && !delivered(id)) return json({ error: 'Unsupported request' }, 400);
        if (method === 'DELETE' && delivered(id) && !delivered(id).claimed) return json({ error: 'Open the gift before putting this letter away', code: 'GIFT_UNCLAIMED' }, 409);
        if (mail[2] && method === 'PUT') {
          if (mailbox[id] === 'deleted') return json({ error: 'Letter not found', code: 'LETTER_DELETED' }, 404);
          mailbox[id] = 'read'; saveMailbox(); return json({ letterId: id, read: true }, 200, 600);
        }
        if (!mail[2] && method === 'DELETE') {
          if (!mailbox[id]) return json({ error: 'Read this letter before deleting it', code: 'LETTER_UNREAD' }, 409);
          mailbox[id] = 'deleted'; saveMailbox(); return json({ success: true, letterId: id }, 200, 400);
        }
      }
      if (p === '/events' && method === 'POST') {
        const id = 'e' + (events.size + 1), now = new Date().toISOString();
        const event = { id, content: request.content, occurredAt: now, localDate: day(0), primaryGardenMood: request.primaryGardenMood,
          secondaryEmotions: [], emotionStatus: consent.aiProcessing ? 'RUNNING' : 'SKIPPED', memoryProcessingAllowed: consent.memoryEnabled, readyAt: Date.now() + 4000 };
        events.set(id, event);
        // Like lib/flower-quota.js: a third Event in a day is still saved, it just grows no flower.
        if (plantedToday >= 2) return json({ event, flower: null, emotion: { status: event.emotionStatus, labels: [] }, memoryJob: null,
          dailyFlowers: { limit: 2, planted: plantedToday, limitReached: true } }, 201, 900);
        const chosen = await eventFlowerSpecies(request.primaryGardenMood, event.localDate);
        if (!chosen) return json({ error: 'Unsupported Primary Garden Mood' }, 400);
        const flower = { id: 'f' + id, userId: uid, sourceEventId: id, name: chosen.name, speciesCode: chosen.speciesCode, mood: request.primaryGardenMood,
          img: chosen.img, meaning: chosen.meaning, createdAt: now, event: '', supportCount: 0, sourceEvent: { secondaryEmotions: [] } };
        ownFlowers.unshift(flower); plantedToday++;
        return json({ event, flower, emotion: { status: event.emotionStatus, labels: [] }, memoryJob: null, dailyFlowers: { limit: 2, planted: plantedToday, limitReached: false } }, 201, 900);
      }
      // Her reply (lib/event-reply.js, simplified). ?reply=off is a server from before it; ?follow=1 has yesterday's question waiting.
      const eventReply = p.match(/^\/events\/([^/]+)\/reply$/), zhReply = user.preferredLocale === 'zh-Hans';
      if (eventReply && method === 'POST') {
        const event = events.get(eventReply[1]);
        if (!event || new URLSearchParams(location.search).get('reply') === 'off') return json({ error: 'Event not found' }, 404);
        if (/不想活|自杀|kill myself/i.test(event.content)) return json({ eventId: event.id, source: 'SAFETY', text: '', low: true, concern: 'self_harm' }, 200, 300);
        const low = ['QUIET_BLOOM', 'FIRE_BLOOM', 'DRIFTING_BLOOM'].includes(event.primaryGardenMood), ai = consent.aiProcessing && event.content;
        // What the Event is about (lib/event-feelings.js, a few of its things): the same words as lib/event-reply-words.js.
        const about = [[/没拿到offer|rejected/i, '认真等过、准备过，结果却不是想要的，真的会很失落。先不用急着往前走，我陪你待一会儿。', "You prepared and you waited, and it wasn't the answer you wanted. That really hurts. No need to move on yet, I'll stay with you."],
          [/offer/i, '恭喜你拿到 offer！这个好消息，我第一个替你高兴。一路辛苦了，再接再厉呀。', "Congratulations on your offer! I get to be the first to be glad for you. It was a long way here. Onward, whenever you're ready.", true],
          [/考试.*紧张|nervous.*exam/i, '考试让心里怦怦的，是因为你在意。先和我一起慢慢呼一口气，我在这儿。', "An exam makes your heart beat fast because you care. Breathe out slowly with me. I'm right here."],
          [/气死|so mad/i, '小组的事最后压到你身上，换谁都会不舒服的。先不用懂事，我在这儿。', "The group's work landed on you, and that would sit badly with anyone. You don't have to be fine about it yet."],
          [/未来.*迷茫|lost/i, '以后的路还看不清，也没关系。今天先站在这里，我陪你看一会儿雾。', "You can't see the road ahead yet, and that's all right. Stand here today, and I'll watch the fog with you."]].find(([words]) => words.test(event.content));
        if (about) return json({ eventId: event.id, source: 'PRESET', text: about[zhReply ? 1 : 2], low: !about[3], joy: Boolean(about[3]), concern: null }, 200, 700);
        const text = zhReply ? (low ? ai ? '小组作业一个人做到半夜，换谁都会委屈的。先不用懂事，我在这儿陪你。' : '谢谢你愿意告诉我。低落的时候不用急着好起来，我在这儿。' : '真好呀。今天的花园，好像比平时暖一点。')
          : low ? ai ? 'Finishing the group work alone until midnight would hurt anyone. You don’t have to be fine about it yet. I’m here.' : 'Thank you for telling me. There’s no hurry to feel better. I’m right here.' : 'How lovely. The garden feels a touch warmer today.';
        return json({ eventId: event.id, source: ai ? 'AI' : 'PRESET', text, low, concern: null }, 200, ai ? 2500 : 300);
      }
      if (p === '/api/fairy/follow-up' && method === 'GET') return json({ followUp: !followAnswered && new URLSearchParams(location.search).get('follow') === '1'
        ? { eventId: 'yesterday', question: zhReply ? '昨天那份小组作业，今天心里还堵着吗？' : 'Is yesterday’s group work still sitting heavy today?' } : null });
      if (p.startsWith('/api/fairy/follow-up/') && method === 'POST') {
        followAnswered = true;
        const words = zhReply ? { BETTER: '真好。昨天的你，也很不容易。', SAME: '嗯，不用急。心情有它自己的步子。', HARD: '谢谢你告诉我。那今天，我们慢一点。' }
          : { BETTER: 'I’m glad. Yesterday’s you did well to get here.', SAME: 'Mm, no hurry. Feelings walk at their own pace.', HARD: 'Thank you for telling me. Then let’s go slowly today.' };
        return json({ answer: request.answer, text: words[request.answer] ?? null }, 200, 300);
      }
      if (p === '/api/fairy/tea/recipes') {
        const had = lambs.recipes ??= new URLSearchParams(location.search).get('recipes') === 'some' ? ['black-tea', 'milk-tea', 'latte', 'iced-orange-juice', 'strawberry-milk', 'mint-lemonade'] : [];
        if (method === 'POST') for (const id of request.recipes) if (!had.includes(id)) had.push(id);
        return json({ recipes: [...had] }, 200, 150);
      }
      // ?teas=3 is a day whose teas are used up.
      lambs.teas ??= Number(new URLSearchParams(location.search).get('teas')) || 0;
      if (p === '/api/fairy/tea' && method === 'GET') return json({ drinks: [], steps: [], session: null, todayCount: lambs.teas, dailyLimit: 3, nextAvailableAt: lambs.teas >= 3 ? new Date(new Date().setHours(24, 0, 0, 0)).toISOString() : null, waitReason: null }, 200, 150);
      if (p === '/api/fairy/tea' && method === 'POST' && (lambs.teas ?? 0) >= 3) return json({ error: 'The fairy is resting', code: 'TEA_DAILY_LIMIT' }, 429, 200);
      if (p === '/api/fairy/tea' && method === 'POST' && (lambs.brew = request.drink)) return json({ session: { id: 'localtea0001', drink: request.drink, status: 'STARTED', finishAfter: new Date(Date.now() + 8000).toISOString() } }, 201, 200);
      if (p === '/api/fairy/tea/localtea0001/finish' && method === 'POST' && (lambs.done.tea = 1) && (lambs.teas = (lambs.teas ?? 0) + 1)) return json({ awarded: lambs.brew === 'dark-brew' ? -1 : 3, levelUp: null, repeated: false, today: { count: lambs.teas, limit: 3 } }, 200, 200);
      const eventRead = p.match(/^\/events\/(.+)$/);
      // Like DELETE /events/:eventId: the Event goes, and its flower with it (the daily count stays).
      if (eventRead && method === 'DELETE') {
        if (!events.delete(eventRead[1])) return json({ error: 'Event not found' }, 404);
        const index = ownFlowers.findIndex(flower => flower.sourceEventId === eventRead[1]);
        if (index >= 0) ownFlowers.splice(index, 1);
        return json({ success: true }, 200, 300);
      }
      if (eventRead && events.has(eventRead[1])) {
        const event = events.get(eventRead[1]);
        if (event.emotionStatus === 'RUNNING' && Date.now() >= event.readyAt) {
          event.emotionStatus = 'SUCCESS';
          event.secondaryEmotions = /[\u4e00-\u9fff]/.test(event.content) ? EMOTIONS.zh : EMOTIONS.en;
          ownFlowers.forEach(flower => { if (flower.sourceEventId === event.id) flower.sourceEvent = { secondaryEmotions: event.secondaryEmotions }; });
        }
        return json(event);
      }
      if (p === `/users/${uid}/ai-consent` && method === 'PUT') {
        consent = { ...consent, aiProcessing: !!request.aiProcessing, personalization: !!request.personalization, memoryEnabled: !!request.memoryEnabled, updatedAt: new Date().toISOString() };
        return json(consent);
      }
      if (p === `/users/${uid}/profile` && method === 'PUT') { user.preferredLocale = request.preferredLocale; return json({ user }); }
      const journalEdit = p.match(new RegExp(`^/users/${uid}/journals/([^/]+)$`));
      if (journalEdit && method === 'PUT') {
        const entry = journals.find(item => item.journal.id === journalEdit[1]);
        if (!entry) return json({ error: 'Journal not found' }, 404);
        entry.journal.content = String(request.content || '').trim();
        return json({ id: entry.journal.id, content: entry.journal.content });
      }
      // Planting is written once, like lib/flower-placement.js: another spot is refused.
      const placement = p.match(new RegExp(`^/users/${uid}/flowers/([^/]+)/placement$`));
      if (placement && method === 'POST') {
        const flower = ownFlowers.find(item => item.id === placement[1]);
        if (!flower) return json({ error: 'Flower not found' }, 404);
        if (flower.worldX != null && (flower.worldX !== request.worldX || flower.worldY !== request.worldY)) {
          return json({ error: 'This flower is already planted. Its spot can’t change.', code: 'PLACEMENT_LOCKED' }, 409);
        }
        const created = flower.worldX == null;
        Object.assign(flower, { worldX: request.worldX, worldY: request.worldY, regionId: request.landId });
        return json({ flowerId: flower.id, worldX: flower.worldX, worldY: flower.worldY, landId: flower.regionId, placedAt: new Date().toISOString() }, created ? 201 : 200, 500);
      }
      const ownFlower = p.match(new RegExp(`^/users/${uid}/flowers/([^/]+)$`));
      if (ownFlower && method === 'DELETE') {
        const index = ownFlowers.findIndex(item => item.id === ownFlower[1]);
        if (index < 0) return json({ error: 'Flower not found' }, 404);
        const [deletedFlower] = ownFlowers.splice(index, 1);
        return json({ success: true, message: 'Flower deleted successfully', deletedFlower }, 200, 500);
      }
      if (ownFlower && method === 'GET') {
        const flower = ownFlowers.find(item => item.id === ownFlower[1]);
        return flower ? json({ ...flower, messages: [{ id: 'msg1', author: 'Mira', authorUserId: 'friend-mira', text: 'This one is lovely.' }, { id: 'msg2', author: 'Jun', authorUserId: 'friend-jun', text: 'Thinking of you.' }], supportState: { isOwner: true, canSupport: false, supportedToday: false } }) : json({ error: 'Flower not found' }, 404);
      }
      // The pets' outfit and feeding (before the catch-all below answers every other write).
      const dressing = p.match(/^\/api\/fairy\/pets\/([a-z]+)\/(outfit|feed)$/);
      if (dressing && dressing[2] === 'outfit' && method === 'PUT') {
        const outfit = { hat: request.hat ?? null, collar: request.collar ?? null, pendant: request.pendant ?? null };
        // A holiday piece (lib/garden-pets.js HOLIDAY_WEAR): once its letter is opened, worn alone.
        const holiday = petHoliday.find(([pet, slot, id]) => pet === dressing[1] && outfit[slot] === id)?.slice(1);
        if (holiday) {
          if (!mailbox[`gift:mail-holiday-${petHoliday.find(([pet, , id]) => pet === dressing[1] && id === holiday[1])[3]}-2026`]) return json({ error: 'ACCESSORY_LOCKED' }, 409);
          petOutfits[dressing[1]] = { hat: null, collar: null, pendant: null, [holiday[0]]: holiday[1] };
          return json({ outfit: petOutfits[dressing[1]] }, 200, 250);
        }
        for (const slot of ['hat', 'collar', 'pendant']) {
          const piece = petPieces.find(([id]) => id === outfit[slot]);
          if (outfit[slot] && (!piece || piece[1] !== slot)) return json({ error: 'UNKNOWN_ACCESSORY' }, 400);
          // The Maltese wears only its own pieces, light and Noble (lib/garden-pets.js PET_OWN_PIECES).
          if (outfit[slot] && dressing[1] === 'maltese' && !({ hat: ['flower-sprig', 'golden-circlet'], collar: ['petal-capelet', 'midnight-cape'], pendant: ['crystal-drop', 'crystal-spire'] })[slot].includes(outfit[slot])) return json({ error: 'UNKNOWN_ACCESSORY' }, 400);
          if (outfit[slot] && !petOpened.has(outfit[slot])) return json({ error: 'ACCESSORY_LOCKED' }, 409);
        }
        petOutfits[dressing[1]] = outfit;
        return json({ outfit }, 200, 250);
      }
      if (dressing && dressing[2] === 'feed' && method === 'POST') {
        const food = petFoods.find(([id]) => id === request.foodId);
        if (!food) return json({ error: 'Unknown food' }, 400);
        if (!food[3]) return json({ error: 'NO_FOOD' }, 409);
        food[3] -= 1;
        return json({ foodId: food[0], count: food[3] }, 200, 250);
      }
      if (p === '/api/onboarding' && method === 'GET') { saveTour(); return json(tourView(), 200, 150); }
      if (p === '/api/onboarding' && method === 'PATCH') {
        if (tour.status !== 'completed') {
          if (request.fairyName !== undefined) {
            if (!String(request.fairyName).trim()) return json({ error: 'Give your fairy a name.', code: 'FAIRY_NAME_REQUIRED' }, 400);
            fairyName = String(request.fairyName).trim(); tour.fairyNamed = true;
          }
          if (request.firstEventId) tour.firstEventId = request.firstEventId;
          if (request.firstFlowerId) tour.firstFlowerId = request.firstFlowerId;
          if (request.flowerPlanted) tour.flowerPlanted = true;
          if (request.step && TOUR_ORDER.indexOf(request.step) > TOUR_ORDER.indexOf(tour.step)) tour.step = request.step;
          if (request.complete) tour = { ...tour, status: 'completed', step: 'done' };
          saveTour();
        }
        return json(tourView(), 200, 150);
      }
      // Feedback and the team-only Staff page (lib/app-feedback.js). The preview account is staff unless
      // sessionStorage 'petalpal-preview-staff' is 'off', so both views can be checked.
      const staffOn = (() => { try { return sessionStorage.getItem('petalpal-preview-staff') !== 'off'; } catch { return true; } })();
      if (p === '/feedback' && method === 'POST') {
        const item = { id: `fbpreview${String(staffFeedback.length + 1).padStart(4, '0')}`, kind: String(request.category).toUpperCase(), subject: request.subject || null,
          message: request.message, replyEmail: request.email || null, route: request.route || null, appVersion: request.clientVersion || null,
          platform: request.platform || null, status: 'NEW', staffNote: null, createdAt: new Date().toISOString(), reviewedAt: null,
          user: { name: user.name, accountId: user.accountId } };
        staffFeedback.unshift(item);
        return json({ id: item.id, receivedAt: item.createdAt }, 201, 400);
      }
      if (p.startsWith('/moderation/') && !staffOn) return json({ error: 'Moderator access required' }, 403);
      if (p === '/moderation/me') return json({ staff: true });
      if (p === '/moderation/feedback') {
        const status = url.searchParams.get('status');
        const counts = { NEW: 0, READ: 0, DONE: 0 }; staffFeedback.forEach(item => { counts[item.status] += 1; });
        return json({ items: staffFeedback.filter(item => !status || item.status === status), counts, nextBefore: null, letters: staffLetters });
      }
      const staffLetter = p.match(/^\/moderation\/feedback\/([^/]+)\/letter$/);
      if (staffLetter && method === 'POST') {
        if (!staffFeedback.some(row => row.id === staffLetter[1])) return json({ error: 'Feedback not found', code: 'NOT_FOUND' }, 404);
        if (staffLetters[staffLetter[1]]) return json({ error: 'A letter about this feedback was already sent', code: 'ALREADY_SENT' }, 409);
        staffLetters[staffLetter[1]] = { template: request.template, claimed: false };
        return json({ letterId: `mail-staff-${staffLetter[1]}`, sent: true }, 200, 600);
      }
      const feedbackItem = p.match(/^\/moderation\/feedback\/([^/]+)$/);
      if (feedbackItem && method === 'POST') {
        const item = staffFeedback.find(row => row.id === feedbackItem[1]);
        if (!item) return json({ error: 'Feedback not found' }, 404);
        Object.assign(item, request, request.status ? { reviewedAt: request.status === 'NEW' ? null : new Date().toISOString() } : {});
        return json({ success: true });
      }
      if (p === '/moderation/reports') return json(staffReports);
      const reportAction = p.match(/^\/moderation\/reports\/([^/]+)$/);
      if (reportAction && method === 'POST') { staffReports = staffReports.filter(report => report.id !== reportAction[1]); return json({ success: true }); }
      if (p === '/billing/sync' && method === 'POST') { vip = 'LIFETIME'; return json(billing()); }
      if (method !== 'GET') return json({ ok: true });
      if (p === '/billing/me') return json(billing());
      if (p === '/billing/plans') return json({ entitlementId: 'vip', plans: [
        { plan: 'MONTHLY', productId: 'petalpal_vip_monthly', referencePriceUsd: 3, period: 'P1M', available: true, endsAt: null },
        { plan: 'LIFETIME', productId: 'petalpal_vip_lifetime', referencePriceUsd: 10, period: null, available: true, endsAt: new Date(Date.now() + 90 * 86400000).toISOString() }] });
      if (p === '/session') return json({ user, garden: { owner: { id: uid } }, fairyState: { onboardingStep: 'COMPLETED', onboardingCompleted: true, unlockedFeatures: [] }, todayCheckIn: null, hasCheckedInToday: false, dailyGrowLimitEnabled: true });
      if (p === '/api/flowers/today') return json({ localDate: day(0), limit: 2, planted: plantedToday, remaining: Math.max(0, 2 - plantedToday) });
      if (p === '/ai/disclosure') return json({ version: 'ai-2026-10-15', features: [{ feature: 'Event emotion labels', processor: 'Cloudflare Workers AI', configured: true }],
        explanation: 'AI Processing permits sending Event text and selected mood for emotion suggestions.', retention: 'Processing may occur outside your country.' });
      if (p === `/users/${uid}/garden`) return json({ owner: { id: uid }, flowers: ownFlowers, visitRecords: [
        { id: 'v3', visitorId: friend, visitorName: 'Friend Preview', visitorAvatar: '🌼', action: 'message', createdAt: new Date(Date.now() - 20 * 60e3).toISOString() },
        { id: 'v2', visitorId: friend, visitorName: 'Friend Preview', visitorAvatar: '🌼', action: 'support', createdAt: new Date(Date.now() - 22 * 60e3).toISOString() },
        { id: 'v1', visitorId: friend, visitorName: 'Friend Preview', visitorAvatar: '🌼', action: 'started visiting your garden', createdAt: new Date(Date.now() - 25 * 60e3).toISOString() },
        { id: 'v0', visitorId: friend, visitorName: 'Friend Preview', visitorAvatar: '🌼', action: 'started visiting your garden', createdAt: new Date(Date.now() - 26 * 3600e3).toISOString() }] });
      if (p === `/users/${uid}/journals`) return json({ journals, nextCursor: null });
      if (p === `/users/${uid}/friends`) return json(blocked ? [] : [{ id: friend, name: 'Friend Preview', avatar: '🌼', allowGardenVisits: true, online: true, avatarFrame: 'goat-2027' }]);
      if (p === `/friends/requests/${uid}`) return json({ incoming: incomingRequests, outgoing: outgoingRequests });
      if (p === '/users/search') { const q = (url.searchParams.get('name') || '').toLowerCase().replace(/^@/, '');
        return json(people.filter(person => `${person.name} ${person.accountId}`.toLowerCase().includes(q)), 200, 400); }
      if (p === '/users/me/blocks') return json({ users: blocked ? [{ id: friend, name: 'Friend Preview', avatar: '🌼', accountId: 'PP12345678' }] : [], nextCursor: null });
      if (p === `/users/${uid}/ai-consent`) return json(consent);
      if (p === '/api/fairy/runtime') return json({ currentState: 'IDLE', nextTransitionAt: null, gardenSchedule: true, moments: { unread: momentsUnread }, fairy: { id: 'local-fairy', type: 'BLOOM', name: fairyName } });
      if (p === '/api/fairies') return json({ fairies: [{ id: 'local-fairy', type: 'BLOOM', name: fairyName, isActive: true }], activeFairyId: 'local-fairy' });
      if (p === '/api/fairy/moments') { momentsUnread = false; return json({ fairy: { id: 'local-fairy', type: 'BLOOM', name: fairyName, avatar: null, cover: null }, locale: 'en', nextBefore: null,
        posts: [{ id: 'mo2', postedAt: ago(0), state: 'TEA_TIME', location: 'TEA_TIME', mood: null, photoKey: 'TEA_TIME/3', caption: 'Tea in the sun this morning.', liked: false },
          { id: 'mo1', postedAt: ago(2), state: 'IN_TREEHOUSE', location: 'IN_TREEHOUSE', mood: null, photoKey: null, caption: 'I found a tiny blue feather.', liked: false }] }); }
      // Calendar marks and the keepsake book: today's keepsake appears once the check-in has run.
      if (p === '/api/fairy/check-ins') {
        const teacup = { id: 'acorn-teacup', rarity: 'COMMON', name: 'Acorn Teacup', reason: 'DAILY' };
        const days = [3, 2, 1].map(n => ({ localDate: day(n), streak: 4 - n, graceUsed: false, points: 2, keepsakes: [{ id: n === 2 ? 'dewdrop' : 'crocus-brooch', rarity: 'COMMON', name: 'Keepsake', reason: 'DAILY' }] }));
        if (checkedInToday) days.push({ localDate: day(0), streak: 4, graceUsed: false, points: 2, keepsakes: [teacup] });
        return json({ locale: 'en', month: day(0).slice(0, 7), today: day(0), days, petalCards: [] });
      }
      if (p === '/api/fairy/keepsakes') {
        const ids = ['acorn-teacup', 'crocus-brooch', 'dewdrop', 'blossom-bell', 'crystal-lantern', 'firefly-bottle', 'flower-key', 'four-leaf-clover', 'garden-coin', 'moonlight-shell', 'star-candy-jar', 'wisteria-music-box'];
        const owned = new Set(['crocus-brooch', 'dewdrop', ...(checkedInToday ? ['acorn-teacup'] : [])]);
        const keepsakes = ids.map(id => ({ id, rarity: id === 'star-candy-jar' ? 'RARE' : 'COMMON', name: id.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' '),
          note: 'I saved this one for you.', owned: owned.has(id), count: owned.has(id) ? 1 : 0, firstLocalDate: owned.has(id) ? day(0) : null }));
        return json({ locale: 'en', owned: owned.size, received: owned.size, total: ids.length, keepsakes });
      }
      if (p === '/api/fairy/closeness') return json({ locale: 'en', localDate, level: bondLevel, title: 'New friends', total: 30, pointsIntoLevel: 10, pointsForNextLevel: 40,
        nextTitle: { level: 3, title: 'Close friends' }, maxed: false, greeting: 'Hello again!', daysTogether: 5, today: [],
        checkIn: { checkedInToday, streak: checkedInToday ? 4 : 3, cycleDay: checkedInToday ? 4 : 3, graceAvailable: true, checkInsToStreakReward: 4 }, monthly: null,
        collection: { owned: 1, received: 1, total: 20 }, unlocks: [] });
      // The Garden pets (lib/garden-pets.js): a Bond level that has opened every hat, two capes
      // and four pendants, so locks, both puppy sets and the cape-hides-the-pendant rule can be tried.
      if (p === '/api/fairy/pets') return json({ locale: user.preferredLocale, level: 17, foods: petFoods.map(([id, en, zh, count]) => ({ id, name: user.preferredLocale === 'zh-Hans' ? zh : en, count })),
        // (The holiday piece a dog wears is told in holidayWorn, never here.)
        outfits: Object.fromEntries(['puppy', 'hedgehog', 'butterfly', 'rabbit', 'bluebird', 'maltese'].map(id => [id,
          !petOutfits[id] || Object.values(petOutfits[id]).some(piece => petHoliday.some(item => item[2] === piece)) ? { hat: null, collar: null, pendant: null } : petOutfits[id]])),
        holidayPieces: Object.fromEntries(['puppy', 'maltese'].map(pet => [pet, petHoliday.filter(item => item[0] === pet && mailbox[`gift:mail-holiday-${item[3]}-2026`]).map(([, row, id, , name]) => ({ id, row, name }))])),
        holidayWorn: Object.fromEntries(['puppy', 'maltese'].map(pet => [pet, petHoliday.find(([own, row, id]) => own === pet && petOutfits[pet]?.[row] === id)?.[2] ?? null])),
        // As the server (lib/garden-pets.js unlockedPetPieces): each pet's six pieces open one per level from Lv 4; a fixed sample here.
        accessories: petPieces.map(([id, row, en, zh]) => { const own = ['flower-sprig', 'golden-circlet', 'crystal-drop', 'crystal-spire', 'petal-capelet', 'midnight-cape'].includes(id);
          const noble = ['starlit-plume-cap', 'midnight-hood', 'golden-circlet', 'voyager-goggles', 'laurel-crown', 'star-capelet', 'midnight-cape', 'gilded-wing-collar', 'star-mantle',
            'compass-star', 'crescent-crystal', 'gilded-tome', 'noble-lantern', 'hourglass', 'crystal-spire', 'gilded-feather'].includes(id);
          return { id, row, collection: noble ? 'noble' : 'light', name: user.preferredLocale === 'zh-Hans' ? zh : en, unlocked: own, unlockedAtLevel: own ? 4 : null }; }),
        petPieces: { puppy: { 'flower-sprig': 4, 'golden-circlet': 9, 'crystal-drop': 5, 'crystal-spire': 11, 'petal-capelet': 14, 'midnight-cape': null },
          maltese: { 'flower-sprig': 7, 'golden-circlet': null, 'crystal-drop': 6, 'crystal-spire': 13, 'petal-capelet': 10, 'midnight-cape': 15 } },
        // The level each piece opens at (lib/garden-pets.js pieceLevels), so a locked one can say when.
        pieceLevels: { puppy: { 'flower-sprig': 4, 'golden-circlet': 9, 'crystal-drop': 5, 'crystal-spire': 11, 'petal-capelet': 14, 'midnight-cape': 12 },
          maltese: { 'flower-sprig': 7, 'golden-circlet': 8, 'crystal-drop': 6, 'crystal-spire': 13, 'petal-capelet': 10, 'midnight-cape': 15 } },
        petNames: Object.fromEntries(['puppy', 'maltese'].map(id => [id, petNames[id] || { name: null, nextRenameAt: null }])) });
      // Before the draw the preview owner counts as a deeper-reading owner with no Event this week (the write-an-Event hint).
      if (p === '/api/petal-cards/today') return json({ locale: preferredLocale, localDate, deckSize: url.searchParams.get('deck') === 'full' ? 78 : 69, back: 'lilac', topics: petalTopics, drawn: petalDrawn,
        ...(petalDrawn ? {} : { writeEventHint: true }) });
      if (p === `/users/${friend}/garden-access`) return json({ canVisit: true });
      if (p === `/users/${friend}/garden`) return json({ owner: { id: friend }, flowers: [friendFlower] });
      if (p === `/users/${friend}/flowers/ff1`) return json(friendFlower);
      if (p === '/ai/reports') return json({ reports, nextCursor: null });
      const reflection = p.match(/^\/ai\/reports\/(weekly|monthly)\/(.+)$/); if (reflection) return json(detail(reflection[2]));
      console.warn('[Preview API] Unhandled route:', method, p);
      return json({ error: 'Not available in the local preview' }, 403);
    }
    // Anything else would leave this computer: refuse it.
    throw new TypeError('Network requests outside the local preview are disabled');
  };
  window.__petalpal_preview = {
    getAvatars: () => avatarCollection(),
    resetAvatars: () => { try { sessionStorage.removeItem(AVATARS_KEY); } catch {} location.reload(); },
  };
  document.addEventListener('DOMContentLoaded', () => {
    const notice = document.createElement('aside');
    notice.setAttribute('role', 'note');
    notice.textContent = 'LOCAL PREVIEW · preview@example.invalid / preview-only · fake data, nothing is sent anywhere';
    notice.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#fff4cfcc;color:#352b11;padding:3px;text-align:center;font:11px sans-serif;pointer-events:none';
    document.body.append(notice);
  }, { once: true });
})();
