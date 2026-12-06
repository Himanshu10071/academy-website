"use client";

import { useCallback, useEffect, useRef, useState, type VideoHTMLAttributes } from "react";

import { PlayerIcon } from "./PlayerIcon";
import { useVideoPresentation } from "./use-video-presentation";
import "./video-player.css";

type MediaEvents = Pick<VideoHTMLAttributes<HTMLVideoElement>,
  "onError" | "onLoadedMetadata" | "onPlay" | "onPause" | "onTimeUpdate">;
type Range = { end: number; start: number };

const speeds = [0.5, 1, 1.5, 2];

function mediaTime(seconds: number) {
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = String(whole % 60).padStart(2, "0");
  if (mins < 60) return `${mins}:${secs}`;
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}:${secs}`;
}

export function VideoPlayer({ src, label, events, poster }: { src: string; label: string; events: MediaEvents; poster?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number>(undefined);
  const overControls = useRef(false);
  const preferences = useRef({ volume: 1, muted: false, speed: 1 });
  const [paused, setPaused] = useState(true);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [buffered, setBuffered] = useState<Range[]>([]);
  const [sound, setSound] = useState({ volume: 1, muted: false });
  const [speed, setSpeed] = useState(1);
  const [volumeLocked, setVolumeLocked] = useState(false);
  const [playError, setPlayError] = useState("");
  const [hidden, setHidden] = useState(false);
  const presentation = useVideoPresentation(video, frame, src);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  function revealControls() {
    window.clearTimeout(hideTimer.current);
    setHidden(false);
    const element = video.current;
    if (element && !element.paused && !element.ended && !element.error && !overControls.current) {
      hideTimer.current = window.setTimeout(() => setHidden(true), 2800);
    }
  }

  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    video.current = element;
    if (!element) return;
    const settings = preferences.current;
    element.volume = settings.volume;
    element.muted = settings.muted;
    element.playbackRate = settings.speed;
  }, []);

  function readTimeline(element: HTMLVideoElement) {
    setDuration(Number.isFinite(element.duration) ? element.duration : 0);
    const ranges = element.buffered;
    setBuffered(Array.from({ length: ranges.length }, (_, i) => ({ start: ranges.start(i), end: ranges.end(i) })));
  }

  async function togglePlayback() {
    const element = video.current;
    if (!element) return;
    setPlayError("");
    if (!element.paused && !element.ended) {
      element.pause();
      return;
    }
    try {
      await element.play();
    } catch (error) {
      if (video.current === element && !element.error && !(error instanceof DOMException && error.name === "AbortError")) {
        setPlayError("Playback couldn’t start. Try pressing play again.");
      }
    }
  }

  function changeVolume(volume: number) {
    const element = video.current;
    if (!element) return;
    element.volume = volume;
    setVolumeLocked(Math.abs(element.volume - volume) > .01);
    element.muted = volume === 0;
  }

  function toggleMute() {
    const element = video.current;
    if (!element) return;
    if (!element.volume) element.volume = 1;
    element.muted = !silent;
  }

  const silent = sound.muted || sound.volume === 0;
  const elapsed = Math.min(position, duration);
  const progress = duration ? elapsed / duration * 100 : 0;
  const playLabel = paused ? "Play" : "Pause";

  return <>
    <div className="academy-player" ref={frame} role="group" aria-label={label}
      data-paused={paused} data-controls-hidden={hidden && !paused}
      onPointerMove={revealControls} onPointerDown={revealControls} onFocusCapture={revealControls}>
      <div className="player-stage">
        <video className="playback-video" ref={attachVideo} key={src} src={src} poster={poster}
          aria-label={label} playsInline preload="metadata" {...events}
          onLoadStart={() => { setDuration(0); setBuffered([]); setPosition(0); setPaused(true); setPlayError(""); revealControls(); }}
          onLoadedMetadata={(event) => {
            events.onLoadedMetadata?.(event);
            readTimeline(event.currentTarget);
            setPosition(event.currentTarget.currentTime);
          }}
          onDurationChange={(event) => readTimeline(event.currentTarget)}
          onProgress={(event) => readTimeline(event.currentTarget)}
          onTimeUpdate={(event) => {
            events.onTimeUpdate?.(event);
            setPosition(event.currentTarget.currentTime);
          }}
          onPlay={(event) => { events.onPlay?.(event); setPaused(false); revealControls(); }}
          onPause={(event) => { events.onPause?.(event); setPaused(true); revealControls(); }}
          onEnded={() => { setPaused(true); revealControls(); }}
          onError={(event) => { revealControls(); events.onError?.(event); }}
          onRateChange={(event) => {
            preferences.current.speed = event.currentTarget.playbackRate;
            setSpeed(event.currentTarget.playbackRate);
          }}
          onVolumeChange={(event) => {
            const { muted, volume } = event.currentTarget;
            Object.assign(preferences.current, { muted, volume });
            setSound({ muted, volume });
          }} />
        <button className="player-stage-button" type="button" tabIndex={-1} aria-label={`${playLabel} from video surface`} onClick={() => void togglePlayback()}>
          <span className="player-center-icon"><PlayerIcon name={paused ? "play" : "pause"} /></span>
        </button>
      </div>
      <div className="player-controls" onPointerEnter={(event) => {
        overControls.current = event.pointerType === "mouse";
        revealControls();
      }} onPointerLeave={() => {
        overControls.current = false;
        revealControls();
      }}>
        <div className="player-timeline">
          <div className="player-track" aria-hidden="true">
            {duration > 0 && buffered.map(({ start, end }) => <span className="player-buffered" key={start}
              style={{ left: `${start / duration * 100}%`, width: `${(end - start) / duration * 100}%` }} />)}
            <span className="player-elapsed" style={{ width: `${progress}%` }} />
          </div>
          <input className="player-seek" type="range" min={0} max={duration || 1} step={.01} value={elapsed}
            aria-label="Seek" aria-valuetext={`${mediaTime(elapsed)} of ${mediaTime(duration)}`} disabled={!duration}
            onChange={(event) => {
              const element = video.current;
              if (!element) return;
              element.currentTime = event.currentTarget.valueAsNumber;
              setPosition(element.currentTime);
            }} />
        </div>
        <div className="player-toolbar">
          <div className="player-start">
            <button className="player-icon-button player-play" type="button" aria-label={playLabel} title={playLabel} onClick={() => void togglePlayback()}>
              <span key={playLabel} className="player-play-icon"><PlayerIcon name={paused ? "play" : "pause"} /></span>
            </button>
            <span className="player-time">{mediaTime(elapsed)} <span aria-hidden="true">/</span> {mediaTime(duration)}</span>
          </div>
          <div className="player-settings">
            <div className="player-sound">
              <button className="player-icon-button" type="button" aria-label={silent ? "Unmute" : "Mute"}
                title={silent ? "Unmute" : "Mute"} onClick={toggleMute}><PlayerIcon name={silent ? "muted" : "volume"} /></button>
              <input className="player-volume" type="range" aria-label="Volume" min={0} max={1} step={.05}
                aria-valuetext={`${Math.round((silent ? 0 : sound.volume) * 100)}%`} value={silent ? 0 : sound.volume}
                disabled={volumeLocked} title={volumeLocked ? "Use your device volume controls" : "Volume"}
                onChange={(event) => changeVolume(event.currentTarget.valueAsNumber)} />
            </div>
            <select className="player-speed" value={speed} aria-label="Playback speed"
              onChange={(event) => { if (video.current) video.current.playbackRate = Number(event.currentTarget.value); }}>
              {speeds.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
            </select>
            {presentation.allowsPiP && <button className="player-icon-button" type="button"
              aria-label={presentation.pictureInPicture ? "Exit picture in picture" : "Picture in picture"}
              title={presentation.pictureInPicture ? "Exit picture in picture" : "Picture in picture"}
              onClick={() => void presentation.togglePictureInPicture()}><PlayerIcon name="pip" /></button>}
            {presentation.allowsFullscreen && <button className="player-icon-button" type="button"
              aria-label={presentation.fullscreen ? "Exit fullscreen" : "Fullscreen"}
              title={presentation.fullscreen ? "Exit fullscreen" : "Fullscreen"}
              onClick={() => void presentation.toggleFullscreen()}>
              <PlayerIcon name={presentation.fullscreen ? "exit-fullscreen" : "fullscreen"} />
            </button>}
          </div>
        </div>
      </div>
    </div>
    {playError && <p className="empty-state" role="alert">{playError}</p>}
    {presentation.error && <p className="empty-state" role="alert">{presentation.error}</p>}
  </>;
}
