import { pickImage, takePhoto } from './capture';

export type CaptureSourceKind = 'file' | 'mediaProjection' | 'camera';

export interface CapturedFrame {
  blob: Blob;
  sourceKind: CaptureSourceKind;
  capturedAt: number;
}

export interface CaptureSource {
  readonly kind: CaptureSourceKind;
  isAvailable(): Promise<boolean>;
  /** Resolves to a frame, or null if the user cancelled. */
  capture(): Promise<CapturedFrame | null>;
}

const makeSource = (kind: CaptureSourceKind, pick: () => Promise<Blob | null>): CaptureSource => ({
  kind,
  isAvailable: async () => true,
  async capture() {
    const blob = await pick();
    return blob ? { blob, sourceKind: kind, capturedAt: Date.now() } : null;
  },
});

export const filePickerSource = makeSource('file', pickImage);
export const cameraSource = makeSource('camera', takePhoto);
