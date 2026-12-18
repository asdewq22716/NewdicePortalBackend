import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { FncDB, FncCustom } from '../../toolsAK';
import { PermissionsService } from '../permissions';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly fncDb: FncDB,
    private readonly jwtService: JwtService,
    private readonly permissionsService: PermissionsService,
  ) {}

  // =================================================================
  // 🔑 1. เข้าสู่ระบบ (Login & Issue JWT Bearer Token)
  // =================================================================
  async login(dto: LoginDto) {
    // 1. ค้นหาข้อมูลผู้ใช้งานจากชื่อบัญชี (Username)
    const users = await this.fncDb.select<any>('users', {
      username: dto.username,
    });

    // 2. ตรวจสอบว่าพบบัญชีผู้ใช้งานหรือไม่ และตรวจ Soft Delete
    if (!users || users.length === 0 || users[0].deleted_at) {
      throw new UnauthorizedException('ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
    }

    const user = users[0];

    // 3. ตรวจสอบสถานะการใช้งานของบัญชี (is_active)
    if (Number(user.is_active) !== 1) {
      throw new UnauthorizedException(
        'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ',
      );
    }

    // 4. ตรวจสอบรหัสผ่านด้วย bcrypt
    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.password_hash || '',
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
    }

    // 5. บันทึกวันเวลาเข้าสู่ระบบล่าสุด (Timezone: Asia/Bangkok)
    const nowBangkok = FncCustom.dateNowBangkokString();
    await this.fncDb.update(
      'users',
      { last_login: nowBangkok },
      { user_id: user.user_id },
    );

    // 6. คำนวณสิทธิ์รวมสุทธิ (Roles & Effective Permissions)
    const { roles, permissions } =
      await this.permissionsService.getEffectivePermissions(user.user_id);

    // 7. สร้าง JWT Payload และ Sign ออก Token
    const payload = {
      sub: user.user_id,
      userId: user.user_id,
      username: user.username,
      fullName: user.full_name,
      email: user.email,
      roles,
      permissions,
    };

    const accessToken = this.jwtService.sign(payload);

    this.logger.log(`ผู้ใช้งาน ${user.username} (ID: ${user.user_id}) เข้าสู่ระบบสำเร็จ`);

    // 8. คืนค่าผลลัพธ์
    return {
      accessToken,
      tokenType: 'Bearer',
      user: {
        userId: user.user_id,
        username: user.username,
        fullName: user.full_name,
        firstName: user.first_name,
        lastName: user.last_name,
        email: user.email,
        positionName: user.position_name,
        divisionName: user.division_name,
        lastLogin: nowBangkok,
        permissionStatus: user.permission_status ?? 1,
        permissionRemark: user.permission_remark ?? null,
        roles,
        permissions,
      },
    };
  }

  // =================================================================
  // 👤 2. ดึงข้อมูลโปรไฟล์ผู้ใช้งานปัจจุบัน (Get Current Profile)
  // =================================================================
  async getProfile(userId: number) {
    // 1. ค้นหาข้อมูลผู้ใช้งานตาม user_id
    const users = await this.fncDb.select<any>('users', {
      user_id: userId,
    });

    if (!users || users.length === 0 || users[0].deleted_at) {
      throw new NotFoundException('ไม่พบข้อมูลผู้ใช้งานในระบบ');
    }

    const user = users[0];

    // 2. คำนวณสิทธิ์รวมสุทธิ (Roles & Effective Permissions)
    const { roles, permissions } =
      await this.permissionsService.getEffectivePermissions(userId);

    // 3. คืนค่าข้อมูลโปรไฟล์ (ตัด password_hash ออกเพื่อความปลอดภัย)
    return {
      userId: user.user_id,
      username: user.username,
      fullName: user.full_name,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      positionName: user.position_name,
      divisionName: user.division_name,
      lastLogin: user.last_login,
      isActive: user.is_active,
      permissionStatus: user.permission_status ?? 1,
      permissionRemark: user.permission_remark ?? null,
      createdAt: user.created_at,
      roles,
      permissions,
    };
  }

  // =================================================================
  // 🔒 3. เปลี่ยนรหัสผ่านของตนเอง (Change Password)
  // =================================================================
  async changePassword(userId: number, dto: ChangePasswordDto) {
    // 1. ตรวจสอบความถูกต้องของรหัสผ่านใหม่
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
    }

    if (dto.oldPassword === dto.newPassword) {
      throw new BadRequestException('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม');
    }

    // 2. ค้นหาข้อมูลผู้ใช้งาน
    const users = await this.fncDb.select<any>('users', {
      user_id: userId,
    });

    if (!users || users.length === 0 || users[0].deleted_at) {
      throw new NotFoundException('ไม่พบข้อมูลผู้ใช้งานในระบบ');
    }

    const user = users[0];

    // 3. ตรวจสอบรหัสผ่านเดิมด้วย bcrypt
    const isOldPasswordCorrect = await bcrypt.compare(
      dto.oldPassword,
      user.password_hash || '',
    );
    if (!isOldPasswordCorrect) {
      throw new BadRequestException('รหัสผ่านปัจจุบันไม่ถูกต้อง');
    }

    // 4. เข้ารหัสรหัสผ่านใหม่ (Salt Rounds = 10)
    const saltRounds = 10;
    const newPasswordHash = await bcrypt.hash(dto.newPassword, saltRounds);

    // 5. บันทึกรหัสผ่านใหม่ลงฐานข้อมูล
    const nowBangkok = FncCustom.dateNowBangkokString();
    await this.fncDb.update(
      'users',
      {
        password_hash: newPasswordHash,
        updated_at: nowBangkok,
        updated_by: user.username || String(user.user_id),
      },
      { user_id: userId },
    );

    this.logger.log(`ผู้ใช้งาน ${user.username} (ID: ${userId}) เปลี่ยนรหัสผ่านสำเร็จ`);

    return {
      message: 'เปลี่ยนรหัสผ่านสำเร็จเรียบร้อยแล้ว',
    };
  }
}

