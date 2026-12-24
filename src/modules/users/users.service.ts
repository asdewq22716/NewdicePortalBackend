import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { FncDB, DbPoolService, FncCustom } from '../../toolsAK';
import { UploadsService } from '../uploads';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { QueryUserDto } from './dto/query-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
    private readonly uploadsService: UploadsService,
  ) {}

  // =================================================================
  // 🔍 1. FIND ALL: ดึงรายชื่อพนักงานทั้งหมด (Pagination, Search, Filter)
  // =================================================================
  async findAll(query: QueryUserDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Number(query.limit) || 10);
    const offset = (page - 1) * limit;
    const isPg = this.dbPool.getDbType() === 'postgres';

    // 1.1 สร้าง Subquery สำหรับดึงรูปโปรไฟล์จาก uploads module
    const avatarSubquery = this.uploadsService.buildFilesSubquery('users', 'u.user_id', 'avatar');

    // 1.2 ประกอบเงื่อนไขค้นหา (WHERE)
    const conditions: string[] = ['u.deleted_at IS NULL'];
    const params: any[] = [];
    let pIdx = 1;

    // ค้นหาตามคำค้นหา (search)
    if (query.search && query.search.trim() !== '') {
      const keyword = `%${query.search.trim()}%`;
      const ph = isPg ? `$${pIdx++}` : '?';
      conditions.push(
        `(u.username ILIKE ${ph} OR u.full_name ILIKE ${ph} OR u.nickname ILIKE ${ph} OR u.email ILIKE ${ph} OR u.employee_code ILIKE ${ph})`
      );
      params.push(keyword);
    }

    // กรองตามฝ่าย/แผนก (division_id)
    if (query.divisionId) {
      conditions.push(`u.division_id = ${isPg ? `$${pIdx++}` : '?'}`);
      params.push(query.divisionId);
    }

    // กรองตามตำแหน่ง (position_id)
    if (query.positionId) {
      conditions.push(`u.position_id = ${isPg ? `$${pIdx++}` : '?'}`);
      params.push(query.positionId);
    }

    // กรองตามประเภทพนักงาน (employee_type)
    if (query.employeeType) {
      conditions.push(`u.employee_type = ${isPg ? `$${pIdx++}` : '?'}`);
      params.push(query.employeeType);
    }

    // กรองตามสถานะการทำงาน (employment_status)
    if (query.employmentStatus) {
      conditions.push(`u.employment_status = ${isPg ? `$${pIdx++}` : '?'}`);
      params.push(query.employmentStatus);
    }

    // กรองตามสถานะเปิด/ปิดใช้งาน (is_active)
    if (query.isActive !== undefined && query.isActive !== null) {
      conditions.push(`u.is_active = ${isPg ? `$${pIdx++}` : '?'}`);
      params.push(Number(query.isActive));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1.3 นับจำนวนทั้งหมด (Total Count)
    const countSql = `
      SELECT COUNT(*)::int AS total 
      FROM users u 
      ${whereClause}
    `;
    const countRes = await this.db.query(countSql, params);
    const total = Number(countRes[0]?.total || 0);

    // 1.4 ดึงข้อมูลพนักงานพร้อม JOIN ฝ่ายและตำแหน่ง
    const dataParams = [...params];
    const limitPh = isPg ? `$${pIdx++}` : '?';
    const offsetPh = isPg ? `$${pIdx++}` : '?';
    dataParams.push(limit, offset);

    const dataSql = `
      SELECT 
        u.user_id,
        u.username,
        u.employee_code,
        u.prefix_id,
        pr.prefix_name,
        u.gender,
        u.first_name,
        u.last_name,
        u.full_name,
        u.nickname,
        u.phone,
        u.email,
        u.avatar_url,
        u.division_id,
        d.division_code,
        d.division_name,
        u.position_id,
        p.position_code,
        p.position_name,
        p.level AS position_level,
        u.employee_type,
        u.employment_status,
        u.start_date,
        u.end_date,
        u.is_active,
        COALESCE(u.permission_status, 1) AS permission_status,
        u.permission_remark,
        u.last_login,
        u.created_at,
        u.updated_at,
        ${avatarSubquery} AS avatar_files
      FROM users u
      LEFT JOIN prefixes pr ON u.prefix_id = pr.prefix_id
      LEFT JOIN divisions d ON u.division_id = d.division_id
      LEFT JOIN positions p ON u.position_id = p.position_id
      ${whereClause}
      ORDER BY u.user_id DESC
      LIMIT ${limitPh} OFFSET ${offsetPh}
    `;

    const items = await this.db.query(dataSql, dataParams);

    // ดึง roles สำหรับแต่ละ user ในรายการเพื่อแสดงผลในตาราง (ส่งเฉพาะ roles ไม่ส่ง permissions)
    if (items && items.length > 0) {
      const userIds = items.map((u: any) => u.user_id);
      const placeholders = userIds.map((_, i) => (isPg ? `$${i + 1}` : '?')).join(',');
      const rolesSql = `
        SELECT ur.user_id, r.role_id, r.role_name
        FROM user_roles ur
        JOIN roles r ON ur.role_id = r.role_id
        WHERE ur.user_id IN (${placeholders}) AND r.is_active = 1
        ORDER BY r.role_id ASC
      `;
      const rolesList = await this.db.query(rolesSql, userIds);
      const rolesByUser: Record<number, any[]> = {};
      for (const r of rolesList) {
        if (!rolesByUser[r.user_id]) rolesByUser[r.user_id] = [];
        rolesByUser[r.user_id].push({ roleId: r.role_id, roleName: r.role_name });
      }
      for (const item of items) {
        item.roles = rolesByUser[item.user_id] || [];
      }
    }

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // =================================================================
  // 👤 2. FIND ONE: ดึงข้อมูลพนักงานรายคนพร้อมข้อมูลลูก (Contacts, Educations & Roles)
  // =================================================================
  async findOne(id: number) {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const avatarSubquery = this.uploadsService.buildFilesSubquery('users', 'u.user_id', 'avatar');

    const sql = `
      SELECT 
        u.user_id,
        u.username,
        u.employee_code,
        u.prefix_id,
        pr.prefix_name,
        u.gender,
        u.first_name,
        u.last_name,
        u.full_name,
        u.nickname,
        u.phone,
        u.email,
        u.address,
        u.avatar_url,
        u.division_id,
        d.division_code,
        d.division_name,
        u.position_id,
        p.position_code,
        p.position_name,
        p.level AS position_level,
        u.employee_type,
        u.employment_status,
        u.start_date,
        u.end_date,
        u.is_active,
        COALESCE(u.permission_status, 1) AS permission_status,
        u.permission_remark,
        u.last_login,
        u.created_at,
        u.created_by,
        u.updated_at,
        u.updated_by,
        ${avatarSubquery} AS avatar_files
      FROM users u
      LEFT JOIN prefixes pr ON u.prefix_id = pr.prefix_id
      LEFT JOIN divisions d ON u.division_id = d.division_id
      LEFT JOIN positions p ON u.position_id = p.position_id
      WHERE u.user_id = ${isPg ? '$1' : '?'} AND u.deleted_at IS NULL
    `;

    const users = await this.db.query(sql, [id]);
    if (!users || users.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${id}`);
    }

    const user = users[0];

    // ดึงผู้ติดต่อฉุกเฉิน (user_emergency_contacts)
    const contactsSql = `
      SELECT * FROM user_emergency_contacts 
      WHERE user_id = ${isPg ? '$1' : '?'} 
      ORDER BY is_primary DESC, contact_id ASC
    `;
    user.emergency_contacts = await this.db.query(contactsSql, [id]);

    // ดึงประวัติการศึกษา (user_educations)
    const educationsSql = `
      SELECT * FROM user_educations 
      WHERE user_id = ${isPg ? '$1' : '?'} 
      ORDER BY graduated_year DESC NULLS LAST, education_id ASC
    `;
    user.educations = await this.db.query(educationsSql, [id]);

    // ดึงบทบาทของพนักงาน (roles) - ส่งเฉพาะ roles ส่วน permissions ส่งเฉพาะตอน login / profile
    const rolesSql = `
      SELECT r.role_id, r.role_name, r.description 
      FROM user_roles ur 
      JOIN roles r ON ur.role_id = r.role_id 
      WHERE ur.user_id = ${isPg ? '$1' : '?'} AND r.is_active = 1 
      ORDER BY r.role_id ASC
    `;
    const userRoles = await this.db.query(rolesSql, [id]);
    user.roles = userRoles.map((r: any) => ({
      roleId: r.role_id,
      roleName: r.role_name,
      description: r.description,
    }));

    return user;
  }

  // =================================================================
  // ➕ 3. CREATE: สร้างพนักงานใหม่ (Transaction + Uploads Link)
  // =================================================================
  async create(dto: CreateUserDto, currentUsername: string) {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const client = await this.db.startTransaction();
    try {
      // 1. ตรวจสอบชื่อผู้ใช้งาน (Username) ซ้ำ
      const existsUser = await this.db.exists('users', { username: dto.username }, client);
      if (existsUser) {
        throw new BadRequestException(`ชื่อผู้ใช้งาน '${dto.username}' มีอยู่ในระบบแล้ว`);
      }

      // 2. ตรวจสอบหรือสร้างรหัสพนักงาน (Employee Code) อัตโนมัติ
      let employeeCode = dto.employeeCode?.trim() || null;
      if (employeeCode) {
        const existsCode = await this.db.exists('users', { employee_code: employeeCode }, client);
        if (existsCode) {
          throw new BadRequestException(`รหัสพนักงาน '${employeeCode}' มีอยู่ในระบบแล้ว`);
        }
      } else {
        const rows = await this.db.queryTx(
          client,
          `SELECT employee_code FROM users WHERE employee_code LIKE 'EMP%'`,
          [],
        );
        let maxNum = 0;
        for (const r of rows) {
          const match = String(r.employee_code || '').match(/^EMP(\d+)$/i);
          if (match) {
            const num = Number(match[1]);
            if (num > maxNum) maxNum = num;
          }
        }
        employeeCode = `EMP${String(maxNum + 1).padStart(3, '0')}`;
      }

      // 3. เข้ารหัสรหัสผ่านด้วย bcryptjs
      const passwordHash = await bcrypt.hash(dto.password, 10);
      const nowBangkok = FncCustom.dateNowBangkokString();
      const fullName = dto.fullName || `${dto.firstName} ${dto.lastName}`.trim();

      // 4. บันทึกข้อมูลตาราง users
      const userData: Record<string, any> = {
        username: dto.username,
        password_hash: passwordHash,
        employee_code: employeeCode,
        prefix_id: dto.prefixId || null,
        gender: dto.gender || null,
        first_name: dto.firstName,
        last_name: dto.lastName,
        full_name: fullName,
        nickname: dto.nickname || null,
        phone: dto.phone || null,
        email: dto.email || null,
        address: dto.address || null,
        division_id: dto.divisionId || null,
        position_id: dto.positionId || null,
        employee_type: dto.employeeType || 'FULL_TIME',
        employment_status: dto.employmentStatus || 'ACTIVE',
        start_date: dto.startDate ? FncCustom.toStandardDateString(dto.startDate) : null,
        end_date: dto.endDate ? FncCustom.toStandardDateString(dto.endDate) : null,
        created_at: nowBangkok,
        created_by: currentUsername,
        updated_at: nowBangkok,
        updated_by: currentUsername,
        is_active: 1,
      };

      const newUser = await this.db.insert('users', userData, client);
      const newUserId = Number(newUser.user_id || newUser.id);

      // 5. จัดการรูปโปรไฟล์ (ถ้ามี avatarId ให้สั่ง linkFiles จาก UploadsModule)
      if (dto.avatarId) {
        await this.uploadsService.linkFiles({
          uploadIds: [dto.avatarId],
          refTable: 'users',
          refId: newUserId,
          tag: 'avatar',
          userId: currentUsername,
          client,
        });

        // ดึง Path ของไฟล์มาอัปเดตลง avatar_url
        const fileRecord = await this.db.queryTx(
          client,
          `SELECT path FROM uploads WHERE id = ${isPg ? '$1' : '?'} LIMIT 1`,
          [dto.avatarId],
        );
        if (fileRecord.length > 0) {
          await this.db.update(
            'users',
            { avatar_url: fileRecord[0].path },
            { user_id: newUserId },
            client,
          );
        }
      }

      // 6. บันทึกข้อมูลผู้ติดต่อฉุกเฉิน (user_emergency_contacts)
      if (dto.emergencyContacts && dto.emergencyContacts.length > 0) {
        for (const c of dto.emergencyContacts) {
          await this.db.insert(
            'user_emergency_contacts',
            {
              user_id: newUserId,
              contact_name: c.contactName,
              relationship: c.relationship || null,
              phone: c.phone,
              phone_backup: c.phoneBackup || null,
              is_primary: c.isPrimary !== undefined ? c.isPrimary : 1,
              created_at: nowBangkok,
              created_by: currentUsername,
            },
            client,
          );
        }
      }

      // 7. บันทึกประวัติการศึกษา (user_educations)
      if (dto.educations && dto.educations.length > 0) {
        for (const e of dto.educations) {
          await this.db.insert(
            'user_educations',
            {
              user_id: newUserId,
              degree_level: e.degreeLevel,
              institution_name: e.institutionName,
              faculty: e.faculty || null,
              major: e.major || null,
              gpa: e.gpa || null,
              graduated_year: e.graduatedYear || null,
              created_at: nowBangkok,
              created_by: currentUsername,
            },
            client,
          );
        }
      }

      // 8. บันทึกบทบาทเริ่มต้น (user_roles) ถ้ามีการระบุ roleIds
      if (dto.roleIds && dto.roleIds.length > 0) {
        for (const rid of dto.roleIds) {
          await this.db.insert(
            'user_roles',
            {
              user_id: newUserId,
              role_id: rid,
              created_at: nowBangkok,
            },
            client,
          );
        }
      }

      // 9. Commit Transaction
      await this.db.commit(client);
      this.logger.log(`สร้างพนักงานใหม่ ${dto.username} (ID: ${newUserId}) สำเร็จ`);

      return {
        userId: newUserId,
        username: dto.username,
        fullName,
        message: 'สร้างพนักงานใหม่สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการสร้างพนักงาน: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // ✏️ 4. UPDATE: แก้ไขข้อมูลพนักงาน (Transaction + Uploads Sync)
  // =================================================================
  async update(id: number, dto: UpdateUserDto, currentUsername: string) {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const client = await this.db.startTransaction();
    try {
      // 1. ตรวจสอบว่ามีพนักงานในระบบหรือไม่
      const users = await this.db.queryTx(
        client,
        `SELECT * FROM users WHERE user_id = ${isPg ? '$1' : '?'} AND deleted_at IS NULL`,
        [id],
      );
      if (users.length === 0) {
        throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${id}`);
      }

      const existing = users[0];

      // 2. ตรวจสอบรหัสพนักงานซ้ำ (กรณีมีการเปลี่ยน employeeCode)
      if (dto.employeeCode && dto.employeeCode !== existing.employee_code) {
        const existsCode = await this.db.queryTx(
          client,
          `SELECT 1 FROM users WHERE employee_code = ${isPg ? '$1' : '?'} AND user_id != ${isPg ? '$2' : '?'} LIMIT 1`,
          [dto.employeeCode, id],
        );
        if (existsCode.length > 0) {
          throw new BadRequestException(`รหัสพนักงาน '${dto.employeeCode}' ถูกใช้งานโดยผู้อื่นแล้ว`);
        }
      }

      // 3. เตรียมข้อมูลสำหรับอัปเดต
      const nowBangkok = FncCustom.dateNowBangkokString();
      const firstName = dto.firstName || existing.first_name;
      const lastName = dto.lastName || existing.last_name;
      const fullName = dto.fullName || `${firstName} ${lastName}`.trim();

      const updateData: Record<string, any> = {
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
        updated_at: nowBangkok,
        updated_by: currentUsername,
      };

      if (dto.employeeCode !== undefined) updateData.employee_code = dto.employeeCode || null;
      if (dto.prefixId !== undefined) updateData.prefix_id = dto.prefixId || null;
      if (dto.gender !== undefined) updateData.gender = dto.gender || null;
      if (dto.nickname !== undefined) updateData.nickname = dto.nickname || null;
      if (dto.phone !== undefined) updateData.phone = dto.phone || null;
      if (dto.email !== undefined) updateData.email = dto.email || null;
      if (dto.address !== undefined) updateData.address = dto.address || null;
      if (dto.divisionId !== undefined) updateData.division_id = dto.divisionId || null;
      if (dto.positionId !== undefined) updateData.position_id = dto.positionId || null;
      if (dto.employeeType !== undefined) updateData.employee_type = dto.employeeType;
      if (dto.employmentStatus !== undefined) updateData.employment_status = dto.employmentStatus;
      if (dto.startDate !== undefined) {
        updateData.start_date = dto.startDate ? FncCustom.toStandardDateString(dto.startDate) : null;
      }
      if (dto.endDate !== undefined) {
        updateData.end_date = dto.endDate ? FncCustom.toStandardDateString(dto.endDate) : null;
      }

      // 4. จัดการรูปภาพ (ถ้ามี avatarId ส่งมา ให้ syncFiles)
      if (dto.avatarId !== undefined) {
        await this.uploadsService.syncFiles({
          newUploadIds: dto.avatarId ? [dto.avatarId] : [],
          refTable: 'users',
          refId: id,
          tag: 'avatar',
          userId: currentUsername,
          client,
        });

        if (dto.avatarId) {
          const fileRecord = await this.db.queryTx(
            client,
            `SELECT path FROM uploads WHERE id = ${isPg ? '$1' : '?'} LIMIT 1`,
            [dto.avatarId],
          );
          updateData.avatar_url = fileRecord.length > 0 ? fileRecord[0].path : null;
        } else {
          updateData.avatar_url = null;
        }
      }

      await this.db.update('users', updateData, { user_id: id }, client);

      // 5. ซิงก์ผู้ติดต่อฉุกเฉิน (ถ้ามีส่งมาใหม่ ให้ลบเดิมแล้วสร้างชุดใหม่)
      if (dto.emergencyContacts !== undefined) {
        await this.db.queryTx(
          client,
          `DELETE FROM user_emergency_contacts WHERE user_id = ${isPg ? '$1' : '?'}`,
          [id],
        );
        for (const c of dto.emergencyContacts) {
          await this.db.insert(
            'user_emergency_contacts',
            {
              user_id: id,
              contact_name: c.contactName,
              relationship: c.relationship || null,
              phone: c.phone,
              phone_backup: c.phoneBackup || null,
              is_primary: c.isPrimary !== undefined ? c.isPrimary : 1,
              created_at: nowBangkok,
              created_by: currentUsername,
            },
            client,
          );
        }
      }

      // 6. ซิงก์ประวัติการศึกษา (ถ้ามีส่งมาใหม่ ให้ลบเดิมแล้วสร้างชุดใหม่)
      if (dto.educations !== undefined) {
        await this.db.queryTx(
          client,
          `DELETE FROM user_educations WHERE user_id = ${isPg ? '$1' : '?'}`,
          [id],
        );
        for (const e of dto.educations) {
          await this.db.insert(
            'user_educations',
            {
              user_id: id,
              degree_level: e.degreeLevel,
              institution_name: e.institutionName,
              faculty: e.faculty || null,
              major: e.major || null,
              gpa: e.gpa || null,
              graduated_year: e.graduatedYear || null,
              created_at: nowBangkok,
              created_by: currentUsername,
            },
            client,
          );
        }
      }

      // 7. ซิงก์บทบาทหน้าที่ (ถ้ามีส่ง roleIds มาใหม่ ให้ลบเดิมแล้วบันทึกชุดใหม่)
      if (dto.roleIds !== undefined) {
        await this.db.queryTx(
          client,
          `DELETE FROM user_roles WHERE user_id = ${isPg ? '$1' : '?'}`,
          [id],
        );
        for (const rid of dto.roleIds) {
          await this.db.insert(
            'user_roles',
            {
              user_id: id,
              role_id: rid,
              created_at: nowBangkok,
            },
            client,
          );
        }
      }

      await this.db.commit(client);
      this.logger.log(`แก้ไขข้อมูลพนักงาน ID: ${id} สำเร็จ`);

      return {
        userId: id,
        message: 'แก้ไขข้อมูลพนักงานสำเร็จเรียบร้อยแล้ว',
      };
    } catch (error) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการแก้ไขพนักงาน: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // 🚦 5. UPDATE STATUS: สลับเปิด/ปิดการใช้งานระบบ (is_active)
  // =================================================================
  async updateStatus(id: number, isActive: number, currentUsername: string) {
    const exists = await this.db.exists('users', { user_id: id, deleted_at: null });
    if (!exists) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${id}`);
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    await this.db.update(
      'users',
      {
        is_active: Number(isActive),
        updated_at: nowBangkok,
        updated_by: currentUsername,
      },
      { user_id: id },
    );

    return {
      userId: id,
      isActive: Number(isActive),
      message: `เปลี่ยนสถานะการใช้งานเป็น ${Number(isActive) === 1 ? 'เปิดใช้งาน' : 'ระงับการใช้งาน'} สำเร็จ`,
    };
  }

  // =================================================================
  // 🔑 6. RESET PASSWORD: Admin รีเซ็ตรหัสผ่านใหม่ให้พนักงาน
  // =================================================================
  async resetPassword(id: number, dto: ResetPasswordDto, currentUsername: string) {
    const exists = await this.db.exists('users', { user_id: id, deleted_at: null });
    if (!exists) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${id}`);
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const nowBangkok = FncCustom.dateNowBangkokString();

    await this.db.update(
      'users',
      {
        password_hash: passwordHash,
        updated_at: nowBangkok,
        updated_by: currentUsername,
      },
      { user_id: id },
    );

    this.logger.log(`Admin (${currentUsername}) รีเซ็ตรหัสผ่านให้พนักงาน ID: ${id} สำเร็จ`);

    return {
      userId: id,
      message: 'รีเซ็ตรหัสผ่านใหม่สำเร็จเรียบร้อยแล้ว',
    };
  }

  // =================================================================
  // 🗑️ 7. REMOVE: ลบพนักงานแบบ Soft Delete (ไม่ลบแถวจริง)
  // =================================================================
  async remove(id: number, currentUsername: string) {
    const exists = await this.db.exists('users', { user_id: id, deleted_at: null });
    if (!exists) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${id}`);
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    await this.db.update(
      'users',
      {
        deleted_at: nowBangkok,
        deleted_by: currentUsername,
        is_active: 0,
      },
      { user_id: id },
    );

    this.logger.log(`พนักงาน ID: ${id} ถูก Soft Delete โดย ${currentUsername}`);

    return {
      userId: id,
      message: 'ลบข้อมูลพนักงานสำเร็จเรียบร้อยแล้ว',
    };
  }

  // =================================================================
  // 🛡️ 8. GET USER ROLES: ดึงรายการบทบาทของพนักงาน
  // =================================================================
  async getUserRoles(id: number) {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const exists = await this.db.exists('users', { user_id: id, deleted_at: null });
    if (!exists) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${id}`);
    }

    const sql = `
      SELECT r.role_id, r.role_name, r.description 
      FROM user_roles ur 
      JOIN roles r ON ur.role_id = r.role_id 
      WHERE ur.user_id = ${isPg ? '$1' : '?'} AND r.is_active = 1 
      ORDER BY r.role_id ASC
    `;
    const roles = await this.db.query(sql, [id]);

    return {
      userId: id,
      roles: roles.map((r: any) => ({
        roleId: r.role_id,
        roleName: r.role_name,
        description: r.description,
      })),
    };
  }

  // =================================================================
  // 🛡️ 9. ASSIGN USER ROLES: กำหนด/บันทึกบทบาทให้กับพนักงาน
  // =================================================================
  async assignUserRoles(id: number, roleIds: number[], currentUsername: string) {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const exists = await this.db.exists('users', { user_id: id, deleted_at: null });
    if (!exists) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${id}`);
    }

    const client = await this.db.startTransaction();
    try {
      // 1. ลบบทบาทเดิมของพนักงานคนนี้ออกก่อน
      await this.db.queryTx(
        client,
        `DELETE FROM user_roles WHERE user_id = ${isPg ? '$1' : '?'}`,
        [id],
      );

      // 2. ผูกบทบาทชุดใหม่เข้าไป
      const nowBangkok = FncCustom.dateNowBangkokString();
      if (roleIds && roleIds.length > 0) {
        for (const rid of roleIds) {
          await this.db.insert(
            'user_roles',
            { user_id: id, role_id: rid, created_at: nowBangkok },
            client,
          );
        }
      }

      await this.db.commit(client);
      this.logger.log(`กำหนดบทบาทให้พนักงาน ID: ${id} (${roleIds.length} บทบาท) สำเร็จ`);

      return {
        userId: id,
        roleIds,
        message: 'กำหนดบทบาทให้พนักงานสำเร็จเรียบร้อยแล้ว',
      };
    } catch (error) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการกำหนดบทบาทให้พนักงาน: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // 🏢 10. GET DIVISIONS LOOKUP: ดึงรายการฝ่าย/แผนก สำหรับ Dropdown
  // =================================================================
  async getDivisionsLookup() {
    const sql = `
      SELECT 
        division_id, 
        division_code, 
        division_name, 
        manager_user_id 
      FROM divisions 
      WHERE is_active = 1 
      ORDER BY division_code ASC, division_name ASC
    `;
    const divisions = await this.db.query(sql);
    return divisions.map((d: any) => ({
      divisionId: d.division_id,
      divisionCode: d.division_code,
      divisionName: d.division_name,
      managerUserId: d.manager_user_id,
    }));
  }

  // =================================================================
  // 💼 11. GET POSITIONS LOOKUP: ดึงรายการตำแหน่ง สำหรับ Dropdown
  // =================================================================
  async getPositionsLookup() {
    const sql = `
      SELECT 
        position_id, 
        position_code, 
        position_name, 
        level 
      FROM positions 
      WHERE is_active = 1 
      ORDER BY level ASC, position_name ASC
    `;
    const positions = await this.db.query(sql);
    return positions.map((p: any) => ({
      positionId: p.position_id,
      positionCode: p.position_code,
      positionName: p.position_name,
      level: p.level,
    }));
  }

  async getPrefixesLookup() {
    const sql = `
      SELECT prefix_id, prefix_name
      FROM prefixes
      WHERE is_active = 1
      ORDER BY sort_order ASC, prefix_id ASC
    `;
    const rows = await this.db.query(sql);
    return rows.map((p: any) => ({
      prefixId: Number(p.prefix_id),
      prefixName: p.prefix_name,
    }));
  }
}


