// Global type definitions for Supabase Edge Functions

declare global {
  namespace Deno {
    export interface Env {
      get(key: string): string | undefined;
    }
    export const env: Env;
  }

  // Web API globals
  const console: Console;
  const JSON: JSON;
  const Error: ErrorConstructor;
  const Response: {
    new(body?: BodyInit | null, init?: ResponseInit): Response;
  };
  const Request: {
    new(input: RequestInfo | URL, init?: RequestInit): Request;
  };

  interface Console {
    log(...data: any[]): void;
    error(...data: any[]): void;
    warn(...data: any[]): void;
    info(...data: any[]): void;
  }

  interface JSON {
    parse(text: string, reviver?: (this: any, key: string, value: any) => any): any;
    stringify(value: any, replacer?: (this: any, key: string, value: any) => any, space?: string | number): string;
  }

  interface ErrorConstructor {
    new(message?: string): Error;
    (message?: string): Error;
  }

  interface Error {
    name: string;
    message: string;
    stack?: string;
  }

  interface Response {
    readonly body: ReadableStream<Uint8Array> | null;
    readonly bodyUsed: boolean;
    readonly headers: Headers;
    readonly ok: boolean;
    readonly redirected: boolean;
    readonly status: number;
    readonly statusText: string;
    readonly type: ResponseType;
    readonly url: string;
    clone(): Response;
    arrayBuffer(): Promise<ArrayBuffer>;
    blob(): Promise<Blob>;
    formData(): Promise<FormData>;
    json(): Promise<any>;
    text(): Promise<string>;
  }

  interface Request {
    readonly body: ReadableStream<Uint8Array> | null;
    readonly bodyUsed: boolean;
    readonly cache: RequestCache;
    readonly credentials: RequestCredentials;
    readonly destination: RequestDestination;
    readonly headers: Headers;
    readonly integrity: string;
    readonly keepalive: boolean;
    readonly method: string;
    readonly mode: RequestMode;
    readonly redirect: RequestRedirect;
    readonly referrer: string;
    readonly referrerPolicy: ReferrerPolicy;
    readonly signal: AbortSignal;
    readonly url: string;
    clone(): Request;
    arrayBuffer(): Promise<ArrayBuffer>;
    blob(): Promise<Blob>;
    formData(): Promise<FormData>;
    json(): Promise<any>;
    text(): Promise<string>;
  }
}

// Module declarations for external dependencies
declare module "https://deno.land/std@0.168.0/http/server.ts" {
  export function serve(handler: (request: Request) => Response | Promise<Response>): void;
  export interface ServeOptions {
    port?: number;
    hostname?: string;
    signal?: AbortSignal;
  }
}

declare module "https://esm.sh/@supabase/supabase-js@2" {
  export function createClient(url: string, key: string, options?: any): any;
  export interface SupabaseClient {
    from(table: string): any;
    auth: any;
    storage: any;
  }
}

// Suppress module resolution errors
declare module "*.ts" {
  const content: any;
  export default content;
}

export {};
