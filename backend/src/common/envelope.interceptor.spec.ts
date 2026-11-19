import { describe, expect, it } from '@jest/globals';
import { StreamableFile, type ExecutionContext } from '@nestjs/common';
import { REDIRECT_METADATA } from '@nestjs/common/constants.js';
import { firstValueFrom, of } from 'rxjs';
import { EnvelopeInterceptor } from './envelope.interceptor.js';

describe('EnvelopeInterceptor', () => {
  const interceptor = new EnvelopeInterceptor();
  const contextFor = (headersSent = false, handler = () => undefined) =>
    ({
      getHandler: () => handler,
      switchToHttp: () => ({ getResponse: () => ({ headersSent }) }),
    }) as unknown as ExecutionContext;
  const context = contextFor();

  it('wraps a returned object in the success envelope', async () => {
    const data = { name: 'example' };
    await expect(
      firstValueFrom(interceptor.intercept(context, { handle: () => of(data) })),
    ).resolves.toEqual({ success: true, data, error: null });
  });

  it('passes files and empty responses through', async () => {
    const file = new StreamableFile(Buffer.from('example'));
    await expect(
      firstValueFrom(interceptor.intercept(context, { handle: () => of(file) })),
    ).resolves.toBe(file);
    await expect(
      firstValueFrom(interceptor.intercept(context, { handle: () => of(undefined) })),
    ).resolves.toBeUndefined();
  });

  it('encodes a page with the items and metadata in separate fields', async () => {
    const items = [{ name: 'example' }];
    const page = { items, total: 11, page: 2, limit: 10 };
    await expect(
      firstValueFrom(interceptor.intercept(context, { handle: () => of(page) })),
    ).resolves.toEqual({
      success: true,
      data: items,
      error: null,
      meta: { total: 11, page: 2, limit: 10 },
    });
  });

  it('leaves an already sent response alone', async () => {
    const data = 'direct';
    await expect(
      firstValueFrom(interceptor.intercept(contextFor(true), { handle: () => of(data) })),
    ).resolves.toBe(data);
  });

  it('preserves the value of a handler decorated with @Redirect', async () => {
    const handler = () => undefined;
    Reflect.defineMetadata(REDIRECT_METADATA, { statusCode: 302 }, handler);
    const data = { url: '/api/health', statusCode: 307 };
    await expect(
      firstValueFrom(interceptor.intercept(contextFor(false, handler), { handle: () => of(data) })),
    ).resolves.toBe(data);
  });
});
