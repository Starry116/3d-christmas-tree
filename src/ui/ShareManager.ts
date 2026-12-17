export type SavePlan = 'download' | 'preview';
export type SharePlan = 'native-file' | 'preview';

const FILE_NAME = 'starlight-christmas-blessing.png';

export function needsManualSave(userAgent: string): boolean {
  return /iPad|iPhone|iPod|MicroMessenger/i.test(userAgent);
}

export function planSave(userAgent: string): SavePlan {
  return needsManualSave(userAgent) ? 'preview' : 'download';
}

export function planShare(canShareFile: boolean): SharePlan {
  return canShareFile ? 'native-file' : 'preview';
}

export function saveGuidance(userAgent: string): string {
  if (/MicroMessenger/i.test(userAgent)) return '微信内请长按图片保存到相册，再发送给朋友。';
  if (/iPad|iPhone|iPod/i.test(userAgent)) return '长按图片即可保存到相册。';
  return '如果没有开始下载，请长按或右键图片保存。';
}

export function shareGuidance(userAgent: string): string {
  if (/MicroMessenger/i.test(userAgent)) {
    return '微信内无法直接调起系统分享。请长按图片保存后，再发送给朋友。';
  }
  return '当前浏览器无法直接调起系统分享。请长按图片保存后，再发送给朋友。';
}

export function canShareFiles(files: File[]): boolean {
  if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

export async function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((value) => resolve(value), 'image/png');
  });
  if (blob) return blob;
  const response = await fetch(canvas.toDataURL('image/png'));
  return response.blob();
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function isManualSaveDevice(): boolean {
  const ua = navigator.userAgent || '';
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return needsManualSave(ua) || iPadOS;
}

export class ShareManager {
  constructor(
    private readonly ui: {
      showPreview: (url: string, message: string) => void;
      toast: (message: string) => void;
    },
  ) {}

  async save(canvas: HTMLCanvasElement): Promise<void> {
    const blob = await canvasToBlob(canvas);
    if (isManualSaveDevice() || planSave(navigator.userAgent || '') === 'preview') {
      this.ui.showPreview(URL.createObjectURL(blob), saveGuidance(navigator.userAgent || ''));
      return;
    }
    triggerDownload(blob, FILE_NAME);
    this.ui.toast('已开始下载祝福图片。若没有看到下载，请长按预览图保存。');
  }

  async share(canvas: HTMLCanvasElement): Promise<void> {
    const blob = await canvasToBlob(canvas);
    const file = new File([blob], FILE_NAME, { type: 'image/png' });
    if (planShare(canShareFiles([file])) === 'native-file') {
      try {
        await navigator.share({
          files: [file],
          title: 'MERRY CHRISTMAS',
          text: '愿星光照亮你的每一个冬日。',
        });
        return;
      } catch (error) {
        if (isAbortError(error)) return;
      }
    }
    this.ui.showPreview(URL.createObjectURL(blob), shareGuidance(navigator.userAgent || ''));
  }
}
