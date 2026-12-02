import * as THREE from 'three';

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
uniform vec3 darkInk;
uniform vec3 amber;
uniform vec3 coral;
uniform vec3 ivory;
void main() {
  float side = abs(coord.x * 2.0 - 1.0);
  float distanceAlong = coord.y * span;
  float inset = min(distanceAlong, span - distanceAlong);
  float notch = abs(fract(distanceAlong / .70 + abs(coord.x - .5) * .8 - progress * 1.5) - .5);
  float outline = smoothstep(.60, .76, side) * (1.0 - smoothstep(.87, .98, side));
  float cuts = (1.0 - smoothstep(.07, .15, notch)) * (1.0 - smoothstep(.46, .70, side));
  float focus = (1.0 - smoothstep(.035, .10, abs(inset - .12))) * (1.0 - side);
  vec3 warning = mix(darkInk, coral, .32 + progress * .30);
  warning = mix(warning, amber, outline);
  warning = mix(warning, ivory, max(cuts * (.62 + progress * .30), focus));
  float filament = (1.0 - smoothstep(.12, .43, side));
  vec3 beam = mix(coral, amber, 1.0 - side);
  beam = mix(beam, ivory, filament);
  float opacity = mix(.71 + outline * .25, .98 - .42 * progress, flash);
  gl_FragColor = vec4(mix(warning, beam, flash), opacity * (1.0 - smoothstep(.93, 1.0, side)));
  #include <colorspace_fragment>
}
`;

export function createCorridorRays(parent) {
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const slots = Array.from({ length: 2 }, () => {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        span: { value: 1 }, progress: { value: 0 }, flash: { value: 0 },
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

  function update(rays) {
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
      u.span.value = length;
      u.progress.value = 1 - ray.remaining / ray.duration;
      u.flash.value = Number(ray.phase === 'flash');
    });
  }
  function dispose() {
    for (const mesh of slots) {
      mesh.removeFromParent();
      mesh.material.dispose();
    }
    quad.dispose();
  }
  return { update, dispose };
}
