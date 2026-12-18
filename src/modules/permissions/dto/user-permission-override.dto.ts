import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsIn,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UserPermissionOverrideItemDto {
  @ApiProperty({ description: 'รหัสสิทธิ์ (permission_id)', example: 5 })
  @Type(() => Number)
  @IsNumber({}, { message: 'permissionId ต้องเป็นตัวเลข' })
  @IsNotEmpty({ message: 'กรุณาระบุ permissionId' })
  permissionId: number;

  @ApiPropertyOptional({
    description: 'สถานะสั่งห้ามหรืออนุญาตพิเศษ (0 = อนุญาตพิเศษ, 1 = สั่งห้ามพิเศษ)',
    example: 0,
    enum: [0, 1],
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsIn([0, 1], { message: 'isDeny ต้องมีค่าเป็น 0 หรือ 1 เท่านั้น' })
  isDeny?: number = 0;

  @ApiPropertyOptional({ description: 'หมายเหตุการให้สิทธิ์พิเศษ', example: 'รักษาการหัวหน้างานชั่วคราว' })
  @IsOptional()
  @IsString()
  remark?: string;
}

export class SaveUserPermissionsOverrideDto {
  @ApiProperty({
    description: 'รายการสิทธิ์พิเศษที่ต้องการกำหนดให้พนักงาน',
    type: [UserPermissionOverrideItemDto],
  })
  @IsArray({ message: 'overrides ต้องเป็น Array' })
  @ValidateNested({ each: true })
  @Type(() => UserPermissionOverrideItemDto)
  overrides: UserPermissionOverrideItemDto[];
}

