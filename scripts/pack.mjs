import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const tagIndex = args.indexOf('--tag');
const tagArg = tagIndex >= 0 ? args[tagIndex + 1] : undefined;

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const versionLabel = tagArg ? tagArg.replace(/^v/, '') : pkg.version;
const outDir = path.resolve('release');

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

for (const dir of ['dist', 'dist-firefox']) {
  await access(path.join(dir, 'manifest.json'));
}

const chromiumZip = path.join(outDir, `immich-stash-v${versionLabel}-chromium.zip`);
const firefoxZip = path.join(outDir, `immich-stash-v${versionLabel}-firefox.zip`);
const sourceZip = path.join(outDir, `immich-stash-v${versionLabel}-source.zip`);

execFileSync('zip', ['-qr', chromiumZip, '.'], { cwd: path.resolve('dist') });
execFileSync('zip', ['-qr', firefoxZip, '.'], { cwd: path.resolve('dist-firefox') });
execFileSync('git', ['archive', '--format=zip', '--output', sourceZip, 'HEAD']);

const artifacts = [chromiumZip, firefoxZip, sourceZip];
const checksumLines = await Promise.all(
  artifacts.map(async (file) => {
    const content = await readFile(file);
    const digest = createHash('sha256').update(content).digest('hex');
    return `${digest}  ${path.basename(file)}`;
  }),
);

await writeFile(path.join(outDir, 'SHA256SUMS.txt'), `${checksumLines.join('\n')}\n`, 'utf8');
console.log(`Packed release artifacts for v${versionLabel} in ${outDir}:`);
for (const line of checksumLines) console.log(`  ${line}`);
