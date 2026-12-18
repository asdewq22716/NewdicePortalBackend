import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsArray, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class AssignUserRolesDto {
  @ApiProperty({
    description: 'รายการ ID ของบทบาททั้งหมดที่ต้องการกำหนดให้พนักงานคนนี้',
    example: [1, 2],
  })
  @IsArray({ message: 'roleIds ต้องเป็น Array' })
  @IsNumber({}, { each: true, message: 'roleId ใน Array ต้องเป็นตัวเลข' })
  @Type(() => Number)
  @IsNotEmpty({ message: 'กรุณาระบุ roleIds' })
  roleIds: number[];
}

