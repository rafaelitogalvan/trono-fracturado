import { useEffect, useState } from 'react';
import { useSettingsStore } from '../store/useSettingsStore';
import { deviceQuality, isMobileViewport } from './preferences';
import type { GraphicsQuality } from './preferences';

export function useIsMobileViewport(): boolean {
  const [mobile, setMobile] = useState<boolean>(() => isMobileViewport());
  useEffect(() => {
    const sync = (): void => setMobile(isMobileViewport());
    sync();
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);
  return mobile;
}

export function useGraphicsQuality(): GraphicsQuality {
  const preset = useSettingsStore((state) => state.graphics);
  const mobile = useIsMobileViewport();
  return deviceQuality(preset, mobile);
}
