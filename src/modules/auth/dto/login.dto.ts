import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'ชื่อบัญชีผู้ใช้งาน (Username)',
    example: 'admin',
  })
  @IsString({ message: 'ชื่อผู้ใช้งานต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกชื่อผู้ใช้งาน' })
  username: string;

  @ApiProperty({
    description: 'รหัสผ่าน (Password)',
    example: '123456',
  })
  @IsString({ message: 'รหัสผ่านต้องเป็นข้อความ' })
  @IsNotEmpty({ message: 'กรุณากรอกรหัสผ่าน' })
  password: string;
}

