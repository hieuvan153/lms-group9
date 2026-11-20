import { IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @Length(10, 128, { message: 'The new password must have 10 to 128 characters.' })
  newPassword!: string;
}
