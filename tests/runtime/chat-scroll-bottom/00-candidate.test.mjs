import { buildRuntimeArtifacts } from '../../../scripts/build-runtime-feed.mjs';
import { gzipSync } from 'node:zlib';
// Temporary build output for staging the public, immutable candidate on this branch.
const [artifact] = await buildRuntimeArtifacts({packageId: 'chat.scroll-bottom', write:false});
console.log('TLE-candidate',artifact.sha256,artifact.size_bytes);
const payload = gzipSync(artifact.source).toString('base64');
for(let i=0;i<payload.length;i+=600) console.log('TLE-chunk',i,payload.slice(i,i+600));
