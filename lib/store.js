import fs from "node:fs/promises";
import path from "node:path";

const BLOB_PATH = "channel-config.json";
const LOCAL_PATH = path.join(process.cwd(), ".data", "config.json");

const hasBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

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
    const meta = await head(BLOB_PATH, {
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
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
    token: process.env.BLOB_READ_WRITE_TOKEN,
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
