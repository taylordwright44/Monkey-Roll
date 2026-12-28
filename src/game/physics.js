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
const ICE = 0.5, ICE_ROLL = 0.03; // on ice: how much of the tipping is felt; how fast rolling dies away
/** what a triangle is: how it's drawn, and for ice, trampolines (pad) and mushroom caps, how it feels */
export const KIND = { floor: 0, side: 1, rail: 2, wall: 3, moving: 4, bumper: 5, ice: 6, pad: 7, cap: 8, stem: 9, loop: 10, boost: 11, ride: 12, coaster: 13, solar: 14, rock: 15, glide: 16, candy: 17, cane: 18, cloud: 19, spook: 20, spookpad: 21, balloon: 22, face: 23, iceloop: 24, rails: 25, gate: 26, cliff: 27, dim: 28, stalk: 29, coal: 30 }; // (coaster, glide: track to ride that takes the ball round its bends; they only look different. spook: haunted floor: down is into it, whichever way it faces; spookpad: a trampoline of it)
export const JUMP = [ 0, 7.5, 12.5 ], BOOST = 9, BOOST_TOP = 20; // m/s: up, for a jump (1.3 m) and a super jump (3.7 m); on, for a boost; no faster than this with one
// track to ride (KIND.ride): fast enough, the ball holds to it, up a wall or over a ceiling. m/s: from how fast, and no faster than;
// m/s²: how hard it's held, and how hard it steers across; 1/s: how fast going sideways dies away, and going on
export const RIDE_FROM = 10, RIDE_TOP = 26;
const HOLD = 45, GRIP = 170, STEER = 22, SETTLE = 2.2, RIDE_ROLL = 0.05, KEEP = 0.1; // (GRIP: how hard a coaster's holds: over the top of a hill at full speed too; KEEP, s: held on past the last touch)
const AIR = 0.55; // where there's less gravity: how much of the tipping is felt in the air (jumps are long there: all of it would double them)
const CELL = 2.5;

export const newBall = ( x = 0, y = 0, z = 0 ) => ( { x, y, z, vx: 0, vy: 0, vz: 0, ground: false, air: 0, on: - 1, hit: 0, bumped: 0, sprung: 0, by: - 1, ice: false, loop: false, boosted: null, warped: null, crushed: 0, ride: 0, up: [ 0, 1, 0 ], way: [ 0, 0, 1 ], head: [ 0, 1 ], flip: 1, grip: HOLD, frame: null, road: null, thrown: 0, look: 0, spun: 0, lost: 0, open: 0, pressed: 0 } ); // (ride: s still held to a track; up, way: from it, and along it; head: the way ( x, z ) that's "forward" to whoever steers: the same over the top of a loop, where the ball comes back: flip −1; frame: null, or while down isn't down: its own x, up and z, in the world's; look: the yaw, in its frame, whoever steers looks; spun: how far its frame had turned about when it came back to the world's; lost: s in the air like that; open: a bit for each button pressed)

// ---- which way down is
const dot3 = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], cross3 = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const mix3 = ( a, k, b, q ) => [ a[ 0 ] * k + b[ 0 ] * q, a[ 1 ] * k + b[ 1 ] * q, a[ 2 ] * k + b[ 2 ] * q ];
/** a direction in the world as the ball has it ( x, up, z ), and back */
export const toFrame = ( b, v ) => ( b.frame ? b.frame.map( ( a ) => dot3( a, v ) ) : v );
export const fromFrame = ( b, v ) => { const F = b.frame; return F ? [ 0, 1, 2 ].map( ( i ) => F[ 0 ][ i ] * v[ 0 ] + F[ 1 ][ i ] * v[ 1 ] + F[ 2 ][ i ] * v[ 2 ] ) : v; };
/** up is n from now on: turned the short way; right over, rolled about the way it looks, so on stays on. v: a velocity to turn along with it */
export function turnTo( b, n, v = null ) {

	let [ x, u, z ] = b.frame ?? [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ];
	if ( dot3( u, n ) < - 0.5 ) { const f = mix3( x, Math.sin( b.look ), z, Math.cos( b.look ) ), over = ( a ) => mix3( f, 2 * dot3( f, a ), a, - 1 ); x = over( x ); u = over( u ); z = over( z ); }
	const w = cross3( u, n ), c = dot3( u, n ), turn = ( a ) => { const s = cross3( w, a ), k = dot3( w, a ) / ( 1 + c ); return [ a[ 0 ] * c + s[ 0 ] + w[ 0 ] * k, a[ 1 ] * c + s[ 1 ] + w[ 1 ] * k, a[ 2 ] * c + s[ 2 ] + w[ 2 ] * k ]; };
	z = turn( z ); z = mix3( z, 1, n, - dot3( z, n ) ); const l = Math.hypot( ...z ); z = z.map( ( q ) => q / l );
	if ( n[ 1 ] > 0.99999 ) { const d = Math.atan2( z[ 0 ], z[ 2 ] ); b.frame = null; b.spun += d; b.look += d; } else b.frame = [ cross3( n, z ), [ ...n ], z ];
	return v && turn( v );

}
/** off the stage for good? */
export const fallen = ( stage, b ) => { const o = stage.box; return b.y < stage.low || !! b.crushed || !! b.frame && ( b.lost > 1.5 || b.y > o.y1 + 14 || b.x < o.x0 - 14 || b.x > o.x1 + 14 || b.z < o.z0 - 14 || b.z > o.z1 + 14 ); };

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

	const C = stage.groups.map( ( g ) => {

		const P = g.pos, n = g.deco ? 0 : P.length / 9, cells = new Map(), bouncy = g.bouncy;
		let r = 0;
		for ( let t = 0; t < n; t ++ ) {

			if ( g.kind[ t * 3 ] === KIND.boost ) continue; // (a pad is only drawn: its lip would trip a fast ball)
			const o = t * 9, xs = [ P[ o ], P[ o + 3 ], P[ o + 6 ] ], zs = [ P[ o + 2 ], P[ o + 5 ], P[ o + 8 ] ];
			for ( let k = 0; k < 9; k += 3 ) r = Math.max( r, Math.hypot( P[ o + k ], P[ o + k + 1 ], P[ o + k + 2 ] ) );
			for ( let i = Math.floor( ( Math.min( ...xs ) - R ) / CELL ); i <= Math.floor( ( Math.max( ...xs ) + R ) / CELL ); i ++ )
				for ( let j = Math.floor( ( Math.min( ...zs ) - R ) / CELL ); j <= Math.floor( ( Math.max( ...zs ) + R ) / CELL ); j ++ ) {

					const key = i * 10007 + j;
					if ( ! cells.has( key ) ) cells.set( key, [] );
					cells.get( key ).push( t );

				}

		}
		return { g, P, K: g.kind, cells, r, bouncy, near: ( x, z ) => cells.get( Math.floor( x / CELL ) * 10007 + Math.floor( z / CELL ) ) };

	} );
	C.g = G * ( stage.gravity ?? 1 ); // (tipping steers as hard where there's less)
	C.puffballs = stage.puffballs ?? []; C.fans = stage.fans ?? []; C.storms = stage.storms ?? []; C.buttons = stage.buttons ?? []; C.warps = stage.warps ?? []; C.boosts = stage.boosts ?? [];
	return C;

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

