/**
 * Location of the built SPA (backend/public).
 *
 * Works both from source (backend/lib, under ts-node in tests) and from the
 * compiled layout (backend/dist/lib, in the Docker image), where the SPA is
 * copied to backend/public next to dist/.
 */
import fs from 'fs';
import path from 'path';

const CANDIDATES = [
  path.resolve(__dirname, '..', 'public'),
  path.resolve(__dirname, '..', '..', 'public'),
];

export function resolvePublicDir(): string {
  return CANDIDATES.find((dir) => fs.existsSync(dir)) ?? CANDIDATES[0];
}
