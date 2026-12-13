// Face recognition in the browser, for attendance. Wraps @vladmandic/face-api and loads it lazily
// (dynamic import), so the library and its models are fetched only when a camera screen opens.
// The model weights are served from /public/models; nothing is sent to an outside service.
//
// Flow: enrol once (a 128-number faceprint is stored on the employee), then at the kiosk compute the
// faceprint of the person in front of the camera and find the nearest enrolled one by Euclidean distance.

type FaceApi = typeof import('@vladmandic/face-api');

/** Same person when the distance is at or below this. The library default is 0.6; 0.55 is a little stricter. */
export const FACE_MATCH_THRESHOLD = 0.55;
/**
 * Picking one person out of many is harder than checking one: two people who look alike can both be
 * under the threshold. When the two nearest are this close to each other, nobody is punched.
 */
export const FACE_AMBIGUITY_MARGIN = 0.08;
/** A new enrolment this close to someone else's faceprint is treated as the same person and refused. */
export const FACE_DUPLICATE_THRESHOLD = 0.4;

const MODEL_URL = `${import.meta.env.BASE_URL}models`;

let faceapiPromise: Promise<FaceApi> | null = null;
let modelsPromise: Promise<void> | null = null;

function getFaceApi(): Promise<FaceApi> {
  // The browser ESM build, named explicitly: the package "main" is the Node build.
  if (!faceapiPromise) {
    faceapiPromise = (import('@vladmandic/face-api/dist/face-api.esm.js') as unknown as Promise<FaceApi>)
      .catch(e => { faceapiPromise = null; throw e; });
  }
  return faceapiPromise;
}

/** WebGL when it works (fast), CPU otherwise, so recognition still runs on phones with a weak GPU driver. */
async function initBackend(faceapi: FaceApi): Promise<void> {
  const tf = faceapi.tf as unknown as { setBackend: (b: string) => Promise<boolean>; ready: () => Promise<void> };
  for (const b of ['webgl', 'cpu']) {
    try {
      if (await tf.setBackend(b)) { await tf.ready(); return; }
    } catch { /* try the next backend */ }
  }
  await tf.ready();
}

const detectorOptions = (faceapi: FaceApi) => new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });

/**
 * Run each network once on a blank image. The first run compiles the WebGL programs, which takes
 * seconds; doing it while the screen still says "loading" keeps the first real scan fast.
 */
async function warmUp(faceapi: FaceApi): Promise<void> {
  try {
    const blank = document.createElement('canvas');
    blank.width = blank.height = 160;
    blank.getContext('2d')?.fillRect(0, 0, 160, 160);
    await faceapi.detectAllFaces(blank, detectorOptions(faceapi));
    await faceapi.nets.faceLandmark68Net.detectLandmarks(blank);
    await faceapi.nets.faceRecognitionNet.computeFaceDescriptor(blank);
  } catch { /* only a speed-up: recognition still works without it */ }
}

/** Load the detector, landmark and recognition models once. A failed load can be retried. */
export function loadFaceModels(): Promise<void> {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const faceapi = await getFaceApi();
      await initBackend(faceapi);
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      await warmUp(faceapi);
    })().catch(e => { modelsPromise = null; throw e; });
  }
  return modelsPromise;
}

export interface DetectedFace {
  /** 128-number faceprint. */
  descriptor: number[];
  box: { x: number; y: number; width: number; height: number };
}

/** Every face in the frame with its faceprint, largest first. */
export async function detectFaces(input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement): Promise<DetectedFace[]> {
  const faceapi = await getFaceApi();
  await loadFaceModels();
  const found = await faceapi
    .detectAllFaces(input, detectorOptions(faceapi))
    .withFaceLandmarks()
    .withFaceDescriptors();
  return found
    .map(f => {
      const b = f.detection.box;
      return { descriptor: Array.from(f.descriptor), box: { x: b.x, y: b.y, width: b.width, height: b.height } };
    })
    .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
}

/** The faces that count: small faces far behind the person at the camera are ignored. */
export function mainFaces(faces: DetectedFace[]): DetectedFace[] {
  if (faces.length < 2) return faces;
  const biggest = faces[0].box.width * faces[0].box.height;
  return faces.filter(f => f.box.width * f.box.height >= biggest * 0.35);
}

/** Euclidean distance between two faceprints: 0 is identical, smaller is more alike. */
export function descriptorDistance(a: number[], b: number[]): number {
  if (!a || !b || a.length !== b.length || !a.length) return Number.POSITIVE_INFINITY;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/** Mean of several faceprints of one person, rounded to keep the stored row small. */
export function averageDescriptors(list: number[][]): number[] {
  const out = new Array<number>(list[0].length).fill(0);
  for (const d of list) for (let i = 0; i < out.length; i++) out[i] += d[i] / list.length;
  return out.map(v => Math.round(v * 1e5) / 1e5);
}

export const isDescriptor = (d: unknown): d is number[] => Array.isArray(d) && d.length === 128;

export interface FaceCandidate { id: number; descriptor: number[] }
export interface FaceMatch {
  id: number;
  distance: number;
  /** The next closest other person, if any. */
  runnerUp: { id: number; distance: number } | null;
}

/** The nearest enrolled faceprint. The caller decides whether the distance is close enough. */
export function nearestFace(descriptor: number[], candidates: FaceCandidate[]): FaceMatch | null {
  const ranked = candidates
    .map(c => ({ id: c.id, distance: descriptorDistance(descriptor, c.descriptor) }))
    .filter(c => Number.isFinite(c.distance))
    .sort((a, b) => a.distance - b.distance);
  if (!ranked.length) return null;
  return { ...ranked[0], runnerUp: ranked[1] ?? null };
}

/** A plain reading of a match distance: 1 - distance as a percentage. */
export const similarityPercent = (distance: number) => Math.max(0, Math.min(100, Math.round((1 - distance) * 100)));
export const matchQuality = (distance: number) => (distance <= 0.4 ? 'Strong match' : distance <= 0.5 ? 'Good match' : 'Fair match');

/* ----------------------------------- camera ----------------------------------- */

/** Open the front camera. Browsers only allow this on HTTPS (or localhost). */
export async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(window.isSecureContext
      ? 'This browser cannot open the camera.'
      : 'The camera only works on a secure (https) address. Open this page with https://');
  }
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
}

export function stopCamera(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach(t => t.stop());
}

/** A message a person can act on for a camera failure. */
export function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera permission is blocked. Allow the camera for this site in the browser settings, then try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'The camera is being used by another app. Close it and try again.';
  return err instanceof Error && err.message ? err.message : 'Could not start the camera.';
}

/** The current video frame as a canvas (not mirrored), or null while the camera is still starting. */
export function grabFrame(video: HTMLVideoElement | null): HTMLCanvasElement | null {
  if (!video || !video.videoWidth || !video.videoHeight) return null;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** A square JPEG of the face cut from a frame, at most `size` pixels wide, as a data URL. */
export function faceThumbnail(frame: HTMLCanvasElement, box: DetectedFace['box'], size = 160): string {
  const side = Math.min(Math.max(box.width, box.height) * 1.6, frame.width, frame.height);
  const sx = Math.max(0, Math.min(frame.width - side, box.x + box.width / 2 - side / 2));
  const sy = Math.max(0, Math.min(frame.height - side, box.y + box.height / 2 - side / 2));
  const out = document.createElement('canvas');
  out.width = out.height = Math.round(Math.min(size, side));
  out.getContext('2d')?.drawImage(frame, sx, sy, side, side, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.7);
}
