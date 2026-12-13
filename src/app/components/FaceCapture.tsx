import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, RefreshCw } from 'lucide-react';
import {
  averageDescriptors, cameraErrorMessage, descriptorDistance, detectFaces, faceThumbnail, grabFrame,
  loadFaceModels, mainFaces, openCamera, stopCamera,
} from '../../lib/faceApi';
import { Button, Modal } from '../ui';

/** starting = asking for the camera, models = camera is live but the models are still downloading. */
export type CameraPhase = 'off' | 'starting' | 'models' | 'ready' | 'error';

/**
 * Runs the front camera into a <video> and loads the face models alongside it.
 * Put `videoRef` on a <video autoPlay muted playsInline>. `retry` starts again after an error.
 */
// eslint-disable-next-line react-refresh/only-export-components -- the hook and the dialog share one camera lifecycle
export function useFaceCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<CameraPhase>(active ? 'starting' : 'off');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) { setPhase('off'); return; }
    let cancelled = false;
    let stream: MediaStream | null = null;
    setError('');
    setPhase('starting');
    (async () => {
      // Both at once, so the permission prompt is not held back by the model download.
      const models = loadFaceModels().then(() => null, (e: unknown) => e ?? new Error('load failed'));
      try {
        stream = await openCamera();
      } catch (e) {
        if (!cancelled) { setError(cameraErrorMessage(e)); setPhase('error'); }
        return;
      }
      if (cancelled) { stopCamera(stream); return; }
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => { /* autoPlay covers it */ });
      }
      if (cancelled) return;
      setPhase('models');
      const failed = await models;
      if (cancelled) return;
      if (failed) {
        stopCamera(stream);
        setError('Could not load the face recognition models. Check the internet connection and try again.');
        setPhase('error');
        return;
      }
      setPhase('ready');
    })();
    return () => {
      cancelled = true;
      stopCamera(stream);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the same <video> for the life of the effect
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [active, attempt]);

  return { videoRef, phase, error, retry: () => setAttempt(n => n + 1) };
}

export interface FaceCaptureResult {
  /** 128-number faceprint, the average of the samples taken. */
  descriptor: number[];
  /** Small square JPEG data URL of the face. */
  thumb: string;
}

const SAMPLES = 3;
/** Samples of one enrolment further apart than this mean the person moved or changed: start again. */
const SAMPLE_SPREAD = 0.45;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

interface Props {
  open: boolean;
  title: string;
  subtitle?: string;
  /** Called with the captured face. Return a message to refuse it (shown in the dialog), nothing to accept. */
  onCapture: (result: FaceCaptureResult) => string | void;
  onClose: () => void;
}

/** Camera dialog that enrols one face: three captures of exactly one face, averaged into a faceprint. */
export const FaceCapture: React.FC<Props> = ({ open, title, subtitle, onCapture, onClose }) => (
  <Modal open={open} onClose={onClose} className="max-w-md">
    <CaptureBody title={title} subtitle={subtitle} onCapture={onCapture} onClose={onClose} />
  </Modal>
);

const CaptureBody: React.FC<Omit<Props, 'open'>> = ({ title, subtitle, onCapture, onClose }) => {
  const { videoRef, phase, error, retry } = useFaceCamera(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [problem, setProblem] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const capture = async () => {
    if (busy || phase !== 'ready') return;
    setBusy(true);
    setProblem('');
    try {
      const samples: number[][] = [];
      let thumb = '';
      for (let i = 0; i < SAMPLES; i++) {
        if (!alive.current) return;
        setProgress(`Capturing ${i + 1} of ${SAMPLES}… hold still`);
        const frame = grabFrame(videoRef.current);
        if (!frame) { setProblem('The camera is not ready yet. Try again in a moment.'); return; }
        const faces = mainFaces(await detectFaces(frame));
        if (!faces.length) { setProblem('No face found. Face the camera in good light and try again.'); return; }
        if (faces.length > 1) { setProblem('More than one face is in view. Only the person being enrolled should be in front of the camera.'); return; }
        samples.push(faces[0].descriptor);
        thumb = faceThumbnail(frame, faces[0].box);
        if (i < SAMPLES - 1) await wait(350);
      }
      for (let i = 0; i < samples.length; i++) {
        for (let j = i + 1; j < samples.length; j++) {
          if (descriptorDistance(samples[i], samples[j]) > SAMPLE_SPREAD) {
            setProblem('The captures did not agree with each other. Hold still, look straight at the camera and try again.');
            return;
          }
        }
      }
      if (!alive.current) return;
      const refused = onCapture({ descriptor: averageDescriptors(samples), thumb });
      if (refused) setProblem(refused);
    } catch (e) {
      setProblem(e instanceof Error && e.message ? e.message : 'The face check failed. Please try again.');
    } finally {
      if (alive.current) { setBusy(false); setProgress(''); }
    }
  };

  const overlay = phase === 'error' ? error
    : phase === 'starting' ? 'Starting the camera…'
    : phase === 'models' ? 'Loading face recognition… (first time takes a few seconds)'
    : busy ? progress : '';

  return (
    <>
      <h2 className="text-[16px] font-semibold">{title}</h2>
      {subtitle && <p className="mt-1 text-[13px] text-ink-2">{subtitle}</p>}
      <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-lg bg-gray-950 text-white">
        <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
        {phase === 'ready' && !busy && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="h-[62%] w-[42%] rounded-[50%] border-2 border-white/70" />
          </div>
        )}
        {overlay && (
          <div className={`absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-[14px] ${phase === 'ready' ? 'bg-black/40' : 'bg-gray-950/85'}`}>
            {phase !== 'error' && <Loader2 size={22} className="animate-spin" />}
            <span className={phase === 'error' ? 'text-red-200' : ''}>{overlay}</span>
          </div>
        )}
      </div>
      <div role="status" className="mt-3 min-h-[20px] text-[13px]">
        {problem
          ? <span className="text-red-600">{problem}</span>
          : <span className="text-ink-3">One person only, face inside the oval, no cap or mask. Three quick captures are taken.</span>}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        {phase === 'error'
          ? <Button icon={<RefreshCw size={16} />} onClick={retry}>Try again</Button>
          : <Button icon={<Camera size={16} />} onClick={capture} loading={busy} disabled={phase !== 'ready'}>Capture face</Button>}
      </div>
    </>
  );
};
