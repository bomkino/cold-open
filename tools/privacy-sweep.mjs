import { execFileSync } from 'node:child_process';
import { lstat, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const findings = [
  ['email', /\b[A-Z0-9._%+-]+@(?!example\.com\b)[A-Z0-9.-]+\.[A-Z]{2,}\b/giu],
  ['private URL', /https?:\/\/(?:[\w.-]+\.)?(?:canva\.link(?:\/|\b)|canva\.com\/design\/|drive\.google\.com\/|docs\.google\.com\/|claude\.ai\/)/giu],
  ['machine path', /(?:\/Users\/|\/mnt\/|\/workspace\/)(?!\.\.\.)[\w.-]+(?:\/[\w.-]+)*/gu],
  ['credential', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{25,}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{12,})\b/gu],
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/gu],
];

export function scanPrivacy(text) {
  return text.split(/\r?\n/u).flatMap((line, index) => findings.flatMap(([kind, pattern]) =>
    [...line.matchAll(pattern)].map(() => ({ kind, line: index + 1 }))));
}

export async function sweepPrivacy() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
  const files = git('ls-files', '-c', '-o', '--exclude-standard', '-z').split('\0').filter(Boolean);
  const hits = [];
  for (const file of new Set(files)) {
    const issues = scanPrivacy(file);
    if (issues.length) hits.push(...issues.map(({ kind }) => `Tracked filename: ${kind}`));
    const stat = await lstat(file).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!stat?.isFile()) continue;
    const bytes = await readFile(file);
    if (bytes.includes(0)) continue;
    hits.push(...scanPrivacy(bytes.toString('utf8')).map(({ kind, line }) => `${file}:${line}: ${kind}`));
  }
  const inherited = new Set(git('log', '-50', '--format=%h', '3f5d113').trim().split('\n'));
  const commits = git('log', '-50', '--pretty=format:%h%x01%B%x00').split('\0').filter(Boolean);
  for (const commit of commits) {
    const [hash, body] = commit.trimStart().split('\x01');
    const lines = body.split(/\r?\n/u);
    for (const { kind, line } of scanPrivacy(body)) {
      const legacyTrailer = kind === 'email' && inherited.has(hash) && /^Co-authored-by: [^<>]+<noreply@anthropic\.com>$/iu.test(lines[line - 1]);
      if (!legacyTrailer) hits.push(`commit ${hash} message:${line}: ${kind}`);
    }
  }
  return { files: new Set(files).size, commits: commits.length, hits };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { files, commits, hits } = await sweepPrivacy();
  if (hits.length) console.error(hits.join('\n'));
  console.log(`Privacy sweep checked ${files} files and ${commits} commit messages.`);
  process.exitCode = hits.length ? 1 : 0;
}
