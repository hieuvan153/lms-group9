import { Module } from '@nestjs/common';
import { BankPolicy } from './bank-policy.service.js';
import { ClassPolicy } from './class-policy.service.js';

@Module({ providers: [ClassPolicy, BankPolicy], exports: [ClassPolicy, BankPolicy] })
export class PolicyModule {}