// off a haunted trampoline that's aimed ( g.to: a point on what's across from it ): thrown to come down just there, wherever on it the ball was and
// however it came. A miss isn't carried on into the next; steering on the way still counts. False: it isn't facing there now
function aimed( C, b, g, u ) {

	const d = [ g.to[ 0 ] - b.x, g.to[ 1 ] - b.y, g.to[ 2 ] - b.z ], far = dot3( d, u ), up = far - R, V = g.spring, q = V * V - 2 * C.g * up;
	if ( up < 0.5 || far < 0.5 * Math.hypot( ...d ) || q < 1 ) return false;
	const t = ( V - Math.sqrt( q ) ) / C.g; b.thrown = 1;
	[ b.vx, b.vy, b.vz ] = [ 0, 1, 2 ].map( ( i ) => ( d[ i ] - u[ i ] * far ) / t + u[ i ] * V );
	return true;

}

// the way the surface faces at the point of the triangle nearest p: smooth from one to the next, where its corners' own differ
function leanAt( g, P, t, px, py, pz ) {

	nearest( P, t, px, py, pz );
	const N = g.nrm, e = ( j, k ) => { const ux = P[ j ] - Q[ 0 ], uy = P[ j + 1 ] - Q[ 1 ], uz = P[ j + 2 ] - Q[ 2 ], vx = P[ k ] - Q[ 0 ], vy = P[ k + 1 ] - Q[ 1 ], vz = P[ k + 2 ] - Q[ 2 ]; return Math.hypot( uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx ); };
	const a = e( t + 3, t + 6 ), b = e( t + 6, t ), c = e( t, t + 3 ), n = [ 0, 1, 2 ].map( ( i ) => N[ t + i ] * a + N[ t + 3 + i ] * b + N[ t + 6 + i ] * c ), l = Math.hypot( ...n ) || 1;
	return n.map( ( v ) => v / l );

}

// on a haunted road that twists: the way it's rolling turns with the road, so straight on stays straight on along it
function along( b, g, t, n, v ) {

	// (the way its middle goes, R above the road's edge between those two corners)
	const P = g.pos, N = g.nrm, w = [ 0, 1, 2 ].map( ( i ) => P[ t + 3 + i ] - P[ t + i ] + R * ( N[ t + 3 + i ] - N[ t + i ] ) ), q = dot3( w, n ), f = w.map( ( a, i ) => a - n[ i ] * q ), l = Math.hypot( ...f ) || 1, o = b.road;
	for ( let i = 0; i < 3; i ++ ) f[ i ] /= l;
	if ( o && dot3( o.f, f ) < 0 ) for ( let i = 0; i < 3; i ++ ) f[ i ] = - f[ i ];
	// (and so does its frame: the road doesn't swing round in front of it)
	const way = () => { const [ x, , z ] = toFrame( b, f ); return Math.atan2( x, z ); };
	if ( o && b.frame && dot3( o.f, f ) > 0.8 && dot3( o.n, n ) > 0.8 ) {

		const a = way() - o.a, c = Math.cos( a ), s = Math.sin( a ), [ x, u, z ] = b.frame;
		b.frame = [ x.map( ( v, i ) => v * c - z[ i ] * s ), u, z.map( ( v, i ) => v * c + x[ i ] * s ) ];

	}
	b.road = { f, n, a: way() };
	if ( ! o || dot3( o.f, f ) < 0.8 || dot3( o.n, n ) < 0.8 ) return v;
	const s = ( N, F ) => [ N[ 1 ] * F[ 2 ] - N[ 2 ] * F[ 1 ], N[ 2 ] * F[ 0 ] - N[ 0 ] * F[ 2 ], N[ 0 ] * F[ 1 ] - N[ 1 ] * F[ 0 ] ], a = dot3( v, o.f ), c = dot3( v, s( o.n, o.f ) ), u = dot3( v, o.n ), S = s( n, f );
	return [ 0, 1, 2 ].map( ( i ) => f[ i ] * a + S[ i ] * c + n[ i ] * u );

}

