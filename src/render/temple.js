// The jungle's lost temple: a stepped pyramid with a monkey's face over its door, totem poles by the track, ruins,
// vines, a waterfall into the river, torches, and parrots flying by. land.js builds the ground, the river and the trees, and asks here.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, color, max, mix, mrt, mx_noise_float, normalView, positionGeometry, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import { mulberry32 } from './noise.js';
import { U, toon } from './shade.js';

const { PI, hypot, min, abs, sin, cos, atan2 } = Math;
const STONE = 0x9aa184, PALE = 0xb9bd9c, DARK = 0x6f785e, MOSS = 0x5f9e38, HOLE = 0x18211a, GREENS = [ 0x3f8f34, 0x66ad3c, 0x2f7a38 ];

/** what stands there; part( geometry, colour, own ): land.js's. Faces and doors to +z */
export const templeKinds = ( { part, lump, lit } ) => {

	const box = ( w, h, d, x, y, z, c ) => part( new THREE.BoxGeometry( w, h, d ).translate( x, y, z ), c, 0 );
	const ball = ( r, x, y, z, c, sx = 1, sy = 1, sz = 1, n = 12 ) => part( new THREE.SphereGeometry( r, n, Math.round( n * 0.7 ) ).scale( sx, sy, sz ).translate( x, y, z ), c, 0 );
	const moss = ( r, x, y, z, s = 4 ) => part( lump( r, s, 1 ).scale( 1, 0.4, 1 ).translate( x, y, z ), GREENS[ s % 2 ], 0 );
	const all = ( parts, f ) => parts.map( ( g ) => f( g ) );
	// a vine hanging from ( x, y, z ), its leaves by turns either side
	const vine = ( x, y, z, long, k = 1, c = 0 ) => [
		part( new THREE.CylinderGeometry( 0.07 * k, 0.045 * k, long, 4, 1, true ).translate( x, y - long / 2, z ), 0x4c7a2c, 0 ),
		...Array.from( { length: Math.max( 2, Math.round( long / ( 0.85 * k ) ) ) }, ( _, i, n = Math.max( 2, Math.round( long / ( 0.85 * k ) ) ) ) => part( new THREE.OctahedronGeometry( 0.34 * k ).scale( 0.8, 1.25, 0.35 ).rotateZ( i % 2 ? 0.7 : - 0.7 ).rotateY( i * 1.3 ).translate( x + ( i % 2 ? 0.2 : - 0.2 ) * k, y - long * ( i + 0.7 ) / n, z + 0.05 ), GREENS[ ( i + c ) % 3 ], 0 ) )
	];
	// a monkey's face, 1 m to the brow
	const monkey = ( a, b, eyes = null ) => [
		ball( 1, 0, 0, 0, a, 1, 0.95, 0.7 ), ...[ - 1, 1 ].flatMap( ( s ) => [
			ball( 0.4, s * 1.03, 0.12, 0, a, 1, 1, 0.45 ), ball( 0.25, s * 1.06, 0.12, 0.12, b, 1, 1, 0.45 ), ball( 0.45, s * 0.32, 0.2, 0.42, b, 1, 1, 0.6 ),
			eyes ? lit( new THREE.SphereGeometry( 0.17, 10, 7 ).translate( s * 0.32, 0.2, 0.62 ) ) : ball( 0.14, s * 0.32, 0.2, 0.64, 0x1a1420, 1, 1.2, 0.6 ),
			part( new THREE.BoxGeometry( 0.52, 0.15, 0.3 ).rotateZ( s * 0.16 ).translate( s * 0.33, 0.5, 0.6 ), a, 0 ), ball( 0.055, s * 0.1, - 0.2, 0.92, 0x2a2018 )
		] ), ball( 0.56, 0, - 0.38, 0.45, b, 1.15, 0.76, 0.85 ), part( new THREE.TorusGeometry( 0.34, 0.045, 5, 12, PI * 0.8 ).rotateZ( PI * 1.1 ).translate( 0, - 0.3, 0.9 ), 0x2a2018, 0 )
	];
	const toucan = () => [ ball( 1, 0, 0, 0, 0x22283a, 1, 0.95, 0.8 ), ball( 0.72, 0, - 0.2, 0.32, 0xffd23f, 1, 0.9, 0.8 ), part( new THREE.ConeGeometry( 0.42, 1.9, 8 ).scale( 0.75, 1, 1.1 ).rotateX( PI / 2 + 0.22 ).translate( 0, - 0.08, 1.55 ), 0xff7a1f, 0 ), ball( 0.17, 0, - 0.3, 2.42, 0x22283a ),
		...[ - 1, 1 ].flatMap( ( s ) => [ ball( 0.27, s * 0.48, 0.32, 0.6, 0x35c4e8, 1, 1, 0.6 ), ball( 0.13, s * 0.5, 0.33, 0.75, 0x10131c ), part( new THREE.BoxGeometry( 1.7, 0.7, 0.22 ).rotateZ( s * 0.3 ).translate( s * 1.55, 0.15, - 0.1 ), 0x2f7fe8, 0 ), part( new THREE.BoxGeometry( 1.3, 0.3, 0.26 ).rotateZ( s * 0.3 ).translate( s * 1.5, - 0.12, - 0.08 ), 0xffd23f, 0 ) ] ) ];
	const frog = () => [ ball( 1, 0, - 0.1, 0, 0x35b050, 1.08, 0.8, 0.8 ), part( new THREE.TorusGeometry( 0.6, 0.08, 5, 14, PI * 0.8 ).rotateZ( PI * 1.1 ).translate( 0, 0.05, 0.66 ), 0x174a2a, 0 ), ball( 0.5, 0, - 0.55, 0.35, 0xf2e37a, 1.3, 0.5, 0.8 ),
		...[ - 1, 1 ].flatMap( ( s ) => [ ball( 0.36, s * 0.52, 0.62, 0.25, 0x35b050 ), ball( 0.25, s * 0.52, 0.66, 0.42, 0xfff2c0 ), ball( 0.13, s * 0.52, 0.67, 0.62, 0x140f18 ) ] ) ];
	const band = ( y, c ) => part( new THREE.CylinderGeometry( 1.3, 1.3, 0.34, 10 ).translate( 0, y, 0 ), c, 0 );
	const pole = ( faces ) => [ part( new THREE.CylinderGeometry( 1.05, 1.15, 10, 10 ).translate( 0, 4.8, 0 ), 0x7a4a2b, 0 ), part( new THREE.CylinderGeometry( 1.7, 2, 0.9, 8 ).translate( 0, 0.3, 0 ), STONE, 0 ), moss( 0.9, 1.3, 0.7, 0.6 ),
		...faces.flatMap( ( f, i ) => all( f, ( g ) => g.scale( 1.32, 1.32, 1.32 ).translate( 0, 2.2 + i * 2.9, 0.35 ) ) ), band( 0.85, 0xffc53d ), band( 3.65, 0x21b8a6 ), band( 6.55, 0xffc53d ), band( 9.5, 0xe8362f ),
		...[ - 0.9, - 0.45, 0, 0.45, 0.9 ].map( ( a, i ) => part( new THREE.ConeGeometry( 0.36, 1.9, 4 ).scale( 1, 1, 0.4 ).translate( 0, 1.25, 0 ).rotateZ( a ).translate( 0, 9.5, 0 ), [ 0xe8362f, 0xffc53d, 0x21b8a6 ][ i % 3 ], 0 ) ), ...vine( 1.2, 9.4, 0.3, 4.2, 0.8 ), ...vine( - 1.25, 6.5, - 0.2, 3.4, 0.8, 1 ) ];
	const drum = ( x, z, n, r = 0.8 ) => [ box( 2.3, 0.5, 2.3, x, 0.2, z, DARK ), ...Array.from( { length: n }, ( _, i ) => part( new THREE.CylinderGeometry( r, r * 1.04, 1.4, 10 ).rotateY( i ).translate( x + 0.06 * sin( i * 5 ), 1.1 + i * 1.42, z + 0.06 * cos( i * 7 ) ), i % 2 ? PALE : STONE, 0 ) ) ];

	return {
		temple: () => {

			const T = 5, H = 3.5, half = ( i ) => 15 - i * 2.35, out = [], r = mulberry32( 9 );
			for ( let i = 0; i < T; i ++ ) { // (steps, each with a lip, moss along it, and vines over)

				const w = half( i ), y = i * H; out.push( box( w * 2, H, w * 2, 0, y + H / 2 - 0.4, 0, i % 2 ? STONE : 0x8b9377 ), box( w * 2 + 0.7, 0.55, w * 2 + 0.7, 0, y + H - 0.45, 0, PALE ) );
				for ( let k = 0; k < 9; k ++ ) { const a = ( r() * 2 - 1 ) * w, s = k % 3 ? 1 : - 1, side = k % 2; if ( ! side && s > 0 && abs( a ) < 4.6 ) continue; out.push( moss( 0.9 + 0.9 * r(), side ? s * w : a, y + H - 0.1, side ? a : s * w, 2 + k ) ); if ( k % 3 ) out.push( ...vine( side ? s * ( w + 0.45 ) : a, y + H - 0.2, side ? a : s * ( w + 0.45 ), 2 + 1.6 * r(), 1.3, k ) ); }
				for ( const s of [ - 1, 1 ] ) for ( const x of [ 0.5, 0.78 ] ) out.push( box( 1.5, 1.4, 0.2, s * w * x + s * 1.2, y + H * 0.42, w + 0.03, DARK ) );

			}
			// (the stair up the front)
			const top = T * H - 0.4, n = 20, z0 = half( 0 ) + 5, z1 = half( T - 1 ) - 0.5;
			for ( let k = 0; k < n; k ++ ) { const h = ( k + 1 ) / n * top, z = z0 + ( z1 - z0 ) * k / n; out.push( box( 5.6, h, ( z0 - z1 ) / n + 0.02, 0, h / 2 - 0.2, z, k % 2 ? PALE : 0xa9ae8e ) ); for ( const s of [ - 1, 1 ] ) out.push( box( 0.9, h + 0.8, ( z0 - z1 ) / n + 0.02, s * 3.2, h / 2 - 0.2, z, STONE ) ); }
			// (the shrine, its door the way in under the face)
			out.push( box( 9.4, 7.6, 7.4, 0, top + 3.8, - 1.4, STONE ), box( 11, 0.9, 9, 0, top + 7.9, - 1.4, PALE ), box( 8.4, 1.5, 6.6, 0, top + 9, - 1.4, 0x8b9377 ), box( 6, 1.3, 4.4, 0, top + 10.3, - 1.4, PALE ), box( 3.6, 3.4, 0.3, 0, top + 1.6, 2.4, HOLE ), box( 0.7, 3.7, 0.8, - 2.1, top + 1.8, 2.5, PALE ), box( 0.7, 3.7, 0.8, 2.1, top + 1.8, 2.5, PALE ) );
			out.push( ...all( monkey( STONE, 0xd2d3b0, true ), ( g ) => g.scale( 3.5, 3.5, 3.1 ).translate( 0, top + 6.9, 2.3 ) ), ...[ - 1, 0, 1 ].map( ( k ) => part( new THREE.ConeGeometry( 0.9, 3.4, 4 ).translate( k * 1.9, top + 12.2 - abs( k ) * 0.5, - 1.4 ), k ? 0xe0a63a : 0xffc53d, 0 ) ) );
			for ( const [ x, l ] of [ [ - 4.9, 4.6 ], [ 5, 5.4 ], [ - 5.3, 3 ], [ 4.4, 2.6 ] ] ) out.push( ...vine( x, top + 7.6, 3.1, l, 1.4 ) );
			out.push( moss( 1.8, - 3.6, top + 8.5, 2, 5 ), moss( 1.5, 4, top + 8.5, 1.6, 8 ), moss( 1.6, 2, top + 11, - 2, 3 ) );
			return out;

		},
		totem: () => pole( [ frog(), toucan(), monkey( 0xa8582c, 0xf6d9a0 ) ] ),
		totem2: () => pole( [ monkey( 0x2f7fe8, 0xffe3ab ), frog(), toucan() ] ),
		column: () => [ ...drum( 0, 0, 4 ), moss( 0.9, 0.2, 6.2, 0, 6 ), ...vine( 0.75, 6, 0.4, 3.6 ), ...vine( - 0.7, 5.9, 0.5, 2.4, 1, 1 ) ],
		stump: () => [ ...drum( 0, 0, 2 ), moss( 0.8, 0, 3.4, 0, 3 ), part( new THREE.CylinderGeometry( 0.8, 0.8, 2.9, 10 ).rotateZ( PI / 2 ).rotateY( 0.5 ).translate( 2.9, 0.55, 0.8 ), PALE, 0 ), moss( 0.7, 2.9, 1.3, 0.8, 5 ) ],
		ruin: () => [ ...drum( - 3.4, 0, 4, 1 ), ...drum( 3.4, 0, 4, 1 ), box( 5.6, 1.3, 2.2, - 1.9, 7.2, 0, PALE ), part( new THREE.BoxGeometry( 2.6, 1.3, 2.2 ).rotateZ( - 0.24 ).translate( 3.1, 7.1, 0 ), STONE, 0 ), box( 1.8, 1, 1.6, 0.6, 0.4, 2.4, STONE ), moss( 1.3, - 3, 7.9, 0, 7 ), moss( 1, 3, 7.8, 0.2, 4 ), ...[ [ - 4, 3.4 ], [ - 2.4, 2.4 ], [ - 1.1, 3.6 ], [ 0.4, 2 ], [ 3.2, 3 ] ].flatMap( ( [ x, l ], i ) => vine( x, 6.7, i % 2 ? 1.15 : - 1.15, l, 1.1, i ) ) ],
		head: () => [ ...all( monkey( STONE, 0xc3c7a4 ), ( g ) => g.scale( 3, 3, 3 ).rotateZ( 0.42 ).rotateX( - 0.3 ).translate( 0, 1.7, 0 ) ), moss( 1.8, - 0.9, 4.3, - 0.3, 6 ), moss( 1.3, 1.6, 0.4, 1.7, 9 ), ...vine( - 1.6, 4.2, 1.5, 2.8, 1.2 ), ...vine( - 0.2, 4.5, 1.7, 1.6, 1.2, 2 ) ],
		// (rocks the water comes over: +z)
		cliff: () => [ [ 0, 5, - 4, 8, 21 ], [ - 7.5, 3, - 2, 6, 4 ], [ 7.5, 3, - 2, 6, 6 ], [ - 5, 10, - 4, 5.6, 13 ], [ 5.2, 10, - 4, 5.6, 15 ], [ 0, 11.5, - 7, 5, 17 ], [ - 11.5, 0.5, 0, 4, 8 ], [ 11.5, 0.5, 0, 4, 9 ] ].map( ( [ x, y, z, R, s ], k ) => part( lump( R, s, 1 ).scale( 1, 1, 0.8 ).translate( x, y, z ), k % 2 ? 0x7d8768 : 0x6a7459, 0 ) )
			.concat( [ [ - 5, 15.6, - 4, 4 ], [ 5.2, 15.6, - 4, 5 ], [ - 9, 8.4, - 1.6, 6 ], [ 9, 8.4, - 1.6, 7 ], [ - 11.5, 4.2, 0, 3 ], [ 11.5, 4.2, 0, 2 ] ].map( ( [ x, y, z, s ] ) => moss( 3.4, x, y, z, s ) ), [ [ - 3.6, 13.4, 5 ], [ - 5.4, 13, 6.5 ], [ 3.8, 13.4, 4.4 ], [ 5.8, 12.8, 6 ], [ - 8.6, 7.4, 4 ], [ 8.8, 7.4, 4.5 ] ].flatMap( ( [ x, y, l ], i ) => vine( x, y, 2.6 - abs( x ) * 0.02, l, 1.5, i ) ), [ [ - 3.4, 1.6, 2 ], [ 3.3, 1.4, 3 ], [ 0.4, 1, 5 ] ].map( ( [ x, R, s ] ) => part( lump( R, s, 1 ).scale( 1, 0.6, 1 ).translate( x, 0, 6.2 ), 0x7d8768, 0 ) ) ),
		torch: () => [ part( new THREE.CylinderGeometry( 0.16, 0.24, 4, 6 ).translate( 0, 1.9, 0 ), 0x5f3d22, 0 ), part( new THREE.CylinderGeometry( 0.62, 0.3, 0.7, 8 ).translate( 0, 4.1, 0 ), DARK, 0 ), part( new THREE.TorusGeometry( 0.6, 0.09, 5, 10 ).rotateX( PI / 2 ).translate( 0, 4.42, 0 ), 0xffc53d, 0 ) ],
		// (big bright flowers in a bush of leaves)
		blossom: () => [ ...[ 0, 1.26, 2.5, 3.8, 5 ].map( ( a, i ) => part( new THREE.ConeGeometry( 0.5, 2, 4 ).scale( 1, 1, 0.25 ).translate( 0, 0.9, 0 ).rotateX( 1.05 ).rotateY( a ), GREENS[ i % 3 ], 0 ) ), ...[ [ 0, 1.9, 0, 0.3, 0.2 ], [ 0.85, 1.35, 0.4, 0.5, 1.5 ], [ - 0.7, 1.2, 0.55, 0.6, - 0.9 ] ].flatMap( ( [ x, y, z, tip, a ] ) => [ part( new THREE.CylinderGeometry( 0.05, 0.07, y, 4 ).translate( x, y / 2, z ), 0x3f8f34, 0 ), ...all( [ ...[ 0, 1, 2, 3, 4 ].map( ( k ) => part( new THREE.SphereGeometry( 0.34, 7, 5 ).scale( 0.75, 0.22, 1.2 ).rotateX( - 0.35 ).translate( 0, 0.1, 0.42 ).rotateY( k * PI * 0.4 ), 0xffffff, 1 ) ), part( new THREE.ConeGeometry( 0.09, 0.6, 5 ).translate( 0, 0.35, 0 ), 0xffd23f, 0 ) ], ( g ) => g.rotateX( tip ).rotateY( a ).translate( x, y, z ) ) ] ) ],
		hung: ( crown ) => [ ...crown, ...[ [ 3.4, 9.9, 1.6, 5 ], [ - 1.6, 9.7, 3.3, 6.2 ], [ - 3.3, 8.7, - 2.4, 4 ], [ 1.2, 9.5, - 3.4, 5.4 ], [ 4.2, 8.3, 1.2, 3.6 ] ].flatMap( ( [ x, y, z, l ], i ) => vine( x, y, z, l, 1.35, i ) ) ],
		vine
	};

};

