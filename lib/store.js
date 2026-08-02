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
function findExplicitToken() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  const key = Object.keys(process.env).find((k) => /_READ_WRITE_TOKEN$/.test(k));
  return key ? process.env[key] : null;
}

function blobIsConfigured() {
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

// Reads a Node Readable, a Web ReadableStream, or anything async-iterable
// of bytes/strings into a single string, without assuming which shape the
// SDK hands back (this varies by runtime).
async function streamToText(stream) {
  if (typeof stream.getReader === "function") {
    return await new Response(stream).text();
  }
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf-8");
}

// The store this project uses is private (access mode is locked in at
// store-creation time and can't be changed afterwards), so reads must go
// through the authenticated get() SDK method rather than a plain fetch()
// against a public URL.
async function readBlob() {
  const { get } = await import("@vercel/blob");
  try {
    const result = await get(BLOB_PATH, blobOptions({ access: "private" }));
    if (!result || result.statusCode !== 200 || !result.stream) {
      return { url: null, updatedAt: null };
    }
    const text = await streamToText(result.stream);
    return JSON.parse(text);
  } catch {
    // Covers "blob not found" (nothing saved yet) and any transient error —
    // both should just present as "no broadcast configured".
    return { url: null, updatedAt: null };
  }
}

async function writeBlob(data) {
  const { put } = await import("@vercel/blob");
  await put(
    BLOB_PATH,
    JSON.stringify(data, null, 2),
    blobOptions({
      access: "private",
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
