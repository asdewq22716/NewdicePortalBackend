import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'รหัสผ่านใหม่ที่ Admin ต้องการตั้งให้ (อย่างน้อย 6 ตัวอักษร)',
    example: 'newpass123',
  })
  @IsString({ message: 'รหัสผ่านใหม่ต้องเป็นข้อความ' })
  @MinLength(6, { message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' })
  @IsNotEmpty({ message: 'กรุณากรอกรหัสผ่านใหม่' })
  newPassword: string;
}

