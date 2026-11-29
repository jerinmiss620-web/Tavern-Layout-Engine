import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function buildSessionPageRegistryBundle(moduleSource) {
  const markerStart = '  /* TLE_SESSION_PAGE_REGISTRY_START */';
  const markerEnd = '  /* TLE_SESSION_PAGE_REGISTRY_END */';
  const exportLine = 'export function createSessionPageRegistry(';
  if (moduleSource.split(exportLine).length !== 2) {
    throw new Error('session-page-registry.js must export createSessionPageRegistry exactly once');
  }
  const body = moduleSource.replace(exportLine, 'function createSessionPageRegistry(');
  const indented = body.split('\n').map(line => '  ' + line).join('\n');
  return markerStart + '\n'
    + '  const TLESessionPageRegistryBundle = (() => {\n'
    + indented + '\n'
    + '    return { createSessionPageRegistry };\n'
    + '  })();\n'
    + markerEnd;
}

const direct = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (direct) {
  throw new Error('Use scripts/build-core.mjs as the single Core build entry point.');
}
