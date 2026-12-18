import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

function toBooleanFlag(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1';
  }
  return value === 1;
}

export class QueryPermissionCatalogDto {
  @ApiPropertyOptional({
    description: 'รวมกลุ่มและสิทธิ์ที่ถูกปิดใช้งาน (is_active = 0) ด้วยหรือไม่',
    example: false,
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => toBooleanFlag(value))
  @IsBoolean()
  includeInactive?: boolean;

  @ApiPropertyOptional({
    description: 'รวมสิทธิ์ที่ยังไม่ได้จัดเข้ากลุ่ม (group_id IS NULL) เป็นหมวดพิเศษด้วยหรือไม่',
    example: true,
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBooleanFlag(value))
  @IsBoolean()
  includeUngrouped?: boolean;
}

export class QueryPermissionItemsDto {
  @ApiPropertyOptional({
    description: 'คำค้นหาจาก pKey, pLabel หรือชื่อกลุ่ม',
    example: 'roles',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'กรองตามรหัสกลุ่มสิทธิ์ (ส่ง 0 เพื่อดูรายการที่ยังไม่มีกลุ่ม)',
    example: 1,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null || value === '' ? undefined : Number(value),
  )
  @IsInt({ message: 'groupId ต้องเป็นตัวเลขจำนวนเต็ม' })
  groupId?: number;

  @ApiPropertyOptional({
    description: 'รวมรายการที่ถูกปิดใช้งาน (is_active = 0) ด้วยหรือไม่',
    example: true,
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBooleanFlag(value))
  @IsBoolean()
  includeInactive?: boolean;
}

