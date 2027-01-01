// Who's in the ball: drawn, their animations picked by what the ball does, and always inside the glass
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { CHARACTERS } from '../src/game/characters.js';
import { createMoves, ACT } from '../src/render/moves.js';
import { createCreature } from '../src/render/creatures.js';
import { PAINTS } from '../src/game/colors.js';
import { heardLook, lookOf, readLooks } from '../src/game/looks.js';
import { R } from '../src/game/physics.js';

// (node has no pictures and no workers: unpacked here, the model without its own)
const io = new NodeIO().registerExtensions( [ KHRDracoMeshCompression, KHRTextureBasisu ] ).registerDependencies( { 'draco3d.decoder': await draco3d.createDecoderModule() } );
const file = ( name ) => new URL( `../public/models/${ name }.glb`, import.meta.url ).pathname;
const load = async ( name ) => { const d = await io.read( file( name ) ); for ( const t of d.getRoot().listTextures() ) t.dispose(); for ( const e of d.getRoot().listExtensionsUsed() ) e.dispose(); return new GLTFLoader().parseAsync( new Uint8Array( await io.writeBinary( d ) ).buffer, '' ); };
const SCALE = R / 0.62;

test( 'the ball\'s three parts, as big as the ball that rolls', async () => {

	const names = {}; ( await load( 'ball' ) ).scene.traverse( ( o ) => { if ( o.isMesh ) { o.geometry.computeBoundingSphere(); names[ o.material.name ] = o.geometry.boundingSphere.radius * SCALE; } } );
	assert.deepEqual( Object.keys( names ).sort(), [ 'Mat_Ball_BoostGlow', 'Mat_Ball_Glass', 'Mat_Ball_PlayerColor' ] );
	for ( const r of Object.values( names ) ) assert.ok( r < R * 1.05, JSON.stringify( names ) );

} );
for ( const [ id, who ] of Object.entries( CHARACTERS ) ) test( `${ id }: each thing it does has its animation, and it stays in the ball`, () => {

	const m = createCreature( id ), body = m.root, moves = createMoves( body, m.clips, who.once ), v = new THREE.Vector3();
	body.scale.setScalar( SCALE ); body.position.y = who.feet * SCALE;
	const far = {};
	const go = ( st, s, name, act ) => {

		if ( act ) moves.play( act );
		for ( let t = 0; t < s; t += 1 / 60 ) {

			moves.update( { ground: true, ...st }, 1 / 60 ); m.update( { now: moves.now, quick: Math.min( 1, ( st.speed ?? 0 ) / 16 ), g: st.ground ?? true, boost: st.boost }, 1 / 60 );
			if ( Math.round( t * 60 ) % 6 ) continue;
			body.updateMatrixWorld( true );
			for ( const mesh of m.meshes ) for ( let i = 0, P = mesh.geometry.attributes.position; i < P.count; i += 97 ) { ( mesh.isSkinnedMesh ? mesh.getVertexPosition( i, v ) : v.fromBufferAttribute( P, i ) ).applyMatrix4( mesh.matrixWorld ); assert.ok( v.length() < 9, name ); far[ name ] = Math.max( far[ name ] ?? 0, v.length() ); }
			if ( t > 0.4 && ! act || act && t < 0.2 ) assert.equal( moves.now, name );

		}

	};
	go( { speed: 0 }, 4, 'Idle' ); go( { speed: 1.4 }, 1.5, 'Walk' ); go( { speed: 8 }, 1.5, 'Run' ); go( { speed: 8, boost: true }, 1, 'Boost_Sprint' ); go( { speed: 22 }, 1, 'Boost_Sprint' );
	go( { speed: 6, ground: false }, 0.7, 'Jump', ACT.jump ); go( { speed: 6 }, 1, 'Run' ); go( { speed: 6, ground: false }, 1.2, 'Super_Jump', ACT.super ); go( { speed: 6 }, 0.6, 'Run' );
	go( { speed: 4 }, 0.8, 'Collision_Hit', ACT.hit ); go( { speed: 0, cheer: true }, 9, 'Victory_Cheer' ); go( { speed: 5, ground: false }, 1, 'Run' );
	console.log( id, 'furthest from the middle, m:', Object.entries( far ).map( ( [ k, d ] ) => `${ k } ${ d.toFixed( 3 ) }` ).join( ', ' ) );
	for ( const [ k, d ] of Object.entries( far ) ) assert.ok( d < 0.52, `${ k } reaches ${ d.toFixed( 3 ) } m` );

} );

test( 'looks: each character keeps its own colours, and what others send is checked', () => {

	const kept = { dyes: { monkey: { fur: PAINTS[ 3 ], fur2: 'url(x)' }, ghost: { fur: PAINTS[ 1 ] } }, trim: PAINTS[ 2 ] }, me = { color: PAINTS[ 0 ], character: 'monkey', ...readLooks( ( k ) => kept[ k ] ) };
	assert.deepEqual( lookOf( me ), { color: PAINTS[ 0 ], trim: PAINTS[ 2 ], fur: PAINTS[ 3 ], fur2: null, fur3: null, character: 'monkey' } );
	me.character = 'snailcat'; assert.equal( lookOf( me ).fur, null ); assert.deepEqual( heardLook( JSON.parse( JSON.stringify( lookOf( me ) ) ) ), lookOf( me ) );
	const odd = heardLook( { fur: '"><img>', fur2: 7, trim: {}, color: 3 } ); for ( const k of [ 'fur', 'fur2', 'fur3', 'trim' ] ) assert.equal( odd[ k ], null ); assert.equal( heardLook( undefined ).fur, null );
	for ( const c of Object.values( CHARACTERS ) ) for ( const [ part, name ] of c.fur ) assert.ok( [ 'fur', 'fur2', 'fur3' ].includes( part ) && name );

} );

test( 'packed: meshes with Draco, pictures as KTX2', async () => {

	for ( const id of [ 'ball' ] ) {

		const b = readFileSync( file( id ) ), j = JSON.parse( b.subarray( 20, 20 + b.readUInt32LE( 12 ) ) );
		for ( const m of j.meshes ) for ( const p of m.primitives ) assert.ok( p.extensions?.KHR_draco_mesh_compression, id );
		for ( const i of j.images ?? [] ) assert.equal( i.mimeType, 'image/ktx2', id );
		assert.ok( b.length < 700e3, `${ id }: ${ b.length }` );

	}

} );
