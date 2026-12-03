// The shared pipeline clones only JSON snapshots and arrays. Do not install a
// global or pretend this is a general structured-clone implementation.
export const cloneJson = (value) => JSON.parse(JSON.stringify(value));
