// Track to ride, put together like a roller coaster's: each piece goes on from where the last one ended, and starts and ends
// as gently as the next begins, so any two fit. Only made here: physics.js (KIND.glide, KIND.coaster) holds the ball to it.
//
//   const t = S.track( x, y, z, { yaw, w: 4.6, kind: KIND.coaster, posts: true } )     (pitch, roll: starts tipped, a bit that broke off)
//   t.go( len, {                 a piece, len m long
//     rise                         up (or down) so many m by its end, level again there
//     pitch                        up by so many radians, and left so: the end of a track, a ramp to fly off
//     turn, bank                   round so many radians, + to the right; leaning into it up to this many (1.4: on its side)
//     loop: 1, shift               over once, and out so far to the right (left: −) of where it went in
//     roll: 1, heart               a corkscrew: right round once (−1: to the left), about a line `heart` m above the track
//     ease                         how much of a turn is getting into it, and out of it again (0.3)
//     by, fruit, bunch             the way to go here, −1 (left edge) … 1 (right); so many bananas along it; a bunch at its end
//     open: [ a, b, from, to ]     no track from a to b (−1 … 1 across), from … to (0 … 1) of the way
//                                  (or several: [ [ a, b, from, to ], … ])
//     mines: [ [ t, u ], … ]       landmines on it: how far along, how far across
//     rocks: [ [ t, u, r ], … ]    asteroids on it: how far along, how far across, how big
//     gust: v                      a ring of wind about it where it begins, blowing along it at v m/s (where it's level)
//     boost: true                  a speed pad where it begins
//   } )
//   t.end()  → { x, y, z, yaw }    makes it         t.F: its frames { p, f, u, r, far, by }, about every 0.6 m
import { KIND } from './physics.js';

const { sin, cos, PI, max, min, abs, ceil, hypot, round } = Math;
const smooth = ( t ) => { t = max( 0, min( 1, t ) ); return t * t * ( 3 - 2 * t ); };
const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a ) => { const l = hypot( ...a ) || 1; return a.map( ( v ) => v / l ); };
const add = ( a, b, k = 1 ) => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
const mix = ( a, b, ka, kb ) => [ a[ 0 ] * ka + b[ 0 ] * kb, a[ 1 ] * ka + b[ 1 ] * kb, a[ 2 ] * ka + b[ 2 ] * kb ];
const STEP = 0.6, STRIPS = 8, TUBE = 0.22, THICK = 0.3;

