-- Additive only. Unknown legacy records remain unclassified.
ALTER TABLE garment_style ADD COLUMN IF NOT EXISTS data_kind varchar(30);
ALTER TABLE garment_style ADD COLUMN IF NOT EXISTS import_batch varchar(120);
ALTER TABLE garment_collection ADD COLUMN IF NOT EXISTS data_kind varchar(30);
ALTER TABLE garment_collection ADD COLUMN IF NOT EXISTS import_batch varchar(120);
COMMENT ON COLUMN garment_style.data_kind IS '业务资料、MOCK、公开样例或待分类；独立于业务标签';
COMMENT ON COLUMN garment_style.import_batch IS '资料导入批次；用于筛选与管理';
COMMENT ON COLUMN garment_collection.data_kind IS '资料集按数据性质筛选，空值表示不限';
COMMENT ON COLUMN garment_collection.import_batch IS '资料集按导入批次精确筛选，空值表示不限';
CREATE INDEX IF NOT EXISTS idx_garment_style_provenance ON garment_style(data_kind,import_batch);
