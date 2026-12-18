import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsArray,
  IsNumber,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateRoleDto {
  @ApiProperty({
    description: 'ชื่อบทบาท (ภาษาอังกฤษตัวพิมพ์ใหญ่ เช่น HR_ADMIN, AUDITOR)',
    example: 'HR_ADMIN',
  })
  @IsString({ message: 'roleName ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกชื่อบทบาท' })
  roleName: string;

  @ApiPropertyOptional({
    description: 'คำอธิบายขอบเขตหน้าที่ของบทบาท',
    example: 'เจ้าหน้าที่ฝ่ายบุคคล จัดการพนักงานและดูรายงาน',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'สถานะสิทธิ์ของบทบาท (1 = เปิดใช้งานปกติ, 0 = ระงับสิทธิ์ชั่วคราว)',
    example: 1,
    enum: [0, 1],
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsIn([0, 1])
  roleStatus?: number;

  @ApiPropertyOptional({
    description: 'หมายเหตุสถานะบทบาท (เช่น เหตุผลเมื่อระงับชั่วคราว)',
    example: '',
  })
  @IsOptional()
  @IsString()
  roleRemark?: string;

  @ApiPropertyOptional({
    description: 'รหัสสิทธิ์เริ่มต้นที่ต้องการผูกให้บทบาทนี้ (Array ของ permission_id)',
    example: [1, 2, 5],
  })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  @Type(() => Number)
  permissionIds?: number[];
}
