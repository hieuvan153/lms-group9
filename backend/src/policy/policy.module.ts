import { Module } from '@nestjs/common';
import { ClassPolicy } from './class-policy.service.js';

@Module({ providers: [ClassPolicy], exports: [ClassPolicy] })
export class PolicyModule {}
