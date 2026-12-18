import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryUserDto {
  @ApiPropertyOptional({ description: 'หน้าที่ต้องการดึง (Default: 1)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  page?: number = 1;

  @ApiPropertyOptional({ description: 'จำนวนรายการต่อหน้า (Default: 10)', example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  limit?: number = 10;

  @ApiPropertyOptional({ description: 'คำค้นหา (ค้นหาจาก username, ชื่อ-นามสกุล, ชื่อเล่น, email, รหัสพนักงาน)', example: 'สมชาย' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'กรองตามรหัสฝ่าย/แผนก (division_id)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  divisionId?: number;

  @ApiPropertyOptional({ description: 'กรองตามรหัสตำแหน่ง (position_id)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  positionId?: number;

  @ApiPropertyOptional({ description: 'กรองตามประเภทพนักงาน (FULL_TIME, CONTRACT, etc.)', example: 'FULL_TIME' })
  @IsOptional()
  @IsString()
  employeeType?: string;

  @ApiPropertyOptional({ description: 'กรองตามสถานะการทำงาน (ACTIVE, RESIGNED, etc.)', example: 'ACTIVE' })
  @IsOptional()
  @IsString()
  employmentStatus?: string;

  @ApiPropertyOptional({ description: 'กรองตามสถานะการใช้งานระบบ (1 = เปิดใช้งาน, 0 = ปิดใช้งาน)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  isActive?: number;
}

