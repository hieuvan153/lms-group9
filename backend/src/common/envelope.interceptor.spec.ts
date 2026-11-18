import { describe, expect, it } from '@jest/globals';
import { StreamableFile, type ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { EnvelopeInterceptor } from './envelope.interceptor.js';

describe('EnvelopeInterceptor', () => {
  const interceptor = new EnvelopeInterceptor();
  const context = {} as ExecutionContext;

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
});
