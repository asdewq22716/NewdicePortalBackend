import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsEmail,
  IsIn,
  IsNumber,
  MinLength,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateEmergencyContactDto {
  @ApiProperty({ description: 'ชื่อ-นามสกุล ผู้ติดต่อฉุกเฉิน', example: 'สมศรี ใจดี' })
  @IsString({ message: 'ชื่อผู้ติดต่อฉุกเฉินต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกชื่อผู้ติดต่อฉุกเฉิน' })
  contactName: string;

  @ApiPropertyOptional({ description: 'ความสัมพันธ์', example: 'มารดา' })
  @IsOptional()
  @IsString()
  relationship?: string;

  @ApiProperty({ description: 'เบอร์โทรศัพท์หลัก', example: '0812345678' })
  @IsString({ message: 'เบอร์โทรศัพท์ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกเบอร์โทรศัพท์ผู้ติดต่อฉุกเฉิน' })
  phone: string;

  @ApiPropertyOptional({ description: 'เบอร์โทรศัพท์สำรอง', example: '023456789' })
  @IsOptional()
  @IsString()
  phoneBackup?: string;

  @ApiPropertyOptional({ description: 'เป็นผู้ติดต่อหลักหรือไม่ (1 = ใช่, 0 = สำรอง)', example: 1 })
  @IsOptional()
  @IsNumber()
  isPrimary?: number;
}

export class CreateEducationDto {
  @ApiProperty({ description: 'ระดับการศึกษา', example: 'ปริญญาตรี' })
  @IsString({ message: 'ระดับการศึกษาต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกระดับการศึกษา' })
  degreeLevel: string;

  @ApiProperty({ description: 'ชื่อสถาบันการศึกษา / มหาวิทยาลัย', example: 'จุฬาลงกรณ์มหาวิทยาลัย' })
  @IsString({ message: 'ชื่อสถาบันการศึกษาต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกชื่อสถาบันการศึกษา' })
  institutionName: string;

  @ApiPropertyOptional({ description: 'คณะ', example: 'วิศวกรรมศาสตร์' })
  @IsOptional()
  @IsString()
  faculty?: string;

  @ApiPropertyOptional({ description: 'สาขาวิชา', example: 'วิศวกรรมคอมพิวเตอร์' })
  @IsOptional()
  @IsString()
  major?: string;

  @ApiPropertyOptional({ description: 'เกรดเฉลี่ย (GPA)', example: '3.65' })
  @IsOptional()
  @IsString()
  gpa?: string;

  @ApiPropertyOptional({ description: 'ปีที่สำเร็จการศึกษา (พ.ศ.)', example: 2562 })
  @IsOptional()
  @IsNumber()
  graduatedYear?: number;
}

export class CreateUserDto {
  @ApiProperty({ description: 'ชื่อบัญชีเข้าสู่ระบบ (Username)', example: 'somchai.j' })
  @IsString({ message: 'Username ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอก Username' })
  username: string;

  @ApiProperty({ description: 'รหัสผ่านเริ่มต้น (อย่างน้อย 6 ตัวอักษร)', example: '123456' })
  @IsString({ message: 'รหัสผ่านต้องเป็นข้อความ' })
  @MinLength(6, { message: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' })
  @IsNotEmpty({ message: 'กรุณากรอกรหัสผ่าน' })
  password: string;

  @ApiPropertyOptional({ description: 'รหัสพนักงาน', example: 'EMP002' })
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @ApiPropertyOptional({ description: 'รหัสคำนำหน้าชื่อ (Foreign Key prefixes.prefix_id)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  prefixId?: number;

  @ApiPropertyOptional({ description: 'เพศ (M = ชาย, F = หญิง)', example: 'M', enum: ['M', 'F'] })
  @IsOptional()
  @IsIn(['M', 'F'])
  gender?: string;

  @ApiProperty({ description: 'ชื่อจริง', example: 'สมชาย' })
  @IsString({ message: 'ชื่อจริงต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกชื่อจริง' })
  firstName: string;

  @ApiProperty({ description: 'นามสกุล', example: 'ใจมั่น' })
  @IsString({ message: 'นามสกุลต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกนามสกุล' })
  lastName: string;

  @ApiPropertyOptional({ description: 'ชื่อ-นามสกุลเต็ม (ถ้าไม่ระบุ ระบบจะรวมชื่อ+นามสกุลให้อัตโนมัติ)', example: 'สมชาย ใจมั่น' })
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

  @ApiPropertyOptional({ description: 'ที่อยู่ปัจจุบัน', example: '123/45 ถนนสุขุมวิท แขวงคลองเตย กรุงเทพฯ' })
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

  @ApiPropertyOptional({ description: 'รหัสไฟล์รูปโปรไฟล์ที่อัปโหลดไว้จาก /api/uploads', example: 12 })
  @IsOptional()
  @IsNumber()
  avatarId?: number;

  @ApiPropertyOptional({ description: 'รหัสบทบาทหน้าที่ (Role IDs)', example: [2], type: [Number] })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  roleIds?: number[];

  @ApiPropertyOptional({ description: 'รายการผู้ติดต่อฉุกเฉิน', type: [CreateEmergencyContactDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateEmergencyContactDto)
  emergencyContacts?: CreateEmergencyContactDto[];

  @ApiPropertyOptional({ description: 'รายการประวัติการศึกษา', type: [CreateEducationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateEducationDto)
  educations?: CreateEducationDto[];
}

