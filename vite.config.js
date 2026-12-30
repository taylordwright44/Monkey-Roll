import { defineConfig } from 'vite';
import { cpSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
// (three's Draco and Basis decoders, next to a build: render/assets.js)
const libs = { name: 'libs', apply: 'build', closeBundle() { for ( const d of [ 'draco/gltf', 'basis' ] ) cpSync( resolve( import.meta.dirname, 'node_modules/three/examples/jsm/libs', d ), resolve( import.meta.dirname, 'dist/libs', d ), { recursive: true } ); } };
// (base './': works at any address, GitHub Pages' /repo/ included; es2022: top-level await)
// (__BUILD__: which commit this is; open games are listed for the same one only: net/lobbies.js)
const commit = () => { try { return execSync( 'git rev-parse --short HEAD', { cwd: import.meta.dirname, stdio: [ 'ignore', 'pipe', 'ignore' ] } ).toString().trim(); } catch { return ''; } };
export default defineConfig( ( { command } ) => ( { define: { __BUILD__: JSON.stringify( command === 'serve' ? 'dev' : commit() ) }, base: './', plugins: [ libs ], server: { port: 5181, strictPort: true }, build: { target: 'es2022', chunkSizeWarningLimit: 2000 } } ) );
