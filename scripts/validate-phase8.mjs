import assert from 'node:assert/strict';
import { existsSync,readFileSync } from 'node:fs';
assert.ok(!existsSync('app/api/internal/whatsapp/process/route.ts'));
assert.ok(!existsSync('lib/whatsapp/cloudApi.ts'));
assert.ok(!readFileSync('.env.example','utf8').includes('WHATSAPP_'));
assert.ok(readFileSync('lib/whatsapp/links.ts','utf8').includes('https://wa.me/'));
console.log('Contacto manual verificado');
