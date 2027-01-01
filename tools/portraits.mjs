// The small pictures of who can be in the ball, out of how they're drawn: node tools/portraits.mjs  (the dev server on 5181, ffmpeg) → public/models/<id>.webp
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openChrome } from './chrome.mjs';
import { CHARACTERS } from '../src/game/characters.js';
const c = await openChrome( { size: '900,800', limit: 40 } ), dir = mkdtempSync( join( tmpdir(), 'faces-' ) );
try { const t = await c.tab( 'http://localhost:5181/tools/creatures.html' ); await t.until( '!!window.ok', 20000 ); for ( const id of Object.keys( CHARACTERS ) ) { const f = join( dir, id + '.png' ); writeFileSync( f, Buffer.from( ( await t.ev( `portrait('${ id }')` ) ).split( ',' )[ 1 ], 'base64' ) ); execFileSync( 'ffmpeg', [ '-v', 'error', '-y', '-i', f, '-vf', 'scale=160:160:flags=lanczos', '-quality', '90', join( import.meta.dirname, `../public/models/${ id }.webp` ) ] ); } } finally { await c.quit(); rmSync( dir, { recursive: true, force: true } ); }
