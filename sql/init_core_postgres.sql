-- ====================================================================
-- 🚀 PM_BACKEND - MASTER CORE INITIAL DATABASE SCRIPT (POSTGRESQL)
-- รันไฟล์นี้เพียงไฟล์เดียวบน PostgreSQL เพื่อสร้างทุกตารางและ Seed Data ตั้งต้น
-- ====================================================================

-- 1. ตาราง Audit Logs (ประวัติการกระทำ)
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
CREATE INDEX IF NOT EXISTS idx_audit_logs_module_record ON audit_logs (module_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON audit_logs (action_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_by ON audit_logs (created_by);

-- 2. ตาราง Uploads (จัดการไฟล์แนบ)
CREATE TABLE IF NOT EXISTS uploads (
    id SERIAL PRIMARY KEY,
    original_name VARCHAR(255) NOT NULL,
    saved_name VARCHAR(255) NOT NULL,
    path VARCHAR(2000) NOT NULL,
    mime_type VARCHAR(100),
    size BIGINT,
    extension VARCHAR(20),
    ref_table VARCHAR(50),
    ref_id INTEGER,
    tag VARCHAR(50),
    sort_order INTEGER DEFAULT 1,
    is_temp SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    deleted_at TIMESTAMP,
    deleted_by VARCHAR(100),
    is_active SMALLINT DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_uploads_ref ON uploads (ref_table, ref_id);
CREATE INDEX IF NOT EXISTS idx_uploads_temp_cleanup ON uploads (is_temp, created_at);

-- 3. ตาราง Permission Groups (กลุ่มสิทธิ์ - รองรับ Hierarchy parent_id)
CREATE TABLE IF NOT EXISTS permission_groups (
    group_id SERIAL PRIMARY KEY,
    group_name VARCHAR(100) NOT NULL UNIQUE,
    parent_id INT REFERENCES permission_groups(group_id) ON DELETE SET NULL,
    sort_order INT DEFAULT 0,
    is_active SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_perm_groups_parent ON permission_groups (parent_id);

-- 4. ตาราง Permissions (กุญแจสิทธิ์)
CREATE TABLE IF NOT EXISTS permissions (
    permission_id SERIAL PRIMARY KEY,
    p_key VARCHAR(100) NOT NULL UNIQUE,
    p_label VARCHAR(255) NOT NULL,
    group_id INT REFERENCES permission_groups(group_id) ON DELETE SET NULL,
    sort_order INT DEFAULT 0,
    is_active SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_permissions_key ON permissions (p_key);

-- 5. ตาราง Roles (บทบาท)
CREATE TABLE IF NOT EXISTS roles (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    role_status SMALLINT DEFAULT 1,
    role_remark TEXT,
    is_active SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. ตาราง Role Permissions (การผูกบทบาทกับสิทธิ์)
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id INT NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    permission_id INT NOT NULL REFERENCES permissions(permission_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (role_id, permission_id)
);

-- 7. ตาราง Divisions (ฝ่าย/แผนก)
CREATE TABLE IF NOT EXISTS divisions (
    division_id SERIAL PRIMARY KEY,
    division_code VARCHAR(50) NOT NULL UNIQUE,
    division_name VARCHAR(255) NOT NULL,
    manager_user_id INT,
    is_active SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP,
    updated_by VARCHAR(100)
);

-- 8. ตาราง Positions (ตำแหน่งงาน)
CREATE TABLE IF NOT EXISTS positions (
    position_id SERIAL PRIMARY KEY,
    position_code VARCHAR(50) NOT NULL UNIQUE,
    position_name VARCHAR(255) NOT NULL,
    level INT DEFAULT 1,
    is_active SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP,
    updated_by VARCHAR(100)
);

-- 9. ตาราง Users (พนักงาน/ผู้ใช้งาน)
CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    employee_code VARCHAR(50) UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    nickname VARCHAR(50),
    phone VARCHAR(50),
    email VARCHAR(150),
    address TEXT,
    avatar_url VARCHAR(1000),
    division_id INT REFERENCES divisions(division_id) ON DELETE SET NULL,
    position_id INT REFERENCES positions(position_id) ON DELETE SET NULL,
    employee_type VARCHAR(50) DEFAULT 'FULL_TIME',
    employment_status VARCHAR(50) DEFAULT 'ACTIVE',
    start_date DATE,
    end_date DATE,
    is_active SMALLINT DEFAULT 1,
    permission_status SMALLINT DEFAULT 1,
    permission_remark TEXT,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP,
    updated_by VARCHAR(100),
    deleted_at TIMESTAMP,
    deleted_by VARCHAR(100)
);
CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users (is_active);

-- 10. ตาราง User Roles (การผูกพนักงานกับบทบาท)
CREATE TABLE IF NOT EXISTS user_roles (
    user_role_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    role_id INT NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, role_id)
);

-- 11. ตาราง User Permissions (สิทธิ์พิเศษ Override เฉพาะบุคคล)
CREATE TABLE IF NOT EXISTS user_permissions (
    user_permission_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    permission_id INT NOT NULL REFERENCES permissions(permission_id) ON DELETE CASCADE,
    is_deny SMALLINT DEFAULT 0,
    remark TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, permission_id)
);

-- 12. ตาราง User Emergency Contacts (ผู้ติดต่อฉุกเฉิน)
CREATE TABLE IF NOT EXISTS user_emergency_contacts (
    contact_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    contact_name VARCHAR(255) NOT NULL,
    relationship VARCHAR(100),
    phone VARCHAR(50) NOT NULL,
    phone_backup VARCHAR(50),
    is_primary SMALLINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP,
    updated_by VARCHAR(100)
);

-- 13. ตาราง User Educations (ประวัติการศึกษา)
CREATE TABLE IF NOT EXISTS user_educations (
    education_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    degree_level VARCHAR(100) NOT NULL,
    institution_name VARCHAR(255) NOT NULL,
    faculty VARCHAR(255),
    major VARCHAR(255),
    gpa VARCHAR(10),
    graduated_year INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_at TIMESTAMP,
    updated_by VARCHAR(100)
);

-- 14. ตาราง Simple Banners (โมดูลตัวอย่าง)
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

-- ====================================================================
-- 🌟 SEED DATA เริ่มต้น
-- ====================================================================

-- กลุ่มสิทธิ์
INSERT INTO permission_groups (group_name, sort_order) VALUES 
('ระบบจัดการพนักงานและผู้ใช้งาน', 1),
('ระบบจัดการบทบาทและสิทธิ์', 2),
('ระบบจัดการไฟล์แนบ', 3)
ON CONFLICT (group_name) DO NOTHING;

-- กุญแจสิทธิ์
INSERT INTO permissions (p_key, p_label, group_id, sort_order) VALUES 
('users.view', 'ดูรายชื่อและข้อมูลพนักงาน', 1, 1),
('users.manage', 'สร้าง แก้ไข และลบข้อมูลพนักงาน', 1, 2),
('roles.view', 'ดูรายการบทบาทและสิทธิ์', 2, 1),
('roles.manage', 'สร้าง แก้ไขบทบาท และกำหนดสิทธิ์', 2, 2),
('uploads.view', 'ดูรายการและดาวน์โหลดไฟล์แนบ', 3, 1),
('uploads.manage', 'อัปโหลดและจัดการลบไฟล์แนบ', 3, 2)
ON CONFLICT (p_key) DO NOTHING;

-- บทบาท
INSERT INTO roles (role_name, description) VALUES 
('ADMIN', 'ผู้ดูแลระบบสูงสุด สามารถเข้าถึงและจัดการได้ทุกเมนู'),
('MANAGER', 'หัวหน้างาน สามารถดูข้อมูลทีมและดาวน์โหลดไฟล์ได้'),
('EMPLOYEE', 'พนักงานทั่วไป สามารถดูโปรไฟล์และดาวน์โหลดไฟล์ได้')
ON CONFLICT (role_name) DO NOTHING;

-- กำหนดสิทธิ์บทบาท
INSERT INTO role_permissions (role_id, permission_id) SELECT 1, permission_id FROM permissions ON CONFLICT DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id) SELECT 2, permission_id FROM permissions WHERE p_key IN ('users.view', 'uploads.view') ON CONFLICT DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id) SELECT 3, permission_id FROM permissions WHERE p_key IN ('uploads.view') ON CONFLICT DO NOTHING;

-- แผนกเริ่มต้น
INSERT INTO divisions (division_code, division_name, created_by) VALUES 
('IT', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'SYSTEM')
ON CONFLICT (division_code) DO NOTHING;

-- ตำแหน่งเริ่มต้น
INSERT INTO positions (position_code, position_name, level, created_by) VALUES 
('SYS_ADMIN', 'ผู้ดูแลระบบ (System Administrator)', 10, 'SYSTEM')
ON CONFLICT (position_code) DO NOTHING;

-- ผู้ใช้งานเริ่มต้น (Username: admin / Password: 123456)
INSERT INTO users (
    username, password_hash, employee_code, first_name, last_name, full_name, 
    nickname, email, division_id, position_id, employee_type, employment_status, 
    start_date, is_active, created_by
) VALUES (
    'admin',
    '$2b$10$jPpLFHeTibNaMPCr40x8.uYNG7EQgbP4VmEhnMUXPxFUujSzLO1Hu',
    'EMP001',
    'System',
    'Administrator',
    'System Administrator',
    'แอดมิน',
    'admin@company.local',
    1,
    1,
    'FULL_TIME',
    'ACTIVE',
    CURRENT_DATE,
    1,
    'SYSTEM'
) ON CONFLICT (username) DO NOTHING;

-- ผูก admin เป็น ADMIN role
INSERT INTO user_roles (user_id, role_id) VALUES (1, 1) ON CONFLICT DO NOTHING;

