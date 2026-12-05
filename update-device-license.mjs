// Run from the v0.2 licensing portal root. Only changes server/device-license.js.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const file = path.resolve('server/device-license.js');
const original = fs.readFileSync(file, 'utf8');
const marker = '// PisoTabs revocation polling v0.2.1';
if (original.includes(marker)) { console.log('Revocation polling patch already applied.'); process.exit(0); }
let text = original;
function replaceOnce(before, after) {
  const i = text.indexOf(before);
  if (i === -1 || text.indexOf(before, i + before.length) !== -1) throw new Error('Server source differs from expected v0.2; no files changed. Missing or ambiguous anchor: ' + before.slice(0, 90));
  text = text.slice(0, i) + after + text.slice(i + before.length);
}
// A site with multiple tablets behind the same IP needs a larger shared refresh budget.
// Retain a separate strict activation budget. Both challenge and complete consume the shared budget.
replaceOnce('limit: 40, standardHeaders:', 'limit: 600, standardHeaders:');
replaceOnce('router.use(limiter);', `${marker}
router.use(limiter);
const activationLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false });
router.use('/challenge', (req, res, next) => req.body?.mode === 'activate' ? activationLimiter(req, res, next) : next());
function denial(license) {
  if (!license) return 'LICENSE_NOT_FOUND';
  if (license.status === 'revoked') return 'LICENSE_REVOKED';
  if (license.expiresAt && new Date(license.expiresAt).getTime() <= Date.now()) return 'LICENSE_EXPIRED';
  return null;
}
class LicenseDenied extends Error {
  constructor(code, message) { super(message); this.denialCode = code; }
}`);
replaceOnce('now+3*86400_000','now+86400_000');
replaceOnce('now+12*3600_000','Math.min(now+60_000,expires)');
replaceOnce("if(!isAllowed(license)) return res.status(403).json({error:'License unavailable or expired'});", "if(!isAllowed(license)) return res.status(403).json({error:'License unavailable or expired', ...(input.mode==='refresh' ? {code:denial(license)} : {})});");
replaceOnce("{error:'Device not activated for this license'}", "{error:'Device not activated for this license',code:'DEVICE_NOT_ACTIVATED'}");
replaceOnce("throw new Error('License unavailable or expired')", "throw new LicenseDenied(denial(license),'License unavailable or expired')");
replaceOnce("throw new Error('Device revoked or key changed')", "throw new LicenseDenied('DEVICE_REVOKED','Device revoked or key changed')");
replaceOnce("throw new Error('Unregistered device')", "throw new LicenseDenied('DEVICE_NOT_ACTIVATED','Unregistered device')");
replaceOnce('if(error.code===11000)return', "if(error instanceof LicenseDenied)return res.status(409).json({error:error.message,code:error.denialCode});\n      if(error.code===11000)return");
// Use a same-directory temporary file and verify syntax before replacing the original.
const tmp = file + '.revocation-check-' + process.pid + '.mjs';
let created = false;
try {
  fs.writeFileSync(tmp, text, {flag:'wx'});
  created = true;
  const checked = spawnSync(process.execPath, ['--check',tmp], {stdio:'inherit'});
  if (checked.status !== 0) throw new Error('Patched JavaScript failed syntax check');
  fs.renameSync(tmp,file);
  console.log('Updated server/device-license.js. Review git diff, run npm test, then commit and deploy.');
} finally { if (created && fs.existsSync(tmp)) fs.unlinkSync(tmp); }
