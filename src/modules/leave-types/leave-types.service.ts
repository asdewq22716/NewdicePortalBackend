import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DbPoolService, FncCustom, FncDB } from '../../toolsAK';
import {
  CreateLeaveTypeDto,
  LeaveTypeTierDto,
  UpdateLeaveTypeDto,
} from './dto/leave-type.dto';

@Injectable()
export class LeaveTypesService {
  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
  ) {}

  private ph(index: number): string {
    return this.dbPool.getDbType() === 'mysql' ? '?' : `$${index}`;
  }

  private toNum(val: any): number | null {
    return val === null || val === undefined ? null : Number(val);
  }

  private mapRow(r: any) {
    return {
      leaveTypeId: Number(r.leave_type_id),
      code: r.code,
      name: r.name,
      description: r.description ?? null,
      color: r.color || '#4f46e5',
      quotaScope: r.quota_scope || 'YEARLY',
      hoursPerDay: Number(r.hours_per_day ?? 8),
      halfDayMorningHours: Number(r.half_day_morning_hours ?? 4),
      halfDayAfternoonHours: Number(r.half_day_afternoon_hours ?? 4),
      maxDays: this.toNum(r.max_days),
      maxHours: this.toNum(r.max_hours),
      paidDays: this.toNum(r.paid_days),
      paidHours: this.toNum(r.paid_hours),
      payRatePercent: Number(r.pay_rate_percent ?? 100),
      allowHalfDay: Number(r.allow_half_day ?? 1),
      allowHourly: Number(r.allow_hourly ?? 0),
      countHolidays: Number(r.count_holidays ?? 0),
      minAdvanceDays: Number(r.min_advance_days ?? 0),
      minTenureMonths: Number(r.min_tenure_months ?? 0),
      genderLimit: r.gender_limit || 'ALL',
      requireAttachmentAfterDays: this.toNum(r.require_attachment_after_days),
      validWithinDays: this.toNum(r.valid_within_days),
      allowCarryOver: Number(r.allow_carry_over ?? 0),
      maxCarryOverDays: Number(r.max_carry_over_days ?? 0),
      maxCarryOverHours: Number(r.max_carry_over_hours ?? 0),
      hasTenureTiers: Number(r.has_tenure_tiers ?? 0),
      sortOrder: Number(r.sort_order ?? 0),
      isActive: Number(r.is_active ?? 1),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  private mapTier(t: any) {
    return {
      tierId: Number(t.tier_id),
      leaveTypeId: Number(t.leave_type_id),
      minMonths: Number(t.min_months),
      quotaDays: Number(t.quota_days),
      quotaHours: Number(t.quota_hours),
      paidDays: this.toNum(t.paid_days),
      paidHours: this.toNum(t.paid_hours),
    };
  }

  private calcHours(days: number | null | undefined, hoursPerDay: number): number | null {
    if (days === null || days === undefined) return null;
    return Number((Number(days) * hoursPerDay).toFixed(2));
  }

  private async replaceTiers(
    client: any,
    leaveTypeId: number,
    hoursPerDay: number,
    tiers?: LeaveTypeTierDto[],
  ) {
    await this.db.queryTx(
      client,
      `DELETE FROM leave_type_tiers WHERE leave_type_id = ${this.ph(1)}`,
      [leaveTypeId],
    );

    if (!tiers || tiers.length === 0) return;

    const sorted = [...tiers].sort((a, b) => a.minMonths - b.minMonths);
    for (const tier of sorted) {
      const qDays = Number(tier.quotaDays);
      const pDays = tier.paidDays === undefined ? qDays : tier.paidDays;
      await this.db.insert(
        'leave_type_tiers',
        {
          leave_type_id: leaveTypeId,
          min_months: Number(tier.minMonths),
          quota_days: qDays,
          quota_hours: Number((qDays * hoursPerDay).toFixed(2)),
          paid_days: pDays,
          paid_hours: this.calcHours(pDays, hoursPerDay),
        },
        client,
      );
    }
  }

  async findPublic() {
    const sql = `
      SELECT * FROM leave_types
      WHERE is_active = 1 AND deleted_at IS NULL
      ORDER BY sort_order ASC, leave_type_id ASC
    `;
    const rows = await this.db.query(sql);
    return rows.map((r: any) => this.mapRow(r));
  }

  async findAll() {
    const sql = `
      SELECT * FROM leave_types
      WHERE deleted_at IS NULL
      ORDER BY sort_order ASC, leave_type_id ASC
    `;
    const rows = await this.db.query(sql);
    return rows.map((r: any) => this.mapRow(r));
  }

  async findOne(id: number) {
    const rows = await this.db.query(
      `SELECT * FROM leave_types WHERE leave_type_id = ${this.ph(1)} AND deleted_at IS NULL`,
      [id],
    );
    if (!rows.length) {
      throw new NotFoundException(`ไม่พบประเภทการลารหัส ${id}`);
    }

    const tiers = await this.db.query(
      `SELECT * FROM leave_type_tiers WHERE leave_type_id = ${this.ph(1)} ORDER BY min_months ASC`,
      [id],
    );

    return {
      ...this.mapRow(rows[0]),
      tiers: tiers.map((t: any) => this.mapTier(t)),
    };
  }

  async create(dto: CreateLeaveTypeDto, username: string) {
    const rawCode = dto.code?.trim();
    const code = rawCode ? rawCode.toUpperCase() : `LT_${Date.now()}`;
    if (!/^[A-Z0-9_]+$/.test(code)) {
      throw new BadRequestException('รหัสประเภทการลาต้องเป็น A-Z, 0-9 หรือ _ เท่านั้น');
    }

    const dup = await this.db.query(
      `SELECT leave_type_id FROM leave_types WHERE UPPER(code) = ${this.ph(1)} AND deleted_at IS NULL LIMIT 1`,
      [code],
    );
    if (dup.length > 0) {
      throw new ConflictException(`รหัสประเภทการลา "${code}" มีอยู่ในระบบแล้ว`);
    }

    const hoursPerDay = Number(dto.hoursPerDay ?? 8);
    const maxDays = dto.maxDays ?? null;
    const paidDays = dto.paidDays === undefined ? maxDays : dto.paidDays;
    const maxCarryOverDays = Number(dto.maxCarryOverDays ?? 0);
    const now = FncCustom.dateNowBangkokString();

    const client = await this.db.startTransaction();
    try {
      const inserted = await this.db.insert(
        'leave_types',
        {
          code,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          color: dto.color?.trim() || '#4f46e5',
          quota_scope: dto.quotaScope || 'YEARLY',
          hours_per_day: hoursPerDay,
          half_day_morning_hours: Number(dto.halfDayMorningHours ?? 4),
          half_day_afternoon_hours: Number(dto.halfDayAfternoonHours ?? 4),
          max_days: maxDays,
          max_hours: this.calcHours(maxDays, hoursPerDay),
          paid_days: paidDays,
          paid_hours: this.calcHours(paidDays, hoursPerDay),
          pay_rate_percent: Number(dto.payRatePercent ?? 100),
          allow_half_day: Number(dto.allowHalfDay ?? 1),
          allow_hourly: Number(dto.allowHourly ?? 0),
          count_holidays: Number(dto.countHolidays ?? 0),
          min_advance_days: Number(dto.minAdvanceDays ?? 0),
          min_tenure_months: Number(dto.minTenureMonths ?? 0),
          gender_limit: dto.genderLimit || 'ALL',
          require_attachment_after_days: dto.requireAttachmentAfterDays ?? null,
          valid_within_days: dto.validWithinDays ?? null,
          allow_carry_over: Number(dto.allowCarryOver ?? 0),
          max_carry_over_days: maxCarryOverDays,
          max_carry_over_hours: Number((maxCarryOverDays * hoursPerDay).toFixed(2)),
          has_tenure_tiers: Number(dto.hasTenureTiers ?? 0),
          sort_order: Number(dto.sortOrder ?? 0),
          is_active: Number(dto.isActive ?? 1),
          created_at: now,
          created_by: username,
          updated_at: now,
          updated_by: username,
        },
        client,
      );

      const leaveTypeId = Number(inserted.leave_type_id || inserted.id);
      if (dto.tiers && dto.tiers.length > 0) {
        await this.replaceTiers(client, leaveTypeId, hoursPerDay, dto.tiers);
      }

      await this.db.commit(client);
      return { leaveTypeId, message: 'สร้างประเภทการลาสำเร็จ' };
    } catch (err) {
      await this.db.rollback(client);
      throw err;
    }
  }

  async update(id: number, dto: UpdateLeaveTypeDto, username: string) {
    const existingRows = await this.db.query(
      `SELECT * FROM leave_types WHERE leave_type_id = ${this.ph(1)} AND deleted_at IS NULL`,
      [id],
    );
    if (!existingRows.length) {
      throw new NotFoundException(`ไม่พบประเภทการลารหัส ${id}`);
    }
    const current = existingRows[0];
    const hoursPerDay = Number(dto.hoursPerDay ?? current.hours_per_day ?? 8);
    const now = FncCustom.dateNowBangkokString();

    const data: Record<string, any> = {
      updated_at: now,
      updated_by: username,
    };

    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.description !== undefined) data.description = dto.description?.trim() || null;
    if (dto.color !== undefined) data.color = dto.color.trim() || '#4f46e5';
    if (dto.quotaScope !== undefined) data.quota_scope = dto.quotaScope;
    if (dto.hoursPerDay !== undefined) data.hours_per_day = hoursPerDay;
    if (dto.halfDayMorningHours !== undefined) {
      data.half_day_morning_hours = Number(dto.halfDayMorningHours);
    }
    if (dto.halfDayAfternoonHours !== undefined) {
      data.half_day_afternoon_hours = Number(dto.halfDayAfternoonHours);
    }
    if (dto.maxDays !== undefined || dto.hoursPerDay !== undefined) {
      const mDays = dto.maxDays !== undefined ? dto.maxDays : this.toNum(current.max_days);
      data.max_days = mDays;
      data.max_hours = this.calcHours(mDays, hoursPerDay);
    }
    if (dto.paidDays !== undefined || dto.hoursPerDay !== undefined) {
      const pDays = dto.paidDays !== undefined ? dto.paidDays : this.toNum(current.paid_days);
      data.paid_days = pDays;
      data.paid_hours = this.calcHours(pDays, hoursPerDay);
    }
    if (dto.payRatePercent !== undefined) data.pay_rate_percent = Number(dto.payRatePercent);
    if (dto.allowHalfDay !== undefined) data.allow_half_day = Number(dto.allowHalfDay);
    if (dto.allowHourly !== undefined) data.allow_hourly = Number(dto.allowHourly);
    if (dto.countHolidays !== undefined) data.count_holidays = Number(dto.countHolidays);
    if (dto.minAdvanceDays !== undefined) data.min_advance_days = Number(dto.minAdvanceDays);
    if (dto.minTenureMonths !== undefined) data.min_tenure_months = Number(dto.minTenureMonths);
    if (dto.genderLimit !== undefined) data.gender_limit = dto.genderLimit;
    if (dto.requireAttachmentAfterDays !== undefined) {
      data.require_attachment_after_days = dto.requireAttachmentAfterDays;
    }
    if (dto.validWithinDays !== undefined) data.valid_within_days = dto.validWithinDays;
    if (dto.allowCarryOver !== undefined) data.allow_carry_over = Number(dto.allowCarryOver);
    if (dto.maxCarryOverDays !== undefined || dto.hoursPerDay !== undefined) {
      const cDays =
        dto.maxCarryOverDays !== undefined
          ? Number(dto.maxCarryOverDays)
          : Number(current.max_carry_over_days ?? 0);
      data.max_carry_over_days = cDays;
      data.max_carry_over_hours = Number((cDays * hoursPerDay).toFixed(2));
    }
    if (dto.hasTenureTiers !== undefined) data.has_tenure_tiers = Number(dto.hasTenureTiers);
    if (dto.sortOrder !== undefined) data.sort_order = Number(dto.sortOrder);
    if (dto.isActive !== undefined) data.is_active = Number(dto.isActive);

    const client = await this.db.startTransaction();
    try {
      await this.db.update('leave_types', data, { leave_type_id: id }, client);
      if (dto.tiers !== undefined) {
        await this.replaceTiers(client, id, hoursPerDay, dto.tiers);
      }
      await this.db.commit(client);
      return { leaveTypeId: id, message: 'อัปเดตประเภทการลาสำเร็จ' };
    } catch (err) {
      await this.db.rollback(client);
      throw err;
    }
  }

  async updateStatus(id: number, isActive: number, username: string) {
    return this.update(id, { isActive }, username);
  }

  async remove(id: number, username: string) {
    const exists = await this.db.exists('leave_types', {
      leave_type_id: id,
      deleted_at: null,
    });
    if (!exists) {
      throw new NotFoundException(`ไม่พบประเภทการลารหัส ${id}`);
    }

    await this.db.update(
      'leave_types',
      {
        deleted_at: FncCustom.dateNowBangkokString(),
        deleted_by: username,
        is_active: 0,
      },
      { leave_type_id: id },
    );
    return { leaveTypeId: id, message: 'ลบประเภทการลาสำเร็จ' };
  }
}
