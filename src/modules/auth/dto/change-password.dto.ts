import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({
    description: 'รหัสผ่านปัจจุบัน (Old Password)',
    example: '123456',
  })
  @IsString({ message: 'รหัสผ่านปัจจุบันต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกรหัสผ่านปัจจุบัน' })
  oldPassword: string;

  @ApiProperty({
    description: 'รหัสผ่านใหม่ (New Password) อย่างน้อย 6 ตัวอักษร',
    example: 'newpassword123',
  })
  @IsString({ message: 'รหัสผ่านใหม่ต้องเป็นข้อความ' })
  @MinLength(6, { message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' })
  @IsNotEmpty({ message: 'กรุณากรอกรหัสผ่านใหม่' })
  newPassword: string;

  @ApiProperty({
    description: 'ยืนยันรหัสผ่านใหม่ (Confirm New Password)',
    example: 'newpassword123',
  })
  @IsString({ message: 'ยืนยันรหัสผ่านใหม่ต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกยืนยันรหัสผ่านใหม่' })
  confirmPassword: string;
}

