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

  async function loadStatus() {
    const res = await fetch("/api/admin/stream");
    if (res.status === 401) {
      setAuthed(false);
      setChecking(false);
      return;
    }
    const data = await res.json();
    setAuthed(true);
    setCurrent(data);
    setStreamUrl(data.url || "");
    setChecking(false);
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setLoggingIn(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setLoginError(data.error || "Login failed.");
      return;
    }
    setPassword("");
    await loadStatus();
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setCurrent(null);
  }

  async function handleSave(e) {
    e.preventDefault();
    setNotice(null);
    setSaving(true);
    const res = await fetch("/api/admin/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: streamUrl.trim() }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Could not save." });
      return;
    }
    setCurrent(data);
    setNotice({ type: "ok", text: "Broadcast is live. The public page is now streaming this URL." });
  }

  async function handleClear() {
    setNotice(null);
    setSaving(true);
    const res = await fetch("/api/admin/stream", { method: "DELETE" });
    const data = await res.json();
    setSaving(false);
    setCurrent(data);
    setStreamUrl("");
    setNotice({ type: "warn", text: "Broadcast stopped. The public page now shows No Signal." });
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
