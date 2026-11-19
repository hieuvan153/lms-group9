import { Body, Controller, Post } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';

@Controller('test')
export class RuleProbeController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('duplicate-user')
  duplicateUser(@Body('email') email: string) {
    return this.prisma.users.create({ data: { email, full_name: 'Duplicate test user' } });
  }
}
