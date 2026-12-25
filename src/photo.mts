import type * as Three from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Project } from './domain/domain-types';
import type { PhotoMode } from './photo/photo-scene.mjs';
import type { makeRayPhoto } from './photo/photo-ray.mjs';
interface PhotoSession {
  projectId: string;
  camera: unknown;
}
type PhotoElements = {
  '#photo-stage': HTMLDivElement;
  '#photo-result': HTMLCanvasElement;
  '#photo-status': HTMLSpanElement;
  '#photo-progress': HTMLProgressElement;
  '#photo-render': HTMLButtonElement;
  '#photo-cancel': HTMLButtonElement;
  '#photo-download': HTMLButtonElement;
  '#photo-compose': HTMLButtonElement;
  '#photo-shot': HTMLSelectElement;
  '#photo-corner': HTMLSelectElement;
  '#photo-yaw': HTMLInputElement;
  '#photo-pitch': HTMLInputElement;
  '#photo-light': HTMLSelectElement;
  '#photo-format': HTMLSelectElement;
  '#photo-resolution': HTMLSelectElement;
  '#photo-quality': HTMLSelectElement;
  '#photo-exposure': HTMLInputElement;
  '#photo-shot option[value=current]': HTMLOptionElement;
};
function $<K extends keyof PhotoElements>(selector: K): PhotoElements[K];
function $(selector: string): HTMLElement;
function $(selector: string): HTMLElement {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLElement)) throw Error('Missing Photo Studio element: ' + selector);
  return element;
}
function readSession(value: unknown): PhotoSession {
  if (
    !value ||
    typeof value !== 'object' ||
    !('projectId' in value) ||
    typeof value.projectId !== 'string'
  )
    throw Error('Open from Project files');
  return { projectId: value.projectId, camera: 'camera' in value ? value.camera : undefined };
}
function walking(camera: unknown) {
  return !!camera && typeof camera === 'object' && 'walking' in camera && Boolean(camera.walking);
}
import { rayBudget } from './photo/photo-ray-budget.mjs';
import { validateProject } from './domain/model.mjs';
import {
  PHOTO_SESSION,
  photoProfile,
  photoSize,
  photoCamera,
  safePhotoFilename,
  validCamera,
} from './photo/photo-core.mjs';
import { localizeTree, t, getLocale } from './i18n/i18n.mjs';
import { createPhotoScene } from './photo/photo-scene.mjs';
const stage = $('#photo-stage'),
  result = $('#photo-result'),
  status = $('#photo-status'),
  progress = $('#photo-progress'),
  generate = $('#photo-render'),
  cancel = $('#photo-cancel'),
  download = $('#photo-download');
document.documentElement.lang = getLocale();
localizeTree(document.documentElement);
document.title = t('Photo Studio') + ' — Home Planner';
let renderer: Three.WebGLRenderer,
  world: ReturnType<typeof createPhotoScene>,
  controls: OrbitControls,
  camera: Three.PerspectiveCamera,
  observer: ResizeObserver,
  frame = 0,
  busy = false,
  cancelled = false,
  closed = false,
  ready = false,
  project: Project,
  session: PhotoSession,
  blobURL: string | undefined,
  profile: ReturnType<typeof photoProfile>,
  THREE: typeof Three,
  mode: PhotoMode = 'overview',
  sceneChanged = false,
  contextLost = false,
  activeRay: Awaited<ReturnType<typeof makeRayPhoto>> | null = null,
  activeTrace: ReturnType<ReturnType<typeof createPhotoScene>['traceScene']> | null = null;
