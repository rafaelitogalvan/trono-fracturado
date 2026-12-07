import type { JSX } from 'react';

const paths = {
  hint: 'M9 18h6m-5 4h4M9 15c0-2-3-3.2-3-7a6 6 0 1 1 12 0c0 3.8-3 5-3 7Z',
  undo: 'M8 7 3 12l5 5m-5-5h11a5 5 0 0 1 5 5v2',
  settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
  skip: 'm5 5 9 7-9 7zm13 0v14',
  close: 'm6 6 12 12M6 18 18 6',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  exit: 'M12 5H5v14h7m2-12 5 5-5 5m-5-5h10',
  repeat: 'M19 9a7 7 0 1 0 0 6m0-10v4h-4',
  flag: 'M5 22V4m0 0c5-5 9 5 14 0v9c-5 5-9-5-14 0',
} as const;

export function GameIcon({ name }: { name: keyof typeof paths }): JSX.Element {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
