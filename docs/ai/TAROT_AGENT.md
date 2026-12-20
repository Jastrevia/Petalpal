# Deeper tarot reading (VIP agent)

Code: [lib/tarot-agent.js](../../lib/tarot-agent.js), wired in [lib/petal-reading.js](../../lib/petal-reading.js).
Migration `202611180009_tarot_agent_sources`. Switch: `AI_PETAL_READING_AGENT=true` (default off).

## Who gets it

VIP owners (lib/billing.js) with AI Processing, Personalization and Long-term Memory on. Everyone else, or any failure
in the agent, gets the existing plain reading. It counts against the VIP's 3 readings per local week like any reading.

Before VIP is on sale (the purchase screen is only on `release/1.0.1`), the team tries it with their own accounts:
`AI_PETAL_READING_AGENT_OWNER_IDS` (comma-separated `user_…` ids, default empty) gives a listed account the deeper
reading too, still only with full memory consent. Listed accounts follow their usual reading limits (free, beta list
or VIP); the per-action daily limits and USD caps below still apply.

## How it works (plan → tools → write)

1. **Plan** — Claude Haiku 5.5, gateway action `TAROT_PLAN`. Input: card name/orientation/keywords, topic, the tool
   list. No owner content. Output: 1–3 tool calls (schema-validated).
2. **Tools** — run by the server from a fixed allowlist, each argument validated, every query scoped to the owner:
   - `mood_stats { days: 7 | 30 }` — counts of the owner's Garden moods.
   - `memory_search { query: 2–60 chars }` — semantic search (BGE + pgvector) over the owner's own Event memories,
     at most 3 summaries, each cut to 240 characters, given short ids `m1…`; database ids never reach the model.
     The last seven account-local days are searched first (`recent: true`); older moments only fill the places left,
     and the writer is told to prefer recent ones (time.md). With `AI_MULTILINGUAL_MEMORY=true` the search uses the
     multilingual bge-m3 profile (`production-cloudflare-bge-m3-v1`, 1024 dimensions) and covers every locale; without
     it, the English BGE profile and English-locale accounts only (Chinese accounts then get moods and past cards
     but no memories). See "Multilingual memories" below.
   - `past_readings { count: 1–5 }` — earlier cards and topics, never their text.
3. **Write** — Claude Opus 5.5, gateway action `PETAL_READING_DEEP`. The same voice rules and validator as the plain
   reading, plus the tool results. It may connect the card to at most two memories and must list their ids; an id the
   tools did not return fails the grounding check and the plain reading is written instead.

Both calls go through `CloudflareAiGateway`: cost reservation, consent re-checks (the deep call needs full memory
consent through the cost gate), per-action daily limits (`AI_TAROT_PLAN_DAILY_LIMIT`,
`AI_PETAL_READING_DEEP_DAILY_LIMIT`, default 3) and the user/global USD caps. The stored reading keeps `sources`
(`[{ kind: "MEMORY", eventDate }]`, no text) so the app can show "drew on your note from 28 Oct".

## Cost (estimate, list prices)

Plan ≈ $0.0005 (Haiku). Write ≈ $0.04–0.05 (Opus, a little more input than the plain reading). So about the same as a
plain reading per VIP reading.

## When it falls back

A deeper reading that could not be written is not an error for the owner: they get the plain reading. Why it fell
back is kept as an `AuditEvent` row, `eventType = 'TAROT_AGENT_FALLBACK'`, with only a code such as
`PLAN_AI_GATEWAY_PROVIDER_AUTH_FAILED` or `WRITE_AI_GATEWAY_GROUNDING_FAILED` (no owner, draw or card id):

```sql
SELECT "reasonCode", count(*) FROM "AuditEvent" WHERE "eventType" = 'TAROT_AGENT_FALLBACK' GROUP BY 1 ORDER BY 2 DESC;
```

Plain readings that failed outright stay `PETAL_READING_FAILED`.

## Turning it on (owner steps, in order)

1. Claude Console: make sure the key Render uses is not expired (keys last about a month; the 2026-12-12 expiry broke
   every reading) and that its workspace can call `claude-opus-5-5` and `claude-haiku-5-5`.
2. Render TEST (`petalpal-backend-test`): `AI_PETAL_READING_MODEL=claude-opus-5-5`, `AI_PETAL_READING_AGENT=true`,
   `AI_PETAL_READING_AGENT_OWNER_IDS=<your TEST user id>`; deploy this branch's merge.
3. Paid TEST run (needs your approval each time): on a TEST account with Long-term Memory on and a few saved moments,
   draw today's card. Expect a reading with "Drew on your note from …" under it, and no new
   `TAROT_AGENT_FALLBACK` rows.
4. Production: same three variables on Render PetalPal_v2 with your own production user id; then a new app build so the
   "Drew on …" line and the VIP weekly count show.

## App

Before the draw, `GET /api/petal-cards/today` sends `writeEventHint: true` when the owner would get the deeper reading
but saved no Event in the last seven local days; the ring's topic page then suggests writing one, with a button that
opens Events. It never blocks the draw.

Under a READY reading the app says which days it drew on ("Drew on your note from 28 Oct" / 「参考了你10月28日的记录」),
never the saved text (`mobile/src/components/petalCards/readingNotes.ts`). VIP owners see "N readings left this week"
under Notes, and "This week's readings are used up. They come back on Monday." instead of the free-readings note.

## Not done / needs the owner

- No live model call has been made; tested with injected responses only. A paid TEST run needs your approval.
- `AI_DISCLOSURE_VERSION` was not bumped (the feature is off by default). Decide whether turning it on should ask
  everyone to re-read the AI disclosure.
- Reports (Weekly/Monthly) still use their existing pipelines; the same plan → tools → write pattern can be applied
  to the Monthly report later.

## API

`GET /api/petal-cards/today` and the reading response are unchanged except `sources` on a READY reading.

## Multilingual memories (bge-m3)

Only the deeper reading uses them; Weekly and Monthly keep the English BGE profile and its evidence.

- Profile `production-cloudflare-bge-m3-v1`: Workers AI `@cf/baai/bge-m3`, CLS vector, 1024 dimensions, no prefixes,
  every locale. Rows live in `EventMemoryEmbedding` beside the English 384-dimensional rows (one profileKey per row;
  migration `202612200001` drops the column's fixed dimension and allows 384 or 1024).
- The Worker's `/v1/embedding` runs bge-m3 only when the request names it (`model`); requests without it are unchanged.
- `AI_MULTILINGUAL_MEMORY=true` (Render): new memories also get a bge-m3 job, and the reading searches bge-m3.
  Unset it to go back to the English search at once; the 1024 rows stay and are unused.
- Existing memories: `node scripts/backfill-cloudflare-embeddings.js --profile=multilingual --dry-run --production`
  (counts and estimated cost, no inference), then `--execute --max=100` with `--after-id=<nextCursor>` until
  nothing is left. About $0.012 per million input tokens.

Order: migration, Worker deploy, backend deploy, backfill, set the env, backfill once more (memories written in between).
