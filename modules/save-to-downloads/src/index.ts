import { requireOptionalNativeModule } from 'expo-modules-core';

export type SaveToDownloadsModule = {
  saveAsync(filename: string, bytes: Uint8Array, mimeType: string): Promise<void>;
};

export default requireOptionalNativeModule<SaveToDownloadsModule>('SaveToDownloads');
