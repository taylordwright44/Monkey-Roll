// The canyon's railway: an engine and its wagons, their smoke; a line of it round the land, on trestles and through the rock (land.js);
// and the trains that come over a stage's crossings, with the lamps beside them (stage.js's S.crossing).
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, mrt, vec4, normalView } from 'three/tsl';
import { U, toon } from './shade.js';
import { poseOf } from '../game/physics.js';

const { sin, cos, PI, abs, max, min, floor, hypot, atan2 } = Math;
export const paint = ( g, c, k = 1 ) => { const p = g.index ? g.toNonIndexed() : g, n = p.attributes.position.count, a = new Float32Array( n * 3 ), q = new THREE.Color( c ).multiplyScalar( k ); for ( let i = 0; i < n; i ++ ) q.toArray( a, i * 3 ); p.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); p.deleteAttribute( 'uv' ); return p; };
export const box = ( w, h, d, x, y, z, c, k ) => paint( new THREE.BoxGeometry( w, h, d ).translate( x, y, z ), c, k );
const rod = ( r0, r1, l, x, y, z, c, n = 16 ) => paint( new THREE.CylinderGeometry( r1, r0, l, n ).rotateX( PI / 2 ).translate( x, y, z ), c ); // (along z)
const wheel = ( r, x, z ) => [ paint( new THREE.CylinderGeometry( r, r, 0.2, 16 ).rotateZ( PI / 2 ).translate( x, r, z ), 0x2a2430 ), paint( new THREE.CylinderGeometry( r * 0.62, r * 0.62, 0.24, 12 ).rotateZ( PI / 2 ).translate( x, r, z ), 0xc8342c ) ];
const wheels = ( list ) => list.flatMap( ( [ r, z ] ) => [ - 0.95, 0.95 ].flatMap( ( x ) => wheel( r, x, z ) ) );

