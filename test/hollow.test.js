// Mushroom Hollow: puffballs, the lamps of a dark road, and what stands about
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { createLand } from '../src/render/land.js';
import { THEMES } from '../src/render/themes.js';
import { COURSES, getStage } from '../src/game/levels.js';
import { createCollider, newBall, stepBall, puffAt, KIND } from '../src/game/physics.js';
import { roll } from './bot.js';

const ci = COURSES.findIndex( ( c ) => c.theme === 'shrooms' ), of = ( name ) => getStage( ci, COURSES[ ci ].stages.findIndex( ( s ) => s.name === name ) );

test( 'a puffball: on a steady beat it swells, bursts and shoves whoever\'s near; whoever isn\'t, not; at rest it holds you off without a kick', () => {

	const s = of( 'Puffball Alley' ), C = createCollider( s ); assert.equal( s.puffballs.length, 12 );
	const p = s.puffballs[ 0 ], burst = p.P * Math.ceil( ( 5 + p.phase ) / p.P ) - p.phase; // (the first after 5 s)
	assert.ok( puffAt( p, burst - 0.02 ).swell > 0.95 && puffAt( p, burst + 0.02 ).swell === 0 && puffAt( p, burst - 0.02 ).r > 1.6 * p.r && puffAt( p, burst + 0.02 ).r < 0.5 * p.r );
	const fast = ( x, z, T0, T1 ) => { const b = newBall( p.x + x, p.y + 0.5, p.z + z ); let most = 0; for ( let T = T0; T < T1; T += 1 / 120 ) { stepBall( C, b, { x: 0, z: 0 }, T ); most = Math.max( most, Math.hypot( b.vx, b.vz ) ); } return most; };
	assert.ok( fast( 0, - 2.6, burst - 0.1, burst + 0.1 ) > 5 ); assert.ok( fast( 0, - 4.4, burst - 0.1, burst + 0.1 ) < 0.5 ); assert.ok( fast( 0, - 1.7, burst + p.P * 0.3, burst + p.P * 0.5 ) < 1 );
	// (rolled at: never through it, nor down through the floor)
	for ( const T0 of [ 0, 0.7, 1.4, 2.1, 2.8 ] ) for ( const v of [ 4, 9, 16 ] ) { const b = newBall( p.x + 0.1, p.y + 0.5, p.z - 6 ); b.vz = v; for ( let T = T0; T < T0 + 3; T += 1 / 120 ) { stepBall( C, b, { x: 0, z: 1 }, T ); const q = puffAt( p, T + 1 / 120 ); assert.ok( b.y > 0.4 || Math.abs( b.x ) > 3.3, `down through the floor at ${ b.x } ${ b.z }` ); assert.ok( Math.hypot( b.x - p.x, b.y - p.y - q.r * 0.8, b.z - p.z ) > q.r * 0.45, 'inside it' ); } }

} );

test( 'Lights Out: every lamp but the side road\'s is by the way through; the fireflies hang over floor all along it; it\'s dark but at its ends', () => {

	const s = of( 'Lights Out' ), C = createCollider( s ), near = s.lamps.map( () => Infinity );
	assert.ok( roll( s, { each: ( b ) => s.lamps.forEach( ( l, i ) => { near[ i ] = Math.min( near[ i ], Math.hypot( l.x - b.x, l.z - b.z ) ); } ) } ).done );
	assert.ok( near.filter( ( d ) => d > 2.3 ).length <= 1, near.map( ( d ) => d.toFixed( 1 ) ).join( ' ' ) );
	for ( const [ x, y, z ] of s.flies ) { const b = newBall( x, y - 0.5, z ); for ( let t = 0; t < 60; t ++ ) stepBall( C, b, { x: 0, z: 0 }, t / 120 ); assert.ok( b.y > - 0.5, `a firefly over nothing at ${ x.toFixed( 1 ) } ${ z.toFixed( 1 ) }` ); }
	for ( const l of s.lamps ) { const b = newBall( l.x, 0.5, l.z ); for ( let t = 0; t < 60; t ++ ) stepBall( C, b, { x: 0, z: 0 }, t / 120 ); assert.ok( b.y > 0.4, `a lamp on nothing at ${ l.x } ${ l.z }` ); }
	assert.ok( s.groups[ 0 ].kind.includes( KIND.dim ) );

} );

