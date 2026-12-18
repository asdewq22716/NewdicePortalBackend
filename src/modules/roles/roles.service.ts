import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  FncDB,
  DbPoolService,
  FncCustom,
  AuditLogService,
} from '../../toolsAK';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRoleStatusDto } from './dto/update-role-status.dto';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';

@Injectable()
export class RolesService {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
    private readonly auditLog: AuditLogService,
  ) {}

  private ph(index: number): string {
    return this.dbPool.getDbType() === 'postgres' ? `$${index}` : '?';
  }

  // =================================================================
  // 📋 1. FIND ALL: ดึงบทบาททั้งหมด พร้อมรายการสิทธิ์ที่ผูกอยู่
  // =================================================================
  async findAll() {
    const rolesSql = `
      SELECT role_id, role_name, description,
             COALESCE(role_status, 1) AS role_status, role_remark,
             is_active, created_at, updated_at
      FROM roles
      WHERE is_active = 1
      ORDER BY role_id ASC
    `;
    const roles = await this.db.query(rolesSql);

    // ดึงสิทธิ์ทั้งหมดที่ผูกอยู่กับแต่ละ Role
    const permsSql = `
      SELECT rp.role_id, p.permission_id, p.p_key, p.p_label
      FROM role_permissions rp
      JOIN permissions p ON rp.permission_id = p.permission_id
      WHERE p.is_active = 1
      ORDER BY p.sort_order ASC, p.permission_id ASC
    `;
    const rolePerms = await this.db.query(permsSql);

    // ประกอบร่าง Permissions เข้ากับแต่ละ Role
    return roles.map((r: any) => {
      const perms = rolePerms.filter(
        (rp: any) => Number(rp.role_id) === Number(r.role_id),
      );
      return {
        roleId: Number(r.role_id),
        roleName: r.role_name,
        description: r.description,
        roleStatus: Number(r.role_status ?? 1),
        roleRemark: r.role_remark ?? null,
        isActive: Number(r.is_active ?? 1),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        permissionCount: perms.length,
        permissions: perms.map((p: any) => ({
          permissionId: Number(p.permission_id),
          pKey: p.p_key,
          pLabel: p.p_label,
        })),
      };
    });
  }

  // =================================================================
  // 🔍 2. FIND ONE: ดึงข้อมูลบทบาทรายตัวพร้อมสิทธิ์
  // =================================================================
  async findOne(id: number) {
    const roleRes = await this.db.query(
      `SELECT role_id, role_name, description,
              COALESCE(role_status, 1) AS role_status, role_remark,
              is_active, created_at, updated_at
       FROM roles
       WHERE role_id = ${this.ph(1)} AND is_active = 1`,
      [id],
    );

    if (roleRes.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลบทบาทรหัส ${id}`);
    }

    const role = roleRes[0];

    const permsSql = `
      SELECT p.permission_id, p.p_key, p.p_label, p.group_id
      FROM role_permissions rp
      JOIN permissions p ON rp.permission_id = p.permission_id
      WHERE rp.role_id = ${this.ph(1)} AND p.is_active = 1
      ORDER BY p.sort_order ASC, p.permission_id ASC
    `;
    const permissions = await this.db.query(permsSql, [id]);

    return {
      roleId: Number(role.role_id),
      roleName: role.role_name,
      description: role.description,
      roleStatus: Number(role.role_status ?? 1),
      roleRemark: role.role_remark ?? null,
      isActive: Number(role.is_active ?? 1),
      createdAt: role.created_at,
      updatedAt: role.updated_at,
      permissions,
    };
  }

  // =================================================================
  // ➕ 3. CREATE: สร้างบทบาทใหม่ (หรือชุบชีวิตตัวที่เคยลบ) พร้อมผูกสิทธิ์เริ่มต้น
  // =================================================================
  async create(dto: CreateRoleDto, currentUsername: string, req?: any) {
    const trimmedRoleName = dto.roleName.trim().toUpperCase();

    // 1. ตรวจสอบชื่อบทบาทซ้ำ
    const existing = await this.db.query(
      `SELECT * FROM roles WHERE UPPER(role_name) = ${this.ph(1)}`,
      [trimmedRoleName],
    );

    if (existing.length > 0) {
      // ถ้าตัวเดิมเคยโดน Soft Delete ให้ชุบชีวิตกลับมา
      if (Number(existing[0].is_active) === 0) {
        const roleId = Number(existing[0].role_id);
        const nowBangkok = FncCustom.dateNowBangkokString();
        const client = await this.db.startTransaction();
        try {
          await this.db.update(
            'roles',
            {
              is_active: 1,
              role_status: dto.roleStatus ?? 1,
              role_remark: dto.roleRemark ?? null,
              description: dto.description || existing[0].description,
              updated_at: nowBangkok,
            },
            { role_id: roleId },
            client,
          );

          if (dto.permissionIds && dto.permissionIds.length > 0) {
            await this.db.queryTx(
              client,
              `DELETE FROM role_permissions WHERE role_id = ${this.ph(1)}`,
              [roleId],
            );
            for (const pid of dto.permissionIds) {
              await this.db.insert(
                'role_permissions',
                { role_id: roleId, permission_id: pid, created_at: nowBangkok },
                client,
              );
            }
          }

          await this.db.commit(client);

          this.auditLog.log({
            actionType: 'CREATE',
            moduleName: 'roles',
            recordId: roleId,
            payload: { oldData: existing[0], newData: dto },
            remark: `นำบทบาท "${trimmedRoleName}" ที่เคยลบกลับมาใช้งานใหม่`,
            createdBy: currentUsername,
            req,
          });

          return {
            roleId,
            roleName: trimmedRoleName,
            message: 'นำบทบาทเดิมที่เคยปิดใช้งานกลับมาเปิดใหม่อีกครั้ง',
          };
        } catch (error) {
          await this.db.rollback(client);
          throw error;
        }
      }
      throw new BadRequestException(`ชื่อบทบาท '${trimmedRoleName}' มีอยู่ในระบบแล้ว`);
    }

    const client = await this.db.startTransaction();
    try {
      // 2. บันทึกบทบาทลงตาราง roles
      const nowBangkok = FncCustom.dateNowBangkokString();
      const insertData = {
        role_name: trimmedRoleName,
        description: dto.description || null,
        role_status: dto.roleStatus !== undefined ? Number(dto.roleStatus) : 1,
        role_remark: dto.roleRemark || null,
        is_active: 1,
        created_at: nowBangkok,
        updated_at: nowBangkok,
      };

      const newRole = await this.db.insert('roles', insertData, client);
      const roleId = Number(newRole?.role_id || newRole?.insertId || newRole?.id);

      // 3. ผูกสิทธิ์เริ่มต้น (ถ้ามีระบุ)
      if (dto.permissionIds && dto.permissionIds.length > 0) {
        for (const pid of dto.permissionIds) {
          await this.db.insert(
            'role_permissions',
            { role_id: roleId, permission_id: pid, created_at: nowBangkok },
            client,
          );
        }
      }

      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'CREATE',
        moduleName: 'roles',
        recordId: roleId,
        payload: { newData: { roleId, ...insertData, permissionIds: dto.permissionIds ?? [] } },
        remark: `สร้างบทบาทใหม่ "${trimmedRoleName}"`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(`สร้างบทบาทใหม่ ${trimmedRoleName} (ID: ${roleId}) สำเร็จ`);

      return {
        roleId,
        roleName: trimmedRoleName,
        message: 'สร้างบทบาทใหม่สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการสร้างบทบาท: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // ✏️ 4. UPDATE: แก้ไขข้อมูลบทบาท
  // =================================================================
  async update(id: number, dto: UpdateRoleDto, currentUsername: string, req?: any) {
    const existingRows = await this.db.query(
      `SELECT * FROM roles WHERE role_id = ${this.ph(1)} LIMIT 1`,
      [id],
    );
    if (existingRows.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลบทบาทรหัส ${id}`);
    }
    const oldData = existingRows[0];

    // ตรวจสอบชื่อซ้ำ (ถ้ามีส่ง roleName มาใหม่)
    if (dto.roleName) {
      const trimmed = dto.roleName.trim().toUpperCase();
      const dup = await this.db.query(
        `SELECT 1 FROM roles WHERE UPPER(role_name) = ${this.ph(1)} AND role_id != ${this.ph(2)}`,
        [trimmed, id],
      );
      if (dup.length > 0) {
        throw new BadRequestException(`ชื่อบทบาท '${trimmed}' ถูกใช้งานแล้ว`);
      }
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    const updateData: Record<string, any> = { updated_at: nowBangkok };
    if (dto.roleName) updateData.role_name = dto.roleName.trim().toUpperCase();
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.roleStatus !== undefined) updateData.role_status = Number(dto.roleStatus);
    if (dto.roleRemark !== undefined) updateData.role_remark = dto.roleRemark;
    if (dto.isActive !== undefined) updateData.is_active = Number(dto.isActive);

    const client = await this.db.startTransaction();
    try {
      await this.db.update('roles', updateData, { role_id: id }, client);
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'roles',
        recordId: id,
        payload: { oldData, newData: updateData },
        remark: `แก้ไขบทบาท "${updateData.role_name ?? oldData.role_name}"`,
        createdBy: currentUsername,
        req,
      });

      return {
        roleId: id,
        message: 'แก้ไขข้อมูลบทบาทสำเร็จเรียบร้อยแล้ว',
      };
    } catch (error) {
      await this.db.rollback(client);
      throw error;
    }
  }

  // =================================================================
  // 🛑 5. UPDATE STATUS: ระงับหรือเปิดคืนสิทธิ์ของบทบาทชั่วคราว (Role Kill Switch)
  // =================================================================
  async updateRoleStatus(
    id: number,
    dto: UpdateRoleStatusDto,
    currentUsername: string,
    req?: any,
  ) {
    const existingRows = await this.db.query(
      `SELECT role_id, role_name, COALESCE(role_status, 1) AS role_status, role_remark, is_active
       FROM roles
       WHERE role_id = ${this.ph(1)} AND is_active = 1
       LIMIT 1`,
      [id],
    );
    if (existingRows.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลบทบาทรหัส ${id}`);
    }

    const oldData = existingRows[0];
    if (
      String(oldData.role_name).toUpperCase() === 'ADMIN' &&
      Number(dto.roleStatus) === 0
    ) {
      throw new BadRequestException('ไม่สามารถระงับสิทธิ์บทบาท ADMIN หลักของระบบได้');
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    const updateData = {
      role_status: Number(dto.roleStatus),
      role_remark: dto.roleRemark ?? null,
      updated_at: nowBangkok,
    };

    const client = await this.db.startTransaction();
    try {
      await this.db.update('roles', updateData, { role_id: id }, client);
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'roles',
        recordId: id,
        payload: { oldData, newData: updateData },
        remark:
          Number(dto.roleStatus) === 0
            ? `ระงับสิทธิ์บทบาท "${oldData.role_name}" ชั่วคราว`
            : `เปิดคืนสิทธิ์บทบาท "${oldData.role_name}"`,
        createdBy: currentUsername,
        req,
      });

      return {
        roleId: id,
        roleStatus: Number(dto.roleStatus),
        roleRemark: dto.roleRemark ?? null,
        message:
          Number(dto.roleStatus) === 0
            ? 'ระงับสิทธิ์ของบทบาทนี้ชั่วคราวเรียบร้อยแล้ว (มีผลทันที)'
            : 'เปิดคืนสิทธิ์ของบทบาทนี้เรียบร้อยแล้ว',
      };
    } catch (error) {
      await this.db.rollback(client);
      throw error;
    }
  }

  // =================================================================
  // 🔑 6. ASSIGN PERMISSIONS: บันทึก/ซิงก์รายการสิทธิ์ให้กับบทบาท
  // =================================================================
  async assignPermissions(
    id: number,
    dto: AssignPermissionsDto,
    currentUsername: string,
    req?: any,
  ) {
    const exists = await this.db.exists('roles', { role_id: id, is_active: 1 });
    if (!exists) {
      throw new NotFoundException(`ไม่พบข้อมูลบทบาทรหัส ${id}`);
    }

    const oldPerms = await this.db.query(
      `SELECT permission_id FROM role_permissions WHERE role_id = ${this.ph(1)}`,
      [id],
    );
    const oldPermissionIds = oldPerms.map((p: any) => Number(p.permission_id));

    const client = await this.db.startTransaction();
    try {
      // 1. ลบสิทธิ์เดิมของ Role นี้ทิ้งทั้งหมด
      await this.db.queryTx(
        client,
        `DELETE FROM role_permissions WHERE role_id = ${this.ph(1)}`,
        [id],
      );

      // 2. บันทึกสิทธิ์ชุดใหม่เข้าไป
      const nowBangkok = FncCustom.dateNowBangkokString();
      if (dto.permissionIds && dto.permissionIds.length > 0) {
        for (const pid of dto.permissionIds) {
          await this.db.insert(
            'role_permissions',
            { role_id: id, permission_id: pid, created_at: nowBangkok },
            client,
          );
        }
      }

      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'role_permissions',
        recordId: id,
        payload: {
          oldData: { permissionIds: oldPermissionIds },
          newData: { permissionIds: dto.permissionIds },
        },
        remark: `อัปเดตสิทธิ์ประจำบทบาท ID: ${id} (${dto.permissionIds.length} สิทธิ์)`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(
        `บันทึกสิทธิ์ให้กับบทบาท ID: ${id} (${dto.permissionIds.length} สิทธิ์) สำเร็จ`,
      );

      return {
        roleId: id,
        permissionCount: dto.permissionIds.length,
        message: 'บันทึกสิทธิ์ประจำบทบาทสำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการผูกสิทธิ์ให้บทบาท: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // 🗑️ 7. REMOVE: ลบบทบาท (Soft Delete)
  // =================================================================
  async remove(id: number, currentUsername: string, req?: any) {
    // ป้องกันการลบ Role ADMIN พื้นฐานของระบบ
    const roleRes = await this.db.query(
      `SELECT * FROM roles WHERE role_id = ${this.ph(1)}`,
      [id],
    );
    if (roleRes.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลบทบาทรหัส ${id}`);
    }

    if (String(roleRes[0].role_name).toUpperCase() === 'ADMIN') {
      throw new BadRequestException('ไม่สามารถลบบทบาท ADMIN หลักของระบบได้');
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    const client = await this.db.startTransaction();
    try {
      await this.db.update(
        'roles',
        { is_active: 0, updated_at: nowBangkok },
        { role_id: id },
        client,
      );
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'DELETE',
        moduleName: 'roles',
        recordId: id,
        payload: { oldData: roleRes[0] },
        remark: `ลบบทบาท "${roleRes[0].role_name}" (Soft Delete)`,
        createdBy: currentUsername,
        req,
      });

      return {
        roleId: id,
        message: 'ลบบทบาทสำเร็จเรียบร้อยแล้ว',
      };
    } catch (error) {
      await this.db.rollback(client);
      throw error;
    }
  }
}
