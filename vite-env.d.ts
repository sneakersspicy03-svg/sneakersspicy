/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_OTA_UPDATES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}