'use client';

import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file data'));
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Downloads a Blob on Web browsers, or saves & opens the native Share/Save sheet
 * inside the Android/iOS Capacitor APK where <a download> on blob: URLs is ignored.
 */
export async function downloadBlobFile(blob: Blob, fileName: string): Promise<void> {
  if (typeof window === 'undefined') return;

  if (Capacitor.isNativePlatform()) {
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const base64Data = await blobToBase64(blob);

    const saved = await Filesystem.writeFile({
      path: safeName,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });

    try {
      await Share.share({
        title: safeName,
        url: saved.uri,
        dialogTitle: `Save or Share ${safeName}`,
      });
    } catch (err: any) {
      const msg = String(err?.message || err || '').toLowerCase();
      if (!msg.includes('cancel')) {
        throw err;
      }
    }
    return;
  }

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}
