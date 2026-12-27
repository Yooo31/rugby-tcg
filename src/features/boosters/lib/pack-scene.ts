import {
  ACESFilmicToneMapping,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
  type Texture,
} from "three";
import { createFrameBudget } from "./frame-budget";
import { floatPose } from "./idle-float";
import {
  openingDuration,
  openingPose,
  SINK_DEPTH,
  type OpeningPlan,
  type OpeningPose,
} from "./opening-timeline";
import {
  buildPackSheet,
  curlStrip,
  TEAR_Y,
  tearFront,
  type PackPart,
  type PackSheet,
  type PackSide,
} from "./pack-geometry";
import {
  createBeam,
  createSparks,
  createStudioReflections,
} from "./pack-lights";
import {
  PACK_HEIGHT,
  PACK_WIDTH,
  packTextures,
  type PackVariant,
} from "./pack-variant";

/** Densité de pixels plafonnée : au-delà, un téléphone peine pour rien. */
const MAX_PIXEL_RATIO = 2;
const CAMERA = { fov: 28, distance: 30 };
/** Hauteur du monde vue par la caméra, au niveau du sachet. */
const VIEW_HEIGHT =
  2 * Math.tan(MathUtils.degToRad(CAMERA.fov / 2)) * CAMERA.distance;
/** Place gardée autour du sachet en plein écran, en centimètres. */
const STAGE_MARGIN = { x: 2, y: 6.4 };
/** Le sachet se tient un peu au-dessus du centre de l'écran. */
const STAGE_LIFT = 1;

const CARD_WIDTH = 6.1;
const CARD_HEIGHT = CARD_WIDTH * 1.4;
const CARD_RADIUS = CARD_WIDTH * 0.07;
const CARD_THICKNESS = 0.034;
/** Les cartes sont un peu réduites dans le sachet, pour ne pas le traverser. */
const CARD_PACKED_SCALE = 0.97;
const CARD_PACKED_Y = -0.35;
const CARD_RISEN_Y = 9.1;
/** Hauteur de la pile à la fin : celle de `CARD_PLACE` (`BoosterOverlay`). */
const PILE_Y = 1.13;

/** Vitesse de départ (cm/s) et rotation (rad/s) de la bande arrachée. */
const STRIP_VELOCITY = new Vector3(5, 9, 5);
const STRIP_SPIN = new Vector3(-2.5, 1.5, 4);
const STRIP_GRAVITY = 26;

/** Arrivée d'un nouveau sachet en plein écran : durée et départ, sous l'écran. */
const ARRIVAL_MS = 480;
const ARRIVAL_DEPTH = 17;
/** Marge laissée à la boucle de rendu avant de terminer l'ouverture sans elle. */
const OPENING_GRACE_MS = 1000;

interface StageRect {
  readonly width: number;
  readonly height: number;
  /** Place du sachet dans le canvas, en pixels. */
  readonly pack: {
    readonly x: number;
    readonly y: number;
    readonly height: number;
  };
}

interface OpeningOptions extends OpeningPlan {
  /** Couleur de la lumière (n'importe quelle couleur CSS). */
  readonly color: string;
}

export interface PackScene {
  readonly canvas: HTMLCanvasElement;
  /** À appeler quand le canvas ou la place du sachet change de taille. */
  readonly resize: (rect: StageRect) => void;
  /** Le sachet frémit en attendant la réponse du serveur. */
  readonly setWaiting: (isWaiting: boolean) => void;
  /** Ne dessine plus rien : sachet couvert, écran quitté, cartes sorties. */
  readonly setPaused: (isPaused: boolean) => void;
  readonly setVariant: (variant: PackVariant) => Promise<void>;
  /** Joue l'ouverture ; la promesse se tient quand les cartes sont sorties. */
  readonly open: (options: OpeningOptions) => Promise<void>;
  readonly skip: () => void;
  /** Un nouveau sachet monte au centre du plein écran, et y attend. */
  readonly arrive: () => void;
  /** Sachet neuf et fermé, à sa place dans la page. */
  readonly reset: () => void;
  readonly dispose: () => void;
}

