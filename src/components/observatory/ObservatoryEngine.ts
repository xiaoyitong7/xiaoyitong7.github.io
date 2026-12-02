import * as THREE from 'three';
import type { ObservatoryProject } from './types';

interface EngineOptions {
  mount: HTMLElement;
  projects: ObservatoryProject[];
  onFallback: () => void;
}

export interface ObservatoryEngine {
  setProgress: (progress: number) => void;
  focusProject: (index: number) => Promise<void>;
  resize: () => void;
  dispose: () => void;
}

const nebulaVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const nebulaFragment = `
  uniform float uTime;
  uniform float uDepth;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p = p * 2.03 + vec2(2.4, 1.7);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(2.2, 1.35);
    float drift = uTime * 0.018;
    float cloudA = fbm(p * 2.1 + vec2(drift, -drift * 0.7));
    float cloudB = fbm((p + cloudA * 0.42) * 3.2 - vec2(drift * 0.4, drift));
    float vein = smoothstep(0.44, 0.92, cloudA * 0.72 + cloudB * 0.64);
    float centre = 1.0 - smoothstep(0.12, 1.28, length(p + vec2(0.28, -0.05)));
    vec3 blackGreen = vec3(0.006, 0.024, 0.017);
    vec3 mineral = vec3(0.025, 0.24, 0.16);
    vec3 mint = vec3(0.23, 0.78, 0.55);
    vec3 colour = mix(blackGreen, mineral, vein * 0.72 + centre * 0.16);
    colour = mix(colour, mint, pow(max(cloudB - 0.58, 0.0), 2.0) * 1.1);
    colour *= 0.9 - uDepth * 0.24;
    float vignette = smoothstep(1.34, 0.25, length(p));
    gl_FragColor = vec4(colour * (0.5 + vignette * 0.75), 1.0);
  }
`;

const coreVertex = `
  uniform float uTime;
  uniform float uFocus;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    float wave = sin(position.y * 4.0 + uTime * 0.8) * 0.07 + sin(position.x * 5.0 - uTime * 0.55) * 0.045;
    vec3 displaced = position + normal * wave * (0.65 + uFocus * 0.55);
    vec4 world = modelMatrix * vec4(displaced, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const coreFragment = `
  uniform vec3 uAccent;
  uniform float uFocus;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - max(dot(viewDir, normalize(vNormal)), 0.0), 2.25);
    float facing = max(dot(normalize(vNormal), normalize(vec3(0.25, 0.65, 0.72))), 0.0);
    vec3 base = mix(vec3(0.01, 0.05, 0.035), uAccent * 0.56, facing);
    vec3 glow = uAccent * fresnel * (1.25 + uFocus * 1.5);
    gl_FragColor = vec4(base + glow, 0.92);
  }
