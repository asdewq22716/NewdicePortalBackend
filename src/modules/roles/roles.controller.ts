import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Req,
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
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRoleStatusDto } from './dto/update-role-status.dto';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';
import {
  JwtAuthGuard,
  PermissionsGuard,
  RequirePermissions,
  CurrentUser,
} from '../../toolsAK';

@ApiTags('Roles (ระบบจัดการบทบาทหน้าที่)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  // =================================================================
  // 1. ดึงบทบาททั้งหมด พร้อมรายการสิทธิ์ที่ผูกอยู่
  // =================================================================
  @Get()
  @RequirePermissions('roles.view')
  @ApiOperation({
    summary: 'ดึงบทบาททั้งหมดในระบบ พร้อมสิทธิ์ที่ผูกอยู่และจำนวนสิทธิ์',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงรายการบทบาทสำเร็จ คืนค่า Array ของข้อมูลบทบาท',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.view)',
  })
  async findAll() {
    return this.rolesService.findAll();
  }

  // =================================================================
  // 2. ดึงรายละเอียดบทบาทรายตัว
  // =================================================================
  @Get(':id')
  @RequirePermissions('roles.view')
  @ApiOperation({
    summary: 'ดึงข้อมูลบทบาทรายตัว พร้อมรายการสิทธิ์',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงข้อมูลบทบาทสำเร็จ คืนค่า Object รายละเอียด',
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
    description: 'ไม่พบข้อมูลบทบาทรหัสที่ระบุ',
  })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.rolesService.findOne(id);
  }

  // =================================================================
  // 3. สร้างบทบาทใหม่
  // =================================================================
  @Post()
  @RequirePermissions('roles.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'สร้างบทบาทใหม่ พร้อมระบุสิทธิ์เริ่มต้น',
  })
  @ApiResponse({
    status: 201,
    description: 'สร้างบทบาทใหม่สำเร็จ คืนค่า roleId และข้อความยืนยัน',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลไม่ถูกต้อง หรือชื่อบทบาทซ้ำในระบบ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.manage)',
  })
  async create(
    @Body() dto: CreateRoleDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.rolesService.create(dto, currentUsername, req);
  }

  // =================================================================
  // 4. แก้ไขข้อมูลบทบาท
  // =================================================================
  @Put(':id')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'แก้ไขชื่อบทบาท คำอธิบาย และสถานะบทบาท',
  })
  @ApiResponse({
    status: 200,
    description: 'แก้ไขข้อมูลบทบาทสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลไม่ถูกต้อง หรือชื่อบทบาทใหม่ซ้ำกับผู้อื่น',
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
    description: 'ไม่พบข้อมูลบทบาทรหัสที่ระบุ',
  })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.rolesService.update(id, dto, currentUsername, req);
  }

  // =================================================================
  // 5. ระงับ/เปิดคืนสิทธิ์ของบทบาทชั่วคราว (Role Kill Switch)
  // =================================================================
  @Patch(':id/status')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'เปิด/ระงับสิทธิ์ของบทบาทชั่วคราว (มีผลกับผู้ใช้งานที่ถือบทบาทนี้ทันที)',
  })
  @ApiResponse({
    status: 200,
    description: 'อัปเดตสถานะบทบาทสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ไม่อนุญาตให้ระงับสิทธิ์บทบาท ADMIN หลักของระบบ',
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
    description: 'ไม่พบข้อมูลบทบาทรหัสที่ระบุ',
  })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleStatusDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.rolesService.updateRoleStatus(id, dto, currentUsername, req);
  }

  // =================================================================
  // 6. บันทึก/ซิงก์รายการสิทธิ์ให้กับบทบาท
  // =================================================================
  @Post(':id/permissions')
  @RequirePermissions('roles.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'กำหนด/บันทึกรายการสิทธิ์ทั้งหมดให้กับบทบาทนั้นๆ',
  })
  @ApiResponse({
    status: 200,
    description: 'บันทึกสิทธิ์ประจำบทบาทสำเร็จ',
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
    description: 'ไม่พบข้อมูลบทบาทรหัสที่ระบุ',
  })
  async assignPermissions(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignPermissionsDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.rolesService.assignPermissions(id, dto, currentUsername, req);
  }

  // =================================================================
  // 7. ลบบทบาท (Soft Delete)
  // =================================================================
  @Delete(':id')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'ลบบทบาท (ห้ามลบบทบาท ADMIN)',
  })
  @ApiResponse({
    status: 200,
    description: 'ลบบทบาทสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ไม่อนุญาตให้ลบบทบาท ADMIN',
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
    description: 'ไม่พบข้อมูลบทบาทรหัสที่ระบุ',
  })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.rolesService.remove(id, currentUsername, req);
  }
}
