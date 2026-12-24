import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class LeaveTypeTierDto {
  @ApiProperty({ example: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minMonths: number;

  @ApiProperty({ example: 6 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  quotaDays: number;

  @ApiPropertyOptional({ example: 6, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paidDays?: number | null;
}

export class CreateLeaveTypeDto {
  @ApiPropertyOptional({ example: 'SICK' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiProperty({ example: 'ลาป่วย' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณาระบุชื่อประเภทการลา' })
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ example: '#4f46e5' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  color?: string;

  @ApiPropertyOptional({ enum: ['YEARLY', 'PER_EVENT', 'UNLIMITED'], default: 'YEARLY' })
  @IsOptional()
  @IsIn(['YEARLY', 'PER_EVENT', 'UNLIMITED'])
  quotaScope?: 'YEARLY' | 'PER_EVENT' | 'UNLIMITED';

  @ApiPropertyOptional({ example: 8 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(24)
  hoursPerDay?: number;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(12)
  halfDayMorningHours?: number;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(12)
  halfDayAfternoonHours?: number;

  @ApiPropertyOptional({ example: 6, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxDays?: number | null;

  @ApiPropertyOptional({ example: 6, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paidDays?: number | null;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  payRatePercent?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  allowHalfDay?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  allowHourly?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  countHolidays?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minAdvanceDays?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minTenureMonths?: number;

  @ApiPropertyOptional({ enum: ['ALL', 'M', 'F'], default: 'ALL' })
  @IsOptional()
  @IsIn(['ALL', 'M', 'F'])
  genderLimit?: 'ALL' | 'M' | 'F';

  @ApiPropertyOptional({ example: 3, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  requireAttachmentAfterDays?: number | null;

  @ApiPropertyOptional({ example: 90, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  validWithinDays?: number | null;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  allowCarryOver?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxCarryOverDays?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  hasTenureTiers?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  isActive?: number;

  @ApiPropertyOptional({ type: [LeaveTypeTierDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LeaveTypeTierDto)
  tiers?: LeaveTypeTierDto[];
}

export class UpdateLeaveTypeDto {
  @ApiPropertyOptional({ example: 'ลาป่วย' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'ชื่อประเภทการลาห้ามว่าง' })
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  color?: string;

  @ApiPropertyOptional({ enum: ['YEARLY', 'PER_EVENT', 'UNLIMITED'] })
  @IsOptional()
  @IsIn(['YEARLY', 'PER_EVENT', 'UNLIMITED'])
  quotaScope?: 'YEARLY' | 'PER_EVENT' | 'UNLIMITED';

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(24)
  hoursPerDay?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(12)
  halfDayMorningHours?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(12)
  halfDayAfternoonHours?: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxDays?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paidDays?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  payRatePercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  allowHalfDay?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  allowHourly?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  countHolidays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minAdvanceDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minTenureMonths?: number;

  @ApiPropertyOptional({ enum: ['ALL', 'M', 'F'] })
  @IsOptional()
  @IsIn(['ALL', 'M', 'F'])
  genderLimit?: 'ALL' | 'M' | 'F';

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  requireAttachmentAfterDays?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  validWithinDays?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  allowCarryOver?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxCarryOverDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  hasTenureTiers?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  isActive?: number;

  @ApiPropertyOptional({ type: [LeaveTypeTierDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LeaveTypeTierDto)
  tiers?: LeaveTypeTierDto[];
}

export class UpdateLeaveTypeStatusDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsIn([0, 1])
  isActive: number;
}
