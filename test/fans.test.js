// The fans: one in the floor floats the ball at its height and lets it steer off, a stream carries it over a gap, a wall shelters from it
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStage } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, KIND } from '../src/game/physics.js';
const made = ( make ) => createCollider( buildStage( { name: 'fans', make( S ) { S.start( 0, 0, 0 ); S.goal( 0, 0, - 60, 0 ); make( S ); } } ) );
const go = ( C, b, s, lean = { x: 0, z: 0 }, T = 0, each = null ) => { for ( let i = 0; i < s * 120; i ++ ) { stepBall( C, b, lean, T + i / 120 ); each?.( b ); } return b; };

test( 'a fan in the floor: the ball floats h above it, wherever over it it was and whatever it fell from, and can be steered off', () => {

	for ( const h of [ 4, 6, 9 ] ) for ( const [ x, z, vy ] of [ [ 0, 0, 0 ], [ 2, 0, 0 ], [ - 1, 1.5, 0 ], [ 0.5, 0, - 12 ] ] ) {

		const C = made( ( S ) => { S.box( 0, 0, 0, 20, 20 ); S.fan( 0, 0, 0, { h } ); } ), b = Object.assign( newBall( x, vy ? 7 : 0.52, z ), { vy } );
		go( C, b, 6 ); assert.ok( Math.abs( b.y - h - 0.5 ) < 0.35, `${ h } m: at ${ b.y }` );
		go( C, b, 2.5, { x: 0, z: 1 } ); assert.ok( b.z > 3 && b.y < 1.2, 'off it, and down again' );

	}

} );
test( 'onto a floor fan from a stand right beside it: no lip to be stuck on', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 20, 20 ); S.fan( 0, 0, 0, { h: 6 } ); } ), b = newBall( 0, 0.52, - 3.7 );
	let top = 0; go( C, b, 3, { x: 0, z: 0.6 }, 0, ( q ) => { top = Math.max( top, q.y ); } ); assert.ok( top > 4, `up to ${ top }` );

} );
test( 'a stream carries it over nothing, held in its middle, and a ring does for one that flies in; past its end it falls', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 8, 12 ); S.fan( 0, 0, 0, { yaw: 0, len: 40, carry: true } ); } );
	const b = go( C, newBall( 0.8, 0.52, 1.6 ), 3 ); assert.ok( b.z > 25 && b.y > 1 && Math.abs( b.x ) < 0.5, `${ b.x }, ${ b.y }, ${ b.z }` ); go( C, b, 3 ); assert.ok( b.y < - 5 );
	const D = made( ( S ) => { S.box( 0, 0, 0, 4, 4 ); S.gust( 0, 10, 10, { yaw: 0, len: 40, v: 20 } ); } ), c = go( D, Object.assign( newBall( 2, 11, 4 ), { vz: 18, vy: 4 } ), 2 ); assert.ok( c.z > 38 && Math.abs( c.y - 10 ) < 0.6, `${ c.y }, ${ c.z }` );

} );
test( 'behind a wall the wind doesn\'t get at it; out from it, it does; and not while it isn\'t blowing', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 30, 40 ); S.wall( 0, 0, 5, 4, 0.5, 1.6 ); S.fan( 0, 0, 14, { yaw: Math.PI, r: 5, len: 30, v: 9, push: 12, blow: ( T ) => ( T < 100 ? 1 : 0 ), lee: [ [ - 2, 2, 0, 5 ] ] } ); } );
	assert.ok( Math.abs( go( C, newBall( 0, 0.52, 3 ), 2 ).z - 3 ) < 0.1 ); assert.ok( go( C, newBall( 4, 0.52, 3 ), 2 ).z < - 3 ); assert.ok( Math.abs( go( C, newBall( 4, 0.52, 3 ), 2, undefined, 100 ).z - 3 ) < 0.1 );

} );
test( 'a propeller lying flat sweeps the ball along; one across the way knocks back what meets a blade', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 30, 30 ); S.propeller( 0, 0, 0, { reach: 6, speed: 1, arms: 2 } ); } ), b = newBall( 4, 0.52, 2 ); let far = 0; go( C, b, 4, undefined, 0, ( q ) => { far = Math.max( far, Math.hypot( q.x - 4, q.z - 2 ) ); } ); assert.ok( far > 2, `${ far }` );
	const D = made( ( S ) => { S.box( 0, 0, 0, 30, 30 ); S.propeller( 0, 2.6, 3, { reach: 4.6, speed: 0, arms: 2, upright: true, phase: Math.PI / 2 } ); } );
	assert.ok( go( D, Object.assign( newBall( 0, 0.52, 0 ), { vz: 8 } ), 1 ).z < 3 ); assert.ok( go( D, Object.assign( newBall( 2.5, 0.52, 0 ), { vz: 8 } ), 1 ).z > 5 );

} );

test( 'a tornado takes whoever comes near round it and up, whichever way it turns, and lets go the way out', () => {

	for ( const hand of [ 1, - 1 ] ) for ( const out of [ 0, Math.PI / 2 ] ) for ( const x of [ - 2, 0, 2 ] ) {

		const C = made( ( S ) => { S.box( 0, 0, - 12, 12, 20 ); S.tornado( 0, - 1, 5, { r: 7, h: 15, out, hand } ); } ), b = Object.assign( newBall( x, 0.52, - 4 ), { vz: 6 } ); let round = 0, was = null, flung = null;
		for ( let i = 0; i < 12 * 120 && ! flung; i ++ ) { stepBall( C, b, { x: 0, z: 0.6 }, i / 120 ); if ( b.wind ) { const a = Math.atan2( b.x, b.z - 5 ); if ( was !== null ) round += Math.atan2( Math.sin( a - was ), Math.cos( a - was ) ); was = a; } if ( b.boosted ) flung = { ...b }; }
		assert.ok( flung && Math.abs( round ) > Math.PI * 2 && flung.y > 11, `round ${ round }, up ${ flung?.y }` ); assert.ok( flung.vx * Math.sin( out ) + flung.vz * Math.cos( out ) > 14 );

	}

} );
test( 'a hot-air balloon throws the ball up off its top, and hardly aside; a ring of wind drives one held to a track', () => {

	for ( const x of [ 0, 1.5, - 2 ] ) { const C = made( ( S ) => { S.box( 0, - 30, 0, 4, 4 ); S.balloon( 0, 5, 0, { r: 4.3, v: 15 } ); } ), b = newBall( x, 9, 0 ); let top = 0, hit = false; go( C, b, 1.6, undefined, 0, ( q ) => { hit ||= !! q.sprung; if ( hit ) top = Math.max( top, q.y ); } ); assert.ok( top > 8.5 && Math.abs( b.x - x ) < 4, `up to ${ top }, at ${ b.x }` ); }
	const ride = ( gust ) => { const C = made( ( S ) => { S.box( 0, 0, 0, 5, 8 ); S.track( 0, 0, 4, { kind: KIND.glide } ).go( 60, { gust } ).end(); } ), b = Object.assign( newBall( 0, 0.52, 3 ), { vz: 24 } ); return go( C, b, 1.2 ).vz; };
	assert.ok( ride( 35 ) > ride( 0 ) + 5, `${ ride( 35 ) } m/s with it, ${ ride( 0 ) } without` );

} );
