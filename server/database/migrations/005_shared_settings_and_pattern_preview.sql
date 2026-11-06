BEGIN;

ALTER TABLE garment_asset
  ADD COLUMN IF NOT EXISTS related_asset_id uuid REFERENCES garment_asset(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_garment_asset_related
  ON garment_asset(related_asset_id);

-- A Miaoda application represents one customer workspace, so settings are a
-- singleton shared by all users allowed to open the application.
CREATE UNIQUE INDEX IF NOT EXISTS garment_settings_singleton
  ON garment_library_settings ((true));

COMMENT ON COLUMN garment_asset.related_asset_id
  IS '预览图或配套图片所关联的版型原件，用于确认预览对应的 PRJ 版本';

COMMIT;
