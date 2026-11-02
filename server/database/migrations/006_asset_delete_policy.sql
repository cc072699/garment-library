BEGIN;

DROP POLICY IF EXISTS shared_delete ON garment_asset;
CREATE POLICY shared_delete
  ON garment_asset
  FOR DELETE
  TO authenticated
  USING (true);

COMMIT;
