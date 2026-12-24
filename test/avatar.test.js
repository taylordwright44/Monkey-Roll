// The monkey in its ball: the models as shipped, its animations picked by what the ball does, and always inside the glass
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createMoves, ACT } from '../src/render/moves.js';
import { R } from '../src/game/physics.js';

// (node has no pictures: the model without its own)
const load = ( name ) => { const b = readFileSync( new URL( `../public/models/${ name }.glb`, import.meta.url ) ), n = b.readUInt32LE( 12 ), j = JSON.parse( b.subarray( 20, 20 + n ) ); delete j.images; delete j.textures; delete j.samplers; for ( const m of j.materials ) delete m.pbrMetallicRoughness.baseColorTexture; let t = Buffer.from( JSON.stringify( j ) ); t = Buffer.concat( [ t, Buffer.alloc( ( 4 - t.length % 4 ) % 4, 32 ) ] ); const rest = b.subarray( 20 + n ), h = Buffer.from( new Uint32Array( [ 0x46546C67, 2, 20 + t.length + rest.length, t.length, 0x4E4F534A ] ).buffer ); return new GLTFLoader().parseAsync( new Uint8Array( Buffer.concat( [ h, t, rest ] ) ).buffer, '' ); };
const SCALE = R / 0.62, FEET = - 0.475 * SCALE;

test( 'the ball\'s three parts, as big as the ball that rolls', async () => {

	const names = {}; ( await load( 'ball' ) ).scene.traverse( ( o ) => { if ( o.isMesh ) { o.geometry.computeBoundingSphere(); names[ o.material.name ] = o.geometry.boundingSphere.radius * SCALE; } } );
	assert.deepEqual( Object.keys( names ).sort(), [ 'Mat_Ball_BoostGlow', 'Mat_Ball_Glass', 'Mat_Ball_PlayerColor' ] );
	for ( const r of Object.values( names ) ) assert.ok( r < R * 1.05, JSON.stringify( names ) );

} );
test( 'the monkey: each thing it does has its animation, and it stays in the ball', async () => {

	const m = await load( 'monkey' ), body = m.scene, moves = createMoves( body, m.animations ), v = new THREE.Vector3();
	let mesh; body.traverse( ( o ) => { if ( o.isSkinnedMesh ) mesh = o; } ); body.scale.setScalar( SCALE ); body.position.y = FEET;
	const N = mesh.geometry.attributes.position.count, far = {};
	const go = ( st, s, name, act ) => {

		if ( act ) moves.play( act );
		for ( let t = 0; t < s; t += 1 / 60 ) {

			moves.update( { ground: true, ...st }, 1 / 60 );
			if ( Math.round( t * 60 ) % 6 ) continue;
			body.updateMatrixWorld( true ); mesh.skeleton.update();
			for ( let i = 0; i < N; i += 23 ) { mesh.getVertexPosition( i, v ).applyMatrix4( mesh.matrixWorld ); far[ name ] = Math.max( far[ name ] ?? 0, v.length() ); }
			if ( t > 0.4 && ! act || act && t < 0.2 ) assert.equal( moves.now, name );

		}

	};
	go( { speed: 0 }, 4, 'Idle' ); go( { speed: 1.4 }, 1.5, 'Walk' ); go( { speed: 8 }, 1.5, 'Run' ); go( { speed: 8, boost: true }, 1, 'Boost_Sprint' ); go( { speed: 22 }, 1, 'Boost_Sprint' );
	go( { speed: 6, ground: false }, 0.7, 'Jump', ACT.jump ); go( { speed: 6 }, 1, 'Run' ); go( { speed: 6, ground: false }, 1.2, 'Super_Jump', ACT.super ); go( { speed: 6 }, 0.6, 'Run' );
	go( { speed: 4 }, 0.8, 'Collision_Hit', ACT.hit ); go( { speed: 0, cheer: true }, 9, 'Victory_Cheer' ); go( { speed: 5, ground: false }, 1, 'Run' );
	console.log( 'furthest from the middle, m:', Object.entries( far ).map( ( [ k, d ] ) => `${ k } ${ d.toFixed( 3 ) }` ).join( ', ' ) );
	for ( const [ k, d ] of Object.entries( far ) ) assert.ok( d < 0.52, `${ k } reaches ${ d.toFixed( 3 ) } m` );

} );
