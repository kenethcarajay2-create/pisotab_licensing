import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { issueOfflineEntitlement } from '../server/offline-entitlement.mjs';
const {privateKey,publicKey} = generateKeyPairSync('ed25519');
const now=Date.UTC(2026,11,4);
const input={licenseId:'a'.repeat(24), deviceId:'b'.repeat(64), plan:'annual', expiresAtMs:Date.UTC(2027,11,4), issuedAt:now, signingPrivateKey:privateKey};
function claims(token) {
  const [p,s]=token.split('.');
  assert(verify(null,Buffer.from(p,'ascii'),publicKey,Buffer.from(s,'base64url')));
  assert(!verify(null,Buffer.from(p+'A','ascii'),publicKey,Buffer.from(s,'base64url')));
  return JSON.parse(Buffer.from(p,'base64url'));
}
assert.deepEqual(claims(issueOfflineEntitlement(input)),{v:2,iss:'piso-tabs-license-api',licenseId:input.licenseId,deviceId:input.deviceId,plan:'annual',issuedAt:now,validUntil:input.expiresAtMs});
assert.equal(claims(issueOfflineEntitlement({...input,plan:'lifetime',expiresAtMs:null})).validUntil,null);
for (const bad of [{expiresAtMs:null},{expiresAtMs:now},{expiresAtMs:now-1},{expiresAtMs:String(now+1)},{expiresAtMs:undefined},{expiresAtMs:Infinity},{plan:'lifetime'},{deviceId:'bad'},{licenseId:'bad'},{plan:''},{issuedAt:0}]) assert.throws(()=>issueOfflineEntitlement({...input,...bad}));
console.log('Server helper: 17 assertions passed (including actual Ed25519 signatures and tamper rejection).');