// (all of them: front to +z, about their middle, on the rails at y 0. How long: LONG)
export const LONG = { engine: 7, coach: 6, box: 6, coal: 6, caboose: 6 };
const MODELS = {
	engine: () => [ ...wheels( [ [ 0.75, - 2.3 ], [ 0.75, - 0.6 ], [ 0.75, 1.1 ], [ 0.45, 2.5 ] ] ), box( 1.7, 0.4, 6.6, 0, 1, 0, 0x2a2430 ), rod( 0.95, 0.95, 4.3, 0, 2, 0.95, 0x2f5f56 ), rod( 1.02, 1.02, 0.7, 0, 2, 2.9, 0x2a2430 ), rod( 0.8, 0.8, 0.1, 0, 2, 3.3, 0x4a4452 ), ...[ - 0.4, 0.9, 2.1 ].map( ( z ) => rod( 1, 1, 0.14, 0, 2, z, 0xe9b44c ) ),
		paint( new THREE.CylinderGeometry( 0.62, 0.26, 1.3, 14 ).translate( 0, 3.45, 2.7 ), 0x2a2430 ), paint( new THREE.CylinderGeometry( 0.66, 0.66, 0.16, 14 ).translate( 0, 4.1, 2.7 ), 0xe9b44c ), paint( new THREE.SphereGeometry( 0.45, 12, 8 ).translate( 0, 3, 1.2 ), 0xe9b44c ), paint( new THREE.SphereGeometry( 0.3, 10, 7 ).translate( 0, 3, 0.1 ), 0xc8342c ),
		box( 2.3, 1.1, 1.9, 0, 1.7, - 2.35, 0xc8342c ), ...[ - 1.05, 1.05 ].flatMap( ( x ) => [ - 3.2, - 1.5 ].map( ( z ) => box( 0.18, 1.2, 0.18, x, 2.8, z, 0xc8342c ) ) ), box( 2.0, 1.1, 1.5, 0, 2.7, - 2.35, 0x3a2c38 ), box( 2.7, 0.18, 2.4, 0, 3.45, - 2.3, 0x2a2430 ),
		paint( new THREE.CylinderGeometry( 0.28, 0.34, 0.4, 10 ).rotateX( PI / 2 ).translate( 0, 3.05, 3.25 ), 0xffe27a, 1.8 ), paint( new THREE.ConeGeometry( 1.5, 1.1, 4, 1 ).rotateY( PI / 4 ).scale( 0.95, 1, 0.75 ).translate( 0, 0.65, 3.3 ), 0xc8342c ) ],
	coach: () => [ ...wheels( [ [ 0.42, - 2.2 ], [ 0.42, - 1.2 ], [ 0.42, 1.2 ], [ 0.42, 2.2 ] ] ), box( 1.9, 0.3, 5.8, 0, 0.85, 0, 0x2a2430 ), box( 2.3, 1, 5.4, 0, 1.5, 0, 0xe0a63a ), box( 2.2, 1, 5.3, 0, 2.4, 0, 0xfff1d2 ), box( 2.6, 0.2, 6, 0, 3, 0, 0x8e3b2c ), box( 1.3, 0.25, 5, 0, 3.2, 0, 0x8e3b2c ), ...[ - 1.9, - 0.95, 0, 0.95, 1.9 ].map( ( z ) => box( 2.3, 0.6, 0.62, 0, 2.4, z, 0x4f86a8 ) ) ],
	box: () => [ ...wheels( [ [ 0.42, - 2.2 ], [ 0.42, - 1.2 ], [ 0.42, 1.2 ], [ 0.42, 2.2 ] ] ), box( 1.9, 0.3, 5.8, 0, 0.85, 0, 0x2a2430 ), box( 2.3, 2, 5.6, 0, 2, 0, 0x2f8f8a ), box( 2.5, 0.2, 5.9, 0, 3.05, 0, 0x1f5f60 ), box( 2.4, 1.8, 1.7, 0, 1.95, 0, 0x1f6f70 ), ...[ - 2.2, - 1.4, 1.4, 2.2 ].map( ( z ) => box( 2.4, 2, 0.12, 0, 2, z, 0x1f6f70 ) ) ],
	coal: () => [ ...wheels( [ [ 0.42, - 2.2 ], [ 0.42, - 1.2 ], [ 0.42, 1.2 ], [ 0.42, 2.2 ] ] ), box( 1.9, 0.3, 5.8, 0, 0.85, 0, 0x2a2430 ), box( 2.3, 1.3, 5.6, 0, 1.6, 0, 0x7d4a30 ), ...[ - 2.6, - 0.9, 0.9, 2.6 ].map( ( z ) => box( 2.42, 1.35, 0.16, 0, 1.62, z, 0x55301f ) ), ...[ [ - 1.7, 1 ], [ - 0.5, 1.15 ], [ 0.7, 1 ], [ 1.8, 0.9 ] ].map( ( [ z, r ] ) => paint( new THREE.IcosahedronGeometry( r, 0 ).scale( 0.95, 0.6, 1 ).translate( 0, 2.25, z ), 0x2b2733 ) ) ],
	caboose: () => [ ...wheels( [ [ 0.42, - 2.2 ], [ 0.42, - 1.2 ], [ 0.42, 1.2 ], [ 0.42, 2.2 ] ] ), box( 1.9, 0.3, 5.8, 0, 0.85, 0, 0x2a2430 ), box( 2.3, 1.9, 4.6, 0, 1.95, 0, 0xc8342c ), box( 2.6, 0.2, 5.8, 0, 3, 0, 0x5a2a2a ), box( 1.8, 0.8, 1.7, 0, 3.4, 0, 0xc8342c ), box( 2.1, 0.16, 2, 0, 3.85, 0, 0x5a2a2a ), ...[ - 1.4, 0, 1.4 ].map( ( z ) => box( 2.4, 0.7, 0.7, 0, 2.2, z, 0xffe0a0 ) ) ]
};
let made = null; // (one of each, for every train there is)
export const models = () => made ??= { mat: toon( { rim: 0.35, colorNode: attribute( 'color', 'vec3' ) } ), ...Object.fromEntries( Object.entries( MODELS ).map( ( [ k, f ] ) => [ k, mergeGeometries( f() ) ] ) ) };
const car = ( kind, shadow = false ) => { const m = new THREE.Mesh( models()[ kind ], models().mat ); m.frustumCulled = shadow; m.castShadow = shadow; return m; };

