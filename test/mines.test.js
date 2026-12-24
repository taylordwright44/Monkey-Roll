// Mines: set off by a touch, felt by whoever's near, their neighbours after them, back again later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStage } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, DT } from '../src/game/physics.js';
import { createMines, blast, BACK, BLAST } from '../src/game/mines.js';

const level = ( put ) => buildStage( { name: 'field', make( S ) { S.start( 0, 0, 0 ); S.box( 0, 0, 0, 60, 60 ); S.goal( 0, 0, 25 ); put( S ); } } );

test( 'rolled onto: whoever\'s near flies up and away, the nearer the further; far off, nothing', () => {

	const s = level( ( S ) => S.mine( 0, 0, 3 ) ), C = createCollider( s ), M = createMines( s ), B = [ newBall( 0, 0.5, 0 ), newBall( 2.5, 0.5, 3 ), newBall( 0, 0.5, 3 + BLAST + 0.5 ) ];
	B[ 0 ].vz = 5; let went = 0; const top = [ 0, 0, 0 ];
	for ( let T = 0; T < 4; T += DT ) {

		for ( const b of B ) stepBall( C, b, { x: 0, z: 0 }, T );
		for ( const [ i, b ] of B.entries() ) top[ i ] = Math.max( top[ i ], b.y );
		const i = M.trip( B[ 0 ], T ); if ( i >= 0 ) M.light( i, T );
		for ( const e of M.step( T ) ) { went ++; const k = B.map( ( b ) => blast( b, e ) ); assert.ok( k[ 0 ] > k[ 1 ] && k[ 1 ] > 0.2 && k[ 2 ] === 0, k.join() ); assert.equal( B[ 0 ].ground, false ); }

	}
	assert.equal( went, 1 );
	assert.ok( top[ 0 ] > 2.5 && top[ 0 ] < 5 && top[ 1 ] > 1 && top[ 2 ] < 0.6, `how high: ${ top }` );
	assert.ok( B[ 0 ].z < - 3 && B[ 1 ].x > 5 && Math.abs( B[ 1 ].z - 3 ) < 0.1, 'thrown away from it' );

} );

test( 'one takes its neighbours with it, not those further off; each is back later, once', () => {

	const s = level( ( S ) => { for ( const x of [ 0, 2, 4, 9 ] ) S.mine( x, 0, 0 ); } ), M = createMines( s ), at = [];
	assert.ok( M.light( 0, 0 ) && ! M.light( 0, 0 ) );
	for ( let T = 0; T < 3; T += 1 / 60 ) for ( const e of M.step( T ) ) at.push( [ e.i, T ] );
	assert.deepEqual( at.map( ( a ) => a[ 0 ] ), [ 0, 1, 2 ] ); assert.ok( at[ 1 ][ 1 ] > 0.1 && at[ 2 ][ 1 ] > at[ 1 ][ 1 ] + 0.1 );
	assert.equal( M.light( 1, 3 ), false ); assert.equal( M.trip( newBall( 2, 0.5, 0 ), 3 ), - 1 ); assert.equal( M.wait( 3, 3 ), 0 );
	assert.equal( M.trip( newBall( 2, 0.5, 0 ), BACK + 1 ), 1 );
	assert.equal( M.wait( 0, - 5 ), 0, 'the clock put back: there again' );

} );

test( 'set down on a slope, leaning; one on a moving part goes with it; over nothing: an error', () => {

	const s = level( ( S ) => { S.box( 0, 3, 0, 6, 10, { pitch: 0.3 } ); S.mine( 0, 3.6, - 2 ); S.moving( 10, 0, 0, ( T ) => ( { x: T } ) ).mine( 1, 0, 0 ); } ), M = createMines( s );
	assert.ok( Math.abs( s.mines[ 0 ].y - 3 - 2 * Math.tan( 0.3 ) ) < 0.1 && s.mines[ 0 ].n[ 2 ] > 0.2 );
	assert.deepEqual( M.at( 1, 2 ), [ 13, 0, 0 ] );
	assert.throws( () => level( ( S ) => S.mine( 50, 0, 0 ) ), /no floor/ );

} );
