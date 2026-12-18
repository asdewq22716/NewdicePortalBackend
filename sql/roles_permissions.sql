-- ====================================================================
-- 🛡️ Roles & Permissions (RBAC) System Schema - Global Model (No Org)
-- Database: PostgreSQL & MySQL (Dual DB Standard)
-- File: sql/roles_permissions.sql
-- ====================================================================

-- ====================================================================
-- 1. PostgreSQL Schema
-- ====================================================================

-- 1.1 ตารางกลุ่มของสิทธิ์ (Permission Groups - รองรับ Hierarchy parent_id)
CREATE TABLE IF NOT EXISTS permission_groups (
    group_id            SERIAL PRIMARY KEY,
    group_name          VARCHAR(100) NOT NULL UNIQUE,
    parent_id           INT REFERENCES permission_groups(group_id) ON DELETE SET NULL,
    sort_order          INT DEFAULT 0,
    is_active           SMALLINT DEFAULT 1,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_perm_groups_sort ON permission_groups (sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_perm_groups_parent ON permission_groups (parent_id);
COMMENT ON TABLE permission_groups IS 'ตารางกลุ่มของสิทธิ์การใช้งาน (สำหรับแสดงผลแบบหมวดหมู่)';

-- 1.2 ตารางสิทธิ์การเข้าถึง (Permissions)
CREATE TABLE IF NOT EXISTS permissions (
    permission_id       SERIAL PRIMARY KEY,
    p_key               VARCHAR(100) NOT NULL UNIQUE,
    p_label             VARCHAR(255) NOT NULL,
    group_id            INT REFERENCES permission_groups(group_id) ON DELETE SET NULL,
    sort_order          INT DEFAULT 0,
    is_active           SMALLINT DEFAULT 1,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_permissions_key ON permissions (p_key);
CREATE INDEX IF NOT EXISTS idx_permissions_group ON permissions (group_id);
COMMENT ON TABLE permissions IS 'ตารางกุญแจสิทธิ์การใช้งานของระบบ (p_key)';

-- 1.3 ตารางบทบาทหน้าที่ (Roles)
CREATE TABLE IF NOT EXISTS roles (
    role_id             SERIAL PRIMARY KEY,
    role_name           VARCHAR(100) NOT NULL UNIQUE,
    description         TEXT,
    role_status         SMALLINT DEFAULT 1,
    role_remark         TEXT,
    is_active           SMALLINT DEFAULT 1,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_roles_name ON roles (role_name);
COMMENT ON TABLE roles IS 'ตารางนิยามบทบาทหน้าที่ของผู้ใช้งาน (เช่น ADMIN, MANAGER, EMPLOYEE)';

-- 1.4 ตารางจับคู่บทบาทกับสิทธิ์ (Role Permissions)
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id             INT NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    permission_id       INT NOT NULL REFERENCES permissions(permission_id) ON DELETE CASCADE,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (role_id, permission_id)
);

COMMENT ON TABLE role_permissions IS 'ตารางจับคู่บทบาทกับสิทธิ์การใช้งาน';

-- 1.5 ตารางกำหนดบทบาทให้ผู้ใช้งาน (User Roles)
CREATE TABLE IF NOT EXISTS user_roles (
    user_id             INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    role_id             INT NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id)
);

COMMENT ON TABLE user_roles IS 'ตารางจับคู่ผู้ใช้งานเข้ากับบทบาท';

-- 1.6 ตารางให้สิทธิ์พิเศษเฉพาะบุคคล (User Permissions Override - Global)
CREATE TABLE IF NOT EXISTS user_permissions (
    user_permissions_id SERIAL PRIMARY KEY,
    user_id             INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    permission_id       INT NOT NULL REFERENCES permissions(permission_id) ON DELETE CASCADE,
    is_deny             SMALLINT DEFAULT 0,
    remark              TEXT,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_permission UNIQUE (user_id, permission_id)
);

CREATE INDEX IF NOT EXISTS idx_user_perms_user ON user_permissions (user_id);
COMMENT ON TABLE user_permissions IS 'ตารางให้สิทธิ์พิเศษเฉพาะบุคคล (Override: 0 = อนุญาตพิเศษ, 1 = ห้ามใช้งานพิเศษ)';

-- ====================================================================
-- 🌟 PostgreSQL Initial Seed Data
-- ====================================================================

-- 1. กลุ่มสิทธิ์เริ่มต้น
INSERT INTO permission_groups (group_name, sort_order)
VALUES 
    ('ระบบจัดการพนักงานและผู้ใช้งาน', 1),
    ('ระบบจัดการบทบาทและสิทธิ์', 2),
    ('ระบบจัดการไฟล์แนบ', 3)
ON CONFLICT (group_name) DO NOTHING;

-- 2. กุญแจสิทธิ์เริ่มต้น (Permissions)
INSERT INTO permissions (p_key, p_label, group_id, sort_order)
VALUES 
    -- กลุ่มผู้ใช้งาน
    ('users.view', 'ดูรายชื่อและข้อมูลพนักงาน', 1, 1),
    ('users.manage', 'สร้าง แก้ไข และลบข้อมูลพนักงาน', 1, 2),
    
    -- กลุ่มบทบาทและสิทธิ์
    ('roles.view', 'ดูรายการบทบาทและสิทธิ์', 2, 1),
    ('roles.manage', 'สร้าง แก้ไขบทบาท และกำหนดสิทธิ์', 2, 2),
    
    -- กลุ่มระบบไฟล์แนบ
    ('uploads.view', 'ดูรายการและดาวน์โหลดไฟล์แนบ', 3, 1),
    ('uploads.manage', 'อัปโหลดและจัดการลบไฟล์แนบ', 3, 2)
ON CONFLICT (p_key) DO NOTHING;

-- 3. บทบาทเริ่มต้น (Roles)
INSERT INTO roles (role_name, description)
VALUES 
    ('ADMIN', 'ผู้ดูแลระบบสูงสุด สามารถเข้าถึงและจัดการได้ทุกเมนู'),
    ('MANAGER', 'หัวหน้างาน สามารถดูข้อมูลทีมและดาวน์โหลดไฟล์ได้'),
    ('EMPLOYEE', 'พนักงานทั่วไป สามารถดูโปรไฟล์และดาวน์โหลดไฟล์ได้')
ON CONFLICT (role_name) DO NOTHING;

-- 4. ผูกสิทธิ์ให้บทบาท ADMIN (ได้สิทธิ์ทั้งหมด)
INSERT INTO role_permissions (role_id, permission_id)
SELECT 1, permission_id FROM permissions
ON CONFLICT DO NOTHING;

-- 5. ผูกสิทธิ์ให้บทบาท MANAGER
INSERT INTO role_permissions (role_id, permission_id)
SELECT 2, permission_id FROM permissions 
WHERE p_key IN ('users.view', 'uploads.view')
ON CONFLICT DO NOTHING;

-- 6. ผูกสิทธิ์ให้บทบาท EMPLOYEE
INSERT INTO role_permissions (role_id, permission_id)
SELECT 3, permission_id FROM permissions 
WHERE p_key IN ('uploads.view')
ON CONFLICT DO NOTHING;

-- 7. ผูกผู้ใช้ admin (user_id = 1) เข้ากับบทบาท ADMIN
INSERT INTO user_roles (user_id, role_id)
VALUES (1, 1)
ON CONFLICT DO NOTHING;


/*
-- ====================================================================
-- 2. MySQL Schema Alternative
-- ====================================================================

CREATE TABLE IF NOT EXISTS `permission_groups` (
    `group_id` INT AUTO_INCREMENT PRIMARY KEY,
    `group_name` VARCHAR(100) NOT NULL UNIQUE,
    `parent_id` INT NULL,
    `sort_order` INT DEFAULT 0,
    `is_active` SMALLINT DEFAULT 1,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_perm_groups_parent` (`parent_id`),
    CONSTRAINT `fk_perm_group_parent` FOREIGN KEY (`parent_id`) REFERENCES `permission_groups` (`group_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
    CONSTRAINT `fk_perm_group` FOREIGN KEY (`group_id`) REFERENCES `permission_groups` (`group_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

CREATE TABLE IF NOT EXISTS `role_permissions` (
    `role_id` INT NOT NULL,
    `permission_id` INT NOT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`role_id`, `permission_id`),
    CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`role_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_rp_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`permission_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_roles` (
    `user_id` INT NOT NULL,
    `role_id` INT NOT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`user_id`, `role_id`),
    CONSTRAINT `fk_ur_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_ur_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`role_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_permissions` (
    `user_permissions_id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `permission_id` INT NOT NULL,
    `is_deny` SMALLINT DEFAULT 0,
    `remark` TEXT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uq_user_permission` (`user_id`, `permission_id`),
    CONSTRAINT `fk_up_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_up_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`permission_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- MySQL Seed Data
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
INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`) VALUES (1, 1);
*/

