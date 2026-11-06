BEGIN;
CREATE TABLE garment_style (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(120) NOT NULL UNIQUE,
  name varchar(200) NOT NULL,
  category varchar(100) NOT NULL DEFAULT '其他',
  gender varchar(100) NOT NULL DEFAULT '未分类',
  season varchar(100) NOT NULL DEFAULT '',
  sizes varchar(200) NOT NULL DEFAULT '',
  material varchar(300) NOT NULL DEFAULT '',
  color varchar(200) NOT NULL DEFAULT '',
  tags text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status varchar(255) NOT NULL DEFAULT 'draft',
  cover_asset_id uuid,

  _created_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _created_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id', TRUE) = '' THEN NULL ELSE concat('(', current_setting('app.user_id', TRUE), ')')::user_profile END),
  _updated_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _updated_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id', TRUE) = '' THEN NULL ELSE concat('(', current_setting('app.user_id', TRUE), ')')::user_profile END)
);
ALTER TABLE garment_style ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_role_bypass_policy ON garment_style TO service_role USING (true);
CREATE POLICY owner_read ON garment_style FOR SELECT TO authenticated USING (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_insert ON garment_style FOR INSERT TO authenticated WITH CHECK (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_update ON garment_style FOR UPDATE TO authenticated USING (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text) WITH CHECK (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text);
CREATE TABLE garment_asset (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  style_id uuid NOT NULL REFERENCES garment_style(id),
  name varchar(255) NOT NULL,
  kind varchar(255) NOT NULL DEFAULT 'other',
  extension varchar(30) NOT NULL DEFAULT '',
  mime_type varchar(200) NOT NULL DEFAULT 'application/octet-stream',
  bytes integer NOT NULL DEFAULT 0,
  storage varchar(255) NOT NULL DEFAULT 'app',
  file_path text NOT NULL DEFAULT '',
  bucket_id varchar(255) NOT NULL DEFAULT '',
  drive_url text NOT NULL DEFAULT '',
  version varchar(100) NOT NULL DEFAULT 'V1',
  notes text NOT NULL DEFAULT '',
  sha256 varchar(64) NOT NULL DEFAULT '',
  preview_json text,
  preview_error text NOT NULL DEFAULT '',

  _created_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _created_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id', TRUE) = '' THEN NULL ELSE concat('(', current_setting('app.user_id', TRUE), ')')::user_profile END),
  _updated_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  _updated_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id', TRUE) = '' THEN NULL ELSE concat('(', current_setting('app.user_id', TRUE), ')')::user_profile END)
);
ALTER TABLE garment_asset ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_role_bypass_policy ON garment_asset TO service_role USING (true);
CREATE POLICY owner_read ON garment_asset FOR SELECT TO authenticated USING (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_insert ON garment_asset FOR INSERT TO authenticated WITH CHECK (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_update ON garment_asset FOR UPDATE TO authenticated USING (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text) WITH CHECK (current_setting('app.user_id', TRUE) = ((_created_by).user_id)::text);
CREATE INDEX idx_garment_style_category ON garment_style(category);
CREATE INDEX idx_garment_style_updated ON garment_style(_updated_at);
CREATE INDEX idx_garment_asset_style ON garment_asset(style_id);
COMMENT ON TABLE garment_style IS '服装款式及分类资料';
COMMENT ON TABLE garment_asset IS '款式关联的图片、纸样、工艺及云盘文件';
COMMIT;