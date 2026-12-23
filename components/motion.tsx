'use client';
import { useEffect } from 'react';

let started = false;
/** Starts the moving parts of the front page once it is on screen. */
export default function Motion() {
  useEffect(() => { if (started) return; started = true; import('@/lib/site').then(m => m.start()); }, []);
  return null;
}
