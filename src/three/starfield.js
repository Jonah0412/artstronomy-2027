// Lusion-style pointer-reactive starfield: points are pushed away from the cursor and spring back.
export function createStarfield(THREE, scene, { count }) {
  const pos = new Float32Array(count * 3);   // x,y in NDC-ish frustum space, z = world depth
  const size = new Float32Array(count);
  const col = new Float32Array(count * 3);
  const cream = new THREE.Color('#fffef6'), gold = new THREE.Color('#ffd400');
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 1.15;
    pos[i * 3 + 1] = (Math.random() * 2 - 1) * 1.15;
    pos[i * 3 + 2] = -4 + Math.random() * 4.5;
    size[i] = 1.5 + Math.random() * 1.5;
    (Math.random() < 0.08 ? gold : cream).toArray(col, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uPointer: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1.6 }, uPR: { value: 1 },
      uOpacity: { value: 0.35 }, uTime: { value: 0 }, uCamZ: { value: 5 }, uTan: { value: Math.tan((16 * Math.PI) / 180) },
      uRadius: { value: 0.7 }, uPush: { value: 0.06 },
      uBox: { value: new THREE.Vector4(2, 2, 2, 2) }, uInBox: { value: 0.2 }, // headline area: x0, y0, x1, y1 in NDC
    },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute vec3 aColor;
      uniform vec2 uPointer; uniform float uAspect, uPR, uTime, uCamZ, uTan, uRadius, uPush;
      uniform vec4 uBox;
      varying vec3 vColor; varying float vTw; varying float vInBox;
      void main() {
        vec2 ndc = position.xy;
        vec2 d = ndc - uPointer; d.x *= uAspect;
        float dist = length(d);
        float push = smoothstep(uRadius, 0.0, dist) * uPush;
        ndc += normalize(d + 1e-5) * push * vec2(1.0 / uAspect, 1.0);
        float halfH = uTan * (uCamZ - position.z);
        vec3 p = vec3(ndc.x * halfH * uAspect, ndc.y * halfH, position.z);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vec2 at = gl_Position.xy / gl_Position.w;
        vInBox = step(uBox.x, at.x) * step(at.x, uBox.z) * step(uBox.y, at.y) * step(at.y, uBox.w);
        vTw = 0.75 + 0.25 * sin(uTime * 1.3 + position.x * 40.0 + position.y * 27.0);
        gl_PointSize = aSize * uPR * (0.8 + 0.2 * (position.z + 4.0) / 4.5);
        vColor = aColor;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uInBox; varying vec3 vColor; varying float vTw; varying float vInBox;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, r);
        gl_FragColor = vec4(vColor, a * mix(uOpacity, min(uOpacity, uInBox), vInBox) * vTw);
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  scene.add(points);

  return {
    material,
    setCount(n) { geo.setDrawRange(0, Math.min(n, count)); },
    dispose() { scene.remove(points); geo.dispose(); material.dispose(); },
  };
}
