"use client";

import { useRef, useState } from "react";

import { getDemoPlayback } from "../../lib/api/playback";
import { resolveCatalogImage } from "../../lib/catalog-image";
import { Dialog } from "../ui/Dialog";
import { PlaybackVideo } from "./PlaybackVideo";

export function PlayDemo({ id, name, featured = false, thumbnailUrl }: {
  id: string; name: string; featured?: boolean; thumbnailUrl?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return <>
    <button className={`button ${featured ? "button-primary featured-play" : "button-secondary"}`}
      type="button" ref={trigger} onClick={() => setOpen(true)} aria-label={`Play demo: ${name}`}>
      <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
        <path d="M7 4.8v10.4L15 10 7 4.8Z" fill="currentColor" />
      </svg>
      {!featured && "Play demo"}
    </button>
    {open && <Dialog className="demo-dialog" title={name} onClose={() => {
      setOpen(false);
      trigger.current?.focus();
    }}>
      <div className="demo-player"><PlaybackVideo label={`${name} video`} load={(signal) => getDemoPlayback(id, signal)}
        poster={resolveCatalogImage(thumbnailUrl) ?? undefined} /></div>
    </Dialog>}
  </>;
}
