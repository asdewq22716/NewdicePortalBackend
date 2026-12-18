import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseIntPipe,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { SimpleBannersService } from './simple-banners.service';
import { CreateSimpleBannerDto } from './dto/create-simple-banner.dto';
import { UpdateSimpleBannerDto } from './dto/update-simple-banner.dto';
import { QuerySimpleBannerDto } from './dto/query-simple-banner.dto';
import { CurrentUser, Public } from '../../toolsAK';

@ApiTags('Simple Banners (โมดูลแบนเนอร์ CRUD ทดสอบระบบ)')
@Controller('simple-banners')
export class SimpleBannersController {
  constructor(private readonly simpleBannersService: SimpleBannersService) {}

  @Public()
  @Post()
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'สร้างแบนเนอร์ใหม่ (ทดสอบได้ทันที - ไม่ติด Guard / รองรับส่ง image_ids จาก /api/uploads)',
  })
  @ApiResponse({ status: 201, description: 'สร้างแบนเนอร์สำเร็จ' })
  create(
    @Body() dto: CreateSimpleBannerDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const userId = user?.username || user?.userId || user?.id ? String(user?.username || user?.userId || user?.id) : 'tester';
    return this.simpleBannersService.create(dto, userId, req);
  }

  @Public()
  @Get()
  @ApiOperation({
    summary: 'ดึงรายการแบนเนอร์ (รองรับ Pagination, Search คำค้นหา, กรองวันที่เริ่มต้น-สิ้นสุด, และรูปภาพ)',
  })
  @ApiResponse({ status: 200, description: 'ดึงรายการสำเร็จ' })
  findAll(@Query() query: QuerySimpleBannerDto) {
    return this.simpleBannersService.findAll(query);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'ดึงรายละเอียดแบนเนอร์ตาม ID (พร้อม JSON Array รูปภาพ)' })
  @ApiResponse({ status: 200, description: 'ดึงรายละเอียดสำเร็จ' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.simpleBannersService.findOne(id);
  }

  @Public()
  @Put(':id')
  @Patch(':id')
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'แก้ไขแบนเนอร์ (ทดสอบได้ทันที - ส่ง image_ids ชุดใหม่เพื่อ Sync Diff รูปภาพได้)',
  })
  @ApiResponse({ status: 200, description: 'แก้ไขสำเร็จ' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSimpleBannerDto,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const userId = user?.username || user?.userId || user?.id ? String(user?.username || user?.userId || user?.id) : 'tester';
    return this.simpleBannersService.update(id, dto, userId, req);
  }

  @Public()
  @Delete(':id')
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'ลบแบนเนอร์ (ทดสอบได้ทันที - Soft Delete พร้อม Unlink รูปภาพ)',
  })
  @ApiResponse({ status: 200, description: 'ลบสำเร็จ' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
    @Req() req: any,
  ) {
    const userId = user?.username || user?.userId || user?.id ? String(user?.username || user?.userId || user?.id) : 'tester';
    return this.simpleBannersService.remove(id, userId, req);
  }
}
