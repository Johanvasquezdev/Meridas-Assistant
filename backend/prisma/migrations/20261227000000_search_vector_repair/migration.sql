-- Initial schema contains tsvector but older installations may lack its index/trigger.
BEGIN;
CREATE INDEX IF NOT EXISTS document_chunk_search_idx
ON "DocumentChunk" USING GIN(search_vector);
CREATE OR REPLACE FUNCTION update_search_vector()
RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('english', NEW.text);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS search_vector_trigger ON "DocumentChunk";
CREATE TRIGGER search_vector_trigger
BEFORE INSERT OR UPDATE OF text ON "DocumentChunk"
FOR EACH ROW EXECUTE FUNCTION update_search_vector();
UPDATE "DocumentChunk"
SET search_vector = to_tsvector('english', text)
WHERE search_vector IS DISTINCT FROM to_tsvector('english', text);
COMMIT;
