// What the Worker imports that is not code, and the little of Cloudflare's runtime it uses.
declare module '*.woff' {
  const bytes: ArrayBuffer;
  export default bytes;
}

declare module '*.wasm' {
  const compiled: WebAssembly.Module;
  export default compiled;
}

declare module '*.svg' {
  const markup: string;
  export default markup;
}

declare module 'opentype.js' {
  const opentype: { parse(bytes: ArrayBuffer): import('../src/share/outline.ts').Face };
  export default opentype;
}

interface CacheStorage {
  /** Cloudflare's cache at the edge. */
  readonly default: Cache;
}
