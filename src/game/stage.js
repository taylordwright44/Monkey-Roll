// Stages, put together from pieces: levels.js says which. What's made is both what the ball rolls on (physics.js) and
// what's drawn (render/stage-view.js): triangles in groups, group 0 still, the others each with its own movement.
//
//   const stage = buildStage( level )
//   → { groups: [ { pos, nrm, uv, kind, x, y, z, yaw, move, bouncy, reach } ], bananas: [ { x, y, z, worth } ], goal, start,
//       route, low, box, limit }
//
// Builder (level.make( S )); y is a piece's top; yaw 0 faces +z:
//   S.start( x, y, z, yaw )   S.goal( x, y, z, yaw )   S.route( [ x, z, { v, wait, r } ], … )   (a way through: for the tests' bot)
//   S.box( x, y, z, w, d, { h, yaw, pitch } )   S.disc( x, y, z, r, { hole, h } )   S.wall( x, y, z, w, d, h )
//   S.path( [ [ x, y, z, w?, bank? ], … ], { w, rail, smooth } )
//   S.pipe( points, { r } )   a half-pipe         S.bumper( x, y, z, r )
//   S.moving( x, y, z, move, yaw )   → the same builder, for a part of its own that moves: move( T ) → { x, y, z, yaw, pitch, roll }
//   S.banana( x, y, z )   S.bananas( [ x, y, z ], [ x, y, z ], n )   S.bunch( x, y, z )   (worth 10)

export const KIND = { floor: 0, side: 1, rail: 2, wall: 3, moving: 4, bumper: 5 };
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

function group( x = 0, y = 0, z = 0, yaw = 0, move = null ) {

	const g = { pos: [], nrm: [], uv: [], kind: [], x, y, z, yaw, move, bouncy: false, reach: 0 };
	// a triangle, or a quad ( a, b, c, d round its edge ): facing the side it's counterclockwise from; normals: one, or one a corner
	g.tri = ( a, b, c, kind, uv = null, n = null ) => {

		const f = n ? null : unit( cross( sub( b, a ), sub( c, a ) ) );
		[ a, b, c ].forEach( ( p, i ) => { g.pos.push( ...p ); g.nrm.push( ...( f ?? n[ i ] ) ); g.uv.push( ...( uv ? uv[ i ] : [ 0, 0 ] ) ); g.kind.push( kind ); } );

	};
	g.quad = ( a, b, c, d, kind, uv = null, n = null ) => { g.tri( a, b, c, kind, uv && [ uv[ 0 ], uv[ 1 ], uv[ 2 ] ], n && [ n[ 0 ], n[ 1 ], n[ 2 ] ] ); g.tri( a, c, d, kind, uv && [ uv[ 0 ], uv[ 2 ], uv[ 3 ] ], n && [ n[ 0 ], n[ 2 ], n[ 3 ] ] ); };
	return g;

}

