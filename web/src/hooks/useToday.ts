import { useEffect, useState } from 'react';
import { todayISO } from '@shared/format';

/** Data de hoje (ISO local), atualizada automaticamente na virada do dia. */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = todayISO();
      setToday((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  return today;
}
