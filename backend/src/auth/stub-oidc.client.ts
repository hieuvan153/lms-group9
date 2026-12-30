import { MicrosoftOidcClient } from './microsoft-oidc.client.js';

/**
 * Stub identity provider for development and tests (test plan 2.2; only with OIDC_STUB=true,
 * which the configuration refuses in production). The code is the e-mail; the domain check of
 * the parent class still runs.
 */
export class StubOidcClient extends MicrosoftOidcClient {
  override isConfigured(): boolean {
    return true;
  }

  override buildAuthorizationUrl(state: string): Promise<string> {
    return Promise.resolve(`/api/auth/stub?state=${encodeURIComponent(state)}`);
  }

  override exchangeCode(code: string): Promise<string> {
    return Promise.resolve(this.verifyIdToken({ preferred_username: code }));
  }
}
