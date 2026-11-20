import { describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { StubOidcController } from './stub-oidc.controller.js';

function fakeResponse() {
  const sent: { type?: string; body?: string; headers: Record<string, string> } = { headers: {} };
  const response = {
    type(value: string) {
      sent.type = value;
      return response;
    },
    setHeader(name: string, value: string) {
      sent.headers[name] = value;
      return response;
    },
    send(body: string) {
      sent.body = body;
      return response;
    },
  };
  return { response: response as unknown as Response, sent };
}

describe('StubOidcController', () => {
  it('serves the one-field sign-in form with the state escaped', () => {
    const controller = new StubOidcController(new ConfigService({ OIDC_STUB: true }));
    const { response, sent } = fakeResponse();
    controller.page('a"><script>x</script>', response);
    expect(sent.type).toBe('html');
    expect(sent.headers['Cache-Control']).toBe('no-store');
    expect(sent.body).toContain('action="/api/auth/callback"');
    expect(sent.body).toContain('name="code"');
    expect(sent.body).toContain('value="a&#34;&#62;&#60;script&#62;x&#60;/script&#62;"');
    expect(sent.body).not.toContain('<script>');
  });

  it('does not exist while OIDC_STUB is off', () => {
    const controller = new StubOidcController(new ConfigService({ OIDC_STUB: false }));
    expect(() => controller.page('state', fakeResponse().response)).toThrow('Not found');
  });
});