/** a puffball at T: { r: how big, swell: 0 … 1, n: how often it's burst }. It lies at its size, then swells; bursts, all at once; and grows back */
export function puffAt( p, T ) {

	const t = ( T + p.phase ) / p.P, n = Math.floor( t ), u = t - n, swell = Math.max( 0, ( u - 0.5 ) / 0.5 );
	return { r: p.r * ( 0.35 + 0.65 * Math.min( 1, u / 0.3 ) + 0.75 * swell ), swell, n };

}
// puffballs: soft to roll into; as one bursts, whoever's near is shoved away from it
function puffed( C, b, T, dt ) {

	b.puffed = 0;
	for ( const p of C.puffballs ) {

		const x = b.x - p.x, z = b.z - p.z, d = Math.hypot( x, z ) || 1e-6; if ( d > p.reach + 1 || Math.abs( b.y - p.y ) > 4 ) continue;
		const now = puffAt( p, T + dt ), nx = x / d, nz = z / d;
		if ( now.n > puffAt( p, T ).n && d < p.reach ) { const v = p.v * ( 1 - 0.6 * d / p.reach ); b.vx += nx * v; b.vz += nz * v; b.vy += 1.2; b.puffed = v; }
		const y = b.y - p.y - now.r * 0.8, l = Math.hypot( d, y ), out = now.r + R - l;
		if ( out <= 0 || l < 1e-6 ) continue;
		// (pushed off it: to the side if it's by the ball, not down into the floor)
		const up = Math.max( 0, y / l ), h = Math.sqrt( 1 - up * up ), k = b.vx * nx * h + b.vy * up + b.vz * nz * h, by = Math.min( out, 6 * dt );
		b.x += nx * h * by; b.y += up * by; b.z += nz * h * by; if ( k < 0 ) { b.vx -= nx * h * k * 1.3; b.vy -= up * k * 1.3; b.vz -= nz * h * k * 1.3; }

	}

}
/** how wide a tornado is, 0 … 1 of the way up it */
export const stormAt = ( s, t ) => s.r * ( 0.4 + 0.6 * Math.max( 0, Math.min( 1, t ) ) ** 1.4 );
// in a fan's stream: taken along the way it blows, up to its speed. Upward it blows weaker the higher, so the ball comes to float there, and can
// be steered off; one that carries holds it up in its middle too. → how hard, 0 … 1
const STREAM = 30; // m/s: no faster than this down a stream that carries, however hard it's pushed: what comes after is built for it
const CATCH = 2.2; // m: a stream that carries takes in whoever's this far outside it too
export function blown( C, b, T, dt ) {

	let most = 0;
	b.rush = Math.max( 0, ( b.rush ?? 0 ) - 2.5 * dt ); b.held = Math.max( 0, ( b.held ?? 0 ) - 2 * dt ); b.storm = null;
	for ( const f of C.fans ) {

		const p = f.blow ? f.blow( T ) : 1; if ( p < 0.02 ) continue;
		const x = b.x - f.x, y = b.y - f.y, z = b.z - f.z, [ fx, fy, fz ] = f.f, d = x * fx + y * fy + z * fz;
		if ( d < - 0.4 || d > f.len ) continue;
		const ox = x - fx * d, oy = f.up || f.carry || y < - f.r - 0.4 ? y - fy * d : Math.max( 0, y ), oz = z - fz * d;
		if ( Math.hypot( ox, oy, oz ) > f.r + ( f.carry ? CATCH : 0.2 ) || f.lee.some( ( [ x0, x1, z0, z1 ] ) => b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1 ) ) continue;
		const v = b.vx * fx + b.vy * fy + b.vz * fz, a = Math.min( f.push, Math.max( 0, 6 * ( f.v * p * ( f.up ? 1 - d / f.len : 1 ) - v ) ) ) * dt;
		if ( b.ride ) { // (held to a track: along it, not off it; and faster than a track goes by itself, for a while after too)

			b.rush = Math.max( b.rush, ( f.v - RIDE_TOP ) * p );
			const n = b.up, q = fx * n[ 0 ] + fy * n[ 1 ] + fz * n[ 2 ]; b.vx += ( fx - n[ 0 ] * q ) * a; b.vy += ( fy - n[ 1 ] * q ) * a; b.vz += ( fz - n[ 2 ] * q ) * a;
			most = Math.max( most, p ); continue;

		}
		b.vx += fx * a; b.vy += fy * a; b.vz += fz * a;
		if ( f.up ) { const h = Math.hypot( b.vx, b.vz ), k = 1 - 1.2 * p * dt - ( h > 4 ? Math.min( 0.5, 22 * p * dt ) * ( 1 - 4 / h ) : 0 ); b.vx *= k; b.vz *= k; } // (floating: it doesn't slide about; and whoever comes in fast is caught, not blown over the far side)
		else b.held = Math.max( b.held, f.carry ? 1 : p * Math.abs( Math.sin( ( b.look ?? 0 ) - Math.atan2( fx, fz ) ) ) );
		if ( f.carry ) { // (toward its middle, hardly swinging about it; gravity taken off)

			const fast = Math.max( 0, v - STREAM ) * Math.min( 1, 3 * dt ); b.vx -= fx * fast; b.vy -= fy * fast; b.vz -= fz * fast;
			const g = b.vx * fx + b.vy * fy + b.vz * fz, k = 8 * p * dt, c = ( 5 + Math.min( 7, 0.5 * Math.hypot( b.vx - fx * g, b.vy - fy * g, b.vz - fz * g ) ) ) * p * dt; // (across it at speed, off another stream: caught sooner)
			b.vx -= ox * k + ( b.vx - fx * g ) * c; b.vz -= oz * k + ( b.vz - fz * g ) * c;
			b.vy += C.g * p * dt - oy * k - ( b.vy - fy * g ) * c;

		}
		most = Math.max( most, p );

	}
	// a tornado: whoever comes near is taken round it and up; at its top, let go the moment that's the way out
	b.calm = Math.max( 0, ( b.calm ?? 0 ) - dt );
	for ( const s of C.storms ) {

		if ( s.show || b.calm || b.ride ) continue;
		const x = b.x - s.x, z = b.z - s.z, d = Math.hypot( x, z ) || 1e-6, t = ( b.y - s.y ) / s.h, q = stormAt( s, t ) + 0.8;
		if ( t < - 0.06 || t > 1.15 || d > q + 1.7 ) continue;
		const nx = x / d, nz = z / d, tx = nz * s.hand, tz = - nx * s.hand, k = Math.min( 1, 6 * dt ), v = b.vx * tx + b.vz * tz, r = b.vx * nx + b.vz * nz;
		if ( t > 0.9 && v > s.v * 0.7 && tx * Math.sin( s.out ) + tz * Math.cos( s.out ) > 0.995 ) { b.vx = Math.sin( s.out ) * 16; b.vz = Math.cos( s.out ) * 16; b.vy = 8; b.calm = 1.5; b.aim = s.out; b.flung = s; return 1; }
		const dv = ( s.v - v ) * k, dr = ( 4 * ( q - d ) - r ) * k - v * v / d * dt;
		b.vx += tx * dv + nx * dr; b.vz += tz * dv + nz * dr; b.vy += ( Math.min( s.lift, ( 1 - t ) * s.h * 2 ) - b.vy ) * k + C.g * dt;
		most = 1; b.storm = s;

	}
	return most;

}

