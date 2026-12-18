import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateStatusDto {
  @ApiProperty({
    description: 'สถานะการเปิด/ปิดการใช้งานระบบ (1 = ใช้งาน, 0 = ระงับการใช้งาน)',
    example: 1,
    enum: [0, 1],
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'สถานะต้องเป็นตัวเลข 0 หรือ 1' })
  @IsIn([0, 1], { message: 'สถานะต้องมีค่าเป็น 0 หรือ 1 เท่านั้น' })
  @IsNotEmpty({ message: 'กรุณาระบุสถานะ' })
  isActive: number;
}

