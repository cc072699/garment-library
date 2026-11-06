CREATE TABLE garment_library_settings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(120) NOT NULL DEFAULT '服装资料中心', description varchar(400) NOT NULL DEFAULT '成衣实拍、版型原件与尺寸工艺，按款号统一归档', required_kinds varchar(200) NOT NULL DEFAULT 'garment,pattern,size_sheet,craft', _created_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
_created_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id',TRUE) = '' THEN NULL ELSE concat('(',current_setting('app.user_id',TRUE),')')::user_profile END),
_updated_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
_updated_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id',TRUE) = '' THEN NULL ELSE concat('(',current_setting('app.user_id',TRUE),')')::user_profile END));
ALTER TABLE garment_library_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_role_bypass_policy ON garment_library_settings TO service_role USING (true);
CREATE POLICY owner_read ON garment_library_settings FOR SELECT TO authenticated USING (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_insert ON garment_library_settings FOR INSERT TO authenticated WITH CHECK (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_update ON garment_library_settings FOR UPDATE TO authenticated USING (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text) WITH CHECK (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
COMMENT ON TABLE garment_library_settings IS 'Garment library workspace';

CREATE TABLE garment_collection (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(120) NOT NULL, category varchar(100) NOT NULL DEFAULT '', brand varchar(120) NOT NULL DEFAULT '', season varchar(100) NOT NULL DEFAULT '', gender varchar(100) NOT NULL DEFAULT '', _created_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
_created_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id',TRUE) = '' THEN NULL ELSE concat('(',current_setting('app.user_id',TRUE),')')::user_profile END),
_updated_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
_updated_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id',TRUE) = '' THEN NULL ELSE concat('(',current_setting('app.user_id',TRUE),')')::user_profile END));
ALTER TABLE garment_collection ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_role_bypass_policy ON garment_collection TO service_role USING (true);
CREATE POLICY owner_read ON garment_collection FOR SELECT TO authenticated USING (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_insert ON garment_collection FOR INSERT TO authenticated WITH CHECK (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_update ON garment_collection FOR UPDATE TO authenticated USING (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text) WITH CHECK (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
COMMENT ON TABLE garment_collection IS 'Garment library workspace';

CREATE TABLE garment_activity (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), style_id uuid REFERENCES garment_style(id), action varchar(80) NOT NULL, message varchar(500) NOT NULL, _created_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
_created_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id',TRUE) = '' THEN NULL ELSE concat('(',current_setting('app.user_id',TRUE),')')::user_profile END),
_updated_at TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
_updated_by user_profile DEFAULT (CASE WHEN current_setting('app.user_id',TRUE) = '' THEN NULL ELSE concat('(',current_setting('app.user_id',TRUE),')')::user_profile END));
ALTER TABLE garment_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_role_bypass_policy ON garment_activity TO service_role USING (true);
CREATE POLICY owner_read ON garment_activity FOR SELECT TO authenticated USING (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_insert ON garment_activity FOR INSERT TO authenticated WITH CHECK (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
CREATE POLICY owner_update ON garment_activity FOR UPDATE TO authenticated USING (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text) WITH CHECK (current_setting('app.user_id',TRUE) = ((_created_by).user_id)::text);
COMMENT ON TABLE garment_activity IS 'Garment library workspace';

CREATE UNIQUE INDEX garment_settings_owner ON garment_library_settings (((_created_by).user_id));
CREATE INDEX garment_activity_style ON garment_activity(style_id, _created_at);