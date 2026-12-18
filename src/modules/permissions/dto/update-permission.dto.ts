import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class UpdatePermissionDto {
  @ApiPropertyOptional({
    description: 'คีย์สิทธิ์ใหม่ (เช่น portal.manage)',
    example: 'portal.manage',
  })
  @IsOptional()
  @IsString({ message: 'pKey ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'pKey ต้องไม่เป็นค่าว่าง' })
  @MaxLength(100, { message: 'pKey ต้องไม่เกิน 100 ตัวอักษร' })
  @Matches(/^[a-z0-9._-]+$/, {
    message: 'pKey ต้องประกอบด้วยตัวพิมพ์เล็ก a-z, ตัวเลข 0-9, ., _ หรือ - เท่านั้น',
  })
  pKey?: string;

  @ApiPropertyOptional({
    description: 'ชื่อสิทธิ์สำหรับแสดงผลใหม่',
    example: 'จัดการข้อมูลหน้าพอร์ทัลกลาง',
  })
  @IsOptional()
  @IsString({ message: 'pLabel ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'pLabel ต้องไม่เป็นค่าว่าง' })
  @MaxLength(255, { message: 'pLabel ต้องไม่เกิน 255 ตัวอักษร' })
  pLabel?: string;

  @ApiPropertyOptional({
    description: 'รหัสกลุ่มสิทธิ์ใหม่ (ส่ง null เพื่อนำออกจากกลุ่ม)',
    example: 2,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return Number(value);
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt({ message: 'groupId ต้องเป็นจำนวนเต็ม' })
  @Min(1, { message: 'groupId ต้องมากกว่า 0' })
  groupId?: number | null;

  @ApiPropertyOptional({
    description: 'ลำดับการแสดงผลภายในกลุ่ม',
    example: 2,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'sortOrder ต้องเป็นจำนวนเต็ม' })
  @Min(0, { message: 'sortOrder ต้องไม่ติดลบ' })
  sortOrder?: number;

  @ApiPropertyOptional({
    description: 'สถานะการใช้งาน (1 = เปิดใช้งาน, 0 = ปิดใช้งาน)',
    example: 1,
    enum: [0, 1],
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'isActive ต้องเป็นตัวเลข' })
  @IsIn([0, 1], { message: 'isActive ต้องเป็น 0 หรือ 1 เท่านั้น' })
  isActive?: number;
}

