// Words of her own for when no model writes the reply (AI off, a limit reached, a refused output) and
// for the day-after question. Rules: never a cheer-up, never advice, a hard day is not a failure.
const freeze = value => (value && typeof value === "object" ? Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) =>
  [key, Array.isArray(item) ? Object.freeze(item) : freeze(item)]))) : value);

// By the mood the owner chose. Several each, picked by the Event's id, so two days in a row differ.
export const PRESET_REPLIES = freeze({
  "zh-Hans": {
    SUNNY_BLOOM: ["读到这里，我也跟着亮了一下。这份开心，我替你收在花里。", "真好呀。今天的花园，好像比平时暖一点。", "我把这一刻记住了，以后你翻到这朵花，还能再笑一次。"],
    GENTLE_BLOOM: ["这样柔软的一刻，很值得留下来。", "读着读着，心也跟着慢下来了。", "你写得很轻，可我读得很认真。"],
    PEACEFUL_BLOOM: ["平平静静的一天，也是花园里很好的一天。", "嗯，就这样安安稳稳的，挺好。", "今天的风很轻，和你写的这件事很像。"],
    HEALING_BLOOM: ["慢慢来，你已经在往前走了。", "我看见你在好好照顾自己，这件事很了不起。", "伤口长好的时候也会痒痒的，我陪着你。"],
    WONDER_BLOOM: ["咦，听起来真有意思，我也想凑过去看看。", "好奇的时候，你眼睛一定是亮亮的。", "把这个小发现种下来吧，说不定还会长出下一个。"],
    QUIET_BLOOM: ["谢谢你愿意告诉我。低落的时候不用急着好起来，我在这儿。", "今天有点沉，是吗？放在这里吧，我陪你拿一会儿。", "难过也可以慢慢难过。你写下来了，就不是一个人在扛了。"],
    FIRE_BLOOM: ["换作是我，也会生气的。先不用急着消气。", "这股火气有它的道理，你可以先放在我这儿。", "嗯，我听见了。让你这么生气的事，一定很要紧。"],
    DRIFTING_BLOOM: ["想不清楚的时候，先不想也可以。我陪你站一会儿。", "雾里走路，慢一点没关系的。", "还没有答案也没事，把这份迷茫先种在这里吧。"]
  },
  en: {
    SUNNY_BLOOM: ["Reading this lit me up a little too. I'll keep this bit of joy in your flower.", "How lovely. The garden feels a touch warmer today.", "I'll remember this one. When you find this flower again, it can make you smile twice."],
    GENTLE_BLOOM: ["A soft moment like this is worth keeping.", "I slowed down while reading it.", "You wrote it lightly, and I read it carefully."],
    PEACEFUL_BLOOM: ["A calm day is a good day in the garden too.", "Mm. Quiet and steady, just like this, is nice.", "The breeze is gentle today, a lot like what you wrote."],
    HEALING_BLOOM: ["Take it slowly. You are already moving.", "I can see you taking care of yourself, and that is no small thing.", "Mending can feel strange while it happens. I'm here for it."],
    WONDER_BLOOM: ["Oh, that sounds interesting. I want to come and look too.", "I bet your eyes were bright when you noticed that.", "Let's plant this little discovery. It might grow another."],
    QUIET_BLOOM: ["Thank you for telling me. There's no hurry to feel better. I'm right here.", "Today feels heavy, doesn't it? Set it down here, and I'll hold it with you for a while.", "You can be sad at your own pace. Now that it's written down, you're not carrying it alone."],
    FIRE_BLOOM: ["I would have been angry too. You don't have to cool down right away.", "That fire has its reasons. You can leave it with me for a moment.", "I hear you. Something that makes you this angry must really matter."],
    DRIFTING_BLOOM: ["When it won't come clear, it's all right not to think for a bit. I'll stand here with you.", "Walking through fog, slow is fine.", "No answer yet is all right. Let's plant the not-knowing here for now."]
  }
});