export function stepBall( C, b, lean, T, dt = DT ) {

	if ( b.crushed ) { b.y -= 5 * dt; b.ground = b.ice = b.loop = false; b.hit = b.bumped = b.sprung = b.wind = b.ride = 0; b.boosted = b.warped = null; return; } // (flat, under a card)
	const l = Math.min( 1, Math.hypot( lean.x, lean.z ) ), a = l * TILT, s = l > 1e-4 ? Math.sin( a ) / Math.hypot( lean.x, lean.z ) * ( b.storm ? 0 : b.calm && b.air > 0.1 ? 0.35 : b.ice ? ICE : C.g < G && b.air > 0.1 ? AIR : 1 ) : 0; // (a tornado has it, and throws it where it will: tipping's no help and no harm)
	b.ride = Math.max( 0, b.ride - dt );
	if ( b.ride ) { // (its own up and down: tipping steers across the track, wherever that is, and gravity only pulls along it)

		const n = b.up, f = b.way, [ fx, fz ] = b.head, c = [ n[ 1 ] * f[ 2 ] - n[ 2 ] * f[ 1 ], n[ 2 ] * f[ 0 ] - n[ 0 ] * f[ 2 ], n[ 0 ] * f[ 1 ] - n[ 1 ] * f[ 0 ] ];
		const on = ( lean.x * fx + lean.z * fz ) * TILT * G - f[ 1 ] * C.g, over = ( lean.x * fz - lean.z * fx ) * STEER - c[ 1 ] * C.g * 0.12;
		b.vx += ( f[ 0 ] * on + c[ 0 ] * over - n[ 0 ] * b.grip ) * dt; b.vy += ( f[ 1 ] * on + c[ 1 ] * over - n[ 1 ] * b.grip ) * dt; b.vz += ( f[ 2 ] * on + c[ 2 ] * over - n[ 2 ] * b.grip ) * dt;

	} else if ( b.frame ) { const [ x, u, z ] = b.frame, p = G * s * lean.x * dt, q = G * s * lean.z * dt, o = - C.g * Math.cos( a ) * dt; b.vx += x[ 0 ] * p + z[ 0 ] * q + u[ 0 ] * o; b.vy += x[ 1 ] * p + z[ 1 ] * q + u[ 1 ] * o; b.vz += x[ 2 ] * p + z[ 2 ] * q + u[ 2 ] * o; }
	else { b.vx += G * s * lean.x * dt; b.vz += G * s * lean.z * dt; b.vy -= C.g * Math.cos( a ) * dt; }
	b.wind = ! C.fans.length && ! C.storms.length ? 0 : blown( C, b, T, dt );
	if ( C.puffballs.length ) puffed( C, b, T, dt );
	// (standing on a moving part: taken along by it)
	if ( b.on >= 0 && C[ b.on ].g.move ) {

		const g = C[ b.on ].g;
		if ( b.frame ) { const u = b.frame[ 1 ], x = b.x - u[ 0 ] * R, y = b.y - u[ 1 ] * R, z = b.z - u[ 2 ] * R, p = speedAt( g, x, y, z, T ), q = speedAt( g, x + b.vx * dt, y + b.vy * dt, z + b.vz * dt, T + dt ), d = [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], k = Math.max( 0, dot3( d, u ) ); b.vx += d[ 0 ] - u[ 0 ] * k; b.vy += d[ 1 ] - u[ 1 ] * k; b.vz += d[ 2 ] - u[ 2 ] * k; }
		else { const p = speedAt( g, b.x, b.y - R, b.z, T ), q = speedAt( g, b.x + b.vx * dt, b.y - R, b.z + b.vz * dt, T + dt ); // (where it's got to by then: round with a turntable)
		b.vx += q[ 0 ] - p[ 0 ]; b.vz += q[ 2 ] - p[ 2 ];
		if ( q[ 1 ] < p[ 1 ] ) b.vy += q[ 1 ] - p[ 1 ]; // (sinking: kept on it)
		}

	}
	b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
	b.ground = false; b.hit = 0; b.bumped = 0; b.sprung = 0; b.ice = false; b.loop = false; b.boosted = b.flung ?? null; b.flung = null; b.warped = null;
	let on = - 1; const road = b.road; b.road = null;
	for ( let i = 0; i < C.length; i ++ ) {

		const c = C[ i ], g = c.g;
		if ( g.lock && b.open >> g.lock & 1 || g.need && ! ( b.open >> g.need & 1 ) ) continue; // (a gate that's open to it; a bridge that isn't there for it yet)
		if ( g.gone?.( T + dt ) ) continue; // (a wall on its way down: it would take whoever's in its hole along, through the floor)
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
			let out = R - best;
			if ( g.crush && ny < - 0.05 && b.ground ) { // (a card coming down: flat under it; or, half in its hole already, let the rest of the way in)

				if ( ny < - 0.9 ) { b.crushed = 1; return; }
				const l = Math.hypot( nx, nz ); out = Math.min( 0.12, out / l ); nx /= l; ny = 0; nz /= l;

			}
			if ( g.shoves && ny < - 0.05 ) { // (dice, coins: rolling over it, they shove it out from under them, not down through the floor)

				const x = b.x - o.x, z = b.z - o.z, l = Math.hypot( x, z ) || 1; out = Math.min( 0.12, out / Math.max( 0.3, ( nx * x + nz * z ) / l ) ); nx = x / l; ny = 0; nz = z / l;

			}
			const kd = c.K[ tri * 3 ];
			if ( b.ride && kd === KIND.rail ) { // (a rail beside a track it's held to: straight back in, not up and over)

				const u = b.up, k = nx * u[ 0 ] + ny * u[ 1 ] + nz * u[ 2 ];
				if ( k > - 0.3 && k < 0.62 ) { const l = Math.sqrt( 1 - k * k ); nx = ( nx - u[ 0 ] * k ) / l; ny = ( ny - u[ 1 ] * k ) / l; nz = ( nz - u[ 2 ] * k ) / l; out /= l; }

			}
			const twist = kd === KIND.spook && ! g.move ? leanAt( g, c.P, tri * 9, b.x, b.y, b.z ) : null, level = twist && twist[ 0 ] * nx + twist[ 1 ] * ny + twist[ 2 ] * nz > 0.9; // (a haunted road, on its top)
			if ( level ) [ nx, ny, nz ] = twist;
			b.x += nx * out; b.y += ny * out; b.z += nz * out;
			vs ??= speedAt( g, b.x - nx * R, b.y - ny * R, b.z - nz * R, T + dt );
			let rx = b.vx - vs[ 0 ], ry = b.vy - vs[ 1 ], rz = b.vz - vs[ 2 ];
			const pad = kd === KIND.spookpad;
			if ( pad || kd === KIND.spook || b.frame && ( kd === KIND.floor || kd === KIND.moving || kd === KIND.ice || kd === KIND.pad || kd === KIND.cloud ) ) { // (haunted: down is into it now. Any other floor: down again)

				let f = level ? twist : [ 0, 1, 2 ].map( ( a ) => g.nrm[ tri * 9 + a ] + g.nrm[ tri * 9 + 3 + a ] + g.nrm[ tri * 9 + 6 + a ] ); { const l = Math.hypot( ...f ); f = f.map( ( v ) => v / l ); }
				if ( o ) { const m = o.m; f = [ 0, 3, 6 ].map( ( a ) => m[ a ] * f[ 0 ] + m[ a + 1 ] * f[ 1 ] + m[ a + 2 ] * f[ 2 ] ); }
				if ( f[ 0 ] * nx + f[ 1 ] * ny + f[ 2 ] * nz > 0.9 ) {

					const haunt = pad || kd === KIND.spook, d = b.frame ? dot3( f, b.frame[ 1 ] ) : f[ 1 ], into = rx * nx + ry * ny + rz * nz;
					if ( ! haunt ) { if ( f[ 1 ] > 0.75 ) turnTo( b, [ 0, 1, 0 ] ); }
					else if ( d < 0.9999999 && ( d > 0.9 || pad || b.air > 0.04 || into < - 0.8 ) ) { // (from floor to wall only if it's rolled at it: in the corner between two it stays where it was. And then on up it, hardly slower)

						const r = turnTo( b, f, [ rx, ry, rz ] ); if ( d < 0.9 && d > - 0.5 && b.air < 0.04 && ! pad ) { rx = r[ 0 ] * 0.85; ry = r[ 1 ] * 0.85; rz = r[ 2 ] * 0.85; }

					}

				}
				if ( pad && b.look !== undefined ) {

					const u = b.frame ? b.frame[ 1 ] : [ 0, 1, 0 ], s = rx * u[ 0 ] + ry * u[ 1 ] + rz * u[ 2 ];
					if ( u[ 0 ] * nx + u[ 1 ] * ny + u[ 2 ] * nz > 0.5 && s < 0.5 ) { if ( g.to && aimed( C, b, g, u ) ) { b.sprung = 1; b.by = i; on = i; b.lost = 0; continue; } const k = g.spring - s * 0.85; b.vx = rx * 0.85 + u[ 0 ] * k + vs[ 0 ]; b.vy = ry * 0.85 + u[ 1 ] * k + vs[ 1 ]; b.vz = rz * 0.85 + u[ 2 ] * k + vs[ 2 ]; b.sprung = 1; b.by = i; on = i; b.lost = 0; continue; }

				}

			}
			if ( b.thrown ) { // (landed where the trampoline threw it: hardly rolling on, so there's time to look about)

				const u = b.frame ? b.frame[ 1 ] : [ 0, 1, 0 ];
				if ( nx * u[ 0 ] + ny * u[ 1 ] + nz * u[ 2 ] > 0.7 ) { const k = rx * nx + ry * ny + rz * nz; rx = ( rx - nx * k ) * 0.4; ry = ( ry - ny * k ) * 0.4; rz = ( rz - nz * k ) * 0.4; b.thrown = 0; b.hit = Math.max( b.hit, - k * 0.5 ); }

			}
			if ( level ) { // (turned with the road, not slowed by it, and no bouncing off it unless it's come down hard)

				if ( road && ! b.road ) b.road = road;
				[ rx, ry, rz ] = along( b, g, tri * 9, twist, [ rx, ry, rz ] );
				const into = rx * nx + ry * ny + rz * nz; if ( into < 0 && into > - 5 ) { rx -= nx * into; ry -= ny * into; rz -= nz * into; }

			}
			let vn = rx * nx + ry * ny + rz * nz;
			if ( ( kd === KIND.pad || kd === KIND.cap || kd === KIND.cloud || kd === KIND.balloon ) && ny > 0.15 && vn < 0.5 ) { // (always thrown as high, whatever it fell from)

				rx *= 0.8; rz *= 0.8; // (up, more than out from a cap's edge; and a bit of the way it was going lost: so it can be steered)
				const e = kd === KIND.cloud || kd === KIND.balloon ? 9 : 3, l = Math.hypot( nx, ny + e, nz ), ux = nx / l, uy = ( ny + e ) / l, // (a cloud's lumps: hardly aside)
					uz = nz / l, j = g.spring - ( rx * ux + ry * uy + rz * uz );
				rx += ux * j; ry += uy * j; rz += uz * j; b.sprung = 1; b.by = i; on = i;
				b.vx = rx + vs[ 0 ]; b.vy = ry + vs[ 1 ]; b.vz = rz + vs[ 2 ];
				continue;

			}
			if ( c.bouncy ) {

				const h = Math.hypot( nx, nz );
				if ( h > 0.3 ) { rx += nx / h * ( BUMPER - vn ); rz += nz / h * ( BUMPER - vn ); ry = Math.max( ry, 1.5 ); b.bumped = 1; b.by = i; }
				else if ( vn < 0 ) ry -= vn * 1.6;

			} else if ( kd === KIND.loop || kd === KIND.iceloop ) { // (round a loop: turned with it, no speed lost, and kept to the middle of the way)

				const P = c.P, t = tri * 9, sp = Math.hypot( rx, ry, rz ), ax = P[ t + 3 ] - P[ t ], ay = P[ t + 4 ] - P[ t + 1 ], az = P[ t + 5 ] - P[ t + 2 ], al = Math.hypot( ax, ay, az );
				if ( vn < 0 ) { rx -= nx * vn; ry -= ny * vn; rz -= nz * vn; }
				if ( sp > 5 && vn > - 0.4 * sp ) {

					const go = ( rx * ax + ry * ay + rz * az ) / al, h = Math.min( 1, 10 * dt );
					rx += ( ax / al * go - rx ) * h; ry += ( ay / al * go - ry ) * h; rz += ( az / al * go - rz ) * h;
					const q = sp / ( Math.hypot( rx, ry, rz ) || 1 ); rx *= q; ry *= q; rz *= q;

				}
				b.loop = true;

			} else if ( ( kd === KIND.ride || kd === KIND.coaster || kd === KIND.glide ) && Math.hypot( rx, ry, rz ) > RIDE_FROM && ( b.ride || vn > - 9 ) ) {

				const P = c.P, t = tri * 9;
				if ( ! g.move ) { // (the track's own lean there, smooth from one triangle to the next)

					nearest( P, t, b.x, b.y, b.z );
					const N = g.nrm, e = ( j, k ) => { const [ ux, uy, uz, vx, vy, vz ] = [ P[ j ] - Q[ 0 ], P[ j + 1 ] - Q[ 1 ], P[ j + 2 ] - Q[ 2 ], P[ k ] - Q[ 0 ], P[ k + 1 ] - Q[ 1 ], P[ k + 2 ] - Q[ 2 ] ]; return Math.hypot( uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx ); };
					const wa = e( t + 3, t + 6 ), wb = e( t + 6, t ), wc = e( t, t + 3 ), x = N[ t ] * wa + N[ t + 3 ] * wb + N[ t + 6 ] * wc, y = N[ t + 1 ] * wa + N[ t + 4 ] * wb + N[ t + 7 ] * wc, z = N[ t + 2 ] * wa + N[ t + 5 ] * wb + N[ t + 8 ] * wc, l = Math.hypot( x, y, z );
					if ( l > 1e-9 && ( x * nx + y * ny + z * nz ) / l > 0.7 ) { nx = x / l; ny = y / l; nz = z / l; vn = rx * nx + ry * ny + rz * nz; }

				}
				const w = [ P[ t + 3 ] - P[ t ], P[ t + 4 ] - P[ t + 1 ], P[ t + 5 ] - P[ t + 2 ] ], q = w[ 0 ] * nx + w[ 1 ] * ny + w[ 2 ] * nz;
				w[ 0 ] -= nx * q; w[ 1 ] -= ny * q; w[ 2 ] -= nz * q;
				const l = ( Math.hypot( ...w ) || 1 ) * ( rx * w[ 0 ] + ry * w[ 1 ] + rz * w[ 2 ] < 0 ? - 1 : 1 ), f = [ w[ 0 ] / l, w[ 1 ] / l, w[ 2 ] / l ];
				if ( kd !== KIND.ride && b.ride ) { const o = b.way, go = rx * o[ 0 ] + ry * o[ 1 ] + rz * o[ 2 ]; if ( o[ 0 ] * f[ 0 ] + o[ 1 ] * f[ 1 ] + o[ 2 ] * f[ 2 ] > 0.8 ) { rx += ( f[ 0 ] - o[ 0 ] ) * go; ry += ( f[ 1 ] - o[ 1 ] ) * go; rz += ( f[ 2 ] - o[ 2 ] ) * go; vn = rx * nx + ry * ny + rz * nz; } }
				const h = Math.hypot( f[ 0 ], f[ 2 ] );
				if ( ! b.ride ) b.flip = 1;
				if ( h > 0.12 ) { if ( b.ride && ( f[ 0 ] * b.head[ 0 ] + f[ 2 ] * b.head[ 1 ] ) * b.flip < 0 ) b.flip = - b.flip; const k = b.ride ? Math.min( 1, 14 * h * h * dt ) : 1, x = b.head[ 0 ] + ( f[ 0 ] / h * b.flip - b.head[ 0 ] ) * k, z = b.head[ 1 ] + ( f[ 2 ] / h * b.flip - b.head[ 1 ] ) * k, l = Math.hypot( x, z ) || 1; b.head = [ x / l, z / l ]; } // (gently, and hardly at all where it's steep: there the way's own sideways drift would count for all of it)
				if ( vn < 0 ) { const sp = Math.hypot( rx, ry, rz ); rx -= nx * vn; ry -= ny * vn; rz -= nz * vn; if ( vn > - 3 ) { const m = sp / ( Math.hypot( rx, ry, rz ) || 1 ); rx *= m; ry *= m; rz *= m; } } // (turned with it, not slowed)
				const go = rx * f[ 0 ] + ry * f[ 1 ] + rz * f[ 2 ], g1 = Math.min( RIDE_TOP + ( b.rush ?? 0 ), go * ( 1 - RIDE_ROLL * dt ) ), side = 1 - SETTLE * dt;
				rx = f[ 0 ] * g1 + ( rx - f[ 0 ] * go ) * side; ry = f[ 1 ] * g1 + ( ry - f[ 1 ] * go ) * side; rz = f[ 2 ] * g1 + ( rz - f[ 2 ] * go ) * side;
				b.ride = KEEP; b.grip = kd === KIND.ride ? HOLD : GRIP; b.up = [ nx, ny, nz ]; b.way = f; b.ground = true; on = i; b.ice = false;
				b.vx = rx + vs[ 0 ]; b.vy = ry + vs[ 1 ]; b.vz = rz + vs[ 2 ];
				continue;

			} else if ( vn < 0 ) {

				const j = - vn * ( vn < - SOFT ? 1 + BOUNCE : 1 );
				rx += nx * j; ry += ny * j; rz += nz * j;
				b.hit = Math.max( b.hit, - vn );

			}
			if ( b.frame ) { const u = b.frame[ 1 ]; if ( nx * u[ 0 ] + ny * u[ 1 ] + nz * u[ 2 ] > 0.5 ) { b.ground = true; on = i; b.ice = false; const s = rx * u[ 0 ] + ry * u[ 1 ] + rz * u[ 2 ], f = 1 - ( g.move ? RIDE : ROLL ) * dt; rx = u[ 0 ] * s + ( rx - u[ 0 ] * s ) * f; ry = u[ 1 ] * s + ( ry - u[ 1 ] * s ) * f; rz = u[ 2 ] * s + ( rz - u[ 2 ] * s ) * f; } }
			else if ( ny > 0.5 ) { b.ground = true; on = i; b.ice = kd === KIND.ice; const f = 1 - ( b.ice ? ICE_ROLL : g.move ? RIDE : ROLL ) * dt; rx *= f; rz *= f; }
			b.vx = rx + vs[ 0 ]; b.vy = ry + vs[ 1 ]; b.vz = rz + vs[ 2 ];

		}

	}
	if ( road && ! b.ground && ! b.sprung && ! b.ride && b.frame ) { // (it was on a haunted road, which has turned away from under it: kept on, unless it's jumping, or over the edge)

		let best = R + 0.2, t = - 1, d = null; const P = C[ 0 ].P;
		for ( const k of C[ 0 ].near( b.x, b.z ) ?? [] ) { if ( C[ 0 ].K[ k * 3 ] !== KIND.spook ) continue; nearest( P, k * 9, b.x, b.y, b.z ); const l = Math.hypot( b.x - Q[ 0 ], b.y - Q[ 1 ], b.z - Q[ 2 ] ); if ( l < best ) { best = l; t = k * 9; d = [ ( b.x - Q[ 0 ] ) / l, ( b.y - Q[ 1 ] ) / l, ( b.z - Q[ 2 ] ) / l ]; } }
		if ( d ) {

			const n = leanAt( C[ 0 ].g, P, t, b.x, b.y, b.z ), v = [ b.vx, b.vy, b.vz ], off = dot3( v, n );
			if ( dot3( n, d ) > 0.97 && off < 3 ) {

				b.x -= d[ 0 ] * ( best - R ); b.y -= d[ 1 ] * ( best - R ); b.z -= d[ 2 ] * ( best - R );
				b.road = road; turnTo( b, n, v ); const w = along( b, C[ 0 ].g, t, n, v ), k = dot3( w, n ), f = 1 - ROLL * dt; b.vx = ( w[ 0 ] - n[ 0 ] * k ) * f; b.vy = ( w[ 1 ] - n[ 1 ] * k ) * f; b.vz = ( w[ 2 ] - n[ 2 ] * k ) * f;
				b.ground = true; on = 0;

			}

		}

	}
	if ( b.ride && b.ride < KEEP ) { // (off its end, or over a hole's edge: let go there and then)

		let best = Infinity, d = 0;
		for ( const t of C[ 0 ].near( b.x, b.z ) ?? [] ) { const k = C[ 0 ].K[ t * 3 ]; if ( k !== KIND.ride && k !== KIND.coaster && k !== KIND.glide ) continue; nearest( C[ 0 ].P, t * 9, b.x, b.y, b.z ); const x = b.x - Q[ 0 ], y = b.y - Q[ 1 ], z = b.z - Q[ 2 ], l = Math.hypot( x, y, z ); if ( l < best ) { best = l; d = ( x * b.up[ 0 ] + y * b.up[ 1 ] + z * b.up[ 2 ] ) / l; } }
		if ( best > R + 0.8 || d < 0.6 ) b.ride = 0;

	}
	b.on = on;
	if ( b.ground ) for ( const p of C.boosts ) if ( p.f ) { // (on a track, whichever way up that is)

		const d = [ b.x - p.x, b.y - p.y, b.z - p.z ], q = ( v ) => d[ 0 ] * v[ 0 ] + d[ 1 ] * v[ 1 ] + d[ 2 ] * v[ 2 ];
		if ( Math.abs( q( p.r ) ) > p.w / 2 || Math.abs( q( p.f ) ) > p.d / 2 || Math.abs( q( p.u ) - R ) > 0.5 ) continue;
		const v = Math.max( p.v, b.vx * p.f[ 0 ] + b.vy * p.f[ 1 ] + b.vz * p.f[ 2 ] ); b.vx = p.f[ 0 ] * v; b.vy = p.f[ 1 ] * v; b.vz = p.f[ 2 ] * v; b.boosted = p;
		break;

	} else { // (over a speed pad: off the way it points, at its speed or faster)

		const s = Math.sin( p.yaw ), c = Math.cos( p.yaw ), x = b.x - p.x, z = b.z - p.z, k = Math.cos( p.pitch ), q = Math.sin( p.pitch );
		if ( Math.abs( x * c - z * s ) > p.w / 2 || Math.abs( x * s + z * c ) > p.d / 2 * k || Math.abs( b.y - R - p.y + ( x * s + z * c ) * q / k ) > 0.5 ) continue;
		const v = Math.max( p.v, b.vx * s + b.vz * c );
		b.vx = s * k * v; b.vz = c * k * v; b.vy = - q * v; b.boosted = p;
		break;

	}
	for ( const w of C.warps ) { // (into a ring, out of its other one, as fast, and at least at a trot)

		const s = Math.sin( w.yaw ), c = Math.cos( w.yaw ), x = b.x - w.x, z = b.z - w.z, y = b.y - w.y;
		if ( Math.abs( x * s + z * c ) > 0.35 || Math.abs( x * c - z * s ) > 1.15 || y < - 0.3 || y > 2.3 ) continue;
		const o = w.to, v = Math.max( 5, Math.min( 12, Math.hypot( b.vx, b.vz ) ) );
		b.frame = null; b.x = o.x; b.y = o.y + R + 0.1; b.z = o.z; b.vx = Math.sin( o.yaw ) * v; b.vz = Math.cos( o.yaw ) * v; b.vy = 0; b.on = - 1; b.warped = w;
		break;

	}
	b.lost = b.ground || b.sprung || ! b.frame ? 0 : b.lost + dt;
	b.pressed = 0; for ( const p of C.buttons ) if ( ! ( b.open >> p.id & 1 ) && Math.hypot( b.x - p.x - p.up[ 0 ] * R, b.y - p.y - p.up[ 1 ] * R, b.z - p.z - p.up[ 2 ] * R ) < 1.05 ) { b.open |= 1 << p.id; b.pressed = p.id; }
	b.air = b.ground ? 0 : b.sprung ? 1 : b.air + dt; // (thrown: no jumping on top of it)
	return b;

}

