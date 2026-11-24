import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const STABLE_TAG_RE = /^v(\d+\.\d+\.\d+)$/;
const PRERELEASE_TAG_RE = /^v(\d+\.\d+\.\d+)-([0-9A-Za-z.-]+)$/;

export function parseTag(tag) {
  const stable = STABLE_TAG_RE.exec(tag);
  if (stable) {
    return { tag, version: stable[1], baseVersion: stable[1], prerelease: false };
  }
  const pre = PRERELEASE_TAG_RE.exec(tag);
  if (pre) {
    return {
      tag,
      version: `${pre[1]}-${pre[2]}`,
      baseVersion: pre[1],
      prerelease: true,
    };
  }
  throw new Error(`Invalid release tag "${tag}". Expected vX.Y.Z or vX.Y.Z-prerelease.`);
}

export function validateVersions({ packageVersion, manifestVersion, tag }) {
  assert.match(
    manifestVersion,
    /^\d+\.\d+\.\d+$/,
    `manifest.json version must be X.Y.Z (got "${manifestVersion}")`,
  );

  if (!tag) {
    const pkgBase = packageVersion.split('-')[0];
    assert.equal(
      pkgBase,
      manifestVersion,
      `package.json version (${packageVersion}) does not match public/manifest.json (${manifestVersion})`,
    );
    return {
      version: packageVersion,
      baseVersion: manifestVersion,
      prerelease: packageVersion.includes('-'),
    };
  }

  const parsed = parseTag(tag);
  assert.equal(
    manifestVersion,
    parsed.baseVersion,
    `public/manifest.json version (${manifestVersion}) must match tag base version (${parsed.baseVersion})`,
  );

  if (parsed.prerelease) {
    const allowed = [parsed.baseVersion, parsed.version];
    assert.ok(
      allowed.includes(packageVersion),
      `package.json version (${packageVersion}) must be ${parsed.baseVersion} or ${parsed.version} for prerelease tag ${tag}`,
    );
  } else {
    assert.equal(
      packageVersion,
      parsed.version,
      `package.json version (${packageVersion}) must match stable tag version (${parsed.version})`,
    );
  }

  return parsed;
}

export function extractChangelogSection(changelog, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const headingRe = new RegExp(`^## \\[${escaped}\\](?:\\s*-\\s*.+)?$`, 'm');
  const match = headingRe.exec(changelog);
  if (!match) return null;

  const afterHeading = changelog.slice(match.index + match[0].length);
  const nextHeading = afterHeading.search(/^## \[/m);
  const section = (nextHeading === -1 ? afterHeading : afterHeading.slice(0, nextHeading)).trim();
  if (!section) return null;

  const subheadings = [...section.matchAll(/^### (.+)$/gm)];
  let en = '';
  let zh = '';

  if (subheadings.length > 0) {
    for (let i = 0; i < subheadings.length; i++) {
      const title = subheadings[i][1].trim().toLowerCase();
      const start = subheadings[i].index + subheadings[i][0].length;
      const end = i + 1 < subheadings.length ? subheadings[i + 1].index : section.length;
      const body = section.slice(start, end).trim();
      if (title.includes('english') || title === 'en' || title === 'en-us') {
        en = body;
      } else if (title.includes('中文') || title === 'zh' || title === 'zh-cn') {
        zh = body;
      }
    }
  } else {
    en = section;
  }

  return {
    raw: section,
    locales: {
      'en-US': en || zh,
      'zh-CN': zh || en,
    },
  };
}

export function formatGithubReleaseBody(entry, fallbackCommits = '') {
  if (entry) return entry.raw;
  if (fallbackCommits.trim()) {
    return `### Changes\n\n${fallbackCommits.trim()}`;
  }
  return 'Pre-release build.';
}

function getFallbackCommits(tag) {
  try {
    const prevTag = execFileSync(
      'git',
      ['describe', '--tags', '--abbrev=0', `${tag}^`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    return execFileSync(
      'git',
      ['log', `${prevTag}..HEAD`, '--pretty=format:- %s (%h)'],
      { encoding: 'utf8' },
    ).trim();
  } catch {
    try {
      return execFileSync(
        'git',
        ['log', '-n', '20', '--pretty=format:- %s (%h)'],
        { encoding: 'utf8' },
      ).trim();
    } catch {
      return '';
    }
  }
}

async function readVersions(cwd = process.cwd()) {
  const [pkg, manifest] = await Promise.all([
    readFile(path.join(cwd, 'package.json'), 'utf8').then(JSON.parse),
    readFile(path.join(cwd, 'public/manifest.json'), 'utf8').then(JSON.parse),
  ]);
  return { packageVersion: pkg.version, manifestVersion: manifest.version };
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];

  if (command === 'check') {
    const versions = await readVersions();
    const result = validateVersions({ ...versions, tag: args.tag });
    console.log(
      `Versions verified: version=${result.version}, base=${result.baseVersion}, prerelease=${result.prerelease}`,
    );
    return;
  }

  if (command === 'notes') {
    assert.ok(args.tag, 'Missing required --tag <vX.Y.Z>');
    const parsed = parseTag(args.tag);
    const changelog = await readFile(path.resolve('CHANGELOG.md'), 'utf8');
    const entry =
      extractChangelogSection(changelog, parsed.version) ??
      (parsed.prerelease ? extractChangelogSection(changelog, parsed.baseVersion) : null);

    if (!entry && !parsed.prerelease) {
      throw new Error(
        `Missing CHANGELOG.md section "## [${parsed.version}]" for stable release ${args.tag}.`,
      );
    }

    if (entry && !parsed.prerelease) {
      assert.ok(entry.locales['en-US'], `CHANGELOG.md [${parsed.version}] is missing English notes.`);
      assert.ok(entry.locales['zh-CN'], `CHANGELOG.md [${parsed.version}] is missing Simplified Chinese notes.`);
    }

    const fallback = entry ? '' : getFallbackCommits(args.tag);
    const githubBody = formatGithubReleaseBody(entry, fallback);
    const locales = entry?.locales ?? {
      'en-US': githubBody,
      'zh-CN': githubBody,
    };

    const outDir = path.resolve(args['out-dir'] || 'release');
    await mkdir(outDir, { recursive: true });
    await Promise.all([
      writeFile(path.join(outDir, 'release-notes.md'), `${githubBody}\n`, 'utf8'),
      writeFile(
        path.join(outDir, 'release-notes.json'),
        `${JSON.stringify({ tag: parsed.tag, version: parsed.version, prerelease: parsed.prerelease, locales }, null, 2)}\n`,
        'utf8',
      ),
    ]);
    console.log(`Release notes written to ${outDir}`);
    return;
  }

  throw new Error('Usage: node scripts/release-meta.mjs <check|notes> [--tag vX.Y.Z] [--out-dir dir]');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
