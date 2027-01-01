import { bakeLight, type LightScene } from '../domain/light-volume.mjs';
export interface LightJob {
  id: number;
  scene: LightScene;
  rays: number;
  spacing: number;
}
const port = self as unknown as {
  onmessage: ((e: MessageEvent<LightJob>) => void) | null;
  postMessage: (data: unknown, transfer?: Transferable[]) => void;
};
port.onmessage = ({ data: { id, scene, rays, spacing } }) => {
  const start = performance.now();
  // A coarse result within a moment, then the real one.
  for (const draft of [true, false]) {
    const volume = bakeLight(
      scene,
      draft ? { rays: 24, spacing: spacing * 1.7, bounces: 2 } : { rays, spacing },
    );
    port.postMessage(
      { id, volume, draft, ms: performance.now() - start },
      volume ? volume.channels.map((c) => c.buffer) : [],
    );
  }
};
