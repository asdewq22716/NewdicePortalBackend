import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Decorator กำหนดกุญแจสิทธิ์ (p_key) ที่จำเป็นสำหรับการเข้าถึง API Endpoint
 * ตัวอย่างการใช้งาน:
 * @RequirePermissions('users.view')
 * @RequirePermissions('users.view', 'users.manage')
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

