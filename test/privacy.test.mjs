import assert from 'node:assert/strict';
import test from 'node:test';
import { scanPrivacy } from '../tools/privacy-sweep.mjs';

test('privacy sweep accepts synthetic contact and reports each restricted token class', () => {
  assert.deepEqual(scanPrivacy('contact@example.com'), []);
  const fixture = [
    'contact' + '@' + 'example.org',
    'https://' + ['drive', 'google', 'com'].join('.') + '/d/fixture',
    '/' + 'Users/' + 'fixture/Documents',
    'gh' + 'p_' + 'x'.repeat(30),
    '-----BEGIN ' + 'PRIVATE KEY-----',
  ].join('\n');
  assert.deepEqual(scanPrivacy(fixture), [
    { kind: 'email', line: 1 }, { kind: 'private URL', line: 2 },
    { kind: 'machine path', line: 3 }, { kind: 'credential', line: 4 },
    { kind: 'private key', line: 5 },
  ]);
});
