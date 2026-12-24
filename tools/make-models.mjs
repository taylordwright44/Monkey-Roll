// Makes public/models/monkey.glb and ball.glb from the character pack's monkey_all_animations.glb and monkey_ball.glb:
//   node tools/make-models.mjs <the pack's folder>        (needs ImageMagick's convert)
// The monkey's picture made smaller (2048 PNG → 1024 JPEG), what the toon look doesn't use left out; nothing else changed.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const from = process.argv[ 2 ], to = new URL( '../public/models/', import.meta.url ).pathname;
function shrink( name, out ) {

	const b = readFileSync( join( from, name ) ), n = b.readUInt32LE( 12 ), j = JSON.parse( b.subarray( 20, 20 + n ) ), bin = b.subarray( 28 + n );
	for ( const m of j.meshes ) for ( const p of m.primitives ) { delete p.attributes.TANGENT; if ( ! j.images ) delete p.attributes.TEXCOORD_0; }
	const old = j.bufferViews.map( ( v ) => bin.subarray( v.byteOffset ?? 0, ( v.byteOffset ?? 0 ) + v.byteLength ) );
	for ( const i of j.images ?? [] ) { old[ i.bufferView ] = execFileSync( 'convert', [ '-', '-resize', '1024x1024', '-quality', '90', 'jpg:-' ], { input: old[ i.bufferView ], maxBuffer: 1e8 } ); i.mimeType = 'image/jpeg'; }
	// (only what's still used, numbered again)
	const acc = new Map(), view = new Map(), A = [], V = [], parts = []; let at = 0;
	const useView = ( k ) => { if ( ! view.has( k ) ) { const d = old[ k ], pad = ( 4 - d.length % 4 ) % 4; view.set( k, V.length ); V.push( { ...j.bufferViews[ k ], byteOffset: at, byteLength: d.length } ); parts.push( d, Buffer.alloc( pad ) ); at += d.length + pad; } return view.get( k ); };
	const use = ( k ) => { if ( ! acc.has( k ) ) { acc.set( k, A.length ); A.push( { ...j.accessors[ k ], bufferView: useView( j.accessors[ k ].bufferView ) } ); } return acc.get( k ); };
	for ( const m of j.meshes ) for ( const p of m.primitives ) { for ( const k in p.attributes ) p.attributes[ k ] = use( p.attributes[ k ] ); if ( p.indices !== undefined ) p.indices = use( p.indices ); }
	for ( const s of j.skins ?? [] ) s.inverseBindMatrices = use( s.inverseBindMatrices );
	for ( const a of j.animations ?? [] ) for ( const s of a.samplers ) { s.input = use( s.input ); s.output = use( s.output ); }
	for ( const i of j.images ?? [] ) i.bufferView = useView( i.bufferView );
	j.accessors = A; j.bufferViews = V; j.buffers = [ { byteLength: at } ];
	let t = Buffer.from( JSON.stringify( j ) ); t = Buffer.concat( [ t, Buffer.alloc( ( 4 - t.length % 4 ) % 4, 32 ) ] );
	const u = ( ...v ) => Buffer.from( new Uint32Array( v ).buffer ), all = Buffer.concat( [ u( 0x46546C67, 2, 28 + t.length + at, t.length, 0x4E4F534A ), t, u( at, 0x004E4942 ), ...parts ] );
	writeFileSync( join( to, out ), all ); console.log( out, b.length, '→', all.length );

}
shrink( 'monkey_all_animations.glb', 'monkey.glb' ); shrink( 'monkey_ball.glb', 'ball.glb' );
