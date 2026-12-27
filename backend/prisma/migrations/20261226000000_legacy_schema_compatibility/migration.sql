-- Safe additive bridge from the pre-StorageVector / Source-document-link schema.
-- Can be applied to an older restored database before initial migration baselining,
-- or applied normally after an already-current initial migration.
BEGIN;

CREATE TABLE IF NOT EXISTS "StoredVector" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "documentId" TEXT,
    "chunkIndex" INTEGER,
    "text" TEXT NOT NULL,
    "values" DOUBLE PRECISION[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StoredVector_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StoredVector_tenantId_idx" ON "StoredVector"("tenantId");
CREATE INDEX IF NOT EXISTS "StoredVector_tenantId_documentId_idx" ON "StoredVector"("tenantId", "documentId");

ALTER TABLE "Source" ADD COLUMN IF NOT EXISTS "documentId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Source_documentId_key" ON "Source"("documentId");

-- Existing links, if any, must respect the tenant boundary; fail closed rather
-- than delete, rewrite, or attach evidence to a potentially incorrect tenant.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Source" s JOIN "Document" d ON d."id" = s."documentId"
    WHERE s."tenantId" <> d."tenantId"
  ) THEN
    RAISE EXCEPTION 'Existing Source-document relationship violates tenant boundary';
  END IF;
END $$;

-- A legacy source can be identified by a shared immutable vector ID or an exact
-- SHA-256 content match. Require a unique one-to-one candidate across BOTH
-- directions, within the same tenant. Titles are not proof; uncertain links
-- remain NULL. No source, document, evidence, or vector record is deleted.
WITH vector_matches AS (
  SELECT DISTINCT s."id" AS source_id, d."id" AS document_id
  FROM "Source" s
  JOIN "SourceVersion" sv ON sv."sourceId" = s."id"
  JOIN "Passage" p ON p."sourceVersionId" = sv."id"
  JOIN "DocumentChunk" c ON c."vectorId" = p."vectorId"
    AND c."tenantId" = s."tenantId"
  JOIN "Document" d ON d."id" = c."documentId"
    AND d."tenantId" = s."tenantId"
  WHERE s."documentId" IS NULL
), hash_matches AS (
  SELECT DISTINCT s."id" AS source_id, d."id" AS document_id
  FROM "Source" s
  JOIN "SourceVersion" sv ON sv."sourceId" = s."id"
  JOIN "Document" d ON d."tenantId" = s."tenantId"
    AND sv."fileHash" = encode(sha256(convert_to(d."content", 'UTF8')), 'hex')
  WHERE s."documentId" IS NULL
), candidates AS (
  SELECT source_id, document_id FROM vector_matches
  UNION
  SELECT source_id, document_id FROM hash_matches
), ranked AS (
  SELECT source_id, document_id,
      count(*) OVER (PARTITION BY source_id) AS source_matches,
      count(*) OVER (PARTITION BY document_id) AS document_matches
  FROM candidates
)
UPDATE "Source" s
SET "documentId" = r.document_id
FROM ranked r
WHERE s."id" = r.source_id
  AND s."documentId" IS NULL
  AND r.source_matches = 1
  AND r.document_matches = 1
  AND NOT EXISTS (
    SELECT 1 FROM "Source" linked WHERE linked."documentId" = r.document_id
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"Source"'::regclass AND conname = 'Source_documentId_fkey'
  ) THEN
    ALTER TABLE "Source"
      ADD CONSTRAINT "Source_documentId_fkey"
      FOREIGN KEY ("documentId") REFERENCES "Document"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
