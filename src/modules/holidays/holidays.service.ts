import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DbPoolService, FncCustom, FncDB } from '../../toolsAK';
import {
  CreateCalendarDto,
  CreateHolidayDto,
  UpdateCalendarDto,
  UpdateHolidayDto,
} from './dto/holiday.dto';

@Injectable()
export class HolidaysService {
  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
  ) {}

  private ph(i: number) {
    return this.dbPool.getDbType() === 'postgres' ? `$${i}` : '?';
  }

  async findAllCalendars() {
    const sql = `
      SELECT
        hc.calendar_id,
        hc.year,
        hc.title,
        hc.description,
        hc.is_active,
        hc.created_at,
        hc.updated_at,
        (
          SELECT COUNT(*)::int
          FROM company_holidays ch
          WHERE ch.calendar_id = hc.calendar_id AND ch.deleted_at IS NULL
        ) AS holiday_count
      FROM holiday_calendars hc
      WHERE hc.deleted_at IS NULL
      ORDER BY hc.year DESC, hc.calendar_id DESC
    `;
    const rows = await this.db.query(sql);
    return rows.map((r: any) => ({
      calendarId: r.calendar_id,
      year: r.year,
      title: r.title,
      description: r.description,
      isActive: Number(r.is_active ?? 1),
      holidayCount: Number(r.holiday_count ?? 0),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async findOneCalendar(id: number) {
    const cals = await this.db.query(
      `SELECT * FROM holiday_calendars WHERE calendar_id = ${this.ph(1)} AND deleted_at IS NULL LIMIT 1`,
      [id],
    );
    if (!cals.length) {
      throw new NotFoundException(`ไม่พบตารางวันหยุดรหัส ${id}`);
    }
    const cal = cals[0];

    const items = await this.db.query(
      `SELECT holiday_id, calendar_id, TO_CHAR(holiday_date, 'YYYY-MM-DD') AS holiday_date,
              holiday_name, holiday_type, description, is_active, created_at, updated_at
       FROM company_holidays
       WHERE calendar_id = ${this.ph(1)} AND deleted_at IS NULL
       ORDER BY holiday_date ASC, holiday_id ASC`,
      [id],
    );

    return {
      calendarId: cal.calendar_id,
      year: cal.year,
      title: cal.title,
      description: cal.description,
      isActive: Number(cal.is_active ?? 1),
      items: items.map((h: any) => ({
        holidayId: h.holiday_id,
        calendarId: h.calendar_id,
        holidayDate: h.holiday_date,
        holidayName: h.holiday_name,
        holidayType: h.holiday_type,
        description: h.description,
        isActive: Number(h.is_active ?? 1),
      })),
    };
  }

  async createCalendar(dto: CreateCalendarDto, username: string) {
    const dup = await this.db.query(
      `SELECT calendar_id FROM holiday_calendars WHERE year = ${this.ph(1)} AND deleted_at IS NULL LIMIT 1`,
      [dto.year],
    );
    if (dup.length > 0) {
      throw new BadRequestException(`มีตารางวันหยุดสำหรับปี ${dto.year} อยู่ในระบบแล้ว`);
    }

    const now = FncCustom.dateNowBangkokString();
    const client = await this.db.startTransaction();
    try {
      const targetActive = Number(dto.isActive ?? 1);
      if (targetActive === 1) {
        await this.deactivateOtherCalendars(client, now, username);
      }

      const inserted = await this.db.insert(
        'holiday_calendars',
        {
          year: dto.year,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          is_active: targetActive,
          created_at: now,
          created_by: username,
          updated_at: now,
          updated_by: username,
        },
        client,
      );
      const newCalId = Number(inserted.calendar_id || inserted.id);

      // เพิ่มวันหยุดที่ส่งมาพร้อมตอนสร้าง (ถ้ามี)
      if (dto.items && dto.items.length > 0) {
        for (const item of dto.items) {
          await this.db.insert(
            'company_holidays',
            {
              calendar_id: newCalId,
              holiday_date: FncCustom.toStandardDateString(item.holidayDate),
              holiday_name: item.holidayName.trim(),
              holiday_type: item.holidayType || 'PUBLIC',
              description: item.description?.trim() || null,
              is_active: 1,
              created_at: now,
              created_by: username,
              updated_at: now,
              updated_by: username,
            },
            client,
          );
        }
      } else if (dto.copyFromCalendarId) {
        // คัดลอกวันหยุดจากปีก่อน (ถ้ามีระบุ copyFromCalendarId และไม่ได้ส่ง items มา)
        const srcItems = await this.db.queryTx(
          client,
          `SELECT TO_CHAR(holiday_date, 'MM-DD') AS mmdd, holiday_name, holiday_type, description, is_active
           FROM company_holidays
           WHERE calendar_id = ${this.ph(1)} AND deleted_at IS NULL
           ORDER BY holiday_date ASC`,
          [dto.copyFromCalendarId],
        );
        for (const item of srcItems) {
          await this.db.insert(
            'company_holidays',
            {
              calendar_id: newCalId,
              holiday_date: `${dto.year}-${item.mmdd}`,
              holiday_name: item.holiday_name,
              holiday_type: item.holiday_type,
              description: item.description,
              is_active: item.is_active ?? 1,
              created_at: now,
              created_by: username,
              updated_at: now,
              updated_by: username,
            },
            client,
          );
        }
      }

      await this.db.commit(client);
      return { calendarId: newCalId, message: 'สร้างตารางวันหยุดประจำปีสำเร็จ' };
    } catch (err) {
      await this.db.rollback(client);
      throw err;
    }
  }

  private async deactivateOtherCalendars(
    client: any,
    now: string,
    username: string,
    excludeCalendarId?: number,
  ) {
    if (excludeCalendarId !== undefined) {
      await this.db.queryTx(
        client,
        `UPDATE holiday_calendars
         SET is_active = 0, updated_at = ${this.ph(1)}, updated_by = ${this.ph(2)}
         WHERE deleted_at IS NULL AND is_active = 1 AND calendar_id <> ${this.ph(3)}`,
        [now, username, excludeCalendarId],
      );
      return;
    }

    await this.db.queryTx(
      client,
      `UPDATE holiday_calendars
       SET is_active = 0, updated_at = ${this.ph(1)}, updated_by = ${this.ph(2)}
       WHERE deleted_at IS NULL AND is_active = 1`,
      [now, username],
    );
  }

  async updateCalendar(id: number, dto: UpdateCalendarDto, username: string) {
    const exists = await this.db.exists('holiday_calendars', {
      calendar_id: id,
      deleted_at: null,
    });
    if (!exists) throw new NotFoundException(`ไม่พบตารางวันหยุดรหัส ${id}`);

    const now = FncCustom.dateNowBangkokString();
    const data: Record<string, any> = {
      updated_at: now,
      updated_by: username,
    };
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined) data.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) data.is_active = Number(dto.isActive);

    const client = await this.db.startTransaction();
    try {
      if (dto.isActive !== undefined && Number(dto.isActive) === 1) {
        await this.deactivateOtherCalendars(client, now, username, id);
      }

      await this.db.update('holiday_calendars', data, { calendar_id: id }, client);
      await this.db.commit(client);
      return { calendarId: id, message: 'อัปเดตตารางวันหยุดสำเร็จ' };
    } catch (err) {
      await this.db.rollback(client);
      throw err;
    }
  }

  async updateCalendarStatus(id: number, isActive: number, username: string) {
    return this.updateCalendar(id, { isActive }, username);
  }

  async deleteCalendar(id: number, username: string) {
    const exists = await this.db.exists('holiday_calendars', {
      calendar_id: id,
      deleted_at: null,
    });
    if (!exists) throw new NotFoundException(`ไม่พบตารางวันหยุดรหัส ${id}`);

    const now = FncCustom.dateNowBangkokString();
    await this.db.update(
      'holiday_calendars',
      { deleted_at: now, deleted_by: username, is_active: 0 },
      { calendar_id: id },
    );
    return { calendarId: id, message: 'ลบตารางวันหยุดสำเร็จ' };
  }

  async createHoliday(calendarId: number, dto: CreateHolidayDto, username: string) {
    const cals = await this.db.query(
      `SELECT calendar_id, year FROM holiday_calendars WHERE calendar_id = ${this.ph(1)} AND deleted_at IS NULL LIMIT 1`,
      [calendarId],
    );
    if (!cals.length) throw new NotFoundException(`ไม่พบตารางวันหยุดรหัส ${calendarId}`);

    const dateStr = FncCustom.toStandardDateString(dto.holidayDate);
    const now = FncCustom.dateNowBangkokString();

    const inserted = await this.db.insert('company_holidays', {
      calendar_id: calendarId,
      holiday_date: dateStr,
      holiday_name: dto.holidayName.trim(),
      holiday_type: dto.holidayType || 'PUBLIC',
      description: dto.description?.trim() || null,
      is_active: 1,
      created_at: now,
      created_by: username,
      updated_at: now,
      updated_by: username,
    });

    return {
      holidayId: Number(inserted.holiday_id || inserted.id),
      message: 'เพิ่มวันหยุดสำเร็จ',
    };
  }

  async updateHoliday(holidayId: number, dto: UpdateHolidayDto, username: string) {
    const exists = await this.db.exists('company_holidays', {
      holiday_id: holidayId,
      deleted_at: null,
    });
    if (!exists) throw new NotFoundException(`ไม่พบวันหยุดรหัส ${holidayId}`);

    const data: Record<string, any> = {
      updated_at: FncCustom.dateNowBangkokString(),
      updated_by: username,
    };
    if (dto.holidayDate !== undefined) {
      data.holiday_date = FncCustom.toStandardDateString(dto.holidayDate);
    }
    if (dto.holidayName !== undefined) data.holiday_name = dto.holidayName.trim();
    if (dto.holidayType !== undefined) data.holiday_type = dto.holidayType;
    if (dto.description !== undefined) data.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) data.is_active = Number(dto.isActive);

    await this.db.update('company_holidays', data, { holiday_id: holidayId });
    return { holidayId, message: 'อัปเดตวันหยุดสำเร็จ' };
  }

  async deleteHoliday(holidayId: number, username: string) {
    const exists = await this.db.exists('company_holidays', {
      holiday_id: holidayId,
      deleted_at: null,
    });
    if (!exists) throw new NotFoundException(`ไม่พบวันหยุดรหัส ${holidayId}`);

    await this.db.update(
      'company_holidays',
      {
        deleted_at: FncCustom.dateNowBangkokString(),
        deleted_by: username,
        is_active: 0,
      },
      { holiday_id: holidayId },
    );
    return { holidayId, message: 'ลบวันหยุดสำเร็จ' };
  }

  /** สำหรับหน้าบ้าน (พนักงานทุกคนดูปฏิทินวันหยุดที่เปิดใช้งานอยู่) */
  async getPublicHolidays(year?: number) {
    const calWhere = year
      ? `year = ${this.ph(1)} AND is_active = 1 AND deleted_at IS NULL`
      : `is_active = 1 AND deleted_at IS NULL`;
    const calParams = year ? [year] : [];

    const calSql = `
      SELECT calendar_id, year, title, description
      FROM holiday_calendars
      WHERE ${calWhere}
      ORDER BY year DESC, calendar_id DESC
      LIMIT 1
    `;
    const cals = await this.db.query(calSql, calParams);
    if (!cals.length) {
      return { calendar: null, items: [] };
    }

    const cal = cals[0];
    const itemsSql = `
      SELECT holiday_id, TO_CHAR(holiday_date, 'YYYY-MM-DD') AS holiday_date,
             holiday_name, holiday_type, description
      FROM company_holidays
      WHERE calendar_id = ${this.ph(1)}
        AND is_active = 1
        AND deleted_at IS NULL
      ORDER BY holiday_date ASC
    `;
    const rows = await this.db.query(itemsSql, [cal.calendar_id]);

    return {
      calendar: {
        calendarId: Number(cal.calendar_id),
        year: Number(cal.year),
        title: cal.title,
        description: cal.description,
      },
      items: rows.map((h: any) => ({
        holidayId: Number(h.holiday_id),
        holidayDate: h.holiday_date,
        holidayName: h.holiday_name,
        holidayType: h.holiday_type,
        description: h.description,
      })),
    };
  }
}

