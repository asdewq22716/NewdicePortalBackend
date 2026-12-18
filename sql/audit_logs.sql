-- =================================================================
-- 📝 Core Audit Logs Table Schema (โครงสร้างตารางบันทึกประวัติการกระทำ)
-- มาตรฐาน ToolsAK: แบบ Lean Performance (ไม่เก็บ old_data เพื่อความเร็วสูงสุด)
-- =================================================================

-- 1. PostgreSQL Schema
CREATE TABLE IF NOT EXISTS audit_logs (
    log_id BIGSERIAL PRIMARY KEY,
    action_type VARCHAR(50) NOT NULL,
    module_name VARCHAR(100) NOT NULL,
    record_id VARCHAR(100),
    payload JSONB,
    remark TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index สำหรับสืบค้น Audit Log
CREATE INDEX IF NOT EXISTS idx_audit_logs_module_record ON audit_logs (module_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON audit_logs (action_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_by ON audit_logs (created_by);

-- Comments อธิบายแต่ละฟิลด์
COMMENT ON TABLE audit_logs IS 'ตารางสำหรับบันทึกประวัติและ Log การทำรายการต่างๆ ในระบบ (Audit Trail)';
COMMENT ON COLUMN audit_logs.log_id IS 'Primary Key ของ Log (BigInt)';
COMMENT ON COLUMN audit_logs.action_type IS 'ประเภทการกระทำ เช่น CREATE, UPDATE, DELETE, LOGIN, EXPORT';
COMMENT ON COLUMN audit_logs.module_name IS 'ชื่อโมดูลหรือตาราง เช่น simple_banners, uploads, users';
COMMENT ON COLUMN audit_logs.record_id IS 'ID หรือ Key ของข้อมูลที่ถูกกระทำ';
COMMENT ON COLUMN audit_logs.payload IS 'ข้อมูลที่ส่งเข้ามาบันทึกหรือแก้ไข (JSON/JSONB)';
COMMENT ON COLUMN audit_logs.remark IS 'หมายเหตุเพิ่มเติม (ถ้ามี)';
COMMENT ON COLUMN audit_logs.ip_address IS 'IP Address ของผู้เรียกใช้งาน (IPv4 หรือ IPv6)';
COMMENT ON COLUMN audit_logs.user_agent IS 'User Agent หรือ Client Browser Info';
COMMENT ON COLUMN audit_logs.created_by IS 'Username หรือ User ID ผู้ทำรายการ (ถ้าไม่มีเป็น SYSTEM)';
COMMENT ON COLUMN audit_logs.created_at IS 'วันเวลาที่เกิดรายการ';

/*
-- 2. กรณีใช้ MySQL (Schema Alternative)
CREATE TABLE IF NOT EXISTS `audit_logs` (
    `log_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `action_type` VARCHAR(50) NOT NULL,
    `module_name` VARCHAR(100) NOT NULL,
    `record_id` VARCHAR(100) NULL,
    `payload` JSON NULL,
    `remark` TEXT NULL,
    `ip_address` VARCHAR(45) NULL,
    `user_agent` TEXT NULL,
    `created_by` VARCHAR(100) NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    INDEX `idx_audit_logs_module_record` (`module_name`, `record_id`),
    INDEX `idx_audit_logs_created_at` (`created_at`),
    INDEX `idx_audit_logs_action_type` (`action_type`),
    INDEX `idx_audit_logs_created_by` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
*/
