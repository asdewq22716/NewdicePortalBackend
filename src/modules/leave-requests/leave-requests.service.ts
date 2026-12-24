import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DbPoolService, FncCustom, FncDB } from '../../toolsAK';
import { CreateLeaveRequestDto } from './dto/leave-request.dto';

@Injectable()
export class LeaveRequestsService {
  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
  ) {}

  private ph(index: number): string {
    return this.dbPool.getDbType() === 'mysql' ? '?' : `$${index}`;
  }

  private mapRow(r: any) {
    return {
      leaveRequestId: Number(r.leave_request_id),
      userId: Number(r.user_id),
      username: r.username,
      fullName: r.full_name,
      employeeCode: r.employee_code,
      leaveTypeId: Number(r.leave_type_id),
      leaveTypeCode: r.leave_type_code,
      leaveTypeName: r.leave_type_name,
      leaveTypeColor: r.leave_type_color || '#4f46e5',
      startDate: r.start_date,
      endDate: r.end_date,
      leaveDurationType: r.leave_duration_type || 'FULL_DAY',
      totalDays: Number(r.total_days),
      totalHours: Number(r.total_hours),
      reason: r.reason ?? null,
      eventDate: r.event_date ?? null,
      attachmentUrl: r.attachment_url ?? null,
      status: r.status,
      approvedBy: r.approved_by ? Number(r.approved_by) : null,
      approvedByName: r.approved_by_name ?? null,
      approvedAt: r.approved_at ?? null,
      rejectReason: r.reject_reason ?? null,
      createdAt: r.created_at,
    };
  }

  private diffDaysUtc(dateA: string, dateB: string): number {
    const a = new Date(`${dateA}T00:00:00Z`).getTime();
    const b = new Date(`${dateB}T00:00:00Z`).getTime();
    return Math.round((a - b) / (1000 * 60 * 60 * 24));
  }

  private calcCompletedMonths(startDate: string, targetDate: string): number {
    const s = new Date(`${startDate}T00:00:00Z`);
    const t = new Date(`${targetDate}T00:00:00Z`);
    let months =
      (t.getUTCFullYear() - s.getUTCFullYear()) * 12 +
      (t.getUTCMonth() - s.getUTCMonth());
    if (t.getUTCDate() < s.getUTCDate()) {
      months -= 1;
    }
    return Math.max(0, months);
  }

  private async getActiveHolidaySet(): Promise<Set<string>> {
    const rows = await this.db.query(
      `SELECT TO_CHAR(ch.holiday_date, 'YYYY-MM-DD') AS holiday_date
       FROM company_holidays ch
       JOIN holiday_calendars hc ON ch.calendar_id = hc.calendar_id
       WHERE hc.is_active = 1 AND hc.deleted_at IS NULL
         AND ch.is_active = 1 AND ch.deleted_at IS NULL`,
    );
    return new Set(rows.map((r: any) => String(r.holiday_date)));
  }

  private async calculateTotalDays(
    startDate: string,
    endDate: string,
    durationType: 'FULL_DAY' | 'HALF_MORNING' | 'HALF_AFTERNOON',
    countHolidays: number,
  ): Promise<number> {
    if (endDate < startDate) {
      throw new BadRequestException('วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มลา');
    }

    if (durationType !== 'FULL_DAY') {
      if (startDate !== endDate) {
        throw new BadRequestException('การลาครึ่งวันสามารถเลือกได้เฉพาะ 1 วันเท่านั้น');
      }
      return 0.5;
    }

    const holidaySet = countHolidays === 1 ? new Set<string>() : await this.getActiveHolidaySet();
    let count = 0;
    const cursor = new Date(`${startDate}T00:00:00Z`);
    const end = new Date(`${endDate}T00:00:00Z`);

    while (cursor <= end) {
      if (countHolidays === 1) {
        count += 1;
      } else {
        const day = cursor.getUTCDay();
        const iso = cursor.toISOString().slice(0, 10);
        if (day !== 0 && day !== 6 && !holidaySet.has(iso)) {
          count += 1;
        }
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    if (count <= 0) {
      throw new BadRequestException('ช่วงวันที่เลือกตรงกับวันหยุดทั้งหมด ไม่สามารถยื่นลาได้');
    }

    return count;
  }

  async getMyLeaveData(userId: number) {
    const year = new Date().getFullYear();

    const [items, leaveTypes, usageRows] = await Promise.all([
      this.db.query(
        `SELECT lr.*,
                TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS start_date,
                TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS end_date,
                TO_CHAR(lr.event_date, 'YYYY-MM-DD') AS event_date,
                u.username, u.full_name, u.employee_code,
                lt.code AS leave_type_code, lt.name AS leave_type_name, lt.color AS leave_type_color,
                ap.full_name AS approved_by_name
         FROM leave_requests lr
         JOIN users u ON lr.user_id = u.user_id
         JOIN leave_types lt ON lr.leave_type_id = lt.leave_type_id
         LEFT JOIN users ap ON lr.approved_by = ap.user_id
         WHERE lr.user_id = ${this.ph(1)} AND lr.deleted_at IS NULL
         ORDER BY lr.leave_request_id DESC`,
        [userId],
      ),
      this.db.query(
        `SELECT leave_type_id, code, name, color, max_days, pay_rate_percent,
                allow_half_day, count_holidays, min_advance_days, min_tenure_months,
                gender_limit, require_attachment_after_days, valid_within_days
         FROM leave_types
         WHERE is_active = 1 AND deleted_at IS NULL
         ORDER BY sort_order ASC, leave_type_id ASC`,
      ),
      this.db.query(
        `SELECT leave_type_id, status, COALESCE(SUM(total_days), 0) AS sum_days
         FROM leave_requests
         WHERE user_id = ${this.ph(1)}
           AND deleted_at IS NULL
           AND status IN ('APPROVED', 'PENDING')
           AND EXTRACT(YEAR FROM start_date) = ${this.ph(2)}
         GROUP BY leave_type_id, status`,
        [userId, year],
      ),
    ]);

    const usageMap = new Map<number, { approved: number; pending: number }>();
    for (const u of usageRows) {
      const ltId = Number(u.leave_type_id);
      const entry = usageMap.get(ltId) || { approved: 0, pending: 0 };
      if (u.status === 'APPROVED') entry.approved = Number(u.sum_days);
      if (u.status === 'PENDING') entry.pending = Number(u.sum_days);
      usageMap.set(ltId, entry);
    }

    const balances = leaveTypes.map((lt: any) => {
      const ltId = Number(lt.leave_type_id);
      const maxDays = lt.max_days === null ? null : Number(lt.max_days);
      const usage = usageMap.get(ltId) || { approved: 0, pending: 0 };
      const usedDays = Number((usage.approved + usage.pending).toFixed(2));
      const remainingDays =
        maxDays === null ? null : Number(Math.max(0, maxDays - usedDays).toFixed(2));
      return {
        leaveTypeId: ltId,
        code: lt.code,
        name: lt.name,
        color: lt.color || '#4f46e5',
        maxDays,
        approvedDays: usage.approved,
        pendingDays: usage.pending,
        usedDays,
        remainingDays,
        payRatePercent: Number(lt.pay_rate_percent ?? 100),
        allowHalfDay: Number(lt.allow_half_day ?? 1),
        countHolidays: Number(lt.count_holidays ?? 0),
        minAdvanceDays: Number(lt.min_advance_days ?? 0),
        minTenureMonths: Number(lt.min_tenure_months ?? 0),
        genderLimit: lt.gender_limit || 'ALL',
        requireAttachmentAfterDays:
          lt.require_attachment_after_days === null
            ? null
            : Number(lt.require_attachment_after_days),
        validWithinDays:
          lt.valid_within_days === null ? null : Number(lt.valid_within_days),
      };
    });

    return {
      items: items.map((r: any) => this.mapRow(r)),
      balances,
    };
  }

  async create(dto: CreateLeaveRequestDto, userId: number, username: string) {
    const startDate = FncCustom.toStandardDateString(dto.startDate);
    const endDate = FncCustom.toStandardDateString(dto.endDate);
    const durationType = dto.leaveDurationType || 'FULL_DAY';

    const [ltRows, userRows] = await Promise.all([
      this.db.query(
        `SELECT * FROM leave_types WHERE leave_type_id = ${this.ph(1)} AND is_active = 1 AND deleted_at IS NULL`,
        [dto.leaveTypeId],
      ),
      this.db.query(
        `SELECT user_id, gender, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date
         FROM users WHERE user_id = ${this.ph(1)} AND deleted_at IS NULL`,
        [userId],
      ),
    ]);

    if (!ltRows.length) {
      throw new NotFoundException('ไม่พบประเภทการลาหรือประเภทการลาถูกปิดใช้งาน');
    }
    if (!userRows.length) {
      throw new NotFoundException('ไม่พบข้อมูลพนักงาน');
    }

    const lt = ltRows[0];
    const user = userRows[0];

    if (durationType !== 'FULL_DAY' && Number(lt.allow_half_day) !== 1) {
      throw new BadRequestException(`"${lt.name}" ไม่อนุญาตให้ลาครึ่งวัน`);
    }

    if (lt.gender_limit && lt.gender_limit !== 'ALL') {
      if (!user.gender) {
        throw new BadRequestException(
          `ประเภท "${lt.name}" จำกัดเพศ กรุณาให้ Admin ระบุเพศในข้อมูลพนักงานก่อน`,
        );
      }
      if (user.gender !== lt.gender_limit) {
        throw new BadRequestException(`ประเภท "${lt.name}" ไม่ตรงกับเพศของพนักงาน`);
      }
    }

    if (Number(lt.min_tenure_months || 0) > 0) {
      if (!user.start_date) {
        throw new BadRequestException(
          `ประเภท "${lt.name}" ต้องมีอายุงานครบ ${lt.min_tenure_months} เดือน กรุณาให้ Admin ระบุวันเริ่มงานก่อน`,
        );
      }
      const months = this.calcCompletedMonths(user.start_date, startDate);
      if (months < Number(lt.min_tenure_months)) {
        throw new BadRequestException(
          `ประเภท "${lt.name}" ต้องมีอายุงานอย่างน้อย ${lt.min_tenure_months} เดือน (ปัจจุบัน ${months} เดือน)`,
        );
      }
    }

    const minAdvance = Number(lt.min_advance_days || 0);
    if (minAdvance > 0) {
      const todayStr = FncCustom.dateNowBangkokString().slice(0, 10);
      const diff = this.diffDaysUtc(startDate, todayStr);
      if (diff < minAdvance) {
        throw new BadRequestException(
          `ประเภท "${lt.name}" ต้องยื่นลาล่วงหน้าอย่างน้อย ${minAdvance} วัน`,
        );
      }
    }

    if (lt.code === 'CHILD_CARE') {
      const matRows = await this.db.query(
        `SELECT lr.leave_request_id
         FROM leave_requests lr
         JOIN leave_types lt2 ON lr.leave_type_id = lt2.leave_type_id
         WHERE lr.user_id = ${this.ph(1)}
           AND lt2.code = 'MATERNITY'
           AND lr.status = 'APPROVED'
           AND lr.deleted_at IS NULL
         LIMIT 1`,
        [userId],
      );
      if (!matRows.length) {
        throw new BadRequestException(
          'การลาดูแลบุตรกรณีพิเศษต้องใช้ต่อเนื่องจากการลาคลอดบุตรที่ได้รับอนุมัติแล้ว',
        );
      }
    }

    let eventDateStr: string | null = null;
    if (lt.valid_within_days !== null && lt.valid_within_days !== undefined) {
      if (!dto.eventDate) {
        throw new BadRequestException('กรุณาระบุวันที่เกิดเหตุการณ์ (เช่น วันคลอดบุตร)');
      }
      eventDateStr = FncCustom.toStandardDateString(dto.eventDate);
      const daysAfterEvent = this.diffDaysUtc(endDate, eventDateStr);
      if (daysAfterEvent < 0 || daysAfterEvent > Number(lt.valid_within_days)) {
        throw new BadRequestException(
          `ประเภท "${lt.name}" ต้องใช้สิทธิ์ภายใน ${lt.valid_within_days} วันนับจากวันที่เกิดเหตุการณ์`,
        );
      }
    } else if (dto.eventDate) {
      eventDateStr = FncCustom.toStandardDateString(dto.eventDate);
    }

    const totalDays = await this.calculateTotalDays(
      startDate,
      endDate,
      durationType,
      Number(lt.count_holidays || 0),
    );

    const overlapRows = await this.db.query(
      `SELECT leave_request_id FROM leave_requests
       WHERE user_id = ${this.ph(1)}
         AND deleted_at IS NULL
         AND status IN ('PENDING', 'APPROVED')
         AND start_date <= ${this.ph(2)}
         AND end_date >= ${this.ph(3)}
       LIMIT 1`,
      [userId, endDate, startDate],
    );
    if (overlapRows.length > 0) {
      throw new BadRequestException('ช่วงวันที่ขอลาซ้ำกับใบลาที่มีอยู่แล้ว');
    }

    if (lt.max_days !== null && lt.max_days !== undefined) {
      const leaveYear = Number(startDate.slice(0, 4));
      const usedRows = await this.db.query(
        `SELECT COALESCE(SUM(total_days), 0) AS used_days
         FROM leave_requests
         WHERE user_id = ${this.ph(1)}
           AND leave_type_id = ${this.ph(2)}
           AND deleted_at IS NULL
           AND status IN ('PENDING', 'APPROVED')
           AND EXTRACT(YEAR FROM start_date) = ${this.ph(3)}`,
        [userId, dto.leaveTypeId, leaveYear],
      );
      const usedDays = Number(usedRows[0]?.used_days || 0);
      const maxDays = Number(lt.max_days);
      if (usedDays + totalDays > maxDays) {
        throw new BadRequestException(
          `วันลาคงเหลือไม่พอ (สิทธิ์ ${maxDays} วัน, ใช้ไปแล้ว/รออนุมัติ ${usedDays} วัน, ขอลา ${totalDays} วัน)`,
        );
      }
    }

    const hoursPerDay = Number(lt.hours_per_day ?? 8);
    const totalHours = Number((totalDays * hoursPerDay).toFixed(2));
    const now = FncCustom.dateNowBangkokString();

    const inserted = await this.db.insert('leave_requests', {
      user_id: userId,
      leave_type_id: dto.leaveTypeId,
      start_date: startDate,
      end_date: endDate,
      leave_duration_type: durationType,
      total_days: totalDays,
      total_hours: totalHours,
      reason: dto.reason?.trim() || null,
      event_date: eventDateStr,
      attachment_url: dto.attachmentUrl?.trim() || null,
      status: 'PENDING',
      created_at: now,
      created_by: username,
      updated_at: now,
      updated_by: username,
      current_step: 1,
      total_steps: 1,
    });

    const leaveRequestId = Number(inserted.leave_request_id || inserted.id);
    await this.recordLog({
      leaveRequestId,
      stepOrder: 1,
      stepName: 'พนักงานยื่นคำขอลา',
      action: 'SUBMITTED',
      actorUserId: userId,
      remark: dto.reason?.trim() || null,
      createdAt: now,
    });

    return {
      leaveRequestId,
      totalDays,
      message: 'ยื่นใบลาสำเร็จ',
    };
  }

  private async recordLog(params: {
    leaveRequestId: number;
    stepOrder: number;
    stepName: string;
    action: string;
    actorUserId: number;
    remark?: string | null;
    createdAt?: string;
  }) {
    const userRows = await this.db.query(
      `SELECT full_name, username FROM users WHERE user_id = ${this.ph(1)} LIMIT 1`,
      [params.actorUserId],
    );
    const actorName = userRows[0]?.full_name || userRows[0]?.username || null;
    await this.db.insert('leave_request_logs', {
      leave_request_id: params.leaveRequestId,
      step_order: params.stepOrder,
      step_name: params.stepName,
      action: params.action,
      actor_user_id: params.actorUserId,
      actor_name: actorName,
      remark: params.remark || null,
      created_at: params.createdAt || FncCustom.dateNowBangkokString(),
    });
  }

  async getLogs(id: number, requesterUserId: number, permissions: string[]) {
    const reqRows = await this.db.query(
      `SELECT lr.leave_request_id, lr.user_id, lr.status, lr.current_step, lr.total_steps
       FROM leave_requests lr
       WHERE lr.leave_request_id = ${this.ph(1)} AND lr.deleted_at IS NULL`,
      [id],
    );
    if (!reqRows.length) throw new NotFoundException('ไม่พบใบลา');

    const req = reqRows[0];
    const canViewAll =
      permissions.includes('leave_approvals.view') ||
      permissions.includes('leave_approvals.manage');
    if (Number(req.user_id) !== requesterUserId && !canViewAll) {
      throw new ForbiddenException('ไม่มีสิทธิ์ดูประวัติใบลาของผู้อื่น');
    }

    const logs = await this.db.query(
      `SELECT log_id, leave_request_id, step_order, step_name, action,
              actor_user_id, actor_name, remark, created_at
       FROM leave_request_logs
       WHERE leave_request_id = ${this.ph(1)}
       ORDER BY log_id ASC`,
      [id],
    );

    return {
      leaveRequestId: Number(req.leave_request_id),
      status: req.status,
      currentStep: Number(req.current_step ?? 1),
      totalSteps: Number(req.total_steps ?? 1),
      logs: logs.map((l: any) => ({
        logId: Number(l.log_id),
        stepOrder: Number(l.step_order),
        stepName: l.step_name,
        action: l.action,
        actorUserId: l.actor_user_id ? Number(l.actor_user_id) : null,
        actorName: l.actor_name,
        remark: l.remark,
        createdAt: l.created_at,
      })),
    };
  }

  async updateAttachment(
    id: number,
    userId: number,
    attachmentUrl: string,
    username: string,
  ) {
    const rows = await this.db.query(
      `SELECT leave_request_id, user_id, status FROM leave_requests
       WHERE leave_request_id = ${this.ph(1)} AND deleted_at IS NULL`,
      [id],
    );
    if (!rows.length) throw new NotFoundException('ไม่พบใบลา');
    if (Number(rows[0].user_id) !== userId) {
      throw new ForbiddenException('ไม่มีสิทธิ์แก้ไขใบลาของผู้อื่น');
    }
    if (rows[0].status === 'CANCELLED' || rows[0].status === 'REJECTED') {
      throw new BadRequestException('ไม่สามารถแนบไฟล์เพิ่มในใบลาที่ยกเลิกหรือไม่อนุมัติแล้ว');
    }

    const now = FncCustom.dateNowBangkokString();
    await this.db.update(
      'leave_requests',
      {
        attachment_url: attachmentUrl.trim(),
        updated_at: now,
        updated_by: username,
      },
      { leave_request_id: id },
    );
    await this.recordLog({
      leaveRequestId: id,
      stepOrder: 1,
      stepName: 'แนบเอกสารเพิ่มเติม',
      action: 'ATTACHED',
      actorUserId: userId,
      remark: attachmentUrl.trim(),
      createdAt: now,
    });
    return { leaveRequestId: id, message: 'อัปโหลดไฟล์แนบสำเร็จ' };
  }

  async cancel(id: number, userId: number, username: string) {
    const rows = await this.db.query(
      `SELECT leave_request_id, user_id, status FROM leave_requests
       WHERE leave_request_id = ${this.ph(1)} AND deleted_at IS NULL`,
      [id],
    );
    if (!rows.length) throw new NotFoundException('ไม่พบใบลา');
    if (Number(rows[0].user_id) !== userId) {
      throw new ForbiddenException('ไม่มีสิทธิ์ยกเลิกใบลาของผู้อื่น');
    }
    if (rows[0].status !== 'PENDING') {
      throw new BadRequestException('ยกเลิกได้เฉพาะใบลาที่อยู่ระหว่างรออนุมัติเท่านั้น');
    }

    const now = FncCustom.dateNowBangkokString();
    await this.db.update(
      'leave_requests',
      {
        status: 'CANCELLED',
        updated_at: now,
        updated_by: username,
      },
      { leave_request_id: id },
    );
    await this.recordLog({
      leaveRequestId: id,
      stepOrder: 2,
      stepName: 'พนักงานยกเลิกคำขอลา',
      action: 'CANCELLED',
      actorUserId: userId,
      createdAt: now,
    });
    return { leaveRequestId: id, message: 'ยกเลิกใบลาสำเร็จ' };
  }

  async findAll(status?: string) {
    const params: any[] = [];
    let statusWhere = '';
    if (status && status !== 'all') {
      params.push(status);
      statusWhere = `AND lr.status = ${this.ph(params.length)}`;
    }

    const sql = `
      SELECT lr.*,
             TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS start_date,
             TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS end_date,
             TO_CHAR(lr.event_date, 'YYYY-MM-DD') AS event_date,
             u.username, u.full_name, u.employee_code,
             lt.code AS leave_type_code, lt.name AS leave_type_name, lt.color AS leave_type_color,
             ap.full_name AS approved_by_name
      FROM leave_requests lr
      JOIN users u ON lr.user_id = u.user_id
      JOIN leave_types lt ON lr.leave_type_id = lt.leave_type_id
      LEFT JOIN users ap ON lr.approved_by = ap.user_id
      WHERE lr.deleted_at IS NULL ${statusWhere}
      ORDER BY CASE WHEN lr.status = 'PENDING' THEN 0 ELSE 1 END, lr.leave_request_id DESC
    `;
    const rows = await this.db.query(sql, params);
    return rows.map((r: any) => this.mapRow(r));
  }

  async approve(id: number, approverId: number, username: string) {
    const rows = await this.db.query(
      `SELECT leave_request_id, status FROM leave_requests
       WHERE leave_request_id = ${this.ph(1)} AND deleted_at IS NULL`,
      [id],
    );
    if (!rows.length) throw new NotFoundException('ไม่พบใบลา');
    if (rows[0].status !== 'PENDING') {
      throw new BadRequestException('ใบลานี้ถูกดำเนินการไปแล้ว');
    }

    const now = FncCustom.dateNowBangkokString();
    await this.db.update(
      'leave_requests',
      {
        status: 'APPROVED',
        approved_by: approverId,
        approved_at: now,
        updated_at: now,
        updated_by: username,
      },
      { leave_request_id: id },
    );
    await this.recordLog({
      leaveRequestId: id,
      stepOrder: 2,
      stepName: 'อนุมัติใบลา (Admin)',
      action: 'APPROVED',
      actorUserId: approverId,
      createdAt: now,
    });
    return { leaveRequestId: id, message: 'อนุมัติใบลาสำเร็จ' };
  }

  async reject(id: number, approverId: number, username: string, rejectReason: string) {
    const rows = await this.db.query(
      `SELECT leave_request_id, status FROM leave_requests
       WHERE leave_request_id = ${this.ph(1)} AND deleted_at IS NULL`,
      [id],
    );
    if (!rows.length) throw new NotFoundException('ไม่พบใบลา');
    if (rows[0].status !== 'PENDING') {
      throw new BadRequestException('ใบลานี้ถูกดำเนินการไปแล้ว');
    }

    const now = FncCustom.dateNowBangkokString();
    await this.db.update(
      'leave_requests',
      {
        status: 'REJECTED',
        approved_by: approverId,
        approved_at: now,
        reject_reason: rejectReason.trim(),
        updated_at: now,
        updated_by: username,
      },
      { leave_request_id: id },
    );
    await this.recordLog({
      leaveRequestId: id,
      stepOrder: 2,
      stepName: 'ไม่อนุมัติใบลา (Admin)',
      action: 'REJECTED',
      actorUserId: approverId,
      remark: rejectReason.trim(),
      createdAt: now,
    });
    return { leaveRequestId: id, message: 'ไม่อนุมัติใบลาแล้ว' };
  }
}
