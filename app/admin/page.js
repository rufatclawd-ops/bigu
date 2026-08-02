"use client";

import { useEffect, useState } from "react";

export default function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [streamUrl, setStreamUrl] = useState("");
  const [current, setCurrent] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);

  // Response bodies are usually JSON, but a crashed serverless function or a
  // platform-level error page comes back as HTML — parsing that as JSON
  // throws, which used to leave buttons stuck on "Saving…" forever. This
  // always resolves to *something* so callers can show a real message.
  async function safeJson(res) {
    try {
      return await res.json();
    } catch {
      return {
        error: `Server returned an unexpected response (status ${res.status}). Check your Vercel function logs.`,
      };
    }
  }

  async function loadStatus() {
    try {
      const res = await fetch("/api/admin/stream");
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const data = await safeJson(res);
      if (!res.ok) {
        setAuthed(false);
        setNotice({ type: "error", text: data.error || "Could not load status." });
        return;
      }
      setAuthed(true);
      setCurrent(data);
      setStreamUrl(data.url || "");
    } catch (err) {
      setAuthed(false);
      setNotice({ type: "error", text: "Could not reach the server. Check your connection and try again." });
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        setLoginError(data.error || "Login failed.");
        return;
      }
      setPassword("");
      await loadStatus();
    } catch (err) {
      setLoginError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // ignore — we're logging out client-side regardless
    } finally {
      setAuthed(false);
      setCurrent(null);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: streamUrl.trim() }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not save." });
        return;
      }
      setCurrent(data);
      setNotice({ type: "ok", text: "Broadcast is live. The public page is now streaming this URL." });
    } catch (err) {
      setNotice({ type: "error", text: "Could not reach the server. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/stream", { method: "DELETE" });
      const data = await safeJson(res);
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not stop broadcast." });
        return;
      }
      setCurrent(data);
      setStreamUrl("");
      setNotice({ type: "warn", text: "Broadcast stopped. The public page now shows No Signal." });
    } catch (err) {
      setNotice({ type: "error", text: "Could not reach the server. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  if (checking) {
    return (
      <div className="crt-frame">
        <main className="main">
          <div className="admin-wrap">
            <div className="panel">
              <p className="sub">Checking session…</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="crt-frame">
        <main className="main">
          <div className="admin-wrap">
            <div className="panel">
              <h1>Admin Access</h1>
              <p className="sub">CH·01 — control room</p>
              {loginError && <div className="notice error">{loginError}</div>}
              <form onSubmit={handleLogin}>
                <div className="field">
                  <label htmlFor="password">Password</label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoFocus
                    required
                  />
                </div>
                <button className="btn btn-primary" type="submit" disabled={loggingIn}>
                  {loggingIn ? "Checking…" : "Enter"}
                </button>
              </form>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="crt-frame">
      <main className="main">
        <div className="admin-wrap">
          <div className="panel">
            <h1>Control Room</h1>
            <p className="sub">
              CH·01 — status: {current?.url ? "On Air" : "Off Air"}
              {current?.backend ? ` · storage: ${current.backend}` : ""}
              {current?.backend === "vercel-blob" ? ` (auth: ${current.authMode})` : ""}
            </p>

            {notice && <div className={`notice ${notice.type}`}>{notice.text}</div>}

            <form onSubmit={handleSave}>
              <div className="field">
                <label htmlFor="streamUrl">Broadcast M3U / M3U8 URL</label>
                <input
                  id="streamUrl"
                  type="url"
                  placeholder="https://example.com/channel.m3u8"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  required
                />
                {current?.url && (
                  <div className="current-url">Currently live: {current.url}</div>
                )}
              </div>
              <div className="row">
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Go Live"}
                </button>
                <button
                  className="btn btn-danger"
                  type="button"
                  onClick={handleClear}
                  disabled={saving || !current?.url}
                >
                  Stop Broadcast
                </button>
              </div>
            </form>

            <div style={{ marginTop: 24 }}>
              <button className="btn btn-ghost" type="button" onClick={handleLogout}>
                Log Out
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
