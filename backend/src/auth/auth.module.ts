import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LoginThrottle } from './login-throttle.js';
import { MicrosoftOidcClient } from './microsoft-oidc.client.js';
import { RolesGuard } from './roles.guard.js';
import { SessionGuard } from './session.guard.js';
import { StubOidcClient } from './stub-oidc.client.js';
import { StubOidcController } from './stub-oidc.controller.js';
import { UsersService } from './users.service.js';

@Module({
  controllers: [AuthController, StubOidcController],
  providers: [
    UsersService,
    AuthService,
    LoginThrottle,
    SessionGuard,
    RolesGuard,
    {
      provide: MicrosoftOidcClient,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get<boolean>('OIDC_STUB') === true
          ? new StubOidcClient(config)
          : new MicrosoftOidcClient(config),
    },
  ],
  exports: [UsersService, AuthService, SessionGuard, RolesGuard],
})
export class AuthModule {}
