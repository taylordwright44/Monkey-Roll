// A ball rolling on a stage: a sphere against triangles, stepped 120 times a second. As in the arcade game, the player
// doesn't push the ball: they tilt the floor, so gravity leans. No three.js: the tests roll whole stages with it.
//
//   const C = createCollider( stage )                 stage: stage.js's
//   stepBall( C, ball, lean, T, dt )                   ball: { x, y, z, vx, vy, vz, … } (newBall); lean: { x, z } the way the
//                                                      floor tips, 0 … 1 long; T: the stage's clock, s (moving parts)

export const R = 0.5; // m: the ball
export const G = 21, TILT = 0.4; // m/s², rad: how far the floor tips at most (~23°)
export const DT = 1 / 120;
const ROLL = 0.32, RIDE = 1.1; // 1/s: how fast rolling dies away; the same on a moving part, toward its own speed
const BOUNCE = 0.42, SOFT = 1.6; // how much of a knock comes back; m/s: slower ones don't bounce
const BUMPER = 13; // m/s: how fast a bumper sends the ball off
const CELL = 2.5;

export const newBall = ( x = 0, y = 0, z = 0 ) => ( { x, y, z, vx: 0, vy: 0, vz: 0, ground: false, air: 0, on: - 1, hit: 0, bumped: 0 } );

// ---- where a moving part is: { x, y, z, yaw, pitch, roll } at T; to and from its own space (turned: yaw, then pitch, then roll)
export function poseOf( g, T ) {

	const p = g.move ? g.move( T ) : null, o = { x: g.x + ( p?.x ?? 0 ), y: g.y + ( p?.y ?? 0 ), z: g.z + ( p?.z ?? 0 ), yaw: g.yaw + ( p?.yaw ?? 0 ), pitch: p?.pitch ?? 0, roll: p?.roll ?? 0 };
	const cy = Math.cos( o.yaw ), sy = Math.sin( o.yaw ), cx = Math.cos( o.pitch ), sx = Math.sin( o.pitch ), cz = Math.cos( o.roll ), sz = Math.sin( o.roll );
	// (Ry · Rx · Rz, by rows)
	o.m = [ cy * cz + sy * sx * sz, - cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, - sx, - sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx ];
	return o;

}
export const toWorld = ( o, x, y, z ) => { const m = o.m; return [ o.x + m[ 0 ] * x + m[ 1 ] * y + m[ 2 ] * z, o.y + m[ 3 ] * x + m[ 4 ] * y + m[ 5 ] * z, o.z + m[ 6 ] * x + m[ 7 ] * y + m[ 8 ] * z ]; };
export const toLocal = ( o, x, y, z ) => { const m = o.m, a = x - o.x, b = y - o.y, c = z - o.z; return [ m[ 0 ] * a + m[ 3 ] * b + m[ 6 ] * c, m[ 1 ] * a + m[ 4 ] * b + m[ 7 ] * c, m[ 2 ] * a + m[ 5 ] * b + m[ 8 ] * c ]; };

export function createCollider( stage ) {

	return stage.groups.map( ( g ) => {

		const P = g.pos, n = P.length / 9, cells = new Map(), bouncy = g.bouncy;
		let r = 0;
		for ( let t = 0; t < n; t ++ ) {

			const o = t * 9, xs = [ P[ o ], P[ o + 3 ], P[ o + 6 ] ], zs = [ P[ o + 2 ], P[ o + 5 ], P[ o + 8 ] ];
			for ( let k = 0; k < 9; k += 3 ) r = Math.max( r, Math.hypot( P[ o + k ], P[ o + k + 1 ], P[ o + k + 2 ] ) );
			for ( let i = Math.floor( ( Math.min( ...xs ) - R ) / CELL ); i <= Math.floor( ( Math.max( ...xs ) + R ) / CELL ); i ++ )
				for ( let j = Math.floor( ( Math.min( ...zs ) - R ) / CELL ); j <= Math.floor( ( Math.max( ...zs ) + R ) / CELL ); j ++ ) {

					const key = i * 10007 + j;
					if ( ! cells.has( key ) ) cells.set( key, [] );
					cells.get( key ).push( t );

				}

		}
		return { g, P, cells, r, bouncy, near: ( x, z ) => cells.get( Math.floor( x / CELL ) * 10007 + Math.floor( z / CELL ) ) };

	} );

}

