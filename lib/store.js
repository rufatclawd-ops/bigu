import fs from "node:fs/promises";
import path from "node:path";

const BLOB_PATH = "channel-config.json";
const LOCAL_PATH = path.join(process.cwd(), ".data", "config.json");

// Vercel usually names the connected Blob store's token
// BLOB_READ_WRITE_TOKEN, but if a project already has another store using
// that name, or the store was connected under a custom name, the token can
// show up as e.g. STORAGE_READ_WRITE_TOKEN or MY_STORE_READ_WRITE_TOKEN
// instead. Rather than requiring the exact default name, look for any env
// var that matches the pattern Vercel uses for these tokens.
function findBlobTokenEnvVar() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "BLOB_READ_WRITE_TOKEN";
  const match = Object.keys(process.env).find((key) =>
    /_READ_WRITE_TOKEN$/.test(key)
  );
  return match || null;
}

function blobToken() {
  const key = findBlobTokenEnvVar();
  return key ? process.env[key] : null;
}

const hasBlob = () => !!blobToken();

async function readLocal() {
  try {
    const raw = await fs.readFile(LOCAL_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { url: null, updatedAt: null };
  }
}

async function writeLocal(data) {
  await fs.mkdir(path.dirname(LOCAL_PATH), { recursive: true });
  await fs.writeFile(LOCAL_PATH, JSON.stringify(data, null, 2), "utf-8");
}

async function readBlob() {
  const { head } = await import("@vercel/blob");
  try {
    const meta = await head(BLOB_PATH, { token: blobToken() });
    const res = await fetch(meta.url, { cache: "no-store" });
    if (!res.ok) return { url: null, updatedAt: null };
    return await res.json();
  } catch {
    return { url: null, updatedAt: null };
  }
}

async function writeBlob(data) {
  const { put } = await import("@vercel/blob");
  await put(BLOB_PATH, JSON.stringify(data, null, 2), {
    access: "public",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
    token: blobToken(),
  });
}

export async function getConfig() {
  if (hasBlob()) return readBlob();
  return readLocal();
}

export async function setConfig({ url }) {
  const data = {
    url: url || null,
    updatedAt: new Date().toISOString(),
  };
  if (hasBlob()) {
    await writeBlob(data);
  } else {
    await writeLocal(data);
  }
  return data;
}

export function storageBackend() {
  return hasBlob() ? "vercel-blob" : "local-file (dev only, resets on redeploy)";
}

// Surfaced in the admin panel so a misconfigured token is visible in the UI
// instead of only in server logs.
export function storageDiagnostics() {
  const tokenVar = findBlobTokenEnvVar();
  return {
    backend: storageBackend(),
    tokenEnvVar: tokenVar,
    candidateEnvVars: Object.keys(process.env).filter((k) =>
      /READ_WRITE_TOKEN|BLOB/i.test(k)
    ),
  };
}
