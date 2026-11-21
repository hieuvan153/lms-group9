import { argon2id, hash, verify } from 'argon2';

/** Argon2id with the library defaults. A password or a hash is never logged or returned. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, { type: argon2id });
}

/** False for a wrong password and for a stored value that is not a valid Argon2 hash. */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}
