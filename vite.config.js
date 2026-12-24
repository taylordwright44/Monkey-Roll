import { defineConfig } from 'vite';
import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
// (three's Draco and Basis decoders, next to a build: render/assets.js)
const libs = { name: 'libs', apply: 'build', closeBundle() { for ( const d of [ 'draco/gltf', 'basis' ] ) cpSync( resolve( import.meta.dirname, 'node_modules/three/examples/jsm/libs', d ), resolve( import.meta.dirname, 'dist/libs', d ), { recursive: true } ); } };
// (base './': works at any address, GitHub Pages' /repo/ included; es2022: top-level await)
export default defineConfig( { base: './', plugins: [ libs ], server: { port: 5181, strictPort: true }, build: { target: 'es2022', chunkSizeWarningLimit: 2000 } } );
