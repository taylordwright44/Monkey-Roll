// Track to ride: held to a wall and a ceiling when fast, dropped when slow, steered the same whichever way up
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStage, KIND } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, jumpBall, DT } from '../src/game/physics.js';

const PI = Math.PI, C = createCollider( buildStage( { name: 'tube', make( S ) { S.start( 0, 0, 0 ); S.pipe( [ [ 0, 0, 0 ], [ 0, 0, 100 ], [ 0, 0, 200 ] ], { r: 4, arc: PI, kind: KIND.ride } ); S.goal( 0, 0, 190 ); } } ) );
const put = ( a, v ) => Object.assign( newBall( Math.sin( a ) * 3.5, 4 - Math.cos( a ) * 3.5, 5 ), { vz: v } ), angle = ( b ) => Math.atan2( b.x, 4 - b.y );
const go = ( b, s, lean = { x: 0, z: 0 } ) => { for ( let t = 0; t < s; t += DT ) stepBall( C, b, lean, t ); return b; };

test( 'fast: stays on a wall and on the ceiling, hardly slower; slow: falls off', () => {

	for ( const a of [ 1.57, - 1.57, 3 ] ) { const b = go( put( a, 22 ), 2 ); assert.ok( b.ride > 0 && Math.cos( angle( b ) - a ) > 0.4 && b.vz > 18, `${ a }: ${ angle( b ).toFixed( 2 ) } at ${ b.vz.toFixed( 1 ) }` ); }
	const b = go( put( 3, 6 ), 0.6 ); assert.ok( b.y < 4.5 && ! b.ride, `y ${ b.y }` );

} );
test( 'tipped right: up the right wall, over the top and down the left; the other way too', () => {

	for ( const k of [ 1, - 1 ] ) { const b = put( 0, 24 ), seen = new Set(); for ( let i = 0; i < 40; i ++ ) { go( b, 0.1, { x: k, z: 0.3 } ); seen.add( Math.round( angle( b ) * k / 1.57 ) ); if ( b.z > 180 ) break; } assert.ok( seen.has( 1 ) && seen.has( 2 ) && ( seen.has( - 1 ) || seen.has( - 2 ) ), [ ...seen ].join() ); }

} );
test( 'a jump off the ceiling goes down, off it', () => { const b = go( put( 3.1, 24 ), 0.3 ); assert.ok( jumpBall( b, 1 ) && b.vy < - 5 ); go( b, 0.12 ); assert.ok( b.y < 7 ); } );

