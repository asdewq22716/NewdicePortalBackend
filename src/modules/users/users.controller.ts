import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseIntPipe,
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
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { QueryUserDto } from './dto/query-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { AssignUserRolesDto } from './dto/assign-user-roles.dto';
import {
  JwtAuthGuard,
  PermissionsGuard,
  RequirePermissions,
  CurrentUser,
} from '../../toolsAK';

@ApiTags('Users (ระบบจัดการพนักงานและผู้ใช้งาน)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // =================================================================
  // 1. ดึงรายชื่อพนักงานทั้งหมด (Pagination, Search, Filter)
  // =================================================================
  @Get()
  @ApiOperation({
    summary: 'ดึงรายชื่อพนักงานทั้งหมด (รองรับ Pagination, ค้นหา, กรองตามฝ่าย/ตำแหน่ง/สถานะ)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงข้อมูลสำเร็จ คืนค่า { items: [...], total, page, limit, totalPages }',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async findAll(@Query() query: QueryUserDto) {
    return this.usersService.findAll(query);
  }

  // =================================================================
  // 🏢 1.1 ดึงรายการฝ่าย/แผนก สำหรับแสดงผลใน Dropdown
  // =================================================================
  @Get('lookups/divisions')
  @ApiOperation({
    summary: 'ดึงรายการฝ่าย/แผนก (สำหรับแสดงผลใน Dropdown เลือกฝ่ายของพนักงาน)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงรายการฝ่ายสำเร็จ คืนค่า Array ของ { divisionId, divisionCode, divisionName, managerUserId }',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async getDivisionsLookup() {
    return this.usersService.getDivisionsLookup();
  }

  // =================================================================
  // 💼 1.2 ดึงรายการตำแหน่งงาน สำหรับแสดงผลใน Dropdown
  // =================================================================
  @Get('lookups/positions')
  @ApiOperation({
    summary: 'ดึงรายการตำแหน่งงาน (สำหรับแสดงผลใน Dropdown เลือกตำแหน่งของพนักงาน)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงรายการตำแหน่งสำเร็จ คืนค่า Array ของ { positionId, positionCode, positionName, level }',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async getPositionsLookup() {
    return this.usersService.getPositionsLookup();
  }

  @Get('lookups/prefixes')
  @ApiOperation({
    summary: 'ดึงรายการคำนำหน้าชื่อ (สำหรับแสดงผลใน Dropdown)',
  })
  async getPrefixesLookup() {
    return this.usersService.getPrefixesLookup();
  }

  // =================================================================
  // 2. ดึงข้อมูลพนักงานรายคน (พร้อมผู้ติดต่อฉุกเฉิน, ประวัติการศึกษา และบทบาท Roles)
  // =================================================================
  @Get(':id')
  @ApiOperation({
    summary: 'ดึงข้อมูลพนักงานรายบุคคล (พร้อมข้อมูลผู้ติดต่อฉุกเฉิน ประวัติการศึกษา และบทบาท roles)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงข้อมูลพนักงานสำเร็จ คืนค่า Object รายละเอียดพนักงาน พร้อม roles, emergency_contacts, educations (ส่วน permissions จะส่งเฉพาะตอนเข้าสู่ระบบ login / profile)',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุในระบบ',
  })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  // =================================================================
  // 3. สร้างพนักงานใหม่
  // =================================================================
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'สร้างพนักงานใหม่ (รองรับผูกรูปภาพจาก uploads, ผู้ติดต่อฉุกเฉิน และประวัติการศึกษา)',
  })
  @ApiResponse({
    status: 201,
    description: 'สร้างพนักงานใหม่สำเร็จ คืนค่า userId และข้อมูลยืนยัน',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลที่ส่งมาไม่ถูกต้อง หรือ Username/รหัสพนักงานซ้ำในระบบ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async create(
    @Body() dto: CreateUserDto,
    @CurrentUser() user: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.usersService.create(dto, currentUsername);
  }

  // =================================================================
  // 4. แก้ไขข้อมูลพนักงาน
  // =================================================================
  @Put(':id')
  @ApiOperation({
    summary: 'แก้ไขข้อมูลส่วนตัวและการจ้างงานของพนักงาน',
  })
  @ApiResponse({
    status: 200,
    description: 'แก้ไขข้อมูลพนักงานสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลที่ส่งมาไม่ถูกต้อง หรือรหัสพนักงานซ้ำกับผู้อื่น',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุในระบบ',
  })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.usersService.update(id, dto, currentUsername);
  }

  // =================================================================
  // 5. สลับเปิด/ปิดสถานะการใช้งานระบบ (is_active)
  // =================================================================
  @Patch(':id/status')
  @ApiOperation({
    summary: 'สลับเปิด/ปิดสถานะการใช้งานระบบของพนักงาน (1 = เปิดใช้งาน, 0 = ระงับการใช้งาน)',
  })
  @ApiResponse({
    status: 200,
    description: 'เปลี่ยนสถานะการใช้งานสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ค่าสถานะไม่ถูกต้อง (ต้องเป็น 0 หรือ 1 เท่านั้น)',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุในระบบ',
  })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
    @CurrentUser() user: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.usersService.updateStatus(id, dto.isActive, currentUsername);
  }

  // =================================================================
  // 6. Admin รีเซ็ตรหัสผ่านใหม่ให้พนักงาน
  // =================================================================
  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Admin สั่งรีเซ็ตรหัสผ่านใหม่ให้กับพนักงาน',
  })
  @ApiResponse({
    status: 200,
    description: 'รีเซ็ตรหัสผ่านใหม่สำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุในระบบ',
  })
  async resetPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPasswordDto,
    @CurrentUser() user: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.usersService.resetPassword(id, dto, currentUsername);
  }

  // =================================================================
  // 7. ลบพนักงานแบบ Soft Delete
  // =================================================================
  @Delete(':id')
  @ApiOperation({
    summary: 'ลบข้อมูลพนักงานแบบ Soft Delete (ไม่ลบแถวจริงออกจากฐานข้อมูล)',
  })
  @ApiResponse({
    status: 200,
    description: 'ลบข้อมูลพนักงานสำเร็จ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุในระบบ',
  })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.usersService.remove(id, currentUsername);
  }

  // =================================================================
  // 8. ดึงรายการบทบาทของพนักงานคนนั้น
  // =================================================================
  @Get(':id/roles')
  @RequirePermissions('roles.view')
  @ApiOperation({
    summary: 'ดึงรายการบทบาท (Roles) ทั้งหมดที่พนักงานคนนี้ถือครองอยู่',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงข้อมูลบทบาทสำเร็จ คืนค่า { userId, roles: [...] }',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.view)',
  })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุในระบบ',
  })
  async getUserRoles(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.getUserRoles(id);
  }

  // =================================================================
  // 9. กำหนด/บันทึกบทบาทให้กับพนักงาน
  // =================================================================
  @Post(':id/roles')
  @RequirePermissions('roles.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'กำหนด/สลับบทบาท (Roles) ให้กับพนักงาน',
  })
  @ApiResponse({
    status: 200,
    description: 'กำหนดบทบาทสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลที่ส่งมาไม่ถูกต้อง',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.manage)',
  })
  @ApiResponse({
    status: 404,
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุในระบบ',
  })
  async assignUserRoles(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignUserRolesDto,
    @CurrentUser() user: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.usersService.assignUserRoles(id, dto.roleIds, currentUsername);
  }
}