// smoke: puffs left behind where the chimney was, growing and rising: at( how long ago ) → [ x, y, z ]
const EACH = 22, RATE = 6, M = new THREE.Matrix4();
export const smoke = ( parent, engines ) => { const m = new THREE.InstancedMesh( new THREE.IcosahedronGeometry( 1, 1 ), toon( { color: 0xfff6ea, rim: 0 } ), EACH * engines ); m.material.mrtNode = mrt( { normal: vec4( normalView, 1 ) } ); m.frustumCulled = false; parent.add( m ); return m; };
export const puff = ( m, e, T, at ) => { for ( let i = 0; i < EACH; i ++ ) { const age = ( i + ( T * RATE ) % 1 ) / RATE, k = age / ( EACH / RATE ), [ x, y, z ] = at( age ), s = ( 0.35 + 1.25 * Math.sqrt( k ) ) * min( 1, ( 1 - k ) * 2.5 ); m.setMatrixAt( e * EACH + i, M.makeScale( s, s, s ).setPosition( x + 0.5 * sin( floor( T * RATE - i ) * 2.4 ) * k, y + 4 * k, z ) ); } m.instanceMatrix.needsUpdate = true; };

// a tunnel's mouth: a ring of cut stone on two piers, its lining going back into the rock ( −z, 1 m long: stretched ), and dark a little way in.
// (whatever goes in goes through the dark, and is gone: the rock over it only has to begin before the lining ends)
const IN = 2.7, SIDE = 2.6, FOOT = 5.5; // half as wide inside; up to where the arch begins; its piers, down to the ground
function createPortals( parent, MAX ) {

	const { PI: pi } = Math, mat = toon( { rim: 0.15, side: THREE.DoubleSide, colorNode: attribute( 'color', 'vec3' ) } ), stone = [ 0xf0d3a4, 0xdcb584 ], n = 11, wide = 1.05;
	const wedge = ( a0, a1, z0, z1, r0, r1 ) => { const s = new THREE.Shape(); s.moveTo( cos( a0 ) * r0, sin( a0 ) * r0 ); s.lineTo( cos( a0 ) * r1, sin( a0 ) * r1 ); s.lineTo( cos( a1 ) * r1, sin( a1 ) * r1 ); s.lineTo( cos( a1 ) * r0, sin( a1 ) * r0 ); return new THREE.ExtrudeGeometry( s, { depth: z1 - z0, bevelEnabled: false } ).translate( 0, SIDE, z0 ); };
	const face = mergeGeometries( [ ...Array.from( { length: n }, ( _, k ) => paint( wedge( k / n * pi, ( k + 1 ) / n * pi, - 1.4, k === 5 ? 0.3 : 0.12, IN, IN + wide + ( k === 5 ? 0.35 : 0 ) ), stone[ k % 2 ] ) ), ...[ - 1, 1 ].flatMap( ( s ) => Array.from( { length: 5 }, ( _, k ) => box( wide + ( k % 2 ? 0.12 : 0 ), ( SIDE + FOOT ) / 5, 1.5, s * ( IN + wide / 2 ), - FOOT + ( k + 0.5 ) * ( SIDE + FOOT ) / 5, - 0.65, stone[ k % 2 ] ) ) ),
		paint( new THREE.CircleGeometry( IN + 0.05, 20, 0, pi ).translate( 0, SIDE, - 0.9 ), 0x120b10 ), box( IN * 2 + 0.1, SIDE + 0.32, 0.1, 0, SIDE / 2 - 0.15, - 0.95, 0x120b10 ), box( IN * 2 + 0.1, FOOT - 0.3, 1.1, 0, - 0.3 - ( FOOT - 0.3 ) / 2, - 0.7, 0xa8764a ) ] );
	const back = mergeGeometries( [ ...Array.from( { length: n }, ( _, k ) => paint( wedge( k / n * pi, ( k + 1 ) / n * pi, - 1, 0, IN, IN + wide - 0.12 ), 0xb9875a ) ), ...[ - 1, 1 ].map( ( s ) => box( wide - 0.12, SIDE + FOOT, 1, s * ( IN + wide / 2 - 0.06 ), ( SIDE - FOOT ) / 2, - 0.5, 0xb9875a ) ) ] );
	const meshes = [ face, back ].map( ( g ) => { const m = new THREE.InstancedMesh( g, mat, MAX ); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; parent.add( m ); return m; } );
	const q = new THREE.Vector3();
	return {
		/** list: [ x, y (the rails), z, the way it faces, how far its lining goes back ] */
		set( list ) { list.forEach( ( [ x, y, z, yaw, deep ], i ) => { meshes[ 0 ].setMatrixAt( i, M.makeRotationY( yaw ).setPosition( x, y, z ) ); meshes[ 1 ].setMatrixAt( i, M.makeRotationY( yaw ).scale( q.set( 1, 1, deep ) ).setPosition( x - sin( yaw ) * 1.2, y, z - cos( yaw ) * 1.2 ) ); } ); for ( const m of meshes ) { m.count = list.length; m.instanceMatrix.needsUpdate = true; } }
	};

}

