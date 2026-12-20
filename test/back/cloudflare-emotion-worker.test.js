import test from "node:test";
import assert from "node:assert/strict";

import worker, { DEFAULT_REPORT_NARRATIVE_MODEL, EMBEDDING_MODEL, EVENT_EMOTION_PROMPT, MULTILINGUAL_EMBEDDING_MODEL } from "../../cloudflare-worker/src/index.js";

const endpoint = "https://petalpal-emotion-ai.example.workers.dev/v1/emotion";
const eventEndpoint = "https://petalpal-emotion-ai.example.workers.dev/v1/event-emotion";
const reportEndpoint = "https://petalpal-emotion-ai.example.workers.dev/v1/report-narrative";
const embeddingEndpoint = "https://petalpal-emotion-ai.example.workers.dev/v1/embedding";

test("private embedding route sends only text and mean pooling to Workers AI", async () => {
  let seen;
  const response = await worker.fetch(new Request(embeddingEndpoint, {
    method: "POST", headers: { Authorization: "Bearer secret" },
    body: JSON.stringify({ text: "Synthetic memory" })
  }), { RENDER_SHARED_SECRET: "secret", AI: { run: async (model, input) => {
    seen = { model, input };
    return { data: [Array(384).fill(0.1)], shape: [1, 384], pooling: "mean" };
  } } });
  assert.equal(response.status, 200);
  assert.deepEqual(seen, { model: EMBEDDING_MODEL, input: { text: ["Synthetic memory"], pooling: "mean" } });
  const result = await response.json();
  assert.equal(result.vector.length, 384);
  assert.equal(result.dimensions, 384);
});

test("private embedding route rejects unauthorized, extra fields, and invalid vectors", async () => {
  const env = { RENDER_SHARED_SECRET: "secret", AI: { run: async () => ({ data: [[NaN]] }) } };
  const request = (body, auth = true) => new Request(embeddingEndpoint, {
    method: "POST", headers: auth ? { Authorization: "Bearer secret" } : {}, body: JSON.stringify(body)
  });
  assert.equal((await worker.fetch(request({ text: "synthetic" }, false), env)).status, 401);
  assert.equal((await worker.fetch(request({ text: "synthetic", ownerId: "private" }), env)).status, 400);
  assert.equal((await worker.fetch(request({ text: "synthetic" }), env)).status, 502);
});

test("private embedding route runs bge-m3 only when named, without pooling, and checks its 1024 dimensions", async () => {
  const seen = [];
  const env = (rows) => ({ RENDER_SHARED_SECRET: "secret", AI: { run: async (model, input) => { seen.push({ model, input }); return rows; } } });
  const request = (body) => new Request(embeddingEndpoint, { method: "POST", headers: { Authorization: "Bearer secret" }, body: JSON.stringify(body) });
  const ok = await worker.fetch(request({ text: "和室友吵架", model: MULTILINGUAL_EMBEDDING_MODEL }),
    env({ data: [Array(1024).fill(0.1)], shape: [1, 1024] }));
  assert.equal(ok.status, 200);
  assert.deepEqual(seen.at(-1), { model: "@cf/baai/bge-m3", input: { text: ["和室友吵架"] } });
  assert.deepEqual(Object.keys(await ok.json()).sort(), ["dimensions", "model", "pooling", "vector"]);
  // Some Workers AI embedding models answer under `response`.
  assert.equal((await worker.fetch(request({ text: "x", model: MULTILINGUAL_EMBEDDING_MODEL }), env({ response: [Array(1024).fill(0.2)] }))).status, 200);
  assert.equal((await worker.fetch(request({ text: "x", model: MULTILINGUAL_EMBEDDING_MODEL }), env({ data: [Array(384).fill(0.1)] }))).status, 502);
  assert.equal((await worker.fetch(request({ text: "x", model: "@cf/some/other-model" }), env({ data: [] }))).status, 400);
});

