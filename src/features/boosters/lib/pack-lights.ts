import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  Scene,
  ShaderMaterial,
  type Texture,
  type Vector3,
  type WebGLRenderer,
} from "three";

/**
 * Lumières de l'ouverture. Elles s'ajoutent à l'image ; leur opacité suit leur
 * intensité, pour que la page reste visible derrière le canvas transparent.
 */
const ADDITIVE = {
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  side: DoubleSide,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
} as const;

const LIGHT_OUTPUT = /* glsl */ `
  vec4 light(vec3 c) { return vec4(c, clamp(max(c.r, max(c.g, c.b)), 0., 1.)); }`;

const PLANE_VERTEX = /* glsl */ `
  varying vec2 vPlane;
  void main() {
    vPlane = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const BEAM = { width: 18, height: 13, below: 1.2 };

/** Rayons qui sortent du sachet, seulement là où il est déjà déchiré. */
export function createBeam(tearFront: { value: number }, tearY: number) {
  const uniforms = {
    intensity: { value: 0 },
    color: { value: new Color() },
    time: { value: 0 },
    tearFront,
  };
  const beam = new Mesh(
    new PlaneGeometry(BEAM.width, BEAM.height),
    new ShaderMaterial({
      ...ADDITIVE,
      uniforms,
      vertexShader: PLANE_VERTEX,
      fragmentShader: /* glsl */ `
        varying vec2 vPlane;
        uniform float intensity, time, tearFront;
        uniform vec3 color;
        ${LIGHT_OUTPUT}
        void main() {
          float x = (vPlane.x - .5) * ${BEAM.width.toFixed(1)};
          float y = vPlane.y * ${BEAM.height.toFixed(1)} - ${BEAM.below.toFixed(1)};
          float a = atan(x, y + 6.);
          float rays = .45 + .55 * sin(a * 31. + time * .8) * sin(a * 17. - time * .5)
            + .25 * sin(a * 71. + time);
          float base = x * 6. / (y + 6.);
          float mask = smoothstep(3.6, 2.2, abs(base))
            * smoothstep(-.1, 1.6, tearFront - base);
          float up = max(y, 0.);
          float strength = mask * smoothstep(${BEAM.height.toFixed(1)}, 6., y + ${BEAM.below.toFixed(1)}) * intensity
            * (exp(-up * .34) * (.55 + .6 * rays) + exp(-abs(y) * 1.3) * .9);
          vec3 tint = mix(color, vec3(1.), clamp(exp(-up * .9) * .75, 0., 1.));
          gl_FragColor = light(max(tint * strength, 0.));
        }`,
    }),
  );
  beam.position.y = tearY - BEAM.below + BEAM.height / 2;
  return { mesh: beam, uniforms };
}

const SPARK_COUNT = 200;
/** Freinage des éclats par seconde, et leur pesanteur (cm/s²). */
const SPARK_DRAG = 1.6;
const SPARK_GRAVITY = 4;

interface Burst {
  readonly count: number;
  readonly speed: number;
  /** Étalement horizontal autour du point de départ. */
  readonly spread: number;
}

/** Éclats de lumière : une réserve fixe de points, réutilisés à tour de rôle. */
export function createSparks() {
  const positions = new Float32Array(SPARK_COUNT * 3);
  const lives = new Float32Array(SPARK_COUNT);
  const whites = new Float32Array(SPARK_COUNT);
  const velocities = new Float32Array(SPARK_COUNT * 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("life", new BufferAttribute(lives, 1));
  geometry.setAttribute("white", new BufferAttribute(whites, 1));
  const uniforms = { color: { value: new Color() }, size: { value: 200 } };
  const points = new Points(
    geometry,
    new ShaderMaterial({
      ...ADDITIVE,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float life, white;
        uniform float size;
        varying float vLife, vWhite;
        void main() {
          vLife = clamp(life, 0., 1.);
          vWhite = white;
          vec4 view = modelViewMatrix * vec4(position, 1.);
          gl_PointSize = life > 0. ? size / -view.z : 0.;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        varying float vLife, vWhite;
        uniform vec3 color;
        ${LIGHT_OUTPUT}
        void main() {
          float d = length(gl_PointCoord - .5) * 2.;
          gl_FragColor = light(mix(color, vec3(1.), vWhite) * vLife * exp(-d * d * 5.) * step(d, 1.));
        }`,
    }),
  );
  points.frustumCulled = false;
  let next = 0;

  const emit = (origin: Vector3, { count, speed, spread }: Burst) => {
    for (let index = 0; index < count; index += 1) {
      const at = next % SPARK_COUNT;
      next += 1;
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.3 + Math.random());
      positions.set(
        [origin.x + (Math.random() - 0.5) * spread, origin.y, origin.z + 0.2],
        at * 3,
      );
      velocities.set(
        [
          Math.cos(angle) * push,
          Math.sin(angle) * push + speed * 0.5,
          (Math.random() - 0.2) * push * 0.7,
        ],
        at * 3,
      );
      lives[at] = 0.6 + Math.random() * 0.8;
      whites[at] = Math.random() < 0.4 ? 1 : 0;
    }
  };

  const update = (seconds: number) => {
    const slow = Math.max(0, 1 - SPARK_DRAG * seconds);
    for (let at = 0; at < SPARK_COUNT; at += 1) {
      if (lives[at] <= 0) continue;
      lives[at] -= seconds;
      for (let axis = at * 3; axis < at * 3 + 3; axis += 1) {
        positions[axis] += velocities[axis] * seconds;
        velocities[axis] *= slow;
      }
      velocities[at * 3 + 1] -= SPARK_GRAVITY * seconds;
    }
    for (const name of ["position", "life", "white"])
      geometry.getAttribute(name).needsUpdate = true;
  };

  const clear = () => {
    lives.fill(0);
    geometry.getAttribute("life").needsUpdate = true;
  };

  return { points, uniforms, emit, update, clear };
}

/** Boîtes à lumière du studio : position, taille, intensité. */
const SOFTBOXES = [
  [-7, 3, 5, 3, 11, 9],
  [8, 1, 3, 1.6, 12, 11],
  [0, 10, 3, 12, 4, 6],
  [2, 1, 11, 9, 7, 0.3],
  [0, -9, 4, 12, 3, 1.2],
  [-5, 0, -8, 3, 10, 7],
  [6, 3, -8, 4, 8, 5],
  [-2.6, 6, 9, 1.2, 5, 6],
] as const;

/** Reflets du film métallisé : un studio photo invisible autour du sachet. */
export function createStudioReflections(renderer: WebGLRenderer): Texture {
  const studio = new Scene();
  studio.background = new Color(0.055, 0.055, 0.065);
  for (const [x, y, z, width, height, intensity] of SOFTBOXES) {
    const box = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({
        color: new Color(intensity, intensity, intensity),
        side: DoubleSide,
      }),
    );
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    studio.add(box);
  }
  const generator = new PMREMGenerator(renderer);
  const reflections = generator.fromScene(studio, 0.018).texture;
  generator.dispose();
  return reflections;
}