`;

export async function createObservatory({ mount, projects, onFallback }: EngineOptions): Promise<ObservatoryEngine> {
  const isMobile = window.matchMedia('(max-width: 767px)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1 : 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'observatory-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  mount.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020906, 0.028);
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 140);
  camera.position.set(0, 0, 9.2);
  scene.add(camera);

  const nebulaMaterial = new THREE.ShaderMaterial({
    vertexShader: nebulaVertex,
    fragmentShader: nebulaFragment,
    uniforms: { uTime: { value: 0 }, uDepth: { value: 0 } },
    depthWrite: false,
    depthTest: false,
  });
  const nebula = new THREE.Mesh(new THREE.PlaneGeometry(24, 15), nebulaMaterial);
  nebula.position.set(0, 0, -7);
  camera.add(nebula);

  const particleCount = isMobile ? 6000 : 20000;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleColours = new Float32Array(particleCount * 3);
  const baseColour = new THREE.Color('#79e6b5');
  for (let i = 0; i < particleCount; i += 1) {
    const radius = 3 + Math.random() * 22;
    const angle = Math.random() * Math.PI * 2;
    particlePositions[i * 3] = Math.cos(angle) * radius + (Math.random() - 0.5) * 4;
    particlePositions[i * 3 + 1] = Math.sin(angle) * radius * 0.5 + (Math.random() - 0.5) * 8;
    particlePositions[i * 3 + 2] = 4 - Math.random() * Math.max(46, projects.length * 12);
    const brightness = 0.28 + Math.random() * 0.72;
    particleColours[i * 3] = baseColour.r * brightness;
    particleColours[i * 3 + 1] = baseColour.g * brightness;
    particleColours[i * 3 + 2] = baseColour.b * brightness;
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColours, 3));
  const particleMaterial = new THREE.PointsMaterial({
    size: isMobile ? 0.026 : 0.034,
    transparent: true,
    opacity: 0.72,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const stars = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(stars);

  let composer: { render: () => void; setSize: (width: number, height: number) => void; dispose?: () => void } | null = null;
  if (!isMobile && window.innerWidth >= 1024) {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }] = await Promise.all([
      import('three/examples/jsm/postprocessing/EffectComposer.js'),
      import('three/examples/jsm/postprocessing/RenderPass.js'),
      import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    ]);
    const pipeline = new EffectComposer(renderer);
    pipeline.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.38, 0.42, 0.78);
    pipeline.addPass(bloom);
    composer = pipeline;
  }

  const textureLoader = new THREE.TextureLoader();
  const projectGroups: THREE.Group[] = [];
  const coreMaterials: THREE.ShaderMaterial[] = [];
  const textures: THREE.Texture[] = [];
  const pathLength = Math.max(1, projects.length - 1) * 9.5;

  projects.forEach((project, index) => {
    const group = new THREE.Group();
    const side = index % 2 === 0 ? 1 : -1;
    group.position.set(side * (isMobile ? 0.9 : 2.65), Math.sin(index * 1.8) * 0.55, -index * 9.5);

    const accent = new THREE.Color(project.accent);
    const material = new THREE.ShaderMaterial({
      vertexShader: coreVertex,
      fragmentShader: coreFragment,
      uniforms: { uTime: { value: 0 }, uFocus: { value: 0 }, uAccent: { value: accent } },
      transparent: true,
    });
    coreMaterials.push(material);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(isMobile ? 0.58 : 0.9, 5), material);
    core.rotation.set(0.2, 0.4, 0.1);
    group.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(isMobile ? 0.82 : 1.28, 0.012, 6, 160),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending }),
    );
    ring.rotation.set(1.15, 0.3, index * 0.45);
    group.add(ring);

    textureLoader.load(
      project.coverUrl,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
        textures.push(texture);
        const ratio = texture.image.width / texture.image.height;
        const imageHeight = isMobile ? 1.2 : 1.72;
        const image = new THREE.Mesh(
          new THREE.PlaneGeometry(imageHeight * Math.min(ratio, 1.7), imageHeight),
          new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.72, toneMapped: false }),
        );
        image.position.set(side * (isMobile ? -0.92 : -2.15), isMobile ? -1.25 : -0.25, 0.25);
        image.rotation.y = side * 0.12;
        group.add(image);
      },
      undefined,
      () => undefined,
    );

    projectGroups.push(group);
    scene.add(group);
  });

  let targetProgress = 0;
  let currentProgress = 0;
  let focusIndex = -1;
  let focusUntil = 0;
  let raf = 0;
  let disposed = false;
  const startedAt = performance.now();

  const resize = () => {
    if (disposed) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1 : 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer?.setSize(window.innerWidth, window.innerHeight);
  };

  const render = () => {
    if (disposed) return;
    const elapsed = (performance.now() - startedAt) / 1000;
    currentProgress += (targetProgress - currentProgress) * 0.055;
    const travel = currentProgress * pathLength;
    camera.position.z = 9.2 - travel;
    camera.position.x = Math.sin(currentProgress * Math.PI * projects.length) * (isMobile ? 0.12 : 0.42);
    camera.position.y = Math.sin(currentProgress * Math.PI * 2) * 0.22;
    camera.lookAt(0, camera.position.y * 0.25, camera.position.z - 9.2);
    nebulaMaterial.uniforms.uTime.value = elapsed;
    nebulaMaterial.uniforms.uDepth.value = currentProgress;
    stars.rotation.z = elapsed * 0.004;
    stars.position.z = camera.position.z * 0.035;
    projectGroups.forEach((group, index) => {
      group.rotation.y = Math.sin(elapsed * 0.22 + index) * 0.09;
      const positionProgress = projects.length === 1 ? 0 : index / (projects.length - 1);
      const proximity = Math.max(0, 1 - Math.abs(currentProgress - positionProgress) * Math.max(2.5, projects.length - 0.5));
      const focused = index === focusIndex && performance.now() < focusUntil ? 1 : 0;
      coreMaterials[index].uniforms.uTime.value = elapsed;
      coreMaterials[index].uniforms.uFocus.value += (Math.max(proximity, focused) - coreMaterials[index].uniforms.uFocus.value) * 0.08;
      group.scale.setScalar(0.78 + proximity * 0.22 + focused * 0.08);
    });
    if (composer) composer.render();
    else renderer.render(scene, camera);
    raf = requestAnimationFrame(render);
  };

  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    onFallback();
  }, { once: true });
  window.addEventListener('resize', resize, { passive: true });
  render();

  return {
    setProgress(progress) {
      targetProgress = THREE.MathUtils.clamp(progress, 0, 1);
    },
    async focusProject(index) {
      focusIndex = index;
      focusUntil = performance.now() + 620;
      if (projects.length > 1) targetProgress = index / (projects.length - 1);
      await new Promise((resolve) => window.setTimeout(resolve, 560));
    },
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      textures.forEach((texture) => texture.dispose());
      projectGroups.forEach((group) => {
        group.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        });
      });
      particleGeometry.dispose();
      particleMaterial.dispose();
      nebula.geometry.dispose();
      nebulaMaterial.dispose();
      composer?.dispose?.();
      renderer.dispose();
      mount.replaceChildren();
    },
  };
}
