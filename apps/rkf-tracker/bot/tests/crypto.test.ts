import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret } from '../src/crypto.js';

describe('crypto', () => {
  it('encrypts and decrypts secrets roundtrip with AES-GCM', async () => {
    const key = 'test-enc-key-123456';
    const token = 'rkf_token_sample_value';
    const encrypted = await encryptSecret(token, key);
    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(encrypted).not.toContain(token);
    expect(await decryptSecret(encrypted, key)).toBe(token);
  });

  it('fails closed when encryption key is missing or wrong', async () => {
    await expect(encryptSecret('secret-value', '')).rejects.toThrow(/TOKEN_ENC_KEY/);
    const encrypted = await encryptSecret('secret-value', 'correct-key');
    expect(await decryptSecret(encrypted, '')).toBeUndefined();
    expect(await decryptSecret(encrypted, 'wrong-key')).toBeUndefined();
  });
});
