import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreatePermissionGroupDto {
  @ApiProperty({
    description: 'ชื่อกลุ่มสิทธิ์ (ห้ามซ้ำ)',
    example: 'ระบบจัดการพอร์ทัล',
  })
  @IsString({ message: 'groupName ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกชื่อกลุ่มสิทธิ์' })
  @MaxLength(100, { message: 'ชื่อกลุ่มสิทธิ์ต้องไม่เกิน 100 ตัวอักษร' })
  groupName: string;

  @ApiPropertyOptional({
    description: 'รหัสกลุ่มสิทธิ์แม่ (สำหรับจัดโครงสร้าง Hierarchy Tree หรือ null หากเป็นกลุ่มหลัก)',
    example: null,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === '' || value === undefined ? null : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt({ message: 'parentId ต้องเป็นจำนวนเต็ม' })
  @Min(1, { message: 'parentId ต้องมากกว่า 0' })
  parentId?: number | null;

  @ApiPropertyOptional({
    description: 'ลำดับการแสดงผล (ค่าน้อยแสดงก่อน)',
    example: 4,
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
