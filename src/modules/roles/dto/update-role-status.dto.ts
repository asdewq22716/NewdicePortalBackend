import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';

export class UpdateRoleStatusDto {
  @ApiProperty({
    description: 'สถานะสิทธิ์ของบทบาท (1 = ปกติ, 0 = ระงับสิทธิ์ของบทบาทนี้ชั่วคราวทันที)',
    example: 0,
    enum: [0, 1],
  })
  @Type(() => Number)
  @IsInt({ message: 'roleStatus ต้องเป็นตัวเลข' })
  @IsIn([0, 1], { message: 'roleStatus ต้องเป็น 0 หรือ 1 เท่านั้น' })
  roleStatus: number;

  @ApiPropertyOptional({
    description: 'เหตุผลในการระงับหรือเปิดคืนสิทธิ์ของบทบาท',
    example: 'ระงับสิทธิ์บทบาทชั่วคราวระหว่างตรวจสอบ',
  })
  @IsOptional()
  @IsString({ message: 'roleRemark ต้องเป็นข้อความ' })
  roleRemark?: string;
}
