import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { FncDB } from '../../database/fnc-db.service';
import { DbPoolService } from '../../database/db-pool.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
  ) {}

  private ph(index: number): string {
    return this.dbPool.getDbType() === 'postgres' ? `$${index}` : '?';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. ตรวจสอบว่าเป็น Public Route หรือไม่
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    // 2. ดึงรายการสิทธิ์ที่ Endpoint นี้ต้องการ
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // ถ้าไม่มีการกำหนด @RequirePermissions แปลว่าผ่านได้เลย (แค่ผ่าน JWT Auth ก็พอ)
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    // 3. ดึงข้อมูล User จาก Request
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('ไม่พบข้อมูลผู้ใช้งานหรือยังไม่ได้เข้าสู่ระบบ');
    }

    const userId = Number(user.userId || user.sub || user.id);
    if (!userId || Number.isNaN(userId)) {
      throw new ForbiddenException('ไม่พบรหัสผู้ใช้งานใน Token');
    }

    // 4. ตรวจสอบสถานะผู้ใช้งานและ Kill Switch จากฐานข้อมูลแบบ Real-time
    const userRows = await this.db.query(
      `SELECT user_id, is_active, permission_status, permission_remark, deleted_at
       FROM users
       WHERE user_id = ${this.ph(1)}
       LIMIT 1`,
      [userId],
    );

    if (
      userRows.length === 0 ||
      userRows[0].deleted_at ||
      Number(userRows[0].is_active) !== 1
    ) {
      throw new ForbiddenException(
        'บัญชีผู้ใช้งานนี้ถูกปิดใช้งานหรือถูกลบออกจากระบบแล้ว',
      );
    }

    if (
      userRows[0].permission_status !== undefined &&
      userRows[0].permission_status !== null &&
      Number(userRows[0].permission_status) !== 1
    ) {
      const reason = userRows[0].permission_remark
        ? `: ${userRows[0].permission_remark}`
        : '';
      throw new ForbiddenException(`บัญชีผู้ใช้งานถูกระงับสิทธิ์ชั่วคราว${reason}`);
    }

    // 5. ดึงบทบาท (Roles) ที่ยังเปิดใช้งานและไม่ถูกระงับ (is_active = 1 AND role_status = 1)
    const activeRolesRes = await this.db.query(
      `SELECT r.role_name
       FROM user_roles ur
       JOIN roles r ON ur.role_id = r.role_id
       WHERE ur.user_id = ${this.ph(1)}
         AND r.is_active = 1
         AND COALESCE(r.role_status, 1) = 1`,
      [userId],
    );
    const liveRoles: string[] = activeRolesRes.map((r: any) => String(r.role_name));
    request.user.roles = liveRoles;

    // 6. สิทธิ์พิเศษสำหรับผู้ดูแลระบบ (ADMIN / SUPER_ADMIN Bypass แบบ Real-time)
    const upperRoles = liveRoles.map((r) => r.toUpperCase());
    if (upperRoles.includes('ADMIN') || upperRoles.includes('SUPER_ADMIN')) {
      return true;
    }

    // 7. คำนวณสิทธิ์สุทธิจาก Roles + User Overrides (Real-time)
    const rolePermsRes = await this.db.query(
      `SELECT DISTINCT p.p_key
       FROM user_roles ur
       JOIN role_permissions rp ON ur.role_id = rp.role_id
       JOIN permissions p ON rp.permission_id = p.permission_id
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = ${this.ph(1)}
         AND p.is_active = 1
         AND r.is_active = 1
         AND COALESCE(r.role_status, 1) = 1`,
      [userId],
    );

    const effectiveSet = new Set<string>(
      rolePermsRes.map((p: any) => String(p.p_key)),
    );

    const overridesRes = await this.db.query(
      `SELECT p.p_key, up.is_deny
       FROM user_permissions up
       JOIN permissions p ON up.permission_id = p.permission_id
       WHERE up.user_id = ${this.ph(1)} AND p.is_active = 1`,
      [userId],
    );

    for (const ov of overridesRes) {
      if (Number(ov.is_deny) === 0) {
        effectiveSet.add(String(ov.p_key));
      } else {
        effectiveSet.delete(String(ov.p_key));
      }
    }

    const livePermissions = Array.from(effectiveSet);
    request.user.permissions = livePermissions;

    // 8. ตรวจสอบว่ามีสิทธิ์ครบตามที่ Endpoint นี้ระบุไว้หรือไม่
    const missing = requiredPermissions.filter(
      (p) => !effectiveSet.has(p),
    );

    if (missing.length > 0) {
      throw new ForbiddenException(
        `คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: ${missing.join(', ')})`,
      );
    }

    return true;
  }
}
