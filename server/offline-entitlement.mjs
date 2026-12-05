import { sign, createPrivateKey } from 'node:crypto';

const MAX_DATE_MS = 253402300799999;

/** Call only AFTER the existing authenticated activation/renewal and device-limit checks.
 * Inputs must be derived from the authoritative database, not HTTP request fields.
 * signingPrivateKey is the existing Ed25519 KeyObject or key accepted by createPrivateKey.
 */
export function issueOfflineEntitlement({licenseId, deviceId, plan, expiresAtMs, issuedAt = Date.now(), signingPrivateKey}) {
  if (!/^[a-fA-F0-9]{24}$/.test(licenseId) || typeof licenseId !== 'string') throw new Error('Invalid license ID');
  if (!/^[a-f0-9]{64}$/.test(deviceId) || typeof deviceId !== 'string') throw new Error('Invalid device ID');
  if (typeof plan !== 'string' || !plan.trim()) throw new Error('Invalid plan');
  if (!Number.isSafeInteger(issuedAt) || issuedAt <= 0 || issuedAt > MAX_DATE_MS) throw new Error('Invalid issuance time');
  if (plan === 'lifetime') {
    if (expiresAtMs !== null) throw new Error('Lifetime expiry must explicitly be null');
  } else if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= issuedAt || expiresAtMs > MAX_DATE_MS) {
    throw new Error('Invalid or expired purchased license');
  }
  const key = signingPrivateKey?.type === 'private' ? signingPrivateKey : createPrivateKey(signingPrivateKey);
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Expected existing Ed25519 signing key');
  const payload = {v:2, iss:'piso-tabs-license-api', licenseId, deviceId, plan, issuedAt, validUntil:expiresAtMs};
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = sign(null, Buffer.from(encoded, 'ascii'), key).toString('base64url');
  return `${encoded}.${signature}`;
}
