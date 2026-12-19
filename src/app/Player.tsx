"use client";
import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  PictureInPicture2,
  Monitor,
  SkipForward,
  SkipBack,
  VideoOff,
  LoaderCircle,
} from "lucide-react";
import type { Show } from "@/catalog";
import { api, useApp, Data } from "./ui";
import type Hls from "hls.js";
const clock = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
export default function Player({
  a,
  ep,
  eps,
  sources,
}: {
  a: Show;
  ep: number;
  eps: Data[];
  sources: Data[];
}) {
  const { rows, me } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const hls = useRef<Hls | null>(null);
  const [levels, qualities] = useState<number[]>([]);
  const [server, pick] = useState(0);
  const [retry, bump] = useState(0);
  const [playing, play] = useState(false);
  const [loading, load] = useState(true);
  const [failed, fail] = useState(false);
  const [time, seek] = useState(0);
  const [duration, len] = useState(0);
  const [auto, next] = useState(true);
  const [wide, size] = useState(false);
  const [muted, mute] = useState(false);
  const [speed, rate] = useState(1);
  const [cc, subs] = useState(false);
  const last = useRef(0);
  const source = sources[server];
  const resume =
    rows.find((r) => r.kind === "history" && r.anime === a.id && r.ep === ep)
      ?.seconds || 0;
  const index = eps.findIndex((e) => e.number === ep);
  const link = "#watch/" + a.id + "/";
  const change = (d: number) => {
    if (index >= 0 && eps[index + d])
      location.hash = link + eps[index + d].number;
  };
  function toggle() {
    const v = video.current;
    if (v) v.paused ? v.play().catch(() => fail(true)) : v.pause();
  }
  function save() {
    const v = video.current;
    if (!me || !v || !v.currentTime) return;
    last.current = Date.now();
    api("library", {
      kind: "history",
      id: a.id,
      ep,
      seconds: Math.floor(v.currentTime),
    }).catch(() => {});
  }
  useEffect(() => {
    const v = video.current;
    if (!v || !source) return;
    let active = true;
    fail(false);
    load(true);
    qualities([]);
    subs(false);
    const url = source.url;
    if (
      /\.m3u8(\?|$)/i.test(url) &&
      !v.canPlayType("application/vnd.apple.mpegurl")
    ) {
      import("hls.js").then(({ default: H }) => {
        if (!active) return;
        if (!H.isSupported()) return fail(true);
        const player = (hls.current = new H());
        player.on(H.Events.MANIFEST_PARSED, () =>
          qualities(player.levels.map((l) => l.height)),
        );
        player.on(H.Events.ERROR, (_, d) => {
          if (d.fatal) fail(true);
        });
        player.loadSource(url);
        player.attachMedia(v);
      });
    } else v.src = url;
    const key = (e: KeyboardEvent) => {
      if (
        ["INPUT", "BUTTON", "SELECT", "TEXTAREA"].includes(
          (e.target as HTMLElement).tagName,
        )
      )
        return;
      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          toggle();
          break;
        case "ArrowRight":
          v.currentTime += 10;
          break;
        case "ArrowLeft":
          v.currentTime = Math.max(0, v.currentTime - 10);
          break;
        case "m":
          v.muted = !v.muted;
          break;
        case "f":
          box.current?.requestFullscreen();
          break;
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      active = false;
      hls.current?.destroy();
      hls.current = null;
      window.removeEventListener("keydown", key);
    };
  }, [source, retry]);
  return (
    <>
      <a href={"#anime/" + a.id} className="active">
        {a.title}
      </a>
      <h1>
        Episode {ep} {eps[index]?.title && "· " + eps[index].title}
      </h1>
      <div className={"video " + (wide ? "theater" : "")} ref={box}>
        {!source ? (
          <div>
            <VideoOff className="center" />
            <b>Episode unavailable</b>
            <p>No authorized stream is available for this episode.</p>
          </div>
        ) : (
          <>
            <video
              crossOrigin="anonymous"
              playsInline
              ref={video}
              onError={() => fail(true)}
              onClick={toggle}
              onWaiting={() => load(true)}
              onCanPlay={() => load(false)}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                len(v.duration);
                v.playbackRate = speed;
                if ((time || resume) < v.duration - 5)
                  v.currentTime = time || resume;
                v.play().catch(() => load(false));
              }}
              onVolumeChange={(e) => mute(e.currentTarget.muted)}
              onPlaying={() => {
                load(false);
                play(true);
              }}
              onPause={() => {
                play(false);
                save();
              }}
              onTimeUpdate={(e) => {
                seek(e.currentTarget.currentTime);
                if (Date.now() - last.current > 15000) save();
              }}
              onEnded={() => {
                save();
                if (auto) change(1);
              }}
            >
              {source.sub && (
                <track
                  kind="subtitles"
                  src={source.sub}
                  label={source.language || "Subtitles"}
                />
              )}
            </video>
            {failed ? (
              <div className="relative panel">
                Stream failed or expired.{" "}
                <button className="pill" onClick={() => bump(retry + 1)}>
                  Retry
                </button>
              </div>
            ) : loading ? (
              <LoaderCircle className="relative animate-spin" />
            ) : (
              !playing && (
                <button className="btn primary relative" onClick={toggle}>
                  <Play />
                  Play
                </button>
              )
            )}
            <div className="videoControls">
              <input
                aria-label="Timeline"
                className="w-full"
                type="range"
                min="0"
                max={duration || 0}
                value={time}
                onChange={(e) =>
                  (video.current!.currentTime = Number(e.target.value))
                }
              />
              <div className="spread">
                <button aria-label="Play or pause" onClick={toggle}>
                  {playing ? <Pause /> : <Play />}
                </button>
                <button
                  aria-label="Mute"
                  onClick={() => (video.current!.muted = !muted)}
                >
                  {muted ? <VolumeX /> : <Volume2 />}
                </button>
                <input
                  aria-label="Volume"
                  className="w-20"
                  type="range"
                  defaultValue={1}
                  step="0.05"
                  min="0"
                  max="1"
                  onChange={(e) =>
                    (video.current!.volume = Number(e.target.value))
                  }
                />
                <small>
                  {clock(time)} / {clock(duration)}
                </small>
                {source.sub && (
                  <button
                    className={cc ? "active" : ""}
                    onClick={() => {
                      video.current!.textTracks[0].mode = cc
                        ? "disabled"
                        : "showing";
                      subs(!cc);
                    }}
                  >
                    CC
                  </button>
                )}
                <button
                  aria-label="Picture in picture"
                  onClick={() => video.current?.requestPictureInPicture?.()}
                >
                  <PictureInPicture2 />
                </button>
                <button
                  aria-label="Fullscreen"
                  onClick={() =>
                    document.fullscreenElement
                      ? document.exitFullscreen()
                      : box.current?.requestFullscreen()
                  }
                >
                  <Maximize />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      <div className="tabs">
        <button disabled={index <= 0} onClick={() => change(-1)}>
          <SkipBack size={16} />
          Previous
        </button>
        <button
          disabled={index < 0 || index === eps.length - 1}
          onClick={() => change(1)}
        >
          Next
          <SkipForward size={16} />
        </button>
        {source && (
          <>
            <button onClick={() => size(!wide)}>
              <Monitor />
              Theater
            </button>
            <label className="check">
              <input
                type="checkbox"
                checked={auto}
                onChange={(e) => next(e.target.checked)}
              />
              Auto-next
            </label>
            <select
              aria-label="Server"
              value={server}
              onChange={(e) => pick(+e.target.value)}
            >
              {sources.map((s, i) => (
                <option key={i} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Speed"
              value={speed}
              onChange={(e) => {
                rate(+e.target.value);
                video.current!.playbackRate = +e.target.value;
              }}
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((x) => (
                <option key={x} value={x}>
                  {x}×
                </option>
              ))}
            </select>
            {levels.length > 1 && (
              <select
                aria-label="Quality"
                onChange={(e) => (hls.current!.currentLevel = +e.target.value)}
              >
                <option value="-1">Auto</option>
                {levels.map((x, i) => (
                  <option key={i} value={i}>
                    {x}p
                  </option>
                ))}
              </select>
            )}
            {["intro", "outro"].map(
              (k) =>
                source[k] &&
                time >= source[k][0] &&
                time < source[k][1] && (
                  <button
                    key={k}
                    onClick={() => (video.current!.currentTime = source[k][1])}
                  >
                    Skip {k}
                  </button>
                ),
            )}
          </>
        )}
      </div>
    </>
  );
}