// the point of a triangle nearest p (Ericson, Real-Time Collision Detection, 5.1.5)
const Q = [ 0, 0, 0 ];
function nearest( P, o, px, py, pz ) {

	const ax = P[ o ], ay = P[ o + 1 ], az = P[ o + 2 ], abx = P[ o + 3 ] - ax, aby = P[ o + 4 ] - ay, abz = P[ o + 5 ] - az, acx = P[ o + 6 ] - ax, acy = P[ o + 7 ] - ay, acz = P[ o + 8 ] - az;
	const at = ( v, w ) => { Q[ 0 ] = ax + abx * v + acx * w; Q[ 1 ] = ay + aby * v + acy * w; Q[ 2 ] = az + abz * v + acz * w; };
	const apx = px - ax, apy = py - ay, apz = pz - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
	if ( d1 <= 0 && d2 <= 0 ) return at( 0, 0 );
	const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
	if ( d3 >= 0 && d4 <= d3 ) return at( 1, 0 );
	const vc = d1 * d4 - d3 * d2;
	if ( vc <= 0 && d1 >= 0 && d3 <= 0 ) return at( d1 / ( d1 - d3 ), 0 );
	const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
	if ( d6 >= 0 && d5 <= d6 ) return at( 0, 1 );
	const vb = d5 * d2 - d1 * d6;
	if ( vb <= 0 && d2 >= 0 && d6 <= 0 ) return at( 0, d2 / ( d2 - d6 ) );
	const va = d3 * d6 - d5 * d4;
	if ( va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0 ) { const w = ( d4 - d3 ) / ( d4 - d3 + ( d5 - d6 ) ); return at( 1 - w, w ); }
	const k = 1 / ( va + vb + vc );
	return at( vb * k, vc * k );

}

/** the speed of the point of a moving part that's at ( x, y, z ) at T */
export function speedAt( g, x, y, z, T ) {

	if ( ! g.move ) return [ 0, 0, 0 ];
	const e = 1 / 240, a = poseOf( g, T - e ), b = poseOf( g, T + e ), l = toLocal( poseOf( g, T ), x, y, z ), p = toWorld( a, ...l ), q = toWorld( b, ...l );
	return [ ( q[ 0 ] - p[ 0 ] ) / ( 2 * e ), ( q[ 1 ] - p[ 1 ] ) / ( 2 * e ), ( q[ 2 ] - p[ 2 ] ) / ( 2 * e ) ];

}

