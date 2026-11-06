-- Idempotent classification of existing samples; original fields/files retained.
BEGIN;
UPDATE garment_style SET data_kind='mock',import_batch='mock-apparel-2026-11-02'
WHERE data_kind IS NULL AND code LIKE 'MOCK-%';
UPDATE garment_style SET data_kind='public_sample',import_batch='public-et-2026-11-02'
WHERE data_kind IS NULL AND code IN ('PUBLIC-ET-097','PUBLIC-ET-1162');
UPDATE garment_style SET data_kind='business' WHERE data_kind IS NULL AND code='HL-SAMPLE-123';
UPDATE garment_style SET data_kind='unclassified' WHERE data_kind IS NULL;
UPDATE garment_collection SET data_kind='public_sample',import_batch=NULL,
  category='',brand='',season='',gender='',_updated_at=CURRENT_TIMESTAMP
WHERE name='PUBLIC-公开 ET PRJ 样例（授权待核）' AND data_kind IS NULL;
COMMIT;
