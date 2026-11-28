import { IsEnum, IsUUID } from 'class-validator';
import { bank_permission } from '../../generated/prisma/client.js';

export class GrantBankPermissionDto {
  @IsUUID()
  lecturerId!: string;

  @IsEnum(bank_permission)
  permission!: bank_permission;
}
