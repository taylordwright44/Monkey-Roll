// Stages, put together from pieces: levels.js says which. What's made is both what the ball rolls on (physics.js) and
// what's drawn (render/stage-view.js): triangles in groups, group 0 still, the others each with its own movement.
//
//   const stage = buildStage( level )
//   → { groups: [ { pos, nrm, uv, kind, layer, x, y, z, yaw, move, bouncy, spring, reach } ], warps: [ { x, y, z, yaw, to } ], bananas: [ { x, y, z, worth } ], mines: [ { x, y, z, n, g } ], buttons: [ { x, y, z, up, id } ], ghosts: [ ( T ) => [ x, y, z ] ], goal, start,
//       route, low, box, limit }
//
// Builder (level.make( S )); y is a piece's top; yaw 0 faces +z:
//   S.start( x, y, z, yaw )   S.goal( x, y, z, yaw )   S.route( [ x, z, { v, wait, r } ], … )   (a way through: for the tests' bot)
//   S.box( x, y, z, w, d, { h, yaw, pitch, kind, holes } )   S.disc( x, y, z, r, { hole, h, kind, holes } )   (holes: cut.js; kind: KIND.ice …; KIND.ride, on a path or a pipe: held to, fast, whichever way up)   S.wall( x, y, z, w, d, h )
//   S.path( [ [ x, y, z, w?, bank? ], … ], { w, rail, smooth, kind } )   (bank > 0: its +x side up, going +z)
//   S.pipe( points, { r, arc, mouth, gaps: [ [ f0, f1, t0, t1 ], … ] } )   a half-pipe (arc 2: nearly closed; π: a tunnel; gaps: pipeLine)         S.bumper( x, y, z, r )
//   S.trampoline( x, y, z, r, v, { floor } )   (floor: how far below it the floor it stands on is: a ramp all round from there, to roll up)   S.mushroom( x, y, z, r, { v, h } )   they throw the ball up at v m/s ( v² / 42 m high )
//   S.cloud( x, y, z, r, v )   throws the ball up too, off its puffs   S.lollipop( x, y, z, { r, speed, phase } )   on its stick, turning: past its side
//   S.spiral( x, y, z, { R, w, P, turns, speed, hand, pops: [ [ turn, across, turned ], … ] } )   a ribbon wound about the way ahead, turning like a screw: what's at its
//        bottom (y) is taken along at P · speed / 2π m/s; pops: lollipops that stand on it and come round with it, with a hole to go through (turned: 0 square across the ribbon … π / 2 facing back along the way)
//   S.donut( x, y, z, { R, r, speed } )   a ring to fly through (+z), its middle there
//   S.warp( x, y, z, yaw, X, Y, Z, YAW )   a ring to roll into, and the one it comes out of
//   S.loop( x, y, z, yaw, { r, w, shift, bananas } )   a loop: in at x, y, z, out `shift` m to its +x side of there; it takes ~20 m/s (r 4)
//        (ice: made of it, to look at)
//   S.crossing( x, y, z, { dir, w, P, phase } )   a railway over the way there, going ±x out of one great rock into another: a train every P s; before it comes the lamps flash, a bell rings and a bar comes down in front (w: as wide as the road; rock: how far on their middle is, and how big they are; rocks: another crossing, whose rocks this one's line goes into too). → { on( T ), free( T, s ) }: a train about; none for the next s seconds
//        (kind: KIND.rails on a path or a box about x 0: a railway's sleepers and rails, only drawn: as smooth as any floor)   S.trestle( x, y, z, w, h )   a pair of legs under a road, only to look at
//   S.tumbleweed( x, y, z, { a, w, phase, r, hop, yaw } )   blown to and fro across the way there, a m to each side, bouncing hop m; knocks you along
//   S.boost( x, y, z, { yaw, w, d, v, pitch } )   a pad that sends the ball off at v m/s, the way it points
//   S.mine( x, y, z )   a landmine, set down on the floor there; of a moving part: goes with it (mines.js)
//   S.pipe( …, { outside: true } )   the same line, but its top, of a tube to ride on the outside of
//   S.track( x, y, z, { yaw, w, kind, posts } ).go( len, { rise, turn, bank, loop, shift, roll, heart, by, fruit, bunch, open, rocks, mines, boost } ).go( … ).end()
//        a track to ride, like a roller coaster's, piece after piece from there (track.js); → { x, y, z, yaw } where it ends
//   S.asteroid( x, y, z, r, move )   a rock afloat   S.satellite( x, y, z, { reach, speed, arms, upright, phase } )   its wings sweep the floor, or (upright) go round like a fan's, across the way
//   S.ferris( x, y, z, { r, speed, n, yaw, phase } )   a big wheel, its middle there, to go through (+z, as it's yawed) between n spokes; all of it solid
//   S.moving( x, y, z, move, yaw )   → the same builder, for a part of its own that moves: move( T ) → { x, y, z, yaw, pitch, roll }
//        (its .group.gone = ( T ) => true: not solid then, only drawn; its .group.look = ( T ) => …: drawn so instead, like move, and only drawn: a shake before it goes)
//   S.slab( x, y, z, w, d, faces, { pad: v, … } )   a haunted floor (KIND.spook), the middle of its top there; faces 'up' 'down' 'left' (−x) 'right' or an angle rolled (+: its top toward −x);
//        down is into it for whoever's on it. pad: a trampoline of it instead (w: across; v m/s; to: [ x, y, z ], a point of the floor across from it: it throws there). A path or a box can be haunted too: kind: KIND.spook; a path's bank may go right round (one width all along: straight on follows its edges)
//   S.button( x, y, z, id, up )   rolled over: opens S.part( x, y, z, { lock: id } ) and makes S.part( x, y, z, { need: id } ) be there, for whoever did, till they fall (ids 1 … 9)
//   S.wagon( kind, z0, z1, y )   a wagon standing under a roof at y: caboose, coach, box (hollow), coal, flat, tank, safe, engine   S.signals( { P, V, z0, z1 } )   the land rushes by at V m/s, and with it signals whose arms sweep one half of the train, then the other, every P s. → next( T, z ): { t: s till one comes by there, s: its side }
//   S.boulder( [ [ x, y, z ], … ], { r, P, phase, v } )   a round rock that rolls along that line on the floor, over its end and down, again every P s: shoves whoever's in its way. → { near( T, x, z, d ) }: one within d m of there
//   S.trapdoor( x, y, z, w, d, { P, phase } )   two leaves flush with the floor that shake, drop open for a second and shut again, every P s. → firm( T, s ): shut for that much longer
//   S.crusher( x, y, z, w, d, { P, phase, h } )   a block that hangs h up, shakes and slams down on the floor: whoever's under it is out. → up( T, s ): out of the way for that much longer
//   S.puffball( x, y, z, { r, P, phase, v, reach } )   lies there and swells; bursts every P s and shoves whoever's within reach away at v m/s (physics.js: puffAt)
//   S.lamp( x, y, z )   a little mushroom that lights up once the ball's touched it, and shows what's of KIND.dim about it (a floor that's dark otherwise)   S.fireflies( [ [ x, y, z ], … ] )   they hang along that line, a m up: the way to go
//   S.stalk( x, z, y0, y1, r, { doors } )   a hollow stalk, standing
//   S.unseen( ( S ) => … )   whatever's built in there is as solid as ever, but not drawn   S.candle( x, y, z, up )   lights when a ball's within the level's `reach` (11 m), and goes out behind it (keep: true in the level: stays lit); S.path( …, { candles: m } ): along both its sides, that far apart
//   S.fan( x, y, z, { r, h, v, blow } )   lies in the floor, its top there, and blows up: the ball floats h m above it, and can be steered off
//   S.fan( x, y, z, { yaw, len, v, r, carry, push, blow, lee, stand } )   stands on the floor there and blows the way it's yawed, len m far, up to v m/s; carry: held up in its stream too, over a gap; push: m/s², how
//        hard ( under 8: can be rolled against ); blow( T ) → 0 … 1: how strong it is just then; lee: [ [ x0, x1, z0, z1 ], … ] where it can't get at you: behind a wall
//   S.gust( x, y, z, { yaw, r, len, v, blow } )   a ring in the air, its middle there: through it, and carried on by its wind
//   S.tornado( x, y, z, { r, h, out, hand, v, lift, show } )   its foot there, r wide at its top: takes whoever comes near round it (hand 1: on its −x side going +z) and up h m, and lets go toward `out` (a yaw); show: only to look at
//   S.balloon( x, y, z, { r, v, move } )   a hot-air balloon, its top there: throws the ball up like a trampoline
//   S.propeller( x, y, z, { reach, speed, arms, upright, phase, yaw } )   lying flat, its blades sweep the floor there; upright: goes round across the way, its hub at y
//   S.card( x, y, z, { w, d, yaw, pitch, face, turn, holes } )   a playing card to roll on (turn: lying sideways; on a part with .group.crush = true: whoever it comes down on is out, unless they're in a hole of it)   S.chip( x, y, z, r, h )   a stack of chips, h high
//   S.die( size )   on a part of its own, about its middle   S.coin( r, t )   a chip on its edge, t thick, facing ±z (both: tumble(), rolls() in levels.js)   S.orb( r, kind )   a sphere there
//   S.wheel( r0, r1, n, ( k ) => FACE.red … or null )   a ring of n pockets, y 0, about its middle (null: no floor there)
//   S.flipper( x, y, z, side, { L, dir, flip } )   a pinball flipper: hinged at x (side 1: the +x one), dir ±1: which way the table falls (z); flip( T ) 0 … 1
//   S.reel( x, y, z, w, h, face, open )   one of a slot machine's: a slab across the way that's sunk in the floor while open( T ) is 1
//   S.ghost( ( T ) => [ x, y, z ] )   floats about; to be rolled through
//   S.banana( x, y, z )   S.bananas( [ x, y, z ], [ x, y, z ], n )   S.bunch( x, y, z )   (worth 10)

import { KIND, G, GOAL, poseOf, toWorld } from './physics.js';
import { cutOut } from './cut.js';
import { createTrack } from './track.js';
export { KIND };
/** the casino's pictures: cells of a sheet 4 across, 5 down (render/faces.js draws it) */
export const FACE = { ace: 0, king: 1, queen: 2, jack: 3, back: 4, seven: 5, cherry: 6, bell: 7, one: 8, two: 9, three: 10, four: 11, five: 12, six: 13, red: 14, black: 15, green: 16, gold: 17, ivory: 18, chip: 19 };
export const cellAt = ( c, u, v ) => [ ( c % 4 + 0.02 + 0.96 * u ) / 4, 1 - ( Math.floor( c / 4 ) + 0.98 - 0.96 * v ) / 5 ];
const CORNERS = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ];
const RAIL = { h: 0.42, w: 0.24 }, THICK = 0.5;

const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const sub = ( a, b ) => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const unit = ( a ) => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; };
const along = ( p, d, k ) => [ p[ 0 ] + d[ 0 ] * k, p[ 1 ] + d[ 1 ] * k, p[ 2 ] + d[ 2 ] * k ];

// a smooth line through the points (Catmull–Rom), a point about every `step` m; the values after z go along, eased
export function smoothLine( pts, step = 0.6, smooth = true ) {

	const out = [];
	for ( let i = 0; i < pts.length - 1; i ++ ) {

		const p1 = pts[ i ], p2 = pts[ i + 1 ], p0 = pts[ i - 1 ] ?? p1.map( ( v, k ) => 2 * v - p2[ k ] ), p3 = pts[ i + 2 ] ?? p2.map( ( v, k ) => 2 * v - p1[ k ] );
		const n = Math.max( 1, Math.ceil( Math.hypot( p2[ 0 ] - p1[ 0 ], p2[ 1 ] - p1[ 1 ], p2[ 2 ] - p1[ 2 ] ) / step ) );
		for ( let k = i ? 1 : 0; k <= n; k ++ ) {

			const t = k / n;
			out.push( p1.map( ( _, a ) => ( a < 3 && smooth ? 0.5 * ( 2 * p1[ a ] + ( p2[ a ] - p0[ a ] ) * t + ( 2 * p0[ a ] - 5 * p1[ a ] + 4 * p2[ a ] - p3[ a ] ) * t * t + ( 3 * p1[ a ] - p0[ a ] - 3 * p2[ a ] + p3[ a ] ) * t ** 3 ) : p1[ a ] + ( p2[ a ] - p1[ a ] ) * t ) ) );

		}

	}
	return out;

}

