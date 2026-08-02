import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getConfig, setConfig, storageDiagnostics } from "@/lib/store";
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
  return NextResponse.json({ ...config, ...storageDiagnostics() });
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
    return NextResponse.json({ ...config, ...storageDiagnostics() });
  } catch (err) {
    console.error("Failed to save stream config:", err);
    const diag = storageDiagnostics();
    let message;
    if (diag.backend.startsWith("local-file")) {
      message = `Couldn't save: no Blob store detected at all (no explicit token, no BLOB_STORE_ID). In Vercel go to Project → Storage and connect a Blob store to THIS project, then redeploy.`;
    } else if (diag.authMode === "oidc") {
      message = `A Blob store is connected (store: ${diag.storeId}) using Vercel's OIDC auth, but the save still failed: ${err?.message || "unknown error"}. This usually means the store's connected environments (Production/Preview/Development in Storage → your store → Projects tab) don't include the environment this deployment is running in — reconnect it with the right environment checked, then redeploy.`;
    } else {
      message = `An explicit Blob token is set but the save still failed: ${err?.message || "unknown error"}. The token may be invalid or the store may have been deleted/disconnected. Check Vercel → Storage.`;
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  if (!isAuthed()) return unauthorized();
  try {
    const config = await setConfig({ url: null });
    return NextResponse.json({ ...config, ...storageDiagnostics() });
  } catch (err) {
    console.error("Failed to clear stream config:", err);
    return NextResponse.json(
      { error: `Couldn't clear the broadcast: ${err?.message || "unknown error"}` },
      { status: 500 }
    );
  }
}