/** up, if it's on something (or only just left it); how: 1 a jump, 2 a super jump. → did it? */
export function jumpBall( b, how ) {

	if ( ! JUMP[ how ] || ! ( b.ground || b.air < 0.1 ) ) return false;
	if ( b.ride ) { b.vx += b.up[ 0 ] * JUMP[ how ]; b.vy += b.up[ 1 ] * JUMP[ how ]; b.vz += b.up[ 2 ] * JUMP[ how ]; b.ride = 0; } // (off the wall)
	else if ( b.frame ) { const u = b.frame[ 1 ], k = Math.max( 0, - b.vx * u[ 0 ] - b.vy * u[ 1 ] - b.vz * u[ 2 ] ) + JUMP[ how ]; b.vx += u[ 0 ] * k; b.vy += u[ 1 ] * k; b.vz += u[ 2 ] * k; }
	else b.vy = Math.max( 0, b.vy ) + JUMP[ how ];
	b.ground = false; b.air = 1; b.on = - 1;
	return true;

}
/** faster, the way ( x, z ) points, in its frame */
export function boostBall( b, x, z ) {

	if ( b.ride ) { const v = Math.hypot( b.vx, b.vy, b.vz ), k = Math.max( 0, Math.min( BOOST, RIDE_TOP + ( b.rush ?? 0 ) - v ) ); b.vx += b.way[ 0 ] * k; b.vy += b.way[ 1 ] * k; b.vz += b.way[ 2 ] * k; return; } // (on along the track)
	const l = Math.hypot( x, z ) || 1, q = [ ...toFrame( b, [ b.vx, b.vy, b.vz ] ) ], top = Math.max( BOOST_TOP, Math.hypot( q[ 0 ], q[ 2 ] ) );
	q[ 0 ] += x / l * BOOST; q[ 2 ] += z / l * BOOST;
	const v = Math.hypot( q[ 0 ], q[ 2 ] ); if ( v > top ) { q[ 0 ] *= top / v; q[ 2 ] *= top / v; }
	[ b.vx, b.vy, b.vz ] = fromFrame( b, q );

}

