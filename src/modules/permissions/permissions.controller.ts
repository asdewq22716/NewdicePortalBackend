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
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PermissionsService } from './permissions.service';
import { SaveUserPermissionsOverrideDto } from './dto/user-permission-override.dto';
import { CreatePermissionGroupDto } from './dto/create-permission-group.dto';
import { UpdatePermissionGroupDto } from './dto/update-permission-group.dto';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import {
  QueryPermissionCatalogDto,
  QueryPermissionItemsDto,
} from './dto/query-permission.dto';
import { SyncPermissionsDto } from './dto/sync-permissions.dto';
import { SyncPermissionsExamples } from './dto/sync-permissions.examples';
import { UpdateUserPermissionStatusDto } from './dto/update-user-permission-status.dto';
import {
  JwtAuthGuard,
  PermissionsGuard,
  RequirePermissions,
  CurrentUser,
} from '../../toolsAK';

@ApiTags('Permissions (คลังสิทธิ์และการคำนวณสิทธิ์)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  // =================================================================
  // 1. ดึงแคตตาล็อกสิทธิ์ & โครงสร้าง Hierarchy Tree
  // =================================================================
  @Get()
  @ApiOperation({
    summary: 'ดึงรายการสิทธิ์ทั้งหมดของระบบ จัดกลุ่มตามหมวดหมู่ (รองรับ includeInactive & ungrouped)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงรายการสิทธิ์สำเร็จ คืนค่า Array ของหมวดหมู่พร้อมรายการสิทธิ์',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async getCatalog(@Query() query: QueryPermissionCatalogDto) {
    return this.permissionsService.getPermissionsCatalog(query);
  }

  @Get('tree')
  @ApiOperation({
    summary: 'ดึงโครงสร้างกลุ่มและสิทธิ์แบบ Hierarchy Tree (ซ้อนชั้นด้วย parent_id)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงโครงสร้าง Tree สำเร็จ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async getTree(@Query() query: QueryPermissionCatalogDto) {
    return this.permissionsService.getPermissionsTree(query);
  }

  @Put('sync')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'บันทึก/แก้ไข/ย้าย/ลบ โครงสร้างสิทธิ์ทั้งหมดแบบ Hierarchy Tree ในครั้งเดียว (Bulk Sync)',
  })
  @ApiBody({
    type: SyncPermissionsDto,
    examples: SyncPermissionsExamples,
  })
  @ApiResponse({
    status: 200,
    description: 'ซิงค์โครงสร้างสิทธิ์ทั้งหมดสำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลไม่ถูกต้อง หรือมีชื่อกลุ่ม / คีย์สิทธิ์ซ้ำซ้อน',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.manage)',
  })
  async syncPermissions(
    @Body() dto: SyncPermissionsDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.syncPermissions(dto, currentUsername, req);
  }

  // =================================================================
  // 2. จัดการกลุ่มสิทธิ์แบบรายตัว (Permission Groups CRUD)
  // =================================================================
  @Get('groups')
  @RequirePermissions('roles.view')
  @ApiOperation({
    summary: 'ดึงรายการกลุ่มสิทธิ์ทั้งหมด พร้อม parentId และจำนวนสิทธิ์ในแต่ละกลุ่ม',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงรายการกลุ่มสิทธิ์สำเร็จ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.view)',
  })
  async findAllGroups(@Query() query: QueryPermissionCatalogDto) {
    const includeInactive = query?.includeInactive !== false;
    return this.permissionsService.findAllGroups(includeInactive);
  }

  @Post('groups')
  @RequirePermissions('roles.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'สร้างกลุ่มสิทธิ์ใหม่ (รองรับระบุ parentId)',
  })
  @ApiResponse({
    status: 201,
    description: 'สร้างกลุ่มสิทธิ์สำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลไม่ถูกต้อง หรือชื่อกลุ่มสิทธิ์ซ้ำในระบบ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.manage)',
  })
  async createGroup(
    @Body() dto: CreatePermissionGroupDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.createGroup(dto, currentUsername, req);
  }

  @Put('groups/:id')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'แก้ไขข้อมูลกลุ่มสิทธิ์ (ชื่อกลุ่ม, parentId, ลำดับ, สถานะเปิด/ปิด)',
  })
  @ApiResponse({
    status: 200,
    description: 'แก้ไขกลุ่มสิทธิ์สำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลไม่ถูกต้อง, ชื่อซ้ำ, หรือเกิด Circular Parent',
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
    description: 'ไม่พบกลุ่มสิทธิ์ที่ระบุ',
  })
  async updateGroup(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePermissionGroupDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.updateGroup(id, dto, currentUsername, req);
  }

  @Delete('groups/:id')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'ลบกลุ่มสิทธิ์ (ขยับกลุ่มลูกขึ้น 1 ระดับ และปลดสิทธิ์ลูกเป็นยังไม่มีกลุ่ม)',
  })
  @ApiResponse({
    status: 200,
    description: 'ลบกลุ่มสิทธิ์สำเร็จ',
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
    description: 'ไม่พบกลุ่มสิทธิ์ที่ระบุ',
  })
  async deleteGroup(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.deleteGroup(id, currentUsername, req);
  }

  // =================================================================
  // 3. จัดการรายการกุญแจสิทธิ์ (Permissions Items CRUD)
  // =================================================================
  @Get('items')
  @RequirePermissions('roles.view')
  @ApiOperation({
    summary: 'ดึงรายการกุญแจสิทธิ์แบบแบนสำหรับตารางจัดการ (รองรับ search, groupId, includeInactive)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงรายการกุญแจสิทธิ์สำเร็จ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.view)',
  })
  async findAllItems(@Query() query: QueryPermissionItemsDto) {
    return this.permissionsService.findAllItems(query);
  }

  @Post()
  @RequirePermissions('roles.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'สร้างกุญแจสิทธิ์ใหม่ (Permission Key)',
  })
  @ApiResponse({
    status: 201,
    description: 'สร้างสิทธิ์ใหม่สำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลไม่ถูกต้อง, pKey ซ้ำ หรือไม่พบกลุ่มสิทธิ์ที่ระบุ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.manage)',
  })
  async createPermission(
    @Body() dto: CreatePermissionDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.createPermission(dto, currentUsername, req);
  }

  // =================================================================
  // 4. สิทธิ์รายบุคคล, Breakdown และ Kill Switch
  // =================================================================
  @Get('user/:userId')
  @ApiOperation({
    summary: 'ดูสิทธิ์รวมสุทธิ (Effective Permissions) ของพนักงานคนนั้น',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงสิทธิ์รวมสุทธิสำเร็จ คืนค่า { roles: [...], permissions: [...] }',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  async getEffectivePermissions(@Param('userId', ParseIntPipe) userId: number) {
    return this.permissionsService.getEffectivePermissions(userId);
  }

  @Get('user/:userId/detail')
  @RequirePermissions('roles.view')
  @ApiOperation({
    summary: 'ดูรายละเอียดสิทธิ์รายคนแบบเจาะลึก (Breakdown: Role vs Override Allow vs Override Deny vs Kill Switch)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงรายละเอียด Permission Breakdown สำเร็จ',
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
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุ',
  })
  async getPermissionBreakdown(@Param('userId', ParseIntPipe) userId: number) {
    return this.permissionsService.getPermissionBreakdown(userId);
  }

  @Get('user/:userId/overrides')
  @RequirePermissions('roles.view')
  @ApiOperation({
    summary: 'ดูรายการสิทธิ์พิเศษเฉพาะตัวพนักงาน (Overrides รายคน)',
  })
  @ApiResponse({
    status: 200,
    description: 'ดึงข้อมูลสิทธิ์พิเศษสำเร็จ',
  })
  @ApiResponse({
    status: 401,
    description: 'ไม่ได้เข้าสู่ระบบ หรือ Token หมดอายุ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณไม่มีสิทธิ์ในการเข้าถึงฟังก์ชันนี้ (ต้องการสิทธิ์: roles.view)',
  })
  async getUserOverrides(@Param('userId', ParseIntPipe) userId: number) {
    return this.permissionsService.getUserOverrides(userId);
  }

  @Post('user/:userId/overrides')
  @RequirePermissions('roles.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'กำหนด/แก้ไขสิทธิ์พิเศษเฉพาะตัวพนักงาน (Overrides: อนุญาตเพิ่ม หรือสั่งห้ามพิเศษ)',
  })
  @ApiResponse({
    status: 200,
    description: 'บันทึกสิทธิ์พิเศษสำเร็จ',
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
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุ',
  })
  async saveUserOverrides(
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: SaveUserPermissionsOverrideDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.saveUserOverrides(userId, dto, currentUsername, req);
  }

  @Patch('user/:userId/status')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'เปิด/ปิดสิทธิ์การใช้งานพนักงานชั่วคราว (User Kill Switch: 1 = ปกติ, 0 = ระงับสิทธิ์ทันที)',
  })
  @ApiResponse({
    status: 200,
    description: 'อัปเดตสถานะสิทธิ์พนักงานสำเร็จ',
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
    description: 'ไม่พบข้อมูลพนักงานรหัสที่ระบุ',
  })
  async updateUserPermissionStatus(
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: UpdateUserPermissionStatusDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.updateUserPermissionStatus(
      userId,
      dto,
      currentUsername,
      req,
    );
  }

  // =================================================================
  // 5. แก้ไขและลบกุญแจสิทธิ์รายตัว (:id ต้องอยู่หลัง static routes)
  // =================================================================
  @Put(':id')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'แก้ไขกุญแจสิทธิ์ (pKey, pLabel, groupId, sortOrder, isActive)',
  })
  @ApiResponse({
    status: 200,
    description: 'แก้ไขสิทธิ์สำเร็จ',
  })
  @ApiResponse({
    status: 400,
    description: 'ข้อมูลไม่ถูกต้อง, pKey ซ้ำ หรือไม่พบกลุ่มสิทธิ์ที่ระบุ',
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
    description: 'ไม่พบข้อมูลสิทธิ์ที่ระบุ',
  })
  async updatePermission(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePermissionDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.updatePermission(id, dto, currentUsername, req);
  }

  @Delete(':id')
  @RequirePermissions('roles.manage')
  @ApiOperation({
    summary: 'ลบกุญแจสิทธิ์ (ล้างการผูกกับบทบาทและสิทธิ์พิเศษรายคนด้วย)',
  })
  @ApiResponse({
    status: 200,
    description: 'ลบสิทธิ์สำเร็จ',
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
    description: 'ไม่พบข้อมูลสิทธิ์ที่ระบุ',
  })
  async deletePermission(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const currentUsername = user?.username || String(user?.userId || 'admin');
    return this.permissionsService.deletePermission(id, currentUsername, req);
  }
}
