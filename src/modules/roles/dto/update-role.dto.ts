import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsNumber, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateRoleDto {
  @ApiPropertyOptional({ description: 'ชื่อบทบาทใหม่', example: 'HR_OFFICER' })
  @IsOptional()
  @IsString()
  roleName?: string;

  @ApiPropertyOptional({
    description: 'คำอธิบายขอบเขตหน้าที่ของบทบาท',
    example: 'เจ้าหน้าที่ฝ่ายบุคคลระดับปฏิบัติการ',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'สถานะสิทธิ์ของบทบาท (1 = เปิดใช้งานปกติ, 0 = ระงับสิทธิ์ชั่วคราว)',
    example: 1,
    enum: [0, 1],
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsIn([0, 1])
  roleStatus?: number;

  @ApiPropertyOptional({
    description: 'หมายเหตุสถานะบทบาท',
    example: 'ระงับสิทธิ์ชั่วคราวช่วงปรับโครงสร้าง',
  })
  @IsOptional()
  @IsString()
  roleRemark?: string;

  @ApiPropertyOptional({
    description: 'สถานะการใช้งาน (1 = เปิดใช้งาน, 0 = ปิดใช้งาน)',
    example: 1,
    enum: [0, 1],
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsIn([0, 1])
  isActive?: number;
}
