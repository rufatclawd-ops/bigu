import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getConfig, setConfig, storageBackend, storageDiagnostics } from "@/lib/store";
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
    const diag = storageDiagnostics();
    return NextResponse.json(
      {
        error: diag.backend.startsWith("local-file")
          ? `Couldn't save: no Blob token was found (checked BLOB_READ_WRITE_TOKEN and any *_READ_WRITE_TOKEN var; found: ${
              diag.candidateEnvVars.length ? diag.candidateEnvVars.join(", ") : "none"
            }). In Vercel go to Project → Storage, confirm a Blob store is connected to THIS project, check its exact token variable name under Settings → Environment Variables, then redeploy.`
          : `Blob token found (${diag.tokenEnvVar}) but the save still failed — likely an invalid/expired token or the store was deleted. Check your Vercel function logs for the underlying error.`,
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  if (!isAuthed()) return unauthorized();
  try {
    const config = await setConfig({ url: null });
    return NextResponse.json({ ...config, ...storageDiagnostics() });
  } catch (err) {
    return NextResponse.json(
      { error: "Couldn't clear the broadcast. Check your Vercel function logs for details." },
      { status: 500 }
    );
  }
}
