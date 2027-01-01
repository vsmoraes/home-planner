import { bakeLight, type LightScene } from '../domain/light-volume.mjs';
const port = self as unknown as {
  onmessage:
    | ((e: MessageEvent<{ id: number; scene: LightScene; rays: number; spacing: number }>) => void)
    | null;
  postMessage: (data: unknown, transfer?: Transferable[]) => void;
};
port.onmessage = ({ data }) => {
  const start = performance.now(),
    volume = bakeLight(data.scene, { rays: data.rays, spacing: data.spacing });
  port.postMessage(
    { id: data.id, volume, ms: performance.now() - start },
    volume ? volume.channels.map((c) => c.buffer) : [],
  );
};
