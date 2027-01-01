// Makes public/models/ball.glb from the pack it came in: meshes packed with Draco, pictures ( if it had any ) as KTX2. ( Who's in the ball is
// drawn: src/render/creatures.js, and their small pictures for the menus are made by tools/portraits.mjs )
//   node tools/make-models.mjs <the monkey's pack>     (needs KTX-Software's `ktx`, and ImageMagick's convert)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, resample } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';

const [ monkey ] = process.argv.slice( 2 ), to = new URL( '../public/models/', import.meta.url ).pathname, SIZE = 1024;
if ( ! monkey ) throw new Error( 'which folder?' );
const io = new NodeIO().registerExtensions( [ KHRDracoMeshCompression, KHRTextureBasisu ] ).registerDependencies( { 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() } );
const tmp = mkdtempSync( join( tmpdir(), 'models-' ) );
async function pack( from, out ) {

	const doc = await io.read( from ), root = doc.getRoot(), pictures = root.listTextures();
	for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) { p.setAttribute( 'TANGENT', null ); if ( ! pictures.length ) p.setAttribute( 'TEXCOORD_0', null ); }
	await doc.transform( resample(), dedup(), prune( { keepAttributes: true } ) );
	for ( const t of root.listTextures() ) {

		const a = join( tmp, 'a' ), png = join( tmp, 'b.png' ), ktx = join( tmp, 'c.ktx2' );
		writeFileSync( a, t.getImage() ); execFileSync( 'convert', [ a, '-resize', `${ SIZE }x${ SIZE }!`, '-alpha', 'off', '-strip', 'PNG24:' + png ] );
		execFileSync( 'ktx', [ 'create', '--format', 'R8G8B8_SRGB', '--assign-tf', 'srgb', '--assign-primaries', 'bt709', '--generate-mipmap', '--encode', 'basis-lz', '--clevel', '4', '--qlevel', '220', '--threads', '4', png, ktx ] );
		t.setImage( new Uint8Array( readFileSync( ktx ) ) ).setMimeType( 'image/ktx2' );
		doc.createExtension( KHRTextureBasisu ).setRequired( true );

	}
	doc.createExtension( KHRDracoMeshCompression ).setRequired( true ).setEncoderOptions( { method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 1, decodeSpeed: 5, quantizationBits: { POSITION: 14, NORMAL: 10, TEX_COORD: 12, GENERIC: 12 } } );
	await io.write( join( to, out ), doc );
	console.log( out, statSync( from ).size, '→', statSync( join( to, out ) ).size, '(pictures', root.listTextures().reduce( ( n, t ) => n + t.getImage().length, 0 ) + ')' );

}
try {

	await pack( join( monkey, 'monkey_ball.glb' ), 'ball.glb' );

} finally { rmSync( tmp, { recursive: true } ); }
