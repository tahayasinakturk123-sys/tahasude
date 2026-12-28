import React, { useEffect, useState } from 'react';
import { computeTimeTogether, pad2 } from '../lib/dateUtils';

interface TimeTogetherCounterProps {
  startIso: string;
}

export const TimeTogetherCounter: React.FC<TimeTogetherCounterProps> = React.memo(({ startIso }) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const timeTogether = computeTimeTogether(startIso);

  return (
    <>
      <div className="text-sm font-semibold tabular-nums text-stone-800 dark:text-stone-100">
        {timeTogether.isFuture
          ? `${timeTogether.days} gün `
          : `${timeTogether.years > 0 ? `${timeTogether.years} yıl ` : ''}${timeTogether.months > 0 ? `${timeTogether.months} ay ` : ''}${timeTogether.days} gün `}
        <span className="font-mono text-xs font-semibold text-blush-500 dark:text-blush-300">
          {pad2(timeTogether.hours)}:{pad2(timeTogether.minutes)}:{pad2(timeTogether.seconds)}
        </span>
      </div>
      <div className="text-[10px] text-stone-400 dark:text-stone-500">
        Toplam {timeTogether.totalDays} gün birlikte ♥
      </div>
    </>
  );
});

TimeTogetherCounter.displayName = 'TimeTogetherCounter';
