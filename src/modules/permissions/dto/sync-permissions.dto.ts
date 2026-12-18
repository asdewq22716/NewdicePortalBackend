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
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class SyncPermissionItemDto {
  @ApiPropertyOptional({
    description: 'ID ของสิทธิ์ (ส่งมาเพื่อแก้ไขของเดิม, ไม่ส่ง = สร้างใหม่)',
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  permission_id?: number;

  @ApiProperty({
    description: 'คีย์สิทธิ์ (ตัวพิมพ์เล็ก a-z, 0-9, ., _, -)',
    example: 'report.view',
  })
  @IsString({ message: 'p_key ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณาระบุ p_key' })
  @MaxLength(100)
  @Matches(/^[a-z0-9._-]+$/, {
    message: 'p_key ต้องประกอบด้วย a-z, 0-9, ., _ หรือ - เท่านั้น',
  })
  p_key: string;

  @ApiProperty({
    description: 'ชื่อแสดงผลของสิทธิ์',
    example: 'ดูรายงานสรุป',
  })
  @IsString({ message: 'p_label ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณาระบุ p_label' })
  @MaxLength(255)
  p_label: string;

  @ApiPropertyOptional({
    description: 'ลำดับการแสดงผลภายในกลุ่ม',
    example: 1,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sort_order?: number;

  @ApiPropertyOptional({
    description: 'สถานะการใช้งาน (1 = เปิด, 0 = ปิด)',
    example: 1,
    enum: [0, 1],
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  is_active?: number;
}

export class SyncGroupDto {
  @ApiPropertyOptional({
    description: 'ID ของกลุ่ม (ส่งมาเพื่อแก้ไขของเดิม, ไม่ส่ง = สร้างใหม่)',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  group_id?: number;

  @ApiProperty({
    description: 'ชื่อกลุ่มสิทธิ์',
    example: 'ระบบจัดการรายงาน',
  })
  @IsString({ message: 'group_name ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณาระบุ group_name' })
  @MaxLength(100)
  group_name: string;

  @ApiPropertyOptional({
    description: 'ลำดับการแสดงผล',
    example: 1,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sort_order?: number;

  @ApiPropertyOptional({
    description: 'สถานะการใช้งาน (1 = เปิด, 0 = ปิด)',
    example: 1,
    enum: [0, 1],
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  is_active?: number;

  @ApiPropertyOptional({
    description: 'รายการกุญแจสิทธิ์ย่อยภายในกลุ่มนี้',
    type: [SyncPermissionItemDto],
  })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncPermissionItemDto)
  permissions?: SyncPermissionItemDto[];

  @ApiPropertyOptional({
    description: 'กลุ่มลูกที่ซ้อนอยู่ภายใน (Recursive Tree)',
    type: [SyncGroupDto],
  })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncGroupDto)
  children?: SyncGroupDto[];
}

export class SyncPermissionsDto {
  @ApiProperty({
    description: 'โครงสร้างกลุ่มสิทธิ์ทั้งหมด (รูปแบบ Tree)',
    type: [SyncGroupDto],
  })
  @IsArray({ message: 'children ต้องเป็น Array' })
  @ValidateNested({ each: true })
  @Type(() => SyncGroupDto)
  children: SyncGroupDto[];

  @ApiPropertyOptional({
    description: 'รหัสกลุ่มสิทธิ์ (group_id) ที่ต้องการลบทิ้งพร้อมกลุ่มลูกและสิทธิ์ภายใน',
    type: [Number],
    example: [],
  })
  @IsArray()
  @IsNumber({}, { each: true })
  @Type(() => Number)
  @IsOptional()
  deleted_groups?: number[];

  @ApiPropertyOptional({
    description: 'รหัสสิทธิ์ (permission_id) ที่ต้องการลบทิ้ง',
    type: [Number],
    example: [],
  })
  @IsArray()
  @IsNumber({}, { each: true })
  @Type(() => Number)
  @IsOptional()
  deleted_permissions?: number[];
}
