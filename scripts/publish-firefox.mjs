import { createHmac, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const jwtIssuer = requiredEnv('AMO_JWT_ISSUER');
const jwtSecret = requiredEnv('AMO_JWT_SECRET');
const addonId = process.env.AMO_ADDON_ID?.trim() || 'immich-stash@trrw.cn';
const zipPath = requiredEnv('EXTENSION_ZIP');
const sourceZipPath = requiredEnv('SOURCE_ZIP');
const notesPath = process.env.RELEASE_NOTES_JSON;

const API_BASE = 'https://addons.mozilla.org/api/v5';

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createAmoJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({
      iss: jwtIssuer,
      jti: randomUUID(),
      iat: now,
      exp: now + 300,
    }),
  );
  const signature = createHmac('sha256', jwtSecret)
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${payload}.${signature}`;
}

function authHeaders() {
  return { Authorization: `JWT ${createAmoJwt()}` };
}

async function pollUploadValidation(uuid) {
  for (let attempt = 1; attempt <= 40; attempt++) {
    const res = await fetch(`${API_BASE}/addons/upload/${uuid}/`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(`AMO upload status check failed: ${res.status} ${JSON.stringify(data)}`);
    }
    if (data.processed) {
      if (!data.valid) {
        throw new Error(`AMO validation failed: ${JSON.stringify(data.validation)}`);
      }
      return data;
    }
    console.log(`Waiting for AMO validation (${attempt}/40)...`);
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error('Timed out waiting for AMO upload validation.');
}

const approvalNotes = [
  'Build environment: Node.js 22.12+ and pnpm 12.17.0 (pinned in package.json packageManager).',
  'Reproduce the Firefox build from the attached source archive:',
  '1. pnpm install --frozen-lockfile',
  '2. pnpm build:firefox',
  'Output directory: dist-firefox/',
].join('\n');

let releaseNotes;
if (notesPath) {
  const parsed = JSON.parse(await readFile(notesPath, 'utf8'));
  if (parsed.locales) {
    releaseNotes = parsed.locales;
  }
}

console.log(`Uploading ${zipPath} to Firefox Add-ons (AMO)...`);
const uploadForm = new FormData();
uploadForm.append('channel', 'listed');
uploadForm.append(
  'upload',
  new Blob([await readFile(zipPath)], { type: 'application/zip' }),
  path.basename(zipPath),
);

const uploadRes = await fetch(`${API_BASE}/addons/upload/`, {
  method: 'POST',
  headers: authHeaders(),
  body: uploadForm,
});
const uploadData = await uploadRes.json();
if (!uploadRes.ok || !uploadData.uuid) {
  throw new Error(`AMO upload failed: ${uploadRes.status} ${JSON.stringify(uploadData)}`);
}

await pollUploadValidation(uploadData.uuid);

console.log(`Creating AMO version for ${addonId} with localized release notes...`);
const versionBody = {
  upload: uploadData.uuid,
  approval_notes: approvalNotes,
  ...(releaseNotes ? { release_notes: releaseNotes } : {}),
};

const createRes = await fetch(
  `${API_BASE}/addons/addon/${encodeURIComponent(addonId)}/versions/`,
  {
    method: 'POST',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(versionBody),
  },
);
const versionData = await createRes.json();
if (!createRes.ok || !versionData.id) {
  throw new Error(`AMO version creation failed: ${createRes.status} ${JSON.stringify(versionData)}`);
}

console.log(`Attaching source archive ${sourceZipPath} to AMO version ${versionData.id}...`);
const sourceForm = new FormData();
sourceForm.append(
  'source',
  new Blob([await readFile(sourceZipPath)], { type: 'application/zip' }),
  path.basename(sourceZipPath),
);
sourceForm.append('approval_notes', approvalNotes);

const patchRes = await fetch(
  `${API_BASE}/addons/addon/${encodeURIComponent(addonId)}/versions/${versionData.id}/`,
  {
    method: 'PATCH',
    headers: authHeaders(),
    body: sourceForm,
  },
);
const patchData = await patchRes.json();
if (!patchRes.ok) {
  throw new Error(`AMO source upload failed: ${patchRes.status} ${JSON.stringify(patchData)}`);
}

console.log(`Firefox Add-ons submission complete: version ${patchData.version} (id=${patchData.id})`);
