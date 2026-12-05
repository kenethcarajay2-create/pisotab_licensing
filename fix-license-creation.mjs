import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const file = resolve('client/src/main.jsx');
const source = readFileSync(file, 'utf8');
const before = 'JSON.stringify({label,customer,plan,maxDevices:Number(maxDevices),expiresAt:date,notes})';
const after = 'JSON.stringify({label,customer,plan,maxDevices:Number(maxDevices),expiresAt:date,notes,requestId})';
if (source.includes(after) && !source.includes(before)) {
  console.log('License creation payload already fixed. No changes made.');
  process.exit(0);
}
if (!source.includes('const[requestId]=useState(()=>crypto.randomUUID());') || source.split(before).length !== 2 || source.includes(after)) {
  console.error('Unexpected frontend source. No changes made. Review CreateLicense() manually.');
  process.exit(1);
}
writeFileSync(file, source.replace(before, after), 'utf8');
console.log('Fixed client/src/main.jsx: included existing requestId in license creation payload.');
