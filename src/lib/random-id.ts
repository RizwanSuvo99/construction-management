/** Eight random hex characters. `crypto.randomUUID` is missing on plain http network addresses; this works everywhere. */
export const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => byte.toString(16).padStart(2, "0")).join("");