const RIVER_OFF = 9.5; // m from the middle of the river to the waterfall's rocks: its water comes down 5 m before them

/** off( x, z ): how far from there to anything of the stage's, seen from above; about the stage's middle */
export const offTrack = ( stage ) => {

	const b = stage?.box ?? { x0: - 5, x1: 5, z0: - 30, z1: 30 }, cx = ( b.x0 + b.x1 ) / 2, cz = ( b.z0 + b.z1 ) / 2, cells = new Set();
	for ( const g of stage?.groups ?? [] ) { const far = g.move ? 6 : 0; for ( let i = 0; i < g.pos.length; i += 9 ) { const X = [ 0, 3, 6 ].map( ( k ) => g.pos[ i + k ] + g.x - cx ), Z = [ 2, 5, 8 ].map( ( k ) => g.pos[ i + k ] + g.z - cz ); for ( let x = Math.floor( ( min( ...X ) - far ) / 2 ); x <= ( Math.max( ...X ) + far ) / 2; x ++ ) for ( let z = Math.floor( ( min( ...Z ) - far ) / 2 ); z <= ( Math.max( ...Z ) + far ) / 2; z ++ ) cells.add( x * 4096 + z ); } }
	const track = [ ...cells ].map( ( k ) => { const x = Math.round( k / 4096 ); return [ x * 2 + 1, ( k - x * 4096 ) * 2 + 1 ]; } );
	return ( x, z ) => track.reduce( ( d, c ) => min( d, hypot( c[ 0 ] - x, c[ 1 ] - z ) ), 1e9 ) - 1.4;

};

