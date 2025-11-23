export interface ElectronAPI {
  platform: string;
  versions: NodeJS.ProcessVersions;
  minimize: () => void;
  maximize: () => void;
  close: () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

