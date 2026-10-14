import { useEffect, useState } from 'react';

/** The current time, refreshed every `interval` milliseconds (the line that marks "now" moves with it). */
export function useNow(interval = 60_000, clock: () => Date = () => new Date()): Date {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(clock());
    }, interval);
    return () => {
      clearInterval(timer);
    };
  }, [interval, clock]);
  return now;
}
