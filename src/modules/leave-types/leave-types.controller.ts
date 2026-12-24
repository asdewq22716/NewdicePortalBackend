import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  JwtAuthGuard,
  PermissionsGuard,
  RequirePermissions,
} from '../../toolsAK';
import {
  CreateLeaveTypeDto,
  UpdateLeaveTypeDto,
  UpdateLeaveTypeStatusDto,
} from './dto/leave-type.dto';
import { LeaveTypesService } from './leave-types.service';

@ApiTags('Leave Types (ระบบจัดการประเภทการลา)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('leave-types')
export class LeaveTypesController {
  constructor(private readonly leaveTypesService: LeaveTypesService) {}

  @Get('public')
  @ApiOperation({ summary: 'ดึงประเภทการลาที่เปิดใช้งาน (สำหรับพนักงานทุกคน)' })
  findPublic() {
    return this.leaveTypesService.findPublic();
  }

  @Get()
  @RequirePermissions('leave_types.view')
  @ApiOperation({ summary: 'ดึงรายการประเภทการลาทั้งหมด' })
  findAll() {
    return this.leaveTypesService.findAll();
  }

  @Get(':id')
  @RequirePermissions('leave_types.view')
  @ApiOperation({ summary: 'ดึงรายละเอียดประเภทการลาและขั้นบันไดอายุงาน' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.leaveTypesService.findOne(id);
  }

  @Post()
  @RequirePermissions('leave_types.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'สร้างประเภทการลาใหม่' })
  create(@Body() dto: CreateLeaveTypeDto, @CurrentUser() user: any) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.leaveTypesService.create(dto, username);
  }

  @Put(':id')
  @RequirePermissions('leave_types.manage')
  @ApiOperation({ summary: 'แก้ไขข้อมูลประเภทการลา' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLeaveTypeDto,
    @CurrentUser() user: any,
  ) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.leaveTypesService.update(id, dto, username);
  }

  @Patch(':id/status')
  @RequirePermissions('leave_types.manage')
  @ApiOperation({ summary: 'เปิด/ปิดการใช้งานประเภทการลา' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLeaveTypeStatusDto,
    @CurrentUser() user: any,
  ) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.leaveTypesService.updateStatus(id, dto.isActive, username);
  }

  @Delete(':id')
  @RequirePermissions('leave_types.manage')
  @ApiOperation({ summary: 'ลบประเภทการลา (Soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: any) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.leaveTypesService.remove(id, username);
  }
}