function reportInput(reportType) {
  const monthly = reportType === "MONTHLY";
  return {
    instructions: ["backend-owned instructions are not forwarded"],
    report: {
      reportType,
      period: {
        periodKey: monthly ? "2026-09" : "2026-09-14",
        periodStartUtc: "2026-09-01T00:00:00.000Z",
        periodEndUtc: monthly ? "2026-10-01T00:00:00.000Z" : "2026-09-22T00:00:00.000Z"
      },
      aggregates: {
        eventCount: monthly ? 3 : 2,
        topTopics: [{ topic: "career", count: 2 }],
        trendSignals: {
          status: "ok",
          currentEventCount: monthly ? 3 : 2,
          previousEventCount: 1,
          eventCountChange: monthly ? 2 : 1,
          importantEventCount: 2,
          topicFrequency: [{ topic: "career", count: 2 }],
          topicChanges: [{ topic: "career", currentCount: 2, previousCount: 1, change: 1 }]
        }
      },
      selectedEvidence: [
        {
          sourceEventId: "event-1",
          sourceMemoryId: "memory-1",
          eventDate: "2026-09-15T12:00:00.000Z",
          summary: "Started a new internship",
          topics: ["career"],
          selectionReason: "SEMANTIC_RELEVANCE",
          theme: "career",
          ignoredPrivateField: "must not reach Workers AI"
        },
        {
          sourceEventId: "event-2",
          sourceMemoryId: "memory-2",
          eventDate: "2026-09-16T12:00:00.000Z",
          summary: "Completed an important exam",
          topics: ["study"],
          selectionReason: "SEMANTIC_RELEVANCE",
          theme: "study"
        },
        ...(monthly ? [{
          sourceEventId: "event-3",
          sourceMemoryId: "memory-3",
          eventDate: "2026-09-20T12:00:00.000Z",
          summary: "Changed teams at the internship",
          topics: ["career"],
          selectionReason: "REPEATED_OR_CHANGING_THEME",
          theme: "career"
        }] : [])
      ],
      allowedSectionKinds: monthly
        ? ["MAJOR_EXPERIENCES", "BROADER_RECURRING_THEMES", "MEANINGFUL_CHANGES_OR_MILESTONES"]
        : ["RECENT_MOMENTS", "RECURRING_THEMES", "NOTABLE_CHANGES"],
      outputContract: { ignoredByWorker: true },
      ignoredDatabaseHandle: "must not reach Workers AI"
    }
  };
}

function reportOutput(reportType) {
  return {
    sections: [{
      kind: reportType === "WEEKLY" ? "RECENT_MOMENTS" : "MAJOR_EXPERIENCES",
      claim: reportType === "WEEKLY" ? "The week included a new internship." : "The month included a new internship.",
      evidenceRefs: [{ sourceEventId: "event-1", sourceMemoryId: "memory-1" }],
      aggregateRefs: ["topTopics"]
    }]
  };
}

test("emotion Worker rejects callers without the shared secret", async () => {
  const response = await worker.fetch(
    new Request(endpoint, {
      method: "POST",
      body: JSON.stringify({ text: "hello" })
    }),
    { RENDER_SHARED_SECRET: "secret" }
  );

  assert.equal(response.status, 401);
});

test("Event emotion Worker sends only Primary Mood and Event text to structured Workers AI", async () => {
  let input;
  const response = await worker.fetch(new Request(eventEndpoint, {
    method: "POST", headers: { Authorization: "Bearer secret" },
    body: JSON.stringify({ p: "SUNNY_BLOOM", e: "A friend helped me.", userId: "private-id", journal: "private journal" })
  }), { RENDER_SHARED_SECRET: "secret", AI: { run: async (_model, value) => {
    input = value;
    return { response: '{"e":["gratitude","fear"]}' };
  } } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { e: ["gratitude", "fear"] });
  assert.deepEqual(input.messages, [
    { role: "system", content: EVENT_EMOTION_PROMPT },
    { role: "user", content: "p:SUNNY_BLOOM\ne:A friend helped me." }
  ]);
  assert.equal(input.temperature, 0);
  assert.equal(input.max_tokens, 64);
  assert.equal(input.response_format.type, "json_schema");
  assert.deepEqual(input.response_format.json_schema.required, ["e"]);
});

test("emotion Worker returns a legacy primary fallback plus 21-label secondary emotions", async () => {
  let receivedInput;
  const response = await worker.fetch(
    new Request(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer secret"
      },
      body: JSON.stringify({ text: "I am excited about today" })
    }),
    {
      RENDER_SHARED_SECRET: "secret",
      AI: {
        run: async (_model, input) => {
          receivedInput = input;
          return {
            response: {
              label: "happy",
              secondaryEmotions: ["gratitude", "love"],
              intensity: 0.77,
              confidence: 0.88
            }
          };
        }
      }
    }
  );

  assert.equal(response.status, 200);
  assert.equal(receivedInput.response_format.type, "json_schema");
  assert.deepEqual(await response.json(), {
    label: "happy",
    secondaryEmotions: ["gratitude", "love"],
    intensity: 0.77,
    confidence: 0.88,
    model: "@cf/meta/llama-3.1-8b-instruct-fast"
  });
  assert.ok(receivedInput.response_format.json_schema.properties.secondaryEmotions.items.enum.includes("remorse"));
});

for (const { name, response, expectedCode } of [
  {
    name: "AI inference failure",
    response: () => { throw new Error("provider detail"); },
    expectedCode: "AI_RUN_FAILED"
  },
  {
    name: "invalid JSON",
    response: () => ({ response: "not-json" }),
    expectedCode: "JSON_PARSE_FAILED"
  },
  {
    name: "schema validation failure",
    response: () => ({ response: { privateOutput: "must-not-log" } }),
    expectedCode: "SCHEMA_VALIDATION_FAILED"
  }
]) {
  test(`emotion Worker reports sanitized ${name}`, async (t) => {
    const logs = [];
    t.mock.method(console, "error", (...args) => logs.push(args));

    const result = await worker.fetch(
      new Request(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer secret"
        },
        body: JSON.stringify({ text: "private journal must-not-log" })
      }),
      {
        RENDER_SHARED_SECRET: "secret",
        AI: { run: response }
      }
    );

    assert.equal(result.status, 502);
    assert.deepEqual(await result.json(), {
      error: "Emotion inference failed",
      code: expectedCode
    });
    assert.equal(logs.length, 1);
    assert.equal(logs[0][0].code, expectedCode);
    assert.doesNotMatch(JSON.stringify(logs), /private journal|must-not-log|secret|provider detail/);
  });
}