export function createTrack( S, g, stage, x, y, z, { yaw = 0, pitch: nose = 0, roll: tip = 0, w = 4.6, kind = KIND.coaster, posts = kind === KIND.coaster } = {} ) {

	let p = [ x, y, z ], f = [ sin( yaw ), 0, cos( yaw ) ], u = [ 0, 1, 0 ], far = 0, by = 0;
	if ( nose ) { const c = cos( nose ), s = sin( nose ), a = f; f = mix( a, u, c, s ); u = mix( u, a, c, - s ); }
	if ( tip ) u = mix( u, cross( u, f ), cos( tip ), sin( tip ) );
	const F = [], open = [], extras = [];
	const frame = ( b ) => F.push( { p, f, u, r: cross( u, f ), far, by: b } );
	frame( 0 );
	const T = {
		F, w,
		go( len, { rise = 0, pitch = 0, turn = 0, bank = 0, loop = 0, shift = 0, roll = 0, heart = 0, ease = 0.3, by: to = 0, fruit = 0, bunch = false, open: gap = null, rocks = [], mines = [], boost = false, gust = 0 } = {} ) {

			const flat = ( t ) => smooth( t / ease ) * smooth( ( 1 - t ) / ease ), hump = ( t ) => smooth( t / 0.3 ) * smooth( ( 1 - t ) / 0.3 ), n = max( 2, ceil( len / STEP ), ceil( ( abs( loop ) + abs( roll ) ) * 90 ), ceil( abs( turn ) * 16 ) ), SUB = 4, N = n * SUB, dt = 1 / N;
			// (how steep, to end so much higher or lower)
			let steep = 0;
			if ( rise ) { let a = 0, b = 1.45; const up = ( k ) => { let s = 0; for ( let i = 0; i < 200; i ++ ) s += sin( k * hump( ( i + 0.5 ) / 200 ) ) / 200; return s * len; }; if ( up( b ) < abs( rise ) ) throw new Error( `${ stage.name }: ${ rise } m is too much for a piece ${ len } m long` ); for ( let i = 0; i < 40; i ++ ) { const m = ( a + b ) / 2; if ( up( m ) < abs( rise ) ) a = m; else b = m; } steep = a * Math.sign( rise ); }
			const i0 = F.length - 1, was = by, side = cross( u, f );
			for ( let i = 0; i < N; i ++ ) {

				const t0 = i * dt, t1 = t0 + dt, tm = t0 + dt / 2;
				let q = add( p, u, heart );
				if ( turn ) { const a = turn * flat( tm ) / ( 1 - ease ) * dt, c = cos( a ), s = sin( a ), R = ( v ) => [ v[ 0 ] * c + v[ 2 ] * s, v[ 1 ], v[ 2 ] * c - v[ 0 ] * s ]; f = R( f ); u = R( u ); }
				if ( rise || pitch ) { // (about the level line across it, however it leans)

					const a = steep * ( hump( t1 ) - hump( t0 ) ) + pitch * ( smooth( t1 ) - smooth( t0 ) ), h = unit( [ f[ 2 ], 0, - f[ 0 ] ] ), R = ( v ) => { const c = cos( - a ), s = sin( - a ), d = v[ 0 ] * h[ 0 ] + v[ 2 ] * h[ 2 ]; return add( add( v.map( ( k ) => k * c ), cross( h, v ), s ), h, d * ( 1 - c ) ); }; f = R( f ); u = R( u );

				}
				if ( loop ) { const a = loop * 2 * PI * ( 1 - 0.5 * cos( 2 * PI * tm ) ) * dt; [ f, u ] = [ mix( f, u, cos( a ), sin( a ) ), mix( u, f, cos( a ), - sin( a ) ) ]; }
				const over = roll * 2 * PI * ( smooth( t1 ) - smooth( t0 ) ) + bank * ( flat( t1 ) - flat( t0 ) );
				if ( over ) u = mix( u, cross( u, f ), cos( over ), sin( over ) );
				f = unit( f ); u = unit( add( u, f, - ( u[ 0 ] * f[ 0 ] + u[ 1 ] * f[ 1 ] + u[ 2 ] * f[ 2 ] ) ) );
				q = add( q, f, len * dt ); if ( shift ) q = add( q, side, shift * 6 * tm * ( 1 - tm ) * dt );
				const o = p; p = add( q, u, - heart ); far += hypot( p[ 0 ] - o[ 0 ], p[ 1 ] - o[ 1 ], p[ 2 ] - o[ 2 ] );
				if ( ( i + 1 ) % SUB === 0 ) frame( was + ( to - was ) * smooth( t1 / 0.4 ) );

			}
			by = to;
			const i1 = F.length - 1, at = ( t ) => round( i0 + ( i1 - i0 ) * t );
			for ( const q of gap ? ( Array.isArray( gap[ 0 ] ) ? gap : [ gap ] ) : [] ) open.push( [ at( q[ 2 ] ?? 0.3 ), at( q[ 3 ] ?? 0.7 ), q[ 0 ], q[ 1 ] ] );
			extras.push( () => {

				const on = ( i, a, up ) => add( add( F[ i ].p, F[ i ].r, a * w / 2 ), F[ i ].u, up );
				for ( let k = 0; k < fruit; k ++ ) { const i = at( 0.15 + 0.7 * ( fruit > 1 ? k / ( fruit - 1 ) : 0.5 ) ); S.fruit( on( i, F[ i ].by, 0.75 ) ); }
				if ( bunch ) S.fruit( on( at( 0.97 ), F[ at( 0.97 ) ].by, 0.85 ), 10 );
				for ( const [ t, a, r ] of rocks ) { const q = on( at( t ), a, r * 0.55 ), k = q[ 2 ]; S.asteroid( ...q, r, ( T ) => ( { yaw: T * 0.7 + k, pitch: 0.4 * sin( T * 0.8 + k ) } ) ); }
				for ( const [ t, a ] of mines ) { const [ mx, my, mz ] = on( at( t ), a, 0 ); stage.mines.push( { x: mx, y: my, z: mz, n: F[ at( t ) ].u, g: null, set: true } ); }
				if ( gust ) { const { p: q, f: d } = F[ min( i1, i0 + 2 ) ]; S.gust( q[ 0 ], q[ 1 ] + 1.7, q[ 2 ], { yaw: Math.atan2( d[ 0 ], d[ 2 ] ), r: 3.4, len: len, v: gust, carry: false } ); } // (where it's level)
				if ( boost ) {

					const i = min( i1, i0 + 3 ), { u, r, f } = F[ i ], c = on( i, 0, 0 ), W = w - 1.1, D = 2.6, q = ( a, b, v ) => add( add( add( c, r, a * W / 2 ), f, b * D / 2 ), u, v );
					stage.boosts.push( { x: c[ 0 ], y: c[ 1 ], z: c[ 2 ], u, r, f, w: W, d: D, v: 25, yaw: Math.atan2( f[ 0 ], f[ 2 ] ), pitch: 0 } );
					g.pieces.push( g.kind.length ); const E = [ [ - 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ] ]; g.quad( ...E.map( ( [ a, b ] ) => q( a, b, 0.04 ) ), KIND.boost, E.map( ( [ a, b ] ) => [ a, b * D / 2 ] ) );

				}

			} );
			return T;

		},
		end() {

			const N = F.length - 1, there = ( i, s ) => { if ( i < 0 || i >= N || s < 0 || s >= STRIPS ) return false; const a = ( s + 0.5 ) / STRIPS * 2 - 1; return ! open.some( ( [ i0, i1, a0, a1 ] ) => i >= i0 && i < i1 && a > a0 && a < a1 ); };
			const at = ( i, a, v ) => add( add( F[ i ].p, F[ i ].r, a ), F[ i ].u, v ), ua = ( s ) => w * ( s / STRIPS - 0.5 );
			// (each corner leans as the track does there: it twists)
			const lean = ( i, a ) => { const A = at( max( 0, i - 1 ), a, 0 ), B = at( min( N, i + 1 ), a, 0 ); return unit( cross( add( B, A, - 1 ), F[ i ].r ) ); };
			g.pieces.push( g.kind.length );
			for ( let i = 0; i < N; i ++ ) for ( let s = 0; s < STRIPS; s ++ ) {

				if ( ! there( i, s ) ) continue;
				const q = ( j, k ) => ( { t: at( j, ua( k ), 0 ), b: at( j, ua( k ), - THICK ), n: lean( j, ua( k ) ), uv: [ ua( k ), F[ j ].far ] } ), a = q( i, s ), b = q( i + 1, s ), c = q( i + 1, s + 1 ), d = q( i, s + 1 );
				// (each triangle's first edge along the way: the physics follows it)
				g.tri( a.t, b.t, c.t, kind, [ a.uv, b.uv, c.uv ], [ a.n, b.n, c.n ] ); g.tri( c.t, d.t, a.t, kind, [ c.uv, d.uv, a.uv ], [ c.n, d.n, a.n ] );
				g.quad( a.b, d.b, c.b, b.b, KIND.side );
				const hole = ( j, k ) => ( j >= 0 && j < N && k >= 0 && k < STRIPS ? KIND.rail : KIND.side );
				if ( ! there( i, s - 1 ) ) g.quad( a.t, a.b, b.b, b.t, hole( i, s - 1 ) );
				if ( ! there( i, s + 1 ) ) g.quad( c.t, c.b, d.b, d.t, hole( i, s + 1 ) );
				if ( ! there( i - 1, s ) ) g.quad( d.t, d.b, a.b, a.t, hole( i - 1, s ) );
				if ( ! there( i + 1, s ) ) g.quad( b.t, b.b, c.b, c.t, hole( i + 1, s ) );

			}
			// a round rail along each edge
			const tube = ( G, a, v, r, k, sides = 6 ) => { for ( let i = 0; i < N; i ++ ) for ( let j = 0; j < sides; j ++ ) { const c = ( m, n ) => { const t = n / sides * PI * 2; return { p: at( m, a + sin( t ) * r, v + cos( t ) * r ), n: unit( mix( F[ m ].r, F[ m ].u, sin( t ), cos( t ) ) ) }; }, A = c( i, j ), B = c( i + 1, j ), C = c( i + 1, j + 1 ), D = c( i, j + 1 ); G.quad( A.p, B.p, C.p, D.p, k, null, [ A.n, B.n, C.n, D.n ] ); } };
			for ( const s of [ - 1, 1 ] ) { g.pieces.push( g.kind.length ); tube( g, s * ( w / 2 + TUBE * 0.6 ), TUBE, TUBE, KIND.rail ); }
			// under it, only to look at: a spine, struts to it, legs to the ground
			const G = stage.group(); G.deco = true; G.pieces.push( 0 ); stage.groups.push( G );
			tube( G, 0, - 0.95, 0.27, KIND.wall );
			const both = ( a, b, c, d, k ) => { G.quad( a, b, c, d, k ); G.quad( d, c, b, a, k ); };
			let last = - 9;
			for ( let i = 1; i < N; i ++ ) if ( F[ i ].far - last > 2.4 ) {

				last = F[ i ].far;
				for ( const s of [ - 1, 1 ] ) both( at( i, s * w / 2, 0 ), at( i, 0, - 1.05 ), at( i + 1, 0, - 1.05 ), at( i + 1, s * w / 2, 0 ), KIND.wall );

			}
			if ( posts ) stage.posts.push( ( low ) => {

				let l = - 5;
				for ( let i = 4; i < N; i ++ ) {

					const { p: q, u: n, far: d } = F[ i ]; if ( d - l < 9 || n[ 1 ] < 0.45 ) continue;
					if ( F.some( ( o ) => o.p[ 1 ] < q[ 1 ] - 1.4 && hypot( o.p[ 0 ] - q[ 0 ], o.p[ 2 ] - q[ 2 ] ) < w / 2 + 1.6 ) ) continue; // (not down through the track below)
					l = d;
					const top = add( q, n, - 0.95 ), c = ( k, r, y ) => [ top[ 0 ] + sin( k * PI / 3 ) * r, y, top[ 2 ] + cos( k * PI / 3 ) * r ];
					for ( let k = 0; k < 6; k ++ ) G.quad( c( k, 0.2, top[ 1 ] ), c( k, 0.42, low ), c( k + 1, 0.42, low ), c( k + 1, 0.2, top[ 1 ] ), KIND.stem );

				}

			} );
			for ( const e of extras ) e();
			return { x: p[ 0 ], y: p[ 1 ], z: p[ 2 ], yaw: Math.atan2( f[ 0 ], f[ 2 ] ) };

		}
	};
	return T;

}
