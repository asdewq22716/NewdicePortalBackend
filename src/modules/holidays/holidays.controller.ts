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
  CreateCalendarDto,
  CreateHolidayDto,
  UpdateCalendarDto,
  UpdateCalendarStatusDto,
  UpdateHolidayDto,
} from './dto/holiday.dto';
import { HolidaysService } from './holidays.service';

@ApiTags('Holidays (ระบบจัดการวันหยุดบริษัท)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('holidays')
export class HolidaysController {
  constructor(private readonly holidaysService: HolidaysService) {}

  @Get('public')
  @ApiOperation({ summary: 'ดึงวันหยุดบริษัทที่เปิดใช้งานอยู่ (สำหรับพนักงานทุกคน)' })
  getPublicHolidays(@Query('year') year?: string) {
    return this.holidaysService.getPublicHolidays(year ? Number(year) : undefined);
  }

  @Get('calendars')
  @RequirePermissions('holidays.view')
  @ApiOperation({ summary: 'ดึงรายการตารางวันหยุดประจำปีทั้งหมด' })
  findAllCalendars() {
    return this.holidaysService.findAllCalendars();
  }

  @Get('calendars/:id')
  @RequirePermissions('holidays.view')
  @ApiOperation({ summary: 'ดึงรายละเอียดตารางวันหยุดประจำปีและรายการวันหยุดข้างใน' })
  findOneCalendar(@Param('id', ParseIntPipe) id: number) {
    return this.holidaysService.findOneCalendar(id);
  }

  @Post('calendars')
  @RequirePermissions('holidays.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'สร้างตารางวันหยุดประจำปีใหม่ (รองรับคัดลอกจากปีก่อน)' })
  createCalendar(@Body() dto: CreateCalendarDto, @CurrentUser() user: any) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.holidaysService.createCalendar(dto, username);
  }

  @Put('calendars/:id')
  @RequirePermissions('holidays.manage')
  @ApiOperation({ summary: 'แก้ไขตารางวันหยุดประจำปี' })
  updateCalendar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCalendarDto,
    @CurrentUser() user: any,
  ) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.holidaysService.updateCalendar(id, dto, username);
  }

  @Patch('calendars/:id/status')
  @RequirePermissions('holidays.manage')
  @ApiOperation({ summary: 'เปิด/ปิดใช้งานตารางวันหยุดประจำปี' })
  updateCalendarStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCalendarStatusDto,
    @CurrentUser() user: any,
  ) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.holidaysService.updateCalendarStatus(id, dto.isActive, username);
  }

  @Delete('calendars/:id')
  @RequirePermissions('holidays.manage')
  @ApiOperation({ summary: 'ลบตารางวันหยุดประจำปี (Soft Delete)' })
  deleteCalendar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: any) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.holidaysService.deleteCalendar(id, username);
  }

  @Post('calendars/:id/items')
  @RequirePermissions('holidays.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'เพิ่มวันหยุดเข้าตารางประจำปี' })
  createHoliday(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateHolidayDto,
    @CurrentUser() user: any,
  ) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.holidaysService.createHoliday(id, dto, username);
  }

  @Put('items/:holidayId')
  @RequirePermissions('holidays.manage')
  @ApiOperation({ summary: 'แก้ไขวันหยุด' })
  updateHoliday(
    @Param('holidayId', ParseIntPipe) holidayId: number,
    @Body() dto: UpdateHolidayDto,
    @CurrentUser() user: any,
  ) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.holidaysService.updateHoliday(holidayId, dto, username);
  }

  @Delete('items/:holidayId')
  @RequirePermissions('holidays.manage')
  @ApiOperation({ summary: 'ลบวันหยุด (Soft Delete)' })
  deleteHoliday(
    @Param('holidayId', ParseIntPipe) holidayId: number,
    @CurrentUser() user: any,
  ) {
    const username = user?.username || String(user?.userId || 'admin');
    return this.holidaysService.deleteHoliday(holidayId, username);
  }
}