// Good news, by the very thing (lib/event-feelings.js goodNews). She may say 再接再厉 here (owner, 2026-12-29): only ever after something went well.
export const PRESET_JOY = freeze({
  "zh-Hans": {
    OFFER: ["恭喜你拿到 offer！这个好消息，我第一个替你高兴。一路辛苦了，再接再厉呀。", "offer 到啦，恭喜恭喜！那些认真准备的日子，今天都开花了。先好好高兴一会儿吧。"],
    JOB: ["恭喜你，工作有着落了！一路找过来不容易，今天先好好高兴一会儿。", "恭喜恭喜！新的地方有人选中了你，我一点也不意外。再接再厉呀。"],
    PROMOTED: ["恭喜你！你平时的用心，有人看见了。再接再厉呀。", "这份认可，是你一天一天攒出来的。恭喜你！"],
    INTERVIEW: ["面试过啦，恭喜你！那些准备都没有白费。再接再厉，我等着听下一个好消息。", "恭喜你，面试通过了！今天先好好松一口气。"],
    ADMITTED: ["被录取啦，恭喜你！新的一段路，在前面等着你呢。", "恭喜恭喜！那些埋头努力的日子，今天都有了回音。"],
    GRADUATED: ["毕业快乐！这一路的早起和熬夜，我都替你记着。", "恭喜毕业！合上这一页之前，先好好看看走了多远的自己。"],
    PRIZE: ["恭喜你！这份荣誉，是你自己一点一点挣来的。再接再厉呀。", "太好了，恭喜！今天的花园，应该为你亮一亮。"],
    EXAM: ["考过啦，恭喜你！那些一点一点啃下来的日子，全都算数了。", "恭喜你，考试过了！今天什么都不用赶，先好好开心。再接再厉呀。"],
    TOGETHER: ["恭喜你们在一起！这么重要的一刻，谢谢你也告诉了我。", "听到这个，我的翅膀都忍不住扇了两下。愿你们一直好好的。"],
    MARRIED: ["恭喜！这么重要的一刻，谢谢你也告诉了我。", "真好。愿这份喜欢像花园里的花，一年比一年开得好。"],
    BIRTHDAY: ["生日快乐！今天的花，每一朵都是为你开的。", "生日快乐呀！新的一岁，我还在花园里陪你。"],
    DONE: ["恭喜你，真的做到了！先放下手里的事，好好歇一歇。", "做完的那一刻，一定松了好大一口气吧。恭喜你，再接再厉呀。"],
    FOR_OTHERS: ["能这样替别人高兴，你的心也亮亮的。", "把别人的好消息也当成自己的，真好。这份高兴，我也分到了一点。"],
    JOY: ["看你这么开心，我也在花瓣上转了一圈。", "这么亮的一天，一定要好好收起来。我已经替你放进花里了。", "你的开心，隔着花瓣都听得见。再多高兴一会儿吧。"]
  },
  en: {
    OFFER: ["Congratulations on your offer! I get to be the first to be glad for you. It was a long way here. Onward, whenever you're ready.", "The offer came, congratulations! All those days of getting ready just bloomed. Enjoy this for a while."],
    JOB: ["Congratulations, you found your place! The search was long, so enjoy today first.", "Congratulations! Somewhere new chose you, and I'm not surprised at all. Onward."],
    PROMOTED: ["Congratulations! Someone saw all the care you put in. Onward.", "You built this day by day. Congratulations!"],
    INTERVIEW: ["You passed the interview, congratulations! None of that preparing was wasted.", "Congratulations on the interview! Let your shoulders down for today."],
    ADMITTED: ["You got in, congratulations! A new stretch of road is waiting for you.", "Congratulations! All those days with your head down have answered you."],
    GRADUATED: ["Happy graduation! I kept every early morning and late night of it.", "Congratulations on graduating! Before you turn the page, look how far you came."],
    PRIZE: ["Congratulations! You earned this one bit by bit. Onward.", "How wonderful, congratulations! The garden should light up for you today."],
    EXAM: ["You passed, congratulations! Every bit of that studying counted.", "Congratulations on your exam! Nothing to rush today. Just enjoy it."],
    TOGETHER: ["Congratulations to you both! Thank you for telling me about a moment this big.", "My wings fluttered twice when I read this. May you two be good to each other."],
    MARRIED: ["Congratulations! Thank you for telling me about a moment this big.", "How lovely. May it bloom a little more each year."],
    BIRTHDAY: ["Happy birthday! Every flower that opened today opened for you.", "Happy birthday! I'll be here in the garden for this new year of yours too."],
    DONE: ["Congratulations, you really did it! Put everything down now and rest a little.", "What a breath of relief that must have been. Congratulations, and onward."],
    FOR_OTHERS: ["Being this glad for someone else makes you shine a little too.", "You hold other people's good news like your own. I got a bit of that joy as well."],
    JOY: ["Seeing you this happy, I did a little spin on a petal.", "A day this bright should be kept well. I've put it in your flower.", "I can hear your joy right through the petals. Stay in it a while longer."]
  }
});

