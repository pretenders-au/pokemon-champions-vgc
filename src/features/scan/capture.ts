import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { normalizeImageBlob } from './imageLoading';

async function captureImage(source: CameraSource, opts: { catchNative?: boolean; capture?: string } = {}): Promise<Blob | null> {
  let blob: Blob | null;
  if (Capacitor.isNativePlatform()) {
    try {
      const photo = await Camera.getPhoto({ resultType: CameraResultType.Uri, source, quality: 90 });
      blob = photo.webPath ? await (await fetch(photo.webPath)).blob() : null;
    } catch (err) {
      if (!opts.catchNative) throw err;
      blob = null; // user cancelled or denied permission
    }
  } else {
    blob = await new Promise<Blob | null>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (opts.capture) input.setAttribute('capture', opts.capture); // hint the rear camera on mobile web
      input.onchange = () => resolve(input.files?.[0] ?? null);
      input.click();
    });
  }
  // Normalize at pickup so scan, crop previews, and retries all get a
  // browser-displayable blob (HEIC -> PNG).
  return blob && (await normalizeImageBlob(blob));
}

export const pickImage = (): Promise<Blob | null> => captureImage(CameraSource.Photos);

export const takePhoto = (): Promise<Blob | null> =>
  captureImage(CameraSource.Camera, { catchNative: true, capture: 'environment' });
