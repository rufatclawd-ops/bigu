"use client";

import { useEffect, useRef, useState } from "react";

export default function HlsPlayer({ src }) {
  const videoRef = useRef(null);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    if (!src) return;
    setErrored(false);
    const video = videoRef.current;
    let hls;

    async function setup() {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // Native HLS support (Safari, iOS)
        video.src = src;
        video.addEventListener("error", () => setErrored(true));
      } else {
        const { default: Hls } = await import("hls.js");
        if (Hls.isSupported()) {
          hls = new Hls({ enableWorker: true });
          hls.loadSource(src);
          hls.attachMedia(video);
          hls.on(Hls.Events.ERROR, (_evt, data) => {
            if (data.fatal) setErrored(true);
          });
        } else {
          setErrored(true);
        }
      }
    }

    setup();

    return () => {
      if (hls) hls.destroy();
    };
  }, [src]);

  if (!src) return null;

  if (errored) {
    return (
      <div className="offair">
        <div className="glyph">⚠</div>
        <div className="msg">Signal lost — stream unreachable</div>
      </div>
    );
  }

  return <video ref={videoRef} controls autoPlay playsInline />;
}