/** the line round the land, and a train on it. Y: how high its rails (over the land's own 0) */
export function createRailway( parent ) {

	const Y = 4.4, V = 10, root = new THREE.Group(), wood = toon( { rim: 0.1, colorNode: attribute( 'color', 'vec3' ) } ); parent.add( root );
	const TRAIN = [ 'engine', 'coal', 'coach', 'coach', 'box', 'caboose' ], cars = TRAIN.map( ( k ) => { const m = car( k ); root.add( m ); return m; } ), steam = smoke( root, 1 );
	const way = new THREE.Mesh( new THREE.BufferGeometry(), wood ), ties = new THREE.InstancedMesh( box( 2.7, 0.2, 0.42, 0, - 0.12, 0, 0x7a4a2b ), wood, 900 );
	// (a trestle's leg pair, 1 m high, down from the rails: stretched to the ground)
	const lean = ( x ) => new THREE.BoxGeometry( 0.34, 1, 0.34 ).translate( 0, - 0.5, 0 ).applyMatrix4( new THREE.Matrix4().makeShear( 0, 0, x, 0, 0, 0 ) ).translate( - x * 0 - Math.sign( x ) * 0.9, 0, 0 );
	const bents = new THREE.InstancedMesh( mergeGeometries( [ paint( lean( - 0.16 ), 0x8a5a33 ), paint( lean( 0.16 ), 0x8a5a33 ), box( 2.4, 0.05, 0.26, 0, - 0.33, 0, 0x7a4a2b ), box( 2.7, 0.05, 0.26, 0, - 0.68, 0, 0x7a4a2b ) ] ), wood, 160 );
	const portals = createPortals( root, 16 );
	for ( const m of [ way, ties, bents ] ) { m.frustumCulled = false; root.add( m ); }
	let P = [], L = 1, tunnels = [];
	const at = ( s ) => { const u = ( ( s % L ) + L ) % L / L * P.length, i = floor( u ), a = P[ i % P.length ], b = P[ ( i + 1 ) % P.length ], t = u - i; return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ]; };
	const facing = ( s, d = 1 ) => { const a = at( s - d ), b = at( s + d ); return atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); };
	const api = {
		root, Y, at, get length() { return L; },
		get tunnels() { return tunnels; },
		/** in a tunnel there, so far along; deep: past the end of its lining */
		inside: ( s, by = 0 ) => { s = ( ( s % L ) + L ) % L; return tunnels.some( ( [ a, b, cell ] ) => [ s, s + L ].some( ( q ) => q > a + ( by ? cell + 9 : 0 ) && q < b - ( by ? cell + 9 : 0 ) ) ); },
		deep( s ) { return this.inside( s, 1 ); },
		/** how far from the line is x, z */
		off: ( x, z ) => { let d = Infinity; for ( const p of P ) d = min( d, hypot( p[ 0 ] - x, p[ 1 ] - z ) ); return d; },
		/** where it runs: round a valley made longer by `more` each way; land: as it was; free( x, z ): may a hill stand there? → the land as the line has it: cut away beside it, but for where it's under so much rock that it tunnels */
		lay( more, land, free, rx = 63, rz = 82 ) {

			const ring = []; for ( let k = 0; k < 2000; k ++ ) { const a = k / 2000 * PI * 2, c = cos( a ), s = sin( a ), e = 2 / 2.5, z = Math.sign( c ) * abs( c ) ** e * rz; ring.push( [ Math.sign( s ) * abs( s ) ** e * rx, z + Math.sign( c ) * more * min( 1, abs( z ) / 12 ) ] ); }
			const far = [ 0 ]; for ( let k = 1; k <= ring.length; k ++ ) { const a = ring[ k - 1 ], b = ring[ k % ring.length ]; far.push( far[ k - 1 ] + hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) ); }
			L = far.at( - 1 ); const n = Math.round( L / 1.5 ); P = []; for ( let i = 0, k = 0; i < n; i ++ ) { const d = i / n * L; while ( far[ k + 1 ] < d ) k ++; const t = ( d - far[ k ] ) / ( far[ k + 1 ] - far[ k ] || 1 ), a = ring[ k ], b = ring[ ( k + 1 ) % ring.length ]; P.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ] ); }
			// (the ground's drawn from points further apart further out: `cell` m; what's cut has to be wider by that)
			const cell = ( x, z ) => 4 + max( 0, hypot( x, z ) - 60 ) * 0.05, step1 = L / n, reach = 24;
			// (two hills of rock set over it, where the land's highest already and there's room)
			const hills = [], long = 46, w = Math.round( long / step1 ), spots = P.map( ( _, i ) => { let sum = 0; for ( let k = - 6; k <= w + 6; k ++ ) { const p = P[ ( i + k + n ) % n ]; if ( ! free( ...p ) ) return [ - 1, i ]; sum += min( 30, land( ...p ) ); } return [ sum, i ]; } ).filter( ( [ v ] ) => v >= 0 ).sort( ( a, b ) => b[ 0 ] - a[ 0 ] );
			for ( const [ , i ] of spots ) if ( hills.length < 2 && hills.every( ( o ) => { const d = abs( o - i ) % n; return min( d, n - d ) * step1 > 130; } ) ) hills.push( i );
			const nearest = ( x, z ) => { let d = reach ** 2, i = - 1; for ( let k = 0; k < n; k ++ ) { const q = ( P[ k ][ 0 ] - x ) ** 2 + ( P[ k ][ 1 ] - z ) ** 2; if ( q < d ) { d = q; i = k; } } return [ Math.sqrt( d ), i ]; };
			const ease = ( a, b, v ) => { const t = max( 0, min( 1, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };
			const raw = ( x, z, [ d, i ] = nearest( x, z ) ) => { const h = land( x, z ); if ( i < 0 ) return h; let top = 0; for ( const o of hills ) { const s = ( ( i - o + n + 12 ) % n - 12 ) * step1, k = ease( - 11, - 3, s ) * ( 1 - ease( long + 3, long + 11, s ) ) * ( 1 - ease( 10, reach, d ) ); top = max( top, k * ( Y + 13 + 3 * sin( x * 0.19 ) + 2.5 * cos( z * 0.23 ) ) ); } return max( h, top ); };
			const rock = P.map( ( [ x, z ], i ) => { const a = P[ ( i + 1 ) % n ], l = hypot( a[ 0 ] - x, a[ 1 ] - z ) || 1, u = ( a[ 1 ] - z ) / l * 4, w = - ( a[ 0 ] - x ) / l * 4; return min( raw( x, z ), raw( x + u, z + w ), raw( x - u, z - w ) ) > Y + 9; } );
			tunnels = []; const first = rock.indexOf( false );
			for ( let k = 0, from = - 1; k <= n; k ++ ) { const on = k < n && rock[ ( first + k ) % n ]; if ( on && from < 0 ) from = k; if ( ! on && from >= 0 ) { const a = ( first + from ) * step1, b = ( first + k - 1 ) * step1, c = cell( ...at( ( a + b ) / 2 ) ); if ( b - a > 2 * c + 24 ) tunnels.push( [ a, b, c ] ); from = - 1; } }
			return ( x, z ) => {

				const [ d, i ] = nearest( x, z ), h = raw( x, z, [ d, i ] ); if ( i < 0 || h < Y - 1.3 ) return h;
				const c = cell( x, z ), wide = 3 + c;
				let u = - 1; for ( const [ a, b ] of tunnels ) for ( const s of [ i * step1, i * step1 + L ] ) u = max( u, min( s - a, b - s ) );
				const k = ( 1 - ease( wide, wide + 8, d ) ) * ( 1 - ease( c, c + 5, u ) );
				return h + ( Y - 1.3 - h ) * k;

			};

		},
		/** and built, on that land */
		build( heightAt ) {

			const n = P.length;
			// the rails and the beam under them: three bars all the way round
			const pos = [], col = [], dark = new THREE.Color( 0x6a4028 ), steel = new THREE.Color( 0xd3d9e2 ), side = P.map( ( _, i ) => { const a = P[ ( i + n - 1 ) % n ], b = P[ ( i + 1 ) % n ], x = b[ 0 ] - a[ 0 ], z = b[ 1 ] - a[ 1 ], l = hypot( x, z ); return [ z / l, - x / l ]; } );
			const bar = ( u, w, y0, y1, c ) => { for ( let i = 0; i < n; i ++ ) { const q = ( k, o, y ) => [ P[ k % n ][ 0 ] + side[ k % n ][ 0 ] * o, y, P[ k % n ][ 1 ] + side[ k % n ][ 1 ] * o ], f = ( a, b, d, e ) => { pos.push( ...a, ...b, ...d, ...a, ...d, ...e ); for ( let j = 0; j < 6; j ++ ) col.push( c.r, c.g, c.b ); }, l = u - w / 2, r = u + w / 2; f( q( i, l, y1 ), q( i + 1, l, y1 ), q( i + 1, r, y1 ), q( i, r, y1 ) ); f( q( i, r, y1 ), q( i + 1, r, y1 ), q( i + 1, r, y0 ), q( i, r, y0 ) ); f( q( i, l, y0 ), q( i + 1, l, y0 ), q( i + 1, l, y1 ), q( i, l, y1 ) ); } };
			bar( - 0.8, 0.16, Y - 0.05, Y + 0.12, steel ); bar( 0.8, 0.16, Y - 0.05, Y + 0.12, steel ); bar( 0, 1.7, Y - 0.75, Y - 0.24, dark );
			way.geometry.dispose(); way.geometry = new THREE.BufferGeometry(); way.geometry.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); way.geometry.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) ); way.geometry.computeVertexNormals();
			const put = ( m, i, s, y, k = 1, yaw = facing( s ) ) => { const [ x, z ] = at( s ); m.setMatrixAt( i, M.makeRotationY( yaw ).scale( new THREE.Vector3( 1, k, 1 ) ).setPosition( x, y, z ) ); };
			const N = min( 900, floor( L / 1.05 ) ); for ( let i = 0; i < N; i ++ ) put( ties, i, i / N * L, Y ); ties.count = N;
			let b = 0; const B = min( 160, floor( L / 5 ) ); for ( let i = 0; i < B; i ++ ) { const s = i / B * L, h = Y - 0.7 - heightAt( ...at( s ) ); if ( h > 0.3 ) put( bents, b ++, s, Y - 0.7, h + 0.8 ); } bents.count = b;
			portals.set( tunnels.flatMap( ( [ a, b, c ] ) => [ [ a, 1 ], [ b, 0 ] ].map( ( [ s, way ] ) => { const [ x, z ] = at( s ); return [ x, Y, z, facing( s ) + ( way ? PI : 0 ), c + 9 ]; } ) ) );
			for ( const m of [ ties, bents ] ) m.instanceMatrix.needsUpdate = true;

		},
		update() {

			const T = U.time.value, s = T * V; let back = 0;
			cars.forEach( ( m, i ) => { const l = LONG[ TRAIN[ i ] ], q = s - back - l / 2; back += l + 0.7; const [ x, z ] = at( q ); m.position.set( x, Y + 0.1, z ); m.rotation.y = facing( q, l * 0.35 ); } );
			puff( steam, 0, T, ( age ) => { const q = s - 0.8 - age * V, [ x, z ] = at( q ); return [ x, api.inside( q ) ? - 99 : Y + 4.4, z ]; } ); // (none out of the hill over a tunnel)

		}
	};
	return api;

}

