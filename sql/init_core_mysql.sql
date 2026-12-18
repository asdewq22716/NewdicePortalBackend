-- ====================================================================
-- 🚀 PM_BACKEND - MASTER CORE INITIAL DATABASE SCRIPT (MYSQL)
-- รันไฟล์นี้เพียงไฟล์เดียวบน MySQL (v8.0+) เพื่อสร้างทุกตารางและ Seed Data ตั้งต้น
-- ====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. ตาราง Audit Logs (ประวัติการกระทำ)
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
    INDEX `idx_audit_logs_created_at` (`created_at` DESC),
    INDEX `idx_audit_logs_action_type` (`action_type`),
    INDEX `idx_audit_logs_created_by` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. ตาราง Uploads (จัดการไฟล์แนบ)
CREATE TABLE IF NOT EXISTS `uploads` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `original_name` VARCHAR(255) NOT NULL,
    `saved_name` VARCHAR(255) NOT NULL,
    `path` VARCHAR(2000) NOT NULL,
    `mime_type` VARCHAR(100) NULL,
    `size` BIGINT NULL,
    `extension` VARCHAR(20) NULL,
    `ref_table` VARCHAR(50) NULL,
    `ref_id` INT NULL,
    `tag` VARCHAR(50) NULL,
    `sort_order` INT DEFAULT 1,
    `is_temp` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `deleted_at` DATETIME NULL,
    `deleted_by` VARCHAR(100) NULL,
    `is_active` SMALLINT DEFAULT 1,
    INDEX `idx_uploads_ref` (`ref_table`, `ref_id`),
    INDEX `idx_uploads_temp_cleanup` (`is_temp`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. ตาราง Permission Groups (กลุ่มสิทธิ์ - รองรับ Hierarchy parent_id)
CREATE TABLE IF NOT EXISTS `permission_groups` (
    `group_id` INT AUTO_INCREMENT PRIMARY KEY,
    `group_name` VARCHAR(100) NOT NULL UNIQUE,
    `parent_id` INT NULL,
    `sort_order` INT DEFAULT 0,
    `is_active` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_perm_groups_parent` (`parent_id`),
    CONSTRAINT `fk_perm_group_parent_init` FOREIGN KEY (`parent_id`) REFERENCES `permission_groups` (`group_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. ตาราง Permissions (กุญแจสิทธิ์)
CREATE TABLE IF NOT EXISTS `permissions` (
    `permission_id` INT AUTO_INCREMENT PRIMARY KEY,
    `p_key` VARCHAR(100) NOT NULL UNIQUE,
    `p_label` VARCHAR(255) NOT NULL,
    `group_id` INT NULL,
    `sort_order` INT DEFAULT 0,
    `is_active` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_permissions_key` (`p_key`),
    CONSTRAINT `fk_perm_group_init` FOREIGN KEY (`group_id`) REFERENCES `permission_groups` (`group_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. ตาราง Roles (บทบาท)
CREATE TABLE IF NOT EXISTS `roles` (
    `role_id` INT AUTO_INCREMENT PRIMARY KEY,
    `role_name` VARCHAR(100) NOT NULL UNIQUE,
    `description` TEXT NULL,
    `role_status` SMALLINT DEFAULT 1,
    `role_remark` TEXT NULL,
    `is_active` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. ตาราง Role Permissions (การผูกบทบาทกับสิทธิ์)
CREATE TABLE IF NOT EXISTS `role_permissions` (
    `role_id` INT NOT NULL,
    `permission_id` INT NOT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`role_id`, `permission_id`),
    CONSTRAINT `fk_rp_role_init` FOREIGN KEY (`role_id`) REFERENCES `roles` (`role_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_rp_perm_init` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`permission_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. ตาราง Divisions (ฝ่าย/แผนก)
CREATE TABLE IF NOT EXISTS `divisions` (
    `division_id` INT AUTO_INCREMENT PRIMARY KEY,
    `division_code` VARCHAR(50) NOT NULL UNIQUE,
    `division_name` VARCHAR(255) NOT NULL,
    `manager_user_id` INT NULL,
    `is_active` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. ตาราง Positions (ตำแหน่งงาน)
CREATE TABLE IF NOT EXISTS `positions` (
    `position_id` INT AUTO_INCREMENT PRIMARY KEY,
    `position_code` VARCHAR(50) NOT NULL UNIQUE,
    `position_name` VARCHAR(255) NOT NULL,
    `level` INT DEFAULT 1,
    `is_active` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. ตาราง Users (พนักงาน/ผู้ใช้งาน)
CREATE TABLE IF NOT EXISTS `users` (
    `user_id` INT AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(100) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `employee_code` VARCHAR(50) NULL UNIQUE,
    `first_name` VARCHAR(100) NOT NULL,
    `last_name` VARCHAR(100) NOT NULL,
    `full_name` VARCHAR(255) NOT NULL,
    `nickname` VARCHAR(50) NULL,
    `phone` VARCHAR(50) NULL,
    `email` VARCHAR(150) NULL,
    `address` TEXT NULL,
    `avatar_url` VARCHAR(1000) NULL,
    `division_id` INT NULL,
    `position_id` INT NULL,
    `employee_type` VARCHAR(50) DEFAULT 'FULL_TIME',
    `employment_status` VARCHAR(50) DEFAULT 'ACTIVE',
    `start_date` DATE NULL,
    `end_date` DATE NULL,
    `is_active` SMALLINT DEFAULT 1,
    `permission_status` SMALLINT DEFAULT 1,
    `permission_remark` TEXT NULL,
    `last_login` DATETIME NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    `deleted_at` DATETIME NULL,
    `deleted_by` VARCHAR(100) NULL,
    INDEX `idx_users_username` (`username`),
    INDEX `idx_users_is_active` (`is_active`),
    CONSTRAINT `fk_users_division_init` FOREIGN KEY (`division_id`) REFERENCES `divisions` (`division_id`) ON DELETE SET NULL,
    CONSTRAINT `fk_users_position_init` FOREIGN KEY (`position_id`) REFERENCES `positions` (`position_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. ตาราง User Roles (การผูกพนักงานกับบทบาท)
CREATE TABLE IF NOT EXISTS `user_roles` (
    `user_roles_id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `role_id` INT NOT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uq_user_role_init` (`user_id`, `role_id`),
    CONSTRAINT `fk_ur_user_init` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_ur_role_init` FOREIGN KEY (`role_id`) REFERENCES `roles` (`role_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. ตาราง User Permissions (สิทธิ์พิเศษ Override เฉพาะบุคคล)
CREATE TABLE IF NOT EXISTS `user_permissions` (
    `user_permissions_id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `permission_id` INT NOT NULL,
    `is_deny` SMALLINT DEFAULT 0,
    `remark` TEXT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uq_user_permission_init` (`user_id`, `permission_id`),
    CONSTRAINT `fk_up_user_init` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_up_perm_init` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`permission_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. ตาราง User Emergency Contacts (ผู้ติดต่อฉุกเฉิน)
CREATE TABLE IF NOT EXISTS `user_emergency_contacts` (
    `contact_id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `contact_name` VARCHAR(255) NOT NULL,
    `relationship` VARCHAR(100) NULL,
    `phone` VARCHAR(50) NOT NULL,
    `phone_backup` VARCHAR(50) NULL,
    `is_primary` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    CONSTRAINT `fk_uec_user_init` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. ตาราง User Educations (ประวัติการศึกษา)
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
    CONSTRAINT `fk_uedu_user_init` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. ตาราง Simple Banners (โมดูลตัวอย่าง)
CREATE TABLE IF NOT EXISTS `simple_banners` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `title` VARCHAR(255) NULL,
    `title_th` VARCHAR(255) NULL,
    `title_en` VARCHAR(255) NULL,
    `link_url` VARCHAR(1000) NULL,
    `start_date` DATETIME NULL,
    `end_date` DATETIME NULL,
    `sort_order` INT DEFAULT 1,
    `is_active` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `created_by` VARCHAR(100) NULL,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    `updated_by` VARCHAR(100) NULL,
    `deleted_at` DATETIME NULL,
    `deleted_by` VARCHAR(100) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ====================================================================
-- 🌟 SEED DATA เริ่มต้น
-- ====================================================================

INSERT IGNORE INTO `permission_groups` (`group_name`, `sort_order`) VALUES 
('ระบบจัดการพนักงานและผู้ใช้งาน', 1), ('ระบบจัดการบทบาทและสิทธิ์', 2), ('ระบบจัดการไฟล์แนบ', 3);

INSERT IGNORE INTO `permissions` (`p_key`, `p_label`, `group_id`, `sort_order`) VALUES 
('users.view', 'ดูรายชื่อและข้อมูลพนักงาน', 1, 1),
('users.manage', 'สร้าง แก้ไข และลบข้อมูลพนักงาน', 1, 2),
('roles.view', 'ดูรายการบทบาทและสิทธิ์', 2, 1),
('roles.manage', 'สร้าง แก้ไขบทบาท และกำหนดสิทธิ์', 2, 2),
('uploads.view', 'ดูรายการและดาวน์โหลดไฟล์แนบ', 3, 1),
('uploads.manage', 'อัปโหลดและจัดการลบไฟล์แนบ', 3, 2);

INSERT IGNORE INTO `roles` (`role_name`, `description`) VALUES 
('ADMIN', 'ผู้ดูแลระบบสูงสุด สามารถเข้าถึงและจัดการได้ทุกเมนู'),
('MANAGER', 'หัวหน้างาน สามารถดูข้อมูลทีมและดาวน์โหลดไฟล์ได้'),
('EMPLOYEE', 'พนักงานทั่วไป สามารถดูโปรไฟล์และดาวน์โหลดไฟล์ได้');

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`) SELECT 1, permission_id FROM `permissions`;
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`) SELECT 2, permission_id FROM `permissions` WHERE `p_key` IN ('users.view', 'uploads.view');
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`) SELECT 3, permission_id FROM `permissions` WHERE `p_key` IN ('uploads.view');

INSERT IGNORE INTO `divisions` (`division_code`, `division_name`, `created_by`) VALUES 
('IT', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'SYSTEM');

INSERT IGNORE INTO `positions` (`position_code`, `position_name`, `level`, `created_by`) VALUES 
('SYS_ADMIN', 'ผู้ดูแลระบบ (System Administrator)', 10, 'SYSTEM');

INSERT IGNORE INTO `users` (
    `username`, `password_hash`, `employee_code`, `first_name`, `last_name`, `full_name`, 
    `nickname`, `email`, `division_id`, `position_id`, `employee_type`, `employment_status`, 
    `start_date`, `is_active`, `created_by`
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
    CURDATE(),
    1,
    'SYSTEM'
);

INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`) VALUES (1, 1);

