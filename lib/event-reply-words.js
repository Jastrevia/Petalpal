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

// The day after a heavy Event, when the model left no question of its own.
export const PRESET_FOLLOW_UPS = freeze({
  "zh-Hans": ["昨天你写下的那件事，我还记着。今天感觉怎么样？", "昨天有点沉，今天呢？", "我刚刚路过你昨天的那朵花。今天好一点了吗？"],
  en: ["I still remember what you wrote yesterday. How does it feel today?", "Yesterday was a bit heavy. How about today?", "I just passed yesterday's flower. Is today any lighter?"]
});

export const FOLLOW_UP_ANSWERS = freeze({
  "zh-Hans": { BETTER: "真好。昨天的你，也很不容易。", SAME: "嗯，不用急。心情有它自己的步子。", HARD: "谢谢你告诉我。那今天，我们慢一点。" },
  en: { BETTER: "I'm glad. Yesterday's you did well to get here.", SAME: "Mm, no hurry. Feelings walk at their own pace.", HARD: "Thank you for telling me. Then let's go slowly today." }
});