/** Les deux films s'écartent près de la déchirure, calculé par la carte graphique. */
function bendMouth<T extends Material>(
  material: T,
  uniforms: Record<string, { value: number }>,
): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute float side;
      uniform float tearFront, mouth;
      ${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float bend = smoothstep(${(TEAR_Y - 3.4).toFixed(2)}, ${TEAR_Y.toFixed(2)}, position.y)
        * smoothstep(0., 3., tearFront - position.x) * mouth
        * (1. - pow(min(1., abs(position.x) / ${(PACK_WIDTH / 2).toFixed(2)}), 2.6));
      transformed.z += side * bend * .62;
      transformed.y -= abs(side) * bend * .1;`,
    );
  };
  return material;
}

function sheetGeometry(sheet: PackSheet, side: number): BufferGeometry {
  const geometry = new BufferGeometry();
  const count = sheet.positions.length / 3;
  geometry.setAttribute(
    "position",
    new BufferAttribute(sheet.positions.slice(), 3),
  );
  geometry.setAttribute(
    "normal",
    new BufferAttribute(sheet.normals.slice(), 3),
  );
  geometry.setAttribute("uv", new BufferAttribute(sheet.uvs, 2));
  geometry.setAttribute(
    "side",
    new BufferAttribute(new Float32Array(count).fill(side), 1),
  );
  geometry.setIndex(new BufferAttribute(sheet.indices, 1));
  return geometry;
}

/** Sachet : corps, bande à arracher et intérieur argenté. */
function createPack(anisotropy: number) {
  const uniforms = { tearFront: { value: -PACK_WIDTH }, mouth: { value: 0 } };
  const foil = bendMouth(
    new MeshPhysicalMaterial({
      metalness: 1,
      roughness: 1,
      normalScale: new Vector2(0.9, 0.9),
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
      iridescence: 0.22,
      iridescenceIOR: 1.55,
      iridescenceThicknessRange: [180, 420],
      envMapIntensity: 1.15,
    }),
    uniforms,
  );
  const inside = bendMouth(
    new MeshStandardMaterial({
      color: "#c9ced4",
      metalness: 0.95,
      roughness: 0.38,
      side: BackSide,
    }),
    uniforms,
  );
  const group = new Group();
  const strip = new Group();
  const strips: { rest: PackSheet; geometry: BufferGeometry }[] = [];
  const addSheet = (part: PackPart, side: PackSide) => {
    const sheet = buildPackSheet(part, side);
    const isStrip = part === "strip";
    // La bande s'enroule à part (`curlStrip`) : l'écartement ne la concerne pas.
    const geometry = sheetGeometry(sheet, isStrip ? 0 : side);
    for (const material of [foil, inside]) {
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      (isStrip ? strip : group).add(mesh);
    }
    if (isStrip) strips.push({ rest: sheet, geometry });
  };
  for (const part of ["body", "strip"] as const)
    for (const side of [1, -1] as const) addSheet(part, side);
  group.add(strip);

  const loader = new TextureLoader();
  const load = async (url: string): Promise<Texture> => {
    const texture = await loader.loadAsync(url);
    texture.anisotropy = anisotropy;
    return texture;
  };
  const dress = async (variant: PackVariant, isWanted: () => boolean) => {
    const urls = packTextures(variant);
    const textures = await Promise.all(
      [urls.art, urls.finish, urls.folds].map(load),
    );
    // Un autre sachet a été demandé entre-temps.
    if (!isWanted()) return textures.forEach((texture) => texture.dispose());
    const [art, finish, folds] = textures;
    art.colorSpace = SRGBColorSpace;
    for (const old of [foil.map, foil.roughnessMap, foil.normalMap])
      old?.dispose();
    foil.map = art;
    foil.roughnessMap = foil.metalnessMap = finish;
    foil.normalMap = folds;
    foil.needsUpdate = true;
  };
  /** Dernier visuel demandé, avec son chargement. */
  interface Request {
    readonly variant: PackVariant;
    loading: Promise<void>;
  }
  let wanted: Request | null = null;

  return {
    group,
    strip,
    uniforms,
    /** Tenue quand le sachet porte vraiment ce visuel. */
    setVariant: (variant: PackVariant): Promise<void> => {
      if (wanted?.variant === variant) return wanted.loading;
      const request: Request = { variant, loading: Promise.resolve() };
      wanted = request;
      request.loading = dress(variant, () => wanted === request).catch(
        (error: unknown) => {
          // Un échec ne doit pas empêcher de réessayer.
          if (wanted === request) wanted = null;
          throw error;
        },
      );
      return request.loading;
    },
    tear: (progress: number) => {
      const front = progress > 0 ? tearFront(progress) : -PACK_WIDTH;
      if (front === uniforms.tearFront.value) return;
      uniforms.tearFront.value = front;
      for (const { rest, geometry } of strips) {
        const { position, normal } = geometry.attributes;
        curlStrip(
          rest,
          front,
          position.array as Float32Array,
          normal.array as Float32Array,
        );
        position.needsUpdate = normal.needsUpdate = true;
      }
    },
  };
}

function roundedCard(): Shape {
  const x = CARD_WIDTH / 2;
  const y = CARD_HEIGHT / 2;
  const r = CARD_RADIUS;
  const quarter = Math.PI / 2;
  return new Shape()
    .moveTo(-x + r, -y)
    .absarc(x - r, -y + r, r, -quarter, 0)
    .absarc(x - r, y - r, r, 0, quarter)
    .absarc(-x + r, y - r, r, quarter, 2 * quarter)
    .absarc(-x + r, -y + r, r, 2 * quarter, 3 * quarter) as Shape;
}

/** Cartes vues de dos : la révélation montre leur face ensuite (`ClubCard`). */
function createCards(back: HTMLCanvasElement) {
  const shape = roundedCard();
  const face = new ShapeGeometry(shape, 8);
  const { position, uv } = face.attributes;
  for (let i = 0; i < position.count; i += 1)
    uv.setXY(
      i,
      position.getX(i) / CARD_WIDTH + 0.5,
      position.getY(i) / CARD_HEIGHT + 0.5,
    );
  face.translate(0, 0, CARD_THICKNESS + 0.01);
  const edge = new ExtrudeGeometry(shape, {
    depth: CARD_THICKNESS,
    bevelEnabled: false,
    curveSegments: 8,
  });
  const texture = new CanvasTexture(back);
  texture.colorSpace = SRGBColorSpace;
  const material = new MeshPhysicalMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: "#ffffff",
    emissiveIntensity: 0.42,
    roughness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.55,
  });
  const edgeMaterial = new MeshStandardMaterial({ color: "#dfe5e2" });
  return () => {
    const card = new Group();
    card.add(new Mesh(face, material), new Mesh(edge, edgeMaterial));
    return card;
  };
}

/** Une carte, du sachet jusqu'à la pile au centre de l'écran. */
function poseCard(
  card: Object3D,
  index: number,
  pose: OpeningPose,
  pack: Object3D,
) {
  const rise = pose.rise[index];
  const last = pose.rise.length - 1;
  const inPack = new Vector3(
    0,
    MathUtils.lerp(CARD_PACKED_Y, CARD_RISEN_Y + (last - index) * 0.28, rise),
    0.09 - 0.045 * index,
  );
  const packTurn = new Quaternion().setFromEuler(pack.rotation);
  // Une fois dehors, la carte ne suit plus le sachet qui tombe.
  const origin = new Vector3(0, Math.max(pack.position.y, -SINK_DEPTH), 0);
  const stacked = new Vector3(
    index * 0.1,
    PILE_Y - index * 0.09,
    -index * 0.12,
  );
  card.position
    .copy(inPack.applyQuaternion(packTurn).add(origin))
    .lerp(stacked, pose.gather);
  card.quaternion.copy(packTurn).slerp(new Quaternion(), pose.gather);
  card.rotateZ((index - last / 2) * 0.035 * Math.sin(rise * Math.PI));
  card.scale.setScalar(MathUtils.lerp(CARD_PACKED_SCALE, 1, pose.gather));
}

function poseStrip(strip: Object3D, elapsedMs: number) {
  const t = Math.max(0, elapsedMs) / 1000;
  strip.position.copy(STRIP_VELOCITY).multiplyScalar(t);
  strip.position.y -= (STRIP_GRAVITY * t * t) / 2;
  strip.rotation.set(STRIP_SPIN.x * t, STRIP_SPIN.y * t, STRIP_SPIN.z * t);
  // Hors de l'écran depuis longtemps.
  strip.visible = t < 2;
}

function releaseScene(scene: Scene) {
  scene.traverse((object) => {
    if (!("geometry" in object)) return;
    const mesh = object as Mesh<BufferGeometry, Material>;
    mesh.geometry.dispose();
    for (const value of Object.values(mesh.material))
      if (value && (value as Texture).isTexture) (value as Texture).dispose();
    mesh.material.dispose();
  });
}

/** Ouverture en cours. */
interface Opening {
  readonly plan: OpeningPlan;
  readonly startedAt: number;
  readonly cards: readonly Object3D[];
  readonly finish: () => void;
  hasBurst: boolean;
  /** Les cartes sont sorties : la dernière image reste, le temps du fondu. */
  isOver: boolean;
}

/**
 * Scène du sachet : flotte dans la page, puis s'ouvre en plein écran. Elle ne
 * connaît ni React ni le contenu du booster, seulement une couleur et un
 * nombre de cartes. Lève une erreur sans WebGL 2. `onLost` : le système a repris
 * la carte graphique (application en arrière-plan) ; la scène est à recréer.
 */
export async function createPackScene(
  variant: PackVariant,
  cardBack: HTMLCanvasElement,
  onLost: () => void,
): Promise<PackScene> {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  try {
    return await buildScene(renderer, variant, cardBack, onLost);
  } catch (error) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}

async function buildScene(
  renderer: WebGLRenderer,
  variant: PackVariant,
  cardBack: HTMLCanvasElement,
  onLost: () => void,
): Promise<PackScene> {
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new Scene();
  const reflections = createStudioReflections(renderer);
  scene.environment = reflections;
  const camera = new PerspectiveCamera(CAMERA.fov, 1, 4, 100);
  camera.position.z = CAMERA.distance;

  const stage = new Group();
  const pack = createPack(
    Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  );
  const beam = createBeam(pack.uniforms.tearFront, TEAR_Y);
  const lamp = new PointLight("#ffffff", 0, 14, 1.6);
  lamp.position.y = TEAR_Y - 0.4;
  pack.group.add(beam.mesh, lamp);
  const sparks = createSparks();
  const makeCard = createCards(cardBack);
  const sun = new DirectionalLight("#ffffff", 1.1);
  sun.position.set(-5, 7, 9);
  stage.add(pack.group, sparks.points);
  scene.add(sun, stage);

  let rect: StageRect = {
    width: 1,
    height: 1,
    pack: { x: 0, y: 0, height: 1 },
  };
  let opening: Opening | null = null;
  let isWaiting = false;
  let isPaused = false;
  /** Appareil trop lent pour flotter : une image fixe, et l'écran reste vif. */
  let isStill = false;
  const budget = createFrameBudget();
  let isVisible = false;
  /** Sachet arrivé directement en plein écran, sans quitter la page. */
  let isCentered = false;
  let arrivedAt = -ARRIVAL_MS;
  let lastTime = 0;
  /** Début du flottement : la première image dessinée. */
  let floatStart: number | null = null;

  /** De la place du sachet dans la page (0) au centre de l'écran (1). */
  const placeStage = (center: number) => {
    const unit = VIEW_HEIGHT / rect.height;
    const full = Math.min(
      VIEW_HEIGHT / (PACK_HEIGHT + STAGE_MARGIN.y),
      (rect.width * unit) / (PACK_WIDTH + STAGE_MARGIN.x),
    );
    const mix = MathUtils.lerp;
    stage.scale.setScalar(
      mix((rect.pack.height * unit) / PACK_HEIGHT, full, center),
    );
    stage.position.set(
      mix((rect.pack.x - rect.width / 2) * unit, 0, center),
      mix((rect.height / 2 - rect.pack.y) * unit, STAGE_LIFT * full, center),
      0,
    );
  };

  const posePack = (time: number, pose: OpeningPose | null) => {
    const calm = 1 - (pose?.center ?? 0);
    const shake = isWaiting && !pose ? Math.sin(time * 0.045) * 0.035 : 0;
    floatStart ??= time;
    const float = floatPose(time - floatStart);
    const [nod, turn, roll] = float.rotation;
    pack.group.rotation.set(
      calm * nod + (pose?.lean ?? 0),
      calm * turn,
      calm * roll + shake,
    );
    const landed = MathUtils.smootherstep(
      performance.now() - arrivedAt,
      0,
      ARRIVAL_MS,
    );
    pack.group.position.y =
      calm * float.y + (pose?.packY ?? 0) - ARRIVAL_DEPTH * (1 - landed);
  };

  const sparkle = (pose: OpeningPose, current: Opening) => {
    if (pose.tear > 0 && pose.tear < 1)
      sparks.emit(new Vector3(tearFront(pose.tear), TEAR_Y, 0.3), {
        count: 2,
        speed: 2.2,
        spread: 0,
      });
    if (pose.stripMs < 0 || current.hasBurst) return;
    current.hasBurst = true;
    sparks.emit(new Vector3(0, TEAR_Y, 0.2), {
      count: 90,
      speed: 5.5,
      spread: 5,
    });
  };

  const poseOpening = (current: Opening, elapsed: number): OpeningPose => {
    const pose = openingPose(elapsed, current.plan);
    pack.tear(pose.tear);
    pack.uniforms.mouth.value = pose.mouth;
    beam.uniforms.intensity.value = pose.glow;
    lamp.intensity = pose.glow * 50;
    poseStrip(pack.strip, pose.stripMs);
    sparkle(pose, current);
    return pose;
  };

  const frame = (time: number) => {
    const seconds = Math.min(0.05, (time - lastTime) / 1000);
    lastTime = time;
    const elapsed = opening ? performance.now() - opening.startedAt : 0;
    const current = opening;
    const pose = current ? poseOpening(current, elapsed) : null;
    placeStage(isCentered ? 1 : (pose?.center ?? 0));
    posePack(time, pose);
    if (current && pose)
      current.cards.forEach((card, index) => {
        poseCard(card, index, pose, pack.group);
        // Rien à voir tant que le sachet arrive encore, bien fermé.
        card.visible = elapsed >= 0;
      });
    beam.uniforms.time.value = time / 1000;
    beam.mesh.visible = beam.uniforms.intensity.value > 0.01;
    sparks.update(seconds);
    renderer.render(scene, camera);
    if (current && elapsed >= openingDuration(current.plan)) current.finish();
  };

  const reset = () => {
    if (opening) stage.remove(...opening.cards);
    opening = null;
    isCentered = false;
    pack.tear(0);
    poseStrip(pack.strip, 0);
    pack.uniforms.mouth.value = 0;
    beam.uniforms.intensity.value = 0;
    lamp.intensity = 0;
    sparks.clear();
  };

  // Rien à dessiner quand le sachet a défilé hors de l'écran. Plusieurs
  // passages peuvent arriver ensemble : seul le dernier compte.
  const visibility = new IntersectionObserver((entries) => {
    isVisible = entries.at(-1)?.isIntersecting ?? true;
    runLoop();
  });
  /** Dessine une image et surveille le rythme du flottement seul. */
  const idle = (time: number) => {
    frame(time);
    const isFloating = opening === null && !isCentered && !isWaiting;
    // Une ouverture ou une attente ne disent rien du flottement : l'écart
    // jusqu'à la prochaine image flottante ne doit pas compter.
    if (!isFloating) budget.suspend();
    if (!isFloating || isStill || !budget.isTooSlow(time)) return;
    isStill = true;
    // Pas d'arrêt depuis l'image en cours : three redemande l'image suivante
    // après l'avoir dessinée, et cette demande échapperait à l'arrêt (boucle
    // vide sans fin, doublée à la reprise). On arrête une fois l'image finie.
    queueMicrotask(runLoop);
  };
  const runLoop = () => {
    const isPlaying = opening !== null && !opening.isOver;
    const isNeeded = isPlaying || (isVisible && !isPaused && !isStill);
    // Boucle arrêtée (sachet hors de l'écran, écran en pause) : sa reprise
    // n'est pas une image lente.
    if (!isNeeded) budget.suspend();
    renderer.setAnimationLoop(isNeeded ? idle : null);
  };
  // Onglet masqué : le navigateur suspend les images sans prévenir la boucle.
  // Le long écart au retour au premier plan n'est pas une image lente.
  const handleVisibility = () => budget.suspend();

  await pack.setVariant(variant);
  // Prépare les cartes et la lumière d'avance : pas d'à-coup à l'ouverture.
  const sample = makeCard();
  stage.add(sample);
  renderer.compile(scene, camera);
  stage.remove(sample);

  const handleLost = () => {
    opening?.finish();
    onLost();
  };
  renderer.domElement.addEventListener("webglcontextlost", handleLost);
  document.addEventListener("visibilitychange", handleVisibility);
  visibility.observe(renderer.domElement);

  return {
    canvas: renderer.domElement,
    resize: (next) => {
      rect = next;
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO),
      );
      renderer.setSize(next.width, next.height, false);
      camera.aspect = next.width / next.height;
      camera.updateProjectionMatrix();
      sparks.uniforms.size.value = next.height * renderer.getPixelRatio() * 0.7;
      // Changer de taille efface le canvas : on redessine aussitôt.
      frame(performance.now());
    },
    setWaiting: (next) => {
      isWaiting = next;
    },
    setPaused: (next) => {
      isPaused = next;
      runLoop();
    },
    setVariant: async (next) => {
      await pack.setVariant(next);
      // Sachet immobile : rien d'autre ne le redessinerait avec son visuel.
      if (isStill) idle(performance.now());
    },
    open: ({ color, cards: count, suspense }) => {
      beam.uniforms.color.value.setStyle(color, "");
      sparks.uniforms.color.value.setStyle(color, "");
      lamp.color.setStyle(color);
      const cards = Array.from({ length: count }, makeCard);
      stage.add(...cards);
      const plan = { cards: count, suspense };
      return new Promise((resolve) => {
        // Si le rendu s'arrête, les cartes sont montrées quand même.
        const guard = setTimeout(
          resolve,
          openingDuration(plan) + ARRIVAL_MS + OPENING_GRACE_MS,
        );
        opening = {
          plan,
          // Un sachet qui arrive finit d'abord de se poser.
          startedAt: Math.max(performance.now(), arrivedAt + ARRIVAL_MS),
          cards,
          finish: () => {
            clearTimeout(guard);
            if (opening) opening.isOver = true;
            resolve();
          },
          hasBurst: false,
          isOver: false,
        };
        // L'ouverture ne se surveille pas : le flottement reprendra à zéro.
        budget.suspend();
        renderer.setAnimationLoop(frame);
      });
    },
    skip: () => opening?.finish(),
    arrive: () => {
      reset();
      isCentered = true;
      arrivedAt = performance.now();
      budget.suspend();
      renderer.setAnimationLoop(frame);
    },
    reset,
    dispose: () => {
      renderer.domElement.removeEventListener("webglcontextlost", handleLost);
      document.removeEventListener("visibilitychange", handleVisibility);
      opening?.finish();
      visibility.disconnect();
      renderer.setAnimationLoop(null);
      releaseScene(scene);
      reflections.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
