/// <reference path="../global.d.ts" />

declare global {
  namespace Deno {
    export interface Env {
      get(key: string): string | undefined;
    }
    export const env: Env;
  }
}

export {};
