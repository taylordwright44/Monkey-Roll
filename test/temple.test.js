// The jungle's lost temple (src/render/temple.js): there at every level, on the ground, out of the river, and nothing of it up through a road.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { COURSES, getStage } from '../src/game/levels.js';
import { createLand } from '../src/render/land.js';
import { THEMES } from '../src/render/themes.js';
import { createCollider, newBall, stepBall, fallen } from '../src/game/physics.js';

const ci = COURSES.findIndex( ( c ) => c.theme === 'jungle' );
const HOW = { temple: [ 30, 15 ], cliff: [ 17, 13 ], totem: [ 12.6, 2.9 ], totem2: [ 12.6, 2.9 ], ruin: [ 8.6, 4.8 ], column: [ 6.6, 1.2 ], stump: [ 3.6, 3 ], head: [ 5, 3.2 ], torch: [ 6.6, 0.7 ] }; // (how tall, how wide)

test( 'the temple, its totems and ruins: all there, on dry ground, clear of every road', () => {

	const land = createLand( new THREE.Scene() );
	COURSES[ ci ].stages.forEach( ( { name }, i ) => {

		const s = getStage( ci, i ); land.set( THEMES.jungle, s ); land.under( s ); const o = land.root.position, st = land.standing, n = ( k ) => st[ k ]?.length ?? 0;
		for ( const [ k, least ] of [ [ 'temple', 1 ], [ 'cliff', 1 ], [ 'totem', 2 ], [ 'totem2', 1 ], [ 'head', 1 ], [ 'column', 4 ], [ 'torch', 3 ], [ 'canopy', 40 ], [ 'blossom', 5 ] ] ) assert.ok( n( k ) >= least, `${ name }: ${ n( k ) } of ${ k }` );
		for ( const k of [ 'temple', 'totem', 'totem2', 'ruin', 'column', 'head', 'torch' ] ) for ( const [ x, z, , y ] of st[ k ] ?? [] ) assert.ok( y > - 2.6 + 0.6, `${ name }: a ${ k } in the water at ${ x.toFixed( 0 ) } ${ z.toFixed( 0 ) }` );
		// (ahead of whoever starts, in sight; the waterfall's foot in the river)
		const [ tx, tz ] = st.temple[ 0 ], ahead = Math.atan2( tx + o.x - s.start.x, tz + o.z - s.start.z ) - s.start.yaw; assert.ok( Math.abs( Math.atan2( Math.sin( ahead ), Math.cos( ahead ) ) ) < 0.6, `${ name }: the temple is off to the side` );
		const f = land.falls; assert.ok( land.heightAt( f.x + o.x, f.z + o.z ) - o.y < - 2.8, `${ name }: the waterfall comes down on the bank` );
		for ( const g of s.groups ) for ( let k = 0; k < g.pos.length; k += 3 ) { const x = g.pos[ k ] + g.x - o.x, y = g.pos[ k + 1 ] + g.y - o.y, z = g.pos[ k + 2 ] + g.z - o.z; for ( const [ kind, [ h, w ] ] of Object.entries( HOW ) ) for ( const [ X, Z, big, Y ] of st[ kind ] ?? [] ) assert.ok( Y + h * big < y || Math.hypot( X - x, Z - z ) > w * big, `${ name }: a ${ kind } up through the road at ${ x.toFixed( 0 ) } ${ z.toFixed( 0 ) }` ); }

	} );

} );

// ---- The Lost Temple itself: its traps
const at = COURSES[ ci ].stages.findIndex( ( s ) => s.name === 'The Lost Temple' ), Y = ( z ) => - ( z - 32 ) * 0.16;
const stand = ( C, stage, x, y, z, from, secs, lean = { x: 0, z: 0 } ) => { const b = newBall( x, y + 0.5, z ); for ( let t = 0; t < secs; t += 1 / 120 ) { stepBall( C, b, typeof lean === 'function' ? lean( b ) : lean, from + t ); if ( fallen( stage, b ) ) return { ...b, out: t }; } return b; };
const hold = ( x, z ) => ( b ) => { const lx = ( x - b.x ) * 1.5 - b.vx * 0.6, lz = ( z - b.z ) * 1.5 - b.vz * 0.6, l = Math.max( 1, Math.hypot( lx, lz ) ); return { x: lx / l, z: lz / l }; };

test( 'the chase: the boulder takes along whoever\'s in its passage, wherever across it, and passes by whoever\'s in a nook', () => {

	const s = getStage( ci, at ), C = createCollider( s );
	for ( const [ x, z ] of [ [ - 4.4, 45 ], [ 4.4, 53 ] ] ) for ( const from of [ 0, 4 ] ) { const b = stand( C, s, x, Y( z ), z, from, 18, hold( x, z ) ); assert.ok( ! b.out && Math.hypot( b.x - x, b.z - z ) < 0.7, `in the nook at ${ z }: ${ b.x.toFixed( 1 ) } ${ b.z.toFixed( 1 ) }` ); }
	for ( const x of [ - 1.55, - 0.8, 0, 0.8, 1.55 ] ) { let far = 0; stand( C, s, x, Y( 38 ), 38, 0, 9, ( b ) => { far = Math.max( far, b.z - 38 ); return hold( x, 38 )( b ); } ); assert.ok( far > 3, `${ x } across: shoved ${ far.toFixed( 1 ) } m` ); }

} );

test( 'trapdoors hold you while they\'re shut and drop you when they open; the crushers flatten whoever\'s under them, and nobody in front', () => {

	const s = getStage( ci, at ), C = createCollider( s ), top = Y( 63 ) + 4.1 + 26 * 0.17;
	for ( const x of [ - 3, 0, 3 ] ) for ( const z of [ 11.5, 22.5 ] ) { const b = stand( C, s, x, 0, z, 0, 8 ); assert.ok( b.out > 0, `a trapdoor at ${ x } ${ z } drops whoever stays on it` ); }
	for ( const z of [ 139, 144.4 ] ) for ( const x of [ - 2.5, 0, 2.5 ] ) assert.ok( stand( C, s, x, top, z, 0, 6 ).crushed, `flat under the one at ${ z }` );
	for ( const z of [ 136.3, 141.7 ] ) assert.ok( ! stand( C, s, 0, top, z, 0, 9 ).out, `safe at ${ z }` );

} );

test( 'boulder hill: behind each block you\'re left alone', () => {

	const s = getStage( ci, at ), C = createCollider( s ), H = ( z ) => Y( 63 ) + 4.1 + ( z - 101 ) * 0.17;
	for ( const z of [ 108.4, 115.4, 103.2, 110.2 ] ) for ( const x of [ - 4.7, 4.7 ] ) { const b = stand( C, s, x, H( z ), z, 0, 12, hold( x, z ) ); assert.ok( ! b.out && Math.hypot( b.x - x, b.z - z ) < 0.9, `at ${ x } ${ z }: ${ b.x.toFixed( 1 ) } ${ b.z.toFixed( 1 ) }` ); }

} );
