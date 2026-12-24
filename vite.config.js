import { defineConfig } from 'vite';
// (base './': works at any address, GitHub Pages' /repo/ included; es2022: top-level await)
export default defineConfig( { base: './', server: { port: 5181, strictPort: true }, build: { target: 'es2022', chunkSizeWarningLimit: 2000 } } );
