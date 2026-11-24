import { readFile } from 'node:fs/promises';

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const clientId = requiredEnv('EDGE_CLIENT_ID');
const apiKey = requiredEnv('EDGE_API_KEY');
const productId = requiredEnv('EDGE_PRODUCT_ID');
const zipPath = requiredEnv('EXTENSION_ZIP');
const notesPath = process.env.RELEASE_NOTES_JSON;

const baseUrl = `https://api.addons.microsoftedge.microsoft.com/v1/products/${productId}`;
const authHeaders = {
  Authorization: `ApiKey ${apiKey}`,
  'X-ClientID': clientId,
};

async function pollOperation(url, label) {
  for (let attempt = 1; attempt <= 40; attempt++) {
    const res = await fetch(url, { headers: authHeaders });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(`Edge ${label} status check failed: ${res.status} ${JSON.stringify(data)}`);
    }
    if (data.status === 'Succeeded') return data;
    if (data.status === 'Failed') {
      throw new Error(`Edge ${label} failed: ${JSON.stringify(data)}`);
    }
    console.log(`Waiting for Edge ${label} (${attempt}/40): ${data.status}`);
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error(`Timed out waiting for Edge ${label}.`);
}

function extractOperationId(res) {
  const location = res.headers.get('location') || '';
  const id = location.split('/').filter(Boolean).pop();
  if (!id) throw new Error(`Missing operation ID in Edge Location header: "${location}"`);
  return id;
}

let notes = 'Automated release submission from GitHub Actions.';
if (notesPath) {
  const parsed = JSON.parse(await readFile(notesPath, 'utf8'));
  if (parsed.locales?.['en-US']) {
    notes = `Release ${parsed.tag}\n\n${parsed.locales['en-US']}`;
  }
}

console.log(`Uploading ${zipPath} to Microsoft Edge Add-ons (${productId})...`);
const zipBytes = await readFile(zipPath);
const uploadRes = await fetch(`${baseUrl}/submissions/draft/package`, {
  method: 'POST',
  headers: {
    ...authHeaders,
    'Content-Type': 'application/zip',
  },
  body: zipBytes,
});

if (uploadRes.status !== 202) {
  throw new Error(`Edge package upload failed: ${uploadRes.status} ${await uploadRes.text()}`);
}

const uploadOpId = extractOperationId(uploadRes);
await pollOperation(`${baseUrl}/submissions/draft/package/operations/${uploadOpId}`, 'package upload');

console.log('Submitting draft to Microsoft Edge Add-ons for review...');
const publishRes = await fetch(`${baseUrl}/submissions`, {
  method: 'POST',
  headers: {
    ...authHeaders,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ notes }),
});

if (publishRes.status !== 202) {
  throw new Error(`Edge publish submission failed: ${publishRes.status} ${await publishRes.text()}`);
}

const publishOpId = extractOperationId(publishRes);
await pollOperation(`${baseUrl}/submissions/operations/${publishOpId}`, 'submission');
console.log('Microsoft Edge Add-ons submission complete.');
