import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as oidc from 'openid-client';
import { normalizeEmail } from './account.js';

const SCOPE = 'openid profile email';

/**
 * The e-mail of an ID token: claim `preferred_username` (the sign-in name, set by the tenant),
 * else `email`; lower-cased; refused when it is not an address of the university domain.
 * `preferred_username` comes first because Entra ID does not verify `email` (security review
 * of 19 Nov 2026; plan.md D5 had `email` first).
 */
export function emailFromClaims(
  claims: Record<string, unknown> | undefined,
  allowedDomain: string,
): string {
  const value = claims?.preferred_username ?? claims?.email;
  if (typeof value !== 'string') throw new Error('The ID token carries no e-mail.');
  const email = normalizeEmail(value);
  if (!email.endsWith(`@${allowedDomain.toLowerCase()}`)) {
    throw new Error('The e-mail is outside the university domain.');
  }
  return email;
}

/** Only accounts of the university tenant; a guest carries the id of its home tenant. */
export function assertTenant(claims: Record<string, unknown> | undefined, tenantId: string): void {
  if (!tenantId || claims?.tid !== tenantId) {
    throw new Error('The token belongs to another tenant.');
  }
}

/**
 * OpenID Connect relying party for the university Microsoft tenant (plan.md D5). Discovery
 * runs at the first sign-in, not at start, so local login works without Microsoft.
 */
@Injectable()
export class MicrosoftOidcClient {
  readonly tenantId: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri: string;
  readonly allowedDomain: string;
  private configuration?: Promise<oidc.Configuration>;

  constructor(config: ConfigService) {
    this.tenantId = config.get<string>('MICROSOFT_TENANT_ID') ?? '';
    this.clientId = config.get<string>('MICROSOFT_CLIENT_ID') ?? '';
    this.clientSecret = config.get<string>('MICROSOFT_CLIENT_SECRET') ?? '';
    this.redirectUri = config.get<string>('MICROSOFT_REDIRECT_URI') ?? '';
    this.allowedDomain = config.getOrThrow<string>('UNIVERSITY_EMAIL_DOMAIN');
  }

  isConfigured(): boolean {
    return Boolean(this.tenantId && this.clientId && this.clientSecret && this.redirectUri);
  }

  get issuer(): URL {
    return new URL(`https://login.microsoftonline.com/${encodeURIComponent(this.tenantId)}/v2.0`);
  }

  async buildAuthorizationUrl(state: string, nonce: string): Promise<string> {
    const url = oidc.buildAuthorizationUrl(await this.config(), {
      redirect_uri: this.redirectUri,
      scope: SCOPE,
      response_type: 'code',
      state,
      nonce,
    });
    return url.href;
  }

  /** Exchanges the code; the library checks signature, issuer, audience, expiry and nonce. */
  async exchangeCode(code: string, nonce: string): Promise<string> {
    const callback = new URL(this.redirectUri);
    callback.searchParams.set('code', code);
    // The state was already checked against the session by AuthService.
    const tokens = await oidc.authorizationCodeGrant(await this.config(), callback, {
      expectedNonce: nonce,
      expectedState: oidc.skipStateCheck,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    assertTenant(claims, this.tenantId);
    return this.verifyIdToken(claims);
  }

  protected verifyIdToken(claims: Record<string, unknown> | undefined): string {
    return emailFromClaims(claims, this.allowedDomain);
  }

  protected discover(): Promise<oidc.Configuration> {
    return oidc.discovery(this.issuer, this.clientId, this.clientSecret);
  }

  private config(): Promise<oidc.Configuration> {
    this.configuration ??= this.discover().catch((error: unknown) => {
      this.configuration = undefined;
      throw error;
    });
    return this.configuration;
  }
}
