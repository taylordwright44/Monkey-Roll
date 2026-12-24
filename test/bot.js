// A bot that rolls a stage along its route: → { done: s or null, falls, at }
import { createCollider, newBall, stepBall, throughGoal, toFrame, fallen, DT } from '../src/game/physics.js';
import { createMines, blast, TOUCH } from '../src/game/mines.js';
import { startSpot } from '../src/game/stage.js';
export function roll( stage, { spot = 0, trace = null, each = null } = {} ) {

	const C = createCollider( stage ), mines = createMines( stage ), s = startSpot( stage, spot ), b = newBall( s.x, s.y, s.z ), R = stage.route;
	let i = 0, T = 0, booms = 0;
	// (safe: v — off to the next point at that speed from a stand now, would no mine be met?)
	const clear = ( from, to, v ) => { const l = Math.hypot( to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ] ); for ( let t = 0, s = 0; s < l && t < 6; t += 0.05 ) { s += Math.min( v, 5 * t ) * 0.05; const f = s / l, x = from[ 0 ] + ( to[ 0 ] - from[ 0 ] ) * f, z = from[ 1 ] + ( to[ 1 ] - from[ 1 ] ) * f; for ( let k = 0; k < mines.count; k ++ ) { const p = mines.at( k, T + t ); if ( Math.hypot( p[ 0 ] - x, p[ 2 ] - z ) < TOUCH + 0.45 ) return false; } } return true; };
	const lean = { x: 0, z: 0 }, at = {}, G = C.g;
	for ( ; T < stage.limit; T += DT ) {

		const far = typeof R[ i ][ 2 ] === 'number', q = R[ i ][ far ? 3 : 2 ] ?? {}, V = toFrame( b, [ b.vx, b.vy, b.vz ] ), o = q.safe ? { ...q, wait: () => clear( [ b.x, b.z ], R[ i + 1 ], q.safe ) } : q;
		// (land: coming down on a spring, or a ledge, at that height: there as it lands; on to the next once thrown up again)
		const air = o.land === undefined ? 0 : Math.max( 0.12, ( b.vy + Math.sqrt( Math.max( 0, b.vy * b.vy + 2 * G * ( b.y - 0.5 - o.land ) ) ) ) / G );
		if ( o.track ) { // (a track of pieces: to where it goes a bit further on)

			const F = o.track.F; if ( o !== at.o ) { at.o = o; at.i = 0; }
			let best = Infinity, k = at.i; for ( let j = Math.max( 0, at.i - 5 ); j < Math.min( F.length, at.i + 40 ); j ++ ) { const d = Math.hypot( b.x - F[ j ].p[ 0 ], b.y - 0.5 - F[ j ].p[ 1 ], b.z - F[ j ].p[ 2 ] ); if ( d < best ) { best = d; k = j; } }
			at.i = k; at.f = F[ Math.min( F.length - 1, k + 8 ) ]; at.now = F[ k ]; at.u = at.f.by * ( o.track.w / 2 - 0.8 );
			if ( k >= F.length - 3 ) { i ++; continue; }

		}
		// (haunted stages have points in space: [ x, y, z, … ], y where the ball's middle will be; what's below is all as the ball has it, whichever way it's up. fly: there through the air)
		const goes = ( p ) => toFrame( b, p.length > 2 && typeof p[ 2 ] === 'number' ? [ p[ 0 ] - b.x, p[ 1 ] - b.y, p[ 2 ] - b.z ] : [ p[ 0 ] - b.x, 0, p[ 1 ] - b.z ] );
		const P = o.track ? [ at.f.p[ 0 ] + at.f.r[ 0 ] * at.u, at.f.p[ 2 ] + at.f.r[ 2 ] * at.u ] : o.at ? o.at( T, b, air ) : R[ i ], miss = o.fly && b.ground && ! b.sprung && Math.abs( goes( P )[ 1 ] ) > 1.2, [ dx, dy, dz ] = goes( miss ? R[ i - 1 ] : P ), d = Math.hypot( dx, dz ), r = o.r ?? 1.2; // (miss: down beside the spring that was to throw it: onto that again)
		const hang = o.fly ? Math.max( 0.1, dy > 0 ? ( V[ 1 ] - Math.sqrt( Math.max( 0, V[ 1 ] * V[ 1 ] - 2 * G * dy ) ) ) / G : ( V[ 1 ] + Math.sqrt( V[ 1 ] * V[ 1 ] - 2 * G * dy ) ) / G ) : 0;
		if ( ! o.track && i < R.length - 1 && ( miss ? false : o.fly ? Math.hypot( dx, dy, dz ) < ( o.r ?? 1.7 ) && ( b.sprung || b.ground ) : o.on ? o.on( b, T ) : o.land !== undefined ? ( d < Math.max( r, 2.6 ) && b.sprung ) || ( d < r && b.ground ) : d < r && ( ! o.wait || o.wait( T, b ) ) ) ) { i ++; continue; }
		// (the speed it wants: toward the point, slower as it nears one it has to wait at)
		const v = miss ? 4 : o.fly ? Math.min( 11, d / hang ) : o.land !== undefined ? Math.min( 11, d / air ) : o.wait ? Math.min( o.v ?? 7, d * 1.8 ) : o.v ?? 7, ahead = air || hang || ! o.at ? null : goes( o.at( T + 0.02, b ) ), gx = ahead ? [ ( ahead[ 0 ] - dx ) / 0.02, ( ahead[ 2 ] - dz ) / 0.02 ] : [ 0, 0 ]; // (a place that moves: its own speed too)
		const ex = dx / ( d || 1 ) * v + gx[ 0 ] - V[ 0 ], ez = dz / ( d || 1 ) * v + gx[ 1 ] - V[ 2 ];
		let lx = ex * 0.7, lz = ez * 0.7; const l = Math.hypot( lx, lz ); if ( l > 1 ) { lx /= l; lz /= l; }
		if ( b.ride && ( o.mid || o.track || o.round !== undefined ) ) { // (on a track to ride: along its middle line, or at an angle round a pipe)

			const n = b.up, f = b.way, [ fx, fz ] = b.head, c = [ n[ 1 ] * f[ 2 ] - n[ 2 ] * f[ 1 ], n[ 2 ] * f[ 0 ] - n[ 0 ] * f[ 2 ], n[ 0 ] * f[ 1 ] - n[ 1 ] * f[ 0 ] ], vs = b.vx * c[ 0 ] + b.vy * c[ 1 ] + b.vz * c[ 2 ];
			let off;
			if ( o.track ) off = ( b.x - at.now.p[ 0 ] ) * at.now.r[ 0 ] + ( b.y - at.now.p[ 1 ] ) * at.now.r[ 1 ] + ( b.z - at.now.p[ 2 ] ) * at.now.r[ 2 ] - at.u;
			else if ( o.mid ) { const p = o.mid.reduce( ( a, q ) => ( Math.abs( q[ 2 ] - b.z ) < Math.abs( a[ 2 ] - b.z ) ? q : a ) ); off = ( b.x - p[ 0 ] ) * c[ 0 ] + ( b.y - p[ 1 ] ) * c[ 1 ]; }
			else { let a = Math.atan2( ( o.outside ? 1 : - 1 ) * ( n[ 0 ] * fz - n[ 2 ] * fx ), n[ 1 ] ) - o.round; a = Math.atan2( Math.sin( a ), Math.cos( a ) ); off = a * 3; }
			const u = Math.max( - 1, Math.min( 1, - off * 0.9 - vs * 0.3 ) ); lx = fx * 0.4 + fz * u; lz = fz * 0.4 - fx * u; const q = Math.max( 1, Math.hypot( lx, lz ) ); lx /= q; lz /= q;

		}
		// (the floor takes a moment to tip, as in the game)
		const k = Math.min( 1, DT * 12 ); lean.x += ( lx - lean.x ) * k; lean.z += ( lz - lean.z ) * k;
		const px = b.x, py = b.y, pz = b.z;
		stepBall( C, b, lean, T );
		each?.( b );
		if ( mines.count ) { const m = mines.trip( b, T ); if ( m >= 0 ) mines.light( m, T ); for ( const e of mines.step( T ) ) if ( blast( b, e ) ) booms ++; }
		if ( trace && Math.round( T / DT ) % 60 === 0 ) trace( T, b, i );
		if ( throughGoal( stage.goal, px, py, pz, b.x, b.y, b.z ) ) return { done: T, i, booms };
		if ( fallen( stage, b ) ) return { done: null, i, T, booms, at: [ px, py, pz ].map( ( v ) => + v.toFixed( 1 ) ) };

	}
	return { done: null, i, T, booms, at: [ b.x, b.y, b.z ].map( ( v ) => + v.toFixed( 1 ) ) };

}