// ---- pieces of track (track.js), less gravity, satellites
const made = ( make, o = {} ) => buildStage( { name: 'made', ...o, make( S ) { S.start( 0, 0, 0 ); S.goal( 0, - 90, 0 ); make( S ); } } );
test( 'pieces end where they say: level, so much higher, turned so far, a loop beside where it went in', () => {

	for ( const kind of [ KIND.coaster, KIND.glide ] ) made( ( S ) => {

		const e = S.track( 1, 2, 3, { kind } ).go( 30, { rise: - 10 } ).go( 40, { turn: PI / 2, bank: 1.4 } ).end(); assert.ok( Math.abs( e.y + 8 ) < 0.05 && Math.abs( e.yaw - PI / 2 ) < 1e-3, JSON.stringify( e ) );
		const l = S.track( 0, 50, 0, { kind } ).go( 44, { loop: 1, shift: 6 } ).end(); assert.ok( Math.abs( l.x - 6 ) < 0.05 && Math.abs( l.y - 50 ) < 0.05 && Math.abs( l.yaw ) < 1e-3, JSON.stringify( l ) );
		const r = S.track( 0, 90, 0, { kind } ), q = r.go( 30, { roll: 1, heart: 1 } ).end(); assert.ok( r.F.at( - 1 ).u[ 1 ] > 0.999 && Math.hypot( q.x, q.y - 90 ) < 0.05, 'upright again after a corkscrew' );

	} );
	assert.throws( () => made( ( S ) => S.track( 0, 0, 0 ).go( 10, { rise: 20 } ) ), /too much/ );

} );
test( 'round a loop: forward is forward for whoever steers, even where the ball comes back over the top', () => {

	const C = createCollider( made( ( S ) => S.track( 0, 0, 0 ).go( 10 ).go( 44, { loop: 1, shift: 6 } ).go( 40 ).end() ) ), b = Object.assign( newBall( 0, 0.5, 2 ), { vz: 25 } ); let over = 0, back = 0;
	for ( let i = 0; i < 360; i ++ ) { stepBall( C, b, { x: 0, z: 1 }, i / 120 ); if ( b.ride ) assert.ok( b.head[ 1 ] > 0.8, `head ${ b.head } at ${ b.z }` ); if ( b.ride && b.up[ 1 ] < - 0.9 ) over ++; if ( b.vz < - 5 ) back ++; if ( b.z > 60 ) break; }
	assert.ok( over > 5 && back > 5 && b.ride && Math.abs( b.x - 6 ) < 2.3 && b.up[ 1 ] > 0.99, JSON.stringify( b ) );

} );
test( 'less gravity: falls slower, steers the same', () => {

	const at = ( gravity ) => { const C = createCollider( made( ( S ) => S.box( 0, 0, 0, 40, 40 ), { gravity } ) ), f = newBall( 0, 9, 0 ), r = newBall( 0, 0.5, 0 ); for ( let i = 0; i < 60; i ++ ) { stepBall( C, f, { x: 0, z: 0 }, i / 120 ); stepBall( C, r, { x: 0, z: 1 }, i / 120 ); } return [ 9 - f.y, r.z ]; };
	const a = at( 1 ), m = at( 0.4 ); assert.ok( Math.abs( m[ 0 ] / a[ 0 ] - 0.4 ) < 0.02 && Math.abs( m[ 1 ] / a[ 1 ] - 1 ) < 0.05, `${ a } ${ m }` );

} );
test( 'a satellite\'s wings sweep the ball away: lying flat, and upright', () => {

	for ( const upright of [ false, true ] ) { const C = createCollider( made( ( S ) => { S.box( 0, 0, 0, 30, 30 ); S.satellite( 0, 0, 0, { reach: 6, speed: 1.5, upright } ); } ) ), b = newBall( 4, 0.5, upright ? 0 : 2.5 ), from = [ b.x, b.z ]; for ( let i = 0; i < 480; i ++ ) stepBall( C, b, { x: 0, z: 0 }, 0.35 + i / 120 ); assert.ok( Math.hypot( b.x - from[ 0 ], b.z - from[ 1 ] ) > 1.5, `${ upright }: ${ b.x } ${ b.z }` ); }

} );
test( 'a coaster keeps the ball on: over its hills and round its bends at full speed, whoever steers hard into the rails', async () => {

	const { COURSES, getStage } = await import( '../src/game/levels.js' ), ci = COURSES.findIndex( ( c ) => c.name === 'Carnival' );
	for ( const i of [ 0, 1 ] ) for ( const [ k, every ] of [ [ 1, 0 ], [ - 1, 0 ], [ 1, 0.4 ], [ 1, 0.9 ] ] ) { // (to one side all the way; from side to side)

		const s = getStage( ci, i ), F = s.route[ 0 ][ 2 ].track.F, C = createCollider( s ), b = Object.assign( newBall( 0, F[ 6 ].p[ 1 ] + 0.5, F[ 6 ].p[ 2 ] ), { vz: 9 } ), end = F.at( - 3 ).p; let T = 0;
		for ( ; T < 40 && Math.hypot( b.x - end[ 0 ], b.y - end[ 1 ], b.z - end[ 2 ] ) > 3; T += DT ) { const side = ! b.ride ? 0 : every && Math.floor( T / every ) % 2 ? - k : k, [ x, z ] = b.head; stepBall( C, b, { x: x * 0.7 + z * side * 0.7, z: z * 0.7 - x * side * 0.7 }, T ); assert.ok( b.y > s.low, `${ s.name }, ${ k } ${ every }: off at ${ T.toFixed( 1 ) } s` ); }
		assert.ok( T < 40, `${ s.name }, ${ k } ${ every }: gets there` );

	}

} );
test( 'the big wheel: through between its spokes, but its beams, rims and hub are solid, and carry on turning', () => {

	const s = buildStage( { name: 'wheel', make( S ) { S.start( 0, 0, - 30 ); S.box( 0, 0, 0, 90, 90 ); S.goal( 0, 0, 40, 0 ); S.ferris( 0, 30, 0, { speed: 0.2 } ); } } ), C = createCollider( s ), w = 0.2, n = 10, G = C.g;
	// (straight at it at 22 m/s, a off the way of a spoke and r out from the middle, as it'll be when the ball's there)
	const shoot = ( a, r ) => { const t = 8 / 22, b = Object.assign( newBall( - Math.sin( a + w * t ) * r, 30 + Math.cos( a + w * t ) * r + 0.5 * G * t * t, - 8 ), { vz: 22 } ); for ( let i = 0; i < 120 * 0.6; i ++ ) stepBall( C, b, { x: 0, z: 0 }, i * DT ); return b.z > 4 ? 'through' : 'hit'; };
	const at = ( k ) => k * 2 * Math.PI / n;
	for ( const k of [ 0, 5 ] ) assert.equal( shoot( at( k ), 16 ), 'hit', `spoke ${ k }` );
	for ( const k of [ 0.5, 2.5, 8.5 ] ) { assert.equal( shoot( at( k ), 16 ), 'through', `between, ${ k }` ); assert.equal( shoot( at( k ), 21 ), 'hit', `its rim, ${ k }` ); }
	assert.equal( shoot( 0, 0 ), 'hit', 'its hub' ); assert.ok( s.low > - 20, 'what falls past it is out where the stage ends' );

} );
