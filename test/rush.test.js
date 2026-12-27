// The train that stands still while the canyon goes by it: nothing in the canyon touches it, its end fits its beginning, and the signals leave a way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { canyon, createRush } from '../src/render/rush.js';
import { COURSES, getStage } from '../src/game/levels.js';
import { createCollider, newBall, stepBall, DT } from '../src/game/physics.js';

const ci = COURSES.findIndex( ( c ) => c.name === 'Canyon' ), stage = getStage( ci, COURSES[ ci ].stages.findIndex( ( s ) => s.name === 'Train Robbery' ) );

test( 'the stretch of canyon joins up with itself, and nothing in it comes near the train', () => {

	const { L, rail } = stage.rush, h = canyon( L ), rush = createRush( new THREE.Scene() ); rush.set( stage );
	for ( let x = - 300; x <= 300; x += 7 ) assert.ok( Math.abs( h( x, 0 ) - h( x, L ) ) < 1e-6, `a step at ${ x }` );
	for ( let z = 0; z < L; z += 2 ) for ( const x of [ - 4, 0, 4 ] ) assert.ok( h( x, z ) < - 2.5, `ground up at the rails ${ x } ${ z }` );
	// (all that goes by, over the rails: outside of the wagons and the signals' posts; at any height a ball gets to)
	const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
	for ( const { geometry: g } of rush.strip ) {

		const P = g.attributes.position, n = g.index ? g.index.count : P.count, at = ( k, v ) => v.fromBufferAttribute( P, g.index ? g.index.getX( k ) : k );
		for ( let t = 0; t < n; t += 3 ) { at( t, a ); at( t + 1, b ); at( t + 2, c ); if ( Math.max( a.y, b.y, c.y ) < 0.02 ) continue; for ( let i = 0; i <= 4; i ++ ) for ( let j = 0; j <= 4 - i; j ++ ) { p.copy( a ).multiplyScalar( i / 4 ).addScaledVector( b, j / 4 ).addScaledVector( c, 1 - ( i + j ) / 4 ); if ( p.y > 0.02 && p.y < - rail + 10 ) assert.ok( Math.abs( p.x ) > 5.4, `something at ${ p.toArray().map( ( v ) => v.toFixed( 1 ) ) } goes through the train` ); } }

	}

} );

test( 'a signal takes one side of a roof and leaves the other; down on the flatcar and in the coal it goes overhead', () => {

	const C = createCollider( stage ), stay = ( x, y, z ) => { const b = newBall( x, y + 0.52, z ); let far = 0; for ( let T = 40; T < 54.1; T += DT ) { stepBall( C, b, { x: 0, z: 0 }, T ); far = Math.max( far, Math.hypot( b.x - x, b.z - z ) ); } return far; };
	const hit = ( x, y, z, T0, T1 ) => { const b = newBall( x, y + 0.52, z ); for ( let T = T0; T < T1; T += DT ) stepBall( C, b, { x: 0, z: 0 }, T ); return Math.hypot( b.x - x, b.z - z ) > 0.5; };
	assert.ok( stay( 0.6, - 1.6, 36.2 ) < 0.3, 'the flatcar' ); assert.ok( stay( 0, - 1.1, 74 ) < 0.3, 'the coal' );
	// (7 s at a time: one of them, on one side only)
	for ( const T0 of [ 40, 47 ] ) { const l = hit( - 1.9, 0, 24.5, T0, T0 + 7 ), r = hit( 1.9, 0, 24.5, T0, T0 + 7 ); assert.ok( l !== r, `at ${ T0 }: ${ l } ${ r }` ); }

} );
