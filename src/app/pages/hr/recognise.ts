/** One face check against the enrolled employees: shared by the ERP's kiosk page and the attendance app. */
import { employees, type Employee } from '../../data/hr';
import {
  FACE_AMBIGUITY_MARGIN, FACE_MATCH_THRESHOLD, detectFaces, grabFrame, isDescriptor, mainFaces, nearestFace,
} from '../../../lib/faceApi';

export type Recognition =
  | { kind: 'match'; employee: Employee; distance: number }
  /** The camera has no frame yet. */
  | { kind: 'notReady' }
  /** Nobody in view. */
  | { kind: 'empty' }
  | { kind: 'problem'; title: string; hint: string };

/** Who is in front of the camera right now. Nobody is ever guessed: an unsure match is a problem. */
export async function recogniseFace(video: HTMLVideoElement | null): Promise<Recognition> {
  const frame = grabFrame(video);
  if (!frame) return { kind: 'notReady' };
  const faces = mainFaces(await detectFaces(frame));
  if (!faces.length) return { kind: 'empty' };
  if (faces.length > 1) return { kind: 'problem', title: 'More than one face in view', hint: 'One person at a time, please.' };
  // Read the store now, not from the last render: another device may have enrolled someone since.
  const people = employees.all().filter(e => e.active && isDescriptor(e.faceDescriptor));
  const best = nearestFace(faces[0].descriptor, people.map(e => ({ id: e.id, descriptor: e.faceDescriptor as number[] })));
  if (!best) return { kind: 'problem', title: 'No faces are enrolled yet', hint: 'Enrol each person first, then they can punch here.' };
  if (best.distance > FACE_MATCH_THRESHOLD) {
    return {
      kind: 'problem', title: 'Face not recognised',
      hint: `The closest enrolled face is at distance ${best.distance.toFixed(2)}; a match needs ${FACE_MATCH_THRESHOLD} or less. Try again in better light.`,
    };
  }
  const who = people.find(e => e.id === best.id)!;
  const other = best.runnerUp && best.runnerUp.distance <= FACE_MATCH_THRESHOLD
    && best.runnerUp.distance - best.distance < FACE_AMBIGUITY_MARGIN ? people.find(e => e.id === best.runnerUp!.id) : undefined;
  if (other) return { kind: 'problem', title: 'Not sure who this is', hint: `It could be ${who.name} or ${other.name}. Nobody was punched.` };
  return { kind: 'match', employee: who, distance: best.distance };
}

/** Next free employee code after the highest EMPnnn in use. */
export function nextEmployeeCode(list: Employee[] = employees.all()): string {
  const top = list.reduce((m, e) => Math.max(m, Number(/^EMP(\d+)$/i.exec(e.code)?.[1] ?? 0)), 100);
  return `EMP${top + 1}`;
}

/** The enrolled person a new faceprint already belongs to, if any (so one face is never two people). */
export function faceOwner(descriptor: number[], exceptId?: number): Employee | undefined {
  const others = employees.all().filter(e => e.id !== exceptId && isDescriptor(e.faceDescriptor));
  const near = nearestFace(descriptor, others.map(e => ({ id: e.id, descriptor: e.faceDescriptor as number[] })));
  return near && near.distance <= FACE_MATCH_THRESHOLD ? others.find(e => e.id === near.id) : undefined;
}