for (const reportType of ["WEEKLY", "MONTHLY"]) {
  test(`${reportType} report Worker returns structured grounded narrative output`, async () => {
    let receivedModel;
    let receivedInput;
    const response = await worker.fetch(
      new Request(reportEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer secret" },
        body: JSON.stringify(reportInput(reportType))
      }),
      {
        RENDER_SHARED_SECRET: "secret",
        REPORT_NARRATIVE_MODEL: "@cf/test/report-model",
        AI: {
          async run(model, input) {
            receivedModel = model;
            receivedInput = input;
            return { response: JSON.stringify(reportOutput(reportType)) };
          }
        }
      }
    );

    assert.equal(response.status, 200);
    assert.equal(receivedModel, "@cf/test/report-model");
    assert.equal(receivedInput.response_format.type, "json_schema");
    assert.equal(receivedInput.temperature, 0.2);
    assert.equal(receivedInput.max_tokens, 1024);
    const providerReport = JSON.parse(receivedInput.messages[1].content);
    assert.deepEqual(Object.keys(providerReport), ["reportType", "period", "aggregates", "selectedEvidence", "allowedSectionKinds"]);
    assert.equal(JSON.stringify(providerReport).includes("must not reach Workers AI"), false);
    assert.deepEqual(await response.json(), { ...reportOutput(reportType), model: "@cf/test/report-model" });
  });
}

test("report Worker uses the production model default and rejects malformed input before inference", async () => {
  let calls = 0;
  const valid = await worker.fetch(
    new Request(reportEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer secret" },
      body: JSON.stringify(reportInput("WEEKLY"))
    }),
    {
      RENDER_SHARED_SECRET: "secret",
      AI: { async run(model) { calls += 1; assert.equal(model, DEFAULT_REPORT_NARRATIVE_MODEL); return { response: reportOutput("WEEKLY") }; } }
    }
  );
  assert.equal(valid.status, 200);

  const invalid = await worker.fetch(
    new Request(reportEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer secret" },
      body: JSON.stringify({ report: { reportType: "YEARLY" } })
    }),
    { RENDER_SHARED_SECRET: "secret", AI: { async run() { calls += 1; } } }
  );
  assert.equal(invalid.status, 400);
  assert.equal(calls, 1);
});

for (const { name, response, expectedCode } of [
  {
    name: "AI inference failure",
    response: () => { throw new Error("provider detail"); },
    expectedCode: "AI_RUN_FAILED"
  },
  {
    name: "invalid JSON",
    response: () => ({ response: "not-json" }),
    expectedCode: "JSON_PARSE_FAILED"
  },
  {
    name: "schema validation failure",
    response: () => ({ response: { privateOutput: "must-not-log" } }),
    expectedCode: "SCHEMA_VALIDATION_FAILED"
  }
]) {
  test(`report Worker reports sanitized ${name}`, async (t) => {
    const logs = [];
    t.mock.method(console, "error", (...args) => logs.push(args));
    const result = await worker.fetch(
      new Request(reportEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer secret" },
        body: JSON.stringify(reportInput("WEEKLY"))
      }),
      { RENDER_SHARED_SECRET: "secret", AI: { run: response } }
    );

    assert.equal(result.status, 502);
    assert.deepEqual(await result.json(), { error: "Report narrative inference failed", code: expectedCode });
    assert.equal(logs.length, 1);
    assert.equal(logs[0][0].code, expectedCode);
    assert.doesNotMatch(JSON.stringify(logs), /Started a new internship|must-not-log|secret|provider detail/);
  });
}

// The Worker is bundled by wrangler for Workers: only plain modules may reach it. A node-only package (ONNX,
// transformers, Prisma) or a node: built-in anywhere in its import graph fails `wrangler deploy` (2026-12-20).
test("the Worker's import graph has no packages and no node: built-ins", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const start = path.resolve("cloudflare-worker/src/index.js");
  const seen = new Set([start]);
  const queue = [start];
  const outside = [];
  while (queue.length) {
    const file = queue.shift();
    for (const match of fs.readFileSync(file, "utf8").matchAll(/(?:import|export)\s[^;]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
      const specifier = match[1] || match[2];
      if (!specifier.startsWith(".")) { outside.push(`${specifier} in ${path.relative(".", file)}`); continue; }
      const resolved = path.resolve(path.dirname(file), specifier);
      if (!seen.has(resolved)) { seen.add(resolved); queue.push(resolved); }
    }
  }
  assert.deepEqual(outside, []);
  assert.ok(seen.has(path.resolve("lib/report-evidence-limits.js")));
});