export function buildStage( level ) {

	const groups = [ group() ], bananas = [];
	const stage = { groups, bananas, goal: null, start: { x: 0, y: 0, z: 0, yaw: 0 }, route: [], limit: level.limit ?? 60, name: level.name };

	const builder = ( g ) => {

		const top = g.move ? KIND.moving : KIND.floor;
		const S = {

			start( x, y, z, yaw = 0 ) { stage.start = { x, y, z, yaw }; },
			goal( x, y, z, yaw = 0 ) {

				stage.goal = { x, y, z, yaw };
				const c = Math.cos( yaw ), s = Math.sin( yaw );
				for ( const k of [ - 1, 1 ] ) S.wall( x + c * k * 1.7, y, z - s * k * 1.7, 0.36, 0.36, 2.9, yaw );

			},
			route( ...p ) { stage.route.push( ...p ); },
			box( x, y, z, w, d, { h = THICK, yaw = 0, pitch = 0, kind = top, side = KIND.side } = {} ) {

				const cy = Math.cos( yaw ), sy = Math.sin( yaw ), cp = Math.cos( pitch ), sp = Math.sin( pitch );
				const at = ( u, v, t ) => { const yy = v * cp - t * sp, zz = v * sp + t * cp; return [ x + u * cy + zz * sy, y + yy, z - u * sy + zz * cy ]; };
				const [ a, b, c, e ] = [ [ - 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ] ].map( ( [ i, j ] ) => at( i * w / 2, 0, j * d / 2 ) ), [ A, B, C, E ] = [ [ - 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ] ].map( ( [ i, j ] ) => at( i * w / 2, - h, j * d / 2 ) );
				const U = [ [ x - w / 2, z - d / 2 ], [ x - w / 2, z + d / 2 ], [ x + w / 2, z + d / 2 ], [ x + w / 2, z - d / 2 ] ];
				g.quad( a, b, c, e, kind, U );
				g.quad( A, E, C, B, side );
				g.quad( a, A, B, b, side ); g.quad( b, B, C, c, side ); g.quad( c, C, E, e, side ); g.quad( e, E, A, a, side );
				return S;

			},
			wall( x, y, z, w, d, h, yaw = 0 ) { return S.box( x, y + h, z, w, d, { h, yaw, kind: KIND.wall, side: KIND.wall } ); },
			disc( x, y, z, r, { hole = 0, h = THICK, n = Math.max( 20, Math.round( r * 6 ) ), kind = top, side = KIND.side } = {} ) {

				const p = ( k, q, yy ) => [ x + Math.sin( k / n * Math.PI * 2 ) * q, yy, z + Math.cos( k / n * Math.PI * 2 ) * q ], U = ( v ) => [ v[ 0 ], v[ 2 ] ];
				for ( let k = 0; k < n; k ++ ) {

					const a = p( k, r, y ), b = p( k + 1, r, y ), A = p( k, r, y - h ), B = p( k + 1, r, y - h );
					g.quad( A, B, b, a, side );
					if ( hole ) {

						const c = p( k, hole, y ), d = p( k + 1, hole, y ), D = p( k, hole, y - h ), E = p( k + 1, hole, y - h );
						g.quad( c, a, b, d, kind, [ c, a, b, d ].map( U ) ); g.quad( D, E, B, A, side ); g.quad( c, d, E, D, side );

					} else { const c = [ x, y, z ], D = [ x, y - h, z ]; g.tri( c, a, b, kind, [ c, a, b ].map( U ) ); g.tri( D, B, A, side ); }

				}
				return S;

			},
			path( pts, { w = 4, rail = 0, smooth = true, h = THICK, step = 0.6, kind = top } = {} ) {

				const P = smoothLine( pts.map( ( p ) => [ p[ 0 ], p[ 1 ], p[ 2 ], p[ 3 ] ?? w, p[ 4 ] ?? 0 ] ), step, smooth );
				let far = 0;
				const F = P.map( ( p, i ) => {

					const a = P[ Math.max( 0, i - 1 ) ], b = P[ Math.min( P.length - 1, i + 1 ) ], f = unit( sub( b, a ) ), flat = unit( [ f[ 2 ], 0, - f[ 0 ] ] );
					if ( i ) far += Math.hypot( ...sub( p.slice( 0, 3 ), P[ i - 1 ].slice( 0, 3 ) ) );
					const up0 = unit( cross( f, flat ) ), cb = Math.cos( p[ 4 ] ), sb = Math.sin( p[ 4 ] );
					const right = unit( [ 0, 1, 2 ].map( ( k ) => flat[ k ] * cb + up0[ k ] * sb ) ), up = unit( cross( f, right ) );
					const at = ( u, v ) => along( along( p, right, u ), up, v );
					return { L: at( - p[ 3 ] / 2, 0 ), R: at( p[ 3 ] / 2, 0 ), l: at( - p[ 3 ] / 2, - h ), r: at( p[ 3 ] / 2, - h ), up, far, w: p[ 3 ], at };

				} );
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
					g.quad( A.L, B.L, B.R, A.R, kind, [ [ - A.w / 2, A.far ], [ - B.w / 2, B.far ], [ B.w / 2, B.far ], [ A.w / 2, A.far ] ], [ A.up, B.up, B.up, A.up ] );
					g.quad( A.l, A.r, B.r, B.l, KIND.side );
					g.quad( A.L, A.l, B.l, B.L, KIND.side ); g.quad( B.R, B.r, A.r, A.R, KIND.side );
					if ( rail ) strip( i, 0, RAIL.w, 0, RAIL.h, KIND.rail );

				}
				const a = F[ 0 ], b = F.at( - 1 );
				g.quad( a.R, a.r, a.l, a.L, KIND.side ); g.quad( b.L, b.l, b.r, b.R, KIND.side );
				return S;

			},
			pipe( pts, { r = 3.2, step = 0.8, arc = 1.25 } = {} ) {

				const P = smoothLine( pts, step ), n = 14;
				let far = 0;
				const F = P.map( ( p, i ) => {

					const a = P[ Math.max( 0, i - 1 ) ], b = P[ Math.min( P.length - 1, i + 1 ) ], f = unit( sub( b, a ) ), right = unit( [ f[ 2 ], 0, - f[ 0 ] ] ), up = unit( cross( f, right ) );
					if ( i ) far += Math.hypot( ...sub( p, P[ i - 1 ] ) );
					return Array.from( { length: n + 1 }, ( _, k ) => { const t = ( k / n * 2 - 1 ) * arc, s = Math.sin( t ), c = Math.cos( t ), at = ( q ) => along( along( p, right, s * q ), up, r - c * q ); return { i: at( r ), o: at( r + 0.35 ), n: along( along( [ 0, 0, 0 ], right, - s ), up, c ), uv: [ t * r, far ] }; } );

				} );
				for ( let i = 0; i < F.length - 1; i ++ ) for ( let k = 0; k < n; k ++ ) {

					const a = F[ i ][ k ], b = F[ i + 1 ][ k ], c = F[ i + 1 ][ k + 1 ], d = F[ i ][ k + 1 ];
					g.quad( a.i, b.i, c.i, d.i, KIND.floor, [ a.uv, b.uv, c.uv, d.uv ], [ a.n, b.n, c.n, d.n ] );
					g.quad( a.o, d.o, c.o, b.o, KIND.side );
					if ( k === 0 ) g.quad( a.i, a.o, b.o, b.i, KIND.rail );
					if ( k === n - 1 ) g.quad( c.i, c.o, d.o, d.i, KIND.rail );
					if ( i === 0 ) g.quad( d.i, d.o, a.o, a.i, KIND.rail );
					if ( i === F.length - 2 ) g.quad( b.i, b.o, c.o, c.i, KIND.rail );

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
			moving( x, y, z, move, yaw = 0 ) {

				const m = group( x, y, z, yaw, move );
				for ( let t = 0; t < 60; t += 0.1 ) { const p = move( t ); m.reach = Math.max( m.reach, Math.hypot( p.x ?? 0, p.z ?? 0 ) ); }
				groups.push( m );
				return builder( m );

			},
			banana( x, y, z ) { bananas.push( { x, y: y + 0.75, z, worth: 1 } ); return S; },
			bananas( a, b, n ) { for ( let i = 0; i < n; i ++ ) { const f = n > 1 ? i / ( n - 1 ) : 0; S.banana( ...a.map( ( v, k ) => v + ( b[ k ] - v ) * f ) ); } return S; },
			ring( x, y, z, r, n ) { for ( let i = 0; i < n; i ++ ) S.banana( x + Math.sin( i / n * 6.283 ) * r, y, z + Math.cos( i / n * 6.283 ) * r ); return S; },
			bunch( x, y, z ) { bananas.push( { x, y: y + 0.85, z, worth: 10 } ); return S; }

		};
		return S;

	};
	level.make( builder( groups[ 0 ] ) );

	const box = { x0: Infinity, y0: Infinity, z0: Infinity, x1: - Infinity, y1: - Infinity, z1: - Infinity };
	for ( const g of groups ) {

		const p = g.move?.( 0 ), ox = g.x + ( p?.x ?? 0 ), oy = g.y + ( p?.y ?? 0 ), oz = g.z + ( p?.z ?? 0 );
		for ( let i = 0; i < g.pos.length; i += 3 ) { box.x0 = Math.min( box.x0, g.pos[ i ] + ox ); box.x1 = Math.max( box.x1, g.pos[ i ] + ox ); box.y0 = Math.min( box.y0, g.pos[ i + 1 ] + oy ); box.y1 = Math.max( box.y1, g.pos[ i + 1 ] + oy ); box.z0 = Math.min( box.z0, g.pos[ i + 2 ] + oz ); box.z1 = Math.max( box.z1, g.pos[ i + 2 ] + oz ); }
		for ( const k of [ 'pos', 'nrm', 'uv', 'kind' ] ) g[ k ] = new Float32Array( g[ k ] );
		delete g.tri; delete g.quad;

	}
	stage.box = box;
	stage.low = box.y0 - 5; // (below this: fallen off)
	return stage;

}

/** where the k-th player starts: two rows of four, side by side */
export function startSpot( stage, k ) {

	const { x, y, z, yaw } = stage.start, u = ( ( k % 4 ) - 1.5 ) * 1.35, v = Math.floor( k / 4 ) * - 1.4;
	return { x: x + u * Math.cos( yaw ) + v * Math.sin( yaw ), y: y + 0.52, z: z - u * Math.sin( yaw ) + v * Math.cos( yaw ), yaw };

}