/** how much of the way from a to b is clear of the stage, 0 … 1 (for the camera; rails, bumpers and springs don't count) */
export function clearWay( C, T, a, b, open = 0, r = 0.2 ) {

	const n = Math.max( 1, Math.ceil( Math.hypot( b.x - a.x, b.y - a.y, b.z - a.z ) / 0.2 ) );
	const on = C.filter( ( c ) => ! ( c.g.lock && open >> c.g.lock & 1 ) && ! ( c.g.need && ! ( open >> c.g.need & 1 ) ) && ! c.bouncy && ! c.g.spring && ( ! c.g.move || Math.hypot( a.x - c.g.x, a.z - c.g.z ) < c.r + c.g.reach + n * 0.2 ) ).map( ( c ) => ( { c, o: c.g.move || c.g.x || c.g.y || c.g.z || c.g.yaw ? poseOf( c.g, T ) : null } ) );
	for ( let i = 1; i <= n; i ++ ) {

		const f = i / n, x = a.x + ( b.x - a.x ) * f, y = a.y + ( b.y - a.y ) * f, z = a.z + ( b.z - a.z ) * f;
		for ( const { c, o } of on ) {

			const p = o ? toLocal( o, x, y, z ) : [ x, y, z ];
			for ( const t of c.near( p[ 0 ], p[ 2 ] ) ?? [] ) {

				if ( c.K[ t * 3 ] === KIND.rail || c.K[ t * 3 ] === KIND.loop || c.K[ t * 3 ] === KIND.iceloop || c.K[ t * 3 ] === KIND.ride || c.K[ t * 3 ] === KIND.coaster || c.K[ t * 3 ] === KIND.glide ) continue;
				nearest( c.P, t * 9, p[ 0 ], p[ 1 ], p[ 2 ] );
				if ( Math.hypot( p[ 0 ] - Q[ 0 ], p[ 1 ] - Q[ 1 ], p[ 2 ] - Q[ 2 ] ) < r ) return ( i - 1 ) / n;

			}

		}

	}
	return 1;

}

