import { getConfig } from "@/lib/store";
import HlsPlayer from "@/components/HlsPlayer";

export const dynamic = "force-dynamic";

const BAR_COLORS = [
  "var(--bar-white)",
  "var(--bar-yellow)",
  "var(--bar-cyan)",
  "var(--bar-green)",
  "var(--bar-magenta)",
  "var(--bar-red)",
  "var(--bar-blue)",
  "var(--bar-black)",
];

export default async function HomePage() {
  const config = await getConfig();
  const live = !!config.url;

  return (
    <div className="crt-frame">
      <div className="barstrip">
        {BAR_COLORS.map((c, i) => (
          <span key={i} style={{ background: c }} />
        ))}
      </div>

      <div className="topbar">
        <div className="brand">
          CH·01 <small>single-channel broadcast</small>
        </div>
        <div className="status-pill">
          <span className={`dot ${live ? "live" : ""}`} />
          {live ? "On Air" : "Off Air"}
        </div>
      </div>

      <main className="main">
        <div className="monitor">
          <div className="screen">
            {live ? (
              <HlsPlayer src={config.url} />
            ) : (
              <div className="offair">
                <div className="glyph">NO SIGNAL</div>
                <div className="msg">Broadcast not yet licensed for this channel</div>
              </div>
            )}
          </div>
          <div className="readout">
            <span>SRC {live ? "HLS · M3U8" : "—"}</span>
            <span>{config.updatedAt ? new Date(config.updatedAt).toISOString() : "—"}</span>
          </div>
        </div>
      </main>

      <div className="footer">
        <a href="/admin">Admin</a>
      </div>
    </div>
  );
}
