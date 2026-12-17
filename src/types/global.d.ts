import type { NovaCutApi } from '../../electron/preload';

declare global {
  interface Window {
    novacut: NovaCutApi;
  }
}

export {};
