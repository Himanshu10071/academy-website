export function Arrow({ direction = "right" }: { direction?: "right" | "left" | "down" }) {
  return <svg aria-hidden="true" className={`arrow arrow-${direction}`} viewBox="0 0 20 20" width="20" height="20" fill="none">
    <path d="M3.75 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
