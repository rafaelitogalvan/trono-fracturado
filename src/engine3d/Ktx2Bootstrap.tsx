import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { prepareKtx2 } from './models/ktx2Support';

export function Ktx2Bootstrap(): null {
  const gl = useThree((state) => state.gl);
  useLayoutEffect(() => {
    prepareKtx2(gl);
  }, [gl]);
  return null;
}
