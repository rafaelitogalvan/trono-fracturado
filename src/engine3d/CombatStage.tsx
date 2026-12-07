import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import { combatDirector } from '../animation/CombatDirector';
import { EffectsPool } from '../animation/effects/EffectsPool';

export function CombatStage(): JSX.Element {
  const effects = useMemo(() => new EffectsPool(), []);

  useEffect(() => {
    combatDirector.attach(effects);
    return () => {
      combatDirector.detach();
    };
  }, [effects]);

  useEffect(() => {
    return () => {
      effects.dispose();
    };
  }, [effects]);

  useFrame((_, delta) => {
    combatDirector.update(delta);
  }, -1);

  return <primitive object={effects.group} />;
}
