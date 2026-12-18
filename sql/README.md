# 🗄️ SQL Schema & Scripts Directory

โฟลเดอร์นี้ใช้สำหรับเก็บไฟล์โครงสร้างตาราง (Table Schema), DDL Scripts, Migration และ Seed Data ของโปรเจกต์ Starter Template (PM_BACKEND) เพื่อให้อ่านและอ้างอิงโครงสร้าง Database ได้ง่ายและเป็นระเบียบ

### 🚀 สคริปต์รวมตั้งต้น (One-Click Master Init):
- **PostgreSQL**: `sql/init_core_postgres.sql` (รันไฟล์นี้ไฟล์เดียวได้ครบทั้ง 14 ตาราง + Index + Seed ข้อมูลเริ่มต้นทันที)
- **MySQL**: `sql/init_core_mysql.sql` (สำหรับโปรเจกต์ที่ใช้ MySQL 8.0+)

### 🏛️ รายการ Core Database Schemas (แยกตามโมดูล):
1. `uploads.sql`: ระบบอัปโหลดและจัดการไฟล์แนบ 19 ฟิลด์ (`uploadsService.linkFiles` + Tag Subquery)
2. `roles_permissions.sql`: ระบบบทบาทและสิทธิ์ RBAC (Permission Groups, Permissions, Roles, Role Permissions, User Roles, User Permissions)
3. `users.sql`: ระบบพนักงานมาตรฐาน 3NF (Divisions, Positions, Users, Emergency Contacts, Educations) พร้อม 7 ฟิลด์ Audit Trail & Soft Delete
4. `audit_logs.sql`: ระบบบันทึกประวัติการเปลี่ยนแปลงข้อมูล (Audit Logs / User Activity) รองรับ JSON/JSONB diff
5. `simple_banners.sql`: ตัวอย่าง CRUD โมดูลพร้อมการผูกไฟล์แนบ (Banner Images)

### 💡 หมายเหตุ:
- สคริปต์รองรับทั้ง **PostgreSQL** (Active) และ **MySQL** (Commented Alternative)
- ตารางทั้งหมดถูกออกแบบตามมาตรฐาน **ToolsAK** และชุด 7 ฟิลด์มาตรฐาน Audit Trail

