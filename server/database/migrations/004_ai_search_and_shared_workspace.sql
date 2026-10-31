BEGIN;

ALTER TABLE garment_style
  ADD COLUMN IF NOT EXISTS ai_tags text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ai_description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ai_index_status varchar(30) NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS ai_indexed_at timestamptz;

ALTER TABLE garment_asset
  ADD COLUMN IF NOT EXISTS ai_tags text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ai_description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ai_status varchar(30) NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS ai_indexed_at timestamptz;

CREATE TABLE IF NOT EXISTS garment_ai_job (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid REFERENCES garment_asset(id) ON DELETE SET NULL,
  source_sha256 varchar(64) NOT NULL DEFAULT '',
  capability_id varchar(120) NOT NULL DEFAULT 'garment-image-tags',
  prompt_version varchar(80) NOT NULL DEFAULT 'garment-image-tags-v2',
  status varchar(30) NOT NULL DEFAULT 'success',
  analysis_json text NOT NULL DEFAULT '{}',
  error_message text NOT NULL DEFAULT '',
  duration_ms integer,

  _created_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _created_by user_profile DEFAULT (
    CASE
      WHEN current_setting('app.user_id', TRUE) = '' THEN NULL
      ELSE concat('(', current_setting('app.user_id', TRUE), ')')::user_profile
    END
  ),
  _updated_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _updated_by user_profile DEFAULT (
    CASE
      WHEN current_setting('app.user_id', TRUE) = '' THEN NULL
      ELSE concat('(', current_setting('app.user_id', TRUE), ')')::user_profile
    END
  )
);

ALTER TABLE garment_ai_job ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_role_bypass_policy ON garment_ai_job TO service_role USING (true);
CREATE POLICY shared_read ON garment_ai_job FOR SELECT TO authenticated USING (true);
CREATE POLICY shared_insert ON garment_ai_job FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY shared_update ON garment_ai_job FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_garment_ai_job_hash
  ON garment_ai_job(source_sha256, _created_at);
CREATE INDEX IF NOT EXISTS idx_garment_ai_job_asset
  ON garment_ai_job(asset_id, _created_at);
CREATE INDEX IF NOT EXISTS idx_garment_style_ai_status
  ON garment_style(ai_index_status);

COMMENT ON TABLE garment_ai_job IS '服装图片 AI 识别任务、缓存与审计记录';
COMMENT ON COLUMN garment_style.ai_tags IS '从图片识别并确认的规范化标签，逗号分隔';
COMMENT ON COLUMN garment_asset.ai_tags IS '当前图片识别并确认的规范化标签，逗号分隔';

-- A Miaoda app represents one customer tenant. Authorized users share the
-- company library; record-level creator fields remain for audit only.
DROP POLICY IF EXISTS owner_read ON garment_style;
DROP POLICY IF EXISTS owner_insert ON garment_style;
DROP POLICY IF EXISTS owner_update ON garment_style;
CREATE POLICY shared_read ON garment_style FOR SELECT TO authenticated USING (true);
CREATE POLICY shared_insert ON garment_style FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY shared_update ON garment_style FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS owner_read ON garment_asset;
DROP POLICY IF EXISTS owner_insert ON garment_asset;
DROP POLICY IF EXISTS owner_update ON garment_asset;
CREATE POLICY shared_read ON garment_asset FOR SELECT TO authenticated USING (true);
CREATE POLICY shared_insert ON garment_asset FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY shared_update ON garment_asset FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS owner_read ON garment_library_settings;
DROP POLICY IF EXISTS owner_insert ON garment_library_settings;
DROP POLICY IF EXISTS owner_update ON garment_library_settings;
CREATE POLICY shared_read ON garment_library_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY shared_insert ON garment_library_settings FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY shared_update ON garment_library_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS owner_read ON garment_collection;
DROP POLICY IF EXISTS owner_insert ON garment_collection;
DROP POLICY IF EXISTS owner_update ON garment_collection;
CREATE POLICY shared_read ON garment_collection FOR SELECT TO authenticated USING (true);
CREATE POLICY shared_insert ON garment_collection FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY shared_update ON garment_collection FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS owner_read ON garment_activity;
DROP POLICY IF EXISTS owner_insert ON garment_activity;
DROP POLICY IF EXISTS owner_update ON garment_activity;
CREATE POLICY shared_read ON garment_activity FOR SELECT TO authenticated USING (true);
CREATE POLICY shared_insert ON garment_activity FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY shared_update ON garment_activity FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

COMMIT;