// a pipe's rings: t round it, 0 at the bottom, + to the right, π at the top. A point's 4th value: how far round it goes there (arc);
// mouth: how wide it is where it's flat (it curls up from a road, and out into one)
export function pipeLine( pts, { r = 3.2, step = 0.8, arc = 1.25, mouth = 0, outside = false } = {} ) {

	const P = smoothLine( pts.map( ( p ) => [ p[ 0 ], p[ 1 ], p[ 2 ], p[ 3 ] ?? arc ] ), step ), n = Math.round( 11 * Math.max( ...P.map( ( p ) => p[ 3 ] ) ) );
	let far = 0;
	const F = P.map( ( p, i ) => {

		const a = P[ Math.max( 0, i - 1 ) ], b = P[ Math.min( P.length - 1, i + 1 ) ], f = unit( sub( b.slice( 0, 3 ), a.slice( 0, 3 ) ) ), right = unit( [ f[ 2 ], 0, - f[ 0 ] ] ), up = unit( cross( f, right ) );
		if ( i ) far += Math.hypot( ...sub( p.slice( 0, 3 ), P[ i - 1 ].slice( 0, 3 ) ) );
		const A = p[ 3 ], q0 = mouth ? ( mouth / 2 + ( Math.PI * r - mouth / 2 ) * A / Math.PI ) / A : r;
		if ( outside ) { const at = ( t, lift = 0 ) => along( along( p, right, Math.sin( t ) * ( r + lift ) ), up, Math.cos( t ) * ( r + lift ) - r ); return { arc: A, at, far, ring: Array.from( { length: n + 1 }, ( _, k ) => { const t = ( k / n * 2 - 1 ) * A; return { i: at( t ), o: at( t, - 0.35 ), n: along( along( [ 0, 0, 0 ], right, Math.sin( t ) ), up, Math.cos( t ) ), uv: [ t * r, far ] }; } ) }; }
		const at = ( t, lift = 0 ) => { const s = Math.sin( t ), c = Math.cos( t ), q = q0 - lift; return along( along( p, right, s * q ), up, q0 - c * q ); };
		return { arc: A, at, far, ring: Array.from( { length: n + 1 }, ( _, k ) => { const t = ( k / n * 2 - 1 ) * A; return { i: at( t ), o: at( t, - 0.35 ), n: along( along( [ 0, 0, 0 ], right, - Math.sin( t ) ), up, Math.cos( t ) ), uv: [ t * q0, far ] }; } ) };

	} );
	return { F, n };

}

// a haunted road's bank, instead of straight from point to point: no jerk where it starts, stops or changes how fast it twists (a monotone cubic)
function turnGently( pts, P, step ) {

	const n = [], v = pts.map( ( p ) => p[ 4 ] ?? 0 ); for ( let i = 0; i < pts.length - 1; i ++ ) n.push( Math.hypot( ...sub( pts[ i + 1 ], pts[ i ] ) ) );
	const s = n.map( ( l, i ) => ( v[ i + 1 ] - v[ i ] ) / l ), m = v.map( ( _, i ) => ( i && i < n.length && s[ i - 1 ] * s[ i ] > 0 ? 2 * s[ i - 1 ] * s[ i ] / ( s[ i - 1 ] + s[ i ] ) : 0 ) );
	let at = 0;
	n.forEach( ( l, i ) => { const c = Math.max( 1, Math.ceil( l / step ) ); for ( let k = i ? 1 : 0; k <= c; k ++ ) { const t = k / c, a = t * t, b = a * t; P[ at ++ ][ 4 ] = v[ i ] * ( 2 * b - 3 * a + 1 ) + m[ i ] * l * ( b - 2 * a + t ) + v[ i + 1 ] * ( 3 * a - 2 * b ) + m[ i + 1 ] * l * ( b - a ); } } );

}

function group( x = 0, y = 0, z = 0, yaw = 0, move = null ) {

	const g = { pos: [], nrm: [], uv: [], kind: [], x, y, z, yaw, move, bouncy: false, spring: 0, reach: 0, pieces: [] };
	// a triangle, or a quad ( a, b, c, d round its edge ): facing the side it's counterclockwise from; normals: one, or one a corner
	g.tri = ( a, b, c, kind, uv = null, n = null ) => {

		const f = n ? null : unit( cross( sub( b, a ), sub( c, a ) ) );
		[ a, b, c ].forEach( ( p, i ) => { g.pos.push( ...p ); g.nrm.push( ...( f ?? n[ i ] ) ); g.uv.push( ...( uv ? uv[ i ] : [ 0, 0 ] ) ); g.kind.push( kind ); } );

	};
	g.quad = ( a, b, c, d, kind, uv = null, n = null ) => { g.tri( a, b, c, kind, uv && [ uv[ 0 ], uv[ 1 ], uv[ 2 ] ], n && [ n[ 0 ], n[ 1 ], n[ 2 ] ] ); g.tri( a, c, d, kind, uv && [ uv[ 0 ], uv[ 2 ], uv[ 3 ] ], n && [ n[ 0 ], n[ 2 ], n[ 3 ] ] ); };
	return g;

}

// (for what turns about its own z: a ring there, from z0 to z1, r0 to r1 from the middle; and a blade, out from r0 to r1 at an angle, w0 to w1 wide, its edges twisted fore and aft)
const hoop = ( G, r0, r1, z0, z1, kind, n = 28 ) => {

	const p = ( k, r, z ) => [ Math.cos( k / n * Math.PI * 2 ) * r, Math.sin( k / n * Math.PI * 2 ) * r, z ];
	G.pieces.push( G.kind.length );
	for ( let k = 0; k < n; k ++ ) {

		if ( r0 ) { G.quad( p( k, r0, z1 ), p( k, r1, z1 ), p( k + 1, r1, z1 ), p( k + 1, r0, z1 ), kind ); G.quad( p( k + 1, r0, z0 ), p( k + 1, r1, z0 ), p( k, r1, z0 ), p( k, r0, z0 ), kind ); G.quad( p( k, r0, z0 ), p( k, r0, z1 ), p( k + 1, r0, z1 ), p( k + 1, r0, z0 ), kind ); }
		else { G.tri( [ 0, 0, z1 ], p( k, r1, z1 ), p( k + 1, r1, z1 ), kind ); G.tri( [ 0, 0, z0 ], p( k + 1, r1, z0 ), p( k, r1, z0 ), kind ); }
		G.quad( p( k, r1, z1 ), p( k, r1, z0 ), p( k + 1, r1, z0 ), p( k + 1, r1, z1 ), kind );

	}

};
const blade = ( G, a, r0, r1, w0, w1, t, twist, kind ) => {

	const c = Math.cos( a ), s = Math.sin( a ), p = ( r, w, e, f ) => [ c * r - s * w * e, s * r + c * w * e, e * twist + f * t / 2 ], q = ( e, f ) => [ p( r0, w0 / 2, e, f ), p( r1, w1 / 2, e, f ) ];
	const [ A, B ] = q( - 1, 1 ), [ D, C ] = q( 1, 1 ), [ a2, b2 ] = q( - 1, - 1 ), [ d2, c2 ] = q( 1, - 1 );
	G.pieces.push( G.kind.length );
	G.quad( A, B, C, D, kind ); G.quad( d2, c2, b2, a2, kind ); G.quad( a2, b2, B, A, kind ); G.quad( D, C, c2, d2, kind ); G.quad( B, b2, c2, C, kind ); G.quad( D, d2, a2, A, kind );

};
// a beam from a to b, w thick
const beam = ( G, a, b, w, kind ) => {

	const f = unit( sub( b, a ) ), s = unit( cross( f, Math.abs( f[ 2 ] ) > 0.9 ? [ 0, 1, 0 ] : [ 0, 0, 1 ] ) ), u = cross( s, f ), at = ( p, i, j ) => along( along( p, s, i * w / 2 ), u, j * w / 2 ), E = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ];
	G.pieces.push( G.kind.length );
	for ( let k = 0; k < 4; k ++ ) { const [ p, q ] = [ E[ k ], E[ ( k + 1 ) % 4 ] ]; G.quad( at( a, ...q ), at( a, ...p ), at( b, ...p ), at( b, ...q ), kind ); }
	G.quad( ...E.map( ( e ) => at( a, ...e ) ).reverse(), kind ); G.quad( ...E.map( ( e ) => at( b, ...e ) ), kind );

};

