-- ====================================================================
-- 🛡️ RBAC Upgrade Migration Script (MySQL 8.0+)
-- เพิ่มคอลัมน์รองรับ Tree Hierarchy + Role/User Kill Switch
-- ====================================================================

ALTER TABLE `permission_groups`
  ADD COLUMN `parent_id` INT NULL AFTER `group_name`,
  ADD INDEX `idx_perm_groups_parent` (`parent_id`),
  ADD CONSTRAINT `fk_perm_group_parent_mig` FOREIGN KEY (`parent_id`) REFERENCES `permission_groups` (`group_id`) ON DELETE SET NULL;

ALTER TABLE `roles`
  ADD COLUMN `role_status` SMALLINT DEFAULT 1 AFTER `description`,
  ADD COLUMN `role_remark` TEXT NULL AFTER `role_status`;

UPDATE `roles` SET `role_status` = 1 WHERE `role_status` IS NULL;

ALTER TABLE `users`
  ADD COLUMN `permission_status` SMALLINT DEFAULT 1 AFTER `is_active`,
  ADD COLUMN `permission_remark` TEXT NULL AFTER `permission_status`;

UPDATE `users` SET `permission_status` = 1 WHERE `permission_status` IS NULL;
