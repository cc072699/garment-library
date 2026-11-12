-- Additive only. Existing image records keep their current AI tags and status.
ALTER TABLE garment_asset ADD COLUMN IF NOT EXISTS ai_category varchar(100) NOT NULL DEFAULT '';
ALTER TABLE garment_asset ADD COLUMN IF NOT EXISTS ai_gender varchar(100) NOT NULL DEFAULT '';
ALTER TABLE garment_asset ADD COLUMN IF NOT EXISTS ai_color varchar(200) NOT NULL DEFAULT '';
ALTER TABLE garment_asset ADD COLUMN IF NOT EXISTS analysis_source varchar(30) NOT NULL DEFAULT '';

COMMENT ON COLUMN garment_asset.ai_category IS '图片识别或人工确认的品类';
COMMENT ON COLUMN garment_asset.ai_gender IS '图片识别或人工确认的适用分类';
COMMENT ON COLUMN garment_asset.ai_color IS '图片识别或人工确认的主色';
COMMENT ON COLUMN garment_asset.analysis_source IS '图片字段来源：ai 或 manual；空值表示尚未标注';
