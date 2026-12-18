import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';

export class UpdateUserPermissionStatusDto {
  @ApiProperty({
    description: 'สถานะสิทธิ์การใช้งานของพนักงาน (1 = ใช้งานปกติ, 0 = ระงับสิทธิ์ชั่วคราว / Kill Switch)',
    example: 0,
    enum: [0, 1],
  })
  @Type(() => Number)
  @IsInt({ message: 'permissionStatus ต้องเป็นตัวเลข' })
  @IsIn([0, 1], { message: 'permissionStatus ต้องเป็น 0 หรือ 1 เท่านั้น' })
  permissionStatus: number;

  @ApiPropertyOptional({
    description: 'เหตุผลในการระงับหรือเปิดคืนสิทธิ์ชั่วคราว',
    example: 'ระงับสิทธิ์ชั่วคราวระหว่างตรวจสอบบัญชี',
  })
  @IsOptional()
  @IsString({ message: 'permissionRemark ต้องเป็นข้อความ' })
  permissionRemark?: string;
}