/** a stage's own trains and the lamps at its crossings: → { set( stage ), update( T ) } */
export function createTrainView( scene ) {

	const MAX = 8, root = new THREE.Group(); scene.add( root ); const portals = createPortals( root, MAX * 2 );
	const steam = smoke( root, 4 ), lamps = new THREE.InstancedMesh( new THREE.SphereGeometry( 0.27, 14, 10 ), new THREE.MeshBasicNodeMaterial(), MAX * 2 ), plates = new THREE.InstancedMesh( mergeGeometries( [ box( 1.5, 0.62, 0.12, 0, 0, 0, 0x2a2430 ), ...[ - 1, 1 ].map( ( k ) => paint( new THREE.BoxGeometry( 1.7, 0.24, 0.1 ).rotateZ( k * 0.6 ).translate( 0, 0.85, 0 ), 0xfff6ea ) ) ] ), models().mat, MAX );
	lamps.geometry.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( MAX * 6 ), 3 ) ); lamps.material.colorNode = attribute( 'tint', 'vec3' ); lamps.material.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
	for ( const m of [ lamps, plates ] ) { m.frustumCulled = false; root.add( m ); }
	let trains = [], crossings = []; const on = new THREE.Color( 0xff3020 ).multiplyScalar( 1.5 ), off = new THREE.Color( 0x4a1512 );
	return {
		set( stage ) {

			for ( const { cars } of trains ) for ( const c of cars ) root.remove( c.mesh );
			trains = stage.groups.filter( ( g ) => g.train ).map( ( g ) => ( { g, cars: g.train.map( ( [ kind, z ] ) => { const mesh = car( kind, true ); root.add( mesh ); return { mesh, z }; } ) } ) );
			crossings = stage.crossings; root.visible = trains.length > 0; steam.count = trains.length * EACH; lamps.count = crossings.length * 2; plates.count = crossings.length;
			crossings.forEach( ( { lamp: [ x, y, z ] }, i ) => { plates.setMatrixAt( i, M.makeTranslation( x, y, z ) ); for ( const k of [ 0, 1 ] ) lamps.setMatrixAt( i * 2 + k, M.makeTranslation( x + ( k ? 0.42 : - 0.42 ), y, z - 0.1 ) ); } );
			portals.set( crossings.flatMap( ( c ) => c.mouths.map( ( [ x, deep ] ) => [ x, c.y, c.z, x < c.x ? PI / 2 : - PI / 2, deep ] ) ) );
			plates.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;

		},
		update( T ) {

			if ( ! root.visible ) return;
			const tint = lamps.geometry.attributes.tint;
			crossings.forEach( ( c, i ) => { const lit = c.on( T ) ? floor( T * 2.6 ) % 2 : - 1; for ( const k of [ 0, 1 ] ) ( lit === k ? on : off ).toArray( tint.array, ( i * 2 + k ) * 3 ); } ); tint.needsUpdate = true;
			trains.forEach( ( { g, cars }, i ) => {

				const o = poseOf( g, T ), s = sin( g.yaw ), c = cos( g.yaw ); for ( const { mesh, z } of cars ) { mesh.position.set( o.x + s * z, o.y, o.z + c * z ); mesh.rotation.y = g.yaw; mesh.visible = ! g.gone( T ); }
				puff( steam, i, T, ( age ) => { const q = poseOf( g, T - age ), z = g.train[ 0 ][ 1 ] + 2.7; return [ q.x + s * z, g.gone( T - age ) || q.x + s * z < crossings[ i ].mouths[ 0 ][ 0 ] || q.x + s * z > crossings[ i ].mouths[ 1 ][ 0 ] ? - 99 : o.y + 4.4, q.z + c * z ]; } );

			} );

		}
	};

}
