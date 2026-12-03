// Node's Buffer is explicitly provided by the Code sandbox. Avoid importing
// node:buffer (not allowlisted); this is only the dependency's ASCII fast path.
export const isAscii = (bytes) => bytes.every((byte) => byte < 128);
