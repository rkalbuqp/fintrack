import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Senhas do app: guardadas no banco apenas como hash scrypt com salt aleatório,
 * no formato `scrypt$<salt em hex>$<hash em hex>`. A senha em texto puro nunca
 * é gravada — ela só existe nas variáveis de ambiente do servidor.
 */

const KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Token de sessão entregue ao app no login (256 bits). */
export function newSessionToken(): string {
  return randomBytes(32).toString('hex');
}
