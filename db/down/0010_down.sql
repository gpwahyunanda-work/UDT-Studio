-- Mundur untuk 0010 (uji pada salinan; BUKAN dijalankan oleh pelari migrasi). Menghapus data approval; data run utuh.
DROP TRIGGER IF EXISTS f27_comparison_ai ON comparison;
DROP TRIGGER IF EXISTS f27_removal_ai ON run_removal;
DROP TRIGGER IF EXISTS f27_run_au ON run;
DROP TRIGGER IF EXISTS f27_run_ai ON run;
DROP FUNCTION IF EXISTS f27_trg_comparison();
DROP FUNCTION IF EXISTS f27_trg_removal();
DROP FUNCTION IF EXISTS f27_trg_run();
DROP FUNCTION IF EXISTS f27_reset_approval(bigint, bigint, text);
DROP TABLE IF EXISTS batch_approval_history;
DROP FUNCTION IF EXISTS batch_approval_history_ro();
DROP TABLE IF EXISTS batch_approval;
DELETE FROM schema_migration WHERE version = 10;
