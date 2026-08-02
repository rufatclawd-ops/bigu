import fs from "node:fs/promises";
import path from "node:path";

const BLOB_PATH = "channel-config.json";
const LOCAL_PATH = path.join(process.cwd(), ".data", "config.json");

// Vercel Blob supports two auth paths:
//  1. OIDC (current default): Vercel provisions BLOB_STORE_ID plus a
//     short-lived VERCEL_OIDC_TOKEN it rotates automatically. Neither of
//     these should be read manually — the @vercel/blob SDK detects and uses
//     them on its own as long as you don't pass an explicit `token` option.
//  2. A long-lived BLOB_READ_WRITE_TOKEN (or a custom-named equivalent),
//     which some setups still use/require and which must be passed
//     explicitly as `token`.
// So: only pass `token` at all when we found an explicit one. Otherwise omit
// the option entirely so the SDK falls back to OIDC.
function findExplicitToken() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  const key = Object.keys(process.env).find((k) => /_READ_WRITE_TOKEN$/.test(k));
  return key ? process.env[key] : null;
}

function blobIsConfigured() {
  // Either an explicit token, or OIDC's BLOB_STORE_ID, means a store is
  // connected and the SDK should be able to authenticate.
  return !!(findExplicitToken() || process.env.BLOB_STORE_ID);
}

function blobOptions(extra = {}) {
  const token = findExplicitToken();
  return token ? { ...extra, token } : extra;
}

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
    const meta = await head(BLOB_PATH, blobOptions());
    const res = await fetch(meta.url, { cache: "no-store" });
    if (!res.ok) return { url: null, updatedAt: null };
    return await res.json();
  } catch {
    return { url: null, updatedAt: null };
  }
}

async function writeBlob(data) {
  const { put } = await import("@vercel/blob");
  await put(
    BLOB_PATH,
    JSON.stringify(data, null, 2),
    blobOptions({
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    })
  );
}

export async function getConfig() {
  if (blobIsConfigured()) return readBlob();
  return readLocal();
}

export async function setConfig({ url }) {
  const data = {
    url: url || null,
    updatedAt: new Date().toISOString(),
  };
  if (blobIsConfigured()) {
    await writeBlob(data);
  } else {
    await writeLocal(data);
  }
  return data;
}

export function storageBackend() {
  return blobIsConfigured() ? "vercel-blob" : "local-file (dev only, resets on redeploy)";
}

// Surfaced in the admin panel so a misconfigured store is visible in the UI
// instead of only in server logs.
export function storageDiagnostics() {
  return {
    backend: storageBackend(),
    authMode: findExplicitToken()
      ? "explicit-token"
      : process.env.BLOB_STORE_ID
      ? "oidc"
      : "none",
    storeId: process.env.BLOB_STORE_ID || null,
    candidateEnvVars: Object.keys(process.env).filter((k) =>
      /READ_WRITE_TOKEN|BLOB_STORE_ID|VERCEL_OIDC_TOKEN/i.test(k)
    ),
  };
}
