-- =================================================================
-- 🗄️ Simple Banners Table Schema (ตัวอย่างการทำงานร่วมกับระบบ Uploads & Form Studio)
-- =================================================================

-- 1. PostgreSQL Schema
CREATE TABLE IF NOT EXISTS simple_banners (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255),
    title_th VARCHAR(255),
    title_en VARCHAR(255),
    link_url VARCHAR(1000),
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    sort_order INTEGER DEFAULT 1,
    is_active SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    deleted_at TIMESTAMP,
    deleted_by VARCHAR(100)
);

CREATE INDEX IF NOT EXISTS idx_simple_banners_active ON simple_banners (is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_simple_banners_dates ON simple_banners (start_date, end_date);

COMMENT ON TABLE simple_banners IS 'ตารางตัวอย่าง Simple Banners สำหรับศึกษาการเชื่อมต่อกับระบบ Uploads และ Form Studio';
COMMENT ON COLUMN simple_banners.id IS 'Primary Key';
COMMENT ON COLUMN simple_banners.title IS 'ชื่อแบนเนอร์ (หลัก)';
COMMENT ON COLUMN simple_banners.title_th IS 'ชื่อภาษาไทย';
COMMENT ON COLUMN simple_banners.title_en IS 'ชื่อภาษาอังกฤษ';
COMMENT ON COLUMN simple_banners.link_url IS 'ลิงก์เป้าหมายเมื่อคลิก URL';
COMMENT ON COLUMN simple_banners.start_date IS 'วันที่เริ่มต้นแสดงผล';
COMMENT ON COLUMN simple_banners.end_date IS 'วันที่สิ้นสุดแสดงผล';
COMMENT ON COLUMN simple_banners.sort_order IS 'ลำดับการแสดงผล';
COMMENT ON COLUMN simple_banners.is_active IS 'สถานะ: 1 = เปิดใช้งาน, 0 = ลบ/ปิดใช้งาน';
COMMENT ON COLUMN simple_banners.created_at IS 'เวลาสร้าง';
COMMENT ON COLUMN simple_banners.created_by IS 'ผู้สร้าง';
COMMENT ON COLUMN simple_banners.updated_at IS 'เวลาแก้ไข';
COMMENT ON COLUMN simple_banners.updated_by IS 'ผู้แก้ไข';
COMMENT ON COLUMN simple_banners.deleted_at IS 'เวลาลบแบบ Soft Delete';
COMMENT ON COLUMN simple_banners.deleted_by IS 'ผู้ลบ';
