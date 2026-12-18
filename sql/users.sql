-- =================================================================
-- 👥 Normalized Employee & Users Domain Schema (3NF)
-- รองรับทั้ง PostgreSQL และ MySQL (Dual DB Standard)
-- =================================================================

-- =================================================================
-- 1. PostgreSQL Schema
-- =================================================================

-- 🏢 1.1 ตารางฝ่าย / แผนก / สำนัก (Master Divisions)
CREATE TABLE IF NOT EXISTS divisions (
    division_id         SERIAL PRIMARY KEY,
    division_code       VARCHAR(50) UNIQUE,
    division_name       VARCHAR(255) NOT NULL,
    parent_id           INT,
    manager_user_id     INT,
    
    -- 🕒 7 ฟิลด์มาตรฐาน Audit Trail
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by          VARCHAR(100),
    updated_at          TIMESTAMP,
    updated_by          VARCHAR(100),
    deleted_at          TIMESTAMP,
    deleted_by          VARCHAR(100),
    is_active           SMALLINT DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_divisions_code ON divisions (division_code);
CREATE INDEX IF NOT EXISTS idx_divisions_parent ON divisions (parent_id);
COMMENT ON TABLE divisions IS 'ตารางฝ่าย/แผนก/สำนักขององค์กร (ใช้ในสายการอนุมัติใบลา)';

-- 💼 1.2 ตารางตำแหน่งงาน (Master Positions)
CREATE TABLE IF NOT EXISTS positions (
    position_id         SERIAL PRIMARY KEY,
    position_code       VARCHAR(50) UNIQUE,
    position_name       VARCHAR(255) NOT NULL,
    level               INT DEFAULT 1,
    
    -- 🕒 7 ฟิลด์มาตรฐาน Audit Trail
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by          VARCHAR(100),
    updated_at          TIMESTAMP,
    updated_by          VARCHAR(100),
    deleted_at          TIMESTAMP,
    deleted_by          VARCHAR(100),
    is_active           SMALLINT DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_positions_code ON positions (position_code);
COMMENT ON TABLE positions IS 'ตารางตำแหน่งงานและระดับความรับผิดชอบ';

-- 👤 1.3 ตารางพนักงานและบัญชีผู้ใช้งานหลัก (Core Users Table)
CREATE TABLE IF NOT EXISTS users (
    user_id             SERIAL PRIMARY KEY,
    username            VARCHAR(100) UNIQUE NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    
    -- ข้อมูลตัวตนพนักงาน
    employee_code       VARCHAR(50) UNIQUE,
    first_name          VARCHAR(100) NOT NULL,
    last_name           VARCHAR(100) NOT NULL,
    full_name           VARCHAR(255) NOT NULL,
    nickname            VARCHAR(50),
    avatar_url          VARCHAR(500),
    
    -- ข้อมูลการติดต่อ
    phone               VARCHAR(50),
    email               VARCHAR(255),
    address             TEXT,
    
    -- ความสัมพันธ์กับองค์กร (Foreign Keys)
    division_id         INT REFERENCES divisions(division_id) ON DELETE SET NULL,
    position_id         INT REFERENCES positions(position_id) ON DELETE SET NULL,
    
    -- ข้อมูลสถานะการจ้างงาน (สำคัญสำหรับคำนวณวันลา)
    employee_type       VARCHAR(50) DEFAULT 'FULL_TIME',
    employment_status   VARCHAR(50) DEFAULT 'ACTIVE',
    start_date          DATE,
    end_date            DATE,
    
    -- วันเวลาเข้าใช้งานล่าสุด
    last_login          TIMESTAMP,
    
    -- 🕒 7 ฟิลด์มาตรฐาน Audit Trail & Soft Delete
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by          VARCHAR(100),
    updated_at          TIMESTAMP,
    updated_by          VARCHAR(100),
    deleted_at          TIMESTAMP,
    deleted_by          VARCHAR(100),
    is_active           SMALLINT DEFAULT 1,
    permission_status   SMALLINT DEFAULT 1,
    permission_remark   TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE INDEX IF NOT EXISTS idx_users_emp_code ON users (employee_code);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_division ON users (division_id);
CREATE INDEX IF NOT EXISTS idx_users_position ON users (position_id);
COMMENT ON TABLE users IS 'ตารางข้อมูลพนักงานและบัญชีผู้ใช้งานระบบ';

-- 🚨 1.4 ตารางผู้ติดต่อฉุกเฉิน (1 User : Many Emergency Contacts)
CREATE TABLE IF NOT EXISTS user_emergency_contacts (
    contact_id          SERIAL PRIMARY KEY,
    user_id             INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    contact_name        VARCHAR(150) NOT NULL,
    relationship        VARCHAR(100),
    phone               VARCHAR(50) NOT NULL,
    phone_backup        VARCHAR(50),
    is_primary          SMALLINT DEFAULT 1,
    
    -- 🕒 Audit Trail
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by          VARCHAR(100),
    updated_at          TIMESTAMP,
    updated_by          VARCHAR(100)
);

CREATE INDEX IF NOT EXISTS idx_user_emergency_user_id ON user_emergency_contacts (user_id);
COMMENT ON TABLE user_emergency_contacts IS 'ตารางเก็บข้อมูลผู้ติดต่อฉุกเฉินของพนักงาน';

-- 🎓 1.5 ตารางประวัติการศึกษา (1 User : Many Educations)
CREATE TABLE IF NOT EXISTS user_educations (
    education_id        SERIAL PRIMARY KEY,
    user_id             INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    degree_level        VARCHAR(100) NOT NULL,
    institution_name    VARCHAR(255) NOT NULL,
    faculty             VARCHAR(255),
    major               VARCHAR(255),
    gpa                 VARCHAR(10),
    graduated_year      INT,
    
    -- 🕒 Audit Trail
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by          VARCHAR(100),
    updated_at          TIMESTAMP,
    updated_by          VARCHAR(100)
);

CREATE INDEX IF NOT EXISTS idx_user_educations_user_id ON user_educations (user_id);
COMMENT ON TABLE user_educations IS 'ตารางประวัติการศึกษาของพนักงาน';

-- =================================================================
-- 🌟 ข้อมูลเริ่มต้น (PostgreSQL Initial Seed Data)
-- =================================================================

-- 1. แผนกเริ่มต้น
INSERT INTO divisions (division_code, division_name, created_by)
VALUES ('IT', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'SYSTEM')
ON CONFLICT (division_code) DO NOTHING;

-- 2. ตำแหน่งเริ่มต้น
INSERT INTO positions (position_code, position_name, level, created_by)
VALUES ('SYS_ADMIN', 'ผู้ดูแลระบบ (System Administrator)', 10, 'SYSTEM')
ON CONFLICT (position_code) DO NOTHING;

-- 3. ผู้ดูแลระบบเริ่มต้น (รหัสผ่าน: 123456)
INSERT INTO users (
    username, password_hash, employee_code, first_name, last_name, full_name, 
    nickname, email, division_id, position_id, employee_type, employment_status, 
    start_date, is_active, created_by
)
VALUES (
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


/*
-- =================================================================
-- 2. MySQL Schema Alternative
-- =================================================================

CREATE TABLE IF NOT EXISTS `divisions` (
    `division_id` INT AUTO_INCREMENT PRIMARY KEY,
    `division_code` VARCHAR(50) UNIQUE NULL,
    `division_name` VARCHAR(255) NOT NULL,
    `parent_id` INT NULL,
    `manager_user_id` INT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    `deleted_at` DATETIME NULL,
    `deleted_by` VARCHAR(100) NULL,
    `is_active` SMALLINT DEFAULT 1,
    INDEX `idx_divisions_code` (`division_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `positions` (
    `position_id` INT AUTO_INCREMENT PRIMARY KEY,
    `position_code` VARCHAR(50) UNIQUE NULL,
    `position_name` VARCHAR(255) NOT NULL,
    `level` INT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    `deleted_at` DATETIME NULL,
    `deleted_by` VARCHAR(100) NULL,
    `is_active` SMALLINT DEFAULT 1,
    INDEX `idx_positions_code` (`position_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
    `user_id` INT AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(100) UNIQUE NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `employee_code` VARCHAR(50) UNIQUE NULL,
    `first_name` VARCHAR(100) NOT NULL,
    `last_name` VARCHAR(100) NOT NULL,
    `full_name` VARCHAR(255) NOT NULL,
    `nickname` VARCHAR(50) NULL,
    `avatar_url` VARCHAR(500) NULL,
    `phone` VARCHAR(50) NULL,
    `email` VARCHAR(255) NULL,
    `address` TEXT NULL,
    `division_id` INT NULL,
    `position_id` INT NULL,
    `employee_type` VARCHAR(50) DEFAULT 'FULL_TIME',
    `employment_status` VARCHAR(50) DEFAULT 'ACTIVE',
    `start_date` DATE NULL,
    `end_date` DATE NULL,
    `last_login` DATETIME NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    `deleted_at` DATETIME NULL,
    `deleted_by` VARCHAR(100) NULL,
    `is_active` SMALLINT DEFAULT 1,
    `permission_status` SMALLINT DEFAULT 1,
    `permission_remark` TEXT NULL,
    INDEX `idx_users_username` (`username`),
    INDEX `idx_users_emp_code` (`employee_code`),
    INDEX `idx_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_emergency_contacts` (
    `contact_id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `contact_name` VARCHAR(150) NOT NULL,
    `relationship` VARCHAR(100) NULL,
    `phone` VARCHAR(50) NOT NULL,
    `phone_backup` VARCHAR(50) NULL,
    `is_primary` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    INDEX `idx_user_emergency_user_id` (`user_id`),
    CONSTRAINT `fk_emergency_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_educations` (
    `education_id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `degree_level` VARCHAR(100) NOT NULL,
    `institution_name` VARCHAR(255) NOT NULL,
    `faculty` VARCHAR(255) NULL,
    `major` VARCHAR(255) NULL,
    `gpa` VARCHAR(10) NULL,
    `graduated_year` INT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    INDEX `idx_user_educations_user_id` (`user_id`),
    CONSTRAINT `fk_educations_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- MySQL Seed Data
INSERT IGNORE INTO `divisions` (`division_code`, `division_name`, `created_by`) VALUES ('IT', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'SYSTEM');
INSERT IGNORE INTO `positions` (`position_code`, `position_name`, `level`, `created_by`) VALUES ('SYS_ADMIN', 'ผู้ดูแลระบบ (System Administrator)', 10, 'SYSTEM');
INSERT IGNORE INTO `users` (`username`, `password_hash`, `employee_code`, `first_name`, `last_name`, `full_name`, `nickname`, `email`, `division_id`, `position_id`, `employee_type`, `employment_status`, `start_date`, `is_active`, `created_by`)
VALUES ('admin', '$2b$10$jPpLFHeTibNaMPCr40x8.uYNG7EQgbP4VmEhnMUXPxFUujSzLO1Hu', 'EMP001', 'System', 'Administrator', 'System Administrator', 'แอดมิน', 'admin@company.local', 1, 1, 'FULL_TIME', 'ACTIVE', CURDATE(), 1, 'SYSTEM');
*/
