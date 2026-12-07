import { useEffect } from 'react';
import { applyUiScale, useSettingsStore } from '../store/useSettingsStore';

export function ThemeSetter(): null {
  const uiScale = useSettingsStore((state) => state.uiScale);
  const graphics = useSettingsStore((state) => state.graphics);

  useEffect(() => {
    applyUiScale(uiScale);
  }, [uiScale]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.graphics = graphics;
  }, [graphics]);

  return null;
}
