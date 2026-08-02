import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getConfig, setConfig, storageBackend } from "@/lib/store";
import { verifySessionToken, COOKIE_NAME } from "@/lib/auth";

function isAuthed() {
  const token = cookies().get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

function unauthorized() {
  return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
}

function isPlausibleStreamUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isAuthed()) return unauthorized();
  const config = await getConfig();
  return NextResponse.json({ ...config, backend: storageBackend() });
}

export async function POST(req) {
  if (!isAuthed()) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const url = (body.url || "").trim();

  if (!url || !isPlausibleStreamUrl(url)) {
    return NextResponse.json(
      { error: "Enter a valid stream URL, starting with https:// or http://." },
      { status: 400 }
    );
  }

  try {
    const config = await setConfig({ url });
    return NextResponse.json({ ...config, backend: storageBackend() });
  } catch (err) {
    return NextResponse.json(
      {
        error: storageBackend().startsWith("local-file")
          ? "Couldn't save: no Blob store is connected, and this environment's filesystem isn't writable. Go to Project → Storage in Vercel, create a Blob store, connect it, and redeploy."
          : "Couldn't save to storage. Check your Vercel function logs for details.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  if (!isAuthed()) return unauthorized();
  try {
    const config = await setConfig({ url: null });
    return NextResponse.json({ ...config, backend: storageBackend() });
  } catch (err) {
    return NextResponse.json(
      { error: "Couldn't clear the broadcast. Check your Vercel function logs for details." },
      { status: 500 }
    );
  }
}
