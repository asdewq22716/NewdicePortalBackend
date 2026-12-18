import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export class CreatePermissionDto {
  @ApiProperty({
    description: 'คีย์สิทธิ์ (ตัวพิมพ์เล็ก ตัวเลข จุด ขีดล่าง หรือขีดกลาง เช่น portal.view)',
    example: 'portal.view',
  })
  @IsString({ message: 'pKey ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกคีย์สิทธิ์ (pKey)' })
  @MaxLength(100, { message: 'pKey ต้องไม่เกิน 100 ตัวอักษร' })
  @Matches(/^[a-z0-9._-]+$/, {
    message: 'pKey ต้องประกอบด้วยตัวพิมพ์เล็ก a-z, ตัวเลข 0-9, ., _ หรือ - เท่านั้น',
  })
  pKey: string;

  @ApiProperty({
    description: 'ชื่อสิทธิ์สำหรับแสดงผลภาษาไทย/อังกฤษ',
    example: 'ดูหน้าพอร์ทัลกลาง',
  })
  @IsString({ message: 'pLabel ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกชื่อแสดงผลสิทธิ์ (pLabel)' })
  @MaxLength(255, { message: 'pLabel ต้องไม่เกิน 255 ตัวอักษร' })
  pLabel: string;

  @ApiPropertyOptional({
    description: 'รหัสกลุ่มสิทธิ์ (group_id) หรือ null หากยังไม่จัดกลุ่ม',
    example: 1,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === '' || value === undefined ? null : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt({ message: 'groupId ต้องเป็นจำนวนเต็ม' })
  @Min(1, { message: 'groupId ต้องมากกว่า 0' })
  groupId?: number | null;

  @ApiPropertyOptional({
    description: 'ลำดับการแสดงผลภายในกลุ่ม',
    example: 1,
    default: 0,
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
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'isActive ต้องเป็นตัวเลข' })
  @IsIn([0, 1], { message: 'isActive ต้องเป็น 0 หรือ 1 เท่านั้น' })
  isActive?: number;
}

