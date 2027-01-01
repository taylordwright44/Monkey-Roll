// The characters' moves, out of the models they had at first (now drawn: src/render/creatures.js): their bones, as they rest, and the eight
// animations, fewer rows of them, as whole numbers, in src/render/clips.js. Says how far off any bone gets.
//   node tools/make-moves.mjs <folder with monkey.glb and snailcat.glb>      (they're in this repository's past: git show 5300793:public/models/monkey.glb)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import draco3d from 'draco3dgltf';
import { clipsOf } from '../src/render/moves.js';

const from = process.argv[ 2 ], io = new NodeIO().registerExtensions( [ KHRDracoMeshCompression, KHRTextureBasisu ] ).registerDependencies( { 'draco3d.decoder': await draco3d.createDecoderModule() } );
const RATE = { Idle: 8, Walk: 24, Run: 30, Boost_Sprint: 30, Jump: 30, Super_Jump: 30, Collision_Hit: 30, Victory_Cheer: 20 }, LEAF = /_End$|headfront|Middle4$/, short = ( n ) => n.replace( 'mixamorig', '' ), r4 = ( v ) => Math.round( v * 1e4 ) / 1e4; // (rows a second)
const out = {};
for ( const id of [ 'monkey', 'snailcat' ] ) {

	const d = await io.read( join( from, id + '.glb' ) ); for ( const t of d.getRoot().listTextures() ) t.dispose(); for ( const e of d.getRoot().listExtensionsUsed() ) e.dispose();
	const g = await new GLTFLoader().parseAsync( new Uint8Array( await io.writeBinary( d ) ).buffer, '' ), bones = []; g.scene.traverse( ( o ) => { if ( o.isBone && ! LEAF.test( o.name ) ) bones.push( o ); } );
	const rest = bones.map( ( b ) => [ short( b.name ), b.parent.isBone ? bones.indexOf( b.parent ) : - 1, b.position.toArray().map( r4 ), b.quaternion.toArray().map( r4 ) ] ), clips = {};
	for ( const c of g.animations ) {

		const n = Math.round( c.duration * RATE[ c.name ] ), nums = [], tracks = [];
		bones.forEach( ( b, i ) => { for ( const [ k, size ] of [ [ 'quaternion', 3 ], [ 'position', 3 ], [ 'scale', 3 ] ] ) {

			const t = c.tracks.find( ( q ) => q.name === `${ b.name }.${ k }` ); if ( ! t ) continue; const f = t.createInterpolant(), rows = []; let most = 0;
			for ( let j = 0; j <= n; j ++ ) { const v = [ ...f.evaluate( Math.min( j / n * c.duration, t.times.at( - 1 ) ) ) ], r = k === 'quaternion' ? ( v[ 3 ] < 0 ? v.map( ( x ) => - x ) : v ).slice( 0, 3 ) : k === 'position' ? v.map( ( x, e ) => x - b.position.getComponent( e ) ) : v.map( ( x ) => x - 1 ); rows.push( r ); }
			const q = b.quaternion, as = k === 'quaternion' ? [ q.x, q.y, q.z ].map( ( x ) => ( q.w < 0 ? - x : x ) ) : [ 0, 0, 0 ]; for ( const r of rows ) r.forEach( ( x, e ) => { most = Math.max( most, Math.abs( x - as[ e ] ) ); } );
			if ( most < 0.0015 ) continue; // (it stays as it rests)
			tracks.push( [ i, k[ 0 ] ] ); for ( const r of rows ) nums.push( ...r.map( ( x ) => Math.round( x * 32767 ) ) );

		} } );
		clips[ c.name ] = { long: r4( c.duration ), n: n + 1, tracks: tracks.map( ( [ i, k ] ) => k + i ).join( ' ' ), d: Buffer.from( new Int16Array( nums ).buffer ).toString( 'base64' ) };

	}
	out[ id ] = { bones: rest, clips };
	// (how far off: each joint, against the model's own)
	const mine = new THREE.Group(), B = []; for ( const [ name, p, at, q ] of rest ) { const b = new THREE.Bone(); b.name = name; b.position.fromArray( at ); b.quaternion.fromArray( q ).normalize(); ( B[ p ] ?? mine ).add( b ); B.push( b ); }
	const A = new THREE.AnimationMixer( g.scene ), M = new THREE.AnimationMixer( mine ), made = clipsOf( out[ id ] ), a = new THREE.Vector3(), b = new THREE.Vector3();
	for ( const c of g.animations ) { A.stopAllAction(); M.stopAllAction(); const x = A.clipAction( c ).play(), y = M.clipAction( made.find( ( q ) => q.name === c.name ) ).play(); let far = 0, who = ''; for ( let t = 0; t < c.duration; t += 1 / 60 ) { x.time = y.time = t; A.update( 0 ); M.update( 0 ); g.scene.updateMatrixWorld( true ); mine.updateMatrixWorld( true ); bones.forEach( ( o, i ) => { const m = o.getWorldPosition( a ).distanceTo( B[ i ].getWorldPosition( b ) ); if ( m > far ) { far = m; who = rest[ i ][ 0 ]; } } ); } console.log( id, c.name, `${ clips[ c.name ].n } rows, ${ clips[ c.name ].tracks.split( ' ' ).length } tracks; off by ${ ( far * 1000 ).toFixed( 1 ) } mm at most (${ who })` ); }

}
writeFileSync( new URL( '../src/render/clips.js', import.meta.url ), `// Made by tools/make-moves.mjs: the characters' bones ( name, what it hangs on, where, how it's turned ) and their moves, in whole numbers ( read by moves.js ).\nexport const CLIPS = ${ JSON.stringify( out ).replaceAll( '"bones":[[', '"bones":[\n[' ).replaceAll( '"clips"', '\n"clips"' ).replaceAll( /,"(Idle|Walk|Run|Boost_Sprint|Jump|Super_Jump|Collision_Hit|Victory_Cheer)"/g, ',\n"$1"' ) };\n` );
console.log( 'clips.js', readFileSync( new URL( '../src/render/clips.js', import.meta.url ) ).length );
