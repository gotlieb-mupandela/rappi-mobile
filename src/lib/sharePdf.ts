import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type SaveToDownloads = {
  saveAsync(filename: string, bytes: Uint8Array, mimeType: string): Promise<void>;
};

function safeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? 'quotation.pdf';
  const cleaned = base.replace(/[^A-Za-z0-9._ -]/g, '');
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : 'quotation.pdf';
}

function downloadInBrowser(bytes: Uint8Array, filename: string): void {
  const web = globalThis as {
    document?: {
      createElement: (tag: string) => {
        href: string;
        download: string;
        click: () => void;
        remove: () => void;
      };
      body: { appendChild: (node: unknown) => void };
    };
    URL?: { createObjectURL: (blob: Blob) => string; revokeObjectURL: (url: string) => void };
  };
  const documentRef = web.document;
  const urlApi = web.URL;
  if (!documentRef || !urlApi) {
    throw new Error('Downloading is not available on this device.');
  }
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = urlApi.createObjectURL(blob);
  const anchor = documentRef.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  documentRef.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  urlApi.revokeObjectURL(url);
}

/** Saves the PDF. The browser downloads it. Android puts it in the Downloads folder. */
export async function sharePdf(bytes: Uint8Array, filename: string): Promise<void> {
  const name = safeFilename(filename);
  if (Platform.OS === 'web') {
    downloadInBrowser(bytes, name);
    return;
  }
  const saver = requireOptionalNativeModule<SaveToDownloads>('SaveToDownloads');
  if (saver) {
    await allowDownloadNotification();
    await saver.saveAsync(name, bytes, 'application/pdf');
    return;
  }
  if (await saveInPublicDownloads(name, bytes)) return;
  throw new Error('Downloading needs the latest app build.');
}

async function saveInPublicDownloads(name: string, bytes: Uint8Array): Promise<boolean> {
  try {
    const { File } = await import('expo-file-system');
    const file = new File('file:///storage/emulated/0/Download', name);
    file.create({ overwrite: true, intermediates: true });
    file.write(bytes);
    return file.exists;
  } catch {
    return false;
  }
}

async function allowDownloadNotification(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    const Notifications = await import('expo-notifications');
    const current = await Notifications.getPermissionsAsync();
    if (current.status === 'undetermined') {
      await Notifications.requestPermissionsAsync();
    }
  } catch {
    // The file is still saved when notifications are unavailable.
  }
}
