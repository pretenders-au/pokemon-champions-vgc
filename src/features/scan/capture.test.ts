// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const isNativePlatform = vi.fn(() => false);
const getPhoto = vi.fn();

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => isNativePlatform() },
}));
vi.mock('@capacitor/camera', () => ({
  Camera: { getPhoto: (...args: unknown[]) => getPhoto(...args) },
  CameraResultType: { Uri: 'uri' },
  CameraSource: { Photos: 'PHOTOS', Camera: 'CAMERA' },
}));
vi.mock('./imageLoading', () => ({
  normalizeImageBlob: vi.fn(async (b: Blob) => b),
}));

import { pickImage, takePhoto } from './capture';

describe('capture (pickImage / takePhoto)', () => {
  beforeEach(() => {
    isNativePlatform.mockReset().mockReturnValue(false);
    getPhoto.mockReset();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('web pickImage creates file input without capture attribute', async () => {
    const file = new File(['abc'], 'a.png', { type: 'image/png' });
    let created: HTMLInputElement | null = null;
    const orig = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag);
      if (tag === 'input') {
        created = el as HTMLInputElement;
        vi.spyOn(el, 'click').mockImplementation(() => {
          Object.defineProperty(el, 'files', { value: [file], configurable: true });
          (el as HTMLInputElement).onchange?.(new Event('change'));
        });
      }
      return el;
    });

    const blob = await pickImage();
    expect(blob).toBe(file);
    expect(created!.getAttribute('capture')).toBeNull();
  });

  it('web takePhoto sets capture="environment"', async () => {
    const file = new File(['abc'], 'cam.png', { type: 'image/png' });
    let created: HTMLInputElement | null = null;
    const orig = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag);
      if (tag === 'input') {
        created = el as HTMLInputElement;
        vi.spyOn(el, 'click').mockImplementation(() => {
          Object.defineProperty(el, 'files', { value: [file], configurable: true });
          (el as HTMLInputElement).onchange?.(new Event('change'));
        });
      }
      return el;
    });

    const blob = await takePhoto();
    expect(blob).toBe(file);
    expect(created!.getAttribute('capture')).toBe('environment');
  });

  it('native pickImage uses Photos source and propagates cancellation error; takePhoto uses Camera source and returns null on cancel', async () => {
    isNativePlatform.mockReturnValue(true);
    const fetched = new Blob(['img']);
    vi.stubGlobal('fetch', vi.fn(async () => ({ blob: async () => fetched })));

    getPhoto.mockResolvedValueOnce({ webPath: 'capacitor://photo.png' });
    expect(await pickImage()).toBe(fetched);
    expect(getPhoto).toHaveBeenLastCalledWith({ resultType: 'uri', source: 'PHOTOS', quality: 90 });

    getPhoto.mockRejectedValueOnce(new Error('cancelled'));
    await expect(pickImage()).rejects.toThrow('cancelled');

    getPhoto.mockRejectedValueOnce(new Error('cancelled'));
    expect(await takePhoto()).toBeNull();
    expect(getPhoto).toHaveBeenLastCalledWith({ resultType: 'uri', source: 'CAMERA', quality: 90 });
  });
});
