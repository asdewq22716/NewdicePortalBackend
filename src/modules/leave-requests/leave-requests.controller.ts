import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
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
  CreateLeaveRequestDto,
  RejectLeaveRequestDto,
  UpdateLeaveAttachmentDto,
} from './dto/leave-request.dto';
import { LeaveRequestsService } from './leave-requests.service';

@ApiTags('Leave Requests (ระบบยื่นใบลาและอนุมัติใบลา)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('leave-requests')
export class LeaveRequestsController {
  constructor(private readonly leaveRequestsService: LeaveRequestsService) {}

  @Get('my')
  @ApiOperation({ summary: 'ดึงประวัติใบลาและวันลาคงเหลือของพนักงานปัจจุบัน' })
  getMy(@CurrentUser() user: any) {
    const userId = Number(user?.userId || user?.sub);
    return this.leaveRequestsService.getMyLeaveData(userId);
  }

  @Get(':id/logs')
  @ApiOperation({ summary: 'ดึงประวัติ Flow Log ของใบลา' })
  getLogs(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: any) {
    const userId = Number(user?.userId || user?.sub);
    const permissions: string[] = Array.isArray(user?.permissions)
      ? user.permissions
      : [];
    return this.leaveRequestsService.getLogs(id, userId, permissions);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'ยื่นใบลาใหม่' })
  create(@Body() dto: CreateLeaveRequestDto, @CurrentUser() user: any) {
    const userId = Number(user?.userId || user?.sub);
    const username = user?.username || String(userId);
    return this.leaveRequestsService.create(dto, userId, username);
  }

  @Patch(':id/attachment')
  @ApiOperation({ summary: 'แนบไฟล์เพิ่มเติมในใบลาของตัวเอง' })
  updateAttachment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLeaveAttachmentDto,
    @CurrentUser() user: any,
  ) {
    const userId = Number(user?.userId || user?.sub);
    const username = user?.username || String(userId);
    return this.leaveRequestsService.updateAttachment(
      id,
      userId,
      dto.attachmentUrl,
      username,
    );
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'ยกเลิกใบลาของตัวเอง (เฉพาะสถานะรออนุมัติ)' })
  cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: any) {
    const userId = Number(user?.userId || user?.sub);
    const username = user?.username || String(userId);
    return this.leaveRequestsService.cancel(id, userId, username);
  }

  @Get()
  @RequirePermissions('leave_approvals.view')
  @ApiOperation({ summary: 'ดึงรายการใบลาทั้งหมดสำหรับผู้อนุมัติ' })
  findAll(@Query('status') status?: string) {
    return this.leaveRequestsService.findAll(status);
  }

  @Patch(':id/approve')
  @RequirePermissions('leave_approvals.manage')
  @ApiOperation({ summary: 'อนุมัติใบลา' })
  approve(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: any) {
    const approverId = Number(user?.userId || user?.sub);
    const username = user?.username || String(approverId);
    return this.leaveRequestsService.approve(id, approverId, username);
  }

  @Patch(':id/reject')
  @RequirePermissions('leave_approvals.manage')
  @ApiOperation({ summary: 'ไม่อนุมัติใบลา' })
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectLeaveRequestDto,
    @CurrentUser() user: any,
  ) {
    const approverId = Number(user?.userId || user?.sub);
    const username = user?.username || String(approverId);
    return this.leaveRequestsService.reject(
      id,
      approverId,
      username,
      dto.rejectReason,
    );
  }
}
