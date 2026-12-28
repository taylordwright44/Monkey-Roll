// The sky, for whoever goes flat out, and on a phone: tornadoes throw it where they should, the wind blows it about there too, and fans catch it however fast it comes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, getStage } from '../src/game/levels.js';
import { buildStage } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, throughGoal, fallen, takes, DT } from '../src/game/physics.js';
import { roll } from './bot.js';
import { createPhone } from './phone.js';
const ci = COURSES.findIndex( ( c ) => c.theme === 'sky' ), sky = ( name ) => getStage( ci, COURSES[ ci ].stages.findIndex( ( s ) => s.name === name ) );
const made = ( make ) => createCollider( buildStage( { name: 'sky', make( S ) { S.start( 0, 0, 0 ); S.goal( 0, 0, - 60, 0 ); make( S ); } } ) );

test( 'a tornado on a phone: however it\'s tipped and turned in there, down where the tornado throws it', () => {

	const s = sky( 'Tornado Alley' ), C = createCollider( s ), two = s.storms.filter( ( q ) => ! q.show ); assert.equal( two.length, 2 );
	for ( const q of two ) for ( const x of [ - 2, 0, 2 ] ) for ( const v of [ 6, 13 ] ) for ( const turn of [ - 0.5, 0, 0.5 ] ) for ( const y of [ - 0.3, 1 ] ) {

		const b = Object.assign( newBall( q.x + x, q.y + 1.52, q.z - 9.5 ), { vz: v } ), p = createPhone( s, b, 0, C ); let T = 0, flung = false, down = false;
		for ( ; T < 14 && ! down; T += DT ) { p.step( T, { turn: b.wind || flung ? turn : 0, y: b.wind || flung ? y : 1 } ); flung ||= b.boosted === q; down = flung && b.ground; assert.ok( ! fallen( s, b ) && b.y > q.y - 5, `lost, from ${ x } at ${ v } m/s, turned ${ turn }, tipped ${ y }` ); }
		assert.ok( down && b.y > q.y + 8, `up and down again by ${ T.toFixed( 1 ) } s` );

	}

} );
test( 'a gust across a road blows a phone\'s ball as far as a mouse\'s', () => {

	const s = sky( 'Blown Off Course' ), C = createCollider( s ), f = s.fans[ 0 ]; let T0 = 0; while ( f.blow( T0 ) < 1 ) T0 += 0.05;
	for ( const touch of [ true, false ] ) { const b = Object.assign( newBall( 0, 0.52, f.z - 1.5 ), { vz: 6 } ), p = createPhone( s, b, 0, C ); for ( let T = 0; T < 0.9; T += DT ) p.step( T0 + T, { y: 0.2, touch } ); assert.ok( Math.abs( b.x ) > 2.5, `${ touch ? 'phone' : 'mouse' }: ${ b.x }` ); }

} );
test( 'a fan in the floor catches whoever comes in fast, and floats them', () => {

	for ( const v of [ 6, 12, 18, 25 ] ) for ( const y of [ 0.52, 2.5 ] ) { const C = made( ( S ) => { S.box( 0, 0, 0, 30, 30 ); S.fan( 0, 0, 0, { h: 9 } ); } ), b = Object.assign( newBall( 0, y, - 6 ), { vz: v } ); for ( let T = 0; T < 4; T += DT ) stepBall( C, b, { x: 0, z: T < 0.4 ? 1 : 0 }, T ); assert.ok( b.y > 8 && Math.hypot( b.x, b.z ) < 3, `${ v } m/s, ${ y } up: ends at ${ b.y.toFixed( 1 ) }, ${ b.z.toFixed( 1 ) }` ); }

} );
test( 'a ring of wind: nothing to hit at its rim, and one just missed still takes you', () => {

	for ( const [ x, y ] of [ [ 0, 3.4 ], [ 3.4, 0 ], [ 0, 4.6 ], [ - 4, 0 ] ] ) for ( const v of [ 18, 32 ] ) { const C = made( ( S ) => { S.box( 0, - 30, 0, 4, 4 ); S.gust( 0, 10, 10, { yaw: 0, len: 40, v: 24 } ); } ), b = Object.assign( newBall( x, 10 + y, 2 ), { vz: v, vy: 3 } ); for ( let T = 0; b.z < 42; T += DT ) { stepBall( C, b, { x: 0, z: 0 }, T ); assert.ok( b.vz > v * 0.7 && T < 5 ); } assert.ok( Math.hypot( b.x, b.y - 10 ) < 1.6, `${ x }, ${ y } off at ${ v }: ${ b.x.toFixed( 1 ) }, ${ b.y.toFixed( 1 ) }` ); }

} );
// (all the way ahead, never braking: only steered at the next place along the route)
const flatOut = ( name, x, trace = null, hard = false ) => {

	const s = sky( name ), C = createCollider( s ), b = newBall( s.start.x + x, s.start.y + 0.5, s.start.z ), p = createPhone( s, b, 0, C ), R = s.route; let i = 0;
	for ( let T = 0; T < s.limit; T += DT ) {

		const o = R[ i ][ 2 ] ?? {}, d = Math.hypot( R[ i ][ 0 ] - b.x, R[ i ][ 1 ] - b.z ); if ( i < R.length - 1 && ( o.on ? o.on( b, T ) : d < 2 && ( ! o.wait || o.wait( T, b ) ) ) ) i ++;
		const [ gx, gz ] = i === R.length - 1 && b.z > s.goal.z + 1 ? [ s.goal.x, s.goal.z - 2 ] : R[ i ], q = Math.atan2( gx - b.x, gz - b.z ) - p.cam.yaw, off = Math.atan2( Math.sin( q ), Math.cos( q ) ), px = b.x, py = b.y, pz = b.z, up = ! hard && o.wait && d < 4;
		p.step( T, { y: up ? 0 : 1, turn: Math.abs( off ) < 0.06 ? 0 : Math.max( - 1, Math.min( 1, - off * 2 ) ) } ); if ( trace?.( T, b, i ) ) return T;
		if ( throughGoal( s.goal, px, py, pz, b.x, b.y, b.z ) ) return T; if ( fallen( s, b ) ) return `off at ${ px.toFixed( 0 ) }, ${ py.toFixed( 0 ) }, ${ pz.toFixed( 0 ) } after ${ T.toFixed( 1 ) } s`;

	}
	return `stuck at ${ b.x.toFixed( 0 ) }, ${ b.y.toFixed( 0 ) }, ${ b.z.toFixed( 0 ) }`;

};
for ( const name of [ 'Lift Off', 'Long Jump', 'Jet Stream' ] ) test( `${ name }, on a phone: forward all the way, never braking, gets there`, () => { for ( const x of [ - 1.5, 0, 1.5 ] ) { const r = flatOut( name, x ); assert.equal( typeof r, 'number', `from ${ x }: ${ r }` ); } } );
// (off the ramp's pad and through its wind, and never let up: into the fan, not over it)
test( 'Eye of the Storm, on a phone: the first ramp taken flat out ends up the fan, not past it', () => { for ( const x of [ - 1.5, 0, 1.5 ] ) { const r = flatOut( 'Eye of the Storm', x, ( T, b ) => b.z > 96 && b.y > 15.8, true ); assert.equal( typeof r, 'number', `from ${ x }: ${ r }` ); } } );
// (there's something to roll to it on; or whoever goes that way goes through it: not only near it, or in some wind)
for ( const [ i, { name } ] of COURSES[ ci ].stages.entries() ) test( `${ name }: every banana in the air is on the way somebody flies`, () => {

	const s = getStage( ci, i ), C = createCollider( s ), got = new Set(), last = { x: 0, y: 0, z: 0 }, see = ( b ) => { s.bananas.forEach( ( q, j ) => { if ( ! got.has( j ) && takes( q, last, b ) ) got.add( j ); } ); last.x = b.x; last.y = b.y; last.z = b.z; };
	for ( const spot of [ 0, 3, 6 ] ) roll( s, { spot, each: see } );
	for ( const x of [ - 1, 0, 1 ] ) flatOut( name, x, ( T, b ) => see( b ) );
	for ( const [ j, q ] of s.bananas.entries() ) { if ( got.has( j ) ) continue; let ok = false;
		// (let go there, whenever: it lies on a floor, or something under it throws the ball back up through it)
		for ( let T0 = 0; T0 < 8 && ! ok; T0 ++ ) { const b = newBall( q.x, q.y, q.z ); let thrown = false, away = false; for ( let n = 0; n < 300 && ! ok; n ++ ) { stepBall( C, b, { x: 0, z: 0 }, T0 + n / 120 ); thrown ||= !! b.sprung; const at = takes( q, b, b ); away ||= ! at; ok = ! b.wind && at && ( thrown && away || b.ground && n < 40 ); } }
		assert.ok( ok, `banana ${ j } at ${ q.x.toFixed( 1 ) }, ${ q.y.toFixed( 1 ) }, ${ q.z.toFixed( 1 ) }` ); }

} );
test( 'a banana rolled through between two pictures counts, and one beside the way doesn\'t', () => {

	const q = { x: 0, y: 0.75, z: 5, worth: 1 }; assert.ok( takes( q, { x: 0.5, y: 0.5, z: 3.5 }, { x: 0.5, y: 0.5, z: 6.5 } ) && ! takes( q, { x: 2, y: 0.5, z: 3.5 }, { x: 2, y: 0.5, z: 6.5 } ) && ! takes( q, { x: 0, y: 0.5, z: - 40 }, { x: 0, y: 0.5, z: 40 } ), 'and not on being put somewhere else' );

} );
