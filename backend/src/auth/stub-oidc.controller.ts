import { Controller, Get, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { notFound } from '../common/api-error.js';
import { Public } from './decorators.js';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** `GET /api/auth/stub`: the page of the stub identity provider; 404 unless OIDC_STUB=true. */
@Controller('auth/stub')
export class StubOidcController {
  constructor(private readonly config: ConfigService) {}

  @Public()
  @Get()
  page(@Query('state') state: unknown, @Res() response: Response): void {
    if (this.config.get<boolean>('OIDC_STUB') !== true) throw notFound();
    const value = typeof state === 'string' ? escapeHtml(state) : '';
    response
      .type('html')
      .setHeader('Cache-Control', 'no-store')
      .send(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Stub identity provider</title></head>` +
          `<body><h1>Stub identity provider</h1>` +
          `<form method="get" action="/api/auth/callback">` +
          `<input type="hidden" name="state" value="${value}">` +
          `<label>Sign in as (e-mail) <input name="code" type="email" required autofocus></label> ` +
          `<button type="submit">Sign in</button></form></body></html>`,
      );
  }
}
