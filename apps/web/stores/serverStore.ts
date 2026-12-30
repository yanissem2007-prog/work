import { create } from 'zustand';

/** Free hosting sleeps when idle; past this delay the wait deserves an explanation. */
export const SLOW_AFTER_MS = 5_000;

interface ServerState {
  waking: boolean;
  /** Call when a request starts; the returned function marks it finished. */
  track: () => () => void;
}

export const useServerStore = create<ServerState>((set) => {
  let slow = 0;
  return {
    waking: false,
    track: () => {
      let counted = false;
      const timer = setTimeout(() => {
        counted = true;
        slow += 1;
        set({ waking: true });
      }, SLOW_AFTER_MS);
      return () => {
        clearTimeout(timer);
        if (!counted) return;
        counted = false;
        slow -= 1;
        if (slow === 0) set({ waking: false });
      };
    }
  };
});
