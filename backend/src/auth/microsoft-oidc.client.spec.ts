import { describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import * as oidc from 'openid-client';
import { emailFromClaims, MicrosoftOidcClient } from './microsoft-oidc.client.js';

const settings = {
  MICROSOFT_TENANT_ID: 'tenant-1',
  MICROSOFT_CLIENT_ID: 'client-1',
  MICROSOFT_CLIENT_SECRET: 'secret-1',
  MICROSOFT_REDIRECT_URI: 'https://lms.example.edu/api/auth/callback',
  UNIVERSITY_EMAIL_DOMAIN: 'uni.edu.vn',
};

/** Discovery answered by a local fixture instead of Microsoft. */
class FixtureClient extends MicrosoftOidcClient {
  discoveries = 0;

  protected override discover(): Promise<oidc.Configuration> {
    this.discoveries++;
    return Promise.resolve(
      new oidc.Configuration(
        {
          issuer: this.issuer.href,
          authorization_endpoint: 'https://login.example/authorize',
          token_endpoint: 'https://login.example/token',
        },
        this.clientId,
        this.clientSecret,
      ),
    );
  }
}

describe('MicrosoftOidcClient', () => {
  it('builds the authorization address of the code flow with state and nonce', async () => {
    const client = new FixtureClient(new ConfigService(settings));
    const url = new URL(await client.buildAuthorizationUrl('state-1', 'nonce-1'));
    expect(url.origin + url.pathname).toBe('https://login.example/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'client-1',
      redirect_uri: settings.MICROSOFT_REDIRECT_URI,
      state: 'state-1',
      nonce: 'nonce-1',
      scope: 'openid profile email',
      response_type: 'code',
    });
    await client.buildAuthorizationUrl('state-2', 'nonce-2');
    expect(client.discoveries).toBe(1);
    expect(client.issuer.href).toBe('https://login.microsoftonline.com/tenant-1/v2.0');
  });

  it('builds the common authority when no tenant is set', () => {
    const client = new MicrosoftOidcClient(
      new ConfigService({ ...settings, MICROSOFT_TENANT_ID: '' }),
    );
    expect(client.issuer.href).toBe('https://login.microsoftonline.com/common/v2.0');
  });

  it('is configured without a tenant and only needs the client id, secret and redirect', () => {
    expect(new MicrosoftOidcClient(new ConfigService(settings)).isConfigured()).toBe(true);
    expect(
      new MicrosoftOidcClient(
        new ConfigService({ ...settings, MICROSOFT_TENANT_ID: '' }),
      ).isConfigured(),
    ).toBe(true);
    expect(
      new MicrosoftOidcClient(
        new ConfigService({ ...settings, MICROSOFT_CLIENT_SECRET: '' }),
      ).isConfigured(),
    ).toBe(false);
  });

  it('discovers again after a failed discovery', async () => {
    let calls = 0;
    const client = new (class extends FixtureClient {
      protected override discover(): Promise<oidc.Configuration> {
        calls++;
        return calls === 1 ? Promise.reject(new Error('offline')) : super.discover();
      }
    })(new ConfigService(settings));
    await expect(client.buildAuthorizationUrl('s', 'n')).rejects.toThrow('offline');
    await expect(client.buildAuthorizationUrl('s', 'n')).resolves.toContain('state=s');
  });
});

describe('emailFromClaims', () => {
  it('takes preferred_username, lower-cased, and never the claim email', () => {
    // Entra ID does not verify `email`: only the sign-in name counts.
    expect(
      emailFromClaims(
        { preferred_username: 'L1@uni.edu.vn', email: 'admin@uni.edu.vn' },
        'uni.edu.vn',
      ),
    ).toBe('l1@uni.edu.vn');
    expect(emailFromClaims({ preferred_username: 'L1@uni.edu.vn' }, 'uni.edu.vn')).toBe(
      'l1@uni.edu.vn',
    );
  });

  it('accepts any confirmed e-mail when no domain is configured', () => {
    expect(emailFromClaims({ preferred_username: 'someone@outlook.com' }, '')).toBe(
      'someone@outlook.com',
    );
    expect(emailFromClaims({ preferred_username: 'Guest@Example.COM' }, '')).toBe(
      'guest@example.com',
    );
  });

  it('refuses a token that carries only the unverified claim email', () => {
    expect(() => emailFromClaims({ email: 'admin@uni.edu.vn' }, '')).toThrow('no sign-in name');
    expect(() => emailFromClaims({ email: 'admin@uni.edu.vn' }, 'uni.edu.vn')).toThrow(
      'no sign-in name',
    );
  });

  it('AC-002-US4-04 refuses an address outside the domain or a token without an address', () => {
    expect(() => emailFromClaims({ preferred_username: 'guest@other.test' }, 'uni.edu.vn')).toThrow(
      'domain',
    );
    expect(() =>
      emailFromClaims({ preferred_username: 'x@evil-uni.edu.vn' }, 'uni.edu.vn'),
    ).toThrow('domain');
    expect(() => emailFromClaims({ sub: 'abc' }, 'uni.edu.vn')).toThrow('no sign-in name');
    expect(() => emailFromClaims(undefined, 'uni.edu.vn')).toThrow('no sign-in name');
  });
});
