import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsIn,
  IsNumber,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateEmergencyContactDto, CreateEducationDto } from './create-user.dto';

export class UpdateUserDto {
  @ApiPropertyOptional({ description: 'รหัสพนักงาน', example: 'EMP002' })
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @ApiPropertyOptional({ description: 'รหัสคำนำหน้าชื่อ (Foreign Key prefixes.prefix_id)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  prefixId?: number | null;

  @ApiPropertyOptional({ description: 'เพศ (M = ชาย, F = หญิง)', example: 'M', enum: ['M', 'F'] })
  @IsOptional()
  @IsIn(['M', 'F'])
  gender?: string | null;

  @ApiPropertyOptional({ description: 'ชื่อจริง', example: 'สมชาย' })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({ description: 'นามสกุล', example: 'ใจมั่น' })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({ description: 'ชื่อ-นามสกุลเต็ม', example: 'สมชาย ใจมั่น' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ description: 'ชื่อเล่น', example: 'ชาย' })
  @IsOptional()
  @IsString()
  nickname?: string;

  @ApiPropertyOptional({ description: 'เบอร์โทรศัพท์ติดต่อ', example: '0891234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'อีเมลบริษัท', example: 'somchai.j@company.com' })
  @IsOptional()
  @IsEmail({}, { message: 'รูปแบบอีเมลไม่ถูกต้อง' })
  email?: string;

  @ApiPropertyOptional({ description: 'ที่อยู่ปัจจุบัน', example: '123/45 ถนนสุขุมวิท' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'รหัสฝ่าย/แผนก (Foreign Key divisions.division_id)', example: 1 })
  @IsOptional()
  @IsNumber()
  divisionId?: number;

  @ApiPropertyOptional({ description: 'รหัสตำแหน่งงาน (Foreign Key positions.position_id)', example: 1 })
  @IsOptional()
  @IsNumber()
  positionId?: number;

  @ApiPropertyOptional({ description: 'ประเภทพนักงาน', example: 'FULL_TIME', enum: ['FULL_TIME', 'CONTRACT', 'TEMPORARY', 'INTERN'] })
  @IsOptional()
  @IsString()
  employeeType?: string;

  @ApiPropertyOptional({ description: 'สถานะการทำงาน', example: 'ACTIVE', enum: ['ACTIVE', 'PROBATION', 'RESIGNED', 'SUSPENDED'] })
  @IsOptional()
  @IsString()
  employmentStatus?: string;

  @ApiPropertyOptional({ description: 'วันเริ่มงาน (YYYY-MM-DD)', example: '2026-01-01' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'วันสิ้นสุดสัญญาจ้าง (YYYY-MM-DD)', example: '2026-12-31' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({ description: 'รหัสไฟล์รูปโปรไฟล์ใหม่ที่อัปโหลดไว้จาก /api/uploads', example: 15 })
  @IsOptional()
  @IsNumber()
  avatarId?: number;

  @ApiPropertyOptional({ description: 'รหัสบทบาทหน้าที่ชุดใหม่ (Role IDs)', example: [1, 2], type: [Number] })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  roleIds?: number[];

  @ApiPropertyOptional({ description: 'รายการผู้ติดต่อฉุกเฉินชุดใหม่ (แทนที่ชุดเดิม)', type: [CreateEmergencyContactDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateEmergencyContactDto)
  emergencyContacts?: CreateEmergencyContactDto[];

  @ApiPropertyOptional({ description: 'รายการประวัติการศึกษาชุดใหม่ (แทนที่ชุดเดิม)', type: [CreateEducationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateEducationDto)
  educations?: CreateEducationDto[];
}

