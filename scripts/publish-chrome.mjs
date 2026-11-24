import { readFile } from 'node:fs/promises';

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const clientId = requiredEnv('CWS_CLIENT_ID');
const clientSecret = requiredEnv('CWS_CLIENT_SECRET');
const refreshToken = requiredEnv('CWS_REFRESH_TOKEN');
const publisherId = requiredEnv('CWS_PUBLISHER_ID');
const extensionId = process.env.CWS_EXTENSION_ID?.trim() || 'ifeblafdaflkbgbofippkanpdhjjadki';
const zipPath = requiredEnv('EXTENSION_ZIP');

async function getAccessToken() {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(`Failed to obtain Chrome Web Store OAuth token: ${res.status} ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function pollUploadStatus(token) {
  const url = `https://chromewebstore.googleapis.com/v2/publishers/${publisherId}/items/${extensionId}:fetchStatus`;
  for (let attempt = 1; attempt <= 30; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(`Chrome Web Store fetchStatus failed: ${res.status} ${JSON.stringify(data)}`);
    }
    const state = data.lastAsyncUploadState;
    if (!state || state === 'SUCCEEDED') return data;
    if (state === 'FAILED' || state === 'NOT_FOUND') {
      throw new Error(`Chrome Web Store async upload failed: ${JSON.stringify(data)}`);
    }
    console.log(`Waiting for Chrome Web Store upload (${attempt}/30): ${state}`);
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error('Timed out waiting for Chrome Web Store upload completion.');
}

const token = await getAccessToken();
const zipBytes = await readFile(zipPath);

console.log(`Uploading ${zipPath} to Chrome Web Store (${extensionId})...`);
const uploadRes = await fetch(
  `https://chromewebstore.googleapis.com/upload/v2/publishers/${publisherId}/items/${extensionId}:upload`,
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/zip',
    },
    body: zipBytes,
  },
);
const uploadData = await uploadRes.json();
if (!uploadRes.ok) {
  throw new Error(`Chrome Web Store upload failed: ${uploadRes.status} ${JSON.stringify(uploadData)}`);
}

if (uploadData.uploadState === 'IN_PROGRESS') {
  await pollUploadStatus(token);
} else if (uploadData.uploadState && uploadData.uploadState !== 'SUCCEEDED') {
  throw new Error(`Unexpected Chrome Web Store uploadState: ${JSON.stringify(uploadData)}`);
}

console.log('Submitting item for Chrome Web Store review...');
const publishRes = await fetch(
  `https://chromewebstore.googleapis.com/v2/publishers/${publisherId}/items/${extensionId}:publish`,
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      publishType: 'DEFAULT_PUBLISH',
    }),
  },
);
const publishData = await publishRes.json();
if (!publishRes.ok) {
  throw new Error(`Chrome Web Store publish failed: ${publishRes.status} ${JSON.stringify(publishData)}`);
}

console.log(`Chrome Web Store submission complete: ${JSON.stringify(publishData)}`);
