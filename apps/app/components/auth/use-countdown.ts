'use client';
import { useEffect, useState } from 'react';

/** Compte à rebours en secondes (renvoi du code possible après 60 s). */
export function useCountdown(initial: number) {
  const [left, setLeft] = useState(initial);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  const label = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return { left, label, restart: () => setLeft(initial) };
}
