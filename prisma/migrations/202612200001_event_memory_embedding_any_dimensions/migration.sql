-- EventMemoryEmbedding holds one row per embedding profile. The multilingual profile
-- (production-cloudflare-bge-m3-v1, deeper petal card reading) stores 1024 dimensions beside
-- the English 384-dimensional rows, so the column drops its fixed dimension. Existing vectors are
-- kept as they are (a typmod change only). Every read and write compares vectors within one
-- profileKey, so 384 and 1024 are never compared. No index uses this column.
-- Rollback: delete the 1024 rows first, then ALTER back to vector(384).
ALTER TABLE "EventMemoryEmbedding" ALTER COLUMN "embedding" TYPE vector;

ALTER TABLE "EventMemoryEmbedding" ADD CONSTRAINT "EventMemoryEmbedding_dimensions_check"
  CHECK ("embedding" IS NULL OR vector_dims("embedding") IN (384, 1024));
