import { Injectable, Logger } from '@nestjs/common';
import { FncDB } from '../database/fnc-db.service';
import { DbPoolService } from '../database/db-pool.service';
import { CreateAuditLogOptions, FindAuditLogsOptions } from './audit-log.interface';

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
  ) {}

  /**
   * 🚀 บันทึก Audit Log แบบ Fire-and-Forget (Non-blocking)
   * ไม่บล็อกการทำงานหลัก และไม่ทำให้ Transaction หลักพังหาก Log บันทึกไม่สำเร็จ
   */
  log(options: CreateAuditLogOptions): void {
    this.writeLog(options).catch((err) => {
      this.logger.warn(
        `Failed to write audit log for [${options.moduleName} - ${options.actionType}]: ${err.message}`,
      );
    });
  }

  /**
   * ⏳ บันทึก Audit Log แบบรอผลลัพธ์ (Awaitable)
   */
  async logAsync(options: CreateAuditLogOptions): Promise<any> {
    try {
      return await this.writeLog(options);
    } catch (err: any) {
      this.logger.warn(
        `Failed to write audit log [${options.moduleName} - ${options.actionType}]: ${err.message}`,
      );
      return null;
    }
  }

  /**
   * 🔍 ค้นหาประวัติ Audit Log สำหรับตรวจสอบย้อนหลัง
   */
  async findLogs(options: FindAuditLogsOptions = {}): Promise<any[]> {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const params: any[] = [];
    let sql = `SELECT * FROM audit_logs WHERE 1=1`;

    if (options.moduleName) {
      params.push(options.moduleName);
      sql += ` AND module_name = ${isPg ? `$${params.length}` : '?'}`;
    }

    if (options.recordId !== undefined && options.recordId !== null) {
      params.push(String(options.recordId));
      sql += ` AND record_id = ${isPg ? `$${params.length}` : '?'}`;
    }

    if (options.actionType) {
      params.push(options.actionType);
      sql += ` AND action_type = ${isPg ? `$${params.length}` : '?'}`;
    }

    if (options.createdBy) {
      params.push(options.createdBy);
      sql += ` AND created_by = ${isPg ? `$${params.length}` : '?'}`;
    }

    sql += ` ORDER BY created_at DESC`;

    const limit = options.limit || 50;
    params.push(limit);
    sql += ` LIMIT ${isPg ? `$${params.length}` : '?'}`;

    if (options.offset) {
      params.push(options.offset);
      sql += ` OFFSET ${isPg ? `$${params.length}` : '?'}`;
    }

    return this.db.query(sql, params);
  }

  // =================================================================
  // 🧩 Private Core Writer & Extractors
  // =================================================================

  private async writeLog(options: CreateAuditLogOptions): Promise<any> {
    const req = options.req;

    // 1. ดึง IP Address
    const ipAddress =
      options.ipAddress ||
      (req
        ? req.headers?.['x-forwarded-for']?.toString().split(',')[0].trim() ||
          req.ip ||
          req.socket?.remoteAddress ||
          null
        : null);

    // 2. ดึง User Agent
    const userAgent =
      options.userAgent || (req ? req.headers?.['user-agent'] || null : null);

    // 3. ดึงชื่อผู้ทำรายการ (จาก JWT req.user หรือ parameter)
    const createdBy =
      options.createdBy ||
      req?.user?.username ||
      req?.user?.userId ||
      req?.user?.id ||
      'SYSTEM';

    // 4. แปลง payload ให้เหมาะสมกับ DB Type
    const dbType = this.dbPool.getDbType();
    let payload = options.payload;
    if (payload !== undefined && payload !== null) {
      if (dbType === 'mysql' && typeof payload === 'object') {
        payload = JSON.stringify(payload);
      }
    } else {
      payload = null;
    }

    const logData: Record<string, any> = {
      action_type: options.actionType,
      module_name: options.moduleName,
      record_id:
        options.recordId !== undefined && options.recordId !== null
          ? String(options.recordId)
          : null,
      payload,
      remark: options.remark || null,
      ip_address: ipAddress ? String(ipAddress).substring(0, 45) : null,
      user_agent: userAgent ? String(userAgent) : null,
      created_by: String(createdBy).substring(0, 100),
    };

    return this.db.insert('audit_logs', logData);
  }
}
