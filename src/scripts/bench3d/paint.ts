// What the robots are painted with. A new colour goes on from the bench up, as if it were dipped: every coat keeps the last
// one above the line until the line has passed.
import { Color, MeshBasicMaterial, MeshStandardMaterial, Vector2 } from 'three';
import scratches from '../../assets/bench/scratches.webp?url';
import { COLOURS } from './colours';
import { tone } from './make';
import { surface } from './room';

interface Coat { c: Color; rough: number; metal: number }
const coat = (name: string, rough: number, metal: number): Coat => ({ c: tone(name), rough, metal });

/** Each of Cael's colours: its shells, how dull and how metal they are; then its joints. */
const ways = (): [Coat, Coat][] => {
  const dark = coat('--b3-dark', 0.4, 0.6);
  const sort: Record<(typeof COLOURS)[number][0], [number, number]> = { White: [0.4, 0], Silver: [0.34, 0.92], Black: [0.36, 0.7], 'Mat blue': [0.38, 0], Sage: [0.44, 0], Sand: [0.44, 0], Clay: [0.42, 0], Bronze: [0.32, 0.92] };
  return COLOURS.map(([name, token]) => [coat(token, ...sort[name]), name === 'White' ? coat('--b3-grey', 0.5, 0.25) : dark]);
};
/** A robot's surfaces, by the number its points carry (models.ts, bone()): the first two are its colour. */
export const COATS = ['shell', 'dark', 'steel', 'rubber', 'glass'] as const;
export interface Coated {
  /** All of them in one, so a bone is one draw. */
  body: MeshStandardMaterial;
  light: MeshBasicMaterial;
}
export interface Paints {
  arm: Coated;
  cael: Coated;
  /** Another colour for Cael; at once, or going up. */
  to(way: number, now: boolean): void;
  /** True while the line is still on its way. */
  tick(dt: number): boolean;
}
const TOP = 9.6;
/** Years of use, from the photograph of scratches laid on from whichever side a part faces: fine marks, and, from the same
 * picture seen far off, where it has been handled. No part has a flat picture of itself, so its own place is asked. */
const WORN = `vec3 facing = abs(vOut);
vec2 at = facing.z > max(facing.x, facing.y) ? vIn.xy : facing.x > facing.y ? vIn.zy : vIn.xz;
float fine = log2(max(1.0, length(fwidth(vIn)) * 1024.0 * 0.42));
float hurt = smoothstep(0.05, 0.5, textureLod(marks, at * 0.42 + 0.13, fine).g);
float soil = clamp(textureLod(marks, at * 0.11 + 0.4, 5.5).g * 12.0, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb * (0.94 + 0.08 * soil), vec3(0.34), hurt * 0.4);`;
export function paints(first: number): Paints {
  const all = ways();
  const line = { value: TOP };
  const marks = { value: surface(scratches, false) };
  const fixed = [coat('--b3-steel', 0.25, 1), coat('--b3-rubber', 0.8, 0), coat('--b3-glass', 0.08, 0)];
  /** How bright, dull and metal each coat is, and was before the dip: seen from the shader. */
  const robot = (first: number): { m: MeshStandardMaterial; wear(way: number): void } => {
    const u = { tint: { value: COATS.map(() => new Color()) }, sort: { value: COATS.map(() => new Vector2()) }, tint0: { value: COATS.map(() => new Color()) }, sort0: { value: COATS.map(() => new Vector2()) } };
    const wear = (way: number): void => {
      const now = [...all[way]!, ...fixed];
      now.forEach((c, i) => {
        u.tint0.value[i]!.copy(u.tint.value[i]!);
        u.sort0.value[i]!.copy(u.sort.value[i]!);
        u.tint.value[i]!.copy(c.c);
        u.sort.value[i]!.set(c.rough, c.metal);
      });
    };
    wear(first);
    const m = new MeshStandardMaterial();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { line, marks });
      const both = 'varying float vShut;\nvarying float vTall;\nvarying vec3 vIn;\nvarying vec3 vOut;\nvarying vec3 vTint;\nvarying vec3 vTint0;\nvarying vec4 vSort;';
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float shut;\nattribute float coat;\nuniform vec3 tint[${COATS.length}];\nuniform vec3 tint0[${COATS.length}];\nuniform vec2 sort[${COATS.length}];\nuniform vec2 sort0[${COATS.length}];\n${both}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nint k = int(coat + 0.5);\nvTint = tint[k];\nvTint0 = tint0[k];\nvSort = vec4(sort[k], sort0[k]);\nvShut = shut;\nvIn = position;\nvOut = normal;\nvTall = (modelMatrix * vec4(position, 1.0)).y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float line;\nuniform sampler2D marks;\n${both}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat over = smoothstep(line - 0.02, line + 0.02, vTall);\ndiffuseColor.rgb = mix(vTint, vTint0, over);\n' + WORN)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(vSort.x, vSort.z, over) + hurt * 0.4 + (soil - 0.5) * 0.16, 0.05, 1.0);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vSort.y, vSort.w, over);')
        // How shut in a place is, worked out when the part was made: less light gets there.
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vShut;\nreflectedLight.indirectSpecular *= vShut * vShut;\nreflectedLight.directDiffuse *= mix(1.0, vShut, 0.6);\nreflectedLight.directSpecular *= vShut;');
    };
    m.customProgramCacheKey = () => 'robot';
    return { m, wear };
  };
  // The arm is white, whatever Cael is.
  const [arm, cael] = [robot(0), robot(first)];
  const light = new MeshBasicMaterial({ color: tone('--b3-glow') });
  return {
    arm: { body: arm.m, light },
    cael: { body: cael.m, light },
    to(way, at) {
      cael.wear(way);
      line.value = at ? TOP : -0.1;
    },
    tick(dt) {
      if (line.value >= TOP) return false;
      line.value = Math.min(TOP, line.value + dt * (3.2 + line.value * 0.9));
      return true;
    },
  };
}
