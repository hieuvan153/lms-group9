import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '../../src/auth/decorators.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';

// Test-only route that probes database errors; it needs no session.
@Public()
@Controller('test')
export class RuleProbeController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('duplicate-user')
  duplicateUser(@Body('email') email: string) {
    return this.prisma.users.create({ data: { email, full_name: 'Duplicate test user' } });
  }
}
