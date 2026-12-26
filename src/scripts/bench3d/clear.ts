// What one sees through: glass and film. Seen square on there is next to nothing of it; along its edge it closes up, and
// where it shines it is all there. That is what gives it a shape.
import { DoubleSide, MeshStandardMaterial } from 'three';

/** rim: how much of it there is where it turns away from the eye. */
export function rimmed(more: ConstructorParameters<typeof MeshStandardMaterial>[0], rim: number, soft = 2.4): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ transparent: true, depthWrite: false, metalness: 0, ...more });
  const two = m.side === DoubleSide;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float away = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), ${soft.toFixed(2)});
vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular * ${two ? '0.6' : '1.0'};
diffuseColor.a = clamp(max(diffuseColor.a, away * ${rim.toFixed(3)}) + dot(shine, vec3(0.6)), 0.0, 1.0);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `rim ${rim} ${soft} ${two}`;
  return m;
}
