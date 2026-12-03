import * as THREE from 'three';
import { createQueenSpellArt } from './queen-spell-art.js?v=w19';

const sluiceGlass = ['#702544','#ffbd56','#fa654c','#fff0bd'];
const queenGlass = ['#4c215e','#ffc575','#9c4a9e','#fff2ce'];
const echoGlass = ['#53284e','#f9a1c0','#b64076','#ffefd2'];

// A strip follows exactly the clipped segment used by the simulation. Its
// border and travelling notches remain readable on both water and ivory tile.
const vertexShader = `
varying vec2 coord;
void main() {
  coord = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const fragmentShader = `
varying vec2 coord;
uniform float span;
uniform float progress;
uniform float flash;
uniform float relocked;
uniform vec3 darkInk;
uniform vec3 amber;
uniform vec3 coral;
uniform vec3 ivory;
void main() {
  float side = abs(coord.x * 2.0 - 1.0);
  float distanceAlong = (1.0 - coord.y) * span;
  float inset = min(distanceAlong, span - distanceAlong);
  float notch = abs(fract(distanceAlong / .70 + abs(coord.x - .5) * .8 - progress * 1.5) - .5);
  // The returning wing has a paired notch on its newly locked trajectory.
  if (relocked > .5) {
    float echo = abs(fract(distanceAlong / .70 + abs(coord.x - .5) * .8 - progress * 1.5 - .26) - .5);
    notch = min(notch, echo);
  }
  float outline = smoothstep(.60, .76, side) * (1.0 - smoothstep(.87, .98, side));
  float cuts = (1.0 - smoothstep(.07, .15, notch)) * (1.0 - smoothstep(.46, .70, side));
  float focus = (1.0 - smoothstep(.035, .10, abs(inset - .12))) * (1.0 - side);
  vec3 warning = mix(darkInk, coral, .32 + progress * .30);
  warning = mix(warning, amber, outline);
  warning = mix(warning, ivory, max(cuts * (.62 + progress * .30), focus));
  float filament = (1.0 - smoothstep(.12, .43, side));
  vec3 beam = mix(coral, amber, 1.0 - side);
  beam = mix(beam, ivory, filament);
  if (relocked > .5) warning = mix(warning, amber, .21);
  float opacity = mix(.71 + outline * .25, .98 - .42 * progress, flash);
  gl_FragColor = vec4(mix(warning, beam, flash), opacity * (1.0 - smoothstep(.93, 1.0, side)));
  #include <colorspace_fragment>
}
`;

// The metal foot, ferrule and faceted glass lens share one mobile draw call.
function sluiceLensGeometry() {
  const profile = [
    [.02, 0, '#435751'], [.39, .03, '#514b4a'], [.39, .11, '#bc8a57'],
    [.29, .16, '#ddbb7e'], [.21, .18, '#596a64'], [.22, .3, '#736956'],
    [.33, .33, '#c79665'], [.32, .4, '#e9bf75'], [.21, .42, '#893f55'],
    [.25, .57, '#ec7970'], [.12, .73, '#ffbc6e'], [.009, .81, '#fff1b2'],
  ];
  const facets = 8, positions = [], colors = [];
  const ink = new THREE.Color();
  function point(ring, side) {
    const [radius, height] = profile[ring], angle = Math.PI * 2 * side / facets;
    return [Math.sin(angle) * radius, height, Math.cos(angle) * radius];
  }
  for (let ring = 1; ring < profile.length; ring++) {
    for (let side = 0; side < facets; side++) {
      const a = point(ring - 1, side), b = point(ring - 1, side + 1);
      const c = point(ring, side), d = point(ring, side + 1);
      positions.push(...a, ...b, ...c, ...b, ...d, ...c);
      ink.set(profile[ring][2]).multiplyScalar(ring < 8 || side % 3 ? 1 : .69);
      for (let i = 0; i < 6; i++) colors.push(ink.r, ink.g, ink.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createCorridorRays(parent) {
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const lens = new THREE.InstancedMesh(sluiceLensGeometry(), new THREE.MeshLambertMaterial({
    vertexColors: true, emissive: '#61331b', emissiveIntensity: .28, toneMapped: false,
  }), 2);
  lens.name = 'sluice_prism_emitters';
  lens.frustumCulled = false;
  lens.count = 0;
  const lamp = new THREE.Object3D();
  parent.add(lens);
  const slots = Array.from({ length: 2 }, () => {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        span: { value: 1 }, progress: { value: 0 }, flash: { value: 0 }, relocked: { value: 0 },
        darkInk: { value: new THREE.Color('#702544') }, amber: { value: new THREE.Color('#ffbd56') },
        coral: { value: new THREE.Color('#fa654c') }, ivory: { value: new THREE.Color('#fff0bd') },
      },
    });
    const mesh = new THREE.Mesh(quad, material);
    mesh.name = 'locked_prismatic_beam';
    mesh.renderOrder = 2;
    mesh.visible = false;
    parent.add(mesh);
    return mesh;
  });

  let queenSpell;
  function update(rays, queen, time=0) {
    if (!queenSpell && queen && rays.some(ray => ray.ownerId === queen.id)) queenSpell=createQueenSpellArt(parent);
    queenSpell?.update(rays,queen,time);
    let lit = 0;
    for (const ray of rays) {
      if (ray.ownerId != null || lit >= slots.length) continue;
      const progress = 1 - ray.remaining / ray.duration;
      lamp.position.set(ray.fromX, 0, ray.fromY);
      lamp.scale.setScalar(ray.phase === 'flash' ? 1.08 : .72 + .28 * Math.min(1, progress * 5));
      lamp.updateMatrix();
      lens.setMatrixAt(lit++, lamp.matrix);
    }
    lens.count = lit;
    lens.visible = lit > 0;
    if (lit) lens.instanceMatrix.needsUpdate = true;
    slots.forEach((mesh, i) => {
      const ray = rays[i];
      mesh.visible = Boolean(ray);
      if (!ray) return;
      const dx = ray.toX - ray.fromX, dz = ray.toY - ray.fromY;
      const length = Math.hypot(dx, dz);
      mesh.position.set((ray.fromX + ray.toX) / 2, .057 + i * .004, (ray.fromY + ray.toY) / 2);
      mesh.rotation.y = Math.atan2(dx, dz);
      mesh.scale.set(ray.radius * 2, 1, length);
      const u = mesh.material.uniforms;
      const palette=ray.ownerId == null ? sluiceGlass : ray.relocked ? echoGlass : queenGlass;
      if (mesh.userData.palette !== palette) {
        [u.darkInk,u.amber,u.coral,u.ivory].forEach((uniform,index) => uniform.value.set(palette[index]));
        mesh.userData.palette=palette;
      }
      u.span.value = length;
      u.progress.value = 1 - ray.remaining / ray.duration;
      u.flash.value = Number(ray.phase === 'flash');
      u.relocked.value = Number(Boolean(ray.relocked));
    });
  }
  function dispose() {
    queenSpell?.dispose();
    lens.removeFromParent();
    lens.dispose();
    lens.geometry.dispose();
    lens.material.dispose();
    for (const mesh of slots) {
      mesh.removeFromParent();
      mesh.material.dispose();
    }
    quad.dispose();
  }
  return { update, dispose };
}
