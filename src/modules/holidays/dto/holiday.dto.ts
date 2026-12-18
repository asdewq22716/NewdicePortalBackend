import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateCalendarDto {
  @ApiProperty({ description: 'ปี ค.ศ. (เช่น 2026)', example: 2026 })
  @Type(() => Number)
  @IsInt({ message: 'year ต้องเป็นตัวเลข' })
  @Min(2000)
  @Max(2100)
  year: number;

  @ApiProperty({ description: 'ชื่อตารางวันหยุดประจำปี', example: 'วันหยุดประจำปี 2569 (2026)' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณากรอกชื่อตารางวันหยุด' })
  title: string;

  @ApiPropertyOptional({ description: 'รายละเอียดเพิ่มเติม' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'สถานะเปิด/ปิดใช้งาน (1 = เปิด, 0 = ร่าง)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  isActive?: number;

  @ApiPropertyOptional({ description: 'คัดลอกรายการวันหยุดจาก calendarId อื่น' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  copyFromCalendarId?: number;

  @ApiPropertyOptional({ description: 'รายการวันหยุดเริ่มต้นที่ต้องการสร้างพร้อมกัน', type: () => [CreateHolidayDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateHolidayDto)
  items?: CreateHolidayDto[];
}

export class UpdateCalendarDto {
  @ApiPropertyOptional({ description: 'ชื่อตารางวันหยุดประจำปี' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'ชื่อตารางวันหยุดต้องไม่เป็นค่าว่าง' })
  title?: string;

  @ApiPropertyOptional({ description: 'รายละเอียดเพิ่มเติม' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'สถานะเปิด/ปิดใช้งาน (1 = เปิด, 0 = ร่าง)' })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  isActive?: number;
}

export class UpdateCalendarStatusDto {
  @ApiProperty({ description: 'สถานะ (1 = เปิดใช้งาน, 0 = ปิดใช้งาน)', enum: [0, 1] })
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  isActive: number;
}

export class CreateHolidayDto {
  @ApiProperty({ description: 'วันที่หยุด (YYYY-MM-DD)', example: '2026-12-05' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณาเลือกวันที่หยุด' })
  holidayDate: string;

  @ApiProperty({ description: 'ชื่อวันหยุด', example: 'วันพ่อแห่งชาติ' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณากรอกชื่อวันหยุด' })
  holidayName: string;

  @ApiPropertyOptional({ description: 'ประเภทวันหยุด', enum: ['PUBLIC', 'COMPANY'], example: 'PUBLIC' })
  @IsOptional()
  @IsString()
  @IsIn(['PUBLIC', 'COMPANY'])
  holidayType?: string;

  @ApiPropertyOptional({ description: 'หมายเหตุ' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateHolidayDto {
  @ApiPropertyOptional({ description: 'วันที่หยุด (YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  holidayDate?: string;

  @ApiPropertyOptional({ description: 'ชื่อวันหยุด' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'ชื่อวันหยุดต้องไม่เป็นค่าว่าง' })
  holidayName?: string;

  @ApiPropertyOptional({ description: 'ประเภทวันหยุด', enum: ['PUBLIC', 'COMPANY'] })
  @IsOptional()
  @IsString()
  @IsIn(['PUBLIC', 'COMPANY'])
  holidayType?: string;

  @ApiPropertyOptional({ description: 'หมายเหตุ' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'สถานะ (1 = เปิด, 0 = ปิด)' })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  isActive?: number;
}

