-- ====================================================================
-- 🛡️ RBAC Upgrade Migration Script (PostgreSQL)
-- เพิ่มคอลัมน์รองรับ Tree Hierarchy + Role/User Kill Switch
-- ปลอดภัย 100% (Idempotent: รันซ้ำได้ด้วย IF NOT EXISTS)
-- ====================================================================

-- 1. permission_groups: รองรับหมวดหมู่ซ้อนชั้น (parent_id)
ALTER TABLE permission_groups
  ADD COLUMN IF NOT EXISTS parent_id INT REFERENCES permission_groups(group_id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_perm_groups_parent ON permission_groups (parent_id);

-- 2. roles: เพิ่มสวิตช์ระงับสิทธิ์ของบทบาทชั่วคราว (role_status, role_remark)
ALTER TABLE roles
  ADD COLUMN IF NOT EXISTS role_status SMALLINT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS role_remark TEXT;

UPDATE roles SET role_status = 1 WHERE role_status IS NULL;

-- 3. users: เพิ่มสวิตช์ระงับสิทธิ์รายบุคคลชั่วคราว (Kill Switch: permission_status, permission_remark)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS permission_status SMALLINT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS permission_remark TEXT;

UPDATE users SET permission_status = 1 WHERE permission_status IS NULL;
