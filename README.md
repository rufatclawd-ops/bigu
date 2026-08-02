# CH·01 — single-channel broadcast site

An empty broadcast site. The public page shows "No Signal" until you add a
stream URL from the password-protected `/admin` panel — meant for the point
once you've secured licensing for a feed and have a URL you're authorized
to stream.

## What's here

- `/` — public page. Plays the configured HLS (`.m3u8`) stream, or shows an
  off-air screen if nothing is set.
- `/admin` — password-gated control room to paste a stream URL ("Go Live")
  or clear it ("Stop Broadcast").
- Storage: the stream URL is saved in [Vercel Blob](https://vercel.com/docs/storage/vercel-blob)
  so it persists across visits and deploys. Falls back to a local JSON file
  for `npm run dev` if no Blob store is connected.

## Deploy to Vercel

1. Push this folder to a GitHub repo (or drag-and-drop deploy via the Vercel
   dashboard / `vercel` CLI).
2. Import the repo in Vercel.
3. In **Project → Settings → Environment Variables**, add:
   - `ADMIN_PASSWORD` — whatever password you'll use to log into `/admin`.
4. In **Project → Storage**, create a **Blob** store and connect it to this
   project. Vercel will automatically add `BLOB_READ_WRITE_TOKEN` for you —
   no extra config needed.
5. Deploy. Visit `/admin`, log in, paste your licensed stream's `.m3u8` URL,
   and hit **Go Live**.

## Local development

```bash
npm install
cp .env.example .env.local   # set ADMIN_PASSWORD at minimum
npm run dev
```

Without `BLOB_READ_WRITE_TOKEN` set locally, the stream URL is written to
`.data/config.json` instead — fine for testing, not for production.

## A note on content

This template ships empty on purpose — no stream is pre-configured. Only
add a URL for a broadcast you hold (or have paid for) the rights to
retransmit. Re-streaming someone else's channel without a license is
copyright infringement regardless of how the site is built.
