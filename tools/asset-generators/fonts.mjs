import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function generate() {
  execFileSync('python3', [fileURLToPath(new URL('../build-fonts.py', import.meta.url))], { stdio: 'inherit' });
}
