import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListNotificationsDto } from './list-notifications.dto.js';

const parse = async (query: object) => {
  const dto = plainToInstance(ListNotificationsDto, query);
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  return { dto, errors: errors.map((error) => error.property) };
};

describe('ListNotificationsDto', () => {
  it('AC-011-US1-01 unread takes the strings true and false and may be left out', async () => {
    expect((await parse({ unread: 'true' })).dto.unread).toBe(true);
    expect((await parse({ unread: 'false' })).dto.unread).toBe(false);
    const empty = await parse({});
    expect(empty.errors).toEqual([]);
    expect(empty.dto).toMatchObject({ unread: undefined, page: 1, limit: 20 });
  });

  it('AC-011-US1-01 any other value of unread is refused', async () => {
    expect((await parse({ unread: 'yes' })).errors).toEqual(['unread']);
    expect((await parse({ unread: '1' })).errors).toEqual(['unread']);
  });
});
