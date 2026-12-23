// copy-mediapipe.mjs — copy the MediaPipe WebAssembly runtime from node_modules into
// public/mediapipe/wasm so the app serves it itself (offline, no CDN). Runs before dev/build.
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const to = join(root, 'public', 'mediapipe', 'wasm');
mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
console.log('Copied MediaPipe wasm →', to);
