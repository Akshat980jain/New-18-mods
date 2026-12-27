/// <reference types="vite/client" />

declare module 'virtual:mod-bundle' {
  export const MOD_FILES: {
    path: string;
    content: string;
    isBinary: boolean;
  }[];
  export const ROOT_WORKFLOW_YAML: string;
}
