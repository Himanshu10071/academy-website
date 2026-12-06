"use client";

import type { PlaybackSource } from "@academy/shared";
import type { ReactNode } from "react";

import { usePlayback } from "../../hooks/use-playback";
import { VideoPlayer } from "./VideoPlayer";

export function PlaybackVideo<T extends PlaybackSource>({ label, load, layout, onRetry, poster }: {
  label: string;
  load: (signal: AbortSignal) => Promise<T>;
  layout?: (player: ReactNode, source?: T) => ReactNode;
  onRetry?: () => void;
  poster?: string;
}) {
  const { source, error, refreshing, videoEvents } = usePlayback(load);
  const player = <div className="playback-surface">
    {source && <VideoPlayer src={source.url} label={label} events={videoEvents} poster={poster} />}
    {!source && !error && <p role="status">Loading video…</p>}
    {refreshing && <p role="status">Refreshing the playback link…</p>}
    {error && <div className="empty-state">
      <p role="alert">{error}</p>
      {onRetry && <button className="button button-secondary" type="button" onClick={onRetry}>Try again</button>}
    </div>}
  </div>;
  return layout ? layout(player, source) : player;
}