const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const say = (s: string) => {
  status.textContent = t(s);
};
function release() {
  if (closed) return;
  closed = true;
  cancelled = true;
  cancelAnimationFrame(frame);
  observer?.disconnect();
  controls?.dispose();
  activeRay?.dispose();
  activeTrace?.dispose();
  world?.dispose();
  if (renderer) {
    renderer.dispose();
    renderer.forceContextLoss();
  }
  if (blobURL) URL.revokeObjectURL(blobURL);
}
window.addEventListener('pagehide', release);
$('#photo-back').addEventListener('click', (e) => {
  e.preventDefault();
  release();
  location.replace('./');
});
function fail(error: unknown) {
  console.error('Photo studio:', error);
  say('Photo studio is unavailable on this device. Your plan is safe.');
  generate.disabled = true;
  cancel.hidden = true;
  progress.hidden = true;
}
$('#photo-compose').onclick = () => invalidate();
const settings = [
  'photo-shot',
  'photo-corner',
  'photo-yaw',
  'photo-pitch',
  'photo-light',
  'photo-format',
  'photo-resolution',
  'photo-quality',
  'photo-exposure',
];
function setBusy(value: boolean) {
  busy = value;
  for (const id of settings) {
    const control = $('#' + id);
    if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement)
      control.disabled = value;
  }
  generate.hidden = value;
  generate.disabled = !ready || contextLost;
  cancel.hidden = !value;
  controls.enabled = !value && mode === 'overview';
  progress.hidden = !value;
}
function fitPixels(width: number, height: number) {
  const r = stage.getBoundingClientRect(),
    s = Math.min(r.width / width, r.height / height);
  return { width: Math.max(1, Math.floor(width * s)), height: Math.max(1, Math.floor(height * s)) };
}
function invalidate() {
  if (closed || contextLost) return;
  if (busy) {
    sceneChanged = true;
    return;
  }
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!busy && !closed) preview();
  });
}
function preview() {
  if (!renderer || !world || contextLost || closed) return;
  try {
    const size = photoSize(900, $('#photo-format').value, profile),
      p = fitPixels(size.width, size.height),
      scale = Math.min(1, 900 / Math.max(p.width, p.height));
    result.hidden = true;
    $('#photo-compose').hidden = true;
    renderer.domElement.hidden = false;
    renderer.setSize(
      Math.max(1, Math.round(p.width * scale)),
      Math.max(1, Math.round(p.height * scale)),
      false,
    );
    renderer.domElement.style.width = p.width + 'px';
    renderer.domElement.style.height = p.height + 'px';
    camera.aspect = size.width / size.height;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.toneMappingExposure = Number($('#photo-exposure').value);
    world.visibility(camera, mode);
    world.lighting($('#photo-light').value, camera);
    world.sample();
    renderer.render(world.scene, camera);
    download.disabled = true;
    stage.dataset.preview = 'ready';
  } catch (e) {
    fail(e);
  }
}
function overview() {
  const d = world.extent * 1.02;
  camera.fov = 42;
  camera.position.set(d * 0.68, d * 0.91, d * 0.76);
  controls.target.set(0, 0.65, 0);
  controls.update();
}
function compose() {
  const selected = $('#photo-shot').value,
    interior = selected.startsWith('room:');
  mode = interior
    ? 'interior'
    : selected === 'current'
      ? walking(session.camera)
        ? 'interior'
        : 'overview'
      : 'overview';
  $('#interior-options').hidden = !interior;
  $('#room-limit').hidden = !interior || profile.name === 'desktop';
  controls.enabled = mode === 'overview';
  if (interior) {
    const roomId = selected.slice(5),
      pose = photoCamera(project.levels[0], roomId, Number($('#photo-corner').value));
    if (!pose) {
      say('No clear camera position in this room.');
      $('#photo-shot').value = 'overview';
      compose();
      return;
    }
    camera.position.fromArray(pose.position);
    camera.fov = 72;
    const yaw = pose.yaw + (Number($('#photo-yaw').value) * Math.PI) / 180,
      pitch = (Number($('#photo-pitch').value) * Math.PI) / 180;
    camera.lookAt(
      camera.position
        .clone()
        .add(
          new THREE.Vector3(
            Math.sin(yaw) * Math.cos(pitch),
            Math.sin(pitch),
            -Math.cos(yaw) * Math.cos(pitch),
          ),
        ),
    );
  } else if (selected === 'current' && validCamera(session.camera)) {
    camera.position.fromArray(session.camera.position);
    camera.fov = session.camera.fov;
    controls.target.fromArray(session.camera.target);
    if (mode === 'overview') controls.update();
    else camera.lookAt(controls.target);
  } else overview();
  camera.updateProjectionMatrix();
  invalidate();
}
async function renderPhoto() {
  if (busy || !ready || closed || contextLost) return;
  cancelled = false;
  sceneChanged = false;
  for (const key of ['renderer', 'samples', 'rendered', 'denoised', 'seconds'])
    delete stage.dataset[key];
  setBusy(true);
  download.disabled = true;
  result.hidden = false;
  renderer.domElement.hidden = true;
  $('#photo-compose').hidden = true;
  const budget = rayBudget(profile),
    size = photoSize($('#photo-resolution').value, $('#photo-format').value, {
      maxEdge: budget.maxEdge,
    }),
    { width, height } = size,
    quality = $('#photo-quality').value,
    goal =
      quality === 'draft' || quality === 'fine' ? budget.samples[quality] : budget.samples.balanced;
  let ray: Awaited<ReturnType<typeof makeRayPhoto>> | null = null,
    trace: ReturnType<ReturnType<typeof createPhotoScene>['traceScene']> | null = null;
  try {
    result.width = width;
    result.height = height;
    const fit = fitPixels(width, height);
    result.style.width = fit.width + 'px';
    result.style.height = fit.height + 'px';
    const ctx = result.getContext('2d', { alpha: false });
    if (!ctx) throw Error('Canvas unavailable');
    ctx.fillStyle = '#242923';
    ctx.fillRect(0, 0, width, height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.toneMappingExposure = Number($('#photo-exposure').value);
    renderer.shadowMap.enabled = false;
    progress.max = goal;
    progress.value = 0;
    say('Preparing ray-traced scene…');
    const { makeRayPhoto } = await import('./photo/photo-ray.mjs');
    await nextFrame();
    if (cancelled || closed || contextLost) return;
    const roomId = $('#photo-shot').value.startsWith('room:')
      ? $('#photo-shot').value.slice(5)
      : undefined;
    trace = world.traceScene(camera, mode, $('#photo-light').value, roomId);
    activeTrace = trace;
    ray = await makeRayPhoto(THREE, renderer, trace.scene, camera, width, height, profile, {
      cancelled: () => cancelled || closed,
    });
    activeRay = ray;
    stage.dataset.renderer = 'path-tracing';
    stage.dataset.triangles = String(ray.stats.triangles);
    stage.dataset.textureSize = String(ray.stats.textureSize);
    const start = performance.now();
    let last = 0,
      stall = start;
    say('Tracing light paths…');
    while (ray.samples < goal) {
      await nextFrame();
      if (cancelled || closed || contextLost) break;
      const before = ray.samples;
      ray.step();
      if (ray.samples > before) stall = performance.now();
      if (performance.now() - stall > 45000)
        throw Error('Path tracing failed to start. Try a smaller room or resolution.');
      const complete = Math.floor(ray.samples + 1e-5);
      if (complete > last && (complete === 1 || complete % 4 === 0 || complete === goal)) {
        ray.draw(complete >= 4);
        ctx.drawImage(renderer.domElement, 0, 0, width, height);
        last = complete;
        progress.value = complete;
        stage.dataset.samples = String(complete);
      }
    }
    if (closed) return;
    if (cancelled || contextLost) {
      say(
        contextLost
          ? 'Photo studio is unavailable on this device. Your plan is safe.'
          : 'Render cancelled',
      );
      return;
    }
    if (sceneChanged) {
      say('Assets changed during rendering. Generate the photo again.');
      return;
    }
    ray.draw(true);
    ctx.drawImage(renderer.domElement, 0, 0, width, height);
    // Never publish an empty or failed GPU buffer.
    const check = ctx.getImageData(0, 0, width, height).data;
    let low = 255,
      high = 0;
    for (let i = 0; i < check.length; i += Math.max(4, 4 * Math.floor(check.length / 4000))) {
      low = Math.min(low, check[i]);
      high = Math.max(high, check[i]);
    }
    if (high - low < 3) throw Error('The path tracer returned an empty image.');
    stage.dataset.rendered = width + 'x' + height;
    stage.dataset.denoised = 'true';
    stage.dataset.seconds = ((performance.now() - start) / 1000).toFixed(1);
    download.disabled = false;
    $('#photo-compose').hidden = false;
    say('Photo ready');
  } catch (error) {
    if (!closed && !cancelled) {
      console.error('Photo tracing:', error);
      say(error instanceof Error ? error.message : 'Photo rendering failed');
      $('#photo-compose').hidden = false;
    }
  } finally {
    if (!closed) {
      ray?.dispose();
      trace?.dispose();
      activeRay = null;
      activeTrace = null;
      renderer.shadowMap.enabled = true;
      setBusy(false);
      if ((cancelled && !contextLost) || sceneChanged) invalidate();
    }
  }
}
generate.onclick = renderPhoto;
cancel.onclick = () => {
  cancelled = true;
};
download.onclick = () => {
  if (download.disabled) return;
  result.toBlob((blob) => {
    if (!blob || closed) return;
    if (blobURL) URL.revokeObjectURL(blobURL);
    blobURL = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobURL;
    a.download = safePhotoFilename(project.name);
    a.click();
  }, 'image/png');
};
async function init() {
  try {
    session = readSession(JSON.parse(sessionStorage.getItem(PHOTO_SESSION) || 'null'));
    project = validateProject(JSON.parse(localStorage.getItem('custom-home.project.v1') || 'null'));
    if (!session || session.projectId !== project.id) throw Error('Open from Project files');
    $('#photo-project').textContent = project.name;
    profile = photoProfile({
      coarse: matchMedia('(pointer:coarse)').matches,
      memory:
        'deviceMemory' in navigator && typeof navigator.deviceMemory === 'number'
          ? navigator.deviceMemory
          : 8,
      cores: navigator.hardwareConcurrency ?? 8,
    });
    stage.dataset.profile = profile.name;
    THREE = await import('three');
    const { OrbitControls } = await (import('./vendor/OrbitControls.js') as unknown as Promise<
      Pick<typeof import('three/examples/jsm/controls/OrbitControls.js'), 'OrbitControls'>
    >);
    if (closed) return;
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute('aria-label', t('Photo composition preview'));
    stage.prepend(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (closed) return;
      contextLost = true;
      cancelled = true;
      fail(Error('WebGL context lost'));
    });
    camera = new THREE.PerspectiveCamera(42, 1, 0.04, 2000);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.025;
    controls.minDistance = 0.5;
    controls.addEventListener('change', invalidate);
    world = createPhotoScene(THREE, renderer, project.levels[0], profile, invalidate);
    camera.far = Math.max(50, world.extent * 5 + 10);
    camera.updateProjectionMatrix();
    for (const r of world.rooms) {
      const o = document.createElement('option');
      o.value = 'room:' + r.id;
      o.textContent = t(r.name);
      $('#photo-shot').append(o);
    }
    if (validCamera(session.camera)) {
      $('#photo-shot option[value=current]').hidden = false;
    }
    const budget = rayBudget(profile);
    for (const edge of [
      ...new Set(
        [320, 480, 640, 960, 1280, 1600].filter((v) => v <= budget.maxEdge).concat(budget.maxEdge),
      ),
    ]) {
      const o = document.createElement('option');
      o.value = String(edge);
      o.textContent = edge + ' px';
      $('#photo-resolution').append(o);
    }
    $('#photo-resolution').value = String(Math.min(640, budget.maxEdge));
    $('#device-note').textContent =
      t('Device-limited quality') +
      ' · ' +
      budget.maxEdge +
      ' px · ' +
      budget.samples.balanced +
      ' ' +
      t('samples');
    for (const id of ['photo-shot', 'photo-corner', 'photo-yaw', 'photo-pitch'])
      $('#' + id).addEventListener('input', compose);
    for (const id of ['photo-light', 'photo-format', 'photo-exposure'])
      $('#' + id).addEventListener('input', invalidate);
    observer = new ResizeObserver(() => {
      if (!result.hidden) {
        const p = fitPixels(result.width, result.height);
        result.style.width = p.width + 'px';
        result.style.height = p.height + 'px';
      } else invalidate();
    });
    observer.observe(stage);
    compose();
    say('Loading local materials and furniture…');
    await world.ready;
    if (closed || contextLost) return;
    ready = true;
    generate.disabled = false;
    say('Composition preview — render to trace light');
    stage.dataset.assets = String(world.assetCount());
    invalidate();
  } catch (error) {
    if (!closed) fail(error);
  }
}
init();