export function buildStage( level ) {

	const groups = [ group() ], bananas = [], warps = [], boosts = [], mines = [], buttons = [], ghosts = [], candles = [], fans = [], storms = [], crossings = [], puffballs = [], lamps = [], flies = [], wagons = [];
	const stage = { groups, group, bananas, warps, boosts, mines, buttons, ghosts, candles, fans, storms, crossings, puffballs, lamps, flies, wagons, rush: null, reach: level.reach ?? 11, keep: !! level.keep, goal: null, start: { x: 0, y: 0, z: 0, yaw: 0 }, route: [], limit: level.limit ?? 60, name: level.name, gravity: level.gravity ?? 1, sun: level.sun ?? null, posts: [] };

	const builder = ( g ) => {

		const top = g.move ? KIND.moving : KIND.floor;
		const cut = ( from, holes ) => { // (what was put in since `from`, with these holes in it)

			if ( ! holes?.length ) return;
			const c = cutOut( { pos: g.pos.splice( from * 3 ), nrm: g.nrm.splice( from * 3 ), uv: g.uv.splice( from * 2 ), kind: g.kind.splice( from ) }, holes, KIND.rail );
			for ( const k of [ 'pos', 'nrm', 'uv', 'kind' ] ) for ( const v of c[ k ] ) g[ k ].push( v );

		};
		const sprung = ( x, y, z, v ) => { const b = group( g.x + x, g.y + y, g.z + z, 0, g.move ); b.spring = v; b.reach = g.reach; groups.push( b ); return b; };
		const S = {

			group: g,
			start( x, y, z, yaw = 0 ) { stage.start = { x, y, z, yaw }; },
			goal( x, y, z, yaw = 0 ) {

				stage.goal = { x, y, z, yaw };
				const c = Math.cos( yaw ), s = Math.sin( yaw );
				for ( const k of [ - 1, 1 ] ) S.wall( x + c * k * ( GOAL.w / 2 + 0.2 ), y, z - s * k * ( GOAL.w / 2 + 0.2 ), 0.36, 0.36, GOAL.h + 0.2, yaw );

			},
			route( ...p ) { stage.route.push( ...p ); },
			box( x, y, z, w, d, { h = THICK, yaw = 0, pitch = 0, kind = top, side = KIND.side, holes = null } = {} ) {

				const from = g.kind.length;
				g.pieces.push( from );
				const cy = Math.cos( yaw ), sy = Math.sin( yaw ), cp = Math.cos( pitch ), sp = Math.sin( pitch );
				const at = ( u, v, t ) => { const yy = v * cp - t * sp, zz = v * sp + t * cp; return [ x + u * cy + zz * sy, y + yy, z - u * sy + zz * cy ]; };
				const [ a, b, c, e ] = [ [ - 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ] ].map( ( [ i, j ] ) => at( i * w / 2, 0, j * d / 2 ) ), [ A, B, C, E ] = [ [ - 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ] ].map( ( [ i, j ] ) => at( i * w / 2, - h, j * d / 2 ) );
				const U = [ [ x - w / 2, z - d / 2 ], [ x - w / 2, z + d / 2 ], [ x + w / 2, z + d / 2 ], [ x + w / 2, z - d / 2 ] ];
				g.quad( a, b, c, e, kind, U );
				g.quad( A, E, C, B, side );
				g.quad( a, A, B, b, side ); g.quad( b, B, C, c, side ); g.quad( c, C, E, e, side ); g.quad( e, E, A, a, side );
				cut( from, holes );
				return S;

			},
			wall( x, y, z, w, d, h, yaw = 0, holes = null ) { return S.box( x, y + h, z, w, d, { h, yaw, kind: KIND.wall, side: KIND.wall, holes } ); },
			disc( x, y, z, r, { hole = 0, h = THICK, n = Math.max( 20, Math.round( r * 6 ) ), kind = top, side = KIND.side, holes = null } = {} ) {

				const from = g.kind.length;
				g.pieces.push( from );
				const p = ( k, q, yy ) => [ x + Math.sin( k / n * Math.PI * 2 ) * q, yy, z + Math.cos( k / n * Math.PI * 2 ) * q ], U = ( v ) => [ v[ 0 ], v[ 2 ] ];
				for ( let k = 0; k < n; k ++ ) {

					const a = p( k, r, y ), b = p( k + 1, r, y ), A = p( k, r, y - h ), B = p( k + 1, r, y - h );
					g.quad( A, B, b, a, side );
					if ( hole ) {

						const c = p( k, hole, y ), d = p( k + 1, hole, y ), D = p( k, hole, y - h ), E = p( k + 1, hole, y - h );
						g.quad( c, a, b, d, kind, [ c, a, b, d ].map( U ) ); g.quad( D, E, B, A, side ); g.quad( c, d, E, D, side );

					} else { const c = [ x, y, z ], D = [ x, y - h, z ]; g.tri( c, a, b, kind, [ c, a, b ].map( U ) ); g.tri( D, B, A, side ); }

				}
				cut( from, holes );
				return S;

			},
			path( pts, { w = 4, rail = 0, smooth = true, h = THICK, step = 0.6, kind = top, candles: every = 0 } = {} ) {

				const P = smoothLine( pts.map( ( p ) => [ p[ 0 ], p[ 1 ], p[ 2 ], p[ 3 ] ?? w, p[ 4 ] ?? 0 ] ), step, smooth );
				if ( kind === KIND.spook ) turnGently( pts, P, step );
				let far = 0;
				g.pieces.push( g.kind.length );
				const F = P.map( ( p, i ) => {

					const a = P[ Math.max( 0, i - 1 ) ], b = P[ Math.min( P.length - 1, i + 1 ) ], f = unit( sub( b, a ) ), flat = unit( [ f[ 2 ], 0, - f[ 0 ] ] );
					if ( i ) far += Math.hypot( ...sub( p.slice( 0, 3 ), P[ i - 1 ].slice( 0, 3 ) ) );
					const up0 = unit( cross( f, flat ) ), cb = Math.cos( p[ 4 ] ), sb = Math.sin( p[ 4 ] );
					const right = unit( [ 0, 1, 2 ].map( ( k ) => flat[ k ] * cb + up0[ k ] * sb ) ), up = unit( cross( f, right ) );
					const at = ( u, v ) => along( along( p, right, u ), up, v );
					return { L: at( - p[ 3 ] / 2, 0 ), R: at( p[ 3 ] / 2, 0 ), l: at( - p[ 3 ] / 2, - h ), r: at( p[ 3 ] / 2, - h ), up, far, w: p[ 3 ], at };

				} );
				if ( every ) for ( let k = 0, n = Math.round( far / every ); k <= n; k ++ ) { const X = F.reduce( ( a, b ) => ( Math.abs( b.far - far * k / n ) < Math.abs( a.far - far * k / n ) ? b : a ) ); for ( const s of [ - 1, 1 ] ) S.candle( ...X.at( s * ( X.w / 2 - 0.16 ), 0 ), X.up ); }
				const strip = ( i, u0, u1, v0, v1, k ) => { // (a rail between two of the frames)

					const A = F[ i ], B = F[ i + 1 ], q = ( X, s, u, v ) => X.at( s * ( X.w / 2 - u ), v );
					for ( const s of rail === 1 ? [ - 1 ] : rail === 3 ? [ 1 ] : [ - 1, 1 ] ) {

						const [ a, b, c, d ] = [ q( A, s, u0, v1 ), q( B, s, u0, v1 ), q( B, s, u1, v1 ), q( A, s, u1, v1 ) ], [ a2, b2, c2, d2 ] = [ q( A, s, u0, v0 ), q( B, s, u0, v0 ), q( B, s, u1, v0 ), q( A, s, u1, v0 ) ];
						const f = ( ...x ) => ( s > 0 ? g.quad( x[ 3 ], x[ 2 ], x[ 1 ], x[ 0 ], k ) : g.quad( ...x, k ) );
						f( a, b, c, d ); f( d, c, c2, d2 ); f( a2, b2, b, a );
						if ( i === 0 ) f( a, d, d2, a2 );
						if ( i === F.length - 2 ) f( c, b, b2, c2 );

					}

				};
				for ( let i = 0; i < F.length - 1; i ++ ) {

					const A = F[ i ], B = F[ i + 1 ];
					if ( kind === KIND.ride || kind === KIND.spook ) { // (it twists: in strips, each corner leaning as the track does there)

						const m = 8, q = ( j, s ) => { const X = F[ j ], u = X.w * ( s / m - 0.5 ), a = F[ Math.max( 0, j - 1 ) ], b = F[ Math.min( F.length - 1, j + 1 ) ]; return { p: X.at( u, 0 ), n: unit( cross( sub( b.at( b.w * ( s / m - 0.5 ), 0 ), a.at( a.w * ( s / m - 0.5 ), 0 ) ), sub( X.R, X.L ) ) ), uv: [ u, X.far ] }; };
						for ( let s = 0; s < m; s ++ ) { const a = q( i, s ), b = q( i + 1, s ), c = q( i + 1, s + 1 ), d = q( i, s + 1 ); g.tri( a.p, b.p, c.p, kind, [ a.uv, b.uv, c.uv ], [ a.n, b.n, c.n ] ); g.tri( c.p, d.p, a.p, kind, [ c.uv, d.uv, a.uv ], [ c.n, d.n, a.n ] ); }

					} else {

					const uL = [ - A.w / 2, A.far ], uM = [ B.w / 2, B.far ];
					g.tri( A.L, B.L, B.R, kind, [ uL, [ - B.w / 2, B.far ], uM ], [ A.up, B.up, B.up ] ); g.tri( B.R, A.R, A.L, kind, [ uM, [ A.w / 2, A.far ], uL ], [ B.up, A.up, A.up ] );

					}
					g.quad( A.l, A.r, B.r, B.l, KIND.side );
					g.quad( A.L, A.l, B.l, B.L, KIND.side ); g.quad( B.R, B.r, A.r, A.R, KIND.side );
					if ( rail ) strip( i, 0, RAIL.w, 0, RAIL.h, KIND.rail );

				}
				const a = F[ 0 ], b = F.at( - 1 );
				g.quad( a.R, a.r, a.l, a.L, KIND.side ); g.quad( b.L, b.l, b.r, b.R, KIND.side );
				return S;

			},
			pipe( pts, { r = 3.2, step = 0.8, arc = 1.25, kind = KIND.floor, mouth = 0, gaps = [], outside = false } = {} ) {

				if ( outside ) arc = Math.PI;
				const { F, n } = pipeLine( pts, { r, step, arc, mouth, outside } ), N = F.length - 1;
				g.pieces.push( g.kind.length );
				const there = ( i, k ) => {

					if ( i < 0 || i >= N ) return false;
					if ( k < 0 || k >= n ) { if ( Math.min( F[ i ].arc, F[ i + 1 ].arc ) < Math.PI - 0.01 ) return false; k = ( k + n ) % n; }
					const f = ( i + 0.5 ) / N, t = ( ( k + 0.5 ) / n * 2 - 1 ) * F[ i ].arc;
					return ! gaps.some( ( [ f0, f1, t0, t1 ] ) => f > f0 && f < f1 && t > t0 && t < t1 );

				};
				for ( let i = 0; i < N; i ++ ) for ( let k = 0; k < n; k ++ ) {

					if ( ! there( i, k ) ) continue;
					const a = F[ i ].ring[ k ], b = F[ i + 1 ].ring[ k ], c = F[ i + 1 ].ring[ k + 1 ], d = F[ i ].ring[ k + 1 ];
					// (each triangle's first edge along the way: the physics follows it on a track to ride)
					g.tri( a.i, b.i, c.i, kind, [ a.uv, b.uv, c.uv ], [ a.n, b.n, c.n ] ); g.tri( c.i, d.i, a.i, kind, [ c.uv, d.uv, a.uv ], [ c.n, d.n, a.n ] );
					g.quad( a.o, d.o, c.o, b.o, KIND.side );
					if ( ! there( i, k - 1 ) ) g.quad( a.i, a.o, b.o, b.i, KIND.rail );
					if ( ! there( i, k + 1 ) ) g.quad( c.i, c.o, d.o, d.i, KIND.rail );
					if ( ! there( i - 1, k ) ) g.quad( d.i, d.o, a.o, a.i, KIND.rail );
					if ( ! there( i + 1, k ) ) g.quad( b.i, b.o, c.o, c.i, KIND.rail );

				}
				return S;

			},
			bumper( x, y, z, r = 0.7 ) {

				const b = group( x, y, z );
				b.bouncy = true;
				groups.push( b );
				builder( b ).disc( 0, 0.95, 0, r, { h: 0.95, n: 20, kind: KIND.bumper, side: KIND.bumper } );
				return S;

			},
			trampoline( x, y, z, r = 2.2, v = 13, { floor = null } = {} ) {

				const m = sprung( x, y, z, v );
				builder( m ).disc( 0, 0, 0, r, { h: 0.35, kind: KIND.pad } ).disc( 0, 0.12, 0, r + 0.35, { hole: r, h: 0.6, kind: KIND.rail, side: KIND.rail } );
				if ( floor !== null ) { // (1 in 8, gentler at its foot and its top)

					const n = 40, up = floor + 0.12, R = r + 0.35, line = [ [ 0, 0 ], [ 0.25, 0.15 ], [ 0.75, 0.85 ], [ 1, 1 ] ].map( ( [ t, h ] ) => [ R + ( 1 - t ) * up * 8, up * h - floor ] ), p = ( k, [ q, yy ] ) => [ Math.sin( k / n * Math.PI * 2 ) * q, yy, Math.cos( k / n * Math.PI * 2 ) * q ];
					m.pieces.push( m.kind.length );
					for ( let k = 0; k < n; k ++ ) for ( let j = 0; j < 3; j ++ ) m.quad( p( k, line[ j ] ), p( k + 1, line[ j ] ), p( k + 1, line[ j + 1 ] ), p( k, line[ j + 1 ] ), KIND.rail );

				}
				return S;

			},
			mushroom( x, y, z, r = 2.4, { v = 13, h = 5, stem = r * 0.3 } = {} ) {

				const m = sprung( x, y, z, v ), n = 28, A = 7, p = ( k, a ) => { const t = k / n * Math.PI * 2, q = r * Math.sin( a ); return [ Math.sin( t ) * q, - r * 0.42 * ( 1 - Math.cos( a ) ), Math.cos( t ) * q ]; };
				const nr = ( q, a ) => unit( [ q[ 0 ] * 0.42, r * 0.42 * Math.cos( a ) / 0.42, q[ 2 ] * 0.42 ] ), at = ( q ) => [ q[ 0 ] / r, q[ 2 ] / r ], low = - r * 0.42;
				m.pieces.push( 0 );
				for ( let k = 0; k < n; k ++ ) {

					for ( let j = 0; j < A; j ++ ) {

						const a = j / A * Math.PI / 2, b = ( j + 1 ) / A * Math.PI / 2, q = [ p( k, a ), p( k, b ), p( k + 1, b ), p( k + 1, a ) ], N = [ nr( q[ 0 ], a ), nr( q[ 1 ], b ), nr( q[ 2 ], b ), nr( q[ 3 ], a ) ];
						if ( j ) m.quad( ...q, KIND.cap, q.map( at ), N ); else m.tri( q[ 0 ], q[ 1 ], q[ 2 ], KIND.cap, q.slice( 0, 3 ).map( at ), N.slice( 0, 3 ) );

					}
					const c = ( kk, q, yy ) => [ Math.sin( kk / n * Math.PI * 2 ) * q, yy, Math.cos( kk / n * Math.PI * 2 ) * q ];
					m.quad( c( k, r, low ), c( k, stem, low + r * 0.16 ), c( k + 1, stem, low + r * 0.16 ), c( k + 1, r, low ), KIND.stem );
					m.quad( c( k, stem, low + r * 0.16 ), c( k, stem * 1.35, - h ), c( k + 1, stem * 1.35, - h ), c( k + 1, stem, low + r * 0.16 ), KIND.stem );

				}
				return S;

			},
			cloud( x, y, z, r = 2.6, v = 13 ) {

				const m = sprung( x, y, z, v ), A = 9, B = 16;
				for ( const [ a, b, c, q ] of [ [ 0, 0, 0, 0.72 ], [ 0.62, - 0.1, 0.18, 0.5 ], [ - 0.6, - 0.08, - 0.2, 0.52 ], [ 0.16, - 0.12, - 0.62, 0.46 ], [ - 0.2, - 0.12, 0.62, 0.47 ], [ 0.52, - 0.16, - 0.5, 0.36 ], [ - 0.6, - 0.16, 0.45, 0.36 ] ] ) {

					const R = q * r, H = 0.62, p = ( i, j ) => { const s = i / A * Math.PI, t = j / B * Math.PI * 2, d = [ Math.sin( s ) * Math.sin( t ), Math.cos( s ), Math.sin( s ) * Math.cos( t ) ]; return { p: [ a * r + d[ 0 ] * R, b * r - 0.72 * r * H + d[ 1 ] * R * H, c * r + d[ 2 ] * R ], n: unit( [ d[ 0 ] * H, d[ 1 ], d[ 2 ] * H ] ) }; };
					m.pieces.push( m.kind.length );
					for ( let i = 0; i < A; i ++ ) for ( let j = 0; j < B; j ++ ) { const e = p( i, j ), f = p( i + 1, j ), g = p( i + 1, j + 1 ), h = p( i, j + 1 ); if ( i < A - 1 ) m.tri( e.p, f.p, g.p, KIND.cloud, null, [ e.n, f.n, g.n ] ); if ( i ) m.tri( e.p, g.p, h.p, KIND.cloud, null, [ e.n, g.n, h.n ] ); }

				}
				return S;

			},
			lollipop( x, y, z, { r = 1.5, speed = 1.2, phase = 0, move = null } = {} ) {

				const m = S.moving( x, y, z, ( T ) => ( { ...move?.( T ), yaw: phase + speed * T } ) ).disc( 0, 0.5, 0, 0.16, { h: 0.5, n: 10, kind: KIND.stem, side: KIND.stem } ).group, n = 28, d = 0.24, c = r + 0.42;
				const at = ( k, q, z ) => [ Math.sin( k / n * Math.PI * 2 ) * q, c + Math.cos( k / n * Math.PI * 2 ) * q, z ], w = ( p ) => [ p[ 0 ] / r, ( p[ 1 ] - c ) / r ];
				m.pieces.push( m.kind.length );
				for ( let k = 0; k < n; k ++ ) {

					for ( const s of [ - 1, 1 ] ) { const t = [ [ 0, c, s * d ], at( k, r - 0.12, s * d ), at( k + 1, r - 0.12, s * d ) ]; if ( s > 0 ) t.reverse(); m.tri( ...t, KIND.candy, t.map( w ) ); const e = [ at( k, r - 0.12, s * d ), at( k, r, s * d * 0.5 ), at( k + 1, r, s * d * 0.5 ), at( k + 1, r - 0.12, s * d ) ]; if ( s > 0 ) e.reverse(); m.quad( ...e, KIND.candy, e.map( w ) ); }
					const e = [ at( k, r, - d * 0.5 ), at( k, r, d * 0.5 ), at( k + 1, r, d * 0.5 ), at( k + 1, r, - d * 0.5 ) ]; m.quad( ...e, KIND.candy, e.map( w ) );

				}
				return S;

			},
			spiral( x, y, z, { R = 7, w = 6.5, P = 11, turns = 4, speed = 0.75, hand = 1, pops = [] } = {} ) {

				const { sin, cos, PI } = Math, m = S.moving( x, y + R, z, ( T ) => ( { roll: - hand * speed * T } ) ).group, N = Math.round( turns * 44 ), A = 4, H = 0.4; m.big = true;
				// (s: how far round it; a: how far across; up: in from it)
				const at = ( s, a, up ) => { const t = hand * s, q = R - up; return [ sin( t ) * q, - cos( t ) * q, P * s / ( 2 * PI ) + a ]; }, inn = ( s ) => { const t = hand * s; return [ - sin( t ), cos( t ), 0 ]; };
				m.pieces.push( m.kind.length );
				const quad = ( a, b, c, d, kind, uv = null, n = null ) => ( hand > 0 ? m.quad( a, b, c, d, kind, uv, n ) : m.quad( d, c, b, a, kind, uv && [ ...uv ].reverse(), n && [ ...n ].reverse() ) );
				for ( let i = 0; i < N; i ++ ) {

					const s = i / N * turns * 2 * PI, e = ( i + 1 ) / N * turns * 2 * PI, L = - w / 2, r = w / 2, n = inn( s ), k = inn( e );
					for ( let j = 0; j < A; j ++ ) { const a = L + w * j / A, b = L + w * ( j + 1 ) / A; quad( at( s, a, 0 ), at( s, b, 0 ), at( e, b, 0 ), at( e, a, 0 ), KIND.floor, [ [ a, s * R ], [ b, s * R ], [ b, e * R ], [ a, e * R ] ], [ n, n, k, k ] ); }
					quad( at( s, L, - H ), at( e, L, - H ), at( e, r, - H ), at( s, r, - H ), KIND.side );
					quad( at( s, L, 0 ), at( e, L, 0 ), at( e, L, - H ), at( s, L, - H ), KIND.rail ); quad( at( s, r, - H ), at( e, r, - H ), at( e, r, 0 ), at( s, r, 0 ), KIND.rail );

				}
				const E = turns * 2 * PI; quad( at( 0, - w / 2, - H ), at( 0, w / 2, - H ), at( 0, w / 2, 0 ), at( 0, - w / 2, 0 ), KIND.rail ); quad( at( E, - w / 2, 0 ), at( E, w / 2, 0 ), at( E, w / 2, - H ), at( E, - w / 2, - H ), KIND.rail );
				for ( const [ turn, a = 0, turned = 0.87, r = 2.6, h = 1.6 ] of pops ) {

					// (a disc on edge with a doorway in it, made flat on, then stood across the ribbon)
					const s = turn * 2 * PI, n = 40, c = r - 0.12, d = 0.32, t = group(), p = ( k, q, zz ) => [ sin( k / n * 2 * PI ) * q, c + cos( k / n * 2 * PI ) * q, zz ], uv = ( v ) => [ v[ 0 ] / r, ( v[ 1 ] - c ) / r ];
					for ( let k = 0; k < n; k ++ ) {

						for ( const q of [ - 1, 1 ] ) { const f = [ [ 0, c, q * d ], p( k + 1, r, q * d ), p( k, r, q * d ) ]; if ( q < 0 ) f.reverse(); t.tri( ...f, KIND.candy, f.map( uv ) ); }
						const f = [ p( k, r, - d ), p( k, r, d ), p( k + 1, r, d ), p( k + 1, r, - d ) ]; t.quad( ...f, KIND.candy, f.map( uv ) );

					}
					const C = cutOut( t, [ { x: 0, y: 0, z: 0, up: 'round', r: h } ], KIND.rail ), g0 = inn( s ), n0 = [ g0[ 1 ] * hand * cos( turned ), - g0[ 0 ] * hand * cos( turned ), sin( turned ) ], x0 = cross( g0, n0 ), o = at( s, a, 0 );
					const stood = ( v ) => [ 0, 1, 2 ].map( ( i ) => x0[ i ] * v[ 0 ] + g0[ i ] * v[ 1 ] + n0[ i ] * v[ 2 ] ), P3 = ( l, i ) => [ l[ i * 3 ], l[ i * 3 + 1 ], l[ i * 3 + 2 ] ];
					m.pieces.push( m.kind.length );
					for ( let i = 0; i < C.kind.length; i ++ ) { m.pos.push( ...along( stood( P3( C.pos, i ) ), o, 1 ) ); m.nrm.push( ...stood( P3( C.nrm, i ) ) ); m.uv.push( C.uv[ i * 2 ], C.uv[ i * 2 + 1 ] ); m.kind.push( C.kind[ i ] ); }
					// (its stick: over the middle to the other side, where there's a gap between two turns)
					beam( m, along( o, g0, 2 * r - 0.3 ), along( o, g0, 2 * R ), 0.36, KIND.stem );

				}
				return S;

			},
			donut( x, y, z, { R = 4.5, r = 1.2, speed = 0.3 } = {} ) {

				const m = S.moving( x, y, z, ( T ) => ( { roll: T * speed } ) ).group, A = 36, B = 12, p = ( i, j ) => { const a = i / A * Math.PI * 2, b = j / B * Math.PI * 2, n = [ Math.sin( a ) * Math.cos( b ), Math.cos( a ) * Math.cos( b ), Math.sin( b ) ], q = r * ( j > 6 && j < 12 ? 1.06 + 0.05 * Math.sin( a * 7 ) : 1 ); return { p: [ Math.sin( a ) * R + n[ 0 ] * q, Math.cos( a ) * R + n[ 1 ] * q, n[ 2 ] * q ], n }; };
				m.big = true; m.pieces.push( m.kind.length );
				for ( let i = 0; i < A; i ++ ) for ( let j = 0; j < B; j ++ ) { const q = [ p( i, j ), p( i + 1, j ), p( i + 1, j + 1 ), p( i, j + 1 ) ].reverse(); m.quad( ...q.map( ( v ) => v.p ), j > 5 ? ( ( i * 5 + j * 3 ) % 7 === 0 ? KIND.stem : KIND.wall ) : KIND.side, null, q.map( ( v ) => v.n ) ); } // (icing on the side that's met first, with sprinkles)
				return S;

			},
			warp( x, y, z, yaw, X, Y, Z, YAW = 0 ) { warps.push( { x, y, z, yaw, to: { x: X, y: Y, z: Z, yaw: YAW } } ); return S; },
			boost( x, y, z, { yaw = 0, w = 3.4, d = 2.6, v = 22, pitch = 0 } = {} ) {

				boosts.push( { x, y, z, yaw, w, d, v, pitch } );
				const s = Math.sin( yaw ), c = Math.cos( yaw ), cp = Math.cos( pitch ), sp = Math.sin( pitch );
				const at = ( u, t, up ) => { const yy = up * cp - t * sp, zz = up * sp + t * cp; return [ x + u * c + zz * s, y + yy, z - u * s + zz * c ]; };
				const E = [ [ - 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ] ], T = E.map( ( [ i, j ] ) => at( i * w / 2, j * d / 2, 0.015 ) ), B = E.map( ( [ i, j ] ) => at( i * w / 2, j * d / 2, - 0.04 ) );
				g.pieces.push( g.kind.length );
				g.quad( ...T, KIND.boost, E.map( ( [ i, j ] ) => [ i, j * d / 2 ] ) );
				for ( let k = 0; k < 4; k ++ ) { const m = ( k + 1 ) % 4; g.quad( T[ k ], B[ k ], B[ m ], T[ m ], KIND.boost ); }
				return S;

			},
			loop( x, y, z, yaw = 0, { r = 4, w = 3.6, shift = 4.6, n = 120, bananas: fruit = 0, ice = false } = {} ) {

				const s = Math.sin( yaw ), c = Math.cos( yaw ), H = 0.34;
				// (round once, sideways a little: least at the bottom, where it meets the way in and the way out)
				const mid = ( t ) => { const a = t * Math.PI * 2, q = shift * ( t - 0.1 * Math.sin( a ) ), f = r * Math.sin( a ), p = [ x + f * s + q * c, y + r * ( 1 - Math.cos( a ) ), z + f * c - q * s ]; return { p, up: [ - Math.sin( a ) * s, Math.cos( a ), - Math.sin( a ) * c ] }; };
				const right = [ c, 0, - s ], F = Array.from( { length: n + 1 }, ( _, i ) => { const m = mid( i / n ); return { up: m.up, at: ( u, v ) => along( along( m.p, right, u ), m.up, v ), far: i / n * Math.PI * 2 * r }; } );
				g.pieces.push( g.kind.length );
				for ( let i = 0; i < n; i ++ ) {

					const A = F[ i ], B = F[ i + 1 ], h = w / 2, a = A.at( - h, 0 ), b = B.at( - h, 0 ), d = B.at( h, 0 ), e = A.at( h, 0 );
					// (each triangle's first edge along the way: the physics follows it)
					const kind = ice ? KIND.iceloop : KIND.loop;
					g.tri( a, b, d, kind, [ [ - h, A.far ], [ - h, B.far ], [ h, B.far ] ], [ A.up, B.up, B.up ] ); g.tri( d, e, a, kind, [ [ h, B.far ], [ h, A.far ], [ - h, A.far ] ], [ B.up, A.up, A.up ] );
					g.quad( A.at( - h, - H ), A.at( h, - H ), B.at( h, - H ), B.at( - h, - H ), KIND.side );
					for ( const k of [ - 1, 1 ] ) { // (edges, a bit up)

						const q = ( X, u, v ) => X.at( k * ( h + u ), v ), f = ( ...v ) => ( k > 0 ? g.quad( v[ 3 ], v[ 2 ], v[ 1 ], v[ 0 ], KIND.rail ) : g.quad( ...v, KIND.rail ) );
						f( q( A, 0, 0.5 ), q( B, 0, 0.5 ), q( B, - 0.2, 0.5 ), q( A, - 0.2, 0.5 ) ); f( q( A, - 0.2, 0.5 ), q( B, - 0.2, 0.5 ), q( B, - 0.2, 0 ), q( A, - 0.2, 0 ) ); f( q( A, 0, - H ), q( B, 0, - H ), q( B, 0, 0.5 ), q( A, 0, 0.5 ) );

					}

				}
				for ( let k = 0; k < fruit; k ++ ) { const m = mid( ( k + 1 ) / ( fruit + 1 ) ), q = along( m.p, m.up, 0.6 ); bananas.push( { x: q[ 0 ], y: q[ 1 ], z: q[ 2 ], worth: 1 } ); }
				return S;

			},
			track( x, y, z, o = {} ) { return createTrack( S, g, stage, x, y, z, o ); },
			asteroid( x, y, z, r = 1.2, move = () => ( {} ), kind = KIND.rock ) {

				const m = S.moving( x, y, z, move ).group, k = x * 1.7 + z * 0.9, A = 8, B = 13;
				const p = ( i, j ) => { const a = i / A * Math.PI, t = ( j % B ) / B * Math.PI * 2, d = [ Math.sin( a ) * Math.sin( t ), Math.cos( a ), Math.sin( a ) * Math.cos( t ) ], q = r * ( 1 + 0.13 * Math.sin( d[ 0 ] * 3.1 + k ) + 0.11 * Math.sin( d[ 1 ] * 4.3 + k * 2 ) + 0.1 * Math.sin( d[ 2 ] * 3.7 - k ) ); return d.map( ( v ) => v * q ); };
				m.pieces.push( 0 );
				for ( let i = 0; i < A; i ++ ) for ( let j = 0; j < B; j ++ ) { const a = p( i, j ), b = p( i + 1, j ), c = p( i + 1, j + 1 ), d = p( i, j + 1 ); if ( i < A - 1 ) m.tri( a, b, c, kind ); if ( i ) m.tri( a, c, d, kind ); }
				return S;

			},
			trestle( x, y, z, w = 5, h = 11 ) {

				const G = group( x, y, z ), k = w / 2 - 0.4; G.deco = true;
				for ( const s of [ - 1, 1 ] ) { beam( G, [ s * k, 0, 0 ], [ s * ( k + h * 0.14 ), - h, 0 ], 0.42, KIND.stem ); beam( G, [ s * ( k + h * 0.05 ), - h * 0.34, 0 ], [ - s * ( k + h * 0.1 ), - h * 0.72, 0 ], 0.26, KIND.stem ); }
				for ( const f of [ 0.34, 0.72 ] ) beam( G, [ - k - h * 0.14 * f, - h * f, 0 ], [ k + h * 0.14 * f, - h * f, 0 ], 0.3, KIND.stem );
				groups.push( G ); return S;

			},
			crossing( x, y, z, { dir = 1, w = 7, P = 12, phase = 0, rocks = null, rock = [ 0, 20 ] } = {} ) {

				const HALF = 62, V = 16, LEN = 20.6, run = 2 * HALF / V, near = run / 2 - ( LEN / 2 + w / 2 ) / V, past = run / 2 + ( LEN / 2 + w / 2 ) / V, warn = near - 2.7;
				const at = ( T ) => ( ( T + phase ) % P + P ) % P, on = ( T ) => { const t = at( T ); return t > warn && t < past; };
				const L = group( x, y, z ); L.big = true; groups.push( L ); builder( L ).path( [ [ - HALF, 0, 0 ], [ HALF, 0, 0 ] ], { w: 3.4, smooth: false, step: 6, kind: KIND.rails } );
				for ( let u = - 45; u <= 45; u += 9 ) if ( Math.abs( u ) > w ) S.trestle( x + u, y - 0.5, z, 4 );
				// (a mouth to each rock: just clear of all of it there is round the opening; its lining, back to where there's rock all round that)
				const shared = rocks?.rocks ?? [ - 1, 1 ].map( ( s ) => { S.asteroid( x + s * HALF, y - 1, z + rock[ 0 ], rock[ 1 ], undefined, KIND.cliff ); const G = groups.at( - 1 ); G.big = true; return G; } );
				const mouths = [ - 1, 1 ].map( ( s, n ) => {

					const q = shared[ n ].pos, dz = z - shared[ n ].z;
					const face = ( v, w ) => { let best = Infinity; for ( let i = 0; i < q.length; i += 9 ) { const [ ay, az, by, bz, cy, cz ] = [ 1, 2, 4, 5, 7, 8 ].map( ( k ) => q[ i + k ] ), D = ( by - ay ) * ( cz - az ) - ( cy - ay ) * ( bz - az ), u = ( ( v - ay ) * ( cz - az ) - ( cy - ay ) * ( w - az ) ) / D, t = ( ( by - ay ) * ( w - az ) - ( v - ay ) * ( bz - az ) ) / D; if ( u >= 0 && t >= 0 && u + t <= 1 ) best = Math.min( best, - s * ( q[ i ] + ( q[ i + 3 ] - q[ i ] ) * u + ( q[ i + 6 ] - q[ i ] ) * t ) * - 1 ); } return best; };
					const F = []; for ( let w = - 3.8; w <= 3.81; w += 0.95 ) for ( let v = - 4.5; v <= 7.51; v += 1 ) F.push( face( v, w + dz ) );
					const near = Math.min( ...F ), far = Math.max( ...F ); return [ x + s * ( HALF + near - 0.5 ), far - near + 0.6 ];

				} );
				// (the train: boxes, not drawn; what's seen: render/train.js)
				const m = S.moving( x, y, z, ( T ) => ( { x: dir * ( Math.min( at( T ), run ) * V - HALF ) } ), dir * Math.PI / 2 ), train = [ [ 'engine', 6.8, 7 ], [ 'coach', - 0.5, 6 ], [ 'caboose', - 7.3, 6 ] ];
				m.unseen( () => { for ( const [ , c, l ] of train ) m.box( 0, 3.3, c, 2.5, l + 0.7, { h: 3.2 } ); } );
				Object.assign( m.group, { big: true, train, gone: ( T ) => at( T ) >= run } );
				// (the bar: solid once it's right down)
				const h = x - w / 2 - 0.35, down = ( T ) => { const t = at( T ); return t < warn + 0.6 || t > past + 0.7 ? 0 : t < warn + 1.4 ? ( t - warn - 0.6 ) / 0.8 : t < past ? 1 : 1 - ( t - past ) / 0.7; };
				const bar = S.moving( h, y + 0.75, z - 3, ( T ) => ( { roll: ( 1 - down( T ) ) * 1.45 } ) ); bar.box( w / 2 + 0.2, 0.15, 0, w + 0.6, 0.18, { h: 0.34, kind: KIND.gate, side: KIND.gate } ); bar.group.gone = ( T ) => down( T ) < 1; bar.group.big = true;
				S.wall( h, y - 0.4, z - 3, 0.4, 0.4, 3.2 );
				const c = { x, y, z, on, mouths, rocks: shared, lamp: [ h, y + 3, z - 3.3 ], free: ( T, s ) => { for ( let d = 0; d <= s; d += 0.1 ) if ( on( T + d ) ) return false; return true; } };
				crossings.push( c );
				return c;

			},
			tumbleweed( x, y, z, { a = 4, w = 1, phase = 0, r = 0.85, hop = 0.5, yaw = 0 } = {} ) {

				const c = Math.cos( yaw ), s = Math.sin( yaw ), move = ( T ) => { const u = a * Math.sin( T * w + phase ); return { x: u * c, z: - u * s, y: r + hop * Math.abs( Math.sin( u * 1.1 ) ), roll: - u / r }; };
				const B = S.moving( x, y, z, move, yaw ); B.unseen( () => B.orb( r * 0.92 ) );
				// (what's seen: twigs wound about it every way)
				const D = S.moving( x, y, z, move, yaw ).group; D.deco = true;
				for ( let k = 0; k < 11; k ++ ) {

					const p = Math.acos( 1 - 2 * ( k + 0.5 ) / 11 ), t = k * 2.4, n = [ Math.sin( p ) * Math.cos( t ), Math.cos( p ), Math.sin( p ) * Math.sin( t ) ], u = unit( cross( n, Math.abs( n[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ] ) ), v = cross( n, u ), M = 11;
					const at = ( j ) => { const q = j / M * Math.PI * 2, R = r * ( 0.9 + 0.12 * Math.sin( j * 2.3 + k * 1.7 ) ), o = r * 0.22 * Math.sin( ( j % M ) * 1.9 + k ); return [ 0, 1, 2 ].map( ( i ) => ( u[ i ] * Math.cos( q ) + v[ i ] * Math.sin( q ) ) * R + n[ i ] * o ); };
					for ( let j = 0; j < M; j ++ ) beam( D, at( j ), at( ( j + 1 ) % M ), 0.075, k % 3 ? KIND.stem : KIND.side );

				}
				return S;

			},
			satellite( x, y, z, { reach = 6, speed = 1, arms = 2, upright = false, phase = 0 } = {} ) {

				const B = S.moving( x, y, z, ( T ) => ( { [ upright ? 'roll' : 'yaw' ]: phase + speed * T } ) ), o = ( kind ) => ( { kind, side: kind } );
				if ( upright ) B.box( 0, 0.7, 0, 1.4, 1.5, { h: 1.4, ...o( KIND.wall ) } ); else B.disc( 0, 1.9, 0, 0.85, { h: 1.9, n: 8, ...o( KIND.wall ) } ).disc( 0, 2.5, 0, 1.3, { h: 0.2, n: 18, ...o( KIND.rail ) } ).disc( 0, 2.4, 0, 0.16, { h: 0.6, n: 6, ...o( KIND.rail ) } );
				const l = reach - 1, mid = 1 + l / 2, tall = upright ? 1.3 : 0.75, up = upright ? tall / 2 : 0.95;
				for ( const k of [ - 1, 1 ] ) {

					B.box( k * mid, up, 0, l, 0.3, { h: tall, ...o( KIND.solar ) } ); B.box( k * 0.85, up - tall / 2 + 0.12, 0, 0.7, 0.24, { h: 0.24, ...o( KIND.rail ) } );
					if ( arms === 4 && upright ) B.box( 0, k > 0 ? 1 + l : - 1, 0, tall, 0.3, { h: l, ...o( KIND.solar ) } ); else if ( arms === 4 ) B.box( 0, up, k * mid, 0.3, l, { h: tall, ...o( KIND.solar ) } );

				}
				return S;

			},
			fan( x, y, z, { yaw = null, r = yaw === null ? 2.6 : 1.9, h = 6, len = 20, v = yaw === null ? 14 : 13, push = yaw === null ? 70 : 26, carry = false, blow = null, lee = [] } = {} ) {

				// (made facing +z, then laid on its back if it blows up)
				const up = yaw === null, pitch = up ? - Math.PI / 2 : 0, cy = up ? y : y + r + 0.3, M = S.moving( x, cy, z, () => ( { pitch } ), yaw ?? 0 ), g = M.group; g.turned = true;
				hoop( g, r, r + 0.35, - 0.9, up ? 0.01 : 0.12, KIND.rail ); // (flush with the floor: a lip can't be climbed from a stand)
				 hoop( g, 0, r, - 0.9, - 0.75, KIND.side );
				M.unseen( () => hoop( g, 0, r + 0.1, - 0.3, - 0.02, KIND.side ) ); // (nobody falls in)
				const turn = ( T ) => 9 * T, D = S.moving( x, cy, z, ( T ) => ( { pitch, roll: turn( T ) } ), yaw ?? 0 ).group; D.deco = true;
				for ( let k = 0; k < 4; k ++ ) blade( D, k * Math.PI / 2, 0.3, r - 0.1, 0.6, 1.5, 0.08, 0.2, k % 2 ? KIND.wall : KIND.stem );
				hoop( D, 0, 0.42, - 0.3, 0.06, KIND.bumper, 14 ); for ( const q of [ 0.45, 0.75 ] ) hoop( D, r * q, r * q + 0.06, 0, 0.05, KIND.rail );
				fans.push( { x, y: cy, z, f: up ? [ 0, 1, 0 ] : [ Math.sin( yaw ), 0, Math.cos( yaw ) ], up, r, v, len: up ? ( h + 0.5 ) / ( 1 - G * ( level.gravity ?? 1 ) / 6 / v ) : len, push, carry, blow, lee } );
				return S;

			},
			tornado( x, y, z, { r = 7, h = 15, out = 0, hand = 1, v = 13, lift = 4.5, show = false } = {} ) { storms.push( { x, y, z, r, h, out, hand, v, lift, show } ); return S; },
			balloon( x, y, z, { r = 4, v = 15, move = null } = {} ) {

				const b = group( x, y, z, 0, move ); b.spring = v; b.reach = 0; groups.push( b );
				const n = 30, M = 14, prof = ( j ) => { const a = j / M * 2.45, s = Math.sin( a ); return [ s * r, - r * ( 1 - Math.cos( a ) ) * ( a > 1.57 ? 1 + 0.35 * ( a - 1.57 ) : 1 ), Math.cos( a ) ]; };
				const p = ( j, k ) => { const [ q, h ] = prof( j ), t = k / n * Math.PI * 2; return [ Math.sin( t ) * q, h, Math.cos( t ) * q ]; }, nr = ( j, k ) => { const t = k / n * Math.PI * 2, c = prof( j )[ 2 ], s = Math.sqrt( 1 - c * c ); return [ Math.sin( t ) * s, c, Math.cos( t ) * s ]; };
				b.pieces.push( 0 );
				for ( let j = 0; j < M; j ++ ) for ( let k = 0; k < n; k ++ ) { const q = [ [ j, k ], [ j + 1, k ], [ j + 1, k + 1 ], [ j, k + 1 ] ], P = q.map( ( a ) => p( ...a ) ), N = q.map( ( a ) => nr( ...a ) ), U = q.map( ( a ) => [ a[ 1 ] / n, a[ 0 ] / M ] ); b.tri( P[ 0 ], P[ 1 ], P[ 2 ], KIND.balloon, U.slice( 0, 3 ), N.slice( 0, 3 ) ); if ( j ) b.tri( P[ 0 ], P[ 2 ], P[ 3 ], KIND.balloon, [ U[ 0 ], U[ 2 ], U[ 3 ] ], [ N[ 0 ], N[ 2 ], N[ 3 ] ] ); }
				const low = prof( M )[ 1 ], w = r * 0.2, B = builder( b ); B.box( 0, low - r * 0.45, 0, w * 2, w * 2, { h: r * 0.32, kind: KIND.stem, side: KIND.side } );
				for ( const s of [ - 1, 1 ] ) for ( const q of [ - 1, 1 ] ) beam( b, [ s * w * 0.9, low - r * 0.5, q * w * 0.9 ], [ s * r * 0.42, low + 0.1, q * r * 0.42 ], 0.09, KIND.rail );
				return S;

			},
			// (a picture on a quad: its corners as they're looked at, bottom left, bottom right, top right, top left)
			pic( q, c ) { g.quad( ...q, KIND.face, CORNERS.map( ( [ u, v ] ) => cellAt( c, u, v ) ) ); return S; },
			card( x, y, z, { w = 5, d = 7, yaw = 0, pitch = 0, h = 0.16, face = FACE.ace, turn = false, holes = null } = {} ) {

				const from = g.kind.length; S.box( x, y, z, w, d, { h, yaw, pitch, side: KIND.stem } );
				const lay = ( at, uv, c ) => uv.forEach( ( [ u, v ], i ) => { g.kind[ from + at + i ] = KIND.face; [ g.uv[ ( from + at + i ) * 2 ], g.uv[ ( from + at + i ) * 2 + 1 ] ] = turn ? cellAt( c, v, 1 - u ) : cellAt( c, u, v ); } );
				// (upright to whoever comes up from −z, where +x is on the left)
				lay( 0, [ [ 1, 0 ], [ 1, 1 ], [ 0, 1 ], [ 1, 0 ], [ 0, 1 ], [ 0, 0 ] ], face ); lay( 6, [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 0 ], [ 1, 1 ], [ 0, 1 ] ], FACE.back );
				cut( from, holes );
				return S;

			},
			chip( x, y, z, r = 2.6, h = 2, c = FACE.red ) {

				const n = 32, p = ( k, yy ) => [ x + Math.sin( k / n * Math.PI * 2 ) * r, yy, z + Math.cos( k / n * Math.PI * 2 ) * r ], uv = ( k ) => cellAt( FACE.chip, 0.5 - Math.sin( k / n * Math.PI * 2 ) / 2, 0.5 + Math.cos( k / n * Math.PI * 2 ) / 2 ), flat = ( a ) => Array( 4 ).fill( cellAt( a, 0.5, 0.5 ) ), m = Math.max( 1, Math.round( h / 0.45 ) );
				g.pieces.push( g.kind.length );
				for ( let k = 0; k < n; k ++ ) {

					g.tri( [ x, y, z ], p( k, y ), p( k + 1, y ), KIND.face, [ cellAt( FACE.chip, 0.5, 0.5 ), uv( k ), uv( k + 1 ) ] ); g.tri( [ x, y - h, z ], p( k + 1, y - h ), p( k, y - h ), KIND.side );
					for ( let j = 0; j < m; j ++ ) g.quad( p( k, y - h * ( j + 1 ) / m ), p( k + 1, y - h * ( j + 1 ) / m ), p( k + 1, y - h * j / m ), p( k, y - h * j / m ), KIND.face, flat( ( k + j * 2 ) % 8 < 2 ? FACE.ivory : j % 2 ? FACE.black : c ) );

				}
				return S;

			},
			die( s ) {

				const a = s / 2, P = ( f ) => [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].map( ( [ u, v ] ) => f( u * a, v * a ) );
				g.pieces.push( g.kind.length );
				for ( const [ f, c ] of [ [ ( u, v ) => [ - u, a, v ], FACE.one ], [ ( u, v ) => [ - u, - a, - v ], FACE.six ], [ ( u, v ) => [ - u, v, - a ], FACE.two ], [ ( u, v ) => [ u, v, a ], FACE.five ], [ ( u, v ) => [ a, v, - u ], FACE.three ], [ ( u, v ) => [ - a, v, u ], FACE.four ] ] ) S.pic( P( f ), c );
				g.shoves = true;
				return S;

			},
			coin( r, t ) {

				const n = 32, p = ( k, z ) => [ Math.cos( k / n * Math.PI * 2 ) * r, Math.sin( k / n * Math.PI * 2 ) * r, z ], uv = ( k, s ) => cellAt( FACE.chip, 0.5 + s * Math.cos( k / n * Math.PI * 2 ) / 2, 0.5 + Math.sin( k / n * Math.PI * 2 ) / 2 ), o = cellAt( FACE.chip, 0.5, 0.5 );
				g.pieces.push( g.kind.length );
				for ( let k = 0; k < n; k ++ ) { g.tri( [ 0, 0, t / 2 ], p( k, t / 2 ), p( k + 1, t / 2 ), KIND.face, [ o, uv( k, 1 ), uv( k + 1, 1 ) ] ); g.tri( [ 0, 0, - t / 2 ], p( k + 1, - t / 2 ), p( k, - t / 2 ), KIND.face, [ o, uv( k + 1, - 1 ), uv( k, - 1 ) ] ); g.quad( p( k, t / 2 ), p( k, - t / 2 ), p( k + 1, - t / 2 ), p( k + 1, t / 2 ), KIND.face, Array( 4 ).fill( cellAt( k % 8 < 2 ? FACE.ivory : FACE.gold, 0.5, 0.5 ) ) ); }
				g.shoves = true;
				return S;

			},
			orb( r, kind = KIND.stem ) {

				const n = 20, m = 12, p = ( j, k ) => { const a = j / m * Math.PI, t = k / n * Math.PI * 2; return [ Math.sin( a ) * Math.sin( t ) * r, Math.cos( a ) * r, Math.sin( a ) * Math.cos( t ) * r ]; };
				g.pieces.push( g.kind.length );
				for ( let j = 0; j < m; j ++ ) for ( let k = 0; k < n; k ++ ) { const q = [ p( j, k ), p( j + 1, k ), p( j + 1, k + 1 ), p( j, k + 1 ) ], N = q.map( unit ); if ( j < m - 1 ) g.tri( q[ 0 ], q[ 1 ], q[ 2 ], kind, null, N.slice( 0, 3 ) ); if ( j ) g.tri( q[ 0 ], q[ 2 ], q[ 3 ], kind, null, [ N[ 0 ], N[ 2 ], N[ 3 ] ] ); }
				g.shoves = true;
				return S;

			},
			wheel( r0, r1, n, cell, { h = THICK } = {} ) {

				const sub = Math.max( 2, Math.ceil( r1 * 5 / n ) ), M = n * sub, p = ( k, q, y ) => [ Math.sin( k / M * Math.PI * 2 ) * q, y, Math.cos( k / M * Math.PI * 2 ) * q ], c = ( k ) => cell( ( ( k % n ) + n ) % n );
				g.pieces.push( g.kind.length );
				for ( let i = 0; i < n; i ++ ) {

					const f = c( i ); if ( f === null ) continue;
					for ( let j = 0; j < sub; j ++ ) {

						const k = i * sub + j, u = j / sub, v = ( j + 1 ) / sub;
						if ( r0 ) { g.quad( p( k, r0, 0 ), p( k, r1, 0 ), p( k + 1, r1, 0 ), p( k + 1, r0, 0 ), KIND.face, [ cellAt( f, u, 0 ), cellAt( f, u, 1 ), cellAt( f, v, 1 ), cellAt( f, v, 0 ) ] ); g.quad( p( k + 1, r0, - h ), p( k + 1, r1, - h ), p( k, r1, - h ), p( k, r0, - h ), KIND.side ); g.quad( p( k, r0, 0 ), p( k + 1, r0, 0 ), p( k + 1, r0, - h ), p( k, r0, - h ), KIND.rail ); }
						else { g.tri( [ 0, 0, 0 ], p( k, r1, 0 ), p( k + 1, r1, 0 ), KIND.face, [ cellAt( f, 0.5, 0 ), cellAt( f, u, 1 ), cellAt( f, v, 1 ) ] ); g.tri( [ 0, - h, 0 ], p( k + 1, r1, - h ), p( k, r1, - h ), KIND.side ); }
						g.quad( p( k, r1, - h ), p( k + 1, r1, - h ), p( k + 1, r1, 0 ), p( k, r1, 0 ), KIND.rail );

					}
					const a = i * sub, b = a + sub;
					if ( c( i - 1 ) === null ) g.quad( p( a, r0, 0 ), p( a, r0, - h ), p( a, r1, - h ), p( a, r1, 0 ), KIND.rail );
					if ( c( i + 1 ) === null ) g.quad( p( b, r1, 0 ), p( b, r1, - h ), p( b, r0, - h ), p( b, r0, 0 ), KIND.rail );

				}
				return S;

			},
			flipper( x, y, z, side, { L = 4.2, dir = 1, flip, rest = 0.45, up = 0.5 } = {} ) {

				const m = S.moving( x, y, z, ( T ) => ( { yaw: side * dir * ( rest - ( rest + up ) * flip( T ) ) } ) );
				m.box( - side * L / 2, 1, 0, L, 0.75, { h: 1.6, kind: KIND.bumper, side: KIND.bumper } ).disc( 0, 1.06, 0, 0.62, { h: 1.7, kind: KIND.rail, side: KIND.rail } ).disc( - side * L, 1, 0, 0.375, { h: 1.6, n: 14, kind: KIND.bumper, side: KIND.bumper } );
				return S;

			},
			reel( x, y, z, w, h, face, open, t = 1 ) {

				const m = S.moving( x, y, z, ( T ) => ( { y: - ( h + 0.06 ) * open( T ) } ) ), a = w / 2, b = t / 2 + 0.01, s = Math.min( w, h * 0.6 ) * 0.46, c = h * 0.52;
				m.box( 0, h, 0, w, t, { h, kind: KIND.stem, side: KIND.stem } );
				m.pic( [ [ s, c - s, - b ], [ - s, c - s, - b ], [ - s, c + s, - b ], [ s, c + s, - b ] ], face ); m.pic( [ [ - s, c - s, b ], [ s, c - s, b ], [ s, c + s, b ], [ - s, c + s, b ] ], face );
				return S;

			},
			gust( x, y, z, { yaw = 0, r = 3.2, len = 30, v = 20, blow = null, lee = [], carry = true } = {} ) {

				const g = S.moving( x, y, z, ( T ) => ( { roll: 0.6 * T } ), yaw ).group; g.turned = g.deco = true; // (nothing to hit: whoever clips it at speed would be knocked right off)
				hoop( g, r, r + 0.4, - 0.3, 0.3, KIND.rail, 36 ); for ( let k = 0; k < 8; k ++ ) blade( g, k * Math.PI / 4, r + 0.4, r + 1.3, 0.5, 0.9, 0.12, 0.2, k % 2 ? KIND.wall : KIND.bumper );
				fans.push( { x, y, z, f: [ Math.sin( yaw ), 0, Math.cos( yaw ) ], up: false, r, v, len, push: 26, carry, blow, lee } );
				return S;

			},
			propeller( x, y, z, { reach = 6, speed = 1, arms = 3, upright = false, phase = 0, yaw = 0 } = {} ) {

				const pitch = upright ? 0 : - Math.PI / 2, g = S.moving( x, upright ? y : y + 0.62, z, ( T ) => ( { pitch, roll: phase + speed * T } ), yaw ).group; g.turned = true;
				for ( let k = 0; k < arms; k ++ ) { const a = k / arms * Math.PI * 2; blade( g, a, 0.5, reach * 0.8, 0.8, 1.35, upright ? 0.3 : 0.5, 0.12, KIND.wall ); blade( g, a, reach * 0.8, reach, 1.35, 1, upright ? 0.3 : 0.5, 0.12, KIND.bumper ); }
				hoop( g, 0, 0.85, - 0.45, 0.45, KIND.rail, 18 ); hoop( g, 0, 0.5, 0.45, 0.8, KIND.stem, 14 ); hoop( g, 0, 0.35, upright ? - 1.5 : - 0.62, - 0.45, KIND.side, 12 );
				return S;

			},
			ferris( x, y, z, { r = 21, speed = 0.2, n = 10, yaw = 0, phase = 0 } = {} ) {

				const { sin, cos, PI } = Math, part = ( move ) => { S.moving( x, y, z, move, yaw ); const m = groups.at( - 1 ); m.big = true; return m; };
				const W = part( ( T ) => ( { roll: phase + speed * T } ) ), on = ( t, q, z ) => [ - sin( t ) * q, cos( t ) * q, z ];
				for ( const z of [ - 1.6, 1.6 ] ) {

					for ( let k = 0; k < 40; k ++ ) { const t = k * PI / 20; beam( W, on( t, r, z ), on( t + PI / 20, r, z ), 0.55, KIND.stem ); if ( k % 2 ) beam( W, on( t, r * 0.55, z ), on( t + PI / 10, r * 0.55, z ), 0.4, KIND.bumper ); }
					for ( let k = 0; k < n; k ++ ) beam( W, on( k * 2 * PI / n, 0.5, z ), on( k * 2 * PI / n, r, z ), 0.4, k % 2 ? KIND.rail : KIND.wall );

				}
				beam( W, [ 0, 0, - 3.4 ], [ 0, 0, 3.4 ], 2, KIND.rail );
				for ( let k = 0; k < n; k ++ ) { // the cabins hang on its rim, upright

					const a = ( T ) => phase + speed * T + k * 2 * PI / n, m = part( ( T ) => ( { x: - sin( a( T ) ) * r * cos( yaw ), y: cos( a( T ) ) * r, z: sin( a( T ) ) * r * sin( yaw ) } ) ), c = builder( m );
					c.disc( 0, - 1.5, 0, 1.4, { h: 1.4, n: 10, kind: KIND.stem, side: k % 2 ? KIND.wall : KIND.bumper } ).disc( 0, 0.2, 0, 1.7, { h: 0.35, n: 10, kind: KIND.rail, side: KIND.rail } );
					for ( const s of [ - 1, 1 ] ) c.box( s * 1.1, - 0.1, 0, 0.16, 0.16, { h: 1.5, kind: KIND.stem, side: KIND.stem } );
					beam( m, [ 0, 0, - 1.7 ], [ 0, 0, 1.7 ], 0.3, KIND.rail );

				}
				// two pairs of legs, down to the ground
				const L = group( x, y, z, yaw ); L.big = true; groups.push( L );
				stage.posts.push( ( low ) => { for ( const s of [ - 1, 1 ] ) for ( const z of [ - 2.9, 2.9 ] ) beam( L, [ 0, 0.6, z ], [ s * 0.38 * ( y - low ), low - y, z ], 1.1, KIND.stem ); } );
				return S;

			},
			slab( x, y, z, w, d, faces = 'up', { pad = 0, to = null, h = THICK, move = null, holes = null } = {} ) {

				const roll = { up: 0, down: Math.PI, right: - Math.PI / 2, left: Math.PI / 2 }[ faces ] ?? faces, M = S.moving( x, y, z, ( T ) => { const p = move?.( T ); return { ...p, roll: roll + ( p?.roll ?? 0 ) }; } );
				M.group.turned = true;
				if ( pad ) { const m = M.group, r = w / 2; m.spring = pad; m.to = to; M.disc( 0, 0, 0, r, { h: 0.35, kind: KIND.spookpad } ).disc( 0, 0.01, 0, r + 0.3, { hole: r, h: 0.46, kind: KIND.spook, side: KIND.rail } ); } else M.box( 0, 0, 0, w, d, { h, kind: KIND.spook, holes } );
				return M;

			},
			part( x, y, z, { lock = 0, need = 0, move = null } ) { const M = S.moving( x, y, z, move ?? ( () => ( {} ) ) ); M.group.lock = lock; M.group.need = need; return M; },
			button( x, y, z, id, up = [ 0, 1, 0 ] ) { buttons.push( { x, y, z, id, up } ); return S; },
			unseen( draw ) { const from = g.kind.length; draw( S ); ( g.unseen ??= [] ).push( [ from, g.kind.length ] ); return S; },
			// (a wagon under a roof: what's seen of it: render/rush.js. Solid, but for a boxcar, that's hollow)
			wagon( kind, z0, z1, y = 0 ) {

				wagons.push( { kind, z0, z1, y } ); if ( kind === 'box' || kind === 'engine' ) return S;
				const L = group( 0, 0, 0 ), m = ( z0 + z1 ) / 2; L.big = true; groups.push( L );
				if ( kind === 'tank' ) {

					const n = 28, r = 2.7, p = ( k, z ) => [ r * Math.sin( k / n * Math.PI * 2 ), y - r - 0.08 + r * Math.cos( k / n * Math.PI * 2 ), z ], N = ( k ) => [ Math.sin( k / n * Math.PI * 2 ), Math.cos( k / n * Math.PI * 2 ), 0 ]; L.pieces.push( 0 );
					for ( let k = 0; k < n; k ++ ) {

						for ( let z = z0 + 0.5, j = 0; j < 7; j ++ ) { const d = ( z1 - z0 - 1 ) / 7, a = z + j * d, b = a + d; L.quad( p( k, a ), p( k, b ), p( k + 1, b ), p( k + 1, a ), j % 3 ? KIND.wall : KIND.rail, null, [ N( k ), N( k ), N( k + 1 ), N( k + 1 ) ] ); }
						L.tri( [ 0, y - r - 0.08, z0 + 0.5 ], p( k, z0 + 0.5 ), p( k + 1, z0 + 0.5 ), KIND.wall ); L.tri( [ 0, y - r - 0.08, z1 - 0.5 ], p( k + 1, z1 - 0.5 ), p( k, z1 - 0.5 ), KIND.wall );

					}

				} else builder( L ).unseen( ( B ) => B.box( 0, y - 0.45, m, 5.5, z1 - z0 - 0.9, { h: 4 } ) );
				return S;

			},
			// (the land goes by at V; a signal's arm comes with it every P s, now on one side, now on the other: down between z0 and z1, up out of the way before and after)
			signals( { P = 7, V = 18, from = 400, z0 = 14, z1 = 112, rail = - 7.4 } = {} ) {

				const n = 4, L = 2 * P * V, at = ( T, k ) => from - V * ( ( ( T + k * P ) % ( n * P ) + n * P ) % ( n * P ) ), ease = ( t ) => { t = Math.max( 0, Math.min( 1, t ) ); return t * t * ( 3 - 2 * t ); }, H = 4.7;
				stage.rush = { V, L, rail };
				for ( let k = 0; k < n; k ++ ) {

					const s = k % 2 ? 1 : - 1, up = ( z ) => Math.max( ease( ( z - z1 ) / 7 ), ease( ( z0 - z ) / 7 ) ), z = ( T ) => at( T, k );
					const post = S.moving( s * H, 0, 0, ( T ) => ( { z: z( T ) } ) ); post.box( 0, 2.6, 0, 0.5, 0.5, { h: 17, kind: KIND.stem, side: KIND.stem } ).disc( 0, 3, 0, 0.55, { h: 0.4, n: 12, kind: KIND.gate, side: KIND.gate } ); post.group.big = true; post.group.reach = 520;
					const arm = S.moving( s * H, 0.95, - 0.45, ( T ) => ( { z: z( T ), roll: - s * up( z( T ) ) * 1.5 } ) ); arm.box( - s * ( H - 0.2 ) / 2, 0.7, 0, H - 0.2, 0.36, { h: 1.4, kind: KIND.gate, side: KIND.gate } ); arm.group.big = true; arm.group.reach = 520; arm.group.arm = s;

				}
				// (how long till the next comes by z, and which side it's on: 1, +x)
				return ( T, zz ) => { let best = { t: Infinity, s: 0 }; for ( let k = 0; k < n; k ++ ) { const t = ( ( ( from - zz ) / V - T - k * P ) % ( n * P ) + n * P ) % ( n * P ); if ( t < best.t ) best = { t, s: k % 2 ? 1 : - 1 }; } return best; };

			},
			boulder( pts, { r = 1.5, P = 5, phase = 0, v = 7 } = {} ) {

				const L = smoothLine( pts, 0.4 ), far = [ 0 ]; for ( let i = 1; i < L.length; i ++ ) far.push( far[ i - 1 ] + Math.hypot( ...sub( L[ i ], L[ i - 1 ] ) ) );
				const len = far.at( - 1 ), over = 1.4, life = len / v + over, n = Math.ceil( life / P ), [ x, y, z ] = L[ 0 ], end = unit( sub( L.at( - 1 ), L.at( - 2 ) ) );
				const age = ( k, T ) => ( ( ( T + phase - k * P ) % ( n * P ) ) + n * P ) % ( n * P );
				const at = ( t ) => { // (along it; then over the end, falling)

					const s = t * v; if ( s >= len ) { const d = s - len, q = t - len / v; return { p: [ L.at( - 1 )[ 0 ] + end[ 0 ] * d, L.at( - 1 )[ 1 ] + end[ 1 ] * d - G / 2 * q * q, L.at( - 1 )[ 2 ] + end[ 2 ] * d ], yaw: Math.atan2( end[ 0 ], end[ 2 ] ), s }; }
					let lo = 0, hi = L.length - 1; while ( hi - lo > 1 ) { const m = lo + hi >> 1; if ( far[ m ] <= s ) lo = m; else hi = m; }
					const f = ( s - far[ lo ] ) / ( far[ hi ] - far[ lo ] ), a = sub( L[ hi ], L[ Math.max( 0, lo - 1 ) ] ), b = sub( L[ Math.min( L.length - 1, hi + 1 ) ], L[ lo ] ); return { p: L[ lo ].map( ( q, i ) => q + ( L[ hi ][ i ] - q ) * f ), yaw: Math.atan2( a[ 0 ] * ( 1 - f ) + b[ 0 ] * f, a[ 2 ] * ( 1 - f ) + b[ 2 ] * f ), s };

				};
				for ( let k = 0; k < n; k ++ ) {

					const gone = ( T ) => age( k, T ) >= life, move = ( T ) => { if ( gone( T ) ) return { y: - 400 }; const { p, yaw, s } = at( age( k, T ) ); return { x: p[ 0 ] - x, y: p[ 1 ] + r - y, z: p[ 2 ] - z, yaw, pitch: s / r }; };
					const B = S.moving( x, y, z, move ); B.unseen( () => B.orb( r ) ); Object.assign( B.group, { gone, big: true } );
					S.asteroid( x, y, z, r * 0.97, move ); Object.assign( groups.at( - 1 ), { deco: true, big: true } ); // (what's seen: rough)

				}
				return { near: ( T, X, Z, d ) => { for ( let k = 0; k < n; k ++ ) { const t = age( k, T ); if ( t < life ) { const { p } = at( t ); if ( Math.hypot( p[ 0 ] - X, p[ 2 ] - Z ) < d ) return true; } } return false; } };

			},
			trapdoor( x, y, z, w, d, { P = 4.5, phase = 0 } = {} ) {

				const time = ( T ) => ( ( T + phase ) % P + P ) % P, from = P - 1.7, ease = ( t ) => { t = Math.max( 0, Math.min( 1, t ) ); return t * t * ( 3 - 2 * t ); };
				const open = ( T ) => { const t = time( T ) - from; return 1.4 * ( ease( t / 0.22 ) - ease( ( t - 1.15 ) / 0.5 ) ); };
				for ( const s of [ - 1, 1 ] ) {

					const M = S.moving( x + s * w / 2, y, z, ( T ) => ( { roll: s * open( T ) } ) ); M.box( - s * w / 4, 0, 0, w / 2 - 0.03, d - 0.06, { h: 0.3 } );
					M.group.look = ( T ) => { const t = time( T ) - from + 0.8; return { roll: s * ( open( T ) + ( t > 0 && t < 0.8 ? 0.05 * Math.abs( Math.sin( t * 26 ) ) * ( 0.4 + t ) : 0 ) ) }; };

				}
				return ( T, need = 0.6 ) => time( T ) < from - need;

			},
			crusher( x, y, z, w, d, { P = 4.2, phase = 0, h = 4 } = {} ) {

				const fall = 0.24, hold = 0.7, lift = 1.1, time = ( T ) => ( ( T + phase ) % P + P ) % P, from = P - fall - hold - lift;
				const M = S.moving( x, y, z, ( T ) => { const t = time( T ) - from; return { y: 0.03 + h * ( t < 0 ? 1 : t < fall ? 1 - ( t / fall ) ** 2 : t < fall + hold ? 0 : ( t - fall - hold ) / lift ) }; } );
				M.box( 0, 2.6, 0, w, d, { h: 2.6, kind: KIND.wall, side: KIND.wall } ).box( 0, 0.4, 0, w + 0.12, d + 0.12, { h: 0.36, kind: KIND.bumper, side: KIND.bumper } ); Object.assign( M.group, { crush: true, big: true } );
				M.group.look = ( T ) => { const t = time( T ) - from; return { ...M.group.move( T ), x: t > - 0.7 && t < 0 ? 0.09 * Math.sin( t * 55 ) : 0 }; };
				return ( T, need = 0.6 ) => time( T ) < from - need && time( T ) > 0.05;

			},
			puffball( x, y, z, { r = 1.1, P = 3.2, phase = 0, v = 13, reach = 3.8 } = {} ) { puffballs.push( { x, y, z, r, P, phase, v, reach } ); return S; },
			lamp( x, y, z ) { lamps.push( { x, y, z } ); return S; },
			fireflies( pts, every = 1.4 ) { for ( const p of smoothLine( pts, every ) ) flies.push( [ p[ 0 ], p[ 1 ] + 1, p[ 2 ] ] ); return S; },
			// (a tube standing there, from y0 up to y1, with doors: [ which way (rad), half as wide (rad), from y, to y ])
			stalk( x, z, y0, y1, r, { t = 0.3, doors = [], kind = KIND.stalk, n = 60, flare = 0.25 } = {} ) {

				const M = 18, along2 = ( k, a, b, back = 0 ) => { const u = ( q ) => q / n * Math.PI * 2 * r, [ l, m ] = back ? [ u( k + 1 ), u( k ) ] : [ u( k ), u( k + 1 ) ]; return [ [ l, a ], [ m, a ], [ m, b ], [ l, b ] ]; }, rib = ( k ) => 0.16 * Math.cos( k / n * Math.PI * 2 * 12 ), wide = ( y ) => r + flare * r * Math.max( 0, 1 - ( y - y0 ) / ( ( y1 - y0 ) * 0.35 ) ) ** 2, p = ( k, y, q ) => [ x + Math.sin( k / n * Math.PI * 2 ) * q, y, z + Math.cos( k / n * Math.PI * 2 ) * q ], ys = [ ...new Set( [ ...Array.from( { length: M + 1 }, ( _, j ) => y0 + ( y1 - y0 ) * j / M ), ...doors.flatMap( ( d ) => [ d[ 2 ], d[ 3 ] ] ) ] ) ].sort( ( a, b ) => a - b );
				const open = ( k, y ) => doors.some( ( [ a, w, lo, hi ] ) => { const d = ( k + 0.5 ) / n * Math.PI * 2 - a; return Math.abs( Math.atan2( Math.sin( d ), Math.cos( d ) ) ) < w && y > lo && y < hi; } );
				g.pieces.push( g.kind.length );
				for ( let k = 0; k < n; k ++ ) for ( let j = 0; j < ys.length - 1; j ++ ) {

					const a = ys[ j ], b = ys[ j + 1 ], m = ( a + b ) / 2; if ( open( k, m ) ) continue;
					g.quad( p( k, a, wide( a ) + rib( k ) ), p( k + 1, a, wide( a ) + rib( k + 1 ) ), p( k + 1, b, wide( b ) + rib( k + 1 ) ), p( k, b, wide( b ) + rib( k ) ), kind, along2( k, a, b ) ); g.quad( p( k + 1, a, wide( a ) - t ), p( k, a, wide( a ) - t ), p( k, b, wide( b ) - t ), p( k + 1, b, wide( b ) - t ), kind, along2( k, a, b, 1 ) );
					if ( open( k + 1, m ) ) g.quad( p( k + 1, a, wide( a ) ), p( k + 1, a, wide( a ) - t ), p( k + 1, b, wide( b ) - t ), p( k + 1, b, wide( b ) ), KIND.rail ); if ( open( k - 1, m ) ) g.quad( p( k, a, wide( a ) - t ), p( k, a, wide( a ) ), p( k, b, wide( b ) ), p( k, b, wide( b ) - t ), KIND.rail );

				}
				return S;

			},
			candle( x, y, z, up = [ 0, 1, 0 ] ) { candles.push( { x, y, z, up, g: g === groups[ 0 ] ? null : g } ); return S; },
			ghost( ...f ) { ghosts.push( ...f ); return S; },
			moving( x, y, z, move, yaw = 0 ) {

				const m = group( x, y, z, yaw, move );
				for ( let t = 0; t < 60; t += 0.1 ) { const p = move( t ); m.reach = Math.max( m.reach, Math.hypot( p.x ?? 0, p.z ?? 0 ) ); }
				groups.push( m );
				return builder( m );

			},
			mine( x, y, z ) { mines.push( { x, y, z, n: [ 0, 1, 0 ], g: g === groups[ 0 ] ? null : g } ); return S; },
			banana( x, y, z ) { bananas.push( { x, y: y + 0.75, z, worth: 1 } ); return S; },
			bananas( a, b, n ) { for ( let i = 0; i < n; i ++ ) { const f = n > 1 ? i / ( n - 1 ) : 0; S.banana( ...a.map( ( v, k ) => v + ( b[ k ] - v ) * f ) ); } return S; },
			ring( x, y, z, r, n ) { for ( let i = 0; i < n; i ++ ) S.banana( x + Math.sin( i / n * 6.283 ) * r, y, z + Math.cos( i / n * 6.283 ) * r ); return S; },
			fruit( [ x, y, z ], worth = 1 ) { bananas.push( { x, y, z, worth } ); return S; }, // (just there)
			bunch( x, y, z ) { bananas.push( { x, y: y + 0.85, z, worth: 10 } ); return S; }

		};
		return S;

	};
	level.make( builder( groups[ 0 ] ) );

	for ( const m of mines ) if ( ! m.g && ! m.set ) { // (onto the floor, and leaning as it does)

		const { pos: P, nrm: N, kind: K } = groups[ 0 ]; let best = 1.2, y = null;
		for ( let t = 0; t < P.length; t += 9 ) {

			if ( N[ t + 1 ] < 0.5 || K[ t / 3 ] !== KIND.floor ) continue;
			const [ ax, az, bx, bz, cx, cz ] = [ P[ t ], P[ t + 2 ], P[ t + 3 ], P[ t + 5 ], P[ t + 6 ], P[ t + 8 ] ], d = ( bz - cz ) * ( ax - cx ) + ( cx - bx ) * ( az - cz ); if ( Math.abs( d ) < 1e-9 ) continue;
			const u = ( ( bz - cz ) * ( m.x - cx ) + ( cx - bx ) * ( m.z - cz ) ) / d, v = ( ( cz - az ) * ( m.x - cx ) + ( ax - cx ) * ( m.z - cz ) ) / d, w = 1 - u - v; if ( u < - 1e-6 || v < - 1e-6 || w < - 1e-6 ) continue;
			const q = P[ t + 1 ] * u + P[ t + 4 ] * v + P[ t + 7 ] * w; if ( Math.abs( q - m.y ) < best ) { best = Math.abs( q - m.y ); y = q; m.n = [ N[ t ], N[ t + 1 ], N[ t + 2 ] ]; }

		}
		if ( y === null ) throw new Error( `${ level.name }: no floor for a mine at ${ m.x }, ${ m.z }` );
		m.y = y;

	}

	if ( stage.posts.length ) { // (a coaster's legs, down to the ground: only to look at)

		let low = Infinity; for ( let i = 1; i < groups[ 0 ].pos.length; i += 3 ) low = Math.min( low, groups[ 0 ].pos[ i ] );
		for ( const post of stage.posts ) post( low - 15 );

	}
	const box = { x0: Infinity, y0: Infinity, z0: Infinity, x1: - Infinity, y1: - Infinity, z1: - Infinity };
	for ( const g of groups ) {

		const p = g.move?.( 0 ), ox = g.x + ( p?.x ?? 0 ), oy = g.y + ( p?.y ?? 0 ), oz = g.z + ( p?.z ?? 0 );
		if ( g.turned ) { const o = poseOf( g, 0 ); for ( let i = 0; i < g.pos.length; i += 3 ) { const [ x, y, z ] = toWorld( o, g.pos[ i ], g.pos[ i + 1 ], g.pos[ i + 2 ] ); box.x0 = Math.min( box.x0, x ); box.x1 = Math.max( box.x1, x ); box.y0 = Math.min( box.y0, y ); box.y1 = Math.max( box.y1, y ); box.z0 = Math.min( box.z0, z ); box.z1 = Math.max( box.z1, z ); } }
		else if ( ! g.deco && ! g.big ) for ( let i = 0; i < g.pos.length; i += 3 ) { box.x0 = Math.min( box.x0, g.pos[ i ] + ox ); box.x1 = Math.max( box.x1, g.pos[ i ] + ox ); box.y0 = Math.min( box.y0, g.pos[ i + 1 ] + oy ); box.y1 = Math.max( box.y1, g.pos[ i + 1 ] + oy ); box.z0 = Math.min( box.z0, g.pos[ i + 2 ] + oz ); box.z1 = Math.max( box.z1, g.pos[ i + 2 ] + oz ); }
		// pieces that lie in one another, face on face: each is given a layer of its own, drawn that bit nearer (stage-view.js), so
		// one always wins and they don't flicker. Moving ones over still ones
		const starts = [ ...g.pieces, g.kind.length ], L = new Float32Array( g.kind.length ), P = [];
		for ( let i = 0; i < starts.length - 1; i ++ ) {

			const b = [ Infinity, Infinity, Infinity, - Infinity, - Infinity, - Infinity ];
			for ( let k = starts[ i ]; k < starts[ i + 1 ]; k ++ ) for ( let a = 0; a < 3; a ++ ) { b[ a ] = Math.min( b[ a ], g.pos[ k * 3 + a ] ); b[ a + 3 ] = Math.max( b[ a + 3 ], g.pos[ k * 3 + a ] ); }
			const used = new Set( P.filter( ( { b: o } ) => [ 0, 1, 2 ].every( ( a ) => b[ a ] < o[ a + 3 ] - 0.01 && b[ a + 3 ] > o[ a ] + 0.01 ) ).map( ( o ) => o.l ) );
			let l = 0; while ( used.has( l ) ) l ++;
			P.push( { b, l } ); L.fill( l + ( g === groups[ 0 ] ? 0 : 5 ), starts[ i ], starts[ i + 1 ] );

		}
		g.layer = L;
		for ( const k of [ 'pos', 'nrm', 'uv', 'kind' ] ) g[ k ] = new Float32Array( g[ k ] );
		delete g.tri; delete g.quad; delete g.pieces;

	}
	delete stage.posts; delete stage.group;
	stage.box = box;
	stage.low = box.y0 - 5; // (below this: fallen off)
	return stage;

}

/** where the k-th player starts: rows of four, one behind another */
export function startSpot( stage, k ) {

	const { x, y, z, yaw } = stage.start, u = ( ( k % 4 ) - 1.5 ) * 1.35, v = Math.floor( k / 4 ) * - 1.4;
	return { x: x + u * Math.cos( yaw ) + v * Math.sin( yaw ), y: y + 0.52, z: z - u * Math.sin( yaw ) + v * Math.cos( yaw ), yaw };

}
