import { Module } from '@nestjs/common';
import { AssessmentPolicy } from './assessment-policy.service.js';
import { BankPolicy } from './bank-policy.service.js';
import { ClassPolicy } from './class-policy.service.js';

@Module({
  providers: [ClassPolicy, BankPolicy, AssessmentPolicy],
  exports: [ClassPolicy, BankPolicy, AssessmentPolicy],
})
export class PolicyModule {}
