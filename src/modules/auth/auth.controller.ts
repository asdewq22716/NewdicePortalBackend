import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CurrentUser, Public, JwtAuthGuard } from '../../toolsAK';

@ApiTags('Auth (ระบบยืนยันตัวตนและการเข้าถึง)')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // =================================================================
  // 1. เข้าสู่ระบบ (Public Endpoint)
  // =================================================================
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'เข้าสู่ระบบด้วย Username และ Password (ออก JWT Bearer Token)',
  })
  @ApiResponse({
    status: 200,
    description: 'เข้าสู่ระบบสำเร็จ คืนค่า accessToken และข้อมูลโปรไฟล์',
  })
  @ApiResponse({
    status: 401,
    description: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกระงับ',
  })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // =================================================================
  // 2. ดึงข้อมูลโปรไฟล์ผู้ใช้งานปัจจุบัน
  // =================================================================
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'ดึงข้อมูลโปรไฟล์ของผู้ใช้งานที่กำลัง Login อยู่',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงข้อมูลโปรไฟล์สำเร็จ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async getProfile(@CurrentUser() user: any) {
    const userId = Number(user.userId || user.sub || user.id);
    return this.authService.getProfile(userId);
  }

  // =================================================================
  // 3. เปลี่ยนรหัสผ่านของตนเอง
  // =================================================================
  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'เปลี่ยนรหัสผ่านของผู้ใช้งานปัจจุบัน (ต้องยืนยันรหัสเดิม)',
  })
  @ApiResponse({
    status: 200,
    description: 'เปลี่ยนรหัสผ่านสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'รหัสผ่านเดิมไม่ถูกต้อง หรือรหัสผ่านใหม่ไม่ตรงกัน',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async changePassword(
    @CurrentUser() user: any,
    @Body() dto: ChangePasswordDto,
  ) {
    const userId = Number(user.userId || user.sub || user.id);
    return this.authService.changePassword(userId, dto);
  }
}

