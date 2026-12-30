// What an Event is about and how strongly it was felt, read from its own words, so the Fairy answers that thing and not
// just the mood that was picked (owner, 2026-12-29). Words only: no model, nothing stored. The wrong thing said warmly is
// worse than a plain line, so a clause must clearly say it, and where two readings are possible nothing is guessed.
const LOW = new Set(["QUIET_BLOOM", "FIRE_BLOOM", "DRIFTING_BLOOM"]);
// Not yet, not so, or only wished for: in the same clause, no news.
const NOT_SO = /没|未|无缘|不(?!知不觉|敢相信)|别|拒|落榜|落选|失败|失手|贷款|优惠|折扣|可惜|遗憾|如果|要是|假如|希望|想要|梦想|祈祷|但愿|等(?:着|待|一个|个|通知|结果)|差一?点|去年|前年|明年|下个?月|万一|是否|能否|会不会|[吗嘛么][?？]?$|[?？]$|\b(?:not|never|no|if|hope|hoping|wish|wishing|want|waiting|almost|nearly|rejected|declined|without|until|except|loan|mortgage|special offer|discount|unless|would|could|might|may|whether|dream(?:ing|ed|t)?|last year|years ago|next (?:week|month|year))\b|n['’]t\b/iu;
// Said afterwards, it takes the news back.
const TAKEN_BACK = /撤回|取消|作废|被拒|拒绝|泡汤|没了|分手|离婚|去世|离世|流产|难过|伤心|崩溃|失望|想哭|焦虑|难受|嫉妒|羡慕|压力|落榜|只有我|就我|又怎样|又如何|没意思|\b(?:rescind\w*|withdr[ae]wn?|cancel\w*|revoked|fell through|broke up|divorce\w*|passed away|died|miscarr\w*|sad|heartbroken|devastated|disappointed|anxious|jealous|except me|turned (?:it|them|me) down)\b/iu;
// Someone else's news is not the author's to be congratulated on: only their gladness about it is answered. "I got the
// job, he was so glad" is still the author's own.
const SOMEONE = /朋友|学长|学姐|老师|有人|明星|偶像|邻居|孩子|儿子|女儿|男友|女友|前任|同学|室友|同事|闺蜜|对象|老公|老婆|哥|姐|弟|妹|爸|妈|他|她|别人|大家|人家|\b(?:friends?|roommate|classmate|colleague|boyfriend|girlfriend|husband|wife|ex|brother|sister|mom|mum|dad|cousin|everyone|everybody|he|she|they|his|her|their)\b/iu;
const MINE = /我(?:们)?(?:终于|真的|今天|也|居然|竟然|已经|刚|都)*(?:被|考|拿|收|升|过|找|毕业|得|获|答应|结婚|订婚|在一起)|[向跟和]我(?:求婚|表白|在一起)|\b(?:I|we)(?:['’]ve| have)? (?:finally |just |really |both )?(?:got|passed|was|won|received|landed|accepted|graduated|aced|did|said)\b/iu;
const SELF = /我|\b(?:I|we|my|our)\b/iu; // a birthday or a wedding is congratulated only when it is the author's
const PERSONAL = new Set(["BIRTHDAY", "MARRIED", "TOGETHER"]);
const GLAD = /开心|高兴|幸福|激动|骄傲|太好了|\b(?:happy|glad|proud|thrilled|excited)\b/iu;
const NEWS = Object.freeze([
  ["BIRTHDAY", /我的?生日|今天生日|我(?:今天|终于)?过生日|祝我.{0,4}生日快乐|\bmy (?:\d+\w* )?birthday\b(?! is (?:in|on|next|coming))/iu],
  ["MARRIED", /求婚|订婚了?|结婚了(?!.{0,3}年)|领证了?|\b(?:got engaged|we(?:'|’)re engaged|got married|proposed)\b/iu],
  ["TOGETHER", /在一起了|表白成功|脱单|答应(?:做我|和我在一起)/iu],
  ["ADMITTED", /录取了?|考上了?|上岸|保研|\b(?:got in|got into (?:[\w-]+ ){0,4}(?:school|university|college|program(?:me)?|phd|master['’]?s|ubc|uoft|mcgill|waterloo|sfu)|(?:was|got|been) accepted|accepted (?:to|into|by))\b/iu],
  ["GRADUATED", /毕业了|\bgraduated\b/iu],
  ["PRIZE", /奖学金|获奖|得奖|拿了?.{0,4}奖|第一名|\b(?:scholarship|won (?:the|a|an|first))\b/iu],
  ["INTERVIEW", /面试.{0,4}(?:过了|通过)|\bpassed (?:my|the|all) (?:[\w-]+ ){0,2}interviews?\b/iu],
  ["EXAM", /考过了|过了(?:考试|答辩|四级|六级|雅思|托福)|(?:考试|答辩|四级|六级|雅思|托福|驾照|科目[一二三四]).{0,6}(?:过了|通过)|(?:考|试卷|成绩|作业).{0,6}满分|\b(?:passed (?:my|the|all) (?:[\w-]+ ){0,4}(?:exams?|tests?|finals?|midterms?|class(?:es)?|courses?|ielts|toefl)|aced|straight a(?:'|’)?s)\b/iu],
  ["OFFER", /(?:拿到|收到|收获|拿了|来了|有了?|终于).{0,14}offer|offer.{0,6}(?:到手|来了|拿到|到了)|\b(?:got|received|landed|accepted) (?:an?|the|my|their) (?:[\w-]+ ){0,4}offer(?! (?:interview|application|posting|fair))\b|\bjob offer\b/iu],
  ["PROMOTED", /升职|加薪|转正|\b(?:(?:got|was|been) promoted|got a raise)\b/iu],
  ["JOB", /被?录用|找到(?:了)?.{0,6}(?:工作|实习)|(?:拿到|收到).{0,10}(?:实习|工作)|\b(?:(?:got|landed|accepted) (?:an?|the|my) (?:[\w-]+ ){0,4}(?:job|internship|co-?op)(?! (?:interview|application|posting|fair))|(?:got|was|been) hired)\b/iu],
  ["DONE", /终于.{0,12}(?:做完|写完|完成|搞定|做到|学会|成功|交了)|我.{0,10}(?:上线|上架)了|成功了|做到了|\b(?:finally (?:finished|done|did it|made it|completed)|i did it|we did it|(?:shipped|launched) (?:my|our) (?:[\w-]+ ){0,2}(?:app|game|project|product|website|site|feature))\b/iu],
  ["JOY", /太开心|超(?:级)?开心|好开心|开心死|开心到|开心得|特别开心|太幸福|好幸福|超幸福|太激动|好激动|太棒了|最开心|最幸福|笑得停不下来|\b(?:so (?:so )?happy|happiest|over the moon|thrilled|overjoyed|ecstatic|can(?:'|’)?t stop smiling|best day (?:ever|of my life))\b/iu]
]);
// "can't stop smiling" and "不敢相信" are joy, not a no.
const plain = clause => clause.replace(/can(?:'|’)?t (?:stop smiling|believe(?: it)?)|停不下来|不敢相信|没想到|不得了|忍不住/giu, match => (/smiling/i.test(match) ? "so happy" : ""));

/** The good news an Event tells, by the thing itself (OFFER, EXAM ...), FOR_OTHERS, or JOY; null for anything else. */
export function goodNews(content, mood) {
  if (typeof content !== "string" || !content.trim() || LOW.has(mood)) return null;
  const clauses = content.slice(0, 2000).split(/(?<=[?？])|[，,。.!！；;~～…\n]+|(?:但是|可是|不过|\bbut\b|\bhowever\b)/iu).map(clause => plain(clause ?? "").trim()).filter(Boolean);
  const glad = clauses.some(clause => GLAD.test(clause) && !NOT_SO.test(clause));
  let found = null;
  clauses.forEach((clause, at) => {
    if (NOT_SO.test(clause)) return;
    const [kind] = NEWS.find(([, words]) => words.test(clause)) ?? [];
    if (!kind || (PERSONAL.has(kind) && !SELF.test(clause) && !/今天生日/.test(clause))) return;
    const told = kind === "JOY" || MINE.test(clause) || !SOMEONE.test(clause) ? kind : glad ? "FOR_OTHERS" : null;
    if (told && (!found || (["JOY", "FOR_OTHERS"].includes(found.kind) && !["JOY", "FOR_OTHERS"].includes(told)))) found = { kind: told, at };
  });
  if (!found || clauses.slice(found.at).some(clause => TAKEN_BACK.test(clause))) return null;
  return found.kind;
}

// Heavy moments. Something that happened is heavy whatever mood was picked; a feeling must be said.
const HAPPENED = Object.freeze([
  ["LOSS", /去世|离世|过世|\b(?:passed away|funeral)\b/iu],
  ["BREAKUP", /分手|\bbroke up\b/iu],
  ["REJECTED", /被.{0,6}拒|拒信|落选|落榜|(?<!还)没(?:有)?(?:能)?(?:拿到|等到|收到).{0,10}(?:offer|录取|实习|工作)(?!邮件|消息|群|安排)|\b(?:rejected|rejection|didn['’]?t get (?:the|an|any|my|that) (?:[\w-]+ ){0,3}(?:job|offer|internship|co-?op)|didn['’]?t get in|was not accepted)\b/iu],
  ["FAILED", /考砸|挂科|不及格|没考好|没考过|(?:考试|面试|答辩|雅思|托福|驾照).{0,4}没(?:有)?(?:通过|过)|\b(?:failed (?:my|the|an?) (?:[\w-]+ ){0,3}(?:exam|test|midterm|final|course|class|interview|quiz)|didn['’]?t pass)\b/iu],
  ["FIGHT", /吵架|吵了一架|大吵|\b(?:got into (?:a fight|an argument)|had (?:a|an|another) (?:big |huge |bad )?(?:fight|argument)|fought with)\b/iu]
]);
const FELT = Object.freeze([
  ["ANGRY", /气死|(?<![天空])生气(?!勃勃)|好气(?!温|候|派|氛|色|质|味)|气得|气炸|气哭|太气人|火大|恼火|愤怒|烦死|凭什么|\b(?:angry|furious|pissed|so mad|mad at|fed up|outraged|infuriat\w*)\b/iu],
  ["ANXIOUS", /(?<!时间|气氛|关系|局势|日程|手头|资金)(?:很|有点|太|特别)?紧张(?!气氛|关系)|焦虑|忐忑|心慌|好慌|慌死|很慌|担心|害怕|坐立不安|压力(?:好|很|太|特别)?大|\b(?:nervous|anxious|worried|stressed|scared|freaking out|butterflies in my)\b/iu],
  ["LOST", /迷茫|迷失|没有?方向|看不到(?:未来|方向)|不知道(?:以后|未来|接下来|将来|自己|该|到底|要)*(?:怎么办|怎么走|何去何从|想要什么|做什么好|能做什么)|\b(?:(?:feel(?:ing)?|felt|so|completely) lost|directionless|(?:don['’]?t|no idea) (?:know )?what (?:to do with my life|i want|i['’]m doing))\b/iu],
  ["SAD", /难过|伤心|崩溃|委屈|想哭|心碎|失落|孤单|孤独|难受|想家|(?<!感动|开心|笑|高兴)(?:得|到)?哭了|\b(?:sad|heartbroken|crying|cried|devastated|lonely|miserable|homesick)\b/iu]
]);
// School or class is about to start again: only what is still ahead, never a day that is over or called off.
const SCHOOL_AGAIN = /(?:要|得|快|又|马上|明天|后天|下周|不想).{0,5}(?:上学|开学|返校|上课|去学校)|(?:开学|返校)(?:了|倒计时|焦虑|综合症)|\b(?:back to school|school (?:starts|is starting|tomorrow)|class(?:es)? (?:start|tomorrow)|want to go (?:back )?to (?:school|class))\b/iu;
// Looking for work: theirs only, never a friend's search.
const JOB_HUNT = /找工作|找实习|求职|投(?:了|的)?.{0,6}简历|简历.{0,6}(?:石沉大海|没回音|没人回|没有回音)|\b(?:job (?:search|hunt\w*)|(?:looking|applying) for (?:an? |my )?(?:[\w-]+ )?(?:jobs?|internships?|co-?ops?))\b/iu;
const NO_SCHOOL = /(?:不用|不必|没有|没法|不能|不要)(?:再)?(?:去)?(?:上学|上课|开学|返校)|\bno (?:school|class)\b/iu;
const SIGH = /唉(?!声)|哎(?!呀|哟|呦)|不想(?:去)?(?:上学|开学|返校|上课)|\b(?:ugh|sigh|(?:don['’]?t|do not) want to)\b/iu;
// What the feeling is about, named back only when the Event speaks of exactly one of these.
const ABOUT = Object.freeze({
  EXAM: /考试|期末|期中|四级|六级|雅思|托福|驾照|科目[一二三四]|\b(?:exams?|midterms?|finals?|quiz|driving test)\b/iu,
  INTERVIEW: /面试|\binterviews?\b/iu,
  TALK: /演讲|上台|答辩|汇报|展示|\b(?:presentations?|presenting|speech|defen[cs]e)\b/iu,
  RESULT: /等.{0,8}(?:结果|通知|offer|消息)|出(?:分|结果|成绩)|\bwaiting (?:for|to hear)\b/iu,
  DEADLINE: /ddl|deadline|截止|赶.{0,4}(?:作业|论文|报告)|(?:作业|论文).{0,6}(?:没写|写不完|来不及)|\bdue (?:today|tonight|tomorrow)\b/iu,
  TEAM: /小组作业|队友|组员|小组.{0,6}(?:一个人|没人)|\b(?:group (?:project|work)|teammates?)\b/iu,
  WORK: /老板|领导|加班|上司|客户|\b(?:my boss|manager|overtime|coworkers?)\b/iu,
  HOME: /想家|\bhomesick\b/iu,
  FUTURE: /未来|以后|将来|前途|人生|\b(?:future|my life)\b/iu,
  SCHOOL: SCHOOL_AGAIN,
  JOBHUNT: JOB_HUNT,
  CAREER: /专业|职业|转行|\b(?:career|major)\b/iu
});
const TOPICS = Object.freeze({ ANXIOUS: ["EXAM", "INTERVIEW", "TALK", "RESULT", "DEADLINE", "SCHOOL", "JOBHUNT"], ANGRY: ["TEAM", "WORK", "JOBHUNT"], SAD: ["TEAM", "HOME", "SCHOOL", "JOBHUNT"], LOST: ["FUTURE", "CAREER", "JOBHUNT"] });
const MOOD_FEELING = Object.freeze({ QUIET_BLOOM: "SAD", FIRE_BLOOM: "ANGRY", DRIFTING_BLOOM: "LOST" });
const DENIED = /(?:不|没|没有|别|不再|不用|不会|不是|不怎么|没什么)(?:太|怎么|那么|这么|再|觉得|感到|很|是)*$|\b(?:not|never|no longer|isn['’]?t|wasn['’]?t|aren['’]?t|don['’]?t|didn['’]?t|stopped|without)\s+(?:\w+\s+){0,2}$/iu;
const SUPPOSED = /如果|要是|假如|万一|怕|担心|会不会|差一?点|电影|小说|剧里|主角|\b(?:if|afraid|worried|almost|might|movie|novel|character)\b/iu;
const FICTION = /电影|小说|电视剧|剧里|主角|歌词|\b(?:movie|film|novel|character)\b/iu;
const RELIEVED = /松了?一?口气|放松(?:下来|了)|不(?:难过|紧张|生气|焦虑|担心|迷茫|害怕|气)了|没事了|和好|好多了|好起来了|过去了|\b(?:relieved|feel(?:ing)? (?:much )?better|made up|all good now|it went (?:well|great))\b/iu;
const THEIRS = /^(?:今天|昨天|刚刚|听说|看到|听到|听见)?(?:我的?)?(?:朋友|邻居|有人|老师|男友|女友|前任|同学|室友|同事|闺蜜|哥|姐|弟|妹|爸|妈|他|她|别人|大家)|^(?:today |yesterday )?(?:my (?:friend|roommate|classmate|colleague|brother|sister|mom|mum|dad|cousin)|he|she|they|everyone)\b/iu;
const TO_ME = /我和|我跟|和我|跟我|对我|让我|把我|惹我|死我|凶我|骂我|我们|\b(?:me|us|we)\b/iu;

/** A heavy moment in an Event: the feeling, and the thing it is about when that is plain; null for anything else. */
export function heavyMoment(content, mood) {
  if (typeof content !== "string" || !content.trim()) return null;
  const text = content.slice(0, 2000), clauses = text.split(/(?<=[?？])|[，,。.!！；;~～…\n]+|(?:但是|可是|不过|\bbut\b|\bhowever\b)/iu).map(clause => clause?.trim()).filter(Boolean);
  const said = (clause, words) => { const at = words.exec(clause); return at && !DENIED.test(clause.slice(0, at.index)) && !(THEIRS.test(clause) && !TO_ME.test(clause)); };
  if (clauses.some(clause => RELIEVED.test(clause))) return null;
  const feeling = clauses.map(clause => !FICTION.test(clause) && FELT.find(([, words]) => said(clause, words))?.[0]).find(Boolean) || null;
  const happened = [...new Set(clauses.flatMap(clause => (SUPPOSED.test(clause) || /[?？]$/.test(clause) ? []
    : HAPPENED.filter(([kind, words]) => (kind === "LOSS" ? words.test(clause) : said(clause, words))).map(([kind]) => kind))))];
  if (happened.length) return { feeling: happened[0] === "FIGHT" && (feeling === "ANGRY" || mood === "FIRE_BLOOM") ? "ANGRY" : "SAD", about: happened.length === 1 ? happened[0] : null };
  // A sigh alone says too little; a sigh about their own school starting again is plain.
  const school = SCHOOL_AGAIN.test(text) && !NO_SCHOOL.test(text) && !SOMEONE.test(clauses.find(clause => SCHOOL_AGAIN.test(clause)) ?? "");
  // The mood that was picked is the author's own word for it; only nervousness has no mood to pick.
  const felt = feeling === "ANXIOUS" ? feeling : MOOD_FEELING[mood] ?? feeling ?? (school && SIGH.test(text) ? "SAD" : null);
  if (!felt) return null;
  const about = Object.keys(ABOUT).filter(topic => ABOUT[topic].test(text) && !(topic === "RESULT" && felt !== "ANXIOUS") && !(topic === "SCHOOL" && !school)
    && !(topic === "JOBHUNT" && clauses.some(clause => JOB_HUNT.test(clause) && SOMEONE.test(clause) && !/我(?:在|也|还|一直)?(?:找|投)/.test(clause))));
  return { feeling: felt, about: about.length === 1 && TOPICS[felt].includes(about[0]) ? about[0] : null };
}
