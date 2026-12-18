import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsArray, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class AssignPermissionsDto {
  @ApiProperty({
    description: 'รายการ ID ของสิทธิ์ทั้งหมดที่ต้องการผูกให้กับบทบาทนี้',
    example: [1, 2, 3, 5],
  })
  @IsArray({ message: 'permissionIds ต้องเป็น Array' })
  @IsNumber({}, { each: true, message: 'permissionId ใน Array ต้องเป็นตัวเลข' })
  @Type(() => Number)
  @IsNotEmpty({ message: 'กรุณาระบุ permissionIds' })
  permissionIds: number[];
}

