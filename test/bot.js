// A bot that rolls a stage along its route: → { done: s or null, falls, at }
import { createCollider, newBall, stepBall, throughGoal, DT, G } from '../src/game/physics.js';
import { startSpot } from '../src/game/stage.js';
export function roll( stage, { spot = 0, trace = null, each = null } = {} ) {

	const C = createCollider( stage ), s = startSpot( stage, spot ), b = newBall( s.x, s.y, s.z ), R = stage.route;
	let i = 0, T = 0;
	const lean = { x: 0, z: 0 };
	for ( ; T < stage.limit; T += DT ) {

		const o = R[ i ][ 2 ] ?? {};
		// (land: coming down on a spring, or a ledge, at that height: there as it lands; on to the next once thrown up again)
		const air = o.land === undefined ? 0 : Math.max( 0.12, ( b.vy + Math.sqrt( Math.max( 0, b.vy * b.vy + 2 * G * ( b.y - 0.5 - o.land ) ) ) ) / G );
		const [ x, z ] = o.at ? o.at( T, b, air ) : R[ i ], dx = x - b.x, dz = z - b.z, d = Math.hypot( dx, dz ), r = o.r ?? 1.2;
		if ( i < R.length - 1 && ( o.on ? o.on( b ) : o.land !== undefined ? ( d < Math.max( r, 2.6 ) && b.sprung ) || ( d < r && b.ground ) : d < r && ( ! o.wait || o.wait( T, b ) ) ) ) { i ++; continue; }
		// (the speed it wants: toward the point, slower as it nears one it has to wait at)
		const v = o.land !== undefined ? Math.min( 11, d / air ) : o.wait ? Math.min( o.v ?? 7, d * 1.8 ) : o.v ?? 7, ahead = air ? null : o.at?.( T + 0.02, b ), gx = ahead ? [ ( ahead[ 0 ] - x ) / 0.02, ( ahead[ 1 ] - z ) / 0.02 ] : [ 0, 0 ]; // (a place that moves: its own speed too)
		const ex = dx / ( d || 1 ) * v + gx[ 0 ] - b.vx, ez = dz / ( d || 1 ) * v + gx[ 1 ] - b.vz;
		let lx = ex * 0.7, lz = ez * 0.7; const l = Math.hypot( lx, lz ); if ( l > 1 ) { lx /= l; lz /= l; }
		// (the floor takes a moment to tip, as in the game)
		const k = Math.min( 1, DT * 12 ); lean.x += ( lx - lean.x ) * k; lean.z += ( lz - lean.z ) * k;
		const px = b.x, py = b.y, pz = b.z;
		stepBall( C, b, lean, T );
		each?.( b );
		if ( trace && Math.round( T / DT ) % 60 === 0 ) trace( T, b, i );
		if ( throughGoal( stage.goal, px, py, pz, b.x, b.y, b.z ) ) return { done: T, i };
		if ( b.y < stage.low ) return { done: null, i, T, at: [ px, py, pz ].map( ( v ) => + v.toFixed( 1 ) ) };

	}
	return { done: null, i, T, at: [ b.x, b.y, b.z ].map( ( v ) => + v.toFixed( 1 ) ) };

}
