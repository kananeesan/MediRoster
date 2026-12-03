import { useSyncExternalStore } from "react";

// Match the app's phone breakpoint. Render only one set of interactive
// controls, and keep table markup for larger screens and printing.
const query = "screen and (max-width: 640px)";
function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useCompactLayout() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function DutyTime({ start, end }: { start: string; end: string }) {
  return (
    <div className="duty-time">
      {start} – {end}
      {end < start && <small>Next day</small>}
    </div>
  );
}
