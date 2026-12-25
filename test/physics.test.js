import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStage } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, throughGoal, DT } from '../src/game/physics.js';
import { createBumps } from '../src/game/bump.js';

const still = { x: 0, z: 0 }, run = ( C, b, s, lean = still, T = 0, each = null ) => { for ( let i = 0; i < s / DT; i ++ ) { stepBall( C, b, lean, T + i * DT ); each?.( b, T + i * DT ); } return b; };

test( 'a flat floor: it rests, rolls the way the floor tips, and never trips over the seams', () => {

	const C = createCollider( buildStage( { make( S ) { for ( let i = 0; i < 20; i ++ ) S.box( 0, 0, i * 4, 6, 4 ); S.path( [ [ 0, 0, 78 ], [ 0, 0, 130 ] ], { w: 6 } ); } } ) );
	const b = run( C, newBall( 0, 0.7, 0 ), 1 );
	assert.ok( Math.abs( b.y - 0.5 ) < 0.01 && Math.hypot( b.vx, b.vy, b.vz ) < 0.3 );
	let last = 0;
	run( C, b, 4.5, { x: 0, z: 1 }, 0, ( q ) => { assert.ok( q.vz >= last - 1e-3 && Math.abs( q.y - 0.5 ) < 0.02 && Math.abs( q.vx ) < 1e-6, `smooth at z ${ q.z }` ); last = q.vz; } );
	assert.ok( b.z > 40 && b.z < 110, `z ${ b.z }` );

} );
test( 'walls stop it at any speed; it bounces a little', () => {

	const C = createCollider( buildStage( { make( S ) { S.box( 0, 0, 0, 40, 40 ); S.wall( 0, 0, 8, 40, 0.5, 3 ); } } ) );
	for ( const v of [ 5, 12, 30, 45 ] ) { const b = Object.assign( newBall( 0, 0.5, 0 ), { vz: v } ); run( C, b, 4 ); assert.ok( b.z < 7.3, `at ${ v } m/s: z ${ b.z }` ); assert.ok( b.vz <= 0.01 && b.z < 7.2, 'and comes away' ); }

} );
test( 'moving parts carry it: across, round and up', () => {

	const go = ( move ) => { const C = createCollider( buildStage( { make( S ) { S.moving( 0, 0, 0, move ).disc( 0, 0, 0, 4 ); } } ) ); return ( b, s ) => run( C, b, s ); };
	let b = go( ( T ) => ( { x: 5 - 5 * Math.cos( T ) } ) )( newBall( 0, 0.5, 0 ), Math.PI ); assert.ok( Math.abs( b.x - 10 ) < 1.2 && b.on === 1, `across: ${ b.x }` );
	b = go( ( T ) => ( { y: 2 * Math.sin( T ) } ) )( newBall( 0, 0.5, 0 ), 6 ); assert.ok( Math.abs( b.y - 0.5 - 2 * Math.sin( 6 ) ) < 0.15, `up and down: ${ b.y }` );
	b = go( ( T ) => ( { yaw: T * 0.6 } ) )( Object.assign( newBall( 0, 0.5, 2 ), { vx: 1.2 } ), 4 ); assert.ok( b.on === 1 && Math.abs( Math.hypot( b.x, b.z ) - 2 ) < 0.7, `round: ${ b.x } ${ b.z }` );

} );
test( 'a bumper throws it back', () => {

	const C = createCollider( buildStage( { make( S ) { S.box( 0, 0, 0, 40, 40 ); S.bumper( 0, 0, 5 ); } } ) ), b = Object.assign( newBall( 0, 0.5, 0 ), { vz: 6 } );
	run( C, b, 1 ); assert.ok( b.vz < - 5 && b.z < 4 );

} );
test( 'the goal: through it either way, not over or beside it', () => {

	const g = { x: 1, y: 2, z: 3, yaw: 0.7 }, s = Math.sin( 0.7 ), c = Math.cos( 0.7 ), at = ( u, v, h ) => [ 1 + c * u + s * v, 2 + h, 3 - s * u + c * v ];
	assert.ok( throughGoal( g, ...at( 0, - 0.2, 0.5 ), ...at( 0, 0.2, 0.5 ) ) ); assert.ok( throughGoal( g, ...at( 1, 0.2, 0.5 ), ...at( 1, - 0.2, 0.5 ) ) );
	assert.ok( throughGoal( g, ...at( 0, - 0.2, 5 ), ...at( 0, 0.2, 5 ) ), 'flown over it: in' ); assert.ok( ! throughGoal( g, ...at( 3.6, - 0.2, 0.5 ), ...at( 3.6, 0.2, 0.5 ) ) ); assert.ok( ! throughGoal( g, ...at( 0, - 0.2, 12 ), ...at( 0, 0.2, 12 ) ) ); assert.ok( ! throughGoal( g, ...at( 0, 0.2, 0.5 ), ...at( 0, 0.4, 0.5 ) ) );

} );

// two machines, each moving its own ball and hearing of the other's `lag` ms late (as link.js: going on as it was)
for ( const lag of [ 0, 40, 100, 180 ] ) for ( const [ va, vb ] of [ [ 9, 0 ], [ 8, - 8 ], [ 12, 5 ] ] ) test( `a knock at ${ lag } ms, ${ va } into ${ vb } m/s: felt once by both, whoever sees it first`, () => {

	const C = createCollider( buildStage( { make( S ) { S.box( 0, 0, 0, 200, 200 ); } } ) ), wire = [];
	const P = [ [ - 6, va ], [ 0, vb ] ].map( ( [ x, v ], i ) => { const p = { b: Object.assign( newBall( x, 0.5, i * 0.2 ), { vx: v } ), hist: [], hits: 0 }; p.bumps = createBumps( { send: ( _, d ) => wire.push( { to: 1 - i, d, at: p.now + lag } ) } ); return p; } );
	for ( let n = 0; n < 240; n ++ ) {

		const now = n * DT * 1000;
		for ( const p of P ) { p.now = now; if ( n % 4 === 0 ) p.hist.push( { t: now, x: p.b.x, y: p.b.y, z: p.b.z, vx: p.b.vx, vy: p.b.vy, vz: p.b.vz } ); }
		P.forEach( ( p, i ) => {

			stepBall( C, p.b, still, 0 );
			const o = P[ 1 - i ].hist.findLast( ( h ) => h.t <= now - lag ); // (undefined at first: nothing heard yet)
			if ( o ) { const a = Math.min( 0.25, ( now - o.t ) / 1000 ); if ( p.bumps.step( p.b, [ { ...o, id: 'x', x: o.x + o.vx * a, z: o.z + o.vz * a } ], now ) ) p.hits ++; }
			for ( let k = wire.length - 1; k >= 0; k -- ) if ( wire[ k ].to === i && wire[ k ].at <= now ) { if ( p.bumps.receive( 'x', wire[ k ].d, p.b, now ) ) p.hits ++; wire.splice( k, 1 ); }

		} );

	}
	const [ a, b ] = P;
	assert.equal( a.hits, 1, 'the one behind feels it once' ); assert.equal( b.hits, 1, 'and so does the other' );
	assert.ok( b.b.vx > a.b.vx + 2, `they part: ${ a.b.vx.toFixed( 1 ) } and ${ b.b.vx.toFixed( 1 ) }` );
	assert.ok( Math.abs( a.b.vx + b.b.vx - ( va + vb ) * Math.exp( - 0.32 * 2 ) ) < 4, 'about as much push as there was' );

} );
