// Landmines: a ball that touches one sets it off, and everyone near is thrown, the nearer the harder; mines close by go off
// after it, one by one. Each is back a while later. A player's machine says only that it touched one (game.js tells the rest);
// everybody's works out the row that follows, and what it does to its own ball. No three.js.
//
//   const M = createMines( stage );   M.at( i, T ) → [ x, y, z ]   M.wait( i, T )   s till it's back (0: there)
//   M.trip( ball, T )  the one it touches, or −1      M.light( i, T )  set off → was it there?
//   M.step( T )        those that go off now: [ { i, x, y, z } ]        blast( ball, where )  → how hard, 0 … 1
import { poseOf, toWorld, R } from './physics.js';

export const TOUCH = R + 0.45, BLAST = 5.2, BACK = 8; // m: from its middle to the ball's; how far it's felt; s
const CHAIN = 2.3, FUSE = 0.14, OUT = 13, UP = 11; // m, s: to the next one; m/s: right on top of it

export function createMines( stage ) {

	const L = stage.mines ?? [], back = L.map( () => - Infinity ), lit = [];
	const at = ( i, T ) => { const m = L[ i ]; return m.g ? toWorld( poseOf( m.g, T ), m.x, m.y, m.z ) : [ m.x, m.y, m.z ]; };
	const wait = ( i, T ) => { const w = back[ i ] - T; return w > 0 && w <= BACK ? w : 0; }; // (more than that: the clock was put back)
	const light = ( i, T, fuse = 0 ) => { if ( ! L[ i ] || wait( i, T ) || lit.some( ( q ) => q.i === i ) ) return false; lit.push( { i, t: T + fuse } ); return true; };
	return {
		count: L.length, at, wait, light,
		trip( b, T ) {

			for ( let i = 0; i < L.length; i ++ ) { if ( ! L[ i ].g && Math.hypot( L[ i ].x - b.x, L[ i ].z - b.z ) > TOUCH || wait( i, T ) ) continue; const p = at( i, T ); if ( Math.hypot( p[ 0 ] - b.x, p[ 1 ] + 0.1 - b.y, p[ 2 ] - b.z ) < TOUCH ) return i; }
			return - 1;

		},
		step( T ) {

			const out = [];
			for ( let k = lit.length - 1; k >= 0; k -- ) {

				const { i, t } = lit[ k ];
				if ( t > T && t - T < 1 ) continue;
				lit.splice( k, 1 ); back[ i ] = T + BACK;
				const [ x, y, z ] = at( i, T ); out.push( { i, x, y, z } );

			}
			for ( const o of out ) for ( let j = 0; j < L.length; j ++ ) { const p = at( j, T ); if ( Math.hypot( p[ 0 ] - o.x, p[ 1 ] - o.y, p[ 2 ] - o.z ) < CHAIN ) light( j, T, FUSE ); }
			return out;

		}
	};

}

export function blast( b, o ) {

	const dx = b.x - o.x, dy = b.y - o.y, dz = b.z - o.z, d = Math.hypot( dx, dy, dz );
	if ( d >= BLAST ) return 0;
	const k = 1 - Math.max( 0, ( d - R ) / ( BLAST - R ) ) ** 1.5, h = Math.hypot( dx, dz ), v = Math.hypot( b.vx, b.vz );
	// (away from it; right on top of it: back the way it came)
	const [ ux, uz ] = h > 0.08 ? [ dx / h, dz / h ] : v > 0.1 ? [ - b.vx / v, - b.vz / v ] : [ 0, 1 ];
	b.vx = b.vx * 0.3 + ux * OUT * k; b.vz = b.vz * 0.3 + uz * OUT * k; b.vy = Math.max( 0, b.vy ) * 0.3 + ( dy < - 1 ? - 0.4 : 1 ) * UP * k;
	b.ground = false; b.on = - 1; b.ride = 0; b.air = 1; // (thrown: no jumping on top of it)
	return k;

}
