import { Body, Controller, Get, HttpCode, Post, Query, Redirect, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  AuthService,
  csrfTokenInvalid,
  type CallbackQuery,
  type SessionUser,
} from './auth.service.js';
import { AllowedDuringPasswordChange, CurrentUser, Public } from './decorators.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

/** `AuthController` of Class Diagram 4a; contracts/api.md, module `auth`. */
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('microsoft')
  @Redirect()
  async signIn(@Req() request: Request) {
    return { url: await this.auth.startSignIn(request), statusCode: 302 };
  }

  @Public()
  @Get('callback')
  @Redirect()
  async handleCallback(@Req() request: Request, @Query() query: Record<string, unknown>) {
    const callback: CallbackQuery = {
      code: text(query.code),
      state: text(query.state),
      error: text(query.error),
    };
    return { url: await this.auth.completeSignIn(request, callback), statusCode: 302 };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Req() request: Request, @Body() body: LoginDto): Promise<SessionUser> {
    return this.auth.loginLocal(request, body.email, body.password);
  }

  @AllowedDuringPasswordChange()
  @Get('me')
  me(@Req() request: Request, @CurrentUser() user: CurrentUser): SessionUser {
    return this.auth.sessionUser(request, user);
  }

  @AllowedDuringPasswordChange()
  @Post('change-password')
  @HttpCode(204)
  async changePassword(
    @Req() request: Request,
    @CurrentUser() user: CurrentUser,
    @Body() body: ChangePasswordDto,
  ): Promise<void> {
    await this.auth.changeLocalPassword(
      user,
      body.currentPassword,
      body.newPassword,
      request.sessionID,
    );
  }

  @Public()
  @Post('sign-out')
  @HttpCode(204)
  async signOut(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    // Public so that it also answers without a session; a live session still needs its token.
    const session = this.auth.findSession(request);
    if (session && !this.auth.csrfMatches(session, request.get('X-CSRF-Token'))) {
      throw csrfTokenInvalid();
    }
    await this.auth.endSession(request, response);
  }
}
