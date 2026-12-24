// The casino's pieces: a flipper bats the ball back up the table, dice and coins shove it and never push it through the floor, a wheel takes it round
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, getStage } from '../src/game/levels.js';
import { buildStage, FACE, cellAt } from '../src/game/stage.js';
import { createCollider, newBall, stepBall } from '../src/game/physics.js';
const made = ( make ) => createCollider( buildStage( { name: 'casino', make( S ) { S.start( 0, 0, 0 ); S.goal( 0, 0, - 60, 0 ); make( S ); } } ) );
const go = ( C, b, s, each = null ) => { for ( let i = 0; i < s * 120; i ++ ) { stepBall( C, b, { x: 0, z: 0 }, i / 120 ); each?.( b, i / 120 ); } return b; };

test( 'a flipper sends the ball off up the table, whichever side it is and way the table falls', () => {

	for ( const dir of [ 1, - 1 ] ) for ( const side of [ 1, - 1 ] ) {

		const C = made( ( S ) => { S.box( 0, 0, 0, 40, 60 ); S.flipper( side * 5, 0, 0, side, { dir, flip: ( T ) => Math.max( 0, Math.min( 1, ( T - 0.5 ) / 0.3 ) ) } ); } );
		let up = 0; go( C, newBall( side * 2.4, 0.52, - dir * 0.6 ), 1.5, ( b ) => { up = Math.max( up, - dir * b.vz ); } ); assert.ok( up > 5 && up < 30, `${ up } m/s` );

	}

} );
test( 'a die or a coin that rolls over a ball shoves it out of the way: it stays on the floor, and is never carried through it', () => {

	const s = 3, tumble = ( d ) => { const k = Math.floor( d ), a = ( d - k ) * Math.PI / 2; return { x: k * s + s / 2 + s / Math.SQRT2 * Math.cos( 0.75 * Math.PI - a ), y: s / Math.SQRT2 * Math.sin( 0.75 * Math.PI - a ), roll: - d * Math.PI / 2 }; };
	const dice = made( ( S ) => { S.box( 0, 0, 0, 80, 80 ); S.moving( - 9, 0, 0, ( T ) => tumble( Math.min( 6, T * 1.8 ) ) ).die( s ); } ), coin = made( ( S ) => { S.box( 0, 0, 0, 80, 80 ); S.moving( - 9, 2.2, 0, ( T ) => ( { x: Math.min( 18, T * 6 ), roll: - Math.min( 18, T * 6 ) / 2.2 } ) ).coin( 2.2, 0.9 ); } );
	for ( const C of [ dice, coin ] ) for ( let x = - 6; x <= 6; x += 0.75 ) for ( const z of [ - 1.6, - 0.8, 0, 0.3, 1.2 ] ) { let low = 9, fast = 0; go( C, newBall( x, 0.52, z ), 4, ( b ) => { low = Math.min( low, b.y ); fast = Math.max( fast, Math.hypot( b.vx, b.vy, b.vz ) ); } ); assert.ok( low > 0.35, `from ${ x }, ${ z }: down to ${ low }` ); assert.ok( fast < 30, `${ fast } m/s` ); }

} );
test( 'a wheel takes the ball round with it, and lets it through where a pocket is missing', () => {

	const C = made( ( S ) => { S.moving( 0, 0, 0, ( T ) => ( { yaw: 0.4 * T } ) ).wheel( 2, 8, 8, ( k ) => ( k % 2 ? null : FACE.red ) ); } );
	const whole = made( ( S ) => { S.moving( 0, 0, 0, ( T ) => ( { yaw: 0.4 * T } ) ).wheel( 2, 8, 8, () => FACE.red ); } ), b = go( whole, newBall( 0, 0.52, 5 ), 2.5 ); assert.ok( b.y > 0.4 && Math.atan2( b.x, b.z ) > 0.3, `round by ${ Math.atan2( b.x, b.z ) }` );
	assert.ok( go( C, newBall( Math.sin( 1.18 ) * 5, 0.52, Math.cos( 1.18 ) * 5 ), 1 ).y < - 3 );

} );
test( 'each picture is in a cell of its own', () => { const at = new Set( Object.values( FACE ).map( ( c ) => cellAt( c, 0.5, 0.5 ).map( ( v ) => v.toFixed( 3 ) ).join() ) ); assert.equal( at.size, Object.keys( FACE ).length ); for ( const c of Object.values( FACE ) ) for ( const v of cellAt( c, 1, 1 ).concat( cellAt( c, 0, 0 ) ) ) assert.ok( v > 0 && v < 1 ); } );
test( 'a card that falls: flat under it, safe in its hole, and nudged in from the hole\'s edge', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 40, 40 ); const m = S.moving( 0, 0, 0, ( T ) => ( { y: Math.max( 0.2, 10 - 25 * T ) } ) ); m.group.crush = true; m.card( 0, 0, 0, { w: 11, d: 8, h: 0.2, holes: [ { x: 2, z: 0, r: 1.9 } ] } ); } );
	for ( const [ x, z, flat ] of [ [ - 3, 0, 1 ], [ 2, 3, 1 ], [ 5, 0, 1 ], [ 2, 0, 0 ], [ 3.2, 0, 0 ], [ 2, - 1.3, 0 ], [ 3.7, 0, 0 ], [ - 8, 0, 0 ] ] ) { const b = go( C, newBall( x, 0.52, z ), 1.5 ); assert.equal( b.crushed, flat, `${ x }, ${ z }` ); if ( ! flat ) assert.ok( b.y > 0.4 && b.y < 1, `${ x }, ${ z }: at ${ b.y }` ); }

} );
test( 'every card that turns over is seen to shake just before it does, and lies still under the ball meanwhile', () => {

	const c = COURSES.findIndex( ( q ) => q.name === 'Monkey Casino' ), cards = COURSES[ c ].stages.flatMap( ( _, i ) => getStage( c, i ).groups.filter( ( g ) => g.look ) ); assert.equal( cards.length, 4 );
	for ( const g of cards ) {

		const off = ( T ) => Math.abs( g.look( T ).roll - g.move( T ).roll ), going = ( T ) => Math.abs( g.move( T + 0.01 ).roll - g.move( T ).roll ) > 1e-4;
		let T = 5; while ( going( T ) ) T += 0.01; while ( ! going( T ) ) T += 0.01;
		const seen = ( a, b ) => { let m = 0; for ( let t = a; t < b; t += 0.01 ) m = Math.max( m, off( t ) ); return m; };
		assert.ok( seen( T - 0.8, T - 0.05 ) > 0.03 ); assert.ok( seen( T - 2, T - 1 ) === 0 && seen( T + 0.05, T + 0.6 ) === 0 );
		for ( let t = T - 0.9; t < T - 0.05; t += 0.05 ) assert.ok( ! going( t ) );

	}

} );
