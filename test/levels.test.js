// Every stage can be finished, by a bot that only tips the floor (bot.js); and the pieces are sound
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, getStage } from '../src/game/levels.js';
import { startSpot } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, poseOf, toLocal, KIND, G, JUMP } from '../src/game/physics.js';
import { MAX_PLAYERS } from '../src/game/name.js';
import { roll } from './bot.js';

// (just off track to ride, whichever way up that is)
const onTrack = ( { groups: [ g ] }, n ) => { for ( let k = 0; k < g.kind.length; k ++ ) if ( [ KIND.ride, KIND.coaster, KIND.glide ].includes( g.kind[ k ] ) ) { const d = [ 0, 1, 2 ].map( ( a ) => [ n.x, n.y, n.z ][ a ] - g.pos[ k * 3 + a ] ), up = d.reduce( ( s, v, a ) => s + v * g.nrm[ k * 3 + a ], 0 ); if ( up > 0.4 && up < 1 && Math.hypot( ...d ) < 1.1 ) return true; } return false; };

// (over a haunted floor, whichever way that faces: at some time)
const haunted = ( { groups }, n ) => groups.some( ( g ) => g.kind.includes( KIND.spook ) && [ 0, 1, 2, 3, 4, 5, 6, 8 ].some( ( T ) => {

	const p = g.move ? toLocal( poseOf( g, T ), n.x, n.y, n.z ) : [ n.x, n.y, n.z ];
	for ( let t = 0; t < g.kind.length; t += 3 ) if ( g.kind[ t ] === KIND.spook ) {

		const N = [ 0, 1, 2 ].map( ( a ) => g.nrm[ t * 3 + a ] ), at = ( k ) => [ 0, 1, 2 ].map( ( a ) => g.pos[ ( t + k ) * 3 + a ] ), [ A, B, C ] = [ at( 0 ), at( 1 ), at( 2 ) ], up = N.reduce( ( s, v, a ) => s + v * ( p[ a ] - A[ a ] ), 0 );
		const side = ( u, v ) => { const e = [ 0, 1, 2 ].map( ( a ) => v[ a ] - u[ a ] ), f = [ 0, 1, 2 ].map( ( a ) => p[ a ] - u[ a ] ); return N[ 0 ] * ( e[ 1 ] * f[ 2 ] - e[ 2 ] * f[ 1 ] ) + N[ 1 ] * ( e[ 2 ] * f[ 0 ] - e[ 0 ] * f[ 2 ] ) + N[ 2 ] * ( e[ 0 ] * f[ 1 ] - e[ 1 ] * f[ 0 ] ); };
		if ( up > 0.3 && up < 1.3 && side( A, B ) > - 1e-6 && side( B, C ) > - 1e-6 && side( C, A ) > - 1e-6 ) return true;

	}
	return false;

} ) );

// (in a fan's stream, not above where the ball floats)
const blownTo = ( { fans }, n ) => fans.some( ( f ) => { const d = [ n.x - f.x, n.y - f.y, n.z - f.z ], a = d.reduce( ( s, v, i ) => s + v * f.f[ i ], 0 ); return a > 0 && a < ( f.up ? f.len * ( 1 - 3.5 / f.v ) + 0.6 : f.len ) && Math.hypot( ...d.map( ( v, i ) => v - f.f[ i ] * a ) ) < f.r * 0.8; } );

COURSES.forEach( ( c, ci ) => c.stages.forEach( ( s, i ) => test( `${ c.name }: ${ s.name }`, () => {

	const stage = getStage( ci, i ), C = createCollider( stage );
	const met = new Set(); // (bananas in the air, over a jump: rolled through)
	for ( const spot of [ 0, 3, 6 ] ) { const r = roll( stage, { spot, each: ( b ) => stage.bananas.forEach( ( n, j ) => { if ( Math.hypot( n.x - b.x, n.y - b.y, n.z - b.z ) < 0.95 ) met.add( j ); } ) } ); assert.ok( r.done !== null, `from place ${ spot }: ${ JSON.stringify( r ) }` ); assert.ok( r.done < stage.limit * 0.75, `with time to spare (${ r.done.toFixed( 1 ) } s)` ); }
	// (all twelve stand where they start; every banana can be reached: something to stand on under it, at some time)
	for ( let k = 0; k < MAX_PLAYERS; k ++ ) { const q = startSpot( stage, k ), b = newBall( q.x, q.y, q.z ); for ( let n = 0; n < 240; n ++ ) stepBall( C, b, { x: 0, z: 0 }, n / 120 ); assert.ok( Math.hypot( b.x - q.x, b.y - q.y, b.z - q.z ) < 0.4, `place ${ k } holds` ); }
	for ( const [ j, n ] of stage.bananas.entries() ) assert.ok( met.has( j ) || onTrack( stage, n ) || haunted( stage, n ) || blownTo( stage, n ) || [ 0, 1, 2, 3, 4, 5, 6, 8 ].some( ( T ) => { const b = newBall( n.x, n.y + 0.2, n.z ); for ( let t = 0; t < 120; t ++ ) { stepBall( C, b, { x: 0, z: 0 }, T + t / 120 ); if ( b.on >= 0 ) return true; } return false; } ), `banana ${ j } at ${ n.x.toFixed( 1 ) } ${ n.z.toFixed( 1 ) } hangs over nothing` );
	assert.ok( stage.bananas.length <= 60 && stage.bananas.some( ( b ) => b.worth === 10 ) || ci === 0 );

} ) ) );

test( 'the walls that come at you: in a hole as it sinks away, nobody\'s taken down through the floor; jumping alone clears neither kind, a trampoline only the low ones', () => {

	const find = ( name ) => { for ( const [ c, q ] of COURSES.entries() ) { const i = q.stages.findIndex( ( s ) => s.name === name ); if ( i >= 0 ) return getStage( c, i ); } };
	for ( const name of [ 'Hole in the Wall', 'Step Right Up!' ] ) {

		const s = find( name ), C = createCollider( s ), walls = s.groups.filter( ( g ) => g.gone ); assert.equal( walls.length, 8 );
		for ( const g of walls ) {

			let T = 0; while ( ! g.gone( T ) ) T += 0.05;
			const { x, z } = poseOf( g, T );
			for ( let u = - 5; u <= 5; u += 0.5 ) { const b = newBall( x + u, 0.5, z ); for ( let i = 0; i < 240; i ++ ) stepBall( C, b, { x: 0, z: 0 }, T + i / 120 ); assert.ok( b.y > 0.4 && b.y < 0.6, `${ name }: ${ u } across, at ${ b.y }` ); }

		}

	}
	const s = find( 'Step Right Up!' ), tops = s.groups.filter( ( g ) => g.gone ).map( ( g ) => Math.max( ...g.pos.filter( ( _, i ) => i % 3 === 1 ) ) ), up = ( v ) => v * v / ( 2 * G );
	const pad = Math.max( ...s.groups.map( ( g ) => g.spring ) ), low = tops.filter( ( y ) => y < 3 ), tall = tops.filter( ( y ) => y >= 3 );
	assert.ok( low.length === 3 && tall.length === 5 );
	for ( const y of low ) assert.ok( up( JUMP[ 1 ] ) + 0.5 < y && up( pad ) > y + 1 );
	for ( const y of tall ) assert.ok( up( pad ) + 1 < y && up( JUMP[ 2 ] ) + 1 < y );

} );
