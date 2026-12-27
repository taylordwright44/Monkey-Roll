// Ice, springs, rings, holes, layers, and the camera's way clear
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStage, KIND } from '../src/game/stage.js';
import { COURSES, getStage } from '../src/game/levels.js';
import { createCollider, newBall, stepBall, clearWay, jumpBall, boostBall, BOOST_TOP, R } from '../src/game/physics.js';

const go = ( C, o, s, lean = { x: 0, z: 0 }, each = null ) => { const b = Object.assign( newBall( 0, 0.5, 0 ), o ); for ( let i = 0; i < s * 120; i ++ ) { stepBall( C, b, lean, i / 120 ); each?.( b ); } return b; };
const made = ( make ) => createCollider( buildStage( { make } ) );

test( 'ice: harder to get going, and to stop', () => {

	const F = made( ( S ) => S.box( 0, 0, 0, 20, 200 ) ), I = made( ( S ) => S.box( 0, 0, 0, 20, 200, { kind: KIND.ice } ) );
	assert.ok( go( I, {}, 1, { x: 0, z: 1 } ).vz < go( F, {}, 1, { x: 0, z: 1 } ).vz * 0.65 );
	assert.ok( go( I, { vz: 8 }, 3 ).vz > 7 && go( F, { vz: 8 }, 3 ).vz < 4 );

} );
test( 'a trampoline and a cap throw as high whatever falls on them; the rim and stem don\'t', () => {

	for ( const k of [ 'trampoline', 'mushroom' ] ) {

		const C = made( ( S ) => S[ k ]( 0, 0, 0, 2.4, 13 ) ), D = k === 'mushroom' ? made( ( S ) => S.mushroom( 0, 0, 0, 2.4, { v: 13 } ) ) : C, tops = [ 1, 9 ].map( ( y ) => { let top = 0, up = false; go( D, { y }, 2.4, undefined, ( b ) => { up ||= !! b.sprung; if ( up ) top = Math.max( top, b.y ); } ); return top; } );
		assert.ok( Math.abs( tops[ 0 ] - tops[ 1 ] ) < 0.1 && Math.abs( tops[ 0 ] - 4.5 ) < 0.15, `${ k } ${ tops }` );

	}
	const stem = go( made( ( S ) => S.mushroom( 0, 0, 0, 2.4, { h: 6 } ) ), { y: - 4, z: - 3, vz: 8, vy: 6 }, 0.4 );
	assert.ok( stem.vy < 6 && ! stem.sprung );

} );
test( 'a trampoline that stands on a floor has a ramp round it: rolled up onto with next to no speed lost', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 30, 60 ); S.trampoline( 0, 0.02, 0, 2.4, 13, { floor: 0.02 } ); } );
	for ( const [ v, push, least ] of [ [ 2, 1, 1.9 ], [ 5, 1, 4.9 ], [ 8, 1, 7.9 ], [ 5, 0, 2.5 ], [ 8, 0, 6 ] ] ) {

		const b = newBall( 0, 0.5, - 6 ); b.vz = v; let low = v;
		for ( let t = 0; t < 600 && ! b.sprung; t ++ ) { low = Math.min( low, b.vz ); stepBall( C, b, { x: 0, z: push }, t / 120 ); }
		assert.ok( b.sprung && low > least, `at ${ v } m/s${ push ? ', pushing' : '' }: ${ low.toFixed( 1 ) } at the slowest` );

	}

} );
test( 'a jump and a super jump: how high, off the floor only, once; a boost: faster, to a point', () => {

	const C = made( ( S ) => S.box( 0, 0, 0, 40, 400 ) );
	for ( const [ how, high ] of [ [ 1, 1.3 ], [ 2, 3.7 ] ] ) {

		const b = go( C, {}, 0.1 ); let top = 0;
		assert.ok( jumpBall( b, how ) ); assert.ok( ! jumpBall( b, how ) );
		for ( let i = 0; i < 240; i ++ ) { stepBall( C, b, { x: 0, z: 0 }, 0 ); if ( i === 12 ) assert.ok( ! jumpBall( b, how ), 'not in the air' ); top = Math.max( top, b.y - 0.5 ); }
		assert.ok( Math.abs( top - high ) < 0.12, `${ how }: ${ top }` ); assert.ok( b.ground );

	}
	assert.ok( ! jumpBall( go( C, {}, 0.1 ), 0 ) );
	const P = made( ( S ) => S.trampoline( 0, 0, 0, 2.4, 13 ) ), b = newBall( 0, 1, 0 ); while ( ! b.sprung ) stepBall( P, b, { x: 0, z: 0 }, 0 ); assert.ok( ! jumpBall( b, 2 ), 'not on top of a trampoline\'s throw' );
	const f = go( C, { vz: 6 }, 0.1 ), v = f.vz; boostBall( f, 0, 2 ); assert.ok( Math.abs( f.vz - v - 9 ) < 1e-9 ); boostBall( f, 0, 1 ); assert.ok( Math.abs( f.vz - BOOST_TOP ) < 1e-9 );
	const w = made( ( S ) => { S.box( 0, 0, 0, 40, 60 ); S.wall( 0, 0, 12, 10, 3, 0.4 ); } ), h = go( w, { vz: BOOST_TOP }, 1.5 ); assert.ok( h.z < 12, 'and not through a wall' );

} );
test( 'a speed pad: off its way, at its speed, without a trip; a loop: round it from a pad, from any place on the way; too slow, back down', () => {

	const flat = ( o ) => { const C = made( ( S ) => { S.box( 0, 0, 0, 20, 80 ); S.boost( 0, 0, 0, { v: 20 } ); } ); let y = 0, n = 0; const b = go( C, { z: - 8, ...o }, 1, undefined, ( q ) => { y = Math.max( y, q.y ); n += q.boosted ? 1 : 0; } ); return { b, y, n }; };
	const f = flat( { vz: 12 } ); assert.ok( f.n && f.b.vz > 17 && f.y < 0.52, JSON.stringify( f ) );
	assert.ok( ! flat( { x: 4, vz: 12 } ).n, 'not beside it' ); assert.ok( flat( { vz: 26 } ).b.vz > 18.5, 'never slower for it' );
	for ( const k of [ 1, - 1 ] ) for ( const x of [ - 1.1, 0, 1.1 ] ) for ( const r of [ 4, 5 ] ) for ( const push of [ - 1, 0, 1 ] ) {

		const C = made( ( S ) => { S.path( [ [ 0, 0, - 20 ], [ 0, 0, 0 ] ], { w: 3.6, rail: 2 } ); S.boost( 0, 0, - 6, { v: r > 4 ? 24 : 22 } ); S.loop( 0, 0, 0, 0, { r, shift: k * 4.8 } ); S.path( [ [ k * 4.8, 0, 0 ], [ k * 4.8, 0, 60 ] ], { w: 5.4, rail: 2 } ); } );
		let top = 0, out = false; go( C, { x, z: - 12, vz: 9 }, 4, { x: push * 0.7, z: 0.7 }, ( b ) => { top = Math.max( top, b.y ); out ||= b.z > 15 && b.x * k > 2 && b.y > 0; } );
		assert.ok( out && top > 2 * r - R - 0.2, `r ${ r } to ${ k } at ${ x }, leaning ${ push }: ${ top }` );

	}
	const C = made( ( S ) => { S.path( [ [ 0, 0, - 30 ], [ 0, 0, 0 ] ], { w: 3.6, rail: 2 } ); S.loop( 0, 0, 0 ); } ), s = go( C, { z: - 4, vz: 9 }, 2 ); assert.ok( s.z < 0 && s.vz < 0 && s.y > 0.4, 'rolls back' );

} );
test( 'a hole lets the ball through, and nowhere else does', () => {

	const C = made( ( S ) => S.box( 0, 0, 0, 20, 20, { holes: [ { x: 0, z: 0, r: 1.5 }, { x: 6, z: 0, star: 2 }, { x: - 6, z: 0, w: 2.4, d: 2.4, yaw: 0.6 } ] } ) );
	for ( const x of [ 0, 6, - 6 ] ) assert.ok( go( C, { x }, 1 ).y < - 3, `falls in at ${ x }` );
	for ( let x = - 9; x <= 9; x += 0.75 ) for ( const z of [ - 7, - 3.2, 3.2, 7 ] ) assert.ok( Math.abs( go( C, { x, z }, 0.5 ).y - 0.5 ) < 0.01, `stands at ${ x } ${ z }` );

} );
test( 'a ring: in at one, out of the other, going its way', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 10, 10 ); S.box( 50, 5, 0, 10, 10 ); S.warp( 0, 0, 3, 0, 50, 5, 0, Math.PI / 2 ); } );
	const b = go( C, { vz: 7 }, 0.6 ); assert.ok( b.x > 50 && b.vx > 5 && Math.abs( b.vz ) < 0.1 && Math.abs( b.y - 5.5 ) < 0.05, JSON.stringify( b ) );
	assert.ok( go( C, { x: 2, vz: 7 }, 0.6 ).x < 3, 'past the side of it: nothing' );

} );
test( 'the camera\'s way: stopped by a wall and a floor, not by a rail', () => {

	const C = made( ( S ) => { S.box( 0, 0, 0, 20, 20 ); S.wall( 0, 0, - 4, 10, 0.5, 6 ); S.path( [ [ 0, 0, 12 ], [ 0, 0, 30 ] ], { w: 4, rail: 2 } ); } ), a = { x: 0, y: 1.1, z: 0 };
	const f = clearWay( C, 0, a, { x: 0, y: 3, z: - 6 } ); assert.ok( f > 0.4 && f < 0.62, String( f ) );
	assert.equal( clearWay( C, 0, a, { x: 0, y: 3, z: 6 } ), 1 );
	assert.ok( clearWay( C, 0, a, { x: 0, y: - 3, z: 6 } ) < 0.5 );
	assert.equal( clearWay( C, 0, { x: 0, y: 1.1, z: 20 }, { x: 4, y: 1.3, z: 20 } ), 1 );

} );
test( 'no two pieces share a face and a layer (they\'d flicker)', () => {

	let shared = 0;
	for ( const [ c, course ] of COURSES.entries() ) for ( let i = 0; i < course.stages.length; i ++ ) {

		const s = getStage( c, i ), g = s.groups[ 0 ], flat = []; // (level tops: triangles facing up at one height)
		for ( let t = 0; t < g.pos.length; t += 9 ) { const y = g.pos[ t + 1 ]; if ( g.nrm[ t + 1 ] > 0.999 && Math.abs( g.pos[ t + 4 ] - y ) < 1e-4 && Math.abs( g.pos[ t + 7 ] - y ) < 1e-4 ) flat.push( { y, l: g.layer[ t / 3 ], p: [ 0, 3, 6 ].map( ( k ) => [ g.pos[ t + k ], g.pos[ t + k + 2 ] ] ) } ); }
		const inside = ( q, p ) => { const s2 = ( a, b ) => ( b[ 0 ] - a[ 0 ] ) * ( q[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( q[ 0 ] - a[ 0 ] ), d = [ s2( p[ 0 ], p[ 1 ] ), s2( p[ 1 ], p[ 2 ] ), s2( p[ 2 ], p[ 0 ] ) ]; return d.every( ( v ) => v > 1e-3 ) || d.every( ( v ) => v < - 1e-3 ); };
		const mid = ( p ) => [ ( p[ 0 ][ 0 ] + p[ 1 ][ 0 ] + p[ 2 ][ 0 ] ) / 3, ( p[ 0 ][ 1 ] + p[ 1 ][ 1 ] + p[ 2 ][ 1 ] ) / 3 ];
		for ( const a of flat ) for ( const b of flat ) if ( a !== b && Math.abs( a.y - b.y ) < 1e-3 && inside( mid( a.p ), b.p ) ) { shared ++; assert.notEqual( a.l, b.l, `${ s.name } at ${ mid( a.p ) }` ); }

	}
	assert.ok( shared > 0, 'some pieces do overlap' ); console.log( `overlapping faces told apart: ${ shared }` );

} );
