import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsArray, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSimpleBannerDto {
  @ApiPropertyOptional({ description: 'ชื่อแบนเนอร์ (หลัก)', example: 'โปรโมชั่นเปิดตัวระบบ 2026' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'ชื่อแบนเนอร์ภาษาไทย', example: 'โปรโมชั่นเปิดตัวระบบ 2026' })
  @IsOptional()
  @IsString()
  title_th?: string;

  @ApiPropertyOptional({ description: 'ชื่อแบนเนอร์ภาษาอังกฤษ', example: 'System Launch Promotion 2026' })
  @IsOptional()
  @IsString()
  title_en?: string;

  @ApiPropertyOptional({ description: 'ลิงก์เป้าหมายเมื่อคลิก URL', example: 'https://example.com/promo' })
  @IsOptional()
  @IsString()
  link_url?: string;

  @ApiPropertyOptional({ description: 'วันที่เริ่มต้นแสดงผล (YYYY-MM-DD หรือ DD/MM/YYYY)', example: '2026-01-01' })
  @IsOptional()
  @IsString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'วันที่สิ้นสุดแสดงผล (YYYY-MM-DD หรือ DD/MM/YYYY)', example: '2026-12-31' })
  @IsOptional()
  @IsString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'ลำดับการแสดงผล', example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  sort_order?: number;

  @ApiPropertyOptional({ description: 'สถานะการใช้งาน (1 = ใช้งาน, 0 = ไม่ใช้งาน)', example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  is_active?: number;

  @ApiPropertyOptional({
    description: 'Array ID ของไฟล์รูปภาพที่ได้จากการอัปโหลดผ่าน POST /api/uploads มาก่อนหน้า (is_temp = 1)',
    type: [Number],
    example: [1, 2],
  })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  image_ids?: number[];
}