test( 'what stands in the hollow: on the ground, none of it up through a road, no house in the water or in another', () => {

	const land = createLand( new THREE.Scene() );
	for ( let i = 0; i < COURSES[ ci ].stages.length; i ++ ) {

		const s = getStage( ci, i ); land.set( THEMES.shrooms, s ); land.under( s ); const o = land.root.position, st = land.standing, name = COURSES[ ci ].stages[ i ].name;
		for ( const [ kind, n ] of [ [ 'giant', 20 ], [ 'trunk', 8 ], [ 'house', 5 ], [ 'lantern', 12 ], [ 'snail', 8 ], [ 'frog', 6 ], [ 'shroom', 40 ] ] ) assert.ok( ( st[ kind ]?.length ?? 0 ) >= n, `${ name }: ${ st[ kind ]?.length ?? 0 } of ${ kind }` );
		for ( const [ x, z, , y ] of st.house ) assert.ok( y > - 1.6, `${ name }: a house in the water at ${ x.toFixed( 0 ) } ${ z.toFixed( 0 ) }` );
		// (each one's height, and how wide it is up there, against every still floor)
		const tall = { giant: [ 30, 11 ], trunk: [ 70, 6 ], house: [ 7, 3.8 ], shroom: [ 7, 3.2 ], lantern: [ 3.8, 1 ], cascade: [ 11, 8 ] };
		for ( const g of s.groups ) if ( ! g.deco && ! g.move ) for ( let k = 0; k < g.pos.length; k += 9 ) { const x = g.pos[ k ] + g.x - o.x, y = g.pos[ k + 1 ] + g.y - o.y, z = g.pos[ k + 2 ] + g.z - o.z; if ( g.kind[ k / 3 ] === KIND.stem ) continue; for ( const [ kind, [ h, w ] ] of Object.entries( tall ) ) for ( const [ X, Z, b, Y ] of st[ kind ] ?? [] ) assert.ok( Y + h * b < y || Math.hypot( X - x, Z - z ) > w * b, `${ name }: a ${ kind } at ${ X.toFixed( 0 ) } ${ Z.toFixed( 0 ) } comes up through the road` ); }

	}

} );

test( 'the caterpillar: on his own mushroom in every stage, in sight of the start and looking down on it, clear of the road, the water and all else', () => {

	const land = createLand( new THREE.Scene() );
	COURSES[ ci ].stages.forEach( ( { name }, i ) => {

		const s = getStage( ci, i ); land.set( THEMES.shrooms, s ); land.under( s ); const o = land.root.position, c = land.smoker, { x, y, z, yaw } = s.start; assert.ok( c, name );
		const X = c.x + o.x, Y = c.y + o.y, Z = c.z + o.z, d = Math.hypot( X - x, Z - z ), a = Math.atan2( X - x, Z - z ) - yaw, side = Math.abs( Math.atan2( Math.sin( a ), Math.cos( a ) ) );
		assert.ok( side < 0.65 && d < 74, `${ name }: ${ d.toFixed( 0 ) } m off, ${ side.toFixed( 2 ) } aside` ); assert.ok( Y > y && land.heightAt( X, Z ) < Y - 6, `${ name }: his cap's not over the ground` );
		for ( const g of s.groups ) if ( ! g.deco && ! g.move ) for ( let k = 0; k < g.pos.length; k += 3 ) assert.ok( Math.hypot( g.pos[ k ] + g.x - X, g.pos[ k + 2 ] + g.z - Z ) > 5.3, `${ name }: over the road` );
		for ( const [ kind, w ] of [ [ 'giant', 5 ], [ 'trunk', 5 ], [ 'house', 3.8 ], [ 'shroom', 3.1 ] ] ) for ( const [ x1, z1, b ] of land.standing[ kind ] ?? [] ) assert.ok( Math.hypot( x1 - c.x, z1 - c.z ) > 5 + w * b * 0.6, `${ name }: a ${ kind } in him` );

	} );
	land.update( { x: 0, y: 0, z: 0 } ); land.set( THEMES.jungle, null ); land.update( null );

} );