export function createTemple( root, { part, bend, toWater } ) {

	const group = new THREE.Group(); group.visible = false; root.add( group );
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 ), cc = new THREE.Color(), e = new THREE.Euler();
	const still = ( m ) => { m.frustumCulled = false; group.add( m ); return m; };

	// ---- the water over the cliff
	const sheet = ( w, h, y, z ) => { const g = new THREE.PlaneGeometry( w, 1, 6, 10 ), p = g.attributes.position; for ( let i = 0; i < p.count; i ++ ) { const t = 0.5 - p.getY( i ); p.setXYZ( i, p.getX( i ) * ( 1 + 0.35 * t ), y - h * t ** 1.6, z + 3.2 * Math.sqrt( t ) ); } g.computeVertexNormals(); return g; };
	const streak = mx_noise_float( vec3( uv().x.mul( 8 ), uv().y.mul( 4 ).add( U.time.mul( 1.6 ) ), positionGeometry.y.mul( 0.05 ) ) );
	const falls = still( new THREE.Mesh( sheet( 5.4, 14.6, 14.4, 2.2 ), toon( { rim: 0, side: THREE.DoubleSide, colorNode: mix( mix( color( 0x2fb8b0 ), color( 0x9fe9df ), smoothstep( - 0.1, 0, streak ) ), color( 0xffffff ), max( smoothstep( 0.2, 0.26, streak ), smoothstep( 0.1, 0.04, uv().y ) ) ) } ) ) );

	// ---- flames
	const TORCHES = 12, fire = new THREE.MeshBasicNodeMaterial(), flames = still( new THREE.InstancedMesh( mergeGeometries( [ part( new THREE.SphereGeometry( 0.5, 8, 6 ).translate( 0, 0.4, 0 ), 0xff7a1f, 0 ), part( new THREE.ConeGeometry( 0.44, 1.5, 8 ).translate( 0, 1.3, 0 ), 0xff7a1f, 0 ), part( new THREE.ConeGeometry( 0.56, 0.9, 8, 1, true ).translate( 0, 0.85, 0 ), 0xffd23f, 0 ) ] ), fire, TORCHES ) ), lights = [];
	fire.colorNode = attribute( 'color', 'vec3' ).mul( 1.1 ); fire.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );

	// ---- parrots: round the track in a loose flock
	const BIRDS = 7, feathers = toon( { rim: 0.3, colorNode: mix( attribute( 'color', 'vec3' ), attribute( 'tint', 'vec3' ), attribute( 'own', 'float' ) ) } );
	const bodies = still( new THREE.InstancedMesh( mergeGeometries( [
		part( new THREE.SphereGeometry( 0.5, 10, 8 ).scale( 0.8, 0.8, 1.7 ), 0xffffff, 1 ), part( new THREE.SphereGeometry( 0.4, 10, 8 ).translate( 0, 0.24, 0.92 ), 0xffffff, 1 ), part( new THREE.ConeGeometry( 0.2, 0.5, 6 ).rotateX( PI / 2 + 0.5 ).translate( 0, 0.14, 1.38 ), 0x2a2430, 0 ), part( new THREE.BoxGeometry( 0.4, 0.07, 1.7 ).translate( 0, 0.02, - 1.5 ), 0x2f7fe8, 0 ), ...[ - 1, 1 ].map( ( s ) => part( new THREE.SphereGeometry( 0.13, 6, 5 ).translate( s * 0.3, 0.34, 1.08 ), 0xffffff, 0 ) )
	] ), feathers, BIRDS ) ), wings = still( new THREE.InstancedMesh( mergeGeometries( [ part( new THREE.BoxGeometry( 0.9, 0.09, 0.95 ).translate( 0.6, 0, 0 ), 0xffffff, 1 ), part( new THREE.BoxGeometry( 0.7, 0.08, 0.72 ).translate( 1.35, 0, 0 ), 0xffd23f, 0 ), part( new THREE.BoxGeometry( 0.65, 0.07, 0.5 ).translate( 1.95, 0, 0 ), 0x2f7fe8, 0 ) ] ), feathers, BIRDS * 2 ) );
	for ( const [ m, k ] of [ [ bodies, 1 ], [ wings, 2 ] ] ) { const a = new Float32Array( BIRDS * k * 3 ); for ( let i = 0; i < BIRDS * k; i ++ ) cc.set( [ 0xe8362f, 0x2fb84a, 0xffb52e, 0x2f9fe8 ][ Math.floor( i / k ) % 4 ] ).toArray( a, i * 3 ); m.geometry.setAttribute( 'tint', new THREE.InstancedBufferAttribute( a, 3 ) ); }
	const loop = { x: 40, z: 60, y: 30 }, body = new THREE.Matrix4(), way = ( t, o ) => { const a = t * 0.17; return o.set( sin( a ) * loop.x, loop.y + 3 * sin( a * 3 ), cos( a ) * loop.z ); }, p0 = new THREE.Vector3(), p1 = new THREE.Vector3();

	// ---- vines slung from tree to tree: 1 m long, 1 m deep
	const SLUNG = 46, slung = still( new THREE.InstancedMesh( ( () => {

		const at = ( t ) => new THREE.Vector3( t - 0.5, 4 * t * ( t - 1 ), 0 ), bits = [];
		for ( let i = 0; i < 10; i ++ ) { const a = at( i / 10 ), b = at( ( i + 1 ) / 10 ); bits.push( part( new THREE.PlaneGeometry( 1, 1 ), 0x4c7a2c, 0 ) ); const p = bits.at( - 1 ).attributes.position, w = 0.045; for ( let k = 0; k < p.count; k ++ ) { const c = p.getX( k ) < 0 ? a : b; p.setXYZ( k, c.x, c.y + ( p.getY( k ) < 0 ? - w : w ), 0 ); } if ( i ) bits.push( part( new THREE.OctahedronGeometry( 1 ).scale( 0.035, 0.24, 0.3 ).translate( a.x, a.y - 0.16, i % 2 ? 0.1 : - 0.1 ), GREENS[ i % 3 ], 0 ) ); }
		return mergeGeometries( bits );

	} )(), toon( { rim: 0.2, side: THREE.DoubleSide, colorNode: attribute( 'color', 'vec3' ) } ), SLUNG ) );

	let P = null;
	const api = {
		get foot() { const [ x, z, a ] = P.cliff; return { x: x + 5.4 * sin( a ), z: z + 5.4 * cos( a ) }; },
		/** where it all goes, for this stage (about its middle): the temple ahead, past the track, the waterfall where the river's far bank faces whoever comes, totems beside the track. A key: what's laid out differently has another */
		plan( stage ) {

			const b = stage?.box ?? { x0: - 5, x1: 5, y0: 0, y1: 4, z0: - 30, z1: 30 }, cx = ( b.x0 + b.x1 ) / 2, cz = ( b.z0 + b.z1 ) / 2, half = ( b.z1 - b.z0 ) / 2;
			const off = offTrack( stage );
			const start = stage?.start ? [ stage.start.x - cx, stage.start.z - cz ] : [ 0, - half ], dir = cos( stage?.start?.yaw ?? 0 ) < 0 ? - 1 : 1; // (dir: the way they face to begin with)
			const aside = ( x, z ) => atan2( x - start[ 0 ], ( z - start[ 1 ] ) * dir );
			let best = - 1e9, temple = null, cliff = null;
			for ( let z = half + 30; z <= half + 90; z += 5 ) for ( let x = - 75; x <= 75; x += 5 ) {

				if ( toWater( x, z * dir ) < 33 || off( x, z * dir ) < 31 ) continue;
				const s = - z - 90 * abs( abs( aside( x, z * dir ) ) - 0.2 ); if ( s > best ) { best = s; temple = [ x, z * dir ]; }

			}
			best = - 1e9;
			for ( let d = half - 5; d <= half + 110; d += 3 ) for ( const s of [ - 1, 1 ] ) {

				const z = d * dir, k = 0.912 * cos( z * 0.024 + 1.92 ), l = hypot( 1, k ), nx = s / l, nz = - s * k / l, x = bend( z ) + nx * RIVER_OFF, Z = z + nz * RIVER_OFF, D = hypot( start[ 0 ] - x, start[ 1 ] - Z );
				if ( toWater( x, Z ) < 8 || off( x, Z ) < 16 || temple && hypot( x - temple[ 0 ], Z - temple[ 1 ] ) < 42 ) continue;
				const score = ( - nx * ( start[ 0 ] - x ) - nz * ( start[ 1 ] - Z ) ) / D * 1.2 - abs( aside( x, Z ) ) - D * 0.006 - ( temple && abs( aside( x, Z ) - aside( ...temple ) ) < 0.3 ? 0.6 : 0 );
				if ( score > best ) { best = score; cliff = [ x, Z, atan2( - nx, - nz ) ]; }

			}
			const taken = ( x, z, r ) => temple && hypot( x - temple[ 0 ], z - temple[ 1 ] ) < 28 + r || cliff && hypot( x - cliff[ 0 ], z - cliff[ 1 ] ) < 15 + r, totems = [];
			for ( let i = 0; i < 7; i ++ ) for ( let x = 6; x < 60; x ++ ) { const X = x * ( i % 2 ? 1 : - 1 ), z = ( - half + 14 + i * ( 2 * half + 4 ) / 7 ) * dir; if ( off( X, z ) < 5.5 || toWater( X, z ) < 11 || taken( X, z, 4 ) ) continue; if ( x < 45 ) totems.push( [ X, z ] ); break; }
			P = { temple, cliff, totems, off, taken, dir, half, start };
			Object.assign( loop, { x: ( b.x1 - b.x0 ) / 2 + 26, z: half + 22, y: 11 + b.y1 - b.y0 + 9 } );
			return JSON.stringify( [ temple, cliff, totems, loop ] );

		},
		/** the ground made level under the temple */
		level( heightAt ) { const t = P.temple; if ( ! t ) return heightAt; const y = heightAt( ...t ); return ( x, z ) => { const d = hypot( x - t[ 0 ], z - t[ 1 ] ), k = min( 1, Math.max( 0, ( d - 27 ) / 18 ) ); return k >= 1 ? heightAt( x, z ) : y + ( heightAt( x, z ) - y ) * k * k * ( 3 - 2 * k ); }; },
		furnish( { set, put, ground, level } ) {

			const { temple: t, cliff, totems, off, taken, dir, start } = P, r = mulberry32( 61 ), free = ( x, z, w ) => off( x, z ) > w && toWater( x, z ) > 9 + w && ! taken( x, z, w ) && ! put.some( ( o ) => hypot( x - o[ 0 ], z - o[ 1 ] ) < w + o[ 2 ] );
			lights.length = 0;
			const torch = ( x, z ) => { const y = ground( x, z ) - 0.1; set( 'torch', x, z, 0, 1, y ); lights.push( [ x, y + 4.35, z ] ); };
			if ( t ) { // (its avenue: columns either side, some fallen, an arch at the end)

				const yaw = atan2( start[ 0 ] - t[ 0 ], start[ 1 ] - t[ 1 ] ), s = sin( yaw ), c = cos( yaw ), at = ( x, z ) => [ t[ 0 ] + c * x + s * z, t[ 1 ] - s * x + c * z ];
				set( 'temple', ...t, yaw, 1.25, ground( ...t ) - 0.2 );
				for ( const x of [ - 5.4, 5.4 ] ) { torch( ...at( x, 26 ) ); for ( const [ z, k ] of [ [ 31, 'column' ], [ 36, x < 0 ? 'stump' : 'column' ], [ 41, x < 0 ? 'column' : 'stump' ] ] ) { const p = at( x * 1.15, z ); if ( off( ...p ) > 4 && toWater( ...p ) > 10 ) set( k, ...p, yaw + r() - 0.5, 0.9 + 0.2 * r() ); } }
				const p = at( 0, 47 ); if ( off( ...p ) > 7 && toWater( ...p ) > 11 ) set( 'ruin', ...p, yaw, 1.15 );
				for ( let z = 26; z < 62; z += 6 ) put.push( [ ...at( 0, z ), 7.5 ] ); // (nothing in the way of the sight of it)

			}
			falls.visible = !! cliff;
			if ( cliff ) { set( 'cliff', cliff[ 0 ], cliff[ 1 ], cliff[ 2 ], 1, level - 0.6 ); falls.position.set( cliff[ 0 ], level - 0.3, cliff[ 1 ] ); falls.rotation.y = cliff[ 2 ]; put.push( [ cliff[ 0 ] + 20 * sin( cliff[ 2 ] ), cliff[ 1 ] + 20 * cos( cliff[ 2 ] ), 10 ] ); }
			totems.forEach( ( [ x, z ], i ) => { set( i % 2 ? 'totem2' : 'totem', x, z, atan2( - x, - 40 * dir ), 1.25 + 0.2 * r() ); put.push( [ x, z, 6.5 ] ); if ( i % 2 === 0 ) { const X = x + Math.sign( x ) * 1, Z = z - 4.6 * dir; if ( off( X, Z ) > 2.5 && toWater( X, Z ) > 10 ) torch( X, Z ); } } );
			for ( const [ kind, n, w ] of [ [ 'head', 2, 4.5 ], [ 'ruin', 2, 6 ], [ 'stump', 4, 3.5 ], [ 'column', 4, 2.5 ] ] ) for ( let i = 0, k = 0; i < 300 && k < n; i ++ ) { const x = ( r() - 0.5 ) * 100, z = ( r() - 0.4 ) * dir * ( 2 * P.half + 50 ); if ( ! free( x, z, w + 1 ) ) continue; set( kind, x, z, atan2( - x, - 45 * dir ) + 0.6 * ( r() - 0.5 ), 0.9 + 0.3 * r() ); k ++; }
			lights.length = min( lights.length, TORCHES ); flames.count = lights.length;

		},
		/** vines between tall trees that stand the right way apart; trees: [ [ x, z, big, y ] ] */
		sling( trees ) {

			const near = trees.filter( ( o ) => hypot( o[ 0 ], o[ 1 ] ) < 130 ), used = new Map(); let n = 0;
			for ( let i = 0; i < near.length && n < SLUNG; i ++ ) for ( let j = i + 1; j < near.length && n < SLUNG; j ++ ) {

				const a = near[ i ], b = near[ j ], d = hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ); if ( d < 7 || d > 17 || ( used.get( i ) ?? 0 ) > 1 || ( used.get( j ) ?? 0 ) > 1 ) continue;
				const mx = ( a[ 0 ] + b[ 0 ] ) / 2, mz = ( a[ 1 ] + b[ 1 ] ) / 2; if ( P.off( mx, mz ) < d / 2 + 2 || P.off( a[ 0 ], a[ 1 ] ) < 3 || P.taken( mx, mz, 3 ) ) continue;
				const ya = a[ 3 ] + 8.2 * a[ 2 ], yb = b[ 3 ] + 8.2 * b[ 2 ], tilt = atan2( yb - ya, d );
				slung.setMatrixAt( n ++, m4.compose( v.set( mx, ( ya + yb ) / 2, mz ), q.setFromEuler( e.set( 0, atan2( - ( b[ 1 ] - a[ 1 ] ), b[ 0 ] - a[ 0 ] ), tilt, 'YXZ' ) ), s3.set( hypot( d, yb - ya ), 1.6 + d * 0.13, 2 ) ) );
				used.set( i, ( used.get( i ) ?? 0 ) + 1 ); used.set( j, ( used.get( j ) ?? 0 ) + 1 );

			}
			slung.count = n; slung.instanceMatrix.needsUpdate = true;

		},
		show( on ) { group.visible = on; },
		update() {

			if ( ! group.visible ) return;
			const t = U.time.value;
			lights.forEach( ( [ x, y, z ], i ) => { const k = 1 + 0.13 * sin( t * 11 + i * 2 ) + 0.08 * sin( t * 23 + i * 5 ); flames.setMatrixAt( i, m4.compose( v.set( x, y, z ), q.setFromEuler( e.set( 0.12 * sin( t * 7 + i ), t * 2 + i, 0.12 * sin( t * 9 + i * 3 ), 'XYZ' ) ), s3.set( 1, k * 1.15, 1 ) ) ); } );
			flames.instanceMatrix.needsUpdate = true;
			for ( let i = 0; i < BIRDS; i ++ ) {

				const lag = t - ( i + 1 >> 1 ) * 0.42, s = i % 2 ? 1 : - 1, w = ( i + 1 >> 1 ) * 2.6 * s; way( lag, p0 ); way( lag + 0.1, p1 ).sub( p0 );
				const yaw = atan2( p1.x, p1.z ), beat = sin( t * 9 + i * 1.7 ) * 0.75;
				p0.x += cos( yaw ) * w; p0.z -= sin( yaw ) * w; p0.y += 0.7 * sin( t * 1.3 + i * 2 ) - beat * 0.2;
				body.compose( p0, q.setFromEuler( e.set( - atan2( p1.y, hypot( p1.x, p1.z ) ), yaw, - 0.2, 'YXZ' ) ), s3.setScalar( 1.25 ) ); bodies.setMatrixAt( i, body );
				for ( const k of [ 0, 1 ] ) wings.setMatrixAt( i * 2 + k, m4.compose( v.set( k ? 0.25 : - 0.25, 0.2, 0.1 ), q.setFromEuler( e.set( 0, k ? 0 : PI, beat, 'YXZ' ) ), s3.setScalar( 1 ) ).premultiply( body ) );

			}
			bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;

		}
	};
	return api;

}
