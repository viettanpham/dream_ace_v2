import { startMapFx, type MapFxState } from './mapFxRunner';

// In a thread of its own the effects keep moving while the game works out a world tick
let fx: ReturnType<typeof startMapFx> | null = null;
self.onmessage = ({ data }: MessageEvent<OffscreenCanvas | MapFxState>) => {
  if (data instanceof OffscreenCanvas) fx = startMapFx(data);
  else fx?.update(data);
};
