import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateLeaveRequestDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  leaveTypeId: number;

  @ApiProperty({ example: '2026-12-25' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณาระบุวันที่เริ่มลา' })
  startDate: string;

  @ApiProperty({ example: '2026-12-25' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณาระบุวันที่สิ้นสุดการลา' })
  endDate: string;

  @ApiPropertyOptional({
    enum: ['FULL_DAY', 'HALF_MORNING', 'HALF_AFTERNOON'],
    default: 'FULL_DAY',
  })
  @IsOptional()
  @IsIn(['FULL_DAY', 'HALF_MORNING', 'HALF_AFTERNOON'])
  leaveDurationType?: 'FULL_DAY' | 'HALF_MORNING' | 'HALF_AFTERNOON';

  @ApiProperty({ example: 'ปวดศีรษะ มีไข้' })
  @IsString({ message: 'เหตุผลการลาต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณาระบุเหตุผลการลา' })
  @MaxLength(1000)
  reason: string;

  @ApiPropertyOptional({ example: '2026-12-20' })
  @IsOptional()
  @IsString()
  eventDate?: string;

  @ApiPropertyOptional({ example: '/uploads/2026/12/cert.pdf' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  attachmentUrl?: string;
}

export class UpdateLeaveAttachmentDto {
  @ApiProperty({ example: '/uploads/2026/12/cert.pdf' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณาระบุไฟล์แนบ' })
  @MaxLength(500)
  attachmentUrl: string;
}

export class RejectLeaveRequestDto {
  @ApiProperty({ example: 'ช่วงเวลาดังกล่าวมีงานด่วน' })
  @IsString()
  @IsNotEmpty({ message: 'กรุณาระบุเหตุผลที่ไม่อนุมัติ' })
  @MaxLength(500)
  rejectReason: string;
}