// Heavy moments, by the thing itself (heavyMoment): her reply, and what she asks the next day. A feeling with nothing plain to name
// uses `feeling` (or the mood's own words above). Nothing here says how it will turn out, or who was right.
export const PRESET_HEAVY = freeze({
  "zh-Hans": {
    about: {
      EXAM: ["考试让心里怦怦的，是因为你在意。先和我一起慢慢呼一口气，我在这儿。", "昨天你说考试让你紧张，今天好一点了吗？"],
      INTERVIEW: ["为面试紧张，说明你很在意这个机会。紧张也可以坐在你旁边，我也在。", "昨天你说面试让你紧张，今天好一点了吗？"],
      TALK: ["站到大家面前，心跳快一点很正常。先在我这儿坐一会儿，不着急。", "昨天你说上台的事让你紧张，今天好一点了吗？"],
      RESULT: ["等结果的日子最磨人了。你不用一个人等，我陪你一起。", "昨天你在等的那个消息，今天心里还悬着吗？"],
      DEADLINE: ["时间追着跑的时候，心里真的很慌。先在我这儿喘口气吧。", "昨天赶的那份东西，今天还压着你吗？"],
      TEAM: ["小组的事最后压到你身上，换谁都会不舒服的。先不用懂事，我在这儿。", "昨天小组的那件事，今天心里还堵着吗？"],
      WORK: ["工作上受的这份气，不用急着咽下去。先放在我这儿吧。", "昨天工作上的那件事，今天心里还堵着吗？"],
      HOME: ["想家的时候，心会一下子变得很软。我陪你坐一会儿。", "昨天你说想家了，今天呢？"],
      FUTURE: ["以后的路还看不清，也没关系。今天先站在这里，我陪你看一会儿雾。", "昨天你想的以后的事，今天心里轻一点了吗？"],
      JOBHUNT: ["一份份投出去，等来的多半是没消息，这最磨人了。这两年坑就那么几个，投的人又多，没回音不等于你不够好。", "昨天你说找工作的事，今天心里松一点了吗？"],
      CAREER: ["工作和方向的事，一时想不清楚很正常。先不用有答案，我陪着你。", "昨天你在想的方向，今天心里轻一点了吗？"],
      SCHOOL: ["又要回到上学的日子了，心里不情愿很正常。先不用打起精神，在我这儿再赖一会儿吧。", "昨天你说要上学了，今天心里还沉吗？"],
      LOSS: ["谢谢你把这件事告诉我。现在什么都不用说，我就在这儿陪着你。", "昨天你写下的，我一直记着。今天想和我坐一会儿吗？"],
      BREAKUP: ["分开这件事，难过多久都可以。今天先靠在我这儿吧。", "昨天你说分开的事，今天心里还好吗？"],
      REJECTED: ["等来的是一个不，心里肯定又酸又不甘心。被拒绝，不等于你不够好。", "昨天那个不是你想要的结果，今天心里还沉吗？"],
      FAILED: ["这次没能如愿，心里一定不好受。你花的那些力气，我都看见了。", "昨天那个没能如愿的结果，今天心里还沉吗？"],
      FIGHT: ["吵完架，心里总是乱乱的。先不用想谁对谁错，在我这儿歇一会儿。", "昨天吵架的事，今天心里还堵着吗？"]
    },
    feeling: { ANXIOUS: ["心里怦怦的，是吗？我把翅膀收起来，挨着你坐一会儿。", "紧张也没关系，不用把它赶走。我在这儿陪着你。"] },
    followUp: { ANXIOUS: "昨天让你心里不安的那件事，今天好一点了吗？" }
  },
  en: {
    about: {
      EXAM: ["An exam makes your heart beat fast because you care. Breathe out slowly with me. I'm right here.", "Yesterday the exam was making you nervous. Is today a little easier?"],
      INTERVIEW: ["Being nervous about an interview means you really want this. The nerves can sit beside you, and so will I.", "Yesterday the interview was making you nervous. Is today a little easier?"],
      TALK: ["Standing up in front of everyone makes any heart beat faster. Sit here with me first, no hurry.", "Yesterday you were nervous about speaking up front. Is today a little easier?"],
      RESULT: ["Waiting to hear is one of the hardest parts. You don't have to wait alone.", "Yesterday you were waiting to hear. Is it still hanging over you today?"],
      DEADLINE: ["It's a lot when the clock is chasing you. Take one breath here with me first.", "Is yesterday's deadline still sitting on you today?"],
      TEAM: ["The group's work landed on you, and that would sit badly with anyone. You don't have to be fine about it yet.", "Is yesterday's group work still sitting heavy today?"],
      WORK: ["You don't have to swallow what happened at work right away. Leave it with me for a while.", "Is what happened at work yesterday still sitting heavy today?"],
      HOME: ["Missing home makes the heart go soft all at once. I'll sit with you a while.", "Yesterday you were missing home. How is it today?"],
      FUTURE: ["You can't see the road ahead yet, and that's all right. Stand here today, and I'll watch the fog with you.", "Does what's ahead feel any lighter than it did yesterday?"],
      JOBHUNT: ["You send one after another and mostly hear nothing back. That wears anyone down. There are so few openings right now, and silence doesn't mean you aren't good enough.", "Yesterday it was the job search. Does it sit any lighter today?"],
      CAREER: ["Work and direction rarely come clear all at once. No answer needed yet. I'm with you.", "Does the question of direction feel any lighter than it did yesterday?"],
      SCHOOL: ["School is about to start again, and it's all right not to want it to. No need to be ready yet. Stay here with me a little longer.", "Yesterday you were not looking forward to school. How does it feel today?"],
      LOSS: ["Thank you for telling me this. You don't have to say anything now. I'm right here with you.", "I've kept what you wrote yesterday. Would you like to sit with me a while today?"],
      BREAKUP: ["You can be sad about this for as long as it takes. Lean here for today.", "How is your heart today, after yesterday?"],
      REJECTED: ["So the answer was no. Of course that stings. A no doesn't mean you aren't good enough.", "Is yesterday's answer still sitting heavy today?"],
      FAILED: ["It didn't go the way you wanted, and that hurts. I saw all the effort you put in.", "Is yesterday's result still sitting heavy today?"],
      FIGHT: ["Everything feels tangled after a fight. Never mind who was right for now. Rest here a while.", "Is yesterday's fight still sitting heavy today?"]
    },
    feeling: { ANXIOUS: ["Your heart is beating fast, isn't it? I'll fold my wings and sit close to you.", "It's all right to be nervous. You don't have to chase it away. I'm here."] },
    followUp: { ANXIOUS: "Is what was worrying you yesterday any easier today?" }
  }
});

// The day after a heavy Event, when the model left no question of its own.
export const PRESET_FOLLOW_UPS = freeze({
  "zh-Hans": ["昨天你写下的那件事，我还记着。今天感觉怎么样？", "昨天有点沉，今天呢？", "我刚刚路过你昨天的那朵花。今天好一点了吗？"],
  en: ["I still remember what you wrote yesterday. How does it feel today?", "Yesterday was a bit heavy. How about today?", "I just passed yesterday's flower. Is today any lighter?"]
});

export const FOLLOW_UP_ANSWERS = freeze({
  "zh-Hans": { BETTER: "真好。昨天的你，也很不容易。", SAME: "嗯，不用急。心情有它自己的步子。", HARD: "谢谢你告诉我。那今天，我们慢一点。" },
  en: { BETTER: "I'm glad. Yesterday's you did well to get here.", SAME: "Mm, no hurry. Feelings walk at their own pace.", HARD: "Thank you for telling me. Then let's go slowly today." }
});