export function stepBall( C, b, lean, T, dt = DT ) {

	const l = Math.min( 1, Math.hypot( lean.x, lean.z ) ), a = l * TILT, s = l > 1e-4 ? Math.sin( a ) / Math.hypot( lean.x, lean.z ) : 0;
	b.vx += G * s * lean.x * dt; b.vz += G * s * lean.z * dt; b.vy -= G * Math.cos( a ) * dt;
	// (standing on a moving part: taken along by it)
	if ( b.on >= 0 && C[ b.on ].g.move ) {

		const g = C[ b.on ].g, p = speedAt( g, b.x, b.y - R, b.z, T ), q = speedAt( g, b.x + b.vx * dt, b.y - R, b.z + b.vz * dt, T + dt ); // (where it's got to by then: round with a turntable)
		b.vx += q[ 0 ] - p[ 0 ]; b.vz += q[ 2 ] - p[ 2 ];
		if ( q[ 1 ] < p[ 1 ] ) b.vy += q[ 1 ] - p[ 1 ]; // (sinking: kept on it)

	}
	b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
	b.ground = false; b.hit = 0; b.bumped = 0;
	let on = - 1;
	for ( let i = 0; i < C.length; i ++ ) {

		const c = C[ i ], g = c.g;
		if ( g.move && Math.hypot( b.x - g.x, b.z - g.z ) > c.r + R + ( g.reach ?? 0 ) ) continue;
		const o = g.move || g.x || g.y || g.z || g.yaw ? poseOf( g, T + dt ) : null;
		let vs = null;
		for ( let k = 0; k < 5; k ++ ) {

			const p = o ? toLocal( o, b.x, b.y, b.z ) : [ b.x, b.y, b.z ], list = c.near( p[ 0 ], p[ 2 ] );
			if ( ! list ) break;
			let best = R - 1e-5, nx = 0, ny = 0, nz = 0, tri = - 1;
			for ( const t of list ) {

				nearest( c.P, t * 9, p[ 0 ], p[ 1 ], p[ 2 ] );
				const dx = p[ 0 ] - Q[ 0 ], dy = p[ 1 ] - Q[ 1 ], dz = p[ 2 ] - Q[ 2 ], d = Math.hypot( dx, dy, dz );
				if ( d < best && d > 1e-6 ) { best = d; nx = dx / d; ny = dy / d; nz = dz / d; tri = t; }

			}
			if ( tri < 0 ) break;
			if ( o ) { const m = o.m, x = nx, y = ny, z = nz; nx = m[ 0 ] * x + m[ 1 ] * y + m[ 2 ] * z; ny = m[ 3 ] * x + m[ 4 ] * y + m[ 5 ] * z; nz = m[ 6 ] * x + m[ 7 ] * y + m[ 8 ] * z; }
			const out = R - best;
			b.x += nx * out; b.y += ny * out; b.z += nz * out;
			vs ??= speedAt( g, b.x - nx * R, b.y - ny * R, b.z - nz * R, T + dt );
			let rx = b.vx - vs[ 0 ], ry = b.vy - vs[ 1 ], rz = b.vz - vs[ 2 ];
			const vn = rx * nx + ry * ny + rz * nz;
			if ( c.bouncy ) {

				const h = Math.hypot( nx, nz );
				if ( h > 0.3 ) { rx += nx / h * ( BUMPER - vn ); rz += nz / h * ( BUMPER - vn ); ry = Math.max( ry, 1.5 ); b.bumped = 1; }
				else if ( vn < 0 ) ry -= vn * 1.6;

			} else if ( vn < 0 ) {

				const j = - vn * ( vn < - SOFT ? 1 + BOUNCE : 1 );
				rx += nx * j; ry += ny * j; rz += nz * j;
				b.hit = Math.max( b.hit, - vn );

			}
			if ( ny > 0.5 ) { b.ground = true; on = i; const f = 1 - ( g.move ? RIDE : ROLL ) * dt; rx *= f; rz *= f; }
			b.vx = rx + vs[ 0 ]; b.vy = ry + vs[ 1 ]; b.vz = rz + vs[ 2 ];

		}

	}
	b.on = on;
	b.air = b.ground ? 0 : b.air + dt;
	return b;

}

/** through a goal's gate between two moments? goal: { x, y, z, yaw } (yaw: the way through, 0 → +z) */
export function throughGoal( g, ax, ay, az, bx, by, bz ) {

	const s = Math.sin( g.yaw ), c = Math.cos( g.yaw ), da = ( ax - g.x ) * s + ( az - g.z ) * c, db = ( bx - g.x ) * s + ( bz - g.z ) * c;
	if ( da * db > 0 || da === db ) return false;
	const f = da / ( da - db ), x = ax + ( bx - ax ) * f - g.x, y = ay + ( by - ay ) * f - g.y, z = az + ( bz - az ) * f - g.z;
	return Math.abs( x * c - z * s ) < GOAL.w / 2 && y > - 0.2 && y < GOAL.h;

}
export const GOAL = { w: 3, h: 2.7 }; // m, inside the gate
