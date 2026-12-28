// The courses and their stages (stage.js builds them). Every one can be finished: test/levels.test.js rolls a bot through
// each, along its route.
import { buildStage, smoothLine, pipeLine, KIND, FACE } from './stage.js';

const { sin, cos, PI, abs, max, min, floor } = Math;
const smooth = ( t ) => { t = max( 0, min( 1, t ) ); return t * t * ( 3 - 2 * t ); };
// there and back: 0, held, 1, held, … (each way `go` s, each stop `stop` s)
const shuttle = ( T, go, stop ) => { const P = 2 * ( go + stop ), t = ( ( T % P ) + P ) % P; return t < stop ? 0 : t < stop + go ? smooth( ( t - stop ) / go ) : t < 2 * stop + go ? 1 : 1 - smooth( ( t - 2 * stop - go ) / go ); };
const pad = ( S, x = 0, y = 0, z = 0 ) => { S.start( x, y, z + 0.7 ); S.box( x, y, z, 8, 7 ); };
// (for the bot: at speed v until it's past z; round a loop at z and out to the side)
const past = ( z, v ) => ( { v, on: ( b ) => b.z > z } ), round = ( z, x, v = 21 ) => ( { v, on: ( b ) => b.z > z + 3 && b.x > x } );
const end = ( S, x, y, z, yaw = 0, w = 7 ) => { S.box( x, y, z, w, 8, { yaw } ); S.goal( x, y, z, yaw ); };

// a track's end: a straight, and the goal (route: and the bot's way over it all)
// (bananas on a road, from z to z: as high as it is there)
const onRoad = ( S, pts, z0, z1, n, u = 0 ) => { const line = smoothLine( pts ); for ( let k = 0; k < n; k ++ ) { const z = z0 + ( z1 - z0 ) * k / max( 1, n - 1 ), p = line.reduce( ( a, b ) => ( abs( b[ 2 ] - z ) < abs( a[ 2 ] - z ) ? b : a ) ); S.banana( p[ 0 ] + u, p[ 1 ], z ); } };
const run = ( S, t, route = true ) => { if ( route ) S.route( [ 0, 0, { track: t, v: 30 } ] ); const { x, y, z, yaw } = t.end(), s = sin( yaw ), c = cos( yaw ), at = ( d ) => [ x + s * d, y, z + c * d ]; S.path( [ at( 0 ), at( 9 ), [ ...at( 18 ), 4.2 ] ], { w: t.w, rail: 2 } ); end( S, ...at( 22 ), yaw, 8 ); for ( const d of [ 4, 8, 12 ] ) S.banana( ...at( d ) ); S.route( [ x + s * 14, z + c * 14, { v: 12, r: 3 } ], [ x + s * 28, z + c * 28, { v: 10 } ] ); };

// a run-up, a speed pad, a ramp to fly off: 19.2 m long, its lip 2.2 m up
const ramp = ( S, x, y, z, v, { w = 6, mouth = 11 } = {} ) => { S.path( [ [ x, y, z, mouth ], [ x, y, z + 4.5, w ], [ x, y, z + 10, w ], [ x, y + 0.5, z + 14, w ], [ x, y + 2.2, z + 19.2, w ] ], { rail: 2 } ); S.boost( x, y, z + 6, { v, w: w - 1.6 } ); };
// where a long flight ends: a deck w by d (its far end at z), the goal on it, and a wall round that end to roll back from
const landing = ( S, x, y, z, w, d ) => { S.box( x, y, z - d / 2, w, d ); S.goal( x, y, z - 5, 0 ); S.wall( x, y, z - 0.25, w, 0.5, 1.5 ); for ( const s of [ - 1, 1 ] ) S.wall( x + s * ( w / 2 - 0.25 ), y, z - 8.5, 0.5, 16, 1.5 ); };

// (a ghost's round)
const roam = ( x, y, z, dx, dz, w = 0.5, p = 0 ) => ( T ) => [ x + dx * sin( T * w + p ), y + 0.35 * sin( T * 1.7 + p ), z + dz * cos( T * w * 0.8 + p ) ];
// (a fan in the floor and what floats over it, h up; and the bot's way up one, till it's that high)
const lift = ( S, x, y, z, h, r = 2.6 ) => { S.fan( x, y, z, { h, r } ); for ( const d of [ - 0.5, 0.7, 1.9 ] ) S.fruit( [ x, y + h + 0.2, z + d ] ); }; // (a row where the ball comes to float, on the way off: it goes up along the fan's near side, past whatever hangs in the middle)
const rise = ( x, z, y ) => [ x, z, { v: 4, r: 1, wait: ( T, b ) => b.y > y } ];
// (a tumbleweed's over at one side, and stays there while it's passed: S.tumbleweed's a, w, phase)
const weeds = ( a, w, p ) => ( T ) => [ 0.3, 0.6, 0.9, 1.1 ].every( ( d ) => abs( a * sin( ( T + d ) * w + p ) ) > 1.75 );
// ---- the casino's
// (a card that's turned over every P s, in the last `go` of them; and when there's time to cross it)
const flips = ( P, p = 0, go = 0.7 ) => ( T ) => { const t = ( T + p ) / P, k = floor( t ); return { roll: PI * ( k + smooth( ( ( t - k ) * P - P + go ) / go ) ) }; }, steady = ( P, p, need, go = 0.7 ) => ( T ) => { const t = ( ( T + p ) % P + P ) % P; return t > 0.05 && t < P - go - need; };
// (a die of size s rolling over its edges: how it lies d faces on, along x or z)
const tumble = ( d, s, z = false ) => { const k = floor( d ), a = ( d - k ) * PI / 2, far = k * s + s / 2 + s / Math.SQRT2 * cos( 0.75 * PI - a ), y = s / Math.SQRT2 * sin( 0.75 * PI - a ); return z ? { z: far, y, pitch: d * PI / 2 } : { x: far, y, roll: - d * PI / 2 }; };
const die = ( S, x, y, z, s, d, down = false ) => S.moving( x, y, z, ( T ) => tumble( d( T ), s, down ) ).die( s );
// (such a card, lying at y: for 0.9 s before it goes over it's seen to shake, harder and harder; only seen to: the ball on it isn't)
const flipCard = ( S, y, z, P, p, o = {}, go = 0.7 ) => { const m = S.moving( 0, y, z, flips( P, p, go ) ); m.card( 0, 0.08, 0, o ); m.group.look = ( T ) => { const q = flips( P, p, go )( T ), t = ( ( T + p ) % P + P ) % P - ( P - go - 0.9 ), k = t > 0 && t < 0.9 ? 0.4 + 0.6 * t / 0.9 : 0; return { roll: q.roll + 0.055 * k * sin( t * 48 ), yaw: 0.03 * k * sin( t * 37 ) }; }; };
// (a flipper's beat: up in 0.3 s, held, down)
const flick = ( P, p = 0 ) => ( T ) => { const t = ( ( T + p ) % P + P ) % P; return t < 0.3 ? t / 0.3 : t < 0.5 ? 1 : t < 0.9 ? 1 - ( t - 0.5 ) / 0.4 : 0; };
// a pinball table from z on, the way dir ±1, len m long and falling 1 in 8, w wide, walled; bumpers at [ across, along, r? ]; pairs of flippers so far along, a way between them;
// → the floor's height so far along
const table = ( S, x, y, z, dir, len, { w = 15, bumpers = [], flippers = [], P = 3, mouth = 4.6 } = {} ) => {

	const at = ( s ) => y - s / 8, a = Math.atan( 1 / 8 ), bar = ( x0, s0, x1, s1, h = 1.1 ) => { const X = x1 - x0, Z = dir * ( s1 - s0 ); S.box( x + ( x0 + x1 ) / 2, at( ( s0 + s1 ) / 2 ) + h, z + dir * ( s0 + s1 ) / 2, Math.hypot( X, Z ), 0.5, { h: h + 0.6, yaw: Math.atan2( - Z, X ), kind: KIND.wall, side: KIND.wall } ); };
	S.path( [ [ x, y, z, w ], [ x, at( len / 2 ), z + dir * len / 2, w ], [ x, at( len ), z + dir * len, w ] ], { smooth: false } );
	for ( const s of [ - 1, 1 ] ) {

		S.box( x + s * ( w / 2 + 0.25 ), at( len / 2 ) + 1.6, z + dir * len / 2, 0.5, len / cos( a ), { h: 2.1, pitch: dir * a, kind: KIND.wall, side: KIND.wall } );
		bar( s * mouth / 2, 0.25, s * w / 2, 0.25, 1.4 ); bar( s * w / 2, len - 5, s * 3.4, len - 0.3, 1.3 );
		for ( const f of flippers ) { const p = 5.2; bar( s * w / 2, f - ( w / 2 - p ) * 0.7, s * p, f ); S.flipper( x + s * p, at( f ), z + dir * f, s, { dir, flip: flick( P, f * 0.13 ) } ); }

	}
	for ( const [ u, s, r = 0.85 ] of bumpers ) S.bumper( x + u, at( s ), z + dir * s, r );
	return at;

};
// a slot machine across a road 9 m wide: three reels, one of them down at a time, P s each, in turn; middle( T, need ): the middle one's down for that much longer
const slots = ( S, y, z, P, faces, order = [ 1, 0, 2 ], x = 0 ) => {

	const open = ( k ) => ( T ) => { const t = ( ( T - order[ k ] * P ) % ( 3 * P ) + 3 * P ) % ( 3 * P ); return t < 0.35 ? smooth( t / 0.35 ) : t < P - 0.1 ? 1 : 1 - smooth( ( t - P + 0.1 ) / 0.45 ); };
	for ( const k of [ 0, 1, 2 ] ) S.reel( x + ( k - 1 ) * 3, y, z, 2.98, 4.3, faces[ k ], open( k ) );
	for ( const s of [ - 1, 1 ] ) S.wall( x + s * 4.95, y - 0.5, z, 0.9, 1.6, 7 );
	S.box( x, y + 7.4, z, 10.8, 1.8, { h: 2.6, kind: KIND.bumper, side: KIND.rail } );
	return ( T, need = 0.9 ) => { const t = ( ( T - order[ 1 ] * P ) % ( 3 * P ) + 3 * P ) % ( 3 * P ); return t > 0.3 && t < P - need; };

};

export const COURSES = [
	{ name: 'Meadow', level: 'Easy', theme: 'meadow', stages: [
		{ name: 'First Roll', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, - 0.6, 16 ], [ 0, - 1.6, 30 ], [ 0, - 1.6, 40 ] ], { w: 6, rail: 2 } );
			end( S, 0, - 1.6, 44 );
			S.bananas( [ 0, - 0.2, 8 ], [ 0, - 1.6, 32 ], 9 ); S.bunch( 2.2, - 1.6, 37 );
			S.route( [ 0, 20 ], [ 0, 48 ] );

		} },
		{ name: 'Easy Does It', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 10 ], [ 9, 0, 22 ], [ 9, 0, 34 ], [ - 5, 0, 46 ], [ - 5, 0, 56 ] ], { w: 5 } );
			end( S, - 5, 0, 60 );
			for ( const [ x, z ] of [ [ 0, 9 ], [ 4.4, 16 ], [ 9, 23 ], [ 9.6, 28 ], [ 8.4, 35 ], [ 2, 40.4 ], [ - 4.6, 47 ], [ - 5, 52 ] ] ) S.banana( x, 0, z );
			S.box( 15.5, 0, 28, 8, 1.8 ); S.bunch( 18.5, 0, 28 );
			S.route( [ 0, 10 ], [ 4.4, 16 ], [ 8.6, 22 ], [ 9.6, 28 ], [ 8.6, 34 ], [ 2, 40.4 ], [ - 4.6, 46.5 ], [ - 5, 52 ], [ - 5, 64 ] );

		} },
		{ name: 'Rolling Hills', make( S ) {

			pad( S, 0, 3, 0 );
			S.path( [ [ 0, 3, 3.5 ], [ 0, 2.6, 8 ], [ 0, 0, 17 ], [ 0, 1.8, 26 ], [ 0, - 0.6, 36 ], [ 0, 1.2, 45 ], [ 0, 1.2, 50 ] ], { w: 5.5, rail: 2 } );
			// (then a push, up along a wall, and down off it again)
			const wall = [ [ 0, 1.2, 50, 5.5, 0 ], [ 0, 1.2, 60, 5.5, 0 ], [ 0, 1.6, 72, 5.5, 1.2 ], [ 0, 1.6, 86, 5.5, 1.2 ], [ 0, 1.2, 98, 5.5, 0 ], [ 0, 1.2, 104, 5.5, 0 ] ];
			S.path( wall, { kind: KIND.ride, rail: 2 } ); S.boost( 0, 1.2, 54, { v: 20 } ); S.path( [ [ 0, 1.2, 104 ], [ 0, 1.2, 118 ] ], { w: 5.5, rail: 2 } );
			end( S, 0, 1.2, 122, 0, 8 ); S.fruit( [ - 0.7, 1.9, 74 ] ); S.fruit( [ - 0.7, 1.9, 79 ] ); S.fruit( [ - 0.7, 1.9, 84 ] ); S.bananas( [ 0, 1.2, 106 ], [ 0, 1.2, 114 ], 3 );
			S.bananas( [ - 1.5, 0.2, 15 ], [ - 1.5, 0.2, 19 ], 3 ); S.bananas( [ 1.5, - 0.4, 34 ], [ 1.5, - 0.4, 38 ], 3 ); S.bunch( 0, 1.8, 26 );
			S.route( [ 0, 25, { v: 9 } ], [ 0, 45, { v: 9 } ], [ 0, 100, { v: 20, mid: smoothLine( wall ), on: ( b ) => b.z > 103 } ], [ 0, 126, { v: 10 } ] );

		} },
		{ name: 'Two Ways Over', make( S ) {

			pad( S );
			S.disc( 0, 0, 11, 8 );
			S.path( [ [ 0, 0, 18.5 ], [ 0, 0, 34.5 ] ], { w: 1.4 } );
			S.path( [ [ 6, 0, 14 ], [ 15, 0, 19 ], [ 17, 0, 27 ], [ 13, 0, 36 ], [ 5.5, 0, 40 ] ], { w: 4 } );
			S.disc( 0, 0, 42, 8, { holes: [ { x: - 3.4, z: 42, r: 1.3 }, { x: 3.4, z: 46.4, r: 1.1 } ] } );
			end( S, 0, 0, 53 );
			S.bananas( [ 0, 0, 20 ], [ 0, 0, 33 ], 7 ); S.ring( 0, 0, 11, 5, 6 ); S.bunch( 17, 0, 27 );
			S.route( [ 5, 13.5 ], [ 11, 16.4 ], [ 15, 19.4 ], [ 16.8, 27 ], [ 13, 35.6 ], [ 6, 39.6 ], [ 0, 44 ], [ 0, 57 ] );

		} },
		{ name: 'Ferry Ride', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 13 ] ], { w: 5 } );
			S.moving( 0, 0, 16.2, ( T ) => ( { z: 13.6 * shuttle( T, 4, 2 ) } ) ).box( 0, 0, 0, 6, 6 );
			S.path( [ [ 0, 0, 33 ], [ 0, 0, 43 ] ], { w: 5 } );
			end( S, 0, 0, 47 );
			S.bananas( [ 0, 0, 20.5 ], [ 0, 0, 31 ], 6 ); S.bananas( [ - 1.6, 0, 36 ], [ 1.6, 0, 36 ], 3 );
			S.route( [ 0, 11, { v: 4, wait: ( T ) => ( T % 12 ) < 0.8 } ], [ 0, 0, { v: 5, r: 0.8, at: ( T ) => [ 0, 16.2 + 13.6 * shuttle( T, 4, 2 ) ], wait: ( T, b ) => b.z > 29 } ], [ 0, 38 ], [ 0, 51 ] );

		} },
		{ name: 'Merry-go-round', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 10 ] ], { w: 4.5 } );
			S.moving( 0, 0, 19.2, ( T ) => ( { yaw: T * 0.55 } ) ).disc( 0, 0, 0, 9 ).wall( 0, 0, 0, 1.6, 1.6, 1.4 );
			S.path( [ [ 0, 0, 28.4 ], [ 0, 0, 36 ] ], { w: 4.5 } );
			end( S, 0, 0, 40 );
			S.ring( 0, 0, 19.2, 6, 10 ); S.bunch( 7.6, 0, 19.2 );
			S.route( [ 0, 9 ], [ 4.5, 17, { r: 2 } ], [ 3.5, 23, { r: 1.6 } ], [ 0, 28, { v: 5, r: 1 } ], [ 0, 33 ], [ 0, 44 ] );

		} },
		{ name: 'Boing!', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 8.5 ] ], { w: 4.5 } );
			S.trampoline( 0, - 0.3, 12.6, 2.6 ); S.trampoline( 0, - 0.3, 20.4, 2.6 );
			S.box( 0, 2.4, 29, 8, 7.5 );
			S.path( [ [ 0, 2.4, 32.75 ], [ 0, 2.4, 38 ] ], { w: 4 } );
			S.trampoline( 0, 1.8, 42, 2.6, 16 );
			S.banana( 0, 3.5, 16.5 ); S.banana( 0, 4.2, 24.4 ); S.bananas( [ - 2.4, 2.4, 29 ], [ 2.4, 2.4, 29 ], 3 ); S.bunch( 0, 7.5, 46 );
			end( S, 0, 5.6, 52, 0, 9 );
			S.route( [ 0, 7, { v: 6 } ], [ 0, 12.6, { land: - 0.3 } ], [ 0, 20.4, { land: - 0.3 } ], [ 0, 28.6, { land: 2.4, r: 2 } ], [ 0, 37, { v: 6 } ], [ 0, 42, { land: 1.8 } ], [ 0, 50, { land: 5.6, r: 1.6 } ], [ 0, 57 ] );

		} },
		{ name: 'Swiss Cheese', make( S ) {

			pad( S );
			// (a slab with holes cut in it)
			const holes = [];
			for ( let k = 0; k < 6; k ++ ) for ( const x of k % 2 ? [ - 6, 0, 6 ] : [ - 3, 3 ] ) holes.push( { x: x + 0.5 * sin( k * 2 ), z: 8.5 + k * 5.6, r: 1.25 + 0.3 * sin( k * 3 + x ) } );
			S.box( 0, 0, 22.5, 16, 38, { holes } );
			end( S, 0, 0, 45.5 );
			for ( let k = 0; k < 5; k ++ ) S.banana( k % 2 ? - 3 : 3, 0, 11.3 + k * 5.6 );
			S.bunch( - 7.2, 0, 19.7 );
			S.route( [ 0, 8.5, { v: 5, r: 0.8 } ], [ 3.4, 14.1, { v: 5, r: 0.8 } ], [ 0, 19.7, { v: 5, r: 0.8 } ], [ 3.2, 25.3, { v: 5, r: 0.8 } ], [ 0, 30.9, { v: 5, r: 0.8 } ], [ 3, 36.5, { v: 5, r: 0.8 } ], [ 0, 41 ], [ 0, 50 ] );

		} }
	] },
	{ name: 'Canyon', level: 'Tricky', theme: 'canyon', stages: [
		{ name: 'Switchback', make( S ) {

			pad( S, 0, 6, 0 );
			S.path( [ [ 0, 6, 3.5 ], [ 0, 5.6, 9 ], [ 11, 4.5, 14 ], [ 13, 4, 20 ], [ 2, 3, 26 ], [ - 10, 2, 31 ], [ - 11, 1.5, 37 ], [ 0, 0.6, 43 ], [ 6, 0, 49 ], [ 6, 0, 54 ] ], { w: 4 } );
			// (and across a flat the wind blows over)
			S.box( 6, 0, 65.4, 13, 23 ); for ( const [ z, w, p ] of [ [ 60, 0.9, 0 ], [ 66, - 1.05, 1 ], [ 72, 1.2, 2.2 ] ] ) S.tumbleweed( 6, 0, z, { a: 5, w, phase: p } );
			S.bananas( [ 2, 0, 63 ], [ 10, 0, 63 ], 3 ); S.bananas( [ 2, 0, 69 ], [ 10, 0, 69 ], 3 );
			end( S, 6, 0, 80.8 );
			for ( const [ x, y, z ] of [ [ 5, 5.2, 11 ], [ 13, 4.1, 17.5 ], [ 7, 3.5, 23.6 ], [ - 4, 2.5, 28.7 ], [ - 11.5, 1.7, 34 ], [ - 5, 1, 40.4 ], [ 4, 0.3, 46 ] ] ) S.banana( x, y, z );
			S.bunch( 6, 0, 52 );
			S.route( [ 0, 7 ], [ 3, 10.2, { v: 5 } ], [ 7, 12 ], [ 11, 14, { v: 5 } ], [ 13.4, 17.3, { v: 4 } ], [ 12.4, 20.4, { v: 4 } ], [ 7.4, 23.4, { v: 5 } ], [ 2, 26 ], [ - 5, 28.8 ], [ - 10, 31, { v: 5 } ], [ - 12, 34.2, { v: 4 } ], [ - 10.6, 37.2, { v: 4 } ], [ - 5.6, 40.2, { v: 5 } ], [ 0, 43, { v: 5 } ], [ 4.4, 46.4, { v: 5 } ], [ 6, 50, { v: 5 } ], [ 6, 57, { v: 4, r: 0.8, wait: weeds( 5, 0.9, 0 ) } ], [ 6, 63, { v: 6, r: 0.8, wait: weeds( 5, - 1.05, 1 ) } ], [ 6, 69, { v: 6, r: 0.8, wait: weeds( 5, 1.2, 2.2 ) } ], [ 6, 85, { v: 6 } ] );

		} },
		{ name: 'Tumbleweed Alley', limit: 80, make( S ) {

			// (down the old street: weeds across it, holes in it, and a gale over the gap at its end)
			pad( S ); const Z = [ 10, 17, 24, 31 ], W = [ 0.95, - 1.1, 1.2, - 1 ];
			S.box( 0, 0, 20.5, 13, 34, { holes: [ { x: - 3.4, z: 13.5, r: 1.2 }, { x: 3.6, z: 20.5, r: 1.3 }, { x: - 3.2, z: 27.6, r: 1.3 } ] } );
			Z.forEach( ( z, k ) => S.tumbleweed( 0, 0, z, { a: 5, w: W[ k ], phase: k, r: k % 2 ? 1.05 : 0.8 } ) );
			S.path( [ [ 0, 0, 37.4 ], [ 0, 0, 43 ] ], { w: 6 } ); S.box( 0, 0, 48, 9, 10.2 );
			S.fan( 0, 0, 47, { yaw: 0, len: 27, carry: true } );
			S.box( 0, - 1.4, 81, 10, 18 ); S.tumbleweed( 0, - 1.4, 84, { a: 3.6, w: 1.1, phase: 2 } );
			end( S, 0, - 1.4, 94 );
			for ( const z of [ 13.5, 20.5, 27.5 ] ) S.banana( 0, 0, z ); S.bananas( [ 0, 1.4, 56 ], [ 0, 1.4, 68 ], 4 ); S.bananas( [ - 3, - 1.4, 78 ], [ 3, - 1.4, 78 ], 3 ); S.bunch( 5, 0, 27.6 );
			S.route( [ 0, 6.6, { v: 4, r: 0.8, wait: weeds( 5, W[ 0 ], 0 ) } ], ...[ 13.5, 20.5, 27.5 ].map( ( z, k ) => [ 0, z, { v: 6, r: 0.8, wait: weeds( 5, W[ k + 1 ], k + 1 ) } ] ), [ 0, 40, { v: 5 } ], [ 3.5, 44, { v: 4 } ], [ 3.5, 48.6, { v: 4 } ], [ 0, 51, { v: 4, on: ( b ) => b.z > 54 } ], [ 0, 79, { v: 5, r: 1.5, wait: weeds( 3.6, 1.1, 2 ) } ], [ 0, 98, { v: 6 } ] );

		} },
		{ name: 'Runaway Rails', limit: 110, make( S ) {

			// (along a railway: planks missing from a bridge, a train across, a bend, two more trains, a worse bridge, and off in a mine cart)
			const rails = { kind: KIND.rails }, gap = ( x, z, w = 2.6, d = 2.2 ) => ( { x, z, w, d } );
			pad( S, 0, 6, 0 );
			S.box( 0, 6, 15.5, 5.6, 24.2, { ...rails, holes: [ gap( - 1.7, 11 ), gap( 1.7, 17.5 ), gap( - 1.7, 24 ) ] } );
			S.path( [ [ 0, 6, 27.4 ], [ 0, 6, 42 ] ], { w: 7, ...rails } );
			const a = S.crossing( 0, 6, 35, { P: 12, phase: 6 } );
			const bend = [ [ 0, 6, 41.8, 6 ], [ 0, 5.8, 47, 4.8 ], [ 8, 4.6, 57, 4.6 ], [ 9, 3.6, 66, 4.6 ], [ 1, 3, 76, 4.8 ], [ 0, 3, 82.2, 6 ] ]; S.path( bend, rails );
			S.path( [ [ 0, 3, 82 ], [ 0, 3, 107 ] ], { w: 7, ...rails } );
			const b = S.crossing( 0, 3, 89, { P: 12, phase: 0, rock: [ 5, 26 ] } ), c = S.crossing( 0, 3, 99, { dir: - 1, P: 12, phase: 5, rocks: b } ); // (both out of the same two rocks)
			S.box( 0, 3, 119, 5.6, 24.4, { ...rails, holes: [ gap( 1.7, 110.5 ), gap( - 1.7, 115.5 ), gap( 0, 120.5, 1.5 ), gap( 1.7, 125.5 ) ] } );
			for ( const [ z, y ] of [ [ 7, 6 ], [ 14, 6 ], [ 20.6, 6 ], [ 29, 6 ], [ 41, 6 ], [ 84, 3 ], [ 94, 3 ], [ 106, 3 ], [ 113, 3 ], [ 118, 3 ], [ 123, 3 ], [ 129, 3 ] ] ) S.trestle( 0, y - 0.5, z, 5, y + 8 );
			S.trestle( 7.6, 4.2, 57, 4.6, 12 ); S.trestle( 9, 3.1, 66, 4.6, 11 ); S.trestle( 3, 2.5, 74, 4.6, 11 );
			const t = S.track( 0, 3, 131 );
			t.go( 10, { boost: true } ).go( 34, { rise: 3, fruit: 3 } ).go( 40, { turn: 1.1, bank: 0.9, rise: - 5, fruit: 4 } ).go( 62, { turn: - 2.2, bank: 1.1, rise: 1, fruit: 5, bunch: true } ).go( 40, { turn: 1.1, bank: 0.9, rise: - 3, fruit: 3 } ).go( 10 );
			S.bananas( [ 1.4, 6, 11 ], [ 1.4, 6, 24 ], 2 ); S.banana( - 1.4, 6, 17.5 ); S.bananas( [ - 2, 6, 39.5 ], [ 2, 6, 39.5 ], 3 ); onRoad( S, bend, 50, 73, 4 ); S.bunch( 2.6, 3, 94 ); S.banana( - 1.4, 3, 110.5 ); S.banana( 1.4, 3, 115.5 ); S.banana( - 1.4, 3, 125.5 );
			const slow = { v: 4, r: 0.7 }, off = ( q ) => ( T ) => q.free( T, 1.6 );
			S.route( [ 1.3, 7.5, slow ], [ 1.4, 13, slow ], [ - 1.4, 16.4, slow ], [ - 1.4, 19.4, slow ], [ 1.4, 23, slow ], [ 1.2, 26, slow ], [ 0, 30.6, { v: 4, r: 0.8, wait: off( a ) } ], [ 0, 40, { v: 6 } ], [ 0, 46, { v: 5 } ], [ 3.6, 52, { v: 5 } ], [ 8, 57, { v: 5 } ], [ 10, 62, { v: 5 } ], [ 9, 66, { v: 5 } ], [ 5, 71.6, { v: 5 } ], [ 1, 76, { v: 5 } ],
				[ 0, 84.6, { v: 4, r: 0.8, wait: off( b ) } ], [ 0, 94.2, { v: 6, r: 0.8, wait: off( c ) } ], [ 0, 104, { v: 5 } ], [ - 1.4, 108.6, slow ], [ - 1.4, 111.8, slow ], [ 1.4, 114.6, slow ], [ 1.7, 120.5, slow ], [ - 1.4, 124.4, slow ], [ - 1, 128, slow ], [ 0, 131.4, { v: 6 } ] );
			run( S, t );

		} },
		{ name: 'Pinball', make( S ) {

			pad( S, 0, 5, 0 );
			S.path( [ [ 0, 5, 3.4, 8 ], [ 0, 4.6, 8, 13 ], [ 0, 0.6, 40, 13 ], [ 0, 0, 47, 7 ] ], { rail: 2, smooth: false } );
			for ( const [ x, z ] of [ [ - 3.6, 13 ], [ 3.6, 13 ], [ 0, 18 ], [ - 4, 23 ], [ 4, 23 ], [ 0, 28 ], [ - 3.4, 33 ], [ 3.4, 33 ] ] ) S.bumper( x, 4.6 - ( z - 8 ) / 8, z, 0.85 );
			end( S, 0, 0, 51 );
			S.bananas( [ - 5.4, 3.4, 18 ], [ - 5.4, 2.2, 28 ], 4 ); S.bananas( [ 5.4, 3.4, 18 ], [ 5.4, 2.2, 28 ], 4 ); S.bunch( 0, 3, 23 );
			S.route( [ 0, 10, { v: 5 } ], [ 2.2, 17, { v: 5 } ], [ 1.9, 20, { v: 5 } ], [ 1.6, 24, { v: 5, r: 1 } ], [ 2.4, 28, { v: 4, r: 1 } ], [ 0.4, 31, { v: 4, r: 1 } ], [ 0, 37 ], [ 0, 55 ] );

		} },
		{ name: 'Leap of Faith', make( S ) {

			pad( S, 0, 9, 0 );
			S.path( [ [ 0, 9, 3.5 ], [ 0, 8.6, 8 ], [ 0, 3.4, 19 ], [ 0, 2, 25 ], [ 0, 2.7, 29.5 ] ], { w: 4.5, rail: 2 } );
			S.box( 0, 0, 44, 9, 16 );
			// (and up the far wall on the wind)
			lift( S, 0, 0, 54.6, 6 ); S.path( [ [ 0, 5, 57.3 ], [ 0, 5, 68 ] ], { w: 5 } );
			end( S, 0, 5, 72 );
			S.bananas( [ 0, 7, 11.5 ], [ 0, 2.2, 24 ], 5 ); S.bananas( [ 0, 2.6, 31.6 ], [ 0, 1.1, 35.9 ], 3 ); S.bunch( - 3.6, 0, 50 );
			S.route( [ 0, 30, { v: 16 } ], [ 0, 45, { v: 5, r: 2 } ], [ 0, 50, { v: 5 } ], rise( 0, 54.6, 5.9 ), [ 0, 62, { v: 5 } ], [ 0, 76 ] );

		} },
		{ name: 'Sweepers', make( S ) {

			pad( S );
			S.box( 0, 0, 18.5, 11, 30, { holes: [ { x: 0, z: 18, r: 1.7 }, { x: - 3.6, z: 18, r: 1.2 }, { x: - 3.4, z: 30.6, r: 1.2 } ] } );
			for ( const [ z, w, o ] of [ [ 12, 1.1, 0 ], [ 24, - 1.3, 1 ] ] ) S.moving( 0, 0, z, ( T ) => ( { yaw: o + T * w } ) ).box( 0, 0.95, 0, 8, 0.6, { h: 0.75, kind: 4, side: 4 } ).disc( 0, 1.3, 0, 0.8, { h: 1.3, kind: 4 } );
			S.path( [ [ 0, 0, 33.5 ], [ 0, 0, 41 ] ], { w: 3.4 } );
			end( S, 0, 0, 45 );
			S.ring( 0, 0, 12, 3.4, 6 ); S.ring( 0, 0, 24, 3.4, 6 ); S.bunch( 4.6, 0, 18 );
			S.route( [ 4.8, 5, { v: 4, r: 0.6 } ], [ 4.8, 12, { v: 6, r: 0.8 } ], [ 4.8, 18, { v: 6, r: 0.8 } ], [ 4.8, 28, { v: 6, r: 0.8 } ], [ 3, 31, { v: 5 } ], [ 0, 33.4, { v: 4, r: 0.9 } ], [ 0, 49 ] );

		} },
		{ name: 'Corkscrew', make( S ) {

			const pts = [ [ 0, 12, 3.5 ], [ 0, 11.9, 6 ] ], c = 9;
			for ( let k = 0; k <= 20; k ++ ) { const a = k / 20 * PI * 4; pts.push( [ c - c * cos( a ), 11.7 - 11 * k / 20, 9 + c * sin( a ), 4.2, 0.16 ] ); }
			// (round to the left twice, down inside itself, then out straight on)
			pts.push( [ 0, 0.4, 12.5, 4.2, 0.05 ], [ 0, 0.2, 17 ], [ 0, 0, 26 ] );
			pad( S, 0, 12, 0 );
			S.path( pts, { w: 4.2, rail: 2 } );
			end( S, 0, 0, 30 );
			for ( let k = 1; k < 20; k += 2 ) { const a = k / 20 * PI * 4; S.banana( c - c * cos( a ), 11.7 - 11 * k / 20, 9 + c * sin( a ) ); }
			S.bunch( 0, 0.1, 21 );
			const r = [];
			for ( let k = 1; k <= 20; k ++ ) { const a = k / 20 * PI * 4; r.push( [ c - c * cos( a ), 9 + c * sin( a ), { v: 6, r: 1.8 } ] ); }
			S.route( [ 0, 7, { v: 5 } ], ...r, [ 0, 17 ], [ 0, 34 ] );

		} },
		{ name: 'Stepping Stones', make( S ) {

			// (each stone sinks till it's level with the ledges, and waits there: even 4 cm between them is a knock)
			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 4 } );
			const X = ( k ) => ( k % 2 ? 1 : - 1 ), Z = ( k ) => 10 + k * 6.6, low = ( k ) => ( T ) => cos( T * 1.3 - k * 0.9 ) < - 0.75;
			for ( let k = 0; k < 5; k ++ ) { S.moving( X( k ), 0, Z( k ), ( T ) => ( { y: max( - 1.152, - 0.7 + 0.7 * cos( T * 1.3 - k * 0.9 ) ) } ) ).disc( 0, 0, 0, 2.6 ); S.banana( X( k ), 0, Z( k ) ); }
			for ( let k = 0; k < 4; k ++ ) S.box( 0, - 1.15, Z( k ) + 3.3, 4, 2.2 );
			S.path( [ [ 0, - 1.15, 38.8 ], [ 0, - 1.15, 45 ] ], { w: 4 } );
			end( S, 0, - 1.15, 49 );
			S.bunch( 0, - 1.15, 42 );
			S.route( [ 0, 6, { v: 3 } ], [ X( 0 ), Z( 0 ), { v: 4 } ], ...[ 0, 1, 2, 3 ].flatMap( ( k ) => [ [ 0, Z( k ) + 3.3, { v: 4, r: 0.6, wait: low( k + 1 ) } ], [ X( k + 1 ), Z( k + 1 ), { v: 5, r: 1.4 } ] ] ), [ 0, 41, { v: 5 } ], [ 0, 53 ] );

		} },
		{ name: 'Marble Board', make( S ) {

			pad( S, 0, 3, 0 );
			// (the wooden game: a board that leans downhill, walls to steer round, holes by the gaps)
			const holes = [ [ 5, 8 ], [ - 1, 10.5 ], [ - 5.4, 16 ], [ 2, 15.5 ], [ 5.4, 22.5 ], [ - 2, 22 ], [ - 5.4, 29.5 ], [ 1.6, 29 ], [ 5.6, 33.5 ] ].map( ( [ x, z ] ) => ( { x, z, r: 0.95 } ) );
			holes.push( { x: - 3.4, z: 36, star: 1.5 } );
			const L = 36, a = Math.atan2( 2, L ), y = ( z ) => 3 - ( z - 3.5 ) * 2 / L;
			S.box( 0, 2, 3.5 + L / 2, 14, Math.hypot( L, 2 ), { pitch: a, holes } );
			for ( const x of [ - 7.15, 7.15 ] ) S.box( x, 2.5, 3.5 + L / 2, 0.3, Math.hypot( L, 2 ), { pitch: a, h: 1, kind: KIND.rail, side: KIND.rail } );
			for ( const [ z, side ] of [ [ 13, 1 ], [ 19.4, - 1 ], [ 26, 1 ], [ 32, - 1 ] ] ) S.wall( side * 2, y( z ) - 0.4, z, 10, 0.4, 1.5 );
			end( S, 0, 1, 43.5, 0, 10 );
			for ( const [ x, z ] of [ [ - 5, 11 ], [ 5, 17.6 ], [ - 5, 24 ], [ 5, 30.5 ] ] ) S.banana( x, y( z ), z );
			S.bunch( - 6, y( 34 ), 34 );
			S.route( [ 0, 5, { v: 3 } ], [ - 4.6, 10, { v: 4, r: 0.8 } ], [ - 4.7, 13.2, { v: 3, r: 0.6 } ], [ - 2, 16.6, { v: 3, r: 0.7 } ], [ 2.4, 17.6, { v: 3, r: 0.7 } ], [ 5, 18.4, { v: 3, r: 0.6 } ], [ 4.8, 20.4, { v: 3, r: 0.5 } ], [ 2, 22.6, { v: 3, r: 0.7 } ], [ - 2, 24.4, { v: 3, r: 0.6 } ], [ - 5, 25.2, { v: 3, r: 0.6 } ], [ - 5, 27, { v: 3, r: 0.5 } ], [ - 2.6, 29.6, { v: 3, r: 0.7 } ], [ 2, 30.8, { v: 3, r: 0.6 } ], [ 4.6, 31.4, { v: 3, r: 0.6 } ], [ 4, 34, { v: 3, r: 0.6 } ], [ 1, 37, { v: 4 } ], [ 0, 41 ], [ 0, 48 ] );

		} },
		{ name: 'Train Robbery', limit: 100, make( S ) {

			// along the roofs, from the caboose to the gold behind the engine; the canyon goes by, and its signals with it: their arms sweep one side of the train, then the other. Down on a wagon's floor they pass overhead
			const next = S.signals( { P: 7, V: 18 } ), roof = ( kind, z0, z1, o ) => { S.wagon( kind, z0, z1 ); S.box( 0, 0, ( z0 + z1 ) / 2, 6.4, z1 - z0, o ); }, over = ( z0, z1 ) => S.box( 0, 0, ( z0 + z1 ) / 2, 2.4, z1 - z0 );
			S.start( 0, 0, 0.7 ); roof( 'caboose', - 3.5, 7.5 ); over( 7.5, 9.5 );
			roof( 'coach', 9.5, 26 ); for ( const z of [ 15, 21 ] ) S.wall( 0, 0, z, 1.3, 1.3, 1.2 );
			// (a flatcar and its crates)
			S.path( [ [ 0, 0, 26 ], [ 0, - 1.6, 31 ] ], { w: 6.4, smooth: false } ); S.wagon( 'flat', 29, 46, - 1.6 ); S.box( 0, - 1.6, 37.5, 6.4, 17 );
			for ( const [ x, z, w ] of [ [ - 1.9, 34.4, 2.6 ], [ 1.9, 38, 2.6 ], [ - 1.7, 41.4, 2.6 ] ] ) S.wall( x, - 1.6, z, w, 1.8, 1.4 );
			S.path( [ [ 0, - 1.6, 43.4 ], [ 0, 0, 49 ] ], { w: 4.6, smooth: false } );
			roof( 'box', 49, 66, { holes: [ [ - 1.5, 53.4 ], [ 1.5, 57.6 ], [ - 1.5, 61.8 ] ].map( ( [ x, z ] ) => ( { x, z, w: 2.6, d: 2.3 } ) ) } );
			// (coal, heaped; then along the top of a tank)
			S.wagon( 'coal', 66.4, 82, - 1.1 ); S.box( 0, - 1.1, 74.2, 6, 15.6, { kind: KIND.coal } ); for ( const s of [ - 1, 1 ] ) S.wall( s * 3.1, - 1.1, 74.2, 0.3, 15.6, 0.8 );
			for ( const [ x, z, r ] of [ [ - 1.5, 69.6, 1 ], [ 1.5, 72.6, 1.1 ], [ - 1.4, 75.8, 1.1 ], [ 2, 77.4, 0.8 ], [ - 2.5, 72.4, 0.6 ], [ 2.5, 69.4, 0.6 ] ] ) S.asteroid( x, - 1.35, z, r, undefined, KIND.coal );
			S.path( [ [ 0, - 1.1, 79.6 ], [ 0, 0, 84 ] ], { w: 2.4, smooth: false } );
			S.wagon( 'tank', 84.4, 100 ); S.box( 0, 0, 92, 2.4, 16, { h: 0.3 } );
			// (the safe's in here: two crates sliding on its roof)
			roof( 'safe', 100, 115 ); const W = 1.3, X = ( T, k ) => 2 * sin( W * T - k * 0.9 ); for ( const k of [ 0, 1 ] ) S.moving( 0, 0, 105 + k * 5, ( T ) => ( { x: X( T, k ) } ) ).wall( 0, 0, 0, 2.2, 1.4, 1.5 );
			over( 115, 117 ); S.wagon( 'flat', 117, 131 ); S.box( 0, 0, 124, 6.4, 14 ); S.goal( 0, 0, 126, 0 ); S.wagon( 'engine', 132, 148 );
			S.bananas( [ 1.9, 0, 13 ], [ 1.9, 0, 23 ], 3 ); S.bananas( [ - 1.9, 0, 13 ], [ - 1.9, 0, 23 ], 3 ); for ( const [ x, z ] of [ [ 1.6, 34.4 ], [ - 1.9, 38 ], [ 1.6, 41.4 ] ] ) S.banana( x, - 1.6, z ); for ( const [ x, z ] of [ [ 1.7, 53.4 ], [ - 1.7, 57.6 ], [ 1.7, 61.8 ] ] ) S.banana( x, 0, z );
			for ( const [ x, z ] of [ [ 1.1, 69.6 ], [ - 1.2, 72.6 ], [ 0.9, 75.6 ] ] ) S.banana( x, - 1.1, z ); S.bananas( [ 0, 0, 87 ], [ 0, 0, 97 ], 3 ); S.bunch( 0, 0, 113 ); S.ring( 0, 0, 122, 2, 6 );
			// (go: the next arm isn't there before I am)
			const go = ( z, t ) => ( T ) => next( T, z ).t > t, side = ( z, x = 1.9 ) => ( T ) => [ - next( T, z - 2 ).s * x, z ], ahead = ( k, z, t ) => ( { at: ( T ) => [ X( T + t, k ) > 0 ? - 2.2 : 2.2, z ], v: 6, r: 1 } );
			S.route( [ 0, 5.6, { v: 4, r: 0.8, wait: go( 27, 4.8 ) } ], [ 0, 9, { v: 6 } ], [ 1.9, 13.6, { v: 6 } ], [ 1.9, 22.4, { v: 6 } ], [ 0, 27, { v: 6 } ], [ 1.7, 32.4, { v: 4 } ], [ 1.7, 35, { v: 4 } ], [ - 1.8, 37.6, { v: 4 } ], [ - 0.4, 39.8, { v: 3, r: 0.6 } ], [ 1.7, 41.2, { v: 3, r: 0.7, wait: go( 45, 6 ) } ],
				[ 0.6, 45, { v: 6 } ], [ 1.7, 51, { v: 6 } ], [ 1.7, 54.2, { v: 6, r: 0.9 } ], [ - 1.7, 57.4, { v: 6, r: 0.9 } ], [ 1.7, 61.6, { v: 6, r: 0.9 } ], [ 0.8, 65, { v: 5 } ], [ 0.9, 69.6, { v: 4, r: 0.8 } ], [ - 1, 72.6, { v: 4, r: 0.8 } ], [ 0.6, 75.8, { v: 3, r: 0.7 } ], [ 0, 78.6, { v: 3, r: 0.6, wait: go( 81, 6 ) } ],
				[ 0, 84, { v: 5, r: 0.7 } ], [ 0, 92, { v: 5.5, r: 0.8 } ], [ 0, 100, { v: 5.5, r: 0.9 } ], [ 0, 0, { at: side( 101.8 ), v: 4, r: 0.8, wait: ( T ) => next( T, 114 ).t > 3.6 && abs( X( T + 0.9, 0 ) ) > 1.5 } ], [ 0, 0, ahead( 0, 105.6, 0.2 ) ], [ 0, 0, ahead( 1, 110.6, 0.2 ) ], [ 0, 113.8, { v: 6 } ], [ 0, 118, { v: 6 } ], [ 0, 133 ] );

		} },
		{ name: 'Minefield', make( S ) {

			pad( S );
			S.box( 0, 0, 20.5, 14, 34 );
			// (rows across, a way through each; one touched takes its row with it)
			const gaps = [ 4, - 3.6, 2.6, - 4, 3 ], Z = ( k ) => 9 + k * 5.6;
			gaps.forEach( ( g, k ) => { for ( let x = - 6; x <= 6; x += 2 ) if ( abs( x - g ) > 2.1 ) S.mine( x, 0, Z( k ) ); } );
			S.path( [ [ 0, 0, 37.4 ], [ 0, 0, 44 ] ], { w: 4 } );
			end( S, 0, 0, 48 );
			gaps.forEach( ( g, k ) => S.banana( g, 0, Z( k ) ) );
			S.bananas( [ - 5.6, 0, 11.8 ], [ - 5.6, 0, 11.8 ], 1 ); S.bananas( [ 5.6, 0, 17.4 ], [ 5.6, 0, 17.4 ], 1 ); S.bunch( - 5.4, 0, 23 );
			S.route( ...gaps.flatMap( ( g, k ) => [ [ g, Z( k ) - 2.6, { v: 4, r: 0.6 } ], [ g, Z( k ) + 1.2, { v: 4, r: 0.6 } ] ] ), [ 0, 37, { v: 4, r: 0.8 } ], [ 0, 52 ] );

		} },
		{ name: 'Powder Trail', make( S ) {

			pad( S, 0, 7, 0 );
			// (down a winding ledge with nothing at its edges, a mine on the inside of every bend)
			const way = [ [ 0, 7, 3.5 ], [ 0, 6.6, 9 ], [ - 8, 5.6, 16 ], [ - 9, 5, 23 ], [ 0, 4, 29 ], [ 8, 3, 35 ], [ 9, 2.4, 42 ], [ 0, 1.2, 48 ], [ - 2, 0.5, 54 ], [ 0, 0, 60 ], [ 0, 0, 64 ] ];
			S.path( way, { w: 5.4 } );
			end( S, 0, 0, 68 );
			// (at( f, u ): f of the way along, u m to the left of the middle)
			const line = smoothLine( way ), at = ( f, u ) => { const i = min( line.length - 2, floor( f * ( line.length - 1 ) ) ), p = line[ i ], q = line[ i + 1 ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ); return [ p[ 0 ] + ( q[ 2 ] - p[ 2 ] ) / l * u, p[ 1 ], p[ 2 ] - ( q[ 0 ] - p[ 0 ] ) / l * u ]; };
			const side = ( k ) => ( k % 2 ? 1 : - 1 ), F = ( k ) => 0.1 + k * 0.088;
			for ( let k = 0; k < 10; k ++ ) { S.mine( ...at( F( k ), 1.5 * side( k ) ) ); if ( k % 2 ) S.banana( ...at( F( k ), - 1.7 * side( k ) ) ); }
			S.bunch( 0, 0, 62.6 );
			S.route( [ 0, 4, { v: 4, r: 0.8 } ], ...Array.from( { length: 10 }, ( _, k ) => { const [ x, , z ] = at( F( k ), - 1.2 * side( k ) ); return [ x, z, { v: 4, r: 0.7 } ]; } ), [ 0, 61, { v: 4 } ], [ 0, 72 ] );

		} },
		{ name: 'Short Fuse', make( S ) {

			pad( S );
			// (mines on patrol, a turning floor with some on it, then a row that slides both ways)
			S.box( 0, 0, 15, 10, 23 );
			const go = ( w, o, a = 4 ) => ( T ) => ( { x: a * sin( T * w + o ) } );
			for ( const [ z, w, o ] of [ [ 9, 1.05, 0 ], [ 15, - 1.2, 1 ], [ 21, 1.35, 2 ] ] ) S.moving( 0, 0, z, go( w, o ) ).mine( 0, 0, 0 );
			const wheel = S.moving( 0, 0, 33, ( T ) => ( { yaw: T * 0.45 } ) ).disc( 0, 0, 0, 6.2 );
			for ( let k = 0; k < 4; k ++ ) wheel.mine( sin( k * PI / 2 ) * 4.4, 0, cos( k * PI / 2 ) * 4.4 );
			S.box( 0, 0, 47, 8, 15 );
			S.moving( 0, 0, 44, go( 1.1, 0, 2.6 ) ).mine( - 1.1, 0, 0 ); S.moving( 0, 0, 50, go( - 1.3, 1, 2.6 ) ).mine( 1.1, 0, 0 );
			S.path( [ [ 0, 0, 54.4 ], [ 0, 0, 59 ] ], { w: 4 } );
			end( S, 0, 0, 63 );
			S.bananas( [ - 3.6, 0, 12 ], [ 3.6, 0, 12 ], 3 ); S.bananas( [ 3.6, 0, 18 ], [ - 3.6, 0, 18 ], 3 ); S.bananas( [ 0, 0, 47 ], [ 0, 0, 57 ], 2 ); S.bunch( 0, 0, 33 );
			S.route( [ 0, 6.2, { v: 5, r: 0.7, safe: 6 } ], [ 0, 12, { v: 5, r: 0.7, safe: 6 } ], [ 0, 18, { v: 5, r: 0.7, safe: 6 } ], [ 0, 24.8, { v: 5, r: 0.7, safe: 7 } ], [ 0, 33, { v: 5, r: 0.9, safe: 7 } ], [ 0, 41, { v: 5, r: 0.7, safe: 6 } ], [ 0, 47, { v: 5, r: 0.7, safe: 6 } ], [ 0, 54, { v: 5 } ], [ 0, 67 ] );

		} }
	] },
	{ name: 'Snowy Peaks', level: 'Hard', theme: 'peaks', stages: [
		{ name: 'Loop-de-Luge', limit: 75, make( S ) {

			// (an ice run in three loops, each one bigger, the last off a drop; a bend between them, leaning in)
			const ice = { kind: KIND.ice, rail: 2 };
			pad( S, 0, 9, 0 );
			S.path( [ [ 0, 9, 3.5, 6 ], [ 0, 9, 9, 4.4 ], [ 0, 9, 22, 3.6 ] ], ice );
			S.boost( 0, 9, 14 ); S.loop( 0, 9, 22, 0, { bananas: 5, ice: true } );
			S.path( [ [ 4.6, 9, 22, 4.4 ], [ 4.6, 8.8, 32, 4.6 ], [ 4.6, 6, 46, 4.4 ], [ 4.6, 6, 62, 3.6 ] ], ice );
			S.boost( 4.6, 6, 54, { v: 24 } ); S.loop( 4.6, 6, 62, 0, { r: 5, shift: - 4.8, bananas: 7, ice: true } );
			S.path( [ [ - 0.2, 6, 62, 4.4 ], [ - 0.2, 5.8, 72, 4.6 ], [ - 0.2, 0, 92, 4.4 ], [ - 0.2, 0, 112, 3.6 ] ], ice );
			S.boost( - 0.2, 0, 103, { v: 26 } ); S.loop( - 0.2, 0, 112, 0, { r: 6, shift: 5, bananas: 9, ice: true } );
			S.path( [ [ 4.8, 0, 112, 5 ], [ 4.8, 0, 122, 5 ], [ 4.8, 1.2, 134, 5 ], [ 4.8, 1.2, 150, 5 ] ], { rail: 2 } );
			end( S, 4.8, 1.2, 154, 0, 8 );
			S.bananas( [ 0, 9, 6 ], [ 0, 9, 11 ], 2 ); S.bananas( [ 4.6, 6, 48 ], [ 4.6, 6, 51 ], 2 ); S.bananas( [ 4.8, 1.2, 137 ], [ 4.8, 1.2, 147 ], 3 ); S.bunch( - 0.2, 0, 97 );
			S.route( [ 0, 20, past( 16, 10 ) ], [ 2, 30, round( 22, 3 ) ], [ 4.6, 60, past( 56, 18 ) ], [ 2.4, 72, { v: 22, on: ( b ) => b.z > 65 && b.x < 1.5 } ], [ - 0.2, 110, past( 105, 20 ) ], [ 2.4, 122, { v: 24, on: ( b ) => b.z > 115 && b.x > 3.2 } ], [ 4.8, 140, { v: 14, r: 3 } ], [ 4.8, 159, { v: 10 } ] );

		} },
		{ name: 'Knife Edge', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.4, 4 ], [ 0, 0, 6, 1.8 ], [ 2.5, 0, 13, 1.5 ], [ - 2, 0, 21, 1.5 ], [ 2, 0, 29, 1.4 ], [ 0, 0, 36, 1.6 ], [ 0, 0, 38, 4 ] ] );
			end( S, 0, 0, 42 );
			for ( const [ x, z ] of [ [ 2.5, 13 ], [ - 2, 21 ], [ 2, 29 ] ] ) S.banana( x, 0, z );
			S.bunch( 0, 0, 36 );
			const line = [ [ 0, 6 ], [ 1.4, 9.5 ], [ 2.5, 13 ], [ 0.5, 17 ], [ - 2, 21 ], [ 0, 25 ], [ 2, 29 ], [ 1, 32.6 ], [ 0, 36 ] ];
			S.route( ...line.map( ( [ x, z ] ) => [ x, z, { v: 2.6, r: 0.6 } ] ), [ 0, 46 ] );

		} },
		{ name: 'Sliding Doors', limit: 75, make( S ) {

			pad( S );
			// (walls across, 7 m apart, each with a gap 2.6 m wide that slides from side to side; between them ice, with holes: one in the
			// middle, so go through while the gap's at a side; or one at each side, so through the middle)
			const N = 5, Z = ( k ) => 10 + k * 7, L = 44.5, mid = ( k ) => k % 2 === 1, holes = [];
			for ( let k = 0; k < N; k ++ ) holes.push( ...( mid( k ) ? [ { x: 0, z: Z( k ) + 3, r: 1.2 } ] : [ - 2.6, 2.6 ].map( ( x ) => ( { x, z: Z( k ) + 3, r: 1.1 } ) ) ) );
			S.box( 0, 0, ( 3.5 + L ) / 2, 8, L - 3.5, { kind: KIND.ice, holes } );
			for ( const s of [ - 1, 1 ] ) S.box( s * 4.15, 0.5, ( 3.5 + L ) / 2, 0.3, L - 3.5, { h: 1.3, kind: KIND.rail, side: KIND.rail } );
			const gap = ( k ) => ( T ) => 2.3 * sin( T * 1.1 + k * 1.3 );
			for ( let k = 0; k < N; k ++ ) {

				const D = S.moving( 0, 0, Z( k ), ( T ) => ( { x: gap( k )( T ) } ) );
				D.box( - 4.8, 2, 0, 7, 0.5, { h: 1.9, side: 4 } ); D.box( 4.8, 2, 0, 7, 0.5, { h: 1.9, side: 4 } );
				if ( mid( k ) ) for ( const x of [ - 2.6, 2.6 ] ) S.banana( x, 0, Z( k ) + 3 ); else S.banana( 0, 0, Z( k ) + 3 );

			}
			end( S, 0, 0, L + 4, 0, 8 );
			S.bunch( 3, 0, Z( N - 1 ) + 5.4 );
			// (off from a stand on ice, it's there in about 0.9 s)
			const open = ( k ) => ( T, b ) => Math.hypot( b.vx, b.vz ) < 1 && [ 0.75, 1, 1.25 ].every( ( d ) => abs( gap( k )( T + d ) - ( mid( k ) ? 2 : 0 ) ) < 0.8 );
			S.route( ...[ 0, 1, 2, 3, 4 ].flatMap( ( k ) => { const x = mid( k ) ? 2.2 : 0; return [ [ x, Z( k ) - 1.7, { v: 2.5, r: 0.6, wait: open( k ) } ], [ x, Z( k ) + 3, { v: 4, r: 0.8 } ] ]; } ), [ 0, L, { v: 4 } ], [ 0, L + 8 ] );

		} },
		{ name: 'Half-pipe', make( S ) {

			pad( S, 0, 11, 0 );
			S.path( [ [ 0, 11, 3.4, 5 ], [ 0, 10.6, 7, 4.4 ] ] );
			S.pipe( [ [ 0, 10.2, 6.6 ], [ 0, 9, 12 ], [ 7, 7, 22 ], [ 7, 5.4, 32 ], [ - 5, 3.4, 44 ], [ - 5, 1.6, 56 ], [ 0, 0.4, 66 ], [ 0, 0, 72 ] ], { r: 3.4 } );
			S.path( [ [ 0, - 0.15, 71.5, 4.5 ], [ 0, - 0.15, 77, 4.5 ] ], { rail: 2 } );
			end( S, 0, - 0.15, 81, 0, 8 );
			for ( const [ x, y, z ] of [ [ 3, 8.4, 16 ], [ 7.4, 6.2, 27 ], [ 1, 4.4, 38 ], [ - 5.6, 2.6, 49 ], [ - 3, 0.9, 61 ] ] ) S.banana( x, y, z );
			S.bunch( 0, 0, 69 );
			S.route( [ 0, 7, { v: 4 } ], [ 0, 12, { v: 6 } ], [ 3.4, 17, { v: 6 } ], [ 7, 22, { v: 6 } ], [ 7.6, 27, { v: 6 } ], [ 7, 32, { v: 6 } ], [ 1, 38, { v: 6 } ], [ - 5, 44, { v: 6 } ], [ - 6, 50, { v: 6 } ], [ - 5, 56, { v: 6 } ], [ 0, 66, { v: 6 } ], [ 0, 74, { v: 6 } ], [ 0, 85, { v: 6 } ] );

		} },
		{ name: 'Propellers', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 4 } );
			// (long blades that turn: ride one half-way round to the next island)
			// (the end of the blade nearest her: where to sit while it comes round)
			const ride = ( z, w ) => ( T, b ) => { const s = sin( T * w ) * 6.4, c = cos( T * w ) * 6.4; return Math.hypot( b.x - s, b.z - z - c ) < Math.hypot( b.x + s, b.z - z + c ) ? [ s, z + c ] : [ - s, z - c ]; };
			S.moving( 0, 0, 15.5, ( T ) => ( { yaw: T * 0.6 } ) ).box( 0, 0, 0, 3.2, 16.4 );
			S.box( 0, 0, 26.4, 5, 5 );
			S.moving( 0, 0, 37.3, ( T ) => ( { yaw: - T * 0.6 } ) ).box( 0, 0, 0, 3.2, 16.4 );
			S.path( [ [ 0, 0, 45.8 ], [ 0, 0, 50 ] ], { w: 5 } );
			end( S, 0, 0, 54 );
			S.bananas( [ 0, 0, 10 ], [ 0, 0, 21 ], 5 ); S.bananas( [ 0, 0, 32 ], [ 0, 0, 43 ], 5 ); S.bunch( 1.6, 0, 26.4 );
			// (lined up: a blade along z — go straight over it)
			const on = ( T ) => { const a = ( ( ( T + 0.4 ) * 0.6 ) % PI + PI ) % PI; return a < 0.1 || a > PI - 0.1; };
			S.route( [ 0, 6, { v: 4, r: 0.7, wait: on } ], [ 0, 0, { v: 6, r: 1.5, at: ride( 15.5, 0.6 ), wait: ( T, b ) => b.z > 20.5 && abs( b.x ) < 2.6 } ], [ 0, 26, { v: 5, r: 1 } ], [ 0, 28, { v: 3, r: 0.7, wait: on } ], [ 0, 0, { v: 6, r: 1.5, at: ride( 37.3, - 0.6 ), wait: ( T, b ) => b.z > 42.3 && abs( b.x ) < 2.6 } ], [ 0, 48, { v: 5 } ], [ 0, 58 ] );

		} },
		{ name: 'Rocking Tables', make( S ) {

			pad( S );
			const H = [ [], [ 0 ], [ - 2.2, 2.2 ], [ 0 ] ]; // (holes in the tables: how far across)
			for ( let k = 0; k < 4; k ++ ) {

				S.moving( 0, 0, 7.7 + k * 9.4, ( T ) => ( { roll: 0.24 * sin( T * 1.2 + k * 1.6 ) } ) ).box( 0, 0, 0, 7, 8, { holes: H[ k ].map( ( x ) => ( { x, z: 0, r: 1.1 } ) ) } );
				S.box( 0, 0, 12.4 + k * 9.4, 3, 1.4 );
				S.bananas( [ - 2, 0, 7.7 + k * 9.4 + ( k === 2 ? 2.4 : 0 ) ], [ 2, 0, 7.7 + k * 9.4 + ( k === 2 ? 2.4 : 0 ) ], 2 );

			}
			S.path( [ [ 0, 0, 41.2 ], [ 0, 0, 46 ] ], { w: 3 } );
			end( S, 0, 0, 50 );
			S.bunch( 0, 0, 38.6 );
			S.route( ...[ 0, 1, 2, 3 ].flatMap( ( k ) => [ ...( k % 2 ? [ [ 1.4, 5 + k * 9.4, { v: 3, r: 0.7 } ], [ 2, 7.7 + k * 9.4, { v: 3, r: 0.7 } ], [ 1.2, 10 + k * 9.4, { v: 3, r: 0.7 } ] ] : [ [ 0, 6 + k * 9.4, { v: 5 } ] ] ), [ 0, 12.4 + k * 9.4, { v: 5, r: 0.9 } ] ] ), [ 0, 45, { v: 5 } ], [ 0, 54 ] );

		} },
		{ name: 'Skating Rink', make( S ) {

			const ice = { kind: KIND.ice };
			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 5 } );
			S.disc( 0, 0, 19, 12.4, { ...ice, holes: [ [ 0, 19, 1.5 ], [ - 5.2, 14, 1.2 ], [ 5.2, 14, 1.2 ], [ - 4.9, 24.6, 1.2 ], [ 4.9, 24.6, 1.2 ] ].map( ( [ x, z, r ] ) => ( { x, z, r } ) ) } );
			for ( const [ x, z ] of [ [ 0, 14 ], [ - 5, 20 ], [ 5, 20 ], [ 0, 25 ] ] ) S.bumper( x, 0, z, 0.9 );
			S.path( [ [ 0, 0, 31 ], [ 0, 0, 37 ], [ 5, 0, 44 ], [ 5, 0, 52 ] ], { w: 4.4, rail: 2, ...ice } );
			end( S, 5, 0, 56 );
			S.ring( 0, 0, 19, 9, 10 ); S.bunch( 0, 0, 22.2 ); S.bananas( [ 2.4, 0, 40.4 ], [ 5, 0, 50 ], 3 );
			S.route( [ 0, 6, { v: 3 } ], [ 2.6, 11, { v: 3 } ], [ 2.7, 15.6, { v: 3, r: 0.8 } ], [ 2.7, 20.4, { v: 3, r: 0.8 } ], [ 2.4, 25, { v: 3, r: 0.8 } ], [ 0.6, 30, { v: 3, r: 1 } ], [ 0, 36, { v: 4 } ], [ 3, 41, { v: 4 } ], [ 5, 46, { v: 4 } ], [ 5, 60 ] );

		} },
		{ name: 'Black Ice', make( S ) {

			const ice = { kind: KIND.ice };
			pad( S, 0, 7, 0 );
			// (a run down the ice, leaning into its bends; a strip with no rail and holes to wind between; a last slide with a gap to clear)
			S.path( [ [ 0, 7, 3.5, 5, 0 ], [ 0, 6.7, 9, 5, 0 ], [ 6, 5.6, 17, 5, - 0.08 ], [ 5, 4.7, 26, 5, 0.08 ], [ - 5, 3.8, 33, 5, 0.08 ], [ - 6, 3.2, 41, 5, - 0.05 ], [ - 6, 3.2, 45, 5, 0 ] ], { rail: 2, ...ice } );
			S.box( - 6, 3.2, 54, 6, 18, { ...ice, holes: [ [ - 5, 48.5 ], [ - 7, 54 ], [ - 5, 59.5 ] ].map( ( [ x, z ] ) => ( { x, z, r: 1.35 } ) ) } );
			S.disc( - 6, 3.2, 66.6, 4 );
			S.path( [ [ - 6, 3.2, 70.3 ], [ - 6, 2.4, 74 ], [ - 6, 0.6, 79 ], [ - 6, 0.7, 82 ] ], { w: 4, rail: 2, ...ice } );
			end( S, - 6, - 0.6, 90, 0, 9 );
			S.bananas( [ 0, 6.9, 6 ], [ 0, 6.6, 9 ], 2 ); S.banana( 6, 5.6, 17 ); S.banana( 0.4, 4.2, 30 ); for ( const [ x, z ] of [ [ - 7.6, 48.5 ], [ - 6, 51.2 ], [ - 4.4, 54 ], [ - 6, 56.8 ], [ - 7.6, 59.5 ] ] ) S.banana( x, 3.2, z ); S.bunch( - 3.4, 3.2, 66.6 );
			S.route( [ 0, 9, { v: 5 } ], [ 3, 13, { v: 5 } ], [ 5.8, 17, { v: 5 } ], [ 6.4, 21.5, { v: 5 } ], [ 5, 26, { v: 4 } ], [ 0.2, 30, { v: 4 } ], [ - 4.6, 33, { v: 4 } ], [ - 6.4, 37.5, { v: 4 } ], [ - 6.3, 44, { v: 3, r: 0.8 } ], [ - 7.5, 48.5, { v: 2.6, r: 0.7 } ], [ - 4.5, 54, { v: 2.6, r: 0.7 } ], [ - 7.5, 59.5, { v: 2.6, r: 0.7 } ], [ - 6, 64, { v: 3, r: 0.9 } ], [ - 6, 69, { v: 5, r: 0.9 } ], [ - 6, 81, { v: 11 } ], [ - 6, 88, { v: 7, r: 2 } ], [ - 6, 95 ] );

		} },
		{ name: 'The Summit', limit: 120, make( S ) {

			const ice = { kind: KIND.ice }, hole = ( [ x, z, r = 1.45 ] ) => ( { x, z, r } );
			pad( S );
			// up the side of a mountain of a stage: a climb, ice with holes to wind between, a lift, a rink of bumpers and holes, a narrow way, and the ice again, up there
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0.2, 7 ], [ 6, 1.4, 16 ], [ 6, 2.6, 24 ], [ 6, 2.6, 26 ] ], { w: 4, rail: 1 } );
			S.box( 6, 2.6, 34, 7, 16, { ...ice, holes: [ [ 7.1, 29.5 ], [ 4.9, 34.8 ] ].map( hole ) } );
			S.moving( 6, 2.6, 45.2, ( T ) => ( { y: 6 * shuttle( T, 3, 2 ) } ) ).box( 0, 0, 0, 5, 6 );
			S.path( [ [ 6, 2.6, 41.9 ], [ 6, 2.6, 42.1 ] ], { w: 5 } );
			S.path( [ [ 6, 8.6, 48.4 ], [ 6, 8.6, 52 ] ], { w: 4 } );
			const at = ( deg, r = 4.8 ) => [ 6 + r * sin( deg * PI / 180 ), 60.4 + r * cos( deg * PI / 180 ) ];
			S.disc( 6, 8.6, 60.4, 9, { ...ice, holes: [ 30, 150, 270 ].map( ( a ) => hole( [ ...at( a ), 1.3 ] ) ) } );
			for ( const a of [ 90, 210, 330 ] ) { const [ x, z ] = at( a ); S.bumper( x, 8.6, z, 0.8 ); }
			S.path( [ [ 14.6, 8.6, 60.4 ], [ 20, 8.6, 60.4 ], [ 26, 9.2, 64.4 ], [ 28, 9.8, 72.4 ], [ 28, 9.8, 75 ] ], { w: 2.4 } );
			S.box( 28, 9.8, 86, 7, 22, { ...ice, holes: [ [ 29.1, 79 ], [ 26.9, 84.5 ], [ 29.1, 90 ] ].map( hole ) } );
			end( S, 28, 9.8, 101 );
			S.bananas( [ 6, 1.6, 17 ], [ 6, 2.6, 24 ], 4 ); S.banana( 4.2, 2.6, 29.5 ); S.banana( 7.8, 2.6, 34.8 ); S.ring( 6, 8.6, 60.4, 7.6, 8 ); S.bunch( 6, 8.6, 60.4 );
			for ( const [ x, z ] of [ [ 26.2, 79 ], [ 29.8, 84.5 ], [ 26.2, 90 ] ] ) S.banana( x, 9.8, z );
			const ice1 = { v: 2.6, r: 0.7 };
			S.route( [ 0, 7 ], [ 3.4, 12 ], [ 6, 17 ], [ 5.8, 25, { v: 3, r: 0.8 } ], [ 4.3, 29.5, ice1 ], [ 7.7, 34.8, ice1 ], [ 6, 39.4, { v: 2.5, r: 0.7, wait: ( T ) => ( T % 10 ) < 0.6 } ], [ 6, 45.2, { v: 5, r: 0.8, wait: ( T, b ) => b.y > 9 } ], [ 6, 51.4, { v: 3, r: 0.8 } ], ...[ 172, 150, 125, 105, 90 ].map( ( a ) => [ ...at( a, 7.3 ), { v: 2.4, r: 0.7 } ] ), [ 15.4, 60.4, { v: 2.4, r: 0.5 } ], [ 19, 60.4, { v: 3, r: 0.8 } ], [ 23.4, 62, { v: 3, r: 0.8 } ], [ 26, 64.4, { v: 3, r: 0.8 } ], [ 27.6, 68.4, { v: 3, r: 0.8 } ], [ 28, 72.4, { v: 3, r: 0.6 } ], [ 27.6, 75, { v: 2.6, r: 0.6 } ], [ 26.3, 79, ice1 ], [ 29.7, 84.5, ice1 ], [ 26.3, 90, ice1 ], [ 28, 96, { v: 4 } ], [ 28, 105 ] );

		} }
	] },
	{ name: 'Jungle', level: 'Twisty', theme: 'jungle', stages: [
		{ name: 'Vine Walk', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5, 4.4, 0 ], [ 0, 0.2, 8, 4.4, 0 ], [ 7, 1.6, 15, 4.4, - 0.3 ], [ 8, 0.4, 24, 4.4, 0.32 ], [ - 2, 2, 31, 4.4, 0.36 ], [ - 9, 0.4, 38, 4.4, - 0.3 ], [ - 4, 1.6, 47, 4.4, - 0.34 ], [ 4, 0.2, 54, 4.4, 0.1 ], [ 4, 0, 60, 4.4, 0 ] ], { rail: 2 } );
			end( S, 4, 0, 64 );
			for ( const [ x, y, z ] of [ [ 3.4, 0.9, 11.4 ], [ 8, 1.1, 19.6 ], [ 3.4, 1.2, 28 ], [ - 6, 1.2, 34.6 ], [ - 7.4, 0.9, 42.6 ], [ 0.4, 0.9, 50.8 ] ] ) S.banana( x, y, z );
			S.bunch( - 2, 2, 31 );
			S.route( [ 0, 7 ], [ 3.4, 11.2, { v: 5 } ], [ 7, 15, { v: 5 } ], [ 8.6, 19.6, { v: 5 } ], [ 7.6, 24, { v: 5 } ], [ 3.4, 27.8, { v: 5 } ], [ - 2, 31, { v: 5 } ], [ - 6.6, 34.4, { v: 5 } ], [ - 9, 38, { v: 5 } ], [ - 7.6, 42.6, { v: 5 } ], [ - 4, 47, { v: 5 } ], [ 0.4, 50.8, { v: 5 } ], [ 4, 55, { v: 5 } ], [ 4, 68 ] );

		} },
		{ name: 'Snake Bridge', make( S ) {

			pad( S );
			// (planks that ripple: each up and down a little after the one before, tipped to meet the next)
			const D = 1.3, wave = ( z0, n, h, w, side ) => { for ( let k = 0; k < n; k ++ ) { const ph = k * 0.52; S.moving( 0, 0, z0 + ( k + 0.5 ) * D, ( T ) => ( { x: side * sin( T * 0.9 + ph * 0.6 ), y: h * ( sin( T * w - ph ) - 1 ), pitch: Math.atan( h * 0.52 / D * cos( T * w - ph ) ) } ) ).box( 0, 0, 0, 4.2, D * 1.03, { h: 0.3 } ); } };
			wave( 3.6, 14, 0.75, 1.5, 0 );
			S.box( 0, - 0.75, 25.2, 7, 6 );
			wave( 28.3, 15, 0.6, 1.8, 1 );
			end( S, 0, - 0.6, 52, 0, 8 );
			for ( const k of [ 2, 6, 10 ] ) S.banana( 0, 0, 3.6 + k * D );
			for ( const k of [ 3, 7, 11 ] ) S.banana( 0, 0, 28.3 + k * D );
			S.bunch( 2.4, - 0.75, 25.2 );
			S.route( [ 0, 12, { v: 5 } ], [ 0, 25, { v: 5 } ], ...[ 1, 3, 5, 7, 9, 11, 13 ].map( ( k ) => [ 0, 0, { v: 5, r: 0.9, at: ( T ) => [ 0.7 * sin( T * 0.9 + k * 0.312 ), 28.3 + ( k + 0.5 ) * D ] } ] ), [ 0, 50, { v: 5 } ], [ 0, 57 ] );

		} },
		{ name: 'Hollow Logs', make( S ) {

			const log = { arc: 2.05, r: 1.9, kind: KIND.moving };
			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 9 ] ], { w: 3.4 } );
			S.disc( 0, 0, 14.6, 6 );
			// (left: a clearing full of bananas, and back; straight on: the way. Through a log, a ring, another log)
			S.warp( - 4.4, 0, 14.6, - PI / 2, - 22, 4, 14, 0 );
			S.disc( - 22, 4, 18, 5.5 ); S.ring( - 22, 4, 18, 3.4, 6 ); S.bunch( - 22, 4, 18 ); S.warp( - 22, 4, 22.4, 0, 3.6, 0, 12.4, 0 );
			S.pipe( [ [ 0, - 0.05, 20.2 ], [ 0, - 0.4, 24 ], [ 5, - 1.6, 32 ], [ 5, - 2, 40 ], [ 5, - 2, 43 ] ], log );
			S.disc( 5, - 2.05, 46.4, 3.8 );
			S.warp( 5, - 2.05, 48.8, 0, 14, 9, 22, 0 );
			S.disc( 14, 9, 23.4, 3.8 );
			S.pipe( [ [ 14, 8.95, 26.8 ], [ 14, 8, 32 ], [ 9, 5.4, 41 ], [ 14, 3, 51 ], [ 14, 1.6, 58 ], [ 14, 1.4, 62 ] ], log );
			end( S, 14, 1.35, 65.8 );
			for ( const [ x, y, z ] of [ [ 0, - 0.4, 24 ], [ 5, - 1.6, 32 ], [ 5, - 2, 40 ], [ 14, 8, 32 ], [ 9, 5.4, 41 ], [ 14, 3, 51 ] ] ) S.banana( x, y, z );
			S.route( [ 0, 9 ], [ 0, 19, { v: 5 } ], [ 0, 24, { v: 6 } ], [ 2.6, 28, { v: 6 } ], [ 5, 32, { v: 6 } ], [ 5.4, 36, { v: 6 } ], [ 5, 42, { v: 6 } ], [ 5, 48.8, { v: 5, r: 0.5, on: ( b ) => b.y > 5 } ], [ 14, 26, { v: 5 } ], [ 14, 32, { v: 6 } ], [ 11.2, 36.6, { v: 6 } ], [ 9, 41, { v: 6 } ], [ 11.4, 46, { v: 6 } ], [ 14, 51, { v: 6 } ], [ 14.2, 56, { v: 6 } ], [ 14, 62 ], [ 14, 70 ] );

		} },
		{ name: 'Temple Gates', make( S ) {

			pad( S );
			S.box( 0, 0, 25.5, 9, 44 );
			// (walls with doorways cut in them, and logs that swing across between)
			const gate = ( z, x ) => S.wall( 0, 0, z, 9, 1, 4.4, 0, x.map( ( q ) => ( { x: q, y: 0, z, arch: 2.3, h: 2.9 } ) ) );
			gate( 9, [ 0 ] ); gate( 21, [ - 2.8, 2.8 ] ); gate( 33, [ 0 ] ); gate( 43, [ - 2.6 ] );
			const swing = ( z, w, o ) => { const L = S.moving( 0, 7, z, ( T ) => ( { roll: 0.75 * sin( T * w + o ) } ) ); L.box( 0, 0, 0, 0.22, 0.22, { h: 5 } ); L.box( 0, - 4.9, 0, 2, 1.3, { h: 1.7, side: KIND.moving } ); };
			swing( 15, 1.7, 0 ); swing( 27, 1.9, 1 ); swing( 38, 2.1, 2 );
			end( S, 0, 0, 51.4 );
			for ( const [ x, z ] of [ [ 0, 9 ], [ - 2.8, 21 ], [ 2.8, 21 ], [ 0, 33 ], [ - 2.6, 43 ] ] ) S.banana( x, 0, z );
			S.bunch( 3.6, 0, 45.4 );
			const past = ( w, o ) => ( T ) => { const a = sin( ( T + 0.6 ) * w + o ), v = cos( ( T + 0.6 ) * w + o ); return a > 0.75 && v < 0.6 && v > - 0.35; };
			S.route( [ 0, 12, { v: 5, r: 0.6 } ], [ - 1.4, 13, { v: 4, r: 0.6, wait: past( 1.7, 0 ) } ], [ - 2.8, 17.6, { v: 7 } ], [ - 2.8, 25, { v: 5, r: 0.7, wait: past( 1.9, 1 ) } ], [ - 2, 29.4, { v: 7 } ], [ 0, 31.4, { v: 4, r: 0.6 } ], [ 0, 34.6, { v: 4, r: 0.7 } ], [ - 1.6, 36, { v: 4, r: 0.6, wait: past( 2.1, 2 ) } ], [ - 2.6, 40.6, { v: 7, r: 0.8 } ], [ - 2.6, 45, { v: 5 } ], [ 0, 49 ], [ 0, 56 ] );

		} },
		{ name: 'Twister', make( S ) {

			// (round and down a spiral that tightens, then a ribbon that rolls from side to side)
			const pts = [ [ 0, 9, 3.5, 4.4, 0 ], [ 0, 8.9, 6, 4.4, 0 ] ], r = [];
			for ( let k = 0; k <= 16; k ++ ) { const a = k / 16 * PI * 3, q = 11 - 6 * k / 16; pts.push( [ 11 - q * cos( a ), 8.7 - 5.7 * k / 16, 9 + q * sin( a ), 4, 0.24 ] ); }
			const e = pts.at( - 1 );
			pts.push( [ e[ 0 ], 2.5, 4, 4, 0.1 ], [ e[ 0 ], 2, - 2, 4, 0 ] );
			pad( S, 0, 9, 0 );
			S.path( pts, { rail: 2 } );
			const X = e[ 0 ], rb = [ [ X, 2, - 2, 4, 0 ] ];
			for ( let k = 1; k <= 8; k ++ ) rb.push( [ X + 2.6 * sin( k * 1.57 ), 2 - 0.25 * k, - 2 - k * 5, 4.4, k < 8 ? 0.38 * sin( k * 1.57 ) : 0 ] );
			S.path( rb, { rail: 2 } );
			const z = - 2 - 40;
			S.box( X, 0, z - 4, 7, 8 ); S.goal( X, 0, z - 4, PI );
			for ( let k = 2; k < 16; k += 2 ) S.banana( ...pts[ k + 2 ].slice( 0, 3 ) );
			for ( const k of [ 2, 4, 6 ] ) S.banana( ...rb[ k ].slice( 0, 3 ) );
			S.bunch( X, 2, - 1 );
			for ( let k = 1; k <= 16; k ++ ) r.push( [ pts[ k + 2 ][ 0 ], pts[ k + 2 ][ 2 ], { v: 5, r: 1.5 } ] );
			S.route( [ 0, 7, { v: 5 } ], ...r, [ X, 3, { v: 5 } ], ...rb.slice( 0, 8 ).map( ( p ) => [ p[ 0 ], p[ 2 ], { v: 5, r: 1.4 } ] ), [ X, z + 1, { v: 5 } ], [ X, z - 9 ] );

		} },
		{ name: 'The Great Tree', limit: 100, make( S ) {

			pad( S );
			// (a trunk to wind up round, then leaves that throw you from one to the next)
			const C = [ 0, 17 ], pts = [ [ 0, 0, 3.5, 4, 0 ] ], r = [], N = 20;
			S.disc( C[ 0 ], 13, C[ 1 ], 4.2, { h: 22, kind: KIND.stem, side: KIND.stem } );
			for ( let k = 0; k <= N; k ++ ) { const a = PI - k / N * PI * 3; pts.push( [ C[ 0 ] + sin( a ) * 8.4, 0.2 + 9.4 * k / N, C[ 1 ] + cos( a ) * 8.4, 3.8, 0.12 ] ); r.push( [ C[ 0 ] + sin( a ) * 8.2, C[ 1 ] + cos( a ) * 8.2, { v: 5.5, r: 1.6 } ] ); }
			S.path( pts, { rail: 2 } );
			const T0 = pts.at( - 1 );
			S.box( T0[ 0 ] - 4.5, 9.6, 27.6, 9, 9.6 );
			for ( let k = 3; k < N; k += 3 ) S.banana( ...pts[ k + 1 ].slice( 0, 3 ) );
			S.trampoline( - 4, 9, 35.4, 2.4, 14 ); S.trampoline( - 2, 10.6, 43, 2.4, 14 ); S.trampoline( - 4, 12.2, 50.6, 2.4, 14 );
			S.banana( - 4, 11.4, 35.4 ); S.banana( - 2, 13, 43 ); S.banana( - 4, 14.6, 50.6 );
			S.box( - 4, 14, 59.6, 9, 8 ); S.goal( - 4, 14, 60, 0 );
			S.bunch( - 7.6, 9.6, 25 );
			S.route( [ 0, 5 ], ...r, [ - 4, 31, { v: 4 } ], [ - 4, 35.4, { land: 9 } ], [ - 2, 43, { land: 10.6 } ], [ - 4, 50.6, { land: 12.2 } ], [ - 4, 58, { land: 14, r: 1.6 } ], [ - 4, 65 ] );

		} },
		{ name: 'The Lost Temple', limit: 150, make( S ) {

			const route = [], stone = { kind: KIND.wall, side: KIND.wall }, side = ( z0, z1, w = 9, h = 2.4, y = 0 ) => { for ( const s of [ - 1, 1 ] ) S.wall( s * ( w / 2 + 0.35 ), y - 0.5, ( z0 + z1 ) / 2, 0.7, z1 - z0, h + 0.5 ); };
			const arch = ( z, y, w, h, x = 0, a = 3, k = 3.4 ) => S.wall( 0, y - 0.5, z, w, 1, h + 0.5, 0, [ { x, y, z, arch: a, h: k } ] );
			pad( S );
			// ---- the hall of pits: trapdoors over two trenches, holes between
			for ( const [ a, b, holes ] of [ [ 3.5, 10 ], [ 13, 21, [ { x: - 2.7, z: 17, r: 1.25 }, { x: 2.7, z: 17, r: 1.25 } ] ], [ 24, 32, [ { x: 0, z: 27.4, flat: 'monkey', r: 1.5, yaw: PI } ] ] ] ) S.box( 0, 0, ( a + b ) / 2, 9, b - a, { holes } );
			side( 6.5, 31.5 ); arch( 7, 0, 10.4, 5 ); arch( 31, 0, 10.4, 4.6, 0, 3.4, 3.4 );
			const doors = [ 11.5, 22.5 ].map( ( z, j ) => [ 0, 1, 2 ].map( ( k ) => S.trapdoor( ( k - 1 ) * 3, 0, z, 3, 3, { P: 5.1, phase: k * 1.7 + j * 0.8 } ) ) );
			route.push( [ 0, 9, { v: 5, r: 0.7, wait: ( T ) => doors[ 0 ][ 1 ]( T, 1.5 ) } ], [ 0, 15 ], [ 0, 19.8, { v: 5, r: 0.7, wait: ( T ) => doors[ 1 ][ 1 ]( T, 1.6 ) } ], [ 0, 24.6, { r: 0.8 } ], [ - 2.7, 26.6, { v: 5 } ], [ - 2.6, 28.8, { v: 5 } ] );
			for ( const [ x, z ] of [ [ - 3, 11.5 ], [ 3, 11.5 ], [ 0, 17 ], [ - 3, 22.5 ], [ 3, 22.5 ], [ 2.9, 27.4 ], [ - 2.9, 27.4 ] ] ) S.banana( x, 0, z );
			// ---- the chase: down a passage as wide as the boulder that comes after you; nooks in its sides, and at its end a way out to the side
			const z0 = 32, z1 = 67, k = 0.16, tip = Math.atan( k ), Y = ( z ) => - ( z - z0 ) * k, slab = ( x, a, b, w, up, h, o ) => S.box( x + sin( 0 ), Y( ( a + b ) / 2 ) + up, ( a + b ) / 2, w, ( b - a ) / cos( tip ), { h, pitch: tip, ...o } );
			slab( 0, z0, z1, 11, 0, 0.5 );
			for ( const [ s, list ] of [ [ - 1, [ [ 32, 43 ], [ 47, 67 ] ] ], [ 1, [ [ 32, 51 ], [ 55, 60.4 ], [ 65.6, 67 ] ] ] ] ) for ( const [ a, b ] of list ) slab( s * 4.1, a, b, 2.8, 2.6, 2.9, stone );
			for ( const [ s, list ] of [ [ - 1, [ [ 36, 43 ], [ 47, 67 ] ] ], [ 1, [ [ 36, 51 ], [ 55, 60.4 ], [ 65.6, 67 ] ] ] ] ) for ( const [ a, b ] of list ) slab( s * 2.45, a, b, 0.7, 0.9, 1.2, stone ); // (a step along its foot: no squeezing by in the corner)
			slab( - 5.75, 42.6, 47.4, 0.5, 2.6, 2.9, stone ); slab( 5.75, 50.6, 55.4, 0.5, 2.6, 2.9, stone );
			// (it comes out of a gatehouse over the way in, along a ledge, and drops)
			for ( const s of [ - 1, 1 ] ) S.wall( s * 4.95, - 0.5, 23.5, 1.1, 4, 7.5 );
			S.box( 0, 13, 23.5, 11, 4, { h: 6.4, ...stone } ); S.path( [ [ 0, 6.7, 25 ], [ 0, 6.3, 31.5 ] ], { w: 5.8, smooth: false } );
			const chase = S.boulder( [ [ 0, 6.7, 23.6 ], [ 0, 6.4, 30 ], [ 0, 6.1, 32 ], [ 0, 3.4, 34.4 ], [ 0, Y( 36.4 ), 36.4 ], [ 0, Y( 38 ), 38 ], [ 0, Y( 50 ), 50 ], [ 0, Y( z1 ), z1 ] ], { r: 2.55, P: 9, v: 7.4 } );
			const passed = ( T ) => chase.near( T, 0, 43, 1.5 );
			route.push( [ 0, 29, { v: 4, r: 0.8, wait: passed } ], [ 0, 60, { v: 6.4, r: 1.6 } ], [ 1, 63, { v: 5, r: 1 } ], [ 6.6, 63, { v: 5 } ] );
			for ( const z of [ 38, 41, 49, 57 ] ) S.banana( 0, Y( z ), z ); S.banana( - 4.3, Y( 45 ), 45 ); S.bunch( 4.4, Y( 53 ), 53 );
			// ---- the twisting climb, blades swinging over it
			slab( 7.4, 60.4, 65.6, 4, 0, 0.5 );
			const e = Y( 63 ), way = [ [ 9.3, e, 63, 5, tip ], [ 12, e + 0.05, 63, 4.4, 0.1 ], [ 17, e + 0.5, 65.4, 4.2, 0.24 ], [ 20, e + 1.1, 71, 4.2, 0.16 ], [ 19, e + 1.8, 77, 4.2, 0.2 ], [ 14, e + 2.5, 81.6, 4.2, 0.22 ], [ 8, e + 3, 84, 4.2, 0 ], [ 2.6, e + 3.5, 87.4, 4.2, - 0.22 ], [ 0, e + 4, 93, 4.4, - 0.06 ], [ 0, e + 4.1, 97, 6, 0 ] ], line = smoothLine( way );
			S.path( way, { rail: 2 } );
			const near = ( x, z ) => line.reduce( ( a, b, i ) => ( Math.hypot( b[ 0 ] - x, b[ 2 ] - z ) < Math.hypot( line[ a ][ 0 ] - x, line[ a ][ 2 ] - z ) ? i : a ), 0 );
			const blade = ( x, z, w, o ) => {

				const i = near( x, z ), p = line[ i ], a = line[ i - 2 ], b = line[ i + 2 ], yaw = Math.atan2( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), at = ( T ) => 0.95 * sin( T * w + o ), M = S.moving( p[ 0 ], p[ 1 ] + 7, p[ 2 ], ( T ) => ( { roll: at( T ) } ), yaw );
				M.box( 0, 0, 0, 0.24, 0.24, { h: 5.4, kind: KIND.stem, side: KIND.stem } ).box( 0, - 5, 0, 2.2, 0.3, { h: 1, kind: KIND.wall, side: KIND.wall } ).box( 0, - 6, 0, 2.9, 0.22, { h: 0.55, kind: KIND.bumper, side: KIND.bumper } );
				S.box( p[ 0 ], p[ 1 ] + 7.4, p[ 2 ], 6.4, 0.5, { h: 0.5, yaw, kind: KIND.stem, side: KIND.stem } ); for ( const s of [ - 1, 1 ] ) S.box( p[ 0 ] + s * 3 * cos( yaw ), p[ 1 ] + 7, p[ 2 ] - s * 3 * sin( yaw ), 0.45, 0.45, { h: 9, yaw, kind: KIND.stem, side: KIND.stem } );
				const q = line[ i - 5 ]; // (stood 3 m before it: off when it's just gone over)
				return [ q[ 0 ], q[ 2 ], { v: 4, r: 0.8, wait: ( T ) => [ 0.35, 0.5, 0.65, 0.8, 0.95 ].every( ( d ) => abs( at( T + d ) ) > 0.5 ) } ];

			};
			const cuts = [ blade( 20, 71, 1.7, 0 ), blade( 11, 82.8, 1.9, 1 ), blade( 0.4, 91.6, 2.1, 2 ) ], pts = ( i, j ) => line.slice( i, j ).filter( ( _, q ) => q % 5 === 4 ).map( ( p ) => [ p[ 0 ], p[ 2 ], { v: 5, r: 1.1 } ] ), I = cuts.map( ( c ) => near( c[ 0 ], c[ 1 ] ) );
			route.push( ...pts( 3, I[ 0 ] - 2 ), cuts[ 0 ], ...pts( I[ 0 ] + 4, I[ 1 ] - 2 ), cuts[ 1 ], ...pts( I[ 1 ] + 4, I[ 2 ] - 2 ), cuts[ 2 ], ...pts( I[ 2 ] + 4 ) );
			for ( const [ x, z ] of [ [ 13.5, 63.4 ], [ 19, 68 ], [ 20, 74 ], [ 16, 80 ], [ 8, 84 ], [ 1.6, 89 ] ] ) S.banana( ...line[ near( x, z ) ].slice( 0, 3 ) );
			// ---- the hill: two files of boulders come down it, blocks to wait behind at its edges
			const h0 = e + 4.1, a0 = 97, a1 = 127, g = 0.17, lean = Math.atan( g ), H = ( z ) => h0 + max( 0, min( a1, z ) - 101 ) * g, top = H( a1 );
			S.box( 0, h0, 99, 11, 4 ); S.box( 0, H( 114 ), 114, 11, 26 / cos( lean ), { pitch: - lean } ); S.box( 0, top, 131.5, 11, 9 );
			for ( const s of [ - 1, 1 ] ) S.box( s * 5.85, H( 115 ) + 1.6, 115, 0.7, 24 / cos( lean ), { h: 2.1, pitch: - lean, ...stone } );
			const blocks = [ 105.5, 112.5, 119.5 ]; for ( const z of blocks ) for ( const s of [ - 1, 1 ] ) S.wall( s * 4.65, H( z ) - 0.8, z, 1.7, 1.5, 2.8 );
			// (out of two towers, along a ledge over the way in, and down)
			for ( const s of [ - 1, 1 ] ) S.wall( s * 7.6, top - 6, 129.5, 4.2, 4.6, 16 );
			S.box( 0, top + 5, 129.5, 11, 4.4, { h: 0.8, ...stone } ); arch( 131.2, top, 11, 4.2, 0, 3.2, 3.4 );
			const files = [ - 1, 1 ].map( ( s ) => S.boulder( [ [ s * 7.6, top + 5, 129.8 ], [ s * 4, top + 5, 129.8 ], [ s * 2.1, top + 5, 128.6 ], [ s * 1.95, top + 4.6, 126.6 ], [ s * 1.95, H( 123.6 ), 123.6 ], [ s * 1.95, H( 121 ), 121 ], [ s * 1.95, H( 108 ), 108 ], [ s * 2.6, H( 103.4 ), 103.4 ], [ s * 5.6, h0, 100.2 ], [ s * 7, h0, 99.8 ] ], { r: 1.5, P: 5.2, phase: s * 1.3, v: 7 } ) );
			// (round a block: none in that file near it, now or in the next while)
			const clear = ( s, z, need ) => ( T ) => { for ( let d = 0; d <= need; d += 0.1 ) if ( files[ s > 0 ? 1 : 0 ].near( T + d, s * 1.95, z + min( 5, d * 4 ) - 1, 3.6 ) ) return false; return true; };
			route.push( [ 0, 98, { v: 4, r: 0.8, wait: clear( 1, 102.5, 1.7 ) } ], [ 4.6, 103.3, { v: 7, r: 0.6, wait: clear( 1, 104.5, 1.5 ) } ], [ 2.9, 105.6, { v: 7, r: 0.6 } ], [ 4.6, 108, { v: 7, r: 0.7 } ], [ 4.6, 110.3, { v: 5, r: 0.6, wait: clear( 1, 111.5, 1.5 ) } ], [ 2.9, 112.6, { v: 7, r: 0.6 } ], [ 4.6, 115, { v: 7, r: 0.7 } ], [ 4.6, 117.3, { v: 5, r: 0.6, wait: clear( 1, 118.5, 1.5 ) } ], [ 2.9, 119.6, { v: 7, r: 0.6 } ], [ 4.6, 122, { v: 7, r: 0.7 } ], [ 4.6, 125.6, { v: 7, r: 0.7 } ], [ 3.4, 129, { v: 6 } ], [ 0, 129.8, { v: 4, r: 0.8 } ] );
			for ( const z of [ 103, 109, 116, 122.6 ] ) S.banana( z % 2 ? 0 : 0, H( z ), z ); S.bunch( - 4.7, H( 116 ), 116 );
			// ---- crushers, and the goal
			S.box( 0, top, 142.5, 7, 13 ); side( 136, 148, 7, 7, top );
			const slams = [ [ 139, 0 ], [ 144.4, 1.9 ] ].map( ( [ z, p ] ) => S.crusher( 0, top, z, 6.9, 3, { P: 4.4, phase: p } ) );
			route.push( [ 0, 133 ], [ 0, 136.4, { v: 4, r: 0.6, wait: ( T ) => slams[ 0 ]( T, 1.2 ) } ], [ 0, 141.7, { v: 8, r: 0.5, wait: ( T ) => slams[ 1 ]( T, 1.2 ) } ], [ 0, 148, { v: 8 } ], [ 0, 158 ] );
			S.banana( 0, top, 139 ); S.banana( 0, top, 144.4 );
			S.box( 0, top, 153, 9, 8 ); S.goal( 0, top, 153, 0 ); S.banana( - 3, top, 151 ); S.banana( 3, top, 151 );
			S.route( ...route );

		} }
	] },
	{ name: 'Mushroom Hollow', level: 'Bouncy', theme: 'shrooms', stages: [
		{ name: 'Toadstool Hop', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 8.5 ] ], { w: 4.5 } );
			for ( let k = 0; k < 3; k ++ ) { S.mushroom( 0, - 0.2, 12.8 + k * 8, 2.9 ); S.banana( 0, 3, 16.8 + k * 8 ); }
			S.disc( 0, 0, 38, 5.5 ); S.ring( 0, 0, 38, 3.6, 5 ); S.bunch( 0, 0, 38 );
			S.path( [ [ 0, 0, 43.2 ], [ 0, 0, 49 ] ], { w: 4 } );
			end( S, 0, 0, 53 );
			S.route( [ 0, 7, { v: 6 } ], [ 0, 12.8, { land: - 0.2 } ], [ 0, 20.8, { land: - 0.2 } ], [ 0, 28.8, { land: - 0.2 } ], [ 0, 37, { land: 0, r: 2 } ], [ 0, 45 ], [ 0, 58 ] );

		} },
		{ name: 'Up the Stalks', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 4.5 } );
			const at = ( k ) => [ k % 2 ? 1.7 : - 1.7, 0.6 + k * 1.9, 11.6 + k * 7 ];
			for ( let k = 0; k < 5; k ++ ) { const [ x, y, z ] = at( k ); S.mushroom( x, k ? y : - 0.3, z, 3.1, { v: 15, h: 5 + y } ); if ( k ) S.banana( x, y + 2.4, z ); }
			S.disc( 0, 9.6, 48, 6 ); S.bunch( - 3.6, 9.6, 48 );
			S.pipe( [ [ 0, 9.5, 53.4 ], [ 0, 8.8, 57 ], [ - 6, 6, 65 ], [ 0, 3, 74 ], [ 0, 2, 80 ] ], { r: 2.8 } );
			end( S, 0, 1.95, 83.6 );
			S.route( [ - 1, 6, { v: 5 } ], ...[ 0, 1, 2, 3, 4 ].map( ( k ) => [ at( k )[ 0 ], at( k )[ 2 ], { land: k ? at( k )[ 1 ] : - 0.3 } ] ), [ 0, 47, { land: 9.6, r: 2 } ], [ 0, 53, { v: 5 } ], [ - 2.8, 61, { v: 6 } ], [ - 6, 65.4, { v: 6 } ], [ - 3.6, 69.6, { v: 6 } ], [ 0, 74, { v: 6 } ], [ 0, 80 ], [ 0, 88 ] );

		} },
		{ name: 'Drifting Caps', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7.5 ] ], { w: 5 } );
			const X = ( k, T ) => 2.4 * sin( T * 0.7 + k * 1.1 );
			for ( let k = 0; k < 4; k ++ ) { S.moving( 0, - 0.2, 12 + k * 7.8, ( T ) => ( { x: X( k, T ) } ) ).mushroom( 0, 0, 0, 3.1 ); S.banana( 0, 2.2, 12 + k * 7.8 ); }
			S.disc( 0, 0, 45, 5.6 ); S.bunch( 3.6, 0, 45 );
			end( S, 0, 0, 54.4 );
			S.route( [ 0, 6.6, { v: 3, r: 0.8, wait: ( T ) => abs( X( 0, T + 1 ) ) < 1 } ], ...[ 0, 1, 2, 3 ].map( ( k ) => [ 0, 0, { land: - 0.2, at: ( T, b, t = 0 ) => [ X( k, T + t ), 12 + k * 7.8 ] } ] ), [ 0, 44, { land: 0, r: 2 } ], [ 0, 52 ], [ 0, 60 ] );

		} },
		{ name: 'Spore Slide', make( S ) {

			pad( S, 0, 12, 0 );
			S.path( [ [ 0, 12, 3.4, 5 ], [ 0, 11.6, 7, 4 ] ] );
			S.pipe( [ [ 0, 11.2, 6.6 ], [ 0, 10, 12 ], [ 7, 7.6, 21 ], [ 1, 5.4, 31 ], [ - 6, 3.2, 40 ], [ 0, 1.2, 49 ], [ 0, 0.6, 54 ] ], { r: 3 } );
			S.disc( 0, 0.5, 58, 4.6 );
			// (off the end: a big one throws you to a high ledge, a ring brings you down)
			S.mushroom( 0, 0, 66.4, 3.4, { v: 17 } );
			S.box( 0, 5.4, 76, 8, 8 ); S.warp( 0, 5.4, 78, 0, - 14, 0.5, 58, 0 );
			S.path( [ [ - 14, 0.5, 55 ], [ - 14, 0.5, 66 ] ], { w: 4.6, rail: 2 } );
			end( S, - 14, 0.5, 70 );
			for ( const [ x, y, z ] of [ [ 0, 10, 12 ], [ 7, 7.6, 21 ], [ 1, 5.4, 31 ], [ - 6, 3.2, 40 ], [ 0, 1.2, 49 ] ] ) S.banana( x, y, z );
			S.bunch( 0, 6.2, 71 );
			S.route( [ 0, 7, { v: 4 } ], [ 0, 12, { v: 6 } ], [ 4, 16.6, { v: 6 } ], [ 7, 21, { v: 6 } ], [ 5, 26, { v: 6 } ], [ 1, 31, { v: 6 } ], [ - 3.6, 35.6, { v: 6 } ], [ - 6, 40, { v: 6 } ], [ - 3.6, 45, { v: 6 } ], [ 0, 49.6, { v: 6 } ], [ 0, 60.6, { v: 7 } ], [ 0, 66.4, { land: 0 } ], [ 0, 74.4, { land: 5.4, r: 1.6 } ], [ 0, 78, { v: 5, r: 0.4, on: ( b ) => b.x < - 8 } ], [ - 14, 64 ], [ - 14, 75 ] );

		} },
		{ name: 'Puffball Alley', limit: 90, make( S ) {

			pad( S );
			// (they burst one after another, on down the road: go as the one before you has, and the wave goes with you)
			const P = 3.4, V = 7, at = ( x, z, u = 0 ) => { const phase = - z / V + 40 * P; S.puffball( x + u, 0, z, { P, phase } ); return phase; }, wait = ( phase ) => ( T ) => { const u = ( ( T + phase ) / P ) % 1; return u > 0.03 && u < 0.16; };
			S.path( [ [ 0, 0, 3.4 ], [ 0, 0, 42 ] ], { w: 6.6, rail: 2 } );
			S.path( [ [ 0, 0, 42, 6.6 ], [ 0, 0, 48, 6 ], [ 6, 0, 58 ], [ 6, 0, 68 ], [ 6, 0, 78 ], [ 6, 0, 86 ], [ 6, 0, 94.9 ] ], { w: 5.6 } );
			S.route( [ 0, 8 ] );
			for ( const [ z, u ] of [ [ 17, 0 ], [ 27, - 1.4 ], [ 37, 1.4 ] ] ) { const p = at( 0, z, u ), s = u > 0 ? - 1 : 1; S.route( [ s * 1.9, z - 4.9, { v: 5, r: 0.8, wait: wait( p ) } ], [ u + s * 2.35, z, { v: 6 } ], [ s * 1.5, z + 2.5, { v: 6 } ] ); S.banana( u + s * 2.4, 0, z ); }
			S.route( [ 0, 44, { v: 5 } ], [ 3, 53, { v: 5 } ], [ 6, 58.6, { v: 5 } ] );
			for ( const [ z, u ] of [ [ 65, - 1.7 ], [ 74, 1.7 ], [ 83, - 1.7 ], [ 92, 1.7 ] ] ) { const p = at( 6, z, u ), s = - Math.sign( u ); S.route( [ 6 + s * 1.1, z - 4.6, { v: 5, r: 0.7, wait: wait( p ) } ], [ 6 + s * 1.1, z, { v: 6 } ] ); S.banana( 6 + s * 1.3, 0, z ); }
			// (a field of them, every other one with its neighbours at rest)
			S.box( 6, 0, 103.4, 15, 17 );
			const F = []; for ( const [ x, z, k ] of [ [ 1.6, 99, 0 ], [ 10.4, 99, 0 ], [ 6, 103.4, 1 ], [ 1.6, 107.8, 0 ], [ 10.4, 107.8, 0 ] ] ) { S.puffball( x, 0, z, { P, phase: k * P / 2 } ); F.push( [ x, z ] ); }
			S.ring( 6, 0, 103.4, 3.2, 6 ); S.bunch( - 0.2, 0, 103.4 );
			S.path( [ [ 6, 0, 111.8 ], [ 6, 0, 117 ] ], { w: 4 } ); end( S, 6, 0, 121 );
			S.route( [ 6, 95.6, { v: 4, r: 0.8, wait: ( T ) => { const u = ( T / P + 0.5 ) % 1; return u > 0.62 && u < 0.72; } } ], [ 6, 99, { v: 5, r: 0.8 } ], [ 3.2, 103.4, { v: 6, r: 0.9 } ], [ 6, 108.6, { v: 6 } ], [ 6, 114, { v: 6 } ], [ 6, 126 ] );

		} },
		{ name: 'Fairy Ring', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 9 ] ], { w: 4 } );
			// (a round floor with a pit cut in the middle and caps growing round it; only a cap gets you up to the crown)
			S.disc( 0, 0, 20, 11.4, { holes: [ { x: 0, z: 20, r: 4.6 } ] } );
			for ( const k of [ 1, 2, 4, 5 ] ) S.mushroom( sin( PI + k * PI / 3 ) * 8.2, 0.7, 20 + cos( PI + k * PI / 3 ) * 8.2, 1.7, { v: 12.5, h: 0.72, stem: 0.6 } );
			S.mushroom( 0, 0.9, 28.4, 2, { v: 15, h: 0.92, stem: 0.7 } );
			S.disc( 0, 4.2, 37.4, 5, {} );
			S.ring( 0, 0, 20, 6.4, 8 ); S.bunch( 0, 4.2, 37.4 );
			S.moving( 0, 4.2, 46, ( T ) => ( { yaw: T * 0.4 } ) ).box( 0, 0, 0, 4.2, 7.2 );
			end( S, 0, 4.2, 54 );
			S.route( [ 0, 8, { v: 4 } ], [ 3.6, 12, { v: 4, r: 0.8 } ], [ 6.2, 17.6, { v: 4, r: 0.8 } ], [ 6, 22.6, { v: 4, r: 0.8 } ], [ 3.4, 26.4, { v: 5, r: 0.8 } ], [ 0, 28.4, { land: 0.9 } ], [ 0, 35.6, { land: 4.2, r: 2 } ], [ 0, 40.6, { v: 3, r: 0.6, wait: ( T ) => { const a = ( ( ( T + 0.9 ) * 0.4 ) % PI + PI ) % PI; return a < 0.1 || a > PI - 0.1; } } ], [ 0, 51, { v: 7 } ], [ 0, 59 ] );

		} },
		{ name: 'Lights Out', limit: 90, make( S ) {

			// a road in the dark: its little mushrooms light up as they're touched, and stay lit; the fireflies hang over the way there is
			const o = { kind: KIND.dim, w: 4.6 }, way = [];
			const go = ( ...p ) => { S.fireflies( p.map( ( [ x, z ] ) => [ x, 0, z ] ) ); way.push( p ); };
			pad( S );
			S.path( [ [ 0, 0, 3.4 ], [ 0, 0, 9 ], [ 5, 0, 20 ], [ 5, 0, 26.2 ] ], o );
			S.box( 5, 0, 35, 11, 18, { kind: KIND.dim, holes: [ { x: 5, z: 31, r: 1.8 }, { x: 1.6, z: 36.4, r: 1.5 }, { x: 8.8, z: 35.4, r: 1.4 }, { x: 4.8, z: 40.8, r: 1.7 } ] } );
			S.path( [ [ 5, 0, 43.9 ], [ 5, 0, 50 ] ], o );
			go( [ 0, 6 ], [ 1, 11.5 ], [ 5, 20 ], [ 5, 26.5 ] ); go( [ 5, 26.5 ], [ 1.4, 31.4 ], [ 5.2, 36 ], [ 8.5, 40.6 ], [ 5, 45.4 ] ); go( [ 5, 45.4 ], [ 5, 49 ] );
			// (over the gap, off a big one; then two ways: no fireflies over the one that ends in the air, but bananas)
			S.mushroom( 5, - 0.2, 54, 2.9 );
			S.disc( 5, 0, 64, 5.6, { kind: KIND.dim } );
			S.path( [ [ 8.4, 0, 67.8 ], [ 13, 0, 75 ], [ 13, 0, 82 ] ], o ); S.bunch( 13, 0, 80 );
			S.path( [ [ 1.6, 0, 67.8 ], [ - 4, 0, 76 ], [ - 4, 0, 82 ], [ - 4, 0, 88.2 ] ], o );
			S.box( - 4, 0, 98, 10.6, 20, { kind: KIND.dim, holes: [ { x: - 5.4, z: 92, r: 1.8 }, { x: - 8, z: 97.6, r: 1.1 }, { x: - 1.2, z: 97, r: 1.9 }, { x: - 5.8, z: 102, r: 1.9 }, { x: - 0.4, z: 104.6, r: 1 } ] } );
			S.path( [ [ - 4, 0, 107.9 ], [ - 4, 0, 113 ] ], o ); end( S, - 4, 0, 117 );
			go( [ 5, 61 ], [ 4.4, 64.4 ], [ 0.6, 69.4 ], [ - 4, 77 ], [ - 4, 88 ] ); go( [ - 4, 88 ], [ - 1.4, 92 ], [ - 5.1, 97 ], [ - 2.1, 101.6 ], [ - 3.4, 105.6 ], [ - 4, 112 ] );
			for ( const [ x, z ] of [ [ - 1.8, 8 ], [ 4.4, 14.4 ], [ 3.6, 22 ], [ 3, 27.4 ], [ 0.2, 32.6 ], [ 6.6, 37 ], [ 9.9, 41.4 ], [ 3.2, 47.6 ], [ 3, 61.6 ], [ 3, 67.4 ], [ - 3.4, 73 ], [ - 6, 80 ], [ - 2, 87 ], [ - 0.2, 92.4 ], [ - 6, 96.2 ], [ - 3.3, 99 ], [ - 3.6, 104.6 ], [ - 6, 110.6 ], [ 11.8, 77 ] ] ) S.lamp( x, 0, z );
			for ( const [ x, z ] of [ [ 1, 11.5 ], [ 5, 21 ], [ 1.4, 31.4 ], [ 5.2, 36 ], [ 8.5, 40.6 ], [ - 4, 78 ], [ - 1.4, 92 ], [ - 5.1, 97 ], [ - 2.1, 101.6 ] ] ) S.banana( x, 0, z );
			S.banana( 5, 2.8, 58 );
			S.route( [ 0, 6, { v: 4 } ], [ 1.4, 12, { v: 4 } ], [ 5, 20.4, { v: 4 } ], [ 5, 26.6, { v: 3, r: 0.6 } ], [ 1.4, 31.4, { v: 3, r: 0.6 } ], [ 5.2, 36, { v: 3, r: 0.6 } ], [ 8.5, 40.6, { v: 3, r: 0.6 } ], [ 5, 45.4, { v: 3, r: 0.6 } ], [ 5, 49.4, { v: 5 } ], [ 5, 54, { land: - 0.2 } ], [ 5, 62.6, { land: 0, r: 2 } ], [ 1.4, 68.2, { v: 3, r: 0.8 } ], [ - 4, 77, { v: 4 } ], [ - 4, 88.2, { v: 3, r: 0.6 } ], [ - 1.4, 92, { v: 3, r: 0.6 } ], [ - 5.1, 97, { v: 3, r: 0.5 } ], [ - 2.1, 101.6, { v: 3, r: 0.6 } ], [ - 3.4, 105.6, { v: 3, r: 0.8 } ], [ - 4, 112 ], [ - 4, 122 ] );

		} },
		{ name: 'Moonlit Caps', limit: 90, make( S ) {

			pad( S, 0, 2, 0 );
			S.path( [ [ 0, 2, 3.5, 4 ], [ 0, 2, 8, 4 ], [ 6, 2.6, 15, 4, - 0.26 ], [ 6, 2, 22, 4, 0.1 ], [ 6, 2, 25, 4, 0 ] ], { rail: 2 } );
			S.mushroom( 6, 1.6, 29.6, 2.7, { v: 14 } ); S.mushroom( 0, 3.4, 35, 2.7, { v: 14, h: 7 } ); S.mushroom( - 6, 5.2, 40.4, 2.7, { v: 14, h: 9 } );
			S.box( - 6, 7, 49.4, 9, 9, { holes: [ { x: - 6, z: 49.4, star: 1.7 } ] } );
			S.path( [ [ - 6, 7, 53.9 ], [ - 6, 7, 57 ] ], { w: 3 } );
			S.moving( - 6, 7, 64.6, ( T ) => ( { yaw: T * 0.6 } ) ).disc( 0, 0, 0, 7.2, { holes: [ 0, 1, 2 ].map( ( k ) => ( { x: 4 * sin( k * 2.094 ), z: 4 * cos( k * 2.094 ), r: 1.3 } ) ) } );
			S.path( [ [ - 6, 7, 72.2 ], [ - 6, 6.8, 77 ] ], { w: 3 } );
			S.trampoline( - 6, 6, 80.8, 2.5, 13 );
			S.box( - 6, 8.4, 90, 9, 9 ); S.goal( - 6, 8.4, 91, 0 );
			S.banana( 3.4, 2.4, 11.4 ); S.banana( 6.4, 2.4, 18.4 ); S.banana( 3, 6, 32.3 ); S.banana( - 3, 8, 37.7 ); S.bananas( [ - 9, 7, 49.4 ], [ - 3, 7, 49.4 ], 2 ); S.bunch( - 6, 7, 64.6 );
			const hole = ( T, z ) => { const y = T * 0.6; for ( let k = 0; k < 3; k ++ ) { const a = y + k * 2.094; if ( Math.hypot( 4 * sin( a ), 4 * cos( a ) - z ) < 2.4 ) return true; } return false; };
			S.route( [ 0, 7 ], [ 3.2, 11.4, { v: 5 } ], [ 6, 15.4, { v: 5 } ], [ 6.2, 20, { v: 5 } ], [ 6, 24, { v: 5 } ], [ 6, 29.6, { land: 1.6 } ], [ 0, 35, { land: 3.4 } ], [ - 6, 40.4, { land: 5.2 } ], [ - 8.8, 47.4, { land: 7, r: 1.4 } ], [ - 8.8, 51, { v: 4, r: 0.8 } ], [ - 6, 54.4, { v: 3, r: 0.7 } ], [ - 6, 56.4, { v: 3, r: 0.6, wait: ( T ) => ! hole( T + 1, - 4 ) } ], [ - 6, 64.6, { v: 7, r: 0.9, wait: ( T ) => ! hole( T + 0.7, 4 ) } ], [ - 6, 73, { v: 7, r: 0.9 } ], [ - 6, 76, { v: 6 } ], [ - 6, 80.8, { land: 6 } ], [ - 6, 88, { land: 8.4, r: 1.6 } ], [ - 6, 96 ] );

		} },
		{ name: 'The Great Mushroom', limit: 110, make( S ) {

			// up round the stalk of the biggest there is, from shelf to shelf on to its cap; down a hole in that, and round and round inside
			const C = 34, at = ( a, r ) => [ r * sin( a ), C + r * cos( a ) ], TOP = 16.6, HOLE = 1.84 * PI, END = - 1.5 * PI, up = [], down = [];
			pad( S );
			for ( let k = 0; k <= 12; k ++ ) { const a = PI * ( 0.8 - 1.45 * k / 12 ), [ x, z ] = at( a, 10.7 ); up.push( [ x, 7 * smooth( k / 12 ), z, 5 ] ); }
			S.path( [ [ 0, 0, 3.4 ], [ 0, 0, 9 ], [ 2.4, 0, 17.6 ], ...up ], { w: 4.4, rail: 3 } ); // (right up against the stalk; a rail outside)
			const shelves = [ [ - 0.755, 12.2, 6.7, 15 ], [ - 0.95, 13.8, 10, 15 ], [ - 1.15, 13.8, 13.2, 17 ] ].map( ( [ a, r, y, v ] ) => { const [ x, z ] = at( a * PI, r ), [ X, Z ] = at( a * PI, ( r + 7.6 ) / 2 ); S.mushroom( x, y, z, 2.8, { v, h: 1.9, stem: 1 } ); S.box( X, y - 1.3, Z, 1, r - 7.6, { h: 0.7, yaw: a * PI, kind: KIND.stem, side: KIND.stem } ); return [ x, y, z ]; } );
			S.stalk( 0, C, - 13, TOP - 0.3, 8, { doors: [ [ 0.68, 0.46, - 4.6, 1.6 ] ] } );
			const [ hx, hz ] = at( HOLE, 5 );
			S.disc( 0, TOP, C, 10, { side: KIND.wall, holes: [ { x: hx, z: hz, r: 2.1 } ] } ); S.ring( 0, TOP, C, 7.6, 8 ); S.bunch( 0, TOP, C );
			// (its cap's edge, drawn: gills under it)
			const D = S.moving( 0, TOP, C, () => ( {} ) ); D.group.deco = true;
			const edge = [ [ 10.02, - 0.02 ], [ 10.8, - 0.45 ], [ 11.5, - 1.2 ], [ 11.95, - 2.1 ], [ 12, - 2.6 ] ], PINK = [ 0.4, 0 ];
			for ( let k = 0; k < 72; k ++ ) {

				const p = ( j, [ r, y ] ) => [ r * sin( j * PI / 36 ), y, r * cos( j * PI / 36 ) ], q = ( a, b, kind, uv ) => D.group.quad( p( k, b ), p( k + 1, b ), p( k + 1, a ), p( k, a ), kind, [ uv, uv, uv, uv ] );
				for ( let e = 0; e < 4; e ++ ) q( edge[ e ], edge[ e + 1 ], KIND.cap, ( e === 1 || e === 2 ) && k % 12 < 5 || ( e === 0 || e === 3 ) && k % 12 > 0 && k % 12 < 4 ? [ 0, 0 ] : PINK );
				q( [ 12, - 2.6 ], [ 8.1, - 1.2 ], k % 2 ? KIND.stem : KIND.cap, PINK );

			}
			const y0 = 13.5, y1 = - 2.4, a0 = HOLE + 0.42, N = 40;
			for ( let k = 0; k <= N; k ++ ) { const t = k / N, a = a0 + ( END - a0 ) * t, [ x, z ] = at( a, 5 ); down.push( [ x, y0 + ( y1 - y0 ) * ( t < 0.06 ? t * 0.4 : 0.024 + ( t - 0.06 ) * 0.976 / 0.94 ), z ] ); }
			S.pipe( [ ...down, [ 5, - 2.9, C + 5 ], [ 5, - 3.3, C + 12 ], [ 5, - 3.4, C + 18 ] ], { r: 2.4, arc: 1.55 } );
			end( S, 5, - 3.5, C + 21.8 );
			for ( const k of [ 9, 14, 19, 24, 29, 34 ] ) S.banana( ...down[ k ] ); for ( const k of [ 1, 4, 7, 10 ] ) S.banana( ...up[ k ] );
			S.route( [ 0, 8, { v: 5 } ], [ 2.4, 17.6, { v: 5 } ], ...up.map( ( [ x, , z ] ) => [ x, z, { v: 5 } ] ), ...shelves.map( ( [ x, y, z ] ) => [ x, z, { land: y } ] ), [ ...at( - 1.15 * PI, 6.4 ), { land: TOP, r: 1.8 } ], [ ...at( - 1.4 * PI, 7.4 ), { v: 4, r: 1 } ], [ ...at( - 1.75 * PI, 7.4 ), { v: 4, r: 1 } ], [ hx, hz, { v: 2.4, on: ( b ) => b.y < 15 } ], ...down.slice( 5 ).filter( ( _, k ) => k % 2 === 0 ).map( ( [ x, y, z ] ) => [ x, z, { v: 7, r: 2.4 } ] ), [ 5, C + 6, { v: 6, r: 2 } ], [ 5, C + 14, { v: 6 } ], [ 5, C + 27 ] );

		} }
	] },
	{ name: 'Breezy Hills', level: 'Fast', theme: 'breezy', stages: [
		{ name: 'First Loop', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5, 6 ], [ 0, 0, 12, 4 ], [ 0, 0, 24, 3.6 ] ], { rail: 2 } );
			S.boost( 0, 0, 16 ); S.loop( 0, 0, 24, 0, { bananas: 7 } );
			S.path( [ [ 4.6, 0, 24 ], [ 4.6, 0, 32 ], [ 4.6, - 1.2, 44 ], [ 4.6, - 1.2, 50 ] ], { w: 5.4, rail: 2 } );
			end( S, 4.6, - 1.2, 54 );
			S.bananas( [ 0, 0, 7 ], [ 0, 0, 13 ], 3 ); S.bananas( [ 4.6, 0, 30 ], [ 4.6, - 1.2, 46 ], 5 ); S.bunch( 7.2, - 1.2, 52.5 );
			S.route( [ 0, 20, past( 17, 12 ) ], [ 2, 32, round( 24, 3 ) ], [ 4.6, 60, { v: 20 } ] );

		} },
		{ name: 'Ramp It Up', make( S ) {

			pad( S, 0, 4, 0 );
			S.path( [ [ 0, 4, 3.5 ], [ 0, 3.8, 8 ], [ 0, 2, 17 ], [ 0, 2, 25 ], [ 0, 2.5, 28.5 ], [ 0, 3.9, 32 ] ], { w: 5, rail: 2 } );
			S.boost( 0, 2, 22, { v: 17, w: 4.4 } );
			S.box( 0, 2, 48, 10, 18 );
			S.path( [ [ 0, 2, 57 ], [ 0, 2, 66 ], [ 0, 2.6, 70 ], [ 0, 4.6, 74.5 ] ], { w: 5, rail: 2 } );
			S.boost( 0, 2, 62, { v: 22, w: 4.4 } );
			S.box( 0, 2, 95, 12, 26 ); S.goal( 0, 2, 104, 0 );
			S.bananas( [ 0, 3.4, 9.5 ], [ 0, 2, 18 ], 4 ); S.bananas( [ - 3, 2, 46 ], [ 3, 2, 46 ], 4 ); S.bananas( [ - 4, 2, 95 ], [ 4, 2, 95 ], 5 ); S.bunch( 0, 6.4, 82 );
			S.route( [ 0, 28, past( 23, 10 ) ], [ 0, 60, past( 41, 17 ) ], [ 0, 66, past( 64, 9 ) ], [ 0, 100, past( 89, 21 ) ], [ 0, 111, { v: 12 } ] );

		} },
		{ name: 'Ups and Downs', limit: 75, make( S ) {

			const lift = ( T ) => 4 * shuttle( T, 2.6, 1.6 ), bob = ( T, k ) => 1.5 * sin( T * 1.05 - k * 1.5 );
			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 9 ] ], { w: 4.5 } );
			S.moving( 0, 0, 11.9, ( T ) => ( { y: lift( T ) } ) ).box( 0, 0, 0, 5.4, 5.4 );
			S.box( 0, 4, 17.7, 7, 6 );
			for ( let k = 0; k < 3; k ++ ) S.moving( 0, 4, 23.3 + k * 5, ( T ) => ( { y: bob( T, k ) } ) ).box( 0, 0, 0, 5, 4.8 );
			S.box( 0, 2.6, 38.4, 7, 5.6 );
			S.moving( 0, 2.6, 44.2, ( T ) => ( { y: lift( T + 1 ) * 1.25 } ) ).box( 0, 0, 0, 5.4, 5.4 );
			const down = [ [ 0, 7.6, 47 ], [ 0, 7.4, 52 ], [ 0, 3, 62 ], [ 0, 1, 70 ], [ 0, 1, 80 ] ]; S.path( down, { w: 5.4, rail: 2 } );
			end( S, 0, 1, 84 );
			S.bananas( [ 0, 0, 5 ], [ 0, 0, 8 ], 2 ); S.banana( - 2, 4, 17.7 ); S.banana( 2, 4, 17.7 ); for ( let k = 0; k < 3; k ++ ) S.banana( k - 1, 5.4, 23.3 + k * 5 ); onRoad( S, down, 54, 76, 6 ); S.bunch( 2.6, 2.6, 38.4 );
			const step = ( k ) => ( T ) => { const d = ( k < 0 ? 0 : bob( T, k ) ) - ( k > 1 ? - 1.4 : bob( T + 0.6, k + 1 ) ); return d > 0.05 && d < 2.6 && ( k > 1 || k < 0 || bob( T + 0.4, k ) > bob( T + 0.4, k + 1 ) ); };
			S.route( [ 0, 7.6, { v: 5, r: 0.7, wait: ( T ) => lift( T ) < 0.01 && lift( T + 1 ) < 0.02 } ], [ 0, 11.9, { v: 6, r: 0.8, wait: ( T ) => lift( T ) > 3.99 && lift( T + 0.7 ) > 3.9 } ],
				[ 0, 19.2, { v: 5, r: 0.7, wait: step( - 1 ) } ], ...[ 0, 1, 2 ].map( ( k ) => [ 0, 24 + k * 5, { v: 6, r: 0.8, wait: step( k ) } ] ),
				[ 0, 39.4, { v: 5, r: 0.8, wait: ( T ) => lift( T + 1 ) < 0.01 && lift( T + 2 ) < 0.02 } ], [ 0, 44.2, { v: 6, r: 0.8, wait: ( T ) => lift( T + 1 ) > 3.99 && lift( T + 1.8 ) > 3.9 } ], [ 0, 50, { v: 7 } ], [ 0, 78, { v: 11 } ], [ 0, 90 ] );

		} },
		{ name: 'Loop the Loop', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5, 6 ], [ 0, 0, 10, 4 ], [ 0, 0, 20, 3.6 ] ], { rail: 2 } );
			S.boost( 0, 0, 13 ); S.loop( 0, 0, 20, 0, { bananas: 5 } );
			S.path( [ [ 4.6, 0, 20, 5 ], [ 4.6, 0, 28, 4 ], [ 4.6, 0, 42, 3.6 ] ], { rail: 2 } );
			S.boost( 4.6, 0, 35, { v: 24 } ); S.loop( 4.6, 0, 42, 0, { r: 5, shift: - 4.8, bananas: 7 } );
			// (and a big bend, banked, home the other way)
			S.path( [ [ - 0.2, 0, 42 ], [ - 0.2, 0, 50 ], [ - 2, 0, 59, 6, 0.3 ], [ - 9, 0, 66, 6, 0.5 ], [ - 18, 0, 66, 6, 0.5 ], [ - 25, 0, 59, 6, 0.35 ], [ - 27, 0, 49, 6, 0.1 ], [ - 27, 0, 42 ] ], { w: 5.4, rail: 2 } );
			end( S, - 27, 0, 38, PI );
			S.bananas( [ 4.6, 0, 26 ], [ 4.6, 0, 32 ], 3 ); S.banana( - 6, 0.3, 63 ); S.banana( - 13.5, 0.6, 67 ); S.banana( - 21.5, 0.3, 63.4 ); S.bananas( [ - 27, 0, 49 ], [ - 27, 0, 44 ], 3 ); S.bunch( 2.6, 0, 1.6 );
			S.route( [ 0, 17, past( 14, 12 ) ], [ 2, 28, round( 20, 3 ) ], [ 4.6, 40, past( 36, 20 ) ], [ 2.4, 52, { v: 22, on: ( b ) => b.z > 45 && b.x < 1.5 } ], [ - 0.6, 56, { v: 12, r: 3 } ], [ - 6, 63.4, { v: 10, r: 2.6 } ], [ - 13.5, 66.6, { v: 10, r: 2.6 } ], [ - 21.5, 63, { v: 9, r: 2.6 } ], [ - 26.4, 53, { v: 8, r: 2 } ], [ - 27, 44 ], [ - 27, 32 ] );

		} },
		{ name: 'Spring in Your Step', make( S ) {

			const up = ( T, k ) => 2.2 * ( 0.5 - 0.5 * cos( T * 0.9 + k * PI ) );
			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 9 ], [ 0, 3, 19 ], [ 0, 0.4, 29 ], [ 0, 0.4, 34 ] ], { w: 5, rail: 2 } );
			S.boost( 0, 0, 7.6, { v: 14, w: 4.4 } );
			S.trampoline( 0, - 0.1, 38, 2.8, 16 );
			S.box( 0, 4, 48, 9, 10 );
			// (two that rise and sink by turns)
			S.moving( - 2.2, 4, 56.4, ( T ) => ( { y: - up( T, 0 ) } ) ).box( 0, 0, 0, 4.2, 6 ); S.moving( 2.2, 4, 56.4, ( T ) => ( { y: - up( T, 1 ) } ) ).box( 0, 0, 0, 4.2, 6 );
			S.box( 0, 1.6, 63, 9, 6.6 );
			S.path( [ [ 0, 1.6, 66.3 ], [ 0, 1.6, 73 ], [ 0, 2.1, 76.5 ], [ 0, 3.6, 80 ] ], { w: 5, rail: 2 } );
			S.boost( 0, 1.6, 70, { v: 18, w: 4.4 } );
			S.trampoline( 0, 0.4, 91, 4.2, 15 );
			S.box( 0, 3.4, 106, 10, 15 ); S.goal( 0, 3.4, 110, 0 );
			for ( const [ y, z ] of [ [ 0.9, 12 ], [ 2.2, 15.5 ], [ 3, 19 ], [ 2.2, 22.5 ], [ 0.9, 26 ] ] ) S.banana( 0, y, z ); S.banana( 0, 4.4, 41 ); S.bananas( [ - 3, 4, 49 ], [ 3, 4, 49 ], 3 ); S.bananas( [ - 3, 1.6, 63 ], [ 3, 1.6, 63 ], 3 ); S.bananas( [ - 3, 3.4, 105 ], [ 3, 3.4, 105 ], 3 ); S.bunch( 0, 2.85, 84.5 );
			S.route( [ 0, 32, past( 30, 8 ) ], [ 0, 38, { land: - 0.1 } ], [ 0, 47, { land: 4, r: 2.4 } ], [ - 2.2, 51.6, { v: 4, r: 0.7, wait: ( T ) => up( T + 0.6, 0 ) > 0.1 && up( T + 0.6, 0 ) < 1.2 && sin( ( T + 0.6 ) * 0.9 ) > 0 } ], [ - 2.2, 57, { v: 4, r: 0.8, wait: ( T ) => up( T, 0 ) > 0.8 && up( T, 0 ) < 2.3 } ], [ 0, 63.4, { v: 6 } ], [ 0, 74, past( 71, 9 ) ], [ 0, 91, { land: 0.4, r: 3 } ], [ 0, 104, { land: 3.4, r: 2.4 } ], [ 0, 118 ] );

		} },
		{ name: 'Full Tilt', limit: 90, make( S ) {

			const lift = ( T ) => 5 * shuttle( T, 2.6, 1.6 );
			pad( S, 0, 8, 0 );
			S.path( [ [ 0, 8, 3.5, 6 ], [ 0, 7.6, 9 ], [ 0, 2, 24 ], [ 0, 0, 34, 4 ], [ 0, 0, 46, 3.6 ] ], { w: 5, rail: 2 } );
			S.boost( 0, 0, 40, { v: 24 } ); S.loop( 0, 0, 46, 0, { r: 5, shift: 4.8, bananas: 7 } );
			S.path( [ [ 4.8, 0, 46 ], [ 4.8, 0, 56 ], [ 4.8, 0.5, 60 ], [ 4.8, 2, 64 ] ], { w: 5.4, rail: 2 } );
			S.boost( 4.8, 0, 54, { v: 19, w: 4.8 } );
			S.box( 4.8, - 0.5, 83, 11, 22 );
			S.path( [ [ 4.8, - 0.5, 94 ], [ 4.8, - 0.5, 97 ] ], { w: 4.6 } );
			S.moving( 4.8, - 0.5, 99.9, ( T ) => ( { y: lift( T ) } ) ).box( 0, 0, 0, 5.4, 5.4 );
			S.path( [ [ 4.8, 4.5, 102.8 ], [ 4.8, 4.5, 107 ], [ 4.8, 2.5, 116, 4 ], [ 4.8, 2.5, 128, 3.6 ] ], { w: 5, rail: 2 } );
			S.boost( 4.8, 2.5, 121 ); S.loop( 4.8, 2.5, 128, 0, { bananas: 5 } );
			S.path( [ [ 9.4, 2.5, 128, 5 ], [ 9.4, 2.5, 137, 4 ], [ 9.4, 2.5, 146, 3.6 ] ], { rail: 2 } );
			S.boost( 9.4, 2.5, 140 ); S.loop( 9.4, 2.5, 146, 0, { shift: - 4.6, bananas: 5 } );
			S.path( [ [ 4.8, 2.5, 146 ], [ 4.8, 2.5, 156 ], [ 4.8, 3, 160 ], [ 4.8, 5, 164.5 ] ], { w: 5.4, rail: 2 } );
			S.boost( 4.8, 2.5, 153, { v: 21, w: 4.8 } );
			S.box( 4.8, 2.5, 189, 13, 26 ); S.goal( 4.8, 2.5, 198, 0 );
			S.bananas( [ 0, 7.4, 10 ], [ 0, 1.2, 28 ], 6 ); S.bananas( [ 2, - 0.5, 84 ], [ 7.6, - 0.5, 84 ], 4 ); S.bananas( [ 4.8, 4.4, 107.5 ], [ 4.8, 2.7, 114.5 ], 3 ); S.bananas( [ 1, 2.5, 190 ], [ 8.6, 2.5, 190 ], 4 ); S.bunch( 4.8, 6.6, 172 );
			S.route( [ 0, 42, past( 41, 13 ) ], [ 2.4, 56, { v: 24, on: ( b ) => b.z > 49 && b.x > 3 } ], [ 4.8, 78, past( 74, 19 ) ], [ 4.8, 95.4, { v: 7, r: 0.7, wait: ( T ) => lift( T ) < 0.01 && lift( T + 1 ) < 0.02 } ], [ 4.8, 99.9, { v: 6, r: 0.8, wait: ( T ) => lift( T ) > 4.99 && lift( T + 0.7 ) > 4.9 } ],
				[ 4.8, 124, past( 122, 9 ) ], [ 7, 138, { v: 20, on: ( b ) => b.z > 131 && b.x > 7.6 } ], [ 9.4, 144, past( 141, 18 ) ], [ 7, 158, { v: 20, on: ( b ) => b.z > 149 && b.x < 6.6 } ], [ 4.8, 186, past( 182, 21 ) ], [ 4.8, 204, { v: 11 } ] );

		} },
		{ name: 'Upside Downhill', limit: 75, make( S ) {

			const ride = { kind: KIND.ride, w: 5, rail: 2 }, t = PI / 2 * 0.96;
			pad( S, 0, 44, 0 );
			// (straight down; along a wall, along the other; into a cave with less and less floor; out, right round, and home)
			const hill = [ [ 0, 44, 3.4 ], [ 0, 43.4, 8 ], [ 0, 38, 16 ], [ 0, 25, 34 ], [ 0, 20, 45 ], [ 0, 19, 54, 5, 0 ], [ 0, 18.6, 68, 5, t ], [ 0, 18, 88, 5, t ], [ 0, 17.6, 101, 5, 0 ], [ 0, 17.2, 114, 5, - t ], [ 0, 16.6, 134, 5, - t ], [ 0, 16, 148, 5, 0 ], [ 0, 15.6, 154, 5, 0 ] ];
			S.path( hill, ride );
			const cave = [ [ 0, 15.6, 154, 0.08 ], [ 0, 15, 160, 0.5 ], [ 0, 14, 172, PI ], [ 0, 12, 196, PI ], [ 9, 9.5, 226, PI ], [ 9, 7, 256, PI ], [ 2, 4.6, 284, PI ], [ 0, 3.4, 302, PI ], [ 0, 3, 314, 0.5 ], [ 0, 3, 320, 0.08 ] ], tube = { r: 3.8, mouth: 5 };
			const F = pipeLine( cave, tube ).F, at = ( f, a, up = 0.75 ) => F[ min( F.length - 1, floor( f * F.length ) ) ].at( a, up );
			S.pipe( cave, { ...tube, kind: KIND.ride, gaps: [ [ 0.27, 0.35, - 0.9, 0.9 ], [ 0.5, 0.61, - 0.7, 2.2 ], [ 0.74, 0.83, - 1.9, 1.9 ] ] } );
			const screw = [ [ 0, 3, 320, 5, 0 ], [ 0, 2.8, 326, 5, 0 ], [ 0, 2, 368, 5, 2 * PI ], [ 0, 1.8, 376, 5, 2 * PI ] ];
			S.path( screw, ride );
			S.path( [ [ 0, 1.8, 376 ], [ 0, 1.8, 390 ], [ 0, 1.8, 408, 4 ] ], { w: 5, rail: 2 } ); S.box( 0, 1.8, 416, 9, 16 ); S.goal( 0, 1.8, 414, 0 );
			const round = [ [ 0.12, 0 ], [ 0.18, - 0.8 ], [ 0.24, - 1.6 ], [ 0.3, - 1.6 ], [ 0.36, - 1.6 ], [ 0.43, - 1.7 ], [ 0.5, - 1.7 ], [ 0.56, - 1.7 ], [ 0.62, - 1.9 ], [ 0.68, - 2.6 ], [ 0.74, - 3 ], [ 0.8, - 3 ], [ 0.86, - 1.8 ], [ 0.92, - 0.6 ] ];
			for ( const [ f, a ] of round ) if ( f !== 0.8 ) S.fruit( at( f, f === 0.74 ? - 2.5 : a ) );
			S.fruit( at( 0.8, - 3, 0.85 ), 10 );
			S.bananas( [ 0, 36, 18.5 ], [ 0, 26.2, 32.4 ], 4 ); S.fruit( [ - 0.75, 18.3, 78 ] ); S.fruit( [ 0.75, 16.9, 124 ] ); S.bananas( [ 0, 1.8, 382 ], [ 0, 1.8, 404 ], 5 );
			const mid = [ ...smoothLine( hill ), ...smoothLine( screw ) ], z = ( f ) => at( f, 0 )[ 2 ];
			S.route( [ 0, 156, { v: 30, mid, on: ( b ) => b.z > 158 } ], ...round.map( ( [ , a ], i ) => [ 0, 400, { v: 30, round: a, on: ( b ) => b.z > z( round[ min( i + 1, round.length - 1 ) ][ 0 ] - 0.05 ) } ] ), [ 0, 330, { v: 30, round: 0, on: ( b ) => b.z > 321 } ], [ 0, 380, { v: 30, mid, on: ( b ) => b.z > 374 } ], [ 0, 392, { v: 12, on: ( b ) => b.z > 385 } ], [ 0, 402, { v: 9, on: ( b ) => b.z > 398 } ], [ 0, 422, { v: 9 } ] );

		} }
	] },
	{ name: 'Outer Space', level: 'Floaty', theme: 'space', gravity: 0.4, stages: [
		{ name: 'Small Step', make( S ) {

			pad( S, 0, 6, 0 );
			S.path( [ [ 0, 6, 3.5 ], [ 0, 6, 15 ] ], { w: 6 } );
			S.box( 0, 4, 25, 9, 11 ); S.box( 0, 2, 41, 9, 11 ); // (two small steps, down)
			S.asteroid( - 7.5, 5.5, 20, 1.6, ( T ) => ( { yaw: T * 0.3, y: sin( T * 0.5 ) } ) ); S.asteroid( 8, 3.5, 34, 2.1, ( T ) => ( { yaw: - T * 0.25, y: sin( T * 0.4 + 2 ) } ) );
			S.path( [ [ 0, 2, 46.5, 9 ], [ 0, 2, 55, 4.6 ] ], { rail: 2 } );
			const t = S.track( 0, 2, 55, { kind: KIND.glide } );
			t.go( 10, { boost: true } ).go( 46, { turn: PI / 2, bank: 1.4, fruit: 5 } ).go( 8 ).go( 46, { turn: - PI / 2, bank: 1.4, fruit: 5, bunch: true } ).go( 8 );
			S.bananas( [ 0, 6, 8 ], [ 0, 6, 14 ], 3 ); S.bananas( [ - 2, 4, 25 ], [ 2, 4, 25 ], 3 ); S.ring( 0, 2, 41, 2.6, 5 );
			S.route( [ 0, 18, { v: 7, on: ( b ) => b.z > 16 } ], [ 0, 26 ], [ 0, 34, { v: 7, on: ( b ) => b.z > 32 } ], [ 0, 42 ], [ 0, 55, { v: 8, on: ( b ) => b.z > 54 } ] );
			run( S, t );

		} },
		{ name: 'Moon Hops', limit: 75, make( S ) {

			pad( S, 0, 10, 0 );
			// off a ramp and over, each hop longer: hold on to float further, ease off to come down
			ramp( S, 0, 10, 3.4, 14, { mouth: 7 } );
			S.box( 0, 10.4, 46, 17, 26 );
			ramp( S, 0, 10.4, 58.8, 16 );
			S.box( 3, 10.4, 103.6, 21, 31 ); S.asteroid( - 10, 13, 90, 2.2, ( T ) => ( { yaw: T * 0.3, y: 1.5 * sin( T * 0.5 ) } ) );
			ramp( S, 3, 10.4, 118.6, 18 );
			landing( S, 3, 7, 200, 18, 45 );
			S.asteroid( 13, 12, 145, 2.6, ( T ) => ( { yaw: T * 0.2, y: sin( T * 0.4 ) } ) ); S.asteroid( - 2, 9, 150, 1.8, ( T ) => ( { yaw: - T * 0.3, x: 2 * sin( T * 0.5 ) } ) );
			S.bananas( [ - 3.5, 10.4, 50 ], [ 3.5, 10.4, 50 ], 5 ); S.ring( 3, 10.4, 107, 5.5, 8 ); S.bananas( [ - 1, 7, 181 ], [ 7, 7, 181 ], 5 ); S.bunch( 3, 7, 188 );
			S.route( [ 0, 20, { v: 15, on: ( b ) => b.z > 22 } ], [ 0, 46, { v: 11, on: ( b ) => b.z > 48 } ], [ 0, 60, { v: 6, on: ( b ) => b.z > 59 } ], [ 0, 76, { v: 16, on: ( b ) => b.z > 78 } ], [ 3, 104, { v: 14, on: ( b ) => b.z > 103 } ], [ 3, 115, { v: 5, r: 2 } ], [ 3, 137, { v: 18, on: ( b ) => b.z > 138 } ], [ 3, 173, { v: 17, on: ( b ) => b.z > 171 } ], [ 3, 201, { v: 10 } ] );

		} },
		{ name: 'Satellite Spin', limit: 90, make( S ) {

			pad( S, 0, 8, 0 );
			S.path( [ [ 0, 8, 3.5 ], [ 0, 8, 9 ] ], { w: 5 } );
			// one lying flat: its wings sweep a round floor. In behind one wing, round with it, out the other side
			const flat = { x: 0, z: 17, w: 0.75 };
			S.disc( flat.x, 8, flat.z, 8.5 ); S.satellite( flat.x, 8, flat.z, { reach: 8, speed: flat.w } );
			S.path( [ [ 0, 8, 25 ], [ 0, 8, 52 ] ], { w: 6.4 } );
			// two upright, across the way like fans
			S.satellite( 0, 8, 33, { reach: 4.4, speed: 1.3, upright: true } ); S.satellite( 0, 8, 43, { reach: 4.4, speed: - 1.3, upright: true, phase: 0.6 } );
			S.ring( 0, 8, 17, 6, 8 ); S.bananas( [ 2.1, 8, 36 ], [ 2.1, 8, 40 ], 3 ); S.bunch( - 2, 8, 48.5 );
			const t = S.track( 0, 8, 51.8, { kind: KIND.glide, w: 5 } );
			t.go( 12, { boost: true, fruit: 2 } ).go( 40, { roll: 1, heart: 1.2, fruit: 4 } ).go( 8 ).go( 50, { turn: - 1.2, bank: 1.45, rise: - 3, fruit: 5 } ).go( 8 );
			// (for the bot: halfway between the wings, on a circle)
			const turn = ( T ) => { const a = ( ( flat.w * T + PI / 2 ) % ( 2 * PI ) + 2 * PI ) % ( 2 * PI ); return a; }, at = ( T, k ) => { const a = flat.w * T + PI / 2 + k * PI; return [ flat.x + cos( a ) * 5.5, flat.z - sin( a ) * 5.5 ]; };
			const near = ( T, k ) => Math.hypot( at( T, k )[ 0 ], at( T, k )[ 1 ] - 11.5 );
			const swing = ( s, w, ph ) => ( T ) => ( ( ( ( s * ( ph + w * T ) ) % PI ) + PI ) % PI );
			const fan = ( z, x, s, w, ph ) => [ [ x, z - 2.6, { v: 5, r: 0.5, wait: ( T ) => { const q = swing( s, w, ph )( T ); return q > 0.75 && q < 1.35; } } ], [ x, z + 2.5, { v: 8 } ] ];
			let k = 0;
			S.route( [ 0, 7.4, { v: 5, r: 0.6, wait: ( T ) => { k = near( T, 0 ) < near( T, 1 ) ? 0 : 1; return near( T, k ) < 2.2 && at( T, k )[ 0 ] < 0; } } ],
				[ 0, 0, { v: 3, at: ( T ) => at( T, k ), on: ( b ) => b.z > 20.5 } ], [ 0, 27, { v: 7, on: ( b ) => b.z > 25.5 } ],
				...fan( 33, 2, 1, 1.3, 0 ), ...fan( 43, 2, 1, - 1.3, 0.6 ), [ 0, 53, { v: 8, on: ( b ) => b.z > 50.5 } ] );
			run( S, t );

		} },
		{ name: 'Asteroid Belt', limit: 90, make( S ) {

			pad( S, 0, 10, 0 );
			S.path( [ [ 0, 10, 3.5 ], [ 0, 10, 8 ] ], { w: 5 } );
			// rocks drift over a wide floor, to and fro
			S.box( 0, 10, 22, 15, 28 );
			const drift = ( z, s, w, ph ) => S.asteroid( 0, 11.1, z, 1.5, ( T ) => ( { x: 6.4 * s * sin( T * w + ph ), yaw: T * 0.8 } ) );
			drift( 14, 1, 0.8, 0 ); drift( 21, - 1, 0.7, 1 ); drift( 28, 1, 0.9, 2 );
			for ( const [ x, y, z, r ] of [ [ - 13, 12, 12, 2.6 ], [ 13, 8, 26, 3.2 ], [ - 14, 7, 34, 2.2 ] ] ) S.asteroid( x, y, z, r, ( T ) => ( { yaw: T * 0.2 + z, y: sin( T * 0.3 + z ) } ) );
			S.bananas( [ - 5, 10, 17.5 ], [ 5, 10, 17.5 ], 5 ); S.bananas( [ - 5, 10, 24.5 ], [ 5, 10, 24.5 ], 5 );
			// and hang over the track beyond: round them
			S.path( [ [ 0, 10, 36, 13 ], [ 0, 10, 45, 6 ] ], { rail: 2 } );
			const t = S.track( 0, 10, 45, { kind: KIND.glide, w: 6 } );
			t.go( 14, { boost: true } ).go( 26, { by: 0.7, rocks: [ [ 0.7, - 0.45, 1.3 ] ], fruit: 3 } ).go( 30, { by: - 0.7, rocks: [ [ 0.75, 0.45, 1.3 ] ], fruit: 3 } )
				.go( 54, { turn: 1.9, bank: 1.45, by: 0, rise: - 4, fruit: 4 } ).go( 28, { by: 0.7, rocks: [ [ 0.7, - 0.45, 1.3 ] ], fruit: 3 } ).go( 40, { roll: - 1, heart: 1, by: 0, fruit: 3, bunch: true } ).go( 10 );
			const clear = ( z, s, w, ph ) => ( T, b ) => { const x = 6.4 * s * sin( ( T + 0.5 ) * w + ph ); return abs( x - b.x ) > 3.4; };
			S.route( [ 0, 10.6, { v: 6, r: 0.6, wait: clear( 14, 1, 0.8, 0 ) } ], [ 0, 17.6, { v: 7, r: 0.7, wait: clear( 21, - 1, 0.7, 1 ) } ], [ 0, 24.5, { v: 7, r: 0.7, wait: clear( 28, 1, 0.9, 2 ) } ], [ 0, 32 ], [ 0, 45, { v: 8, on: ( b ) => b.z > 44 } ] );
			run( S, t );

		} },
		{ name: 'Moon Bounce', limit: 90, make( S ) {

			pad( S, 0, 4, 0 );
			S.path( [ [ 0, 4, 3.5 ], [ 0, 4, 8 ] ], { w: 5 } );
			// up from one to the next: it's seven metres a bounce here
			const at = ( k ) => [ k % 2 ? 1.2 : - 1.2, 3.8 + k * 4.2, 12.4 + k * 8.2 ];
			for ( let k = 0; k < 5; k ++ ) { const [ x, y, z ] = at( k ); S.trampoline( x, y, z, 3.5, 11 ); S.banana( x, y + 3.2, z ); }
			S.disc( 0, 24.6, 54.5, 6.5 ); S.ring( 0, 24.6, 54.5, 4, 6 );
			// then the big leap, down past the rocks
			ramp( S, 0, 24.6, 60.6, 14 );
			landing( S, 0, 6, 156, 16, 54 );
			for ( const [ x, y, z, r ] of [ [ - 8, 22, 92, 2.4 ], [ 9, 16, 100, 3 ], [ - 11, 12, 112, 2 ], [ 8, 27, 84, 1.6 ] ] ) S.asteroid( x, y, z, r, ( T ) => ( { yaw: T * 0.25 + z, y: sin( T * 0.4 + z ) } ) );
			S.bananas( [ - 5, 6, 134 ], [ 5, 6, 134 ], 6 ); S.bunch( 0, 6, 142 );
			S.route( [ - 1, 7, { v: 4 } ], ...[ 0, 1, 2, 3, 4 ].map( ( k ) => [ at( k )[ 0 ], at( k )[ 2 ], { land: at( k )[ 1 ] } ] ), [ 0, 53, { land: 24.6, r: 2.4 } ], [ 0, 59, { v: 5 } ], [ 0, 79, { v: 15, on: ( b ) => b.z > 81 } ], [ 0, 122, { v: 14, on: ( b ) => b.z > 118 && b.ground } ], [ 0, 158, { v: 9 } ] );

		} },
		{ name: 'The Far Side', limit: 90, make( S ) {

			pad( S, 0, 12, 0 );
			const a = S.track( 0, 12, 3.4, { kind: KIND.glide } );
			a.go( 22, { boost: true, fruit: 3 } );
			S.route( [ 0, 0, { track: a, v: 30 } ] ); const e = a.end(), z = e.z;
			// a long tube, ridden on the outside: round the two holes in its top, by either side
			const pts = [ [ 0, 12, z ], [ 0, 12, z + 30 ], [ - 6, 11.4, z + 62 ], [ - 6, 10.6, z + 94 ], [ 0, 10, z + 126 ], [ 0, 10, z + 150 ] ], tube = { r: 4.2, outside: true }, F = pipeLine( pts, { ...tube, arc: PI } ).F, at = ( f, q, up = 0.75 ) => F[ min( F.length - 1, floor( f * F.length ) ) ].at( q, up );
			S.pipe( pts, { ...tube, kind: KIND.ride, gaps: [ [ 0.3, 0.37, - 0.75, 0.75 ], [ 0.62, 0.69, - 0.75, 0.75 ] ] } );
			// (its end is inside a wide funnel: whichever side of it you were on, or in it, you come down to the same way out)
			S.pipe( [ [ 0, - 2.2, z + 140 ], [ 0, - 2.6, z + 165 ], [ 0, - 3.4, z + 190 ], [ 0, - 4, z + 204, 1.5 ] ], { r: 8, arc: PI } );
			S.box( 0, - 4.4, z + 214, 18, 26 ); for ( const s of [ - 1, 1 ] ) { S.wall( s * 8.8, - 4.4, z + 214, 0.4, 26, 6 ); S.wall( s * 5.8, - 4.4, z + 226.8, 6.4, 0.4, 6 ); }
			S.path( [ [ 0, - 4.4, z + 226.8 ], [ 0, - 4.4, z + 232 ] ], { w: 4.6, rail: 2 } ); S.bananas( [ - 5, - 4.4, z + 218 ], [ 5, - 4.4, z + 218 ], 3 );
			const way = [ [ 0.06, 0 ], [ 0.12, 0 ], [ 0.18, 0.5 ], [ 0.24, 1.2 ], [ 0.3, 1.4 ], [ 0.36, 1.4 ], [ 0.42, 0.6 ], [ 0.48, 0 ], [ 0.54, - 0.8 ], [ 0.6, - 1.4 ], [ 0.68, - 1.4 ], [ 0.75, - 0.6 ], [ 0.82, 0 ], [ 0.9, 0 ] ];
			for ( const [ f, q ] of way ) if ( f !== 0.3 ) S.fruit( at( f, q ) );
			S.fruit( at( 0.3, 1.4, 0.85 ), 10 );
			for ( const [ x, y, dz, r ] of [ [ 13, 14, 30, 3 ], [ - 18, 8, 60, 4 ], [ 11, 6, 90, 3.4 ], [ - 14, 15, 120, 2.6 ] ] ) S.asteroid( x, y, z + dz, r, ( T ) => ( { yaw: T * 0.15 + dz, y: sin( T * 0.3 + dz ) } ) );
			S.route( ...way.map( ( [ , q ], i ) => [ 0, z + 400, { v: 30, round: q, outside: true, on: ( b ) => b.z > at( way[ min( i + 1, way.length - 1 ) ][ 0 ] - 0.05, 0 )[ 2 ] } ] ), [ 0, z + 170, { v: 30, round: 0, outside: true, on: ( b ) => b.z > z + 149 } ], [ 0, z + 212, { v: 14, on: ( b ) => b.z > z + 208 } ], [ 0, z + 221, { v: 6, r: 1 } ], [ 0, z + 236, { v: 8, on: ( b ) => b.z > z + 231 } ] );
			const t = S.track( 0, - 4.4, z + 231.6, { kind: KIND.glide } );
			t.go( 12, { boost: true } ).go( 44, { loop: 1, shift: 7, fruit: 4 } ).go( 10 );
			run( S, t );

		} },
		{ name: 'In Orbit', limit: 100, make( S ) {

			pad( S, 0, 8, 0 );
			S.path( [ [ 0, 8, 3.5 ], [ 0, 8, 9 ] ], { w: 5 } );
			// three plates go round one way, three more, lower, the other: hop from ring to ring where they meet
			const W = 0.32, Q = 8, Z = [ 20.8, 43.6, 66.4 ], Y = [ 7.8, 6.6, 5.4 ], a = ( i, k, T ) => ( i % 2 ? - 1 : 1 ) * W * T + i * PI + k * 2 * PI / 3, spot = ( i, k, T ) => [ Q * sin( a( i, k, T ) ), Z[ i ] + Q * cos( a( i, k, T ) ) ];
			for ( let i = 0; i < 3; i ++ ) {

				for ( let k = 0; k < 3; k ++ ) S.moving( 0, Y[ i ], Z[ i ], ( T ) => ( { x: Q * sin( a( i, k, T ) ), z: Q * cos( a( i, k, T ) ) } ) ).disc( 0, 0, 0, 3.4 );
				S.satellite( 0, Y[ i ] - 0.6, Z[ i ], { reach: 3.8, speed: i % 2 ? 0.9 : - 0.9 } );

			}
			S.path( [ [ 0, 4.4, 78.2 ], [ 0, 4.4, 84 ] ], { w: 6 } );
			ramp( S, 0, 4.4, 83.8, 16 );
			landing( S, 0, 4, 154, 14, 41 );
			S.bananas( [ 0, 8, 5 ], [ 0, 8, 8 ], 2 ); S.bananas( [ - 4, 4, 128 ], [ 4, 4, 128 ], 5 ); S.bananas( [ - 4, 4, 138 ], [ 4, 4, 138 ], 5 ); S.bunch( 0, 4, 143 );
			// (for the bot: which plate is where it's wanted, near side or far)
			const by = ( i, T, far, t = 0 ) => { let b = 0, m = 9; for ( let k = 0; k < 3; k ++ ) { const d = abs( Math.atan2( sin( a( i, k, T + t ) - ( far ? 0 : PI ) ), cos( a( i, k, T + t ) - ( far ? 0 : PI ) ) ) ); if ( d < m ) { m = d; b = k; } } return [ b, m ]; }, on = [ 0, 0, 0 ];
			const board = ( i ) => ( T ) => { const [ k, m ] = by( i, T, false, 0.9 ); on[ i ] = k; return m < 0.1; };
			S.route( [ 0, 8, { v: 4, r: 0.6, wait: board( 0 ) } ],
				...[ 0, 1, 2 ].map( ( i ) => [ 0, 0, { v: 6, r: 1, at: ( T ) => spot( i, on[ i ], T ), wait: ( T, b ) => { const n = spot( i, on[ i ], T ); return b.z > Z[ i ] + 6.8 && b.ground && abs( n[ 0 ] ) < 2.4 && ( i === 2 || board( i + 1 )( T ) || abs( spot( i + 1, by( i + 1, T, false, 0.7 )[ 0 ], T + 0.7 )[ 0 ] ) < 1.6 ); } } ] ),
				[ 0, 82, { v: 6 } ], [ 0, 102, { v: 16, on: ( b ) => b.z > 104 } ], [ 0, 130, { v: 12, on: ( b ) => b.z > 127 } ], [ 0, 156, { v: 9 } ] );

		} },
		{ name: 'Moonshot', limit: 90, make( S ) {

			pad( S, 0, 40, 0 );
			// down, up a ramp at full speed and off: sixty metres to the hill it comes down on
			const t = S.track( 0, 40, 3.4, { kind: KIND.glide, w: 5 } );
			t.go( 6 ).go( 34, { rise: - 12, fruit: 4 } ).go( 14, { boost: true } ).go( 20, { pitch: 0.38 } );
			S.route( [ 0, 0, { track: t, v: 30 } ] );
			const e = t.end(), hill = ( d, y, w ) => [ 0, e.y + y, e.z + d, w ];
			S.path( [ hill( 42, - 4.5, 13 ), hill( 55, - 8, 13 ), hill( 70, - 13, 13 ), hill( 90, - 19, 13 ), hill( 110, - 24, 13 ), hill( 126, - 26.6, 13 ), hill( 142, - 27, 13 ), hill( 160, - 27, 12 ), hill( 178, - 27, 5 ) ], { rail: 2 } );
			for ( const [ x, y, d, r ] of [ [ 9, 6, 30, 2.6 ], [ - 10, - 2, 38, 3.2 ], [ - 12, - 8, 80, 2.4 ] ] ) S.asteroid( x, e.y + y, e.z + d, r, ( T ) => ( { yaw: T * 0.2 + d, y: sin( T * 0.3 + d ) } ) );
			// round once, and off again to the goal
			const y = e.y - 27, z = e.z + 178, u = S.track( 0, y, z, { kind: KIND.glide, w: 5 } );
			u.go( 12, { boost: true } ).go( 44, { loop: 1, shift: 7, fruit: 5 } ).go( 14, { boost: true } ).go( 18, { pitch: 0.3 } );
			S.route( [ 0, e.z + 60, { v: 22, on: ( b ) => b.z > e.z + 60 } ], [ 0, e.z + 160, { v: 18, on: ( b ) => b.z > e.z + 158 } ], [ 0, z + 1, { v: 14, on: ( b ) => b.z > z - 0.5 } ], [ 0, 0, { track: u, v: 30 } ] );
			const g = u.end(); landing( S, g.x, g.y - 5, g.z + 106, 16, 82 );
			S.bananas( [ g.x - 5, g.y - 5, g.z + 72 ], [ g.x + 5, g.y - 5, g.z + 72 ], 6 ); S.bunch( g.x, g.y - 5, g.z + 90 );
			S.route( [ g.x, g.z + 60, { v: 20, on: ( b ) => b.z > g.z + 58 } ], [ g.x, g.z + 108, { v: 11 } ] );

		} },
		{ name: 'Zero G', limit: 100, make( S ) {

			pad( S, 0, 16, 0 );
			const t = S.track( 0, 16, 3.4, { kind: KIND.glide, w: 5 } );
			t.go( 14, { boost: true } ).go( 40, { roll: 1, heart: 1.4, fruit: 4 } ).go( 8 ).go( 60, { turn: PI, bank: 1.5, rise: - 3, fruit: 5 } ).go( 14, { boost: true } )
				.go( 44, { loop: 1, shift: - 7, fruit: 4 } ).go( 10 ).go( 76, { turn: - PI, bank: 1.5, rise: - 3, by: 0.5, open: [ - 1, - 0.2, 0.35, 0.65 ], fruit: 5 } ).go( 28, { boost: true, by: - 0.6 } ).go( 24, { by: - 0.6, open: [ - 0.2, 1 ], fruit: 3 } )
				.go( 60, { roll: - 2, heart: 0.8, by: 0, fruit: 5, bunch: true } ).go( 30, { by: 0.7, rocks: [ [ 0.7, - 0.45, 1.2 ] ], fruit: 3 } ).go( 12, { by: 0 } );
			S.route( [ 0, 0, { track: t, v: 30 } ] ); const e = t.end();
			// off the end and over: it's a long way, but there's hardly any gravity
			const X = e.x, Z = e.z; S.box( X, e.y - 5, Z + 21, 14, 26 );
			S.satellite( X, e.y - 5, Z + 42, { reach: 4.4, speed: 1.1, upright: true, arms: 4 } );
			S.path( [ [ X, e.y - 5, Z + 34 ], [ X, e.y - 5, Z + 52 ] ], { w: 6.4 } ); end( S, X, e.y - 5, Z + 56 );
			S.bananas( [ X - 3, e.y - 5, Z + 27 ], [ X + 3, e.y - 5, Z + 27 ], 4 );
			const q = ( T ) => ( ( ( 1.1 * T ) % ( PI / 2 ) ) + PI / 2 ) % ( PI / 2 );
			S.route( [ X, Z + 30, { v: 8 } ], [ X + 2, Z + 39.3, { v: 5, r: 0.5, wait: ( T ) => q( T ) > 0.55 && q( T ) < 0.8 } ], [ X + 2, Z + 44.5, { v: 9 } ], [ X, Z + 50 ], [ X, Z + 60 ] );

		} }
	] },
	{ name: 'Carnival', level: 'Wild', theme: 'carnival', stages: [
		{ name: 'Little Dipper', make( S ) {

			pad( S, 0, 16, 0 );
			const t = S.track( 0, 16, 3.4 );
			t.go( 6 ).go( 30, { rise: - 12, fruit: 4 } ).go( 6 ).go( 20, { rise: 5, fruit: 2 } ).go( 20, { rise: - 5, fruit: 2 } ).go( 44, { turn: PI / 2, bank: 1.3, fruit: 5 } ).go( 8, { bunch: true } )
				.go( 18, { rise: 4 } ).go( 18, { rise: - 4 } ).go( 44, { turn: - PI / 2, bank: 1.3, fruit: 5 } ).go( 8 );
			S.route( [ 0, 0, { track: t, v: 30 } ] ); run( S, t, false );

		} },
		{ name: 'Loop-de-Loop', make( S ) {

			pad( S, 0, 24, 0 );
			const t = S.track( 0, 24, 3.4 );
			t.go( 6 ).go( 36, { rise: - 20, fruit: 4 } ).go( 8 ).go( 42, { loop: 1, shift: 6.5, fruit: 5 } ).go( 14, { boost: true } ).go( 42, { loop: 1, shift: - 6.5, fruit: 5 } ).go( 14, { boost: true } )
				.go( 44, { roll: 1, heart: 1.5, fruit: 4, bunch: true } ).go( 10 );
			S.route( [ 0, 0, { track: t, v: 30 } ] ); run( S, t, false );

		} },
		{ name: 'Teacups', limit: 90, make( S ) {

			pad( S, 0, 20, 0 );
			// three big saucers turning, each its own way, a teapot on the middle one
			const cup = ( x, z, r, w ) => S.moving( x, 20, z, ( T ) => ( { yaw: T * w } ) ).disc( 0, 0, 0, r );
			cup( 0, 9.2, 5.5, 0.7 ); cup( 5, 19.6, 5.8, - 0.8 ).wall( 0, 0, 0, 1.8, 1.8, 1.6 ); cup( 0, 30.2, 5.6, 0.7 );
			S.ring( 0, 20, 9.2, 3, 5 ); S.ring( 5, 20, 19.6, 4, 7 ); S.ring( 0, 20, 30.2, 3, 5 );
			const t = S.track( 0, 20, 36 );
			t.go( 7 ).go( 34, { rise: - 15, fruit: 3 } ).go( 8 ).go( 100, { turn: - 2 * PI, bank: 1.45, rise: - 5, ease: 0.2, fruit: 6, bunch: true } ).go( 10 );
			S.route( [ 0, 9 ], [ 2.4, 14.3, { r: 0.8 } ], [ 1.6, 19.4, { r: 0.8 } ], [ 2.5, 24.9, { r: 0.8 } ], [ 0, 30 ], [ 0, 37, { v: 6, on: ( b ) => b.z > 35.6 } ] );
			run( S, t );

		} },
		{ name: 'Helter-Skelter', limit: 80, make( S ) {

			pad( S, 0, 40, 0 );
			const t = S.track( 0, 40, 3.4, { w: 5.2 } ), half = PI;
			// round and round, down, with half the track gone now and then: first the outside, then the inside
			t.go( 6 ).go( 30, { rise: - 12, fruit: 3 } ).go( 6 ).go( 64, { turn: half * 1.5, bank: 1.45, rise: - 6, ease: 0.2, fruit: 4 } ).go( 26, { by: 0.6 } ).go( 30, { by: 0.6, open: [ - 1, 0.1 ], fruit: 4 } )
				.go( 64, { turn: half * 1.5, bank: 1.45, rise: - 6, ease: 0.2, by: 0, fruit: 4 } ).go( 26, { by: - 0.6 } ).go( 30, { by: - 0.6, open: [ - 0.1, 1 ], fruit: 4 } ).go( 12, { boost: true, by: 0 } ).go( 70, { turn: - half, bank: 1.45, rise: - 6, by: 0, fruit: 5, bunch: true } ).go( 10 );
			S.route( [ 0, 0, { track: t, v: 30 } ] ); run( S, t, false );

		} },
		{ name: 'This Carnival should be sued!', limit: 110, make( S ) {

			pad( S, 0, 34, 0 );
			// down, and past mines somebody left on the rails: first on the left, then on the right, then the track's gone too
			const t = S.track( 0, 34, 3.4, { w: 5.4 } );
			t.go( 7 ).go( 38, { rise: - 14, fruit: 3 } ).go( 26, { by: 0.6 } ).go( 24, { by: 0.6, fruit: 3, mines: [ [ 0.1, - 0.6 ], [ 0.5, - 0.6 ], [ 0.9, - 0.6 ] ] } ).go( 28, { by: - 0.6 } )
				.go( 24, { by: - 0.6, fruit: 3, mines: [ [ 0, 0.55 ], [ 1, 0.55 ] ], open: [ - 0.1, 1, 0.15, 0.85 ] } ).go( 22, { boost: true, by: 0 } )
				// (snapped clean off, on the way up)
				.go( 16, { pitch: 0.3, open: [ [ - 1, - 0.7, 0.9, 1 ], [ - 0.3, 0, 0.94, 1 ], [ 0.6, 1, 0.86, 1 ] ] } );
			S.route( [ 0, 0, { track: t, v: 30 } ] );
			const e = t.end(), y = e.y - 4, z = e.z;
			// a bit of track that fell off, turned over beside where it was
			const bit = ( x, y, z, yaw, pitch, roll, len = 7 ) => S.track( x, y, z, { yaw, pitch, roll, w: 5.4, posts: false } ).go( len, { open: [ [ - 1, - 0.4, 0.75, 1 ], [ 0.2, 0.7, 0, 0.25 ] ] } ).end();
			bit( - 9, y - 4, z + 3, 0.5, - 0.7, 0.9 ); bit( 9, y - 7, z + 6, - 0.6, 0.5, - 1.2, 9 ); bit( - 10, y + 1, z + 30, 1.1, 0.4, 0.8 );
			// the other side of the gap: a deck, mined but for its middle
			S.path( [ [ 0, y, z + 13, 15 ], [ 0, y, z + 52, 15 ], [ 0, y, z + 62, 6 ] ], { rail: 2 } );
			for ( const [ x, d ] of [ [ - 5, 34 ], [ 5, 34 ], [ - 3.4, 46 ], [ 3.4, 46 ] ] ) S.mine( x, y, z + d );
			S.bananas( [ 0, y, z + 34 ], [ 0, y, z + 50 ], 4 );
			// what's left of the station: loose sections that rock and sag, some with a mine on
			const Z = ( k ) => z + 65.6 + k * 6.7, X = ( k ) => [ 0, 0.8, 0, - 0.8, 0 ][ k ];
			for ( let k = 0; k < 5; k ++ ) { const m = S.moving( X( k ), y - 0.1 * ( k + 1 ), Z( k ), ( T ) => ( { roll: 0.05 * sin( T * 0.9 + k * 1.9 ), y: 0.08 * sin( T * 1.3 + k ) } ) ); m.box( 0, 0, 0, 6.4, 6.3 ); if ( k % 2 ) m.mine( k === 1 ? - 1.8 : 1.8, 0, 0 ); }
			S.bananas( [ X( 1 ) + 1.4, y, Z( 1 ) ], [ X( 1 ) + 1.4, y, Z( 1 ) ], 1 ); S.bananas( [ X( 3 ) - 1.4, y, Z( 3 ) ], [ X( 3 ) - 1.4, y, Z( 3 ) ], 1 );
			// and the ride that's still open: a loop with half its track gone, a mined bend, and a ramp that throws you through the big wheel
			const y1 = y - 0.6, z1 = Z( 4 ) + 3.7; S.path( [ [ 0, y1, z1, 9 ], [ 0, y1, z1 + 7, 5.4 ] ], { rail: 2 } );
			const u = S.track( 0, y1, z1 + 7, { w: 5.4 } );
			u.go( 8, { boost: true } ).go( 30, { rise: - 8 } ).go( 24, { boost: true, by: 0.55 } ).go( 46, { loop: 1, shift: 8, by: 0.55, fruit: 4, open: [ [ - 1, - 0.2, 0.2, 0.42 ], [ - 1, - 0.7, 0.42, 0.7 ] ] } ).go( 24, { boost: true, by: 0 } )
				.go( 76, { turn: PI / 2, bank: 1.35, fruit: 3 } ).go( 26, { by: - 0.6 } ).go( 24, { by: - 0.6, fruit: 3, mines: [ [ 0.1, 0.6 ], [ 0.5, 0.6 ], [ 0.9, 0.6 ] ] } ).go( 30, { boost: true, by: 0 } )
				.go( 28, { pitch: 0.55, open: [ [ - 1, - 0.5, 0.93, 1 ], [ 0.1, 0.4, 0.96, 1 ], [ 0.75, 1, 0.94, 1 ] ] } );
			const q = u.end(), gy = q.y - 6.5, at = ( d, a ) => [ q.x + d, gy, q.z - a ]; // (it goes +x now)
			bit( q.x - 6, gy - 5, q.z + 13, 2.2, - 0.6, 0.9 ); bit( q.x - 2, gy - 8, q.z - 13, 0.9, 0.5, - 1, 9 );
			// (between two spokes, under the hub; a beam in the way only drops you onto the deck below, mostly)
			S.ferris( q.x + 14, q.y + 20, q.z, { yaw: PI / 2, speed: 0.22, phase: 0 } ); S.bunch( q.x + 14, q.y + 3.4, q.z );
			S.path( [ [ ...at( - 5, 0 ), 16 ], [ ...at( 84, 0 ), 16 ] ], { rail: 2 } ); S.wall( q.x - 5.2, gy, q.z, 0.5, 16.6, 1.2 ); S.goal( q.x + 79, gy, q.z, PI / 2 ); S.wall( q.x + 84.2, gy, q.z, 0.5, 16.6, 1.6 );
			// (a last few round the gate)
			for ( const [ d, a ] of [ [ 57, - 5.4 ], [ 57, 5.4 ], [ 67, - 4.2 ], [ 67, 4.2 ], [ 79, - 5 ], [ 79, 5 ] ] ) S.mine( ...at( d, a ) );
			S.bananas( at( 54, 0 ), at( 72, 0 ), 4 );
			S.route( [ 0, z + 40, { v: 13, on: ( b ) => b.z > z + 38 } ], [ 0, z + 58, { v: 7, on: ( b ) => b.z > z + 57 } ], ...[ 0, 1, 2, 3, 4 ].map( ( k ) => [ k % 2 ? X( k ) * 2.2 : 0, Z( k ), { v: 6 } ] ), [ 0, z1 + 5, { v: 6 } ], [ 0, 0, { track: u, v: 30 } ], [ q.x + 60, q.z, { v: 15, on: ( b ) => b.x > q.x + 58 } ], [ q.x + 83, q.z, { v: 10 } ] );

		} },
		{ name: 'Step Right Up!', limit: 150, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5, 6 ], [ 0, 0, 9.4, 12 ] ], { rail: 2 } );
			// one long straight, and walls coming down all of it: tall ones, each with a hole to be in front of, and low ones with none, to be over
			// when they come: off a trampoline (nobody jumps that high alone). Pushed back by either, it's only ground lost: unless there's a pit behind
			const W = 14, NEAR = 14, FAR = 122, H = 6.5, LOW = 2.1, V = 2.4, UP = 1.6, DOWN = 1.4, EVERY = 11.5;
			const PITS = [ [ - 5, 33, 'star' ], [ 5, 47, 'round' ], [ - 5, 75, 'round' ], [ 5, 103, 'star' ] ];
			S.box( 0, 0, 67, W, 116, { holes: PITS.map( ( [ x, z, flat ] ) => ( { x, z, flat, r: 1.5 } ) ) } );
			const ROWS = [ 26, 40, 54, 68, 82, 96, 110 ].map( ( z, i ) => ( { z, xs: i % 2 ? [ 0 ] : [ - 4, 4 ] } ) ), PADS = ROWS.flatMap( ( { z, xs } ) => xs.map( ( x ) => [ x, z ] ) );
			for ( const [ x, z ] of PADS ) S.trampoline( x, 0.02, z, 2.4, 13, { floor: 0.02 } );
			// (null: a low one. Else its holes: across, shape, size)
			const K = [ [ [ - 2.6, 'round', 1.9 ] ], null, [ [ - 3.6, 'heart', 2.4 ], [ 3.4, 'star', 2.6 ] ], null, [ [ 1.4, 'square', 1.5 ] ], [ [ - 1.8, 'monkey', 2.2 ] ], null, [ [ 3.8, 'flower', 2 ] ] ], N = K.length, ALL = N * EVERY, ON = ( FAR - NEAR ) / V;
			const wall = ( k, T ) => {

				const u = T + 34 - k * EVERY, t = u - floor( u / ALL ) * ALL, h = ( K[ k ] ? H : LOW ) + 0.8;
				if ( t < UP ) return { y: ( smooth( t / UP ) - 1 ) * h, z: FAR };
				if ( t < UP + ON ) return { y: 0, z: FAR - V * ( t - UP ), up: true };
				if ( t < UP + ON + DOWN ) return { y: - smooth( ( t - UP - ON ) / DOWN ) * h, z: NEAR, down: true };
				return { y: - 40, z: 60 };

			};
			K.forEach( ( holes, k ) => {

				const w = S.moving( 0, 0, 0, ( T ) => { const { y, z } = wall( k, T ); return { y, z }; } ), h = holes ? H : LOW, kind = holes ? KIND.cane : KIND.wall; w.group.big = true; w.group.gone = ( T ) => !! wall( k, T ).down;
				w.box( 0, h, 0, W + 0.6, 0.8, { h: h + 0.3, kind, side: kind, holes: holes?.map( ( [ x, up, r ] ) => ( { x, y: 0, z: 0, up, r } ) ) } );

			} );
			// (the two frames they come up in, and go down in)
			for ( const z of [ NEAR, FAR ] ) { for ( const s of [ - 1, 1 ] ) S.wall( s * 7.95, - 0.9, z, 1.1, 1.5, 9 ); S.box( 0, 9.1, z, 18.4, 1.8, { h: 1.4, kind: KIND.rail, side: KIND.rail } ); S.box( 0, - 0.55, z, 17, 1.5, { h: 0.5, kind: KIND.side } ); }
			S.path( [ [ 0, 0, 125, 12 ], [ 0, 0, 131, 6 ] ] ); end( S, 0, 0, 134.8 );
			for ( const [ x, z ] of PADS ) S.banana( x, 3, z ); S.bananas( [ - 3, 0, 20 ], [ 3, 0, 20 ], 4 ); for ( const [ s, z ] of [ [ - 1, 47 ], [ 1, 61 ], [ 1, 75 ], [ - 1, 89 ], [ - 1, 103 ] ] ) { S.bananas( [ s * 5.6, 0, z ], [ s * 2.6, 0, z ], 2 ); } S.bunch( 0, 3.2, 96.01 );
			const NO = [ ...PITS.map( ( [ x, z ] ) => [ x, z, 2.4 ] ), ...PADS.map( ( [ x, z ] ) => [ x, z, 3.1 ] ) ];
			const aim = ( T, b ) => {

				let near = null; for ( let k = 0; k < N; k ++ ) { const w = wall( k, T ); if ( w.up && w.z > b.z - 0.95 && ( ! near || w.z < near.z ) ) near = { z: w.z, k }; }
				const hold = ( x, z, but = null ) => { // (there, but round the pits and the trampolines)

					for ( const [ px, pz, r ] of NO ) if ( px !== but?.[ 0 ] || pz !== but?.[ 1 ] ) if ( abs( pz - b.z ) < r + 1 && abs( x - px ) < r ) { const to = px ? - Math.sign( px ) : x < 0 ? - 1 : 1; x = px + to * ( r + 0.1 ); if ( abs( b.x - px ) < r - 0.3 ) z = b.z + ( abs( pz - b.z ) > r - 0.7 ? Math.sign( b.z - pz ) * 0.6 : 0 ); }
					return [ max( - 6.2, min( 6.2, x ) ), max( 11, z ) ];

				};
				if ( ! near ) return hold( b.x, b.z + 5 );
				const d = near.z - b.z, holes = K[ near.k ];
				if ( holes ) { const x = holes.map( ( h ) => h[ 0 ] ).reduce( ( a, h ) => ( abs( h - b.x ) < abs( a - b.x ) ? h : a ) ); return hold( x, abs( x - b.x ) < 0.4 ? b.z + 5 : d < 4 ? b.z - 3 : d < 7 ? b.z : b.z + 2.6 ); }
				if ( ! b.ground && b.y > 1.2 ) return [ b.x, b.z + 5 ];
				// (a low one: to the first trampoline it can be at before the wall is, a run-up short of it, and on as the wall gets there)
				const row = ROWS.find( ( r ) => r.z > b.z - 1.5 && ( near.z - r.z ) / V > ( r.z - b.z - 3.3 ) / 5 + 0.6 ) ?? ROWS.findLast( ( r ) => r.z < b.z ) ?? ROWS[ 0 ], x = row.xs.reduce( ( a, h ) => ( abs( h - b.x ) < abs( a - b.x ) ? h : a ) );
				return near.z - row.z < 3.6 && abs( b.x - x ) < 1.2 ? [ x, row.z + ( b.z > row.z ? 0 : 2 ) ] : hold( x, row.z - 3.9, [ x, row.z ] );

			};
			S.route( [ 0, 7, { v: 5 } ], [ 0, 11, { v: 5 } ], [ 0, 0, { v: 6, wait: () => false, at: ( T, b ) => aim( T, b ), on: ( b ) => b.z > 124 } ], [ 0, 130, { v: 5 } ], [ 0, 140 ] );

		} },
		{ name: 'The Big One', limit: 100, make( S ) {

			pad( S, 0, 46, 0 );
			const t = S.track( 0, 46, 3.4, { w: 5 } );
			t.go( 7 ).go( 48, { rise: - 32, fruit: 5 } ).go( 8 ).go( 44, { loop: 1, shift: 7, fruit: 4 } ).go( 10, { boost: true } ).go( 22, { rise: 6 } ).go( 60, { turn: PI, bank: 1.5, fruit: 4 } ).go( 26, { rise: - 8 } ).go( 26, { by: 0.6 } )
				.go( 26, { by: 0.6, open: [ - 1, 0.1 ], fruit: 3 } ).go( 50, { roll: 1, heart: 1.5, by: 0, fruit: 4 } ).go( 12, { boost: true } ).go( 80, { turn: - PI, bank: 1.45, rise: - 5, fruit: 4 } ).go( 28, { boost: true, by: - 0.6 } )
				.go( 26, { by: - 0.6, open: [ - 0.1, 1 ], fruit: 3 } ).go( 44, { loop: 1, shift: - 7, by: 0, fruit: 4 } ).go( 12, { boost: true } ).go( 70, { roll: - 2, heart: 1, fruit: 5, bunch: true } ).go( 10 );
			S.route( [ 0, 0, { track: t, v: 30 } ] ); run( S, t, false );

		} }
	] },
	{ name: 'Candy Land', level: 'Everything', theme: 'candy', stages: [
		{ name: 'Sugar Rush', limit: 80, make( S ) {

			pad( S, 0, 12, 0 );
			S.path( [ [ 0, 12, 3.5, 6 ], [ 0, 11.6, 8, 5 ], [ 0, 6, 24, 4.4 ], [ 0, 6, 36, 3.6 ] ], { rail: 2 } );
			S.boost( 0, 6, 29, { v: 24 } ); S.loop( 0, 6, 36, 0, { r: 5, shift: 4.8, bananas: 6 } );
			S.path( [ [ 4.8, 6, 36 ], [ 4.8, 6, 46 ], [ 4.8, 6.5, 50 ], [ 4.8, 8, 54 ] ], { w: 5.4, rail: 2 } );
			S.boost( 4.8, 6, 44, { v: 19, w: 4.8 } );
			// down onto a biscuit somebody's been at, two lollipops, and off over the clouds
			S.box( 4.8, 5.5, 82, 14, 40, { holes: [ { x: 0.4, z: 85, flat: 'heart', r: 1.7 }, { x: 9.2, z: 85, flat: 'star', r: 1.8 }, { x: 4.8, z: 91, flat: 'flower', r: 1.3 } ] } );
			S.lollipop( 1.4, 5.5, 96.5, { speed: 1.4 } ); S.lollipop( 8.2, 5.5, 96.5, { speed: - 1.4 } );
			for ( let k = 0; k < 3; k ++ ) { S.cloud( 4.8, 5.3, 106 + k * 7.8, 3.5 ); S.banana( 4.8, 7.7, 106 + k * 7.8 ); }
			S.disc( 4.8, 5.5, 131.4, 5.6 ); end( S, 4.8, 5.5, 140.8 );
			S.bananas( [ 0, 11, 11 ], [ 0, 6.4, 23 ], 4 ); S.bananas( [ 1, 5.5, 79 ], [ 8.6, 5.5, 79 ], 4 ); S.bunch( 4.8, 5.5, 96.5 ); S.ring( 4.8, 5.5, 131.4, 3.4, 5 );
			S.route( [ 0, 32, past( 30, 13 ) ], [ 2.4, 46, { v: 24, on: ( b ) => b.z > 39 && b.x > 3 } ], [ 4.8, 76, past( 70, 17 ) ], [ 4.8, 83, { v: 6, r: 1 } ], [ 4.8, 87, { v: 4, r: 0.8 } ], [ 1.6, 90, { v: 4, r: 0.8 } ], [ 4.8, 94, { v: 4, r: 0.6 } ], [ 4.8, 99.5, { v: 5, r: 0.8 } ], ...[ 0, 1, 2 ].map( ( k ) => [ 4.8, 106 + k * 7.8, { land: 5.3 } ] ), [ 4.8, 130.4, { land: 5.5, r: 2 } ], [ 4.8, 138 ], [ 4.8, 147 ] );

		} },
		{ name: 'Lollipop Lane', limit: 110, make( S ) {

			pad( S, 0, 20, 0 );
			// a long winding road with nothing at its edges, and lollipops turning on it: past on the side they aren't
			const P = [ [ 0, 20, 3.5, 7 ], [ 0, 20, 12, 8.6 ], [ 9, 19, 24, 8.6 ], [ 5, 18, 38, 8.4 ], [ - 8, 16.6, 49, 8.4 ], [ - 11, 15, 63, 8.2 ], [ 2, 13.6, 75, 8.2 ], [ 12, 12, 86, 8 ], [ 8, 10.6, 100, 8 ], [ - 4, 9.2, 110, 7.8 ], [ - 7, 8, 123, 7.6 ], [ 0, 8, 134, 6 ], [ 0, 8, 141, 6 ] ];
			S.path( P );
			const L = smoothLine( P ), at = ( f, a ) => { const i = Math.min( L.length - 2, Math.round( f * ( L.length - 1 ) ) ), p = L[ i ], q = L[ i + 1 ], d = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ); return [ p[ 0 ] + ( q[ 2 ] - p[ 2 ] ) / d * a, p[ 1 ], p[ 2 ] - ( q[ 0 ] - p[ 0 ] ) / d * a ]; };
			const N = 11, F = ( k ) => 0.09 + k * 0.081, side = ( k ) => ( k % 2 ? - 1 : 1 );
			for ( let k = 0; k < N; k ++ ) {

				// (every third goes across and back)
				const p = at( F( k ), 0 ), q = at( F( k ), 1 ), u = [ q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ], go = k % 3 === 2;
				S.lollipop( ...at( F( k ), go ? 0 : 1.5 * side( k ) ), { r: go ? 1.25 : 1.45, speed: ( 1.3 + 0.08 * k ) * side( k ), phase: k, move: go ? ( T ) => ( { x: u[ 0 ] * 2 * sin( T * 0.9 + k ), z: u[ 1 ] * 2 * sin( T * 0.9 + k ) } ) : null } );
				if ( ! go ) S.banana( ...at( F( k ), - 2 * side( k ) ) );

			}
			for ( const k of [ 3, 6, 9 ] ) S.mine( ...at( F( k ) + 0.04, side( k ) * 2.4 ) );
			S.boost( 0, 8, 138.4, { v: 19 } ); S.path( [ [ 0, 8, 141, 6 ], [ 0, 8.5, 144, 6 ], [ 0, 9.6, 147.4, 6 ] ], { rail: 2 } ); landing( S, 0, 7, 190, 13, 34 );
			S.bunch( 0, 9.5, 153 ); S.bananas( [ - 3, 7, 172 ], [ 3, 7, 172 ], 4 );
			S.route( [ 0, 7, { v: 5 } ], ...Array.from( { length: N }, ( _, k ) => { const go = k % 3 === 2, a = ( T ) => ( go ? ( sin( ( T + 0.6 ) * 0.9 + k ) > 0 ? - 2.1 : 2.1 ) : - 2.1 * side( k ) ), b = at( F( k ) - 0.03, go ? 0 : - 2 * side( k ) ), c = at( F( k ) + 0.022, 0 );
				return go ? [ [ b[ 0 ], b[ 2 ], { v: 5, r: 0.7, wait: ( T ) => abs( sin( ( T + 0.7 ) * 0.9 + k ) ) > 0.85 } ], [ 0, 0, { v: 6, r: 0.9, at: ( T ) => { const q = at( F( k ), a( T ) ); return [ q[ 0 ], q[ 2 ] ]; } } ], [ c[ 0 ], c[ 2 ], { v: 5, r: 1.2 } ] ] : [ [ b[ 0 ], b[ 2 ], { v: 5, r: 0.9 } ], [ ...at( F( k ), a( 0 ) ).filter( ( _, i ) => i !== 1 ), { v: 5, r: 0.9 } ] ]; } ).flat(),
				[ 0, 135, { v: 5 } ], [ 0, 143, past( 142, 14 ) ], [ 0, 176, past( 172, 16 ) ], [ 0, 194, { v: 9 } ] );

		} },
		{ name: 'Cloud Nine', limit: 110, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 4.5 } );
			// up the clouds, through the ring, over the ones that drift, and a ramp to finish
			const at = ( k ) => [ k % 2 ? 1.2 : - 1.2, 0.6 + k * 1.9, 11.6 + k * 7 ], X = ( k, T ) => 24 + 2 * sin( T * 0.7 + k * 1.1 );
			for ( let k = 0; k < 5; k ++ ) { const [ x, y, z ] = at( k ); S.cloud( x, k ? y : - 0.2, z, 3.7, 15 ); if ( k ) S.banana( x, y + 2.4, z ); }
			S.disc( 0, 9.6, 48, 6.4, { holes: [ { x: 0, z: 48.4, flat: 'monkey', r: 1.9 } ] } ); S.warp( 0, 9.6, 53, 0, 24, 6, 14, 0 );
			S.disc( 24, 6, 17, 4.6 ); S.path( [ [ 24, 6, 21.4 ], [ 24, 6, 26.5 ] ], { w: 4.6 } );
			for ( let k = 0; k < 4; k ++ ) { S.moving( 24, 5.8, 31 + k * 7.8, ( T ) => ( { x: X( k, T ) - 24 } ) ).cloud( 0, 0, 0, 3.7 ); S.banana( 24, 8.2, 31 + k * 7.8 ); }
			S.disc( 24, 6, 64, 5.8 ); S.lollipop( 24, 6, 64, { r: 1.7, speed: 1.5 } );
			ramp( S, 24, 6, 69.2, 18, { w: 5, mouth: 6 } );
			landing( S, 24, 4, 134, 14, 38 );
			S.ring( 0, 9.6, 48, 4.8, 6 ); S.bunch( 24, 7.9, 95 ); S.bananas( [ 21, 4, 116 ], [ 27, 4, 116 ], 4 );
			S.route( [ - 1, 6, { v: 5 } ], ...[ 0, 1, 2, 3, 4 ].map( ( k ) => [ at( k )[ 0 ], at( k )[ 2 ], { land: k ? at( k )[ 1 ] : - 0.2 } ] ), [ - 3.4, 45.4, { land: 9.6, r: 2 } ], [ - 4.2, 48.6, { v: 3, r: 0.8 } ], [ - 1.6, 52, { v: 3, r: 0.8 } ], [ 0, 55, { v: 5, on: ( b ) => b.x > 12 } ],
				[ 24, 25.6, { v: 3, r: 0.8, wait: ( T ) => abs( X( 0, T + 1 ) - 24 ) < 1 } ], ...[ 0, 1, 2, 3 ].map( ( k ) => [ 0, 0, { land: 5.8, at: ( T, b, t = 0 ) => [ X( k, T + t ), 31 + k * 7.8 ] } ] ), [ 21.4, 61.4, { land: 6, r: 2.2 } ], [ 20.8, 64, { v: 3, r: 0.8 } ], [ 22.8, 68.6, { v: 3, r: 0.9 } ], [ 24, 72, { v: 6 } ], [ 24, 88, past( 89, 18 ) ], [ 24, 120, past( 112, 17 ) ], [ 24, 137, { v: 9 } ] );

		} },
		{ name: 'Hole in the Wall', limit: 120, make( S ) {

			pad( S, 0, 1.4, 0 );
			S.path( [ [ 0, 1.4, 3.5, 5 ], [ 0, 0.5, 9, 4 ] ], { rail: 2 } );
			// walls come up at the far end and slowly at you, each with another hole somewhere else in it; not through it: pushed back, to the edge
			// or into what's been cut out of the floor; then it goes down, and there's the next
			const HX = 14, PITS = [ [ - 4.4, 25, 'heart' ], [ 4.4, 36, 'star' ], [ - 4.4, 47, 'flower' ], [ 4.4, 58, 'heart' ] ];
			S.box( 0, 0, 45, HX, 71.6, { holes: PITS.map( ( [ x, z, flat ] ) => ( { x, z, flat, r: 1.7 } ) ) } );
			const K = [ [ 'round', 1.4 ], [ 'heart', 2 ], [ 'monkey', 1.8 ], [ 'star', 2.1 ], [ 'square', 1.25 ], [ 'flower', 1.7 ], [ 'triangle', 1.4 ], [ 'monkey', 1.8 ] ], N = K.length;
			const FAR = 75, NEAR = 13, V = 2.3, UP = 1.6, DOWN = 1.4, EVERY = 6.6, ALL = N * EVERY, H = 4.1, rnd = ( a ) => { const s = sin( a * 127.1 + 3.7 ) * 43758.5453; return s - floor( s ); };
			// (where the k-th is: how far along, how far down, how far across; the hole's own place is part of the wall's)
			const own = ( k ) => ( k % 2 ? 1 : - 1 ) * ( 0.5 + 1.8 * rnd( k + 1 ) ), wall = ( k, T ) => {

				const u = T + 27 - k * EVERY, c = floor( u / ALL ), t = u - c * ALL, on = ( FAR - NEAR ) / V, x = 3.6 * rnd( c * N + k + 40 ) - 1.8;
				if ( t < UP ) return { x, y: ( smooth( t / UP ) - 1 ) * ( H + 1 ), z: FAR, up: false };
				if ( t < UP + on ) return { x, y: 0, z: FAR - V * ( t - UP ), up: true };
				if ( t < UP + on + DOWN ) return { x, y: - smooth( ( t - UP - on ) / DOWN ) * ( H + 1 ), z: NEAR, up: false, down: true };
				return { x, y: - 40, z: 44, up: false };

			};
			for ( let k = 0; k < N; k ++ ) { const w = S.moving( 0, 0, 0, ( T ) => { const { x, y, z } = wall( k, T ); return { x, y, z }; } ); w.group.big = true; w.group.gone = ( T ) => !! wall( k, T ).down; w.box( 0, H - 0.3, 0, 21, 0.8, { h: H, kind: KIND.cane, side: KIND.cane, holes: [ { x: own( k ), y: 0, z: 0, up: K[ k ][ 0 ], r: K[ k ][ 1 ] } ] } ); }
			S.path( [ [ 0, 0, 80.6, 6 ], [ 0, 0, 86, 4 ] ] ); end( S, 0, 0, 89.8 );
			S.bananas( [ - 3, 0, 18 ], [ 3, 0, 18 ], 4 ); S.bananas( [ - 4.5, 0, 31 ], [ 4.5, 0, 31 ], 4 ); S.bananas( [ - 3, 0, 48 ], [ 3, 0, 48 ], 4 ); S.bananas( [ - 4, 0, 65 ], [ 4, 0, 65 ], 4 ); S.bunch( 0, 0, 72 );
			const aim = ( T, b ) => {

				let near = null; for ( let k = 0; k < N; k ++ ) { const w = wall( k, T ); if ( w.up && w.z > b.z - 0.95 && ( ! near || w.z < near.z ) ) near = { z: w.z, x: w.x + own( k ) }; }
				let x = near ? near.x : 0, z = b.z + 5; const d = near ? near.z - b.z : 99;
				if ( abs( x - b.x ) > 0.4 ) z = d < 4 ? b.z - 2.6 : d < 7 ? b.z : b.z + 2.6;
				for ( const [ px, pz ] of PITS ) if ( abs( pz - b.z ) < 3.8 && abs( x - px ) < 2.7 ) { x = px - Math.sign( px ) * 2.7; if ( abs( b.x - px ) < 2.3 ) z = b.z + ( abs( pz - b.z ) > 1.9 ? Math.sign( b.z - pz ) * 0.6 : 0 ); }
				return [ max( - 6.4, min( 6.4, x ) ), max( 10.9, z ) ]; // (where they go down again: safe there)

			};
			S.route( [ 0, 7, { v: 5 } ], [ 0, 12, { v: 5 } ], [ 0, 0, { v: 6, wait: () => false, at: ( T, b ) => aim( T, b ), on: ( b ) => b.z > 76.5 } ], [ 0, 80, { v: 5 } ], [ 0, 85 ], [ 0, 95 ] );

		} },
		{ name: 'Cookie Cutter', limit: 110, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 6.9 ] ], { w: 4 } );
			// two biscuits turning, with shapes cut out of them; icing to slide on; and shapes to get through that won't keep still
			const cookie = ( z, w, n, flat ) => S.moving( 0, 0, z, ( T ) => ( { yaw: T * w } ) ).disc( 0, 0, 0, 7, { kind: KIND.side, holes: Array.from( { length: n }, ( _, k ) => ( { x: 4.1 * sin( k * 2 * PI / n ), z: 4.1 * cos( k * 2 * PI / n ), flat, r: 1.5, yaw: k * 2 * PI / n } ) ) } );
			cookie( 14, 0.5, 3, 'heart' ); S.box( 0, 0, 21.6, 3.4, 1 ); cookie( 29.2, - 0.55, 3, 'star' );
			const hole = ( T, w, z ) => [ 0, 1, 2 ].some( ( k ) => Math.hypot( 4.1 * sin( T * w + k * 2 * PI / 3 ), 4.1 * cos( T * w + k * 2 * PI / 3 ) - z ) < 2.5 );
			S.box( 0, 0, 47, 14, 21.4, { kind: KIND.ice, holes: [ { x: - 3.4, z: 43, flat: 'flower', r: 1.9 }, { x: 3.4, z: 50, flat: 'round', r: 1.8 } ] } );
			for ( const [ x, z ] of [ [ 3.4, 42 ], [ - 3.6, 50.4 ], [ 0, 55 ] ] ) S.bumper( x, 0, z, 1 );
			S.box( 0, 0, 68.4, 11, 21 );
			const D = [ [ 'monkey', 1.8, - 1.2, 0.9 ], [ 'heart', 2, 1.2, 1.05 ], [ 'star', 2.1, 0, 1.2 ] ], hx = ( k, T ) => D[ k ][ 2 ] + 2.1 * sin( T * D[ k ][ 3 ] + k * 1.7 ), Z = ( k ) => 63 + k * 6;
			D.forEach( ( [ up, r, x, w ], k ) => S.moving( 0, 0, Z( k ), ( T ) => ( { x: 2.1 * sin( T * w + k * 1.7 ) } ) ).box( 0, 3.8, 0, 16, 0.8, { h: 4.1, kind: KIND.cane, side: KIND.cane, holes: [ { x, y: 0, z: 0, up, r } ] } ) );
			end( S, 0, 0, 82.8 );
			S.ring( 0, 0, 14, 5.9, 6 ); S.ring( 0, 0, 29.2, 1.8, 3 ); S.bananas( [ - 5, 0, 46.4 ], [ 5, 0, 46.4 ], 5 ); for ( let k = 0; k < 2; k ++ ) S.banana( 0, 0, 66 + k * 6 ); S.bunch( 0, 0, 29.2 );
			S.route( [ 0, 6.2, { v: 3, r: 0.6, wait: ( T ) => ! hole( T + 1.05, 0.5, - 4.1 ) } ], [ 0, 14, { v: 7, r: 0.9, wait: ( T ) => ! hole( T + 0.7, 0.5, 4.1 ) } ], [ 0, 21.5, { v: 6, r: 0.5, wait: ( T ) => ! hole( T + 1, - 0.55, - 4.1 ) } ], [ 0, 29.2, { v: 7, r: 0.9, wait: ( T ) => ! hole( T + 0.7, - 0.55, 4.1 ) } ], [ 0, 37.6, { v: 6, r: 1 } ],
				[ 0.2, 43, { v: 4, r: 0.9 } ], [ - 0.4, 49, { v: 4, r: 0.9 } ], [ 2.6, 55, { v: 3, r: 1 } ], ...D.map( ( d, k ) => [ d[ 2 ], Z( k ) - 2.2, { v: 5, r: 0.5, wait: ( T ) => abs( hx( k, T + 0.6 ) - d[ 2 ] ) < 0.45 } ] ), [ 0, 78, { v: 7 } ], [ 0, 88 ] );

		} },
		{ name: 'Rocky Road', limit: 120, make( S ) {

			const bob = ( T, k ) => 1.5 * sin( T * 1.05 - k * 1.5 ), lift = ( T ) => 5 * shuttle( T + 1, 2.6, 1.6 );
			pad( S, 0, 2, 0 );
			S.path( [ [ 0, 2, 3.5 ], [ 0, 2, 9 ] ], { w: 4.5 } );
			// marshmallows that bob, a lift with a mine on, lollipops that swing, a bounce, a cloud, and one more lollipop
			for ( let k = 0; k < 3; k ++ ) { S.moving( 0, 2, 12 + k * 5.2, ( T ) => ( { y: bob( T, k ) } ) ).disc( 0, 0, 0, 2.5, { h: 1.1, kind: KIND.stem, side: KIND.cloud } ); S.banana( 0, 3.4, 12 + k * 5.2 ); }
			S.box( 0, 0.6, 28, 7, 6 );
			const L = S.moving( 0, 0.6, 34, ( T ) => ( { y: lift( T ) } ) ); L.box( 0, 0, 0, 6, 5.6 ); L.mine( 2.3, 0, 1.8 );
			S.box( 0, 5.6, 40.4, 8, 7 ); S.mine( - 2.6, 5.6, 41 );
			S.path( [ [ 0, 5.6, 43.8 ], [ 0, 5.6, 65 ] ], { w: 3.6 } );
			const swing = ( z, w, o ) => { const m = S.moving( 0, 12.6, z, ( T ) => ( { roll: 0.75 * sin( T * w + o ) } ) ); m.box( 0, 0, 0, 0.22, 0.22, { h: 4.4, kind: KIND.stem, side: KIND.stem } ); m.box( 0, - 4.3, 0, 2.3, 0.7, { h: 2.3, kind: KIND.cane, side: KIND.cane } ); };
			swing( 49.4, 1.7, 0 ); swing( 55.4, 1.9, 1 ); swing( 61.4, 2.1, 2 );
			const past = ( w, o ) => ( T ) => { const a = sin( ( T + 0.6 ) * w + o ), v = cos( ( T + 0.6 ) * w + o ); return abs( a ) > 0.75 && a * v < 0.35 && a * v > - 0.35; };
			S.trampoline( 0, 5.3, 68.4, 2.7, 15 ); S.cloud( 0, 7.2, 76, 3.7, 15 );
			S.box( 0, 9.2, 86, 9, 10 ); S.lollipop( 0, 9.2, 86.4, { r: 1.7, speed: 1.6 } ); S.path( [ [ 0, 9.2, 91 ], [ 0, 9.2, 96 ] ], { w: 2.4 } ); end( S, 0, 9.2, 99.8 );
			for ( const z of [ 46.4, 52.4, 58.4, 64 ] ) S.banana( 0, 5.6, z ); S.banana( 0, 8, 68.4 ); S.banana( 0, 9.8, 76 ); S.bunch( - 3.2, 9.2, 89 );
			const step = ( k ) => ( T ) => { const d = ( k < 0 ? 0 : bob( T, k ) ) - ( k > 1 ? - 1.4 : bob( T + 0.6, k + 1 ) ); return d > 0.05 && d < 2.6 && ( k > 1 || k < 0 || bob( T + 0.4, k ) > bob( T + 0.4, k + 1 ) ); };
			S.route( [ 0, 7.8, { v: 5, r: 0.7, wait: step( - 1 ) } ], ...[ 0, 1, 2 ].map( ( k ) => [ 0, 12.5 + k * 5.2, { v: 6, r: 0.8, wait: step( k ) } ] ), [ - 1, 29.4, { v: 5, r: 0.8, wait: ( T ) => lift( T ) < 0.01 && lift( T + 1 ) < 0.02 } ], [ - 1, 34, { v: 6, r: 0.7, wait: ( T ) => lift( T ) > 4.99 && lift( T + 0.7 ) > 4.9 } ], [ 0.6, 39.6, { v: 4 } ],
				...[ [ 46.8, 1.7, 0 ], [ 52.8, 1.9, 1 ], [ 58.8, 2.1, 2 ] ].map( ( [ z, w, o ] ) => [ 0, z, { v: 5, r: 0.5, wait: past( w, o ) } ] ), [ 0, 63.6, { v: 6 } ], [ 0, 68.4, { land: 5.3 } ], [ 0, 76, { land: 7.2 } ], [ 0, 83.2, { land: 9.2, r: 1.8 } ], [ 3.2, 84.6, { v: 3, r: 0.7 } ], [ 3.2, 88, { v: 3, r: 0.7 } ], [ 0, 90.6, { v: 3, r: 0.6 } ], [ 0, 95, { v: 4 } ], [ 0, 105 ] );

		} },
		{ name: 'Taffy Twist', limit: 110, make( S ) {

			// two screws of taffy: hop on as an end comes round, keep to the bottom and go along with it, through the holes in the lollipops, or beside the ones that face you; the second turns the other way, faster
			pad( S, 0, 0.1, 0 );
			const R = 7, w = 7, P = 12, W = [ { z: 11, speed: 0.95, hand: 1, turns: 4, pops: [ [ 0.7, 0 ], [ 1.4, 0.9 ], [ 2.1, 0, PI / 2 ], [ 2.75, - 0.9 ], [ 3.4, 0 ] ] }, { z: 75, speed: 1.15, hand: - 1, turns: 4, pops: [ [ 0.65, 0.9 ], [ 1.25, 0, PI / 2 ], [ 1.8, - 0.9 ], [ 2.35, 0.9 ], [ 2.9, 0, PI / 2 ], [ 3.45, 0 ] ] } ];
			S.path( [ [ 0, 0.1, 3.5 ], [ 0, 0.1, W[ 0 ].z - w / 2 - 0.1 ] ], { w: 5 } );
			const D = - 0.46; // (the decks: just under where a ribbon ends, so running out of it is a small drop)
			// (a tongue out over where each one starts, to wait on and roll off)
			for ( const o of W ) { S.box( 0, 0.3, o.z - 2.6, 3.4, 3.4, { h: 0.1 } ); S.path( [ [ 0, o === W[ 0 ] ? 0.1 : D, o.z - 7.6 ], [ 0, 0.3, o.z - 4.3 ] ], { w: 3.4 } ); }
			for ( const o of W ) S.spiral( 0, 0, o.z, { R, w, P, ...o } );
			// (where one lets you off)
			const off = ( o ) => o.z + o.turns * P + w / 2 - 0.5;
			S.box( 0, D, ( off( W[ 0 ] ) - 5 + W[ 1 ].z - w / 2 - 0.1 ) / 2, 8, W[ 1 ].z - w / 2 - 0.1 - off( W[ 0 ] ) + 5 );
			S.box( 0, D, off( W[ 1 ] ) + 3.5, 9, 17 ); S.goal( 0, D, off( W[ 1 ] ) + 9, 0 );
			for ( const o of W ) for ( let k = 0; k < 6; k ++ ) S.banana( 0, 0, o.z + 3 + k * 7.6 ); S.bunch( 2.6, D, 66 );
			// (for the bot: along with the turn it's on, in the middle of the next hole)
			const at = ( o ) => ( T, b ) => { const u = ( ( o.speed * T / ( 2 * PI ) ) % 1 + 1 ) % 1, k = Math.round( ( b.z - o.z ) / P - u ), t = u + max( 0, min( o.turns - 1, k ) ), n = o.pops.find( ( p ) => p[ 0 ] > t - 0.02 ); return [ 0, o.z + P * t + ( n && n[ 0 ] - t < 0.45 ? n[ 1 ] + ( n[ 2 ] ? 2 : 0 ) : 0 ) + ( t > o.turns - 0.3 ? 8 : 0 ) ]; };
			const ready = ( o ) => ( T ) => { const u = ( ( o.speed * T / ( 2 * PI ) ) % 1 + 1 ) % 1; return u > 0.99 || u < 0.08; };
			S.route( ...W.flatMap( ( o, i ) => [ [ 0, o.z - 2, { v: 3, r: 0.5, wait: ready( o ) } ], [ 0, 0, { v: 6, wait: () => false, at: at( o ), on: ( b ) => b.z > off( o ) + 0.4 } ] ] ), [ 0, off( W[ 1 ] ) + 13 ] );

		} },
		{ name: 'Sugar Crash', limit: 150, make( S ) {

			pad( S, 0, 44, 0 );
			// a coaster of a start, off it through a doughnut
			const t = S.track( 0, 44, 3.4, { w: 5.2 } );
			t.go( 7 ).go( 42, { rise: - 24, fruit: 4 } ).go( 8 ).go( 44, { loop: 1, shift: 7, fruit: 3 } ).go( 24, { boost: true } ).go( 64, { turn: PI / 2, bank: 1.35, fruit: 3 } ).go( 26, { by: 0.6 } ).go( 24, { by: 0.6, fruit: 2, open: [ - 1, 0, 0.25, 0.75 ], mines: [ [ 0, - 0.6 ], [ 1, - 0.6 ] ] } )
				.go( 28, { boost: true, by: 0 } ).go( 64, { turn: - PI / 2, bank: 1.35, fruit: 2 } ).go( 50, { roll: 1, heart: 1.5, fruit: 3 } ).go( 26, { boost: true } ).go( 24, { pitch: 0.45 } );
			S.route( [ 0, 0, { track: t, v: 30 } ] );
			const { x, y, z } = t.end(), Y = y - 6;
			S.donut( x, y + 2.9, z + 12, { R: 4.6, r: 1.25, speed: 0.3 } ); S.bunch( x, y + 2, z + 12 );
			// a long deck: cut out, two walls that slide, then clouds up to a last road of lollipops
			S.box( x, Y, z + 41, 16, 78, { holes: [ { x: x - 4, z: z + 54, flat: 'heart', r: 1.9 }, { x: x + 4, z: z + 54, flat: 'heart', r: 1.9 } ] } ); S.wall( x, Y, z + 1.8, 16, 0.5, 1.2 );
			const D = [ [ 'monkey', 1.8, 1 ], [ 'star', 2.1, 1.15 ] ], hx = ( k, T ) => x + 2.4 * sin( T * D[ k ][ 2 ] + k * 2 ), Z = ( k ) => z + 63 + k * 7;
			D.forEach( ( [ up, r, w ], k ) => S.moving( x, Y, Z( k ), ( T ) => ( { x: 2.4 * sin( T * w + k * 2 ) } ) ).box( 0, 3.8, 0, 21, 0.8, { h: 4.1, kind: KIND.cane, side: KIND.cane, holes: [ { x: 0, y: 0, z: 0, up, r } ] } ) );
			const C = ( k ) => [ x + ( k % 2 ? 0.9 : - 0.9 ), Y - 0.2 + k * 1.9, z + 84.4 + k * 7 ];
			for ( let k = 0; k < 3; k ++ ) { S.cloud( ...C( k ), 3.8, 15 ); const [ a, b, c ] = C( k ); S.banana( a, b + 2.4, c ); }
			const y1 = Y + 5.4, z1 = z + 106.6;
			S.box( x, y1, z1 + 15, 7.6, 34 ); const lp = [ [ - 1.6, 9 ], [ 1.6, 16 ], [ - 1.6, 23 ] ]; lp.forEach( ( [ a, d ], k ) => S.lollipop( x + a, y1, z1 + d, { speed: ( k % 2 ? - 1 : 1 ) * 1.5, phase: k } ) ); S.mine( x + 2.9, y1, z1 + 12.6 ); S.mine( x - 1.9, y1, z1 + 19.4 );
			S.goal( x, y1, z1 + 29, 0 ); S.wall( x, y1, z1 + 31.8, 7.6, 0.5, 1.4 );
			S.bananas( [ x - 4, Y, z + 46 ], [ x + 4, Y, z + 46 ], 4 ); S.banana( x + 2, y1, z1 + 9 ); S.banana( x - 2, y1, z1 + 16 ); S.banana( x + 2, y1, z1 + 23 );
			S.route( [ x, z + 46, { v: 16, on: ( b ) => b.z > z + 44 } ], [ x, z + 58, { v: 6 } ], ...[ 0, 1 ].map( ( k ) => [ x, Z( k ) - 2.4, { v: 5, r: 0.6, wait: ( T ) => abs( hx( k, T + 0.65 ) - x ) < 0.5 } ] ), [ x - 0.8, z + 78, { v: 5, r: 1 } ], ...[ 0, 1, 2 ].map( ( k ) => [ C( k )[ 0 ], C( k )[ 2 ], { land: C( k )[ 1 ] } ] ), [ x, z1 + 2, { land: y1, r: 1.6 } ],
				[ x, z1 + 5, { v: 3, r: 0.7 } ], [ x + 2, z1 + 9, { v: 4, r: 0.7 } ], [ x, z1 + 12.6, { v: 4, r: 0.8 } ], [ x - 2, z1 + 16, { v: 4, r: 0.7 } ], [ x + 0.9, z1 + 19.6, { v: 4, r: 0.6 } ], [ x + 2, z1 + 23, { v: 4, r: 0.7 } ], [ x, z1 + 31 ] );

		} }
	] },
	{ name: 'Sky High', level: 'Windy', theme: 'sky', stages: [
		{ name: 'Lift Off', limit: 80, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 8.2 ] ], { w: 5 } );
			// up, up, and over: a fan in the floor lifts; roll straight on into a ring of wind at the edge, and it takes you across
			lift( S, 0, 0, 10.8, 6 ); S.box( 0, 4.8, 18.2, 8, 9.6 );
			lift( S, 0, 4.8, 25.6, 6 ); S.box( 0, 9.6, 36, 10, 15.4 );
			S.gust( 0, 12.7, 44.3, { yaw: 0, len: 19, v: 14 } ); for ( let k = 0; k < 5; k ++ ) S.fruit( [ 0, 12.3, 54 + k * 2 ] ); S.bananas( [ 0, 9.6, 33 ], [ 0, 9.6, 40 ], 3 );
			ramp( S, 0, 8.6, 74, 20, { mouth: 9 } ); S.box( 0, 8.6, 68, 9, 12 );
			landing( S, 0, 5.6, 142, 12, 34 );
			S.bananas( [ 0, 4.8, 15.4 ], [ 0, 4.8, 20.6 ], 3 ); S.bunch( 0, 11.4, 97 ); S.bananas( [ 0, 5.6, 119 ], [ 0, 5.6, 131 ], 5 );
			S.route( [ 0, 7, { v: 5 } ], rise( 0, 10.8, 5.7 ), [ 0, 18 ], rise( 0, 25.6, 10.5 ), [ 0, 30.4, { v: 5 } ], [ 0, 66, past( 64, 13 ) ], [ 0, 93, past( 95, 20 ) ], [ 0, 122, past( 116, 18 ) ], [ 0, 146, { v: 9 } ] );

		} },
		{ name: 'Long Jump', limit: 80, make( S ) {

			pad( S, 0, 40, 0 );
			// speed pad, ramp, and off: each jump longer than the last, the longest through rings of wind that carry it on
			ramp( S, 0, 40, 3.4, 20, { mouth: 7 } );
			S.box( 0, 37, 49, 12, 32 ); S.fruit( [ 0, 43.2, 27 ] ); S.fruit( [ 0, 42.8, 31 ] ); S.bananas( [ 0, 37, 46 ], [ 0, 37, 60 ], 5 );
			ramp( S, 0, 37, 64.9, 24, { mouth: 11.6 } );
			S.box( 0, 31, 120, 12, 40 ); S.fruit( [ 0, 40.6, 92 ] ); S.fruit( [ 0, 39.3, 98 ] ); S.bananas( [ 0, 31, 128 ], [ 0, 31, 138 ], 4 );
			ramp( S, 0, 31, 139.9, 26, { mouth: 11.6 } );
			for ( const [ z, y ] of [ [ 167, 35 ], [ 199, 34 ] ] ) { S.gust( 0, y, z, { yaw: 0, len: 30, v: 24 } ); for ( const d of [ 6, 13, 20 ] ) S.fruit( [ 0, y, z + d ] ); }
			landing( S, 0, 27, 278, 16, 44 ); S.bunch( 0, 27, 256 );
			S.route( [ 0, 21, past( 24, 20 ) ], [ 0, 60, past( 58, 18 ) ], [ 0, 83, past( 86, 24 ) ], [ 0, 134, past( 132, 22 ) ], [ 0, 158, past( 161, 26 ) ], [ 0, 230, past( 236, 24 ) ], [ 0, 282, { v: 10 } ] );

		} },
		{ name: 'Up in the Clouds', limit: 100, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 4.5 } );
			const X = ( k, T ) => 1.3 * sin( T * 0.7 + k * 1.1 );
			S.cloud( - 1, - 0.2, 11.6, 3.7, 15 ); S.cloud( 1, 2.4, 18.8, 3.7, 15 ); S.banana( 1, 4.6, 19.5 );
			// off a cloud into the wind, and up
			lift( S, 0, 3.4, 27, 8, 2.9 ); S.box( 0, 10.1, 35, 9, 9 );
			for ( let k = 0; k < 3; k ++ ) { S.moving( 0, 9.9, 44.6 + k * 7.8, ( T ) => ( { x: X( k, T ) } ) ).cloud( 0, 0, 0, 4 ); S.banana( 0, 12.4, 44.6 + k * 7.8 ); }
			S.box( 0, 10.1, 68.6, 10, 8 );
			// from one fan's wind into the next one's, higher each time
			for ( let k = 0; k < 3; k ++ ) lift( S, k % 2 ? 1 : - 1, 9.8, 76 + k * 6, 3.2 + k * 1.8, 3 );
			S.box( 0, 15, 97, 10, 11 ); ramp( S, 0, 15, 102.4, 22, { mouth: 9 } ); landing( S, 0, 9, 176, 14, 42 );
			S.bunch( 0, 17.6, 128 ); S.bananas( [ 0, 10.1, 32.5 ], [ 0, 10.1, 37.5 ], 3 ); S.bananas( [ 0, 9, 148 ], [ 0, 9, 164 ], 5 );
			S.route( [ - 0.8, 6, { v: 5 } ], [ - 1, 11.6, { land: - 0.2 } ], [ 1, 18.8, { land: 2.4 } ], [ 0, 27, { v: 6, r: 1.4, wait: ( T, b ) => b.y > 10.9 } ], [ 0, 34.6, { v: 5 } ], [ 0, 38.4, { v: 3, r: 0.8, wait: ( T ) => abs( X( 0, T + 1 ) ) < 1 } ], ...[ 0, 1, 2 ].map( ( k ) => [ 0, 0, { land: 9.9, at: ( T, b, t = 0 ) => [ X( k, T + t ), 44.6 + k * 7.8 ] } ] ), [ 0, 68, { land: 10.1, r: 2.4 } ],
				...[ 0, 1, 2 ].map( ( k ) => rise( k % 2 ? 1 : - 1, 76 + k * 6, 12.9 + k * 1.8 ) ), [ 0, 96, { v: 6 } ], [ 0, 120, past( 123, 22 ) ], [ 0, 158, past( 150, 18 ) ], [ 0, 180, { v: 9 } ] );

		} },
		{ name: 'Propeller Alley', limit: 110, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 8.6 ] ], { w: 5 } );
			// round a floor between two blades, past two that turn across the way, round another faster, and a jump under one more
			const one = { z: 16.6, w: 0.75, n: 2 }, two = { z: 57, w: - 0.95, n: 2 };
			S.disc( 0, 0, one.z, 8.5 ); S.propeller( 0, 0, one.z, { reach: 8, speed: one.w, arms: 2 } ); S.ring( 0, 0, one.z, 6, 8 );
			S.path( [ [ 0, 0, 24.6 ], [ 0, 0, 49 ] ], { w: 5 } );
			S.propeller( 0, 2.6, 32, { reach: 4.6, speed: 1.2, arms: 2, upright: true } ); S.propeller( 0, 2.6, 41, { reach: 4.6, speed: - 1.2, arms: 2, upright: true, phase: 0.6 } );
			S.bananas( [ 1.8, 0, 35 ], [ 1.8, 0, 38 ], 3 ); S.bunch( - 1.8, 0, 46 );
			S.disc( 0, 0, two.z, 8.5 ); S.propeller( 0, 0, two.z, { reach: 8, speed: two.w, arms: 2 } ); S.ring( 0, 0, two.z, 6, 8 );
			S.path( [ [ 0, 0, 65 ], [ 0, 0, 71 ] ], { w: 5 } );
			ramp( S, 0, 0, 71, 24 ); S.propeller( 0, 11.5, 106, { reach: 6.4, speed: 1.6, arms: 3, upright: true } );
			landing( S, 0, - 6, 156, 14, 48 );
			const mid = ( p, T, k ) => { const a = p.w * T + ( p.w > 0 ? 1 : - 1 ) * PI / 2 + k * PI; return [ cos( a ) * 5.5, p.z - sin( a ) * 5.5 ]; }, near = ( p, T, k ) => Math.hypot( mid( p, T, k )[ 0 ], mid( p, T, k )[ 1 ] - p.z + 5.5 ); let k = 0;
			const round = ( p, side ) => [ [ 0, p.z - 9.2, { v: 5, r: 0.6, wait: ( T ) => { k = near( p, T, 0 ) < near( p, T, 1 ) ? 0 : 1; return near( p, T, k ) < 2.2 && mid( p, T, k )[ 0 ] * side < 0; } } ], [ 0, 0, { v: 3, at: ( T ) => mid( p, T, k ), on: ( b ) => b.z > p.z + 4 } ], [ 0, p.z + 10.4, { v: 7, on: ( b ) => b.z > p.z + 8.9 } ] ];
			const thru = ( z, w, ph ) => { const q = ( T ) => ( ( ( w > 0 ? ph + w * T : - ph - w * T ) % PI ) + PI ) % PI; return [ [ 1.6, z - 2.8, { v: 5, r: 0.5, wait: ( T ) => { const a = q( T ); return w > 0 ? a > 1.85 && a < 2.3 : a > 1.1 && a < 1.5; } } ], [ 1.6, z + 2.4, { v: 8 } ] ]; };
			S.route( ...round( one, 1 ), ...thru( 32, 1.2, 0 ), ...thru( 41, - 1.2, 0.6 ), [ 0, 46.4, { v: 5 } ], ...round( two, - 1 ), [ 0, 89, past( 92, 24 ) ], [ 0, 134, past( 130, 22 ) ], [ 0, 160, { v: 9 } ] );

		} },
		{ name: 'Blown Off Course', limit: 120, make( S ) {

			pad( S );
			// gusts across a bare road, then a gale down it: it comes and goes, and it can't get at you behind a wall
			const gust = ( on, off, p = 0 ) => ( T ) => { const P = on + off, t = ( ( T + p ) % P + P ) % P; return t < off ? 0 : min( 1, ( t - off ) * 4, ( P - t ) * 4 ); }, calm = ( g, s ) => ( T ) => { for ( let t = 0; t <= s; t += 0.1 ) if ( g( T + t ) > 0 ) return false; return true; };
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 36 ] ], { w: 7.4 } );
			const side = [ [ 11, - 1, 0 ], [ 20, 1, 1.6 ], [ 29, - 1, 3 ] ].map( ( [ z, s, p ] ) => { const g = gust( 1.6, 3.2, p ); S.fan( s * 7.6, - 0.9, z, { yaw: - s * PI / 2, r: 2.3, len: 16, v: 11, push: 18, blow: g } ); return [ z, g ]; } );
			S.path( [ [ 0, 0, 35.5, 13 ], [ 0, 0, 65.5, 13 ] ], { rail: 2 } ); S.box( 0, 0, 70.2, 13, 9.6 ); const gale = gust( 1.8, 3.6 ), WALLS = [ [ - 2.7, 44 ], [ 2.7, 53 ], [ - 2.7, 62 ] ];
			for ( const [ x, z ] of WALLS ) S.wall( x, 0, z, 5, 0.6, 1.7 );
			for ( const x of [ - 2.7, 2.7 ] ) S.fan( x, 0, 76.6, { yaw: PI, r: 2.4, len: 42, v: 11, push: 16, blow: gale, lee: WALLS.map( ( [ x, z ] ) => [ x - 2.6, x + 2.6, z - 5, z ] ) } );
			S.path( [ [ 6.4, 0, 69 ], [ 10, 0, 69.6 ], [ 14, 0, 73 ], [ 14, 0, 79 ] ], { w: 6, rail: 2 } );
			ramp( S, 14, 0, 79, 24 ); landing( S, 14, - 5, 162, 14, 50 );
			S.bananas( [ 0, 0, 14 ], [ 0, 0, 17 ], 2 ); S.bananas( [ 0, 0, 23 ], [ 0, 0, 26 ], 2 ); for ( const [ x, z ] of WALLS ) S.bananas( [ x, 0, z - 4.4 ], [ x, 0, z - 1.8 ], 2 ); S.fruit( [ 14, 3.5, 100 ] ); S.fruit( [ 14, 3.5, 103 ] ); S.bananas( [ 14, - 5, 132 ], [ 14, - 5, 141 ], 4 ); S.bunch( 14, - 5, 145 );
			const hide = ( [ x, z ] ) => [ x, z - 1.6, { v: 7, r: 0.8, wait: calm( gale, 2 ) } ];
			S.route( ...side.flatMap( ( [ z, g ] ) => [ [ 0, z - 3.4, { v: 6, r: 0.6, wait: calm( g, 1.5 ) } ], [ 0, z + 3, { v: 8 } ] ] ), [ 0, 35, { v: 4, r: 0.8, wait: calm( gale, 2 ) } ], hide( WALLS[ 0 ] ), [ 0.8, 45, { v: 7, r: 0.8 } ], hide( WALLS[ 1 ] ), [ - 0.8, 54, { v: 7, r: 0.8 } ], hide( WALLS[ 2 ] ), [ 1, 63.6, { v: 7, r: 1 } ], [ 5, 69, { v: 6, r: 1 } ], [ 10, 69.8, { v: 5 } ], [ 13.8, 74, { v: 5 } ], [ 14, 97, past( 99, 24 ) ], [ 14, 140, past( 134, 22 ) ], [ 14, 166, { v: 9 } ] );

		} },
		{ name: 'Jet Stream', limit: 110, make( S ) {

			pad( S, 0, 12, 0 );
			// off a ramp into a stream, round two corners of it, and down
			ramp( S, 0, 12, 3.4, 20, { mouth: 7 } );
			S.gust( 0, 14.6, 30, { yaw: 0, len: 34, v: 12 } ); S.fan( - 5.6, 12.4, 64, { yaw: PI / 2, len: 36, v: 12, r: 3, carry: true } ); S.fan( 30.4, 12.4, 58.4, { yaw: 0, len: 36, v: 13, r: 3, carry: true } );
			for ( const d of [ 6, 13, 20, 27 ] ) { S.fruit( [ 0, 14.6, 35 + d * 0.9 ] ); S.fruit( [ d, 15.7, 64 ] ); S.fruit( [ 30.4, 15.7, 66 + d ] ); }
			S.box( 30.4, 12, 106, 11, 24 );
			// flat out from here: hop, hop, up a long hill with the pads behind you, and off its top through the wind
			S.path( [ [ 30.4, 12, 117.8, 6 ], [ 30.4, 12, 123, 5 ] ] ); S.boost( 30.4, 12, 120, { v: 15, w: 4 } );
			S.box( 30.4, 10.4, 134.6, 8, 16.8 ); S.boost( 30.4, 10.4, 140.6, { v: 15, w: 6 } ); S.box( 30.4, 8.6, 153.8, 9, 16.4 );
			S.path( [ [ 30.4, 8.6, 161.8, 8 ], [ 30.4, 8.6, 166, 7 ], [ 30.4, 9.4, 170, 7 ], [ 30.4, 15.6, 190, 7 ], [ 30.4, 16.4, 194, 7 ], [ 30.4, 16.4, 198.2, 8.6 ] ], { rail: 2 } ); S.boost( 30.4, 8.6, 164.2, { v: 24, w: 5.6 } ); S.bananas( [ 30.4, 8.6, 150 ], [ 30.4, 8.6, 160 ], 4 );
			ramp( S, 30.4, 16.4, 198, 26, { mouth: 8.6 } ); S.gust( 30.4, 20, 225.5, { yaw: 0, len: 32, v: 24 } ); landing( S, 30.4, 11, 326.5, 16, 66 );
			S.bunch( 30.4, 20, 236.5 ); S.bananas( [ 30.4, 12, 100 ], [ 30.4, 12, 114 ], 5 ); S.bananas( [ 30.4, 11, 290 ], [ 30.4, 11, 312 ], 6 );
			S.route( [ 0, 21, past( 24, 20 ) ], [ 0, 62, past( 60, 12 ) ], [ 28, 64, { v: 12, on: ( b ) => b.x > 26 } ], [ 30.4, 104, past( 97, 12 ) ], [ 30.4, 126, past( 128, 15 ) ], [ 30.4, 146, past( 148, 15 ) ], [ 30.4, 190, past( 192, 24 ) ], [ 30.4, 215, past( 218, 26 ) ], [ 30.4, 258, past( 264, 24 ) ], [ 30.4, 330, { v: 10 } ] );

		} },
		{ name: 'Loop the Sky', limit: 90, make( S ) {

			pad( S, 0, 50, 0 );
			// down, over, and over again, a ring of wind before each loop; off the end, through one more, and two loops running
			const t = S.track( 0, 50, 3.4, { kind: KIND.glide } );
			t.go( 6 ).go( 32, { rise: - 14, fruit: 4 } ).go( 14, { gust: 35 } ).go( 42, { loop: 1, shift: 6.5, fruit: 5 } ).go( 16, { boost: true } ).go( 42, { loop: 1, shift: - 6.5, fruit: 5 } ).go( 14, { gust: 35 } )
				.go( 46, { turn: PI / 2, bank: 1.4, fruit: 4 } ).go( 46, { turn: - PI / 2, bank: 1.4, fruit: 4 } ).go( 14, { boost: true } ).go( 18, { pitch: 0.3 } );
			S.route( [ 0, 0, { track: t, v: 30 } ] );
			const e = t.end(), X = e.x, Z = e.z, y = e.y - 3;
			S.gust( X, e.y + 2.6, Z + 9, { yaw: 0, len: 26, v: 24 } ); S.fruit( [ X, e.y + 1, Z + 17 ] ); S.fruit( [ X, e.y + 1.8, Z + 25 ] );
			S.path( [ [ X, y, Z + 34, 12 ], [ X, y, Z + 74, 12 ], [ X, y, Z + 84, 4.6 ] ], { rail: 2 } );
			const u = S.track( X, y, Z + 84, { kind: KIND.glide } );
			u.go( 10, { boost: true } ).go( 16, { gust: 35 } ).go( 88, { loop: 2, shift: 13, fruit: 8 } ).go( 16, { boost: true } ).go( 40, { roll: 1, heart: 1.4, fruit: 4, bunch: true } ).go( 10 );
			S.route( [ X, Z + 60, past( Z + 58, 20 ) ], [ X, Z + 85, past( Z + 84.5, 12 ) ] ); run( S, u );

		} },
		{ name: 'Barrel Roll', limit: 90, make( S ) {

			pad( S, 0, 46, 0 );
			// round and round about the way ahead, along walls with half their floor gone, the wind behind you
			const t = S.track( 0, 46, 3.4, { kind: KIND.glide, w: 5 } );
			t.go( 6 ).go( 34, { rise: - 15, fruit: 4 } ).go( 12, { gust: 35 } ).go( 44, { roll: 1, heart: 1.5, fruit: 4 } ).go( 14, { boost: true } ).go( 44, { roll: - 1, heart: 1.5, fruit: 4 } ).go( 18, { gust: 35, by: 0.6 } )
				.go( 28, { by: 0.6, open: [ - 1, 0.1 ], fruit: 3 } ).go( 24, { by: - 0.6, boost: true } ).go( 28, { by: - 0.6, open: [ - 0.1, 1 ], fruit: 3 } ).go( 18, { gust: 35, by: 0 } )
				.go( 90, { turn: PI, bank: 1.45, rise: 5, fruit: 6 } ).go( 14, { boost: true } ).go( 90, { turn: - PI, bank: 1.45, rise: - 8, fruit: 6 } ).go( 14, { gust: 35 } ).go( 84, { roll: 2, heart: 1.2, fruit: 6, bunch: true } ).go( 10 );
			S.route( [ 0, 0, { track: t, v: 30 } ] ); run( S, t, false );

		} },
		{ name: 'Balloon Bounce', limit: 100, make( S ) {

			pad( S, 0, 21.4, 0 );
			S.path( [ [ 0, 21.4, 3.5 ], [ 0, 21.4, 8 ] ], { w: 5 } );
			// from balloon to balloon, up; then off a ramp right over a big one: come down short, and it throws you on
			const B = [ [ 0, 20.8, 13.6 ], [ 1, 23.1, 22.4 ], [ - 0.8, 25.4, 30.8 ] ], bob = ( T, k ) => 0.7 * sin( T * 0.8 + k * 2 );
			for ( const [ x, y, z ] of B ) { S.balloon( x, y, z, { r: 4.8, v: 16.5 } ); if ( y > 21 ) S.banana( x, y + 2.6, z ); }
			S.box( 0, 26.6, 42.6, 10, 12 ); S.bananas( [ 0, 26.6, 41 ], [ 0, 26.6, 47 ], 3 ); S.bananas( [ 0, 21, 100 ], [ 0, 21, 114 ], 4 ); S.bananas( [ 0, 20, 194 ], [ 0, 20, 212 ], 5 );
			ramp( S, 0, 26.6, 48.4, 21, { mouth: 9.6 } ); S.balloon( 0, 24, 77, { r: 6, v: 17 } );
			S.box( 0, 21, 102.75, 13, 36.5 );
			// ones that rise and sink, and the wind off the last
			for ( let k = 0; k < 3; k ++ ) { S.balloon( 0, 19.8, 126.6 + k * 9.4, { r: 4.5, v: 16, move: ( T ) => ( { y: bob( T, k ) } ) } ); S.banana( 0, 23.8, 129 + k * 9.4 ); }
			S.gust( 0, 24, 153, { yaw: 0, len: 32, v: 20, r: 4 } ); for ( const d of [ 12, 19, 26 ] ) S.fruit( [ 0, 24, 153 + d ] );
			S.box( 0, 20, 202, 13, 34 ); ramp( S, 0, 20, 218.9, 26, { mouth: 12.6 } ); S.balloon( 0, 17, 252, { r: 6, v: 18 } ); S.balloon( 0, 14, 268, { r: 6, v: 18 } );
			landing( S, 0, 12, 316, 16, 52 ); S.bunch( 0, 12, 303 );
			S.route( [ 0, 7, { v: 5 } ], ...B.map( ( [ x, y, z ] ) => [ x, z, { land: y } ] ), [ 0, 41, { land: 26.6, r: 2.4 } ], [ 0, 46, { v: 6 } ], [ 0, 66, past( 69, 21 ) ], [ 0, 100, past( 98, 16 ) ], [ 0, 119, { v: 5, r: 1 } ], ...[ 0, 1, 2 ].map( ( k ) => [ 0, 126.6 + k * 9.4, { land: 19.8 } ] ), [ 0, 175, past( 186, 18 ) ], [ 0, 212, past( 210, 14 ) ], [ 0, 236, past( 240, 26 ) ], [ 0, 280, past( 284, 22 ) ], [ 0, 320, { v: 10 } ] );

		} },
		{ name: 'Tornado Alley', limit: 120, make( S ) {

			pad( S, 0, 50, 0 );
			// round and down a great one on a track; then into two that take you: round, up, and off toward the next
			const t = S.track( 0, 50, 3.4, { kind: KIND.glide } );
			t.go( 6 ).go( 28, { rise: - 9, fruit: 3 } ).go( 14, { gust: 35 } ); const i0 = t.F.length; t.go( 250, { turn: - 4 * PI, bank: 1.42, rise: - 19, ease: 0.1, fruit: 12 } ); const i1 = t.F.length;
			const xs = t.F.slice( i0, i1 ).map( ( f ) => f.p[ 0 ] ), zs = t.F.slice( i0, i1 ).map( ( f ) => f.p[ 2 ] ), y1 = t.F.at( - 1 ).p[ 1 ];
			S.tornado( ( min( ...xs ) + max( ...xs ) ) / 2, y1 - 14, ( min( ...zs ) + max( ...zs ) ) / 2, { r: 11, h: 46, show: true } );
			t.go( 14, { boost: true } ).go( 12 ); S.route( [ 0, 0, { track: t, v: 30 } ] );
			const e = t.end(), y = e.y, X = e.x, Z = e.z;
			S.path( [ [ X, y, Z, 4.6 ], [ X, y, Z + 8, 11 ], [ X, y, Z + 40, 11 ] ], { rail: 2 } ); S.bananas( [ X, y, Z + 14 ], [ X, y, Z + 36 ], 5 );
			const one = Z + 47, two = one + 48, Q = 7.3;
			S.tornado( X, y - 1, one, { r: 7, h: 15, out: 0, hand: 1 } );
			S.box( X - Q, y + 10, one + 25.5, 17, 31 ); S.ring( X - Q, y + 10, one + 22, 3, 5 );
			S.tornado( X - Q, y + 9, two, { r: 7, h: 17, out: 0, hand: - 1 } );
			S.box( X, y + 22, two + 25, 17, 30 ); S.bunch( X, y + 22, two + 36 );
			ramp( S, X, y + 22, two + 39.9, 26, { mouth: 12 } ); S.gust( X, y + 25.6, two + 67, { yaw: 0, len: 32, v: 24 } ); S.fruit( [ X, y + 25.6, two + 78 ] ); S.fruit( [ X, y + 25.6, two + 88 ] );
			landing( S, X, y + 17, two + 146, 16, 44 );
			S.route( [ X, Z + 38, { v: 7 } ], [ X, one, { v: 7, on: ( b ) => b.z > one + 9 } ], [ X - Q, one + 34, { v: 7 } ], [ X - Q, two, { v: 7, on: ( b ) => b.z > two + 9 } ], [ X, two + 32, { v: 8, r: 2 } ], [ X, two + 58, past( two + 60, 26 ) ], [ X, two + 110, past( two + 112, 24 ) ], [ X, two + 150, { v: 10 } ] );

		} },
		{ name: 'Eye of the Storm', limit: 150, make( S ) {

			pad( S, 0, 10, 0 );
			const gust = ( T ) => { const t = ( T % 4.6 ); return t < 2.8 ? 0 : min( 1, ( t - 2.8 ) * 4, ( 4.6 - t ) * 4 ); }, calm = ( T ) => { const t = T % 4.6; return t < 1.2; };
			ramp( S, 0, 10, 3.4, 22, { mouth: 7 } ); S.gust( 0, 12.6, 31, { yaw: 0, len: 30, v: 20 } ); for ( const d of [ 11, 17, 23 ] ) S.fruit( [ 0, 12.6, 31 + d ] );
			S.box( 0, 8, 80, 12, 30 );
			// a floor swept by blades, with a fan's wind up the far side of it
			lift( S, 0, 8, 97.8, 9 ); const two = { z: 117, w: 0.65 };
			S.box( 0, 15.6, 104.9, 8, 8.4 ); S.disc( 0, 15.6, two.z, 8.5 ); S.propeller( 0, 15.6, two.z, { reach: 8, speed: two.w, arms: 2 } ); S.ring( 0, 15.6, two.z, 6, 6 );
			// a road with a gust across it, clouds, up again
			S.path( [ [ 0, 15.6, 125 ], [ 0, 15.6, 140.4 ] ], { w: 6.4 } ); S.fan( - 7.4, 14.7, 132.4, { yaw: PI / 2, r: 2.3, len: 16, v: 11, push: 18, blow: gust } );
			for ( let k = 0; k < 3; k ++ ) { S.cloud( k % 2 ? 1.4 : - 1.4, 15.4 + k * 1.8, 144.8 + k * 7, 3.7, 15 ); S.banana( k % 2 ? 1.4 : - 1.4, 18 + k * 1.8, 144.8 + k * 7 ); }
			S.box( 0, 20.6, 168.4, 10, 13 );
			ramp( S, 0, 20.6, 174.8, 26, { mouth: 9.6 } ); for ( const [ z, y ] of [ [ 202.4, 24 ], [ 234.4, 23 ] ] ) { S.gust( 0, y, z, { yaw: 0, len: 30, v: 24 } ); for ( const d of [ 8, 16 ] ) S.fruit( [ 0, y, z + d ] ); }
			S.propeller( 0, 31, 268.4, { reach: 6.4, speed: 1.4, arms: 3, upright: true } ); landing( S, 0, 13, 315.4, 16, 44 );
			S.bunch( 0, 13, 291.4 ); S.bananas( [ 0, 8, 76 ], [ 0, 8, 92 ], 5 );
			const mid = ( T, k ) => { const a = two.w * T + PI / 2 + k * PI; return [ cos( a ) * 5.5, two.z - sin( a ) * 5.5 ]; }, near = ( T, k ) => Math.hypot( mid( T, k )[ 0 ], mid( T, k )[ 1 ] - two.z + 5.5 ); let k = 0;
			S.route( [ 0, 21, past( 24, 22 ) ], [ 0, 74, past( 72, 16 ) ], [ 0, 88, { v: 6 } ], rise( 0, 97.8, 16.5 ), [ 0, 107.6, { v: 4, r: 0.6, wait: ( T ) => { k = near( T, 0 ) < near( T, 1 ) ? 0 : 1; return near( T, k ) < 2.2 && mid( T, k )[ 0 ] < 0; } } ], [ 0, 0, { v: 3, at: ( T ) => mid( T, k ), on: ( b ) => b.z > two.z + 4 } ], [ 0, 127.8, { v: 7, on: ( b ) => b.z > 126 } ], [ 0, 128.8, { v: 5, r: 0.7, wait: calm } ], [ 0, 138.4, { v: 7 } ],
				...[ 0, 1, 2 ].map( ( k ) => [ k % 2 ? 1.4 : - 1.4, 144.8 + k * 7, { land: 15.4 + k * 1.8 } ] ), [ 0, 165.4, { land: 20.6, r: 2.4 } ], [ 0, 170.4, { v: 5 } ], [ 0, 192.4, past( 195.4, 26 ) ], [ 0, 267.4, past( 273.4, 24 ) ], [ 0, 319.4, { v: 10 } ] );

		} }
	] },
	{ name: 'Monkey Casino', level: 'Lucky', theme: 'casino', stages: [
		{ name: 'House of Cards', limit: 100, make( S ) {

			const F = [ FACE.ace, FACE.king, FACE.queen, FACE.jack ];
			pad( S, 0, 6, 0 );
			// laid out one after another; three that are turned over; under a tent of them; and out over a hand held like a fan
			[ [ 0, 0 ], [ 1.4, - 0.16 ], [ - 0.2, 0.14 ], [ 0, 0 ] ].forEach( ( [ x, yaw ], k ) => { S.card( x, 5.8 - k * 0.25, 7.1 + k * 7.05, { yaw, w: 6.6, d: 7.4, face: F[ k ] } ); if ( k ) S.banana( x, 5.8 - k * 0.25, 7.1 + k * 7.05 ); } );
			const y = 4.7, Z = [ 35.6, 50, 64.4 ];
			Z.forEach( ( z, k ) => { flipCard( S, y, z, 4.2, k * 1.1, { face: F[ k ] } ); S.banana( 0, y, z ); S.card( 0, y, z + 7.2, { w: 6, face: F[ ( k + 2 ) % 4 ] } ); } );
			S.card( 0, y, 78.9, { w: 6, face: FACE.ace } ); S.card( 0, y, 86, { w: 6, face: FACE.king } );
			for ( const z of [ 78.9, 86 ] ) for ( const s of [ - 1, 1 ] ) S.moving( s * 1.72, y + 2.3, z, () => ( { roll: s * 2 } ) ).card( 0, 0, 0, { w: 5.2, d: 6.6, face: z > 80 ? FACE.queen : FACE.jack } );
			S.bananas( [ 0, y, 77 ], [ 0, y, 88 ], 4 );
			const R = 16, c = [ 16, 89.5 ], at = ( a, r = R ) => [ c[ 0 ] - cos( a ) * r, c[ 1 ] + sin( a ) * r ], n = 9;
			for ( let k = 0; k < n; k ++ ) { const a = 0.05 + k * 0.19, [ x, z ] = at( a + 0.1, 16 ); S.card( x, y - 0.05 - k * 0.17, z, { w: 6.6, d: 4.4, yaw: a + 0.1, face: F[ k % 4 ] } ); if ( k % 2 ) S.banana( x, y - k * 0.17, z ); }
			const Y = y - 1.7; end( S, c[ 0 ] + 5.6, Y, c[ 1 ] + R, PI / 2, 8 ); S.bunch( c[ 0 ] + 4, Y, c[ 1 ] + R + 2.6 );
			S.route( [ 0, 7 ], [ 1.2, 14 ], [ - 0.1, 21 ], ...Z.flatMap( ( z, k ) => [ [ 0, z - 5, { v: 5, r: 0.8, wait: steady( 4.2, k * 1.1, 1.9 ) } ], [ 0, z + 5.4, { v: 7 } ] ] ), [ 0, 78, { v: 6 } ], [ 0, 88, { v: 6 } ], ...[ 0.3, 0.6, 0.9, 1.2, 1.5 ].map( ( a ) => [ ...at( a ), { v: 5.5, r: 1.5 } ] ), [ c[ 0 ] + 12, c[ 1 ] + R ] );

		} },
		{ name: 'Tilt!', limit: 110, make( S ) {

			pad( S, 0, 12, 0 );
			// the plunger: up the lane, round the top, and down the table: bumpers, flippers, more of both, and the drain is the way out
			const t = S.track( 0, 12, 3.4, { kind: KIND.glide } );
			t.go( 8, { boost: true } ).go( 44, { rise: 4, fruit: 4 } ).go( 44, { turn: PI, bank: 1.3, fruit: 5 } ).go( 12 );
			S.route( [ 0, 0, { track: t, v: 26 } ] );
			const e = t.end(), X = e.x, Z = e.z, L = 58, B = [ [ 0, 9 ], [ - 3.6, 13 ], [ 3.6, 13 ], [ 0, 17, 1.1 ], [ - 5.4, 19 ], [ 5.4, 19 ], [ - 3, 34 ], [ 3, 34 ], [ 0, 38.5, 1.1 ], [ - 5.2, 41 ], [ 5.2, 41 ] ], y = table( S, X, e.y - 0.1, Z, - 1, L, { bumpers: B, flippers: [ 27, 50 ], P: 3 } ), T = ( u, s ) => [ X + u, y( s ), Z - s ];
			for ( const [ u, s ] of [ [ - 6, 9 ], [ 6, 9 ], [ - 1.8, 13 ], [ 1.8, 13 ], [ - 6, 34 ], [ 6, 34 ], [ 0, 34 ], [ - 2.6, 41 ], [ 2.6, 41 ] ] ) S.banana( ...T( u, s ) ); S.bunch( ...T( 0, 22 ) );
			S.box( X, y( L ), Z - L - 4, 9, 8.4 ); S.goal( X, y( L ), Z - L - 4, PI );
			S.route( [ X, Z - 4, { v: 5 } ], ...[ [ 1.8, 8 ], [ 1.9, 12 ], [ 2.1, 17 ], [ 1.4, 21 ], [ 0, 24 ], [ 0, 29 ], [ 0, 34 ], [ 1.8, 38 ], [ 1.4, 42 ], [ 0, 46.5 ], [ 0, 53 ] ].map( ( [ u, s ] ) => [ X + u, Z - s, { v: 5, r: 1.1 } ] ), [ X, Z - L - 9 ] );

		} },
		{ name: 'Red or Black', limit: 110, make( S ) {

			pad( S, 0, 4, 0 );
			// (the way onto a wheel lies a bit over its edge, the way off a bit under: no gap to slip into)
			S.path( [ [ 0, 4, 3.5 ], [ 0, 4, 8 ], [ 0, 4, 11.4, 6 ] ], { w: 5 } );
			// the wheel turns, its ball runs round it the other way
			const spin = ( S, z, y, R, w, make ) => { const m = S.moving( 0, y, z, ( T ) => ( { yaw: w * T } ) ); make( m ); return m; }, pocket = ( k ) => ( k === 0 ? FACE.green : k % 2 ? FACE.red : FACE.black );
			const orb = ( y, z, q, r, w, p = 0 ) => S.moving( 0, y + r, z, ( T ) => ( { x: q * sin( w * T + p ), z: q * cos( w * T + p ), pitch: 3 * T } ) ).orb( r ), post = ( y, z, r, h ) => S.disc( 0, y + h, z, r, { h, kind: KIND.rail, side: KIND.wall } ).disc( 0, y + h + 0.7, z, r * 0.45, { h: 0.7, kind: KIND.rail, side: KIND.rail } );
			spin( S, 22, 3.8, 12, 0.35, ( m ) => m.wheel( 0, 5, 1, () => FACE.gold ).wheel( 5, 12, 25, pocket ) ); post( 3.8, 22, 2.4, 1.3 ); orb( 3.8, 22, 8.6, 1.1, - 0.8 );
			S.ring( 0, 4, 22, 5, 8 );
			S.path( [ [ 0, 3.55, 32.4, 10 ], [ 0, 3.55, 36, 8 ], [ 0, 3.55, 43.9, 6 ] ] );
			// one with half its pockets gone: across by the spokes, or round by the rim
			const W = 55.4; spin( S, W, 3.35, 13, - 0.3, ( m ) => m.wheel( 0, 4.6, 1, () => FACE.gold ).wheel( 4.6, 9.4, 8, ( k ) => ( k % 2 ? null : k ? FACE.red : FACE.green ) ).wheel( 9.4, 13, 26, pocket ) ); S.bunch( 0, 3.35, W ); S.ring( 0, 3.35, W, 11.2, 8 );
			S.path( [ [ 0, 3.1, 67, 10 ], [ 0, 3.1, 71, 8 ], [ 0, 3.1, 76.4, 5 ] ] );
			// and three small ones, each the other way, a ball on the middle one
			[ 81.6, 98, 114.4 ].forEach( ( z, k ) => { S.path( [ [ 0, 2.7 - k * 0.4, z + 5, 7 ], [ 0, 2.7 - k * 0.4, z + 11.3, 5 ] ] ); spin( S, z, 2.9 - k * 0.4, 6.1, k % 2 ? - 0.8 : 0.8, ( m ) => m.wheel( 0, 2, 1, () => FACE.gold ).wheel( 2, 6.1, 13, pocket ) ); if ( k !== 1 ) post( 2.9 - k * 0.4, z, 1.1, 1 ); } ); orb( 2.5, 98, 4, 0.9, 1.1 ); S.banana( 0, 2.5, 98 );
			end( S, 0, 1.9, 129.6 );
			const near = ( w, p, a, d = 1 ) => ( T ) => [ 0.3, 0.8, 1.3 ].every( ( t ) => cos( w * ( T + t ) + p - a ) < 1 - d );
			S.route( [ 0, 8.6, { v: 5, r: 0.8, wait: near( - 0.8, 0, PI - 0.3, 0.6 ) } ], [ 4.4, 17.6, { v: 7 } ], [ 5, 23, { v: 7 } ], [ 3.6, 27.4, { v: 7, r: 1, wait: near( - 0.8, 0, 0.2, 0.6 ) } ], [ 0.6, 35, { v: 7 } ], [ 0, 41, { v: 5 } ],
				...[ 0.35, 0.8, 1.25, 1.7, 2.15, 2.6, 3 ].map( ( a ) => [ - 11.2 * sin( a ), W - 11.2 * cos( a ), { v: 6, r: 1.2 } ] ), [ 0, 70, { v: 5 } ], [ 0, 74, { v: 5 } ], [ - 3.2, 81, { v: 6 } ], [ - 0.4, 90, { v: 5, r: 0.9, wait: near( 1.1, 0, PI, 0.7 ) } ], [ 0, 98, { v: 7 } ], [ 0, 106, { v: 6 } ], [ - 3.2, 114.4, { v: 6 } ], [ 0, 122, { v: 6 } ], [ 0, 134 ] );

		} },
		{ name: 'Loaded Dice', limit: 120, make( S ) {

			const s = 3, cross = ( T, k ) => 4 * shuttle( T + k * 1.9, 2.2, 1.1 );
			pad( S, 0, 8, 0 );
			// rolled across the way, from one side to the other
			S.box( 0, 8, 26.95, 9, 47 );
			for ( let k = 0; k < 5; k ++ ) { die( S, - 6, 8, 10 + k * 7.6, s, ( T ) => cross( T, k ) ); S.bananas( [ - 2, 8, 10 + k * 7.6 ], [ 2, 8, 10 + k * 7.6 ], 2 ); }
			// great ones to cross, each turned over now and then
			const Q = 5, P = 6, turn = ( T, k ) => { const t = ( T + k * 1.3 ) / P, n = floor( t ); return n + smooth( ( ( t - n ) * P - P + 0.9 ) / 0.9 ); }, C = [ 53.2, 66.7, 80.2 ];
			C.forEach( ( z, k ) => { S.moving( 0, 7.7 - k * 0.8 - Q / 2, z, ( T ) => ( { pitch: turn( T, k ) * PI / 2 } ) ).die( Q ).group.shoves = false; S.box( 0, 7.3 - k * 0.8, z + 6.98, 7, 7.55 ); S.banana( 0, 7.7 - k * 0.8, z ); } );
			// and a table of them, coming and going down their lanes
			const y = 5.4, z0 = 94, lane = ( T, k ) => 9 * shuttle( T + [ 0, 3.1, 1.6 ][ k ], 4.4, 1 );
			S.path( [ [ 0, 5.7, 90.7, 7 ], [ 0, y, 94, 13 ] ] ); S.box( 0, y, 113, 13, 38 );
			for ( const k of [ 0, 1, 2 ] ) die( S, ( k - 1 ) * 4, y, z0 + 5, s, ( T ) => lane( T, k ), true );
			S.bananas( [ - 2, y, 101 ], [ - 2, y, 125 ], 5 ); S.bananas( [ 2, y, 101 ], [ 2, y, 125 ], 5 ); S.bunch( 5.9, y, 113 );
			end( S, 0, y, 136 );
			const clear = ( k ) => ( T ) => [ 0.2, 0.6, 1, 1.3 ].every( ( t ) => abs( - 6 + 3 * cross( T + t, k ) - 2.4 ) > 3.4 );
			S.route( ...[ 0, 1, 2, 3, 4 ].flatMap( ( k ) => [ [ 2.4, 6.6 + k * 7.6, { v: 5, r: 0.7, wait: clear( k ) } ] ] ), [ 0, 45.6, { v: 5 } ],
				...C.flatMap( ( z, k ) => [ [ 0, z - 6, { v: 4, r: 0.8, wait: ( T ) => { const t = ( T + k * 1.3 ) % P; return t > 0.05 && t < P - 2.9; } } ], [ 0, z + 5.6, { v: 8 } ] ] ), [ 2, 94, { v: 4, r: 0.7 } ], [ 2, 112, { v: 8 } ], [ 2, 128, { v: 8 } ], [ 0, 133, { v: 6 } ], [ 0, 141 ] );

		} },
		{ name: 'Chips Down', limit: 120, make( S ) {

			const c = [ FACE.red, FACE.green, FACE.black, FACE.red, FACE.green ], H = 2.4, h = ( T, k ) => H * ( k + shuttle( T + ( k % 2 ? 3.2 : 0 ), 1.5, 1.7 ) );
			pad( S, 0, 0, 0 );
			// up, from stack to stack as they meet
			for ( let k = 0; k < 5; k ++ ) { S.moving( 0, 0, 6.5 + k * 5.7, ( T ) => ( { y: h( T, k ) } ) ).chip( 0, 0, 0, 2.8, 3, c[ k ] ); S.banana( 0, H * ( k + 0.5 ), 6.5 + k * 5.7 ); }
			const y = 5 * H; S.box( 0, y, 57, 8, 48.6 );
			// chips on their edges, rolling to and fro over it
			const r = 2.2, coin = ( T, k ) => 6.4 * ( 2 * shuttle( T + k * 1.7, 2.4, 0.7 ) - 1 );
			for ( let k = 0; k < 4; k ++ ) { S.moving( 0, y + r, 42 + k * 8, ( T ) => ( { x: coin( T, k ), roll: - coin( T, k ) / r } ) ).coin( r, 0.9 ); S.bananas( [ - 2.4, y, 42 + k * 8 ], [ 2.4, y, 42 + k * 8 ], 2 ); }
			// off the end, down onto a stack that throws you on, twice
			ramp( S, 0, y, 81.2, 19, { mouth: 7.8 } );
			S.trampoline( 0, y - 2, 112.4, 5.6, 15 ); S.trampoline( 0, y - 2, 124, 5.6, 15 ); for ( const z of [ 112.4, 124 ] ) { S.chip( 0, y - 2.4, z, 5.9, 4, FACE.black ); S.banana( 0, y + 1.6, z ); }
			landing( S, 0, y - 2, 164, 14, 34 ); S.bunch( 0, y - 2, 148 );
			const meet = ( k ) => ( T ) => { const lo = k ? h( T, k - 1 ) : 0; return abs( ( k < 5 ? h( T, k ) : y ) - lo ) < 0.02 && abs( ( k < 5 ? h( T + 0.8, k ) : y ) - ( k ? h( T + 0.7, k - 1 ) : 0 ) ) < 0.05; };
			S.route( [ 0, 2.6, { v: 4, r: 0.6, wait: meet( 0 ) } ], ...[ 1, 2, 3, 4, 5 ].map( ( k ) => [ 0, 6.5 + ( k - 1 ) * 5.7, { v: 6, r: 0.7, wait: meet( k ) } ] ), ...[ 0, 1, 2, 3 ].map( ( k ) => [ 2, 38 + k * 8, { v: 5, r: 0.7, wait: ( T ) => [ 0.2, 0.5, 0.8, 1.1 ].every( ( t ) => abs( coin( T + t, k ) - 2 ) > 2.9 ) } ] ), [ 0, 80, { v: 5 } ], [ 0, 98, past( 101, 19 ) ], [ 0, 112.4, { land: y - 2 } ], [ 0, 124, { land: y - 2 } ], [ 0, 137, { land: y - 2 } ], [ 0, 168 ] );

		} },
		{ name: 'Jackpot', limit: 120, make( S ) {

			const A = [ FACE.cherry, FACE.seven, FACE.bell ], y = 10;
			pad( S, 0, y, 0 );
			S.box( 0, y, 35, 10.8, 63 );
			// three machines: through where a reel's down. Then all that pays out
			const M = [ 2.9, 2.6, 2.4 ].map( ( P, k ) => slots( S, y, 18 + k * 18, P, [ A[ k ], A[ ( k + 1 ) % 3 ], A[ ( k + 2 ) % 3 ] ], [ [ 1, 0, 2 ], [ 0, 2, 1 ], [ 2, 1, 0 ] ][ k ] ) );
			for ( let k = 0; k < 3; k ++ ) S.bananas( [ - 3, y, 18 + k * 18 ], [ 3, y, 18 + k * 18 ], 3 );
			ramp( S, 0, y, 66.4, 25, { mouth: 10.6 } );
			for ( let k = 0; k < 6; k ++ ) { const t = 0.12 + k * 0.17; S.fruit( [ 0, y + 2.7 + 6.5 * t - 10.5 * t * t, 85.6 + 14.5 * t ] ); }
			S.box( 0, y - 5, 126, 13, 60 ); for ( const u of [ - 4, 0, 4 ] ) S.bananas( [ u, y - 5, 134 ], [ u, y - 5, 146 ], 4 ); S.bunch( 0, y - 5, 130 );
			for ( const s of [ - 1, 1 ] ) for ( let k = 0; k < 3; k ++ ) S.moving( s * 11, y - 1, 118 + k * 14, ( T ) => ( { yaw: s * T * 1.4 + k } ) ).coin( 3, 0.7 );
			// one more, quick, and home down the chute
			const last = slots( S, y - 5, 152, 2.4, [ FACE.seven, FACE.seven, FACE.seven ] );
			const t = S.track( 0, y - 5, 156, { kind: KIND.glide } ); t.go( 10, { boost: true } ).go( 10, { boost: true } ).go( 42, { loop: 1, shift: 6.5, fruit: 5 } ).go( 44, { roll: 1, heart: 1.4, fruit: 4 } ).go( 26 );
			S.route( ...M.flatMap( ( m, k ) => [ [ 0, 14.6 + k * 18, { v: 6, r: 0.7, wait: ( T ) => m( T, 1.1 ) } ], [ 0, 20.5 + k * 18, { v: 8 } ] ] ), [ 0, 80, past( 85, 25 ) ], [ 0, 126, past( 124, 14 ) ], [ 0, 148.6, { v: 6, r: 0.7, wait: ( T ) => last( T, 1.1 ) } ], [ 0, 156, past( 156.5, 12 ) ] ); run( S, t );

		} },
		{ name: 'Flat Broke', limit: 130, sun: [ 0.012, 1, 0.012 ], make( S ) {

			// cards come down flat on the road, suits cut out of them; the light's straight above, so the shadow says where: stand where it lets the light through
			const P = 5.8, H = 14, W = 11, D = 8, up = 0.8, down = P - 1.0, fall = 0.5; // s, from when they lift: up by, falling till, for so long
			const drop = ( p ) => ( T ) => { const t = ( ( T + p ) % P + P ) % P, f = t < up ? smooth( t / up ) : t < down - fall ? 1 : t < down ? 1 - ( ( t - down + fall ) / fall ) ** 2 : 0, shy = t > down - fall - 0.7 && t < down - fall ? 0.14 * sin( t * 55 ) : 0; return { x: shy, y: 0.2 + H * f }; };
			const free = ( p, need ) => ( T ) => { const t = ( ( T + p ) % P + P ) % P; return t > 0.4 && t < down - need; };
			const rows = [ // [ how long before the others, each card's [ hole's x, shape ] (none: nowhere to stand) ]
				[ 0, [ [ 0, 'heart' ], [ 0, 'round' ] ] ],
				[ 2.2, [ [ 2.1, 'diamond' ], [ - 2.1, 'spade' ], [ 2.1, 'heart' ] ] ],
				[ 0.9, [ [ - 2.1, 'club' ], null, [ 0, 'diamond' ], [ 2.1, 'spade' ] ] ],
				[ 3.4, [ [ 0, 'star' ], [ - 2.1, 'heart' ], [ 2.1, 'club' ], [ 0, 'diamond' ], [ - 2.1, 'spade' ] ] ]
			], F = [ FACE.king, FACE.jack, FACE.queen, FACE.ace ], way = [];
			pad( S, 0, 0, 0 );
			let z = 10; rows.forEach( ( [ p, row ], j ) => {

				way.push( [ 0, z - 2, { v: 5, r: 0.9, wait: free( p, 2.6 ) } ] );
				row.forEach( ( h, k ) => {

					const Z = z + D / 2 + k * D, m = S.moving( 0, 0, Z, drop( p ) ); m.group.crush = true;
					m.card( 0, 0, 0, { w: W, d: D - 0.04, h: 0.2, turn: true, face: F[ ( j + k ) % 4 ], holes: h && [ { x: h[ 0 ], z: 0, flat: h[ 1 ], r: h[ 1 ] === 'round' ? 2.4 : 2.85, yaw: PI } ] } );
					if ( ! h ) return;
					S.banana( h[ 0 ], 0, Z ); way.push( [ h[ 0 ], Z, { v: 8, r: 0.8, wait: free( p, row[ k + 1 ] === null ? 2.9 : 2.3 ) } ] );

				} );
				z += row.length * D + 5; S.box( 0, 0.02, z - 2.5, 10, 0.5, { h: 0.1, kind: KIND.rail } );

			} );
			S.box( 0, 0, 3.5 + ( z - 3.5 ) / 2, 10, z - 3.5 ); end( S, 0, 0, z + 4, 0, 9 ); S.bunch( 3.4, 0, z - 1.5 );
			S.route( ...way, [ 0, z + 1, { v: 7 } ], [ 0, z + 9 ] );

		} },
		{ name: 'High Roller', limit: 100, make( S ) {

			pad( S, 0, 54, 0 );
			// all in: down, over, round on the wall, over twice; off the end onto the cards; and all of it again, faster
			const t = S.track( 0, 54, 3.4, { kind: KIND.glide } );
			t.go( 6 ).go( 38, { rise: - 18, fruit: 4 } ).go( 14, { boost: true } ).go( 44, { loop: 1, shift: - 6.5, fruit: 5 } ).go( 12 ).go( 80, { turn: 1.5 * PI, bank: 1.45, rise: - 11, fruit: 6 } ).go( 14, { gust: 34 } ).go( 44, { roll: 1, heart: 1.5, fruit: 4 } ).go( 60, { turn: - 1.5 * PI, bank: 1.45, rise: - 8, fruit: 5 } ).go( 14, { boost: true } ).go( 18, { pitch: 0.28 } );
			S.route( [ 0, 0, { track: t, v: 30 } ] );
			const e = t.end(), X = e.x, Z = e.z, y = e.y - 3; for ( const d of [ 6, 13 ] ) S.fruit( [ X, e.y + 0.5 + 0.28 * d - 10.5 * ( d / 25 ) ** 2, Z + d ] );
			for ( let k = 0; k < 4; k ++ ) for ( const s of [ - 1, 1 ] ) S.card( X + s * 4.5, y, Z + 15 + k * 13.02, { w: 9, d: 13, face: ( k * 2 + ( s > 0 ? 1 : 0 ) ) % 4 } );
			S.path( [ [ X, y, Z + 60.5, 17 ], [ X, y, Z + 71, 4.6 ] ], { rail: 2 } ); S.bananas( [ X - 4, y, Z + 50 ], [ X + 4, y, Z + 50 ], 4 );
			const u = S.track( X, y, Z + 71, { kind: KIND.glide } );
			u.go( 8, { boost: true } ).go( 14, { gust: 35 } ).go( 88, { loop: 2, shift: - 13, fruit: 8 } ).go( 14, { boost: true } ).go( 80, { roll: - 2, heart: 1.3, fruit: 6, bunch: true } ).go( 10 );
			S.route( [ X, Z + 48, past( Z + 45, 18 ) ], [ X, Z + 72, past( Z + 71.5, 12 ) ] ); run( S, u );

		} },
		{ name: 'The House Always Wins', limit: 180, make( S ) {

			const F = [ FACE.ace, FACE.king, FACE.queen, FACE.jack ];
			pad( S, 0, 20, 0 );
			// cards; the wheel; a pinball table; dice; a machine; and everything on the last jump
			S.card( 0, 20, 7.1, { w: 5.4 } ); flipCard( S, 19.9, 14.5, 4.4, 0, { face: FACE.queen } ); S.card( 0, 19.8, 21.9, { w: 5.4, face: FACE.king } ); S.banana( 0, 19.9, 14.5 );
			S.path( [ [ 0, 19.7, 25.4 ], [ 0, 19.7, 27 ] ], { w: 5.4 } ); const W = 37; S.moving( 0, 19.45, W, ( T ) => ( { yaw: 0.4 * T } ) ).wheel( 0, 4, 1, () => FACE.gold ).wheel( 4, 11.3, 25, ( k ) => ( k ? k % 2 ? FACE.red : FACE.black : FACE.green ) );
			S.disc( 0, 20.9, W, 2, { h: 1.3, kind: KIND.rail, side: KIND.wall } ); S.moving( 0, 20.7, W, ( T ) => ( { x: 8 * sin( - 0.8 * T ), z: 8 * cos( 0.8 * T ), pitch: 3 * T } ) ).orb( 1.1 ); S.ring( 0, 19.6, W, 4.6, 6 );
			S.path( [ [ 0, 19.2, 46.8, 9 ], [ 0, 19.2, 50, 7 ], [ 0, 19.2, 53, 4.6 ] ] );
			const y = table( S, 0, 19.2, 53, 1, 36, { bumpers: [ [ 0, 8 ], [ - 3.6, 12 ], [ 3.6, 12 ], [ 0, 16.5, 1.1 ], [ - 5.4, 18 ], [ 5.4, 18 ] ], flippers: [ 27 ], P: 3 } );
			for ( const [ u, s ] of [ [ - 6, 8 ], [ 6, 8 ], [ - 1.8, 12 ], [ 1.8, 12 ], [ 0, 21 ] ] ) S.banana( u, y( s ), 53 + s );
			const Y = y( 36 ); S.box( 0, Y, 121, 9.6, 64.4 );
			const cross = ( T, k ) => 4 * shuttle( T + k * 1.9, 2.3, 1.1 ); for ( const k of [ 0, 1 ] ) { die( S, - 6, Y, 98 + k * 8, 3, ( T ) => cross( T, k ) ); S.banana( 0, Y, 98 + k * 8 ); }
			const r = 2.2, coin = ( T ) => 6.4 * ( 2 * shuttle( T, 2.4, 0.7 ) - 1 ); S.moving( 0, Y + r, 116, ( T ) => ( { x: coin( T ), roll: - coin( T ) / r } ) ).coin( r, 0.9 );
			const m = slots( S, Y, 134, 2.3, [ FACE.seven, FACE.seven, FACE.seven ] ); S.bananas( [ - 3, Y, 134 ], [ 3, Y, 134 ], 3 );
			ramp( S, 0, Y, 153, 27, { mouth: 9.4 } ); for ( let k = 0; k < 5; k ++ ) { const t = 0.15 + k * 0.18; S.fruit( [ 0, Y + 2.7 + 7.2 * t - 10.5 * t * t, 172.2 + 17 * t ] ); }
			for ( let k = 0; k < 4; k ++ ) for ( const s of [ - 1, 1 ] ) S.card( s * 4, Y - 5, 194 + k * 11.02, { w: 8, d: 11, face: F[ ( k + ( s > 0 ? 2 : 0 ) ) % 4 ] } );
			landing( S, 0, Y - 5.1, 252, 16, 20 ); S.bunch( 0, Y - 5, 230 );
			const near = ( a ) => ( T ) => [ 0.3, 0.8, 1.3 ].every( ( t ) => cos( - 0.8 * ( T + t ) - a ) < 0.4 ), clear = ( k ) => ( T ) => [ 0.2, 0.6, 1, 1.3 ].every( ( t ) => abs( - 6 + 3 * cross( T + t, k ) - 2.4 ) > 3.4 );
			S.route( [ 0, 9.4, { v: 5, r: 0.8, wait: steady( 4.4, 0, 1.9 ) } ], [ 0, 20, { v: 7 } ], [ 0, 24.2, { v: 5, r: 0.8, wait: near( PI - 0.3 ) } ], [ 4.4, 33, { v: 7 } ], [ 5, 38, { v: 7 } ], [ 3.4, 42.6, { v: 7, r: 1, wait: near( 0.2 ) } ], [ 0.4, 49.4, { v: 6 } ], [ 0, 55, { v: 5 } ],
				...[ [ 1.8, 7 ], [ 1.9, 11 ], [ 2.2, 16 ], [ 1.4, 20 ], [ 0, 23.5 ], [ 0, 31 ] ].map( ( [ u, s ] ) => [ u, 53 + s, { v: 5, r: 1.1 } ] ), [ 0, 90, { v: 5 } ], [ 2.4, 94.4, { v: 5, r: 0.7, wait: clear( 0 ) } ], [ 2.4, 102.2, { v: 5, r: 0.7, wait: clear( 1 ) } ], [ 2, 112, { v: 5, r: 0.7, wait: ( T ) => [ 0.2, 0.5, 0.8, 1.1 ].every( ( t ) => abs( coin( T + t ) - 2 ) > 2.9 ) } ],
				[ 0, 130.6, { v: 6, r: 0.7, wait: ( T ) => m( T, 1.1 ) } ], [ 0, 137, { v: 8 } ], [ 0, 168, past( 172, 27 ) ], [ 0, 215, past( 212, 16 ) ], [ 0, 258 ] );

		} }
	] },
	{ name: 'Haunted House', level: 'Topsy-turvy', theme: 'haunted', stages: [
		{ name: 'The Front Door', limit: 80, make( S ) {

			pad( S );
			// the first haunted floor: it goes up the wall, and takes down along with it; then one that goes right over
			S.box( 0, 0, 7.5, 6, 8, { holes: [ { x: 1.5, z: 8.6, flat: 'star', r: 1.2 } ] } );
			S.path( [ [ 0, 0, 11.4, 5, 0 ], [ 0, 0, 16, 5, 0 ], [ 0, 0.6, 24, 5, PI / 2 ], [ 0, 0.6, 30, 5, PI / 2 ], [ 0, 0, 38, 5, 0 ], [ 0, 0, 41, 5, 0 ] ], { kind: KIND.spook } );
			S.box( 0, 0, 46, 9, 10.2, { holes: [ { x: 0.2, z: 45, flat: 'monkey', r: 1.5 }, { x: 3, z: 48.4, flat: 'heart', r: 1 } ] } );
			S.path( [ [ 0, 0, 51, 5, 0 ], [ 0, 0, 54, 5, 0 ], [ 0, 1, 64, 5, - PI / 2 ], [ 0, 2, 73, 5, - PI ], [ 0, 2, 78, 5, - PI ], [ 0, 1, 87, 5, - 1.5 * PI ], [ 0, 0, 97, 5, - 2 * PI ], [ 0, 0, 100, 5, - 2 * PI ] ], { kind: KIND.spook } );
			end( S, 0, 0, 104 );
			S.fruit( [ - 0.8, 0.6, 25.5 ] ); S.fruit( [ - 0.8, 0.6, 28.5 ] ); S.fruit( [ 0.8, 1, 64 ] ); for ( const z of [ 72.6, 75.5, 78.4 ] ) S.fruit( [ 0, 1.2, z ] ); S.fruit( [ - 0.8, 1, 87 ] ); S.bananas( [ - 1.6, 0, 8 ], [ - 1.6, 0, 10 ], 2 ); S.bunch( - 2.9, 0, 45 );
			S.ghost( roam( 0, 1.5, 34, 3, 4 ), roam( 0, 1.4, 46, 3.4, 2, 0.7 ), roam( 0, 2, 76, 4, 9, 0.4, 2 ) );
			S.route( [ - 1.5, 8.6, { v: 5 } ], ...[ [ 0, 0, 16 ], [ 0, 0.6, 24 ], [ 0, 0.6, 30 ], [ 0, 0, 40 ] ].map( ( p ) => [ ...p, { v: 6 } ] ), [ - 2.6, 44.6, { v: 5, r: 0.9 } ], [ - 0.6, 49.6, { v: 5 } ], ...[ [ 0, 0, 55 ], [ 0, 1, 64 ], [ 0, 2, 73 ], [ 0, 2, 78 ], [ 0, 1, 87 ], [ 0, 0, 98 ] ].map( ( p ) => [ ...p, { v: 6 } ] ), [ 0, 112 ] );

		} },
		{ name: 'Crooked Rooms', limit: 110, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7.9 ] ], { w: 4 } );
			// floors that turn into walls with whoever's on them: off the pad at their end to the next, when both are on edge; the last goes right over, and drops you
			const q = ( T ) => shuttle( T, 1.8, 3 ) * PI / 2, up = ( T ) => ( { roll: q( T ) } ), dn = ( T ) => ( { roll: - q( T ) } ), X = - 4.8, far = 20, V = 13, on = ( T, k = 1 ) => q( T ) > 1.56 * k && q( T + 0.9 ) > 1.56 * k;
			const hop = ( x, z, move, faces, to ) => S.slab( x, 0, z, 4, 4, faces, { pad: V, move, to } );
			S.slab( 0, 0, 13, 6, 10, 'up', { move: up, holes: [ { x: 2, z: 1.6, flat: 'heart', r: 1.1 } ] } ); hop( 0, far, up, 'up', [ X, 0, 23 ] );
			S.slab( X, 0, 25.2, 5.6, 13.6, 'up', { move: dn, holes: [ { x: 1.4, z: 2.4, flat: 'star', r: 1.2 } ] } ); hop( X, 34.3, dn, 'up', [ 0, 0, 37.2 ] );
			S.slab( 0, 0, 39.6, 5.4, 13.8, 'down', { move: dn, holes: [ { x: - 1.7, z: 0.6, flat: 'round', r: 1 }, { x: 1.7, z: 3.8, flat: 'round', r: 1 } ] } ); hop( 0, 48.8, dn, 'down', [ 0, - 4.9, 50.6 ] );
			S.box( 0, - 4.9, 53, 11, 15, { holes: [ { x: 1.9, z: 55, flat: 'monkey', r: 1.3 } ] } );
			S.goal( 0, - 4.9, 58.4 );
			S.fruit( [ X / 2, 0, 22 ] ); S.fruit( [ X / 2, 0.6, 23 ] ); S.fruit( [ X / 2, 0, 36.6 ] ); S.fruit( [ X / 2, 0.6, 37.4 ] ); S.bunch( - 3, - 4.9, 54.4 ); S.fruit( [ 0, - 2.4, 49.4 ] ); S.bananas( [ - 1, 0, 6 ], [ 1, 0, 6 ], 2 );
			S.ghost( roam( - 2.4, 1, 30, 4, 7, 0.4 ), roam( - 2, 1.5, 14, 4, 4, 0.6, 1 ), roam( 0, - 3, 53, 4, 3, 0.7 ) );
			// (up on edge, and held there long enough yet)
			S.route( [ 0, 7, { v: 5, r: 0.8, wait: ( T ) => q( T ) < 0.01 && q( T + 0.8 ) < 0.02 } ], [ 0, 0, 11, { v: 5, r: 0.8 } ], [ 0, 0, 15.6, { v: 4, r: 0.7, wait: ( T ) => on( T ) } ], [ 0, 0, far, { v: 5, on: ( b ) => b.sprung } ], [ X + 0.5, 0, 22.4, { fly: 1 } ],
				[ X, 1, 25.6, { v: 3, r: 0.7 } ], [ X, 1, 28.6, { v: 3, r: 0.7 } ], [ X, 0, 30.6, { v: 3, r: 0.6, wait: ( T ) => on( T ) } ], [ X, 0, 34.3, { v: 5, on: ( b ) => b.sprung } ], [ - 0.5, 0, 36.6, { fly: 1 } ],
				[ 0, 0, 41.6, { v: 3, r: 0.6 } ], [ 0, 0, 45, { v: 3, r: 0.6, wait: ( T ) => q( T ) < 0.01 && q( T + 0.9 ) < 0.02 } ], [ 0, 0, 48.8, { v: 5, on: ( b ) => b.sprung } ], [ 0, - 4.4, 49.6, { fly: 1 } ], [ - 2.4, 52, { v: 4 } ], [ - 2.4, 55.6, { v: 4 } ], [ 0, 57 , { v: 4 } ], [ 0, 62 ] );

		} },
		{ name: 'Wall Hop Hall', limit: 90, make( S ) {

			pad( S );
			// up the right-hand wall, then from wall to wall over nothing at all
			const W = 2.4, V = 13, Z = 27.7, D = 3.1, side = ( k ) => ( k % 2 ? - 1 : 1 ), face = ( k ) => ( k % 2 ? 'right' : 'left' );
			S.path( [ [ 0, 0, 3.4, 5, 0 ], [ 0, 0, 8, 5, 0 ], [ W, 0.5, 17, 5, PI / 2 ], [ W, 0.5, 25.4, 5, PI / 2 ] ], { kind: KIND.spook } );
			const Y = ( k ) => 0.5 + ( k < 3 ? 0 : min( 4, ( k - 2 ) * 0.8 ) ), hops = ( z, y, k0, n ) => { for ( let k = k0; k < k0 + n; k ++ ) { S.slab( W * side( k ), y( k ), z + ( k - k0 ) * D, 4.4, 4.4, face( k ), { pad: V, to: [ W * side( k + 1 ), y( k + 1 ), z + ( k - k0 + 1 ) * D ] } ); if ( k > k0 ) S.fruit( [ 0, ( y( k ) + y( k - 1 ) ) / 2, z + ( k - k0 - 0.75 ) * D + ( k - k0 > 1 ? 0.3 : - 0.1 ) - ( k > 0 && k < 7 && k === 1 ? 1.4 : 0 ) ] ); } };
			hops( Z, Y, 0, 7 );
			// (this time there's wall behind them too: a near miss sticks)
			for ( const s of [ 1, - 1 ] ) S.slab( ( W + 0.03 ) * s, 1.9, Z + 3 * D + ( s > 0 ? - 0.6 : 0.6 ), 8.4, 7 * D - ( s > 0 ? 0 : 1 ), s > 0 ? 'left' : 'right' );
			// (a rest on the left-hand wall, with holes in it)
			const z1 = Z + 7 * D, y1 = 4.5; S.slab( - W, y1, z1 + 4.4, 5.4, 11.4, 'right', { holes: [ { x: 1.1, z: 0.6, flat: 'star', r: 1.3 } ] } );
			const z2 = z1 + 12.1, Y2 = ( k ) => y1 - ( k - 7 ) * 0.7; hops( z2, Y2, 7, 6 );
			// (wall behind these as well, but somebody's been at it with a saw)
			S.slab( W + 0.03, 2.8, z2 + 6.6, 7.6, 19, 'left', { holes: [ { x: 2.3, z: - 0.4, flat: 'monkey', r: 1.1 }, { x: - 2, z: 5.6, flat: 'star', r: 1.2 } ] } ); S.slab( - W - 0.03, 2.4, z2 + 10, 7.4, 15, 'right', { holes: [ { x: - 1.6, z: - 0.8, flat: 'heart', r: 1.2 } ] } );
			const z3 = z2 + 6 * D, y3 = Y2( 12 ); S.path( [ [ - W, y3, z3 - 1.6, 5, - PI / 2 ], [ - W, y3, z3 + 0, 5, - PI / 2 ], [ - W, y3, z3 + 5, 5, - PI / 2 ], [ 0, y3 - 0.4, z3 + 14, 5, 0 ], [ 0, y3 - 0.4, z3 + 17, 5, 0 ] ].map( ( p ) => [ p[ 0 ] * 1, ...p.slice( 1 ) ] ), { kind: KIND.spook } );
			end( S, 0, y3 - 0.4, z3 + 20.9 );
			S.bunch( 2, y3 - 0.4, z3 + 18.6 ); S.fruit( [ - W + 0.8, y1 + 1.5, z1 + 5 ] );
			S.ghost( roam( 0, 2.5, Z + 8, 1.5, 9, 0.5 ), roam( 0, 5, z1 + 5, 2, 6, 0.6, 2 ), roam( 0, 3, z2 + 9, 1.5, 9, 0.5, 4 ) );
			const go = ( z, y, k0, n ) => Array.from( { length: n }, ( _, j ) => [ W * side( k0 + j ) * 0.79, y( k0 + j ), z + j * D, j ? { fly: 1 } : { v: 6, on: ( b ) => b.sprung } ] );
			S.route( [ 0, 0, 8, { v: 5 } ], [ W, 0.5, 17, { v: 5 } ], [ W, 0.5, 23.5, { v: 5 } ], ...go( Z, Y, 0, 7 ), [ - W + 0.5, y1, z1 + 1, { fly: 1, r: 2.2 } ], [ - W, y1 + 1.4, z1 + 3.4, { v: 3, r: 0.6 } ], [ - W, y1 + 1.4, z1 + 6.4, { v: 3, r: 0.6 } ], [ - W, y1, z1 + 9, { v: 4, r: 0.7 } ], ...go( z2, Y2, 7, 6 ) );
			S.route( [ - W + 0.5, y3, z3 + 0.6, { fly: 1, r: 2.4 } ], [ - W, y3, z3 + 5, { v: 5 } ], [ 0, y3 - 0.4, z3 + 15.5, { v: 5 } ], [ 0, z3 + 28 ] );

		} },
		{ name: 'The Upside-Down Attic', limit: 100, make( S ) {

			pad( S );
			// floor, ceiling, floor, ceiling: whichever still has boards
			const H = 4.8, V = 13;
			S.box( 0, 0, 8.6, 5, 10.2, { holes: [ { x: - 1.2, z: 8.4, flat: 'round', r: 1 }, { x: 1.2, z: 11.4, flat: 'round', r: 1 } ] } );
			S.slab( 0, 0, 16, 4.4, 4.4, 'up', { pad: V, to: [ 0, H, 18.6 ] } );
			S.slab( 0, H, 24.5, 7, 19, 'down', { holes: [ { x: - 2, z: - 2.6, flat: 'star', r: 1.4 }, { x: 2, z: 1.8, flat: 'star', r: 1.4 }, { x: - 2, z: 6, flat: 'star', r: 1.4 } ] } );
			S.slab( 0, H, 36.4, 4.4, 4.4, 'down', { pad: V, to: [ 0, 0, 38.8 ] } );
			S.box( 0, 0, 43, 8, 16, { holes: [ { x: - 2, z: 42, flat: 'heart', r: 1.5 }, { x: 2, z: 46, flat: 'heart', r: 1.5 } ] } );
			S.moving( 0, 0, 49.2, ( T ) => ( { x: 1.6 * sin( T * 1.1 ) } ) ).box( 0, 3.8, 0, 14, 0.7, { h: 4, kind: KIND.wall, side: KIND.wall, holes: [ { x: 0, y: 0, z: 0, up: 'round', r: 1.6 } ] } );
			S.slab( 0, 0, 53.4, 4.4, 4.4, 'up', { pad: V, to: [ 0, H, 56 ] } );
			// (along a beam up there, that sways)
			const sway = ( T ) => 1.3 * sin( T * 0.8 ); S.slab( 0, H, 57, 7, 10, 'down' ); S.slab( 0, H, 68, 3, 12, 'down', { move: ( T ) => ( { x: sway( T ) } ) } ); S.slab( 0, H, 77.5, 7, 7, 'down' ); S.slab( 0, H, 83.3, 4.4, 4.4, 'down', { pad: V, to: [ 0, 0, 86 ] } );
			S.box( 0, 0, 88, 8, 14 ); S.goal( 0, 0, 92.6 );
			for ( const z of [ 17.4, 34.8, 54.6, 85.4 ] ) S.fruit( [ 0, 2.6, z ] ); S.fruit( [ 0, H - 0.8, 24.2 ] ); S.fruit( [ 0, H - 0.8, 28.4 ] ); S.bunch( - 3, 0, 46 ); for ( const z of [ 65, 69 ] ) S.fruit( [ 0, H - 0.8, z ] );
			S.ghost( roam( 0, 2.4, 24, 2.5, 7, 0.5 ), roam( 0, 1.2, 44, 3, 4, 0.7, 1 ), roam( 0, 3, 68, 3, 6, 0.6, 3 ) );
			S.route( [ 1.3, 8.4, { v: 3, r: 0.6 } ], [ - 1.3, 11.4, { v: 3, r: 0.6 } ], [ 0, 0.5, 16, { v: 5, on: ( b ) => b.sprung } ], [ 0, H - 0.5, 18.4, { fly: 1 } ], ...[ [ - 1.6, 21.9 ], [ 0, 24.2 ], [ 1.6, 26.3 ], [ 0, 28.4 ], [ - 1.6, 30.5 ] ].map( ( [ x, z ] ) => [ x, H, z, { v: 4, r: 0.8 } ] ), [ 0, H, 36.4, { v: 4, on: ( b ) => b.sprung } ], [ 0, 0.5, 38.4, { fly: 1 } ],
				[ 2, 42, { v: 4, r: 0.8 } ], [ - 2, 46, { v: 4, r: 0.8 } ], [ 0, 47.2, { v: 4, r: 0.6, wait: ( T ) => abs( sin( ( T + 0.6 ) * 1.1 ) ) < 0.28 } ], [ 0, 0.5, 53.4, { v: 5, on: ( b ) => b.sprung } ], [ 0, H - 0.5, 55.6, { fly: 1 } ], [ 0, H, 60, { v: 4 } ], [ 0, 0, 0, { v: 5, at: ( T, b ) => [ b.z > 60.5 && b.z < 74 ? sway( T ) : 0, H, b.z + 3 ], on: ( b ) => b.z > 76 } ], [ 0, H, 83.3, { v: 4, on: ( b ) => b.sprung } ], [ 0, 0.5, 85.4, { fly: 1 } ], [ 0, 98 ] );

		} },
		{ name: 'The Locked Parlour', limit: 150, make( S ) {

			pad( S );
			// a door that's shut: what opens it is up the haunted wall (the left one: roll at it)
			S.box( 0, 0, 13, 13, 19, { holes: [ { x: 1.5, z: 13, flat: 'monkey', r: 2 } ] } ); S.slab( - 6.5, 4, 13, 8, 19, 'right', { holes: [ { x: 0.6, z: - 1, flat: 'round', r: 1.3 } ] } ); S.wall( 6.4, 0, 13, 0.4, 19, 5 );
			S.button( - 6.5, 6, 17, 1, [ 1, 0, 0 ] );
			for ( const s of [ - 1, 1 ] ) S.wall( s * 4.3, 0, 22.3, 4.6, 0.6, 5 ); S.wall( 0, 3, 22.3, 4, 0.6, 2 ); S.part( 0, 0, 22.3, { lock: 1 } ).box( 0, 3, 0, 4, 0.4, { h: 3, kind: KIND.rail, side: KIND.rail } );
			// three doors, all alike. Ghosts only mind the ones that lead nowhere
			S.box( 0, 0, 30.5, 13, 16 ); for ( const s of [ - 1, 1 ] ) S.wall( s * 6.3, 0, 30.5, 0.4, 16, 5 ); S.wall( 0, 0, 38.3, 13, 0.4, 5 );
			[ - 4, 0, 4 ].forEach( ( x, k ) => { if ( k === 2 ) S.warp( x, 0, 36.4, 0, 0, 0, 47, 0 ); else S.warp( x, 0, 36.4, 0, 0, 0, 5.6, 0 ); } );
			S.ghost( ( T ) => [ - 4 + 0.7 * sin( T ), 1.4 + 0.2 * sin( T * 2 ), 33.8 ], ( T ) => [ 0.7 * sin( T * 1.1 + 2 ), 1.4 + 0.2 * sin( T * 1.8 ), 33.8 ], roam( 0, 1.6, 13, 4, 6, 0.5 ), roam( 0, 2.6, 60, 2.4, 6, 0.5 ) );
			// a bridge that isn't there, till someone's been on the ceiling
			S.box( 0, 0, 49.5, 9, 9 ); S.slab( - 2.6, 0, 56.2, 3.6, 3.6, 'up', { pad: 13, to: [ - 2.8, 4.8, 58 ] } ); S.box( 1.9, 0, 56, 4.6, 4 );
			S.slab( 0, 4.8, 61.5, 9, 14, 'down', { holes: [ { x: 0, z: - 2, flat: 'star', r: 1.7 }, { x: - 2.8, z: 2.2, flat: 'round', r: 1.2 }, { x: 2.6, z: 1.6, flat: 'round', r: 1.2 } ] } ); S.button( 0, 4.8, 66.4, 2, [ 0, - 1, 0 ] ); S.slab( 2.6, 4.8, 52.6, 3.6, 3.6, 'down', { pad: 13, to: [ 2.6, 0, 51.4 ] } );
			S.part( 1.9, 0, 65, { need: 2 } ).box( 0, 0, 0, 3, 14, { kind: KIND.spook } );
			S.box( 1.9, 0, 76, 8, 8 ); S.goal( 1.9, 0, 77 );
			S.fruit( [ - 5.7, 5.6, 14.6 ] ); S.bananas( [ - 3, 0, 26 ], [ 3, 0, 26 ], 3 ); S.fruit( [ 0, 4, 63.6 ] ); S.bananas( [ 1.9, 0, 61 ], [ 1.9, 0, 69 ], 3 ); S.bunch( 1.9, 0, 73.6 ); S.fruit( [ - 2.6, 2.4, 56.4 ] );
			S.route( [ - 3.4, 8.6, { v: 5 } ], [ - 5.4, 14.5, { v: 5, r: 0.9 } ], [ - 7.5, 2.4, 15, { v: 6, on: ( b ) => !! b.frame } ], [ - 6.5, 6, 17, { v: 4, on: ( b ) => b.open & 2 } ], [ - 6.5, - 1, 17.6, { v: 4, on: ( b ) => ! b.frame } ], [ 0, 19.5, { v: 4 } ], [ 0, 25, { v: 5 } ], [ 4, 31, { v: 5 } ], [ 4, 38, { v: 5, on: ( b ) => b.z > 44 } ], [ - 2, 51, { v: 4 } ],
				[ - 2.6, 0.5, 56.2, { v: 4, on: ( b ) => b.sprung } ], [ - 2.6, 4.3, 57.6, { fly: 1 } ], [ - 2.9, 4.8, 60.6, { v: 3, r: 0.6 } ], [ 0, 4.8, 63, { v: 3, r: 0.6 } ], [ 0, 4.8, 66.4, { v: 3, on: ( b ) => b.open & 4 } ], [ 0, 4.8, 63, { v: 3, r: 0.6 } ], [ 2.9, 4.8, 60.2, { v: 3, r: 0.6 } ], [ 2.8, 4.8, 57, { v: 3, r: 0.7 } ], [ 2.6, 4.8, 52.6, { v: 4, on: ( b ) => b.sprung } ], [ 2.6, 0.5, 51.8, { fly: 1, r: 2.2 } ], [ 1.9, 56, { v: 4 } ], [ 1.9, 72, { v: 5 } ], [ 1.9, 84 ] );

		} },
		{ name: 'The Grandfather Clock', limit: 110, make( S ) {

			pad( S );
			// no walking on walls here: the clock's own works, by the arcade's rules
			const lift = ( T, k ) => 1.2 * sin( T * 0.9 - k * 1.3 );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 3.6 } );
			// books, sliding out of their shelf and in again; a pendulum; a dial with its hands; candles that sink; chandeliers
			for ( let k = 0; k < 4; k ++ ) { S.moving( 0, k * 0.0, 9.6 + k * 4.6, ( T ) => ( { x: ( k % 2 ? - 1 : 1 ) * 2.6 * shuttle( T - k * 0.6, 1.4, 1.3 ) } ) ).box( 0, 0, 0, 4.4, 4.2, { h: 0.9 } ); S.banana( 0, 0, 9.6 + k * 4.6 ); }
			S.path( [ [ 0, 0, 25.7 ], [ 0, 0, 44 ] ], { w: 3.4 } );
			const bob = ( z, w, o ) => { const m = S.moving( 0, 8.4, z, ( T ) => ( { roll: 0.8 * sin( T * w + o ) } ) ); m.box( 0, 0, 0, 0.2, 0.2, { h: 6, kind: KIND.rail, side: KIND.rail } ); m.box( 0, - 5.9, 0, 2.2, 0.6, { h: 2.2, kind: KIND.rail, side: KIND.rail } ); };
			bob( 30, 1.6, 0 ); bob( 35, 1.6, 1.6 ); bob( 40, 1.6, 3.2 );
			S.disc( 0, 0, 51.4, 7.4, { holes: [ 0, 1, 2, 3 ].map( ( k ) => ( { x: 4.8 * sin( k * PI / 2 + PI / 4 ), z: 51.4 + 4.8 * cos( k * PI / 2 + PI / 4 ), r: 1 } ) ) } );
			const hand = S.moving( 0, 0, 51.4, ( T ) => ( { yaw: - T * 0.5 } ) ); hand.box( 0, 0.95, 3.4, 0.7, 5.6, { h: 0.8, kind: KIND.wall, side: KIND.wall } ); S.disc( 0, 1.1, 51.4, 0.8, { h: 1.1, kind: KIND.rail, side: KIND.rail } );
			for ( let k = 0; k < 3; k ++ ) { S.moving( 0, 0, 61.4 + k * 4.8, ( T ) => ( { y: lift( T, k ) } ) ).disc( 0, 0, 0, 2.35, { h: 5, kind: KIND.stem, side: KIND.stem } ); S.banana( 0, 1.2, 61.4 + k * 4.8 ); }
			const swing = ( T ) => 0.42 * sin( T * 1.15 ); S.moving( 0, 8.5, 78.6, ( T ) => ( { pitch: swing( T ) } ) ).box( 0, 0, 0, 0.2, 0.2, { h: 8.8, kind: KIND.rail, side: KIND.rail } ); S.moving( 0, 0, 78.6, ( T ) => ( { y: 8.5 - 9 * cos( swing( T ) ), z: - 9 * sin( swing( T ) ) } ) ).disc( 0, 0, 0, 2.6, { kind: KIND.moving } );
			S.box( 0, - 0.8, 90, 8, 11, { holes: [ { x: - 2, z: 88.6, flat: 'heart', r: 1.3 }, { x: 2, z: 88.6, flat: 'heart', r: 1.3 } ] } ); S.goal( 0, - 0.8, 92.6 );
			S.bananas( [ 0, 0, 27.6 ], [ 0, 0, 42.4 ], 4 ); S.bunch( 0, 0, 57.2 );
			S.ghost( roam( 0, 1.5, 17, 4, 6, 0.6 ), roam( 0, 1.5, 51, 5, 5, 0.8 ), roam( 0, 2, 66, 3, 6, 0.6, 2 ), roam( 0, 1, 88, 3, 3, 0.6 ) );
			const out = ( k, T ) => shuttle( T - k * 0.6, 1.4, 1.3 ), by = ( o ) => ( T ) => { const a = sin( ( T + 0.65 ) * 1.6 + o ), v = cos( ( T + 0.65 ) * 1.6 + o ); return abs( a ) > 0.75 && abs( a * v ) < 0.35; };
			const step = ( a, c ) => ( T ) => { const d = a( T ) - c( T + 0.6 ); return d > 0.02 && d < 2; };
			S.route( [ 0, 6, { v: 4, r: 0.6, wait: ( T ) => [ 0, 1, 2, 3 ].every( ( k ) => out( k, T + 0.5 + k * 0.7 ) < 0.2 && out( k, T + 0.9 + k * 0.7 ) < 0.2 ) } ], [ 0, 14.2, { v: 7, r: 1 } ], [ 0, 18.8, { v: 7, r: 1 } ], [ 0, 24, { v: 7, r: 1 } ], ...[ [ 27.4, 0 ], [ 32.5, 1.6 ], [ 37.5, 3.2 ] ].map( ( [ z, o ] ) => [ 0, z, { v: 4, r: 0.5, wait: by( o ) } ] ), [ 0, 43, { v: 5, r: 0.8, wait: ( T ) => { const a = ( ( - ( T + 0.6 ) * 0.5 ) % ( 2 * PI ) + 2 * PI ) % ( 2 * PI ); return a > PI && a < 1.35 * PI; } } ],
				[ 0, 47, { v: 6, r: 1 } ], [ 2.6, 50.4, { v: 6, r: 0.9 } ], [ 1.4, 55.4, { v: 6, r: 0.9 } ], [ 0, 57.6, { v: 5, r: 0.6, wait: step( () => 0, ( T ) => lift( T, 0 ) ) } ], [ 0, 61.7, { v: 6, r: 0.7, wait: step( ( T ) => lift( T, 0 ), ( T ) => lift( T, 1 ) ) } ], [ 0, 66.5, { v: 6, r: 0.7, wait: step( ( T ) => lift( T, 1 ), ( T ) => lift( T, 2 ) ) } ], [ 0, 71.6, { v: 6, r: 0.6, wait: ( T ) => swing( T + 0.35 ) > 0.36 && lift( T + 0.6, 2 ) > 0.5 } ],
				[ 0, 0, { v: 5, r: 1.8, at: ( T ) => [ 0.9, 78.6 - 9 * sin( swing( T ) ) + 0.9 ], wait: ( T ) => swing( T ) < - 0.3 } ], [ 0.6, 85.5, { v: 6 } ], [ 0, 88.4, { v: 5 } ], [ 0, 98 ] );

		} },
		{ name: 'The Turning Corridor', limit: 110, make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 8.4 ] ], { w: 4 } );
			// a square hall that turns: all four of its walls are floor, where there's any left. Roll at the next one to climb onto it
			const A = 3.4, w = 0.3, L = 11, z0 = 14;
			// (which of the four are there, stretch by stretch)
			const plan = [ [ 1, 1, 1, 1 ], [ 1, 1, 0, 1 ], [ 1, 0, 1, 1 ], [ 0, 1, 1, 0 ], [ 1, 1, 1, 1 ] ];
			plan.forEach( ( p, i ) => p.forEach( ( is, k ) => { if ( is ) { const M = S.moving( 0, A, z0 + i * L, ( T ) => ( { roll: w * T + k * PI / 2 } ) ); M.group.turned = true; M.box( 0, - A, 0, A * 2, L, { kind: KIND.spook, holes: i && i < 4 ? [ { x: ( ( i + k ) % 2 ? - 1 : 1 ) * 1.4, z: 0, flat: [ 'star', 'round', 'heart' ][ ( i + k ) % 3 ], r: 1.3 } ] : null } ); } } ) );
			const ze = z0 + plan.length * L - L / 2; S.box( 0, - 0.5, ze + 7.2, 9, 14 ); S.goal( 0, - 0.5, ze + 9 ); S.wall( 0, - 0.5, ze + 13.9, 9, 0.5, 1.4 );
			for ( let i = 0; i < 5; i ++ ) S.fruit( [ 0, 1.2, z0 + i * L ] ); S.bananas( [ - 1, 0, 6 ], [ 1, 0, 6 ], 2 ); S.bunch( 2.4, - 0.5, ze + 2 );
			S.ghost( ( T ) => [ 1.4 * sin( T * 0.7 ), A + 1.2 * cos( T * 0.9 ), z0 + 22 + 18 * sin( T * 0.23 ) ], ( T ) => [ 1.6 * sin( T * 0.5 + 2 ), A + 1.2 * cos( T * 0.8 ), z0 + 22 + 18 * sin( T * 0.2 + 3 ) ] );
			// (the bot: which wall it's on, which it wants there, round to that by the next one along; and at the end down with whichever is the floor by then)
			const mod = ( v, n ) => ( ( v % n ) + n ) % n, want = [ 0, 0, 3, 2, 2 ], at = ( T, k, u, z ) => { const f = w * T + k * PI / 2; return [ A * sin( f ) + cos( f ) * u, A - A * cos( f ) + sin( f ) * u, z ]; };
			S.route( [ 0, 7.6, { v: 4 } ], [ 0, 0, 0, { v: 5, on: ( b ) => b.z > ze - 0.2, at: ( T, b ) => {

				const u = b.frame ? b.frame[ 1 ] : [ 0, 1, 0 ], c = mod( Math.round( ( Math.atan2( - u[ 0 ], u[ 1 ] ) - w * T ) / ( PI / 2 ) ), 4 ), i = max( 0, min( 4, floor( ( b.z - z0 ) / L + 0.5 ) ) ), n = ( b.z - z0 ) / L + 0.5 - i, low = mod( Math.round( - w * T / ( PI / 2 ) ), 4 ), flat = abs( w * T + low * PI / 2 - 2 * PI * Math.round( ( w * T + low * PI / 2 ) / ( 2 * PI ) ) );
				const to = i > 3 ? low : i === 2 && n > 0.62 ? 2 : i === 1 && n > 0.7 || i === 2 ? 3 : want[ i ], hole = i && i < 4 ? ( ( i + c ) % 2 ? 1 : - 1 ) * 1.8 : 0;
				if ( c !== to ) { const s = mod( to - c, 4 ) === 1 ? 1 : mod( to - c, 4 ) === 3 ? - 1 : 1; return at( T, c, s * 6, z0 + L * ( i + ( i === 1 ? 0.38 : i === 2 ? 0.36 : 0 ) ) ); }
				return at( T, c, hole, i > 3 && ( flat > 0.4 ) ? z0 + 4 * L : b.z + 3 );

			} } ], [ 0, ze + 12, { v: 5 } ] );

		} },
		{ name: 'Candlelight Walk', limit: 110, make( S ) {

			pad( S );
			// a road nobody can see: candles light along its sides as you come. It winds, goes right over, and there's a ferry
			const X = - 4, ferry = ( T ) => shuttle( T, 3, 2.2 ), zf = ( T ) => 114.5 + 9.4 * ferry( T );
			S.unseen( () => S.path( [ [ 0, 0, 3.4 ], [ 0, 0, 8 ], [ 5, 0, 18 ], [ 5, 0, 25 ], [ X, - 1, 38 ], [ X, - 1, 44.2 ] ], { w: 4.4, candles: 2.5 } ) );
			S.disc( X, - 1, 48, 4.2, { holes: [ { x: X + 1.6, z: 48.4, flat: 'heart', r: 1.1 } ] } );
			S.unseen( () => S.path( [ [ X, - 1, 51.8, 5, 0 ], [ X, - 1, 55, 5, 0 ], [ X, 0, 65, 5, - PI / 2 ], [ X, 1, 75, 5, - PI ], [ X, 1, 80, 5, - PI ], [ X, 0, 90, 5, - 1.5 * PI ], [ X, - 1, 100, 5, - 2 * PI ], [ X, - 1, 103, 5, - 2 * PI ] ], { kind: KIND.spook, candles: 2.5 } ) );
			S.box( X, - 1, 107.5, 8, 9.2 );
			const F = S.moving( 0, 0, 0, ( T ) => ( { z: zf( T ) } ) ); F.unseen( () => F.box( X, - 1, 0, 4.6, 4.6 ) ); for ( const a of [ - 1, 0, 1 ] ) for ( const b of [ - 1, 0, 1 ] ) if ( a || b ) F.candle( X + a * 2.1, - 1, b * 2.1 );
			S.unseen( () => S.path( [ [ X, - 1, 126.4 ], [ X, - 1, 130 ], [ 2, - 1, 139 ], [ 2, 0, 146 ], [ - 3, 0.6, 155 ], [ - 3, 0.6, 160.2 ] ], { w: 3.6, candles: 2.3 } ) );
			end( S, - 3, 0.6, 164 );
			for ( const [ x, z ] of [ [ 0, 7 ], [ 5, 18 ], [ 5, 25 ] ] ) S.banana( x, 0, z ); S.banana( X, - 1, 42 ); for ( const z of [ 74, 78, 82 ] ) S.fruit( [ X, 0.2, z ] ); S.bunch( X + 2.8, - 1, 106 ); S.banana( X, - 1, 129 ); S.banana( 2, - 0.95, 139 ); S.banana( - 3, 0.6, 157 );
			S.ghost( roam( 2, 1.4, 22, 5, 9, 0.4 ), roam( X, 1.4, 48, 3, 3, 0.7, 1 ), roam( X, 2.6, 78, 4, 14, 0.4, 2 ), roam( X, 0.6, 119, 3, 5, 0.6 ), roam( - 1, 1.6, 146, 4, 9, 0.5, 3 ) );
			S.route( ...[ [ 0, 8 ], [ 2.4, 13.4 ], [ 5, 18.5 ], [ 5, 25 ], [ 0.6, 31.6 ], [ X, 38.5 ], [ X - 1, 44 ] ].map( ( p ) => [ ...p, { v: 5, r: 0.9 } ] ), [ X - 1.6, 48.4, { v: 4, r: 0.8 } ], [ X, 51.6, { v: 4, r: 0.8 } ], ...[ [ - 1, 55 ], [ 0, 65 ], [ 1, 75 ], [ 1, 80 ], [ 0, 90 ], [ - 1, 102 ] ].map( ( [ y, z ] ) => [ X, y, z, { v: 6 } ] ),
				[ X + 2.6, 106, { v: 4, r: 0.8 } ], [ X, 110.6, { v: 4, r: 0.6, wait: ( T ) => ferry( T ) === 0 && ferry( T + 1 ) === 0 } ], [ X, 0, { v: 4, r: 0.8, at: ( T ) => [ X, zf( T ) ], wait: ( T ) => ferry( T ) === 1 && ferry( T + 1 ) === 1 } ], [ X, 129.5, { v: 5, r: 0.8 } ], ...[ [ - 1.2, 134 ], [ 2, 139.5 ], [ 2, 146 ], [ - 0.4, 150.5 ], [ - 3, 155.5 ], [ - 3, 161 ] ].map( ( p ) => [ ...p, { v: 5, r: 0.8 } ] ), [ - 3, 172 ] );

		} },
		{ name: 'The Candle Maze', limit: 150, reach: 7, keep: true, make( S ) {

			pad( S );
			// the same in the dark, but which way? Cells (o) and the roads between them; two ways through, the rest leads nowhere. Ghosts keep to the dead ends. What's been lit stays lit
			const plan = [
				'o-o-o-o-o o-o',
				'|   |   |   |',
				'o   o-o o-o o',
				'|         | |',
				'o-o-o-o   o-o',
				'| |   |     |',
				'o o   o-o o-o',
				'  |     | |  ',
				'o-o   o-o o  ',
				'|     |   |  ',
				'o   o-o   o-o',
				'    |       |',
				'  o-o-o o-o-o',
				'  |     |    ',
				'  o-o-o-o    ' ], C = 5.4, W = 4, z0 = 7.8, at = ( c, r ) => [ ( c - 3 ) * C, z0 + r * C ], has = ( i, j ) => ( plan[ j ]?.[ i ] ?? ' ' ) !== ' ';
			S.unseen( () => {

				S.path( [ [ 0, 0, 3.4 ], [ 0, 0, z0 - W / 2 ] ], { w: W } );
				for ( let r = 0; r < 8; r ++ ) for ( let c = 0; c < 7; c ++ ) if ( has( c * 2, r * 2 ) ) {

					const [ x, z ] = at( c, r ), e = W / 2 - 0.14; S.box( x, 0, z, W, W );
					if ( has( c * 2 + 1, r * 2 ) ) S.box( x + C / 2, 0, z, C - W, W ); if ( has( c * 2, r * 2 + 1 ) ) S.box( x, 0, z + C / 2, W, C - W );
					for ( const a of [ - 1, 1 ] ) for ( const b of [ - 1, 1 ] ) S.candle( x + a * e, 0, z + b * e );
					for ( const [ a, b ] of [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) if ( ! has( c * 2 + a, r * 2 + b ) && ! ( c === 3 && ( r === 0 && b < 0 || r === 7 && b > 0 ) ) ) S.candle( x + a * e, 0, z + b * e );

				}
				S.path( [ [ 0, 0, z0 + 7 * C + W / 2 ], [ 0, 0, z0 + 7 * C + 5 ] ], { w: W, candles: 1.6 } );

			} );
			end( S, 0, 0, z0 + 7 * C + 8.9 );
			const go = ( ...p ) => p.map( ( [ c, r ] ) => at( c, r ) ), ways = go( [ 3, 0 ], [ 4, 0 ], [ 4, 1 ], [ 5, 1 ], [ 5, 2 ], [ 6, 2 ], [ 6, 3 ], [ 5, 3 ], [ 5, 4 ], [ 5, 5 ], [ 6, 5 ], [ 6, 6 ], [ 5, 6 ], [ 4, 6 ], [ 4, 7 ], [ 3, 7 ] );
			for ( const [ x, z ] of go( [ 5, 1 ], [ 6, 3 ], [ 5, 5 ], [ 4, 6 ], [ 1, 2 ], [ 3, 3 ], [ 2, 5 ], [ 2, 7 ] ) ) S.banana( x, 0, z ); { const [ [ x, z ] ] = go( [ 0, 5 ] ); S.bunch( x, 0, z ); }
			S.ghost( ...go( [ 3, 1 ], [ 5, 0 ], [ 0, 3 ], [ 0, 5 ], [ 3, 6 ] ).map( ( [ x, z ], k ) => roam( x, 1.5, z, 0.5, 0.5, 0.8, k * 1.7 ) ) );
			S.route( ...ways.map( ( p ) => [ ...p, { v: 3.4, r: 0.8 } ] ), [ 0, z0 + 7 * C + 18 ] );

		} },
		{ name: 'The Witching Hour', limit: 150, make( S ) {

			pad( S );
			// all of it: over the top, up on edge, wall to wall, the ceiling, and the clock at the end
			S.path( [ [ 0, 0, 3.4, 5, 0 ], [ 0, 0, 7, 5, 0 ], [ 0, 1.2, 16, 5, PI / 2 ], [ 0, 2.4, 25, 5, PI ], [ 0, 2.4, 31, 5, PI ], [ 0, 1.2, 40, 5, 1.5 * PI ], [ 0, 0, 49, 5, 2 * PI ], [ 0, 0, 52, 5, 2 * PI ] ], { kind: KIND.spook } );
			S.box( 0, 0, 55.9, 10, 8.2, { holes: [ { x: 1, z: 56.4, flat: 'monkey', r: 1.4 } ] } );
			const q = ( T ) => shuttle( T, 1.8, 3 ) * PI / 2, on = ( T ) => q( T ) > 1.56 && q( T + 0.9 ) > 1.56, up = ( T ) => ( { roll: q( T ) } ), V = 13, X = - 4.8, D = 3.1;
			S.slab( 0, 0, 65.2, 6, 10, 'up', { move: up, holes: [ { x: 1.7, z: 0.6, flat: 'star', r: 1.2 } ] } ); S.slab( 0, 0, 72.2, 4.4, 4.4, 'left', { pad: V, to: [ X, 0, 75.2 ] } );
			const z1 = 75.2, x = ( k ) => ( k % 2 ? 0 : X ), y = ( k ) => k * 0.5; for ( let k = 0; k < 5; k ++ ) { S.slab( x( k ), y( k ), z1 + k * D, 4.4, 4.4, k % 2 ? 'left' : 'right', { pad: V, to: [ x( k + 1 ), k > 3 ? 2.4 : y( k + 1 ), z1 + ( k + 1 ) * D ] } ); if ( k ) S.fruit( [ X / 2, y( k ) - 0.2, z1 + ( k - 0.5 ) * D ] ); }
			S.slab( 0.03, 1, z1 + 1.55, 8, 8.4, 'left' ); S.slab( X - 0.03, 1, z1 + 2 * D, 8, 4 * D + 4.4, 'right' );
			const z2 = z1 + 5 * D; S.path( [ [ 0, 2.4, z2 - 1.9, 5, PI / 2 ], [ 0, 2.4, z2 + 3, 5, PI / 2 ], [ - 2.4, 4.8, z2 + 12, 5, PI ], [ - 2.4, 4.8, z2 + 16, 5, PI ] ], { kind: KIND.spook } );
			S.slab( - 2.4, 4.8, z2 + 22, 8, 12, 'down', { holes: [ { x: - 1.9, z: - 1, flat: 'heart', r: 1.5 }, { x: 1.9, z: 2.6, flat: 'heart', r: 1.5 } ] } ); S.slab( - 2.4, 4.8, z2 + 30.4, 4.4, 4.4, 'down', { pad: V, to: [ - 2.4, 0, z2 + 33 ] } );
			const z3 = z2 + 28; S.box( - 2.4, 0, z3 + 8, 8, 16, { holes: [ { x: - 4.6, z: z3 + 9, flat: 'star', r: 1.4 }, { x: - 0.2, z: z3 + 9, flat: 'star', r: 1.4 } ] } );
			S.path( [ [ - 2.4, 0, z3 + 16 ], [ - 2.4, 0, z3 + 30 ] ], { w: 3.4 } );
			for ( const [ z, o ] of [ [ 20, 0 ], [ 26, 1.7 ] ] ) { const m = S.moving( - 2.4, 8.4, z3 + z, ( T ) => ( { roll: 0.8 * sin( T * 1.7 + o ) } ) ); m.box( 0, 0, 0, 0.2, 0.2, { h: 6, kind: KIND.rail, side: KIND.rail } ); m.box( 0, - 5.9, 0, 2.2, 0.6, { h: 2.2, kind: KIND.rail, side: KIND.rail } ); }
			end( S, - 2.4, 0, z3 + 33.9 );
			for ( const z of [ 26, 30 ] ) S.fruit( [ 0, 1.6, z ] ); S.bunch( - 2.4, 0, z3 + 11.6 ); S.bananas( [ - 2.4, 0, z3 + 17.6 ], [ - 2.4, 0, z3 + 28.6 ], 3 );
			S.ghost( roam( 0, 2, 28, 4, 8, 0.4 ), roam( 0, 1.4, 56, 3, 3, 0.7 ), roam( X / 2, 1.5, 84, 1.6, 8, 0.5 ), roam( - 2.4, 2.4, z2 + 22, 3, 6, 0.5, 2 ), roam( - 2.4, 1.4, z3 + 23, 2, 7, 0.5 ) );
			const by = ( o ) => ( T ) => { const a = sin( ( T + 0.65 ) * 1.7 + o ), v = cos( ( T + 0.65 ) * 1.7 + o ); return abs( a ) > 0.75 && abs( a * v ) < 0.35; };
			S.route( ...[ [ 0, 0, 7 ], [ 0, 1.2, 16 ], [ 0, 2.4, 25 ], [ 0, 2.4, 31 ], [ 0, 1.2, 40 ], [ 0, 0, 50 ] ].map( ( p ) => [ ...p, { v: 6 } ] ), [ - 2.8, 54.6, { v: 4, r: 0.8 } ], [ - 2.6, 58, { v: 3, r: 0.8, wait: ( T ) => q( T ) < 0.01 && q( T + 1 ) < 0.02 } ], [ - 1, 0, 62, { v: 5, r: 0.8 } ], [ 0, 0, 68.4, { v: 4, r: 0.7, wait: on, at: ( T, b ) => { const a = q( T ), u = b.z < 67.4 ? - 1.2 : 0; return [ cos( a ) * u, sin( a ) * u, 68.4 ]; } } ], [ 0, 0, 72.2, { v: 5, on: ( b ) => b.sprung } ],
				...[ 0, 1, 2, 3, 4 ].map( ( k ) => [ x( k ) + ( k % 2 ? - 0.5 : 0.5 ), y( k ), z1 + k * D, { fly: 1 } ] ), [ - 0.5, 2.4, z2 + 0.2, { fly: 1, r: 2.4 } ], [ 0, 2.4, z2 + 3, { v: 4 } ], [ - 2.4, 4.8, z2 + 13, { v: 5 } ], [ - 4, 4.8, z2 + 20.6, { v: 4, r: 0.8 } ], [ - 0.8, 4.8, z2 + 24.8, { v: 4, r: 0.8 } ].map( ( v, i ) => ( i === 0 ? - 0.6 : v ) ), [ - 2.4, 4.8, z2 + 30.4, { v: 4, on: ( b ) => b.sprung } ], [ - 2.4, 0.5, z3 + 4, { fly: 1, r: 2.4 } ],
				[ - 2.4, z3 + 12, { v: 4, r: 0.8 } ], [ - 2.4, z3 + 17.4, { v: 4, r: 0.5, wait: by( 0 ) } ], [ - 2.4, z3 + 23.2, { v: 4, r: 0.5, wait: by( 1.7 ) } ], [ - 2.4, z3 + 29, { v: 5 } ], [ - 2.4, z3 + 42 ] );

		} }
	] }
];

// where everyone rolls about while the host sets things up: a round field with a rim, bumpers, a turntable, a ramp
export const LOBBY = { name: 'Playground', theme: 'meadow', make( S ) {

	S.start( 0, 0, - 9 );
	S.disc( 0, 0, 0, 16 );
	const rim = [];
	for ( let k = 0; k <= 40; k ++ ) { const a = k / 40 * PI * 2; rim.push( [ sin( a ) * 16.6, 0.02, cos( a ) * 16.6 ] ); }
	S.path( rim, { w: 1.6, rail: 1, smooth: false } );
	for ( const [ x, z ] of [ [ - 7, 5 ], [ - 9.5, 0 ], [ - 5, 9.5 ] ] ) S.bumper( x, 0, z, 0.9 );
	S.moving( 8, 0.12, 3, ( T ) => ( { yaw: T * 0.7 } ) ).disc( 0, 0, 0, 3.6, { h: 0.12 } );
	S.box( 0, 1.5, 11.2, 5, 3, { h: 1.5 } ); S.box( 0, 0.76, 7.1, 5, 5.6, { h: 0.3, pitch: - 0.28 } );
	S.bunch( 0, 1.5, 11.2 );
	S.trampoline( - 4.5, 0.12, - 3.5, 1.7, 11, { floor: 0.12 } ); S.banana( - 4.5, 2.6, - 3.5 );
	S.mine( 9.5, 0, - 6 ); S.mine( 11.4, 0, - 5 ); // (to try)

} };

const cache = new Map();
/** a stage by course and number (course −1: the playground) */
export function getStage( course, i ) {

	const k = `${ course }:${ i }`;
	if ( ! cache.has( k ) ) cache.set( k, { ...buildStage( course < 0 ? LOBBY : { gravity: COURSES[ course ].gravity, ...COURSES[ course ].stages[ i ] } ), theme: course < 0 ? LOBBY.theme : COURSES[ course ].theme } );
	return cache.get( k );

}
