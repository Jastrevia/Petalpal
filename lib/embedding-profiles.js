export const EMBEDDING_PROFILES = Object.freeze({
  "test-deterministic-v1": Object.freeze({
    profileKey: "test-deterministic-v1",
    environment: "TEST_ONLY",
    provider: "DETERMINISTIC_TEST_DOUBLE",
    model: "deterministic-test-embedding",
    modelRevision: "test-revision-1",
    dimensions: 8,
    metric: "cosine",
    inputVersion: "structured-v1",
    documentEncoding: "document-text-as-canonical-input",
    queryEncoding: "query-text-as-canonical-input",
    maximumInputCharacters: 8_000
  }),
  "eval-all-minilm-l6-v2": Object.freeze({
    profileKey: "eval-all-minilm-l6-v2",
    environment: "EVALUATION",
    provider: "TRANSFORMERS_JS_LOCAL",
    model: "Xenova/all-MiniLM-L6-v2",
    modelRevision: "main",
    dtype: "q8",
    dimensions: 384,
    metric: "cosine",
    inputVersion: "structured-v1",
    documentPrefix: "",
    queryPrefix: "",
    maximumInputCharacters: 8_000
  }),
  "eval-bge-small-en-v1.5": Object.freeze({
    profileKey: "eval-bge-small-en-v1.5",
    environment: "EVALUATION",
    provider: "TRANSFORMERS_JS_LOCAL",
    model: "Xenova/bge-small-en-v1.5",
    modelRevision: "main",
    dtype: "q8",
    dimensions: 384,
    metric: "cosine",
    inputVersion: "structured-v1",
    documentPrefix: "",
    queryPrefix: "Represent this sentence for searching relevant passages: ",
    maximumInputCharacters: 8_000
  }),
  "eval-e5-small-v2": Object.freeze({
    profileKey: "eval-e5-small-v2",
    environment: "EVALUATION",
    provider: "TRANSFORMERS_JS_LOCAL",
    model: "Xenova/e5-small-v2",
    modelRevision: "main",
    dtype: "q8",
    dimensions: 384,
    metric: "cosine",
    inputVersion: "structured-v1",
    documentPrefix: "passage: ",
    queryPrefix: "query: ",
    maximumInputCharacters: 8_000
  }),
  "production-bge-small-en-v1.5-v1": Object.freeze({
    profileKey: "production-bge-small-en-v1.5-v1",
    environment: "PRODUCTION",
    provider: "TRANSFORMERS_JS_LOCAL",
    model: "Xenova/bge-small-en-v1.5",
    modelRevision: "main",
    dtype: "q8",
    dimensions: 384,
    metric: "cosine",
    inputVersion: "summary-v1",
    documentPrefix: "",
    queryPrefix: "Represent this sentence for searching relevant passages: ",
    maximumInputCharacters: 8_000
  }),
  "migration-cloudflare-bge-small-en-v1.5-mean-v1": Object.freeze({
    profileKey: "migration-cloudflare-bge-small-en-v1.5-mean-v1",
    environment: "PRODUCTION",
    provider: "CLOUDFLARE_WORKERS_AI",
    model: "@cf/baai/bge-small-en-v1.5",
    modelRevision: "workers-ai-mean-v1",
    pooling: "mean",
    dimensions: 384,
    metric: "cosine",
    inputVersion: "summary-v1",
    documentPrefix: "",
    queryPrefix: "Represent this sentence for searching relevant passages: ",
    maximumInputCharacters: 8_000,
    priceUsdPerMillionInputTokens: 0.020
  }),
  "production-cloudflare-bge-m3-v1": Object.freeze({
    profileKey: "production-cloudflare-bge-m3-v1",
    environment: "PRODUCTION",
    provider: "CLOUDFLARE_WORKERS_AI",
    model: "@cf/baai/bge-m3",
    modelRevision: "workers-ai-bge-m3-v1",
    // bge-m3's dense vector is its CLS embedding; Workers AI takes no pooling option for it.
    pooling: "cls",
    dimensions: 1024,
    metric: "cosine",
    inputVersion: "summary-v1",
    documentPrefix: "",
    queryPrefix: "",
    maximumInputCharacters: 8_000,
    locales: "all",
    priceUsdPerMillionInputTokens: 0.012
  })
});

export const LOCAL_EMBEDDING_PROFILE_KEY = "production-bge-small-en-v1.5-v1";
// Multilingual (en + zh) memories for the deeper petal card reading only; Weekly/Monthly keep the English profile.
// Stored beside it in EventMemoryEmbedding (its own profileKey rows, 1024 dimensions). On with AI_MULTILINGUAL_MEMORY=true.
export const MULTILINGUAL_EMBEDDING_PROFILE_KEY = "production-cloudflare-bge-m3-v1";
export const multilingualMemoryEnabled = (env = process.env) => env.AI_MULTILINGUAL_MEMORY === "true";
// A profile with locales "all" serves every owner; any other profile only English-locale owners.
export const profileServesAllLocales = (profile) => profile?.locales === "all";
export const CLOUDFLARE_EMBEDDING_PROFILE_KEY = "migration-cloudflare-bge-small-en-v1.5-mean-v1";
export const PRODUCTION_EMBEDDING_PROFILE_KEY = CLOUDFLARE_EMBEDDING_PROFILE_KEY;
export const PRODUCTION_EMBEDDING_PROFILE_SELECTED = true;

export function getEmbeddingProfile(profileKey) {
  const profile = EMBEDDING_PROFILES[profileKey];
  if (!profile) {
    const error = new Error(`Unknown embedding profile: ${profileKey}`);
    error.code = "UNKNOWN_EMBEDDING_PROFILE";
    throw error;
  }
  return profile;
}

export function assertProfileIsServerSide(profileKey, profile = getEmbeddingProfile(profileKey)) {
  if (profile.profileKey !== profileKey || !["TEST_ONLY", "EVALUATION", "PRODUCTION", "MIGRATION_CANDIDATE"].includes(profile.environment)) {
    const error = new Error("Embedding profiles must be selected from the server-side allowlist");
    error.code = "INVALID_EMBEDDING_PROFILE";
    throw error;
  }
  return Object.freeze({ ...profile });
}
