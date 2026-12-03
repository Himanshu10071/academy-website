type Icon = "play" | "pause" | "volume" | "muted" | "fullscreen" | "exit-fullscreen" | "pip";

export function PlayerIcon({ name }: { name: Icon }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {name === "play" && <path d="M8 5.5v13l11-6.5L8 5.5Z" fill="currentColor" stroke="none" />}
    {name === "pause" && <path d="M8.5 6v12m7-12v12" strokeWidth="3.2" />}
    {(name === "volume" || name === "muted") && <path d="M3.5 9h4l5-4v14l-5-4h-4z" />}
    {name === "volume" && <path d="M16.2 9a4.3 4.3 0 0 1 0 6m2.6-8.5a7.8 7.8 0 0 1 0 11" />}
    {name === "muted" && <path d="m16.5 9.5 5 5m0-5-5 5" />}
    {name === "fullscreen" && <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />}
    {name === "exit-fullscreen" && <path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5" />}
    {name === "pip" && <><rect x="3" y="4.5" width="18" height="15" rx="2" /><path d="M12 11h6v5h-6z" fill="currentColor" stroke="none" /></>}
  </svg>;
}