/** a banana q rolled through, or near enough, on the way from a to b (all of that way: at full speed it's a metre and more from one picture to the next) */
export function takes( q, a, b ) {

	const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz, f = l > 16 || l < 1e-9 ? 1 : Math.max( 0, Math.min( 1, ( ( q.x - a.x ) * dx + ( q.y - a.y ) * dy + ( q.z - a.z ) * dz ) / l ) ); // (further than that: it's been put there)
	return Math.hypot( q.x - a.x - dx * f, ( q.y - a.y - dy * f ) * 0.8, q.z - a.z - dz * f ) < R + 0.7 + ( q.worth > 1 ? 0.2 : 0 );

}

/** through a goal's gate between two moments? goal: { x, y, z, yaw } (yaw: the way through, 0 → +z) */
export function throughGoal( g, ax, ay, az, bx, by, bz ) {

	const s = Math.sin( g.yaw ), c = Math.cos( g.yaw ), da = ( ax - g.x ) * s + ( az - g.z ) * c, db = ( bx - g.x ) * s + ( bz - g.z ) * c;
	if ( da * db > 0 || da === db ) return false;
	const f = da / ( da - db ), x = ax + ( bx - ax ) * f - g.x, y = ay + ( by - ay ) * f - g.y, z = az + ( bz - az ) * f - g.z;
	return Math.abs( x * c - z * s ) < GOAL.w / 2 + GOAL.by && y > - 0.6 && y < GOAL.over;

}
export const GOAL = { w: 4.6, h: 3.4, by: 0.8, over: 9 }; // m: inside the gate; and what counts too: so far beside it, so high over it (come in fast, or off a bounce)
