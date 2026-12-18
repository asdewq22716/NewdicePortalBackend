import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsNumber, Min, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class QuerySimpleBannerDto {
  @ApiPropertyOptional({ description: 'หมายเลขหน้า (เริ่มต้นที่ 1)', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'จำนวนรายการต่อหน้า', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'คำค้นหา (ค้นหาใน title, title_th, title_en, link_url)',
    example: 'Innovation',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'กรองเฉพาะชื่อหัวข้อ (title หรือ title_th)',
    example: 'แบนเนอร์',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: 'วันที่เริ่มต้น (รูปแบบ YYYY-MM-DD หรือ DD/MM/YYYY)',
    example: '2026-01-01',
  })
  @IsOptional()
  @IsString()
  start_date?: string;

  @ApiPropertyOptional({
    description: 'วันที่สิ้นสุด (รูปแบบ YYYY-MM-DD หรือ DD/MM/YYYY)',
    example: '2026-12-31',
  })
  @IsOptional()
  @IsString()
  end_date?: string;

  @ApiPropertyOptional({
    description: 'สถานะการใช้งาน (1 = ใช้งาน, 0 = ไม่ใช้งาน)',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  is_active?: number;

  @ApiPropertyOptional({
    description: 'คอลัมน์ที่ต้องการเรียงลำดับ',
    default: 'sort_order',
    example: 'sort_order',
  })
  @IsOptional()
  @IsString()
  sort?: string = 'sort_order';

  @ApiPropertyOptional({
    description: 'ทิศทางการเรียงลำดับ (ASC หรือ DESC)',
    default: 'ASC',
    enum: ['ASC', 'DESC'],
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC', 'asc', 'desc'])
  order?: 'ASC' | 'DESC' | 'asc' | 'desc' = 'ASC';
}
