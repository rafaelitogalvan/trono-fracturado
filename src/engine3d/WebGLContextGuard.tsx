import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

export function WebGLContextGuard({ onChange }: { onChange: (lost: boolean) => void }): null {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event: Event): void => {
      event.preventDefault();
      onChange(true);
    };
    const handleRestored = (): void => {
      onChange(false);
    };
    canvas.addEventListener('webglcontextlost', handleLost, false);
    canvas.addEventListener('webglcontextrestored', handleRestored, false);
    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost, false);
      canvas.removeEventListener('webglcontextrestored', handleRestored, false);
    };
  }, [gl, onChange]);

  return null;
}
