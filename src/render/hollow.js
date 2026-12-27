// Mushroom Hollow by night: what glows there, the light it throws on the ground, fireflies, spores, mist, and what's set
// down by hand. land.js builds the ground and the rest, and asks here.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, cameraPosition, cameraWorldMatrix, modelWorldMatrix, float, mix, mrt, mx_noise_float, normalView, positionGeometry, positionWorld, sin, cos, smoothstep, texture, uniform, uv, vec2, vec3, vec4, color, max } from 'three/tsl';
import { mulberry32 } from './noise.js';
import { U, toon } from './shade.js';

const { PI, hypot, min, abs, floor } = Math;

/** what stands there; part( geometry, colour, own ): land.js's (own k, black: k times the instance's own colour, so over 1 it glows) */
export const hollowKinds = ( { part, lump, lit } ) => {

	const box = ( w, h, d, x, y, z, c ) => part( new THREE.BoxGeometry( w, h, d ).translate( x, y, z ), c, 0 ), ball = ( r, x, y, z, c, own = 0, sx = 1, sy = 1, sz = 1 ) => part( new THREE.SphereGeometry( r, 12, 8 ).scale( sx, sy, sz ).translate( x, y, z ), c, own );
	const cap = ( R, y, tall = 0.72, n = 24 ) => part( new THREE.SphereGeometry( R, n, 9, 0, PI * 2, 0, PI / 2 ).scale( 1, tall, 1 ).translate( 0, y, 0 ), 0x000000, 1.1 );
	const spots = ( R, y, tall, list, k = 0xffffff ) => list.map( ( [ a, t, r ] ) => part( new THREE.SphereGeometry( r, 9, 5 ).scale( 1, 0.3, 1 ).rotateX( t ).rotateY( a ).translate( Math.sin( a ) * Math.sin( t ) * R, y + Math.cos( t ) * R * tall, Math.cos( a ) * Math.sin( t ) * R ), k, 0 ) );
	return {
		// (tall as a tower: gills lit from inside, a frill round its stalk)
		giant: () => [ part( new THREE.CylinderGeometry( 1.5, 3.1, 25, 14, 4 ).translate( 0, 11.5, 0 ), 0xb9a8c8, 0 ), part( new THREE.ConeGeometry( 3.4, 2, 16, 1, true ).translate( 0, 19, 0 ), 0xe9dcf0, 0 ), cap( 11, 23, 0.62, 30 ),
			...Array.from( { length: 30 }, ( _, k ) => part( new THREE.BoxGeometry( 0.34, 1.5, 9 ).translate( 0, 22.5, 6 ).rotateY( k * PI / 15 ), 0x000000, k % 2 ? 1.5 : 2.3 ) ), part( new THREE.ConeGeometry( 10.9, 2, 30, 1, true ).rotateX( PI ).translate( 0, 22.3, 0 ), 0x000000, 0.9 ),
			...spots( 11, 23, 0.62, [ [ 0.3, 0.25, 2.1 ], ...[ 0, 1, 2, 3, 4 ].map( ( i ) => [ i * 1.257 + 0.4, 0.8, 1.6 ] ), ...[ 0, 1, 2, 3, 4, 5, 6 ].map( ( i ) => [ i * 0.898, 1.25, 1.1 ] ) ], 0xe6f6ff ) ],
		// (an old tree, its crown out of sight; shelves of fungus up it)
		trunk: () => [ part( new THREE.CylinderGeometry( 3.4, 5.2, 70, 12, 6 ).translate( 0, 33, 0 ), 0x2c2a3c, 0 ), ...[ 0, 1, 2, 3, 4, 5 ].map( ( k ) => part( new THREE.ConeGeometry( 2.6, 13, 6 ).rotateX( 0.42 ).translate( 0, 4, 5 ).rotateY( k * 1.047 + 0.3 ), 0x29283a, 0 ) ), ...[ [ 16, 0, 66, 0, 3 ], [ 12, 9, 60, 3, 5 ], [ 12, - 8, 61, - 5, 9 ] ].map( ( [ r, x, y, z, s ] ) => part( lump( r, s ).scale( 1, 0.5, 1 ).translate( x, y, z ), 0x163c40, 0 ) ),
			...Array.from( { length: 9 }, ( _, k ) => { const a = k * 1.9; return part( new THREE.CylinderGeometry( 2, 1.5, 0.5, 12 ).translate( 0, 9 + k * 3.4, 4.3 ).rotateY( a ), 0x000000, 1.7 ); } ) ],
		// (somebody lives in it; its door to +z)
		house: () => [ part( new THREE.CylinderGeometry( 1.7, 2.3, 4.2, 16 ).translate( 0, 1.8, 0 ), 0xf0dfc4, 0 ), cap( 3.7, 3.7, 0.8 ), part( new THREE.ConeGeometry( 3.7, 0.8, 24, 1, true ).rotateX( PI ).translate( 0, 3.3, 0 ), 0x000000, 1.5 ), ...spots( 3.7, 3.7, 0.8, [ [ 0.2, 0.2, 0.8 ], ...[ 0, 1, 2, 3, 4 ].map( ( i ) => [ i * 1.257 + 0.5, 0.95, 0.62 ] ) ], 0xfff4e0 ),
			part( new THREE.CylinderGeometry( 0.72, 0.72, 0.3, 14 ).rotateX( PI / 2 ).translate( 0, 1.55, 2 ), 0x6a3f2a, 0 ), box( 1.44, 1.7, 0.3, 0, 0.75, 2.05, 0x6a3f2a ), ball( 0.09, 0.45, 1, 2.26, 0xffd76a ), lit( new THREE.CircleGeometry( 0.26, 12 ).translate( 0, 1.75, 2.24 ) ),
			...[ - 1, 1 ].flatMap( ( s ) => [ lit( new THREE.CylinderGeometry( 0.42, 0.42, 0.2, 14 ).rotateX( PI / 2 ).translate( 0, 2.3, 1.92 ).rotateY( s * 0.85 ) ), part( new THREE.TorusGeometry( 0.45, 0.09, 6, 16 ).translate( 0, 2.3, 2.02 ).rotateY( s * 0.85 ), 0x6a3f2a, 0 ) ] ), box( 0.6, 1.7, 0.6, 1.7, 6.2, - 0.6, 0x9a7a6a ), box( 0.8, 0.24, 0.8, 1.7, 7, - 0.6, 0x6a5048 ),
			...[ 0, 1, 2 ].map( ( k ) => part( new THREE.CylinderGeometry( 0.62 - k * 0.05, 0.7, 0.16, 9 ).translate( k % 2 ? 0.25 : - 0.15, 0.1, 3 + k * 1.3 ), 0x8e8aa0, 0 ) ) ],
		lantern: () => [ part( new THREE.CylinderGeometry( 0.09, 0.14, 3.4, 6 ).translate( 0, 1.6, 0 ), 0x4a3a44, 0 ), part( new THREE.TorusGeometry( 0.5, 0.07, 6, 12, PI ).translate( 0.5, 3.25, 0 ), 0x4a3a44, 0 ), lit( new THREE.SphereGeometry( 0.34, 10, 8 ).scale( 1, 1.2, 1 ).translate( 1, 2.65, 0 ) ), part( new THREE.ConeGeometry( 0.44, 0.34, 8 ).translate( 1, 3.15, 0 ), 0x4a3a44, 0 ), part( new THREE.CylinderGeometry( 0.2, 0.26, 0.14, 8 ).translate( 1, 2.2, 0 ), 0x4a3a44, 0 ) ],
		// (its shell the light it carries)
		snail: () => [ ball( 0.5, 0, 0.35, 0.25, 0xd9c79a, 0, 0.7, 0.55, 2 ), ball( 0.34, 0, 0.75, 1.1, 0xe6d6ac ), ...[ - 1, 1 ].flatMap( ( s ) => [ part( new THREE.CylinderGeometry( 0.035, 0.05, 0.6, 5 ).rotateZ( - s * 0.35 ).translate( s * 0.2, 1.25, 1.15 ), 0xe6d6ac, 0 ), ball( 0.09, s * 0.31, 1.55, 1.15, 0x1a1420 ) ] ), ...[ [ 0.78, 0, 0.95, - 0.2, 1.3 ], [ 0.55, 0.3, 1, - 0.15, 1.7 ], [ 0.32, 0.55, 1.03, - 0.1, 2.2 ] ].map( ( [ r, x, y, z, k ] ) => ball( r, x, y, z, 0x000000, k, 0.62 ) ), ...[ [ 0.78, 0, 0.95, - 0.2 ] ].map( ( [ r, , y, z ] ) => ball( r * 0.8, - 0.25, y, z, 0x000000, 1.5, 0.7 ) ) ],
		frog: () => [ ball( 0.55, 0, 0.45, 0, 0x4fb84a, 0, 1, 0.8, 1.15 ), ball( 0.42, 0, 0.42, 0.3, 0xd9f0a0, 0, 0.9, 0.7, 0.95 ), ...[ - 1, 1 ].flatMap( ( s ) => [ ball( 0.2, s * 0.27, 0.92, 0.32, 0x5cc855 ), ball( 0.12, s * 0.29, 0.97, 0.45, 0xfff6c8 ), ball( 0.06, s * 0.3, 0.98, 0.55, 0x140f18 ), ball( 0.3, s * 0.5, 0.25, - 0.25, 0x429e40, 0, 0.7, 0.75, 1.3 ), ball( 0.16, s * 0.42, 0.08, 0.6, 0x429e40, 0, 1, 0.5, 1.4 ) ] ) ],
		stone: () => [ part( lump( 1.25, 5, 1 ).scale( 1, 0.42, 1 ), 0x77809a, 0 ), part( lump( 0.8, 8, 1 ).scale( 1, 0.2, 1 ).translate( 0.1, 0.42, 0 ), 0x4f9a72, 0 ) ],
		// (rocks the stream comes down over, into the pond: +z)
		cascade: () => [ [ 0, 1, - 3.4, 4.6, 21 ], [ - 4.6, 1.2, - 1.6, 3.1, 4 ], [ 4.6, 1, - 1.7, 3, 6 ], [ 0, 4.6, - 5.6, 4.2, 11 ], [ - 3.9, 5.6, - 4.6, 2.7, 13 ], [ 4, 5.4, - 4.8, 2.6, 15 ], [ 0, 9, - 8, 3.8, 17 ], [ - 2.9, 9.8, - 6.8, 2, 19 ], [ 3, 9.7, - 7, 2, 23 ] ].map( ( [ x, y, z, r, s ], k ) => part( lump( r, s, 1 ).scale( 1, 0.8, 0.8 ).translate( x, y - 1, z ), k % 2 ? 0x3e4664 : 0x4a5478, 0 ) )
	};

};

/** how each kind lights the ground about it: how far, how brightly, and in what light if not its own ( a lamp's ) */
const LIGHTS = { shroom: [ 8.5, 0.75 ], puffs: [ 4, 0.55 ], giant: [ 30, 0.95 ], house: [ 9, 0.8, 0xffb04a ], lantern: [ 7, 0.95, 0xffb04a ], snail: [ 3, 0.7 ], trunk: [ 14, 0.4 ] };

export function createHollow( root ) {

	// ---- the light on the ground: a picture of it from above, in colours
	const N = 256, data = new Uint8Array( N * N * 4 ), map = new THREE.DataTexture( data, N, N ), sum = new Float32Array( N * N * 3 ), half = uniform( new THREE.Vector2( 115, 115 ) ), at = uniform( new THREE.Vector2() ), on = uniform( 0 );
	map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
	const light = texture( map, positionWorld.xz.sub( at ).div( half.mul( 2 ) ).add( 0.5 ) ).rgb.mul( on ).mul( 1.8 );
	const cc = new THREE.Color();

	// ---- the water that comes down the rocks
	const sheet = ( w, h, y, z ) => { const g = new THREE.PlaneGeometry( w, 1, 6, 8 ), p = g.attributes.position; for ( let i = 0; i < p.count; i ++ ) { const t = 0.5 - p.getY( i ); p.setXYZ( i, p.getX( i ) * ( 1 + 0.25 * t ), y - h * t ** 1.7, z + 2.1 * Math.sqrt( t ) ); } g.computeVertexNormals(); return g; };
	const streak = mx_noise_float( vec3( uv().x.mul( 8 ), uv().y.mul( 3 ).add( U.time.mul( 1.5 ) ), positionGeometry.y.mul( 0.1 ) ) ), falls = new THREE.Mesh( mergeGeometries( [ sheet( 3.2, 3.6, 12, - 5.4 ), sheet( 4, 4, 8.4, - 3 ), sheet( 5, 5.6, 4.6, - 0.6 ) ] ), toon( { rim: 0, side: THREE.DoubleSide, colorNode: mix( color( 0x1fc4c8 ), color( 0xd8fff6 ), max( smoothstep( 0.05, 0.12, streak ), smoothstep( 0.12, 0.04, uv().y ) ) ) } ) );
	falls.material.emissiveNode = mix( color( 0x0c6a78 ), color( 0x7fe8e0 ), smoothstep( 0.05, 0.12, streak ) ).mul( 0.55 ); falls.frustumCulled = false; root.add( falls );

	// ---- mist, low over the water
	const MIST = 26, mg = new THREE.PlaneGeometry( 1, 1 ).rotateX( - PI / 2 ), mm = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false } ), mist = new THREE.InstancedMesh( mg, mm, MIST ), r0 = uv().sub( 0.5 ).length().mul( 2 );
	mm.colorNode = vec4( color( 0x7fd0d0 ), smoothstep( 1, 0.1, r0 ).mul( mx_noise_float( vec3( positionWorld.xz.mul( 0.09 ).add( vec2( U.time.mul( 0.12 ), 0 ) ), U.time.mul( 0.08 ) ) ).mul( 0.6 ).add( 0.55 ) ).mul( 0.2 ) ); mm.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
	mist.frustumCulled = false; root.add( mist );

	// ---- fireflies (seed.w 0), spores that rise and drift (1), and those that show the way (2: they stay lit). They keep off the ball
	const MAX = 440, home = new THREE.InstancedBufferAttribute( new Float32Array( MAX * 3 ), 3 ), seed = new THREE.InstancedBufferAttribute( new Float32Array( MAX * 4 ), 4 ), ball = uniform( new THREE.Vector3( 0, - 999, 0 ) );
	const fg = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry( 1, 1 ); fg.setIndex( p.index ); fg.setAttribute( 'position', p.attributes.position ); fg.setAttribute( 'uv', p.attributes.uv ); fg.setAttribute( 'normal', p.attributes.normal ); fg.setAttribute( 'home', home ); fg.setAttribute( 'seed', seed ); }
	const fm = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false } );
	{

		const h = attribute( 'home', 'vec3' ), s = attribute( 'seed', 'vec4' ), t = U.time, spore = smoothstep( 0.4, 0.6, s.w ).mul( smoothstep( 1.6, 1.4, s.w ) ), guide = smoothstep( 1.4, 1.6, s.w );
		const swing = vec3( sin( t.mul( s.x.mul( 0.5 ).add( 0.35 ) ).add( s.y.mul( 40 ) ) ).add( sin( t.mul( 1.3 ).add( s.x.mul( 90 ) ) ).mul( 0.35 ) ), sin( t.mul( s.z.mul( 0.8 ).add( 0.6 ) ).add( s.x.mul( 60 ) ) ).mul( 0.45 ), cos( t.mul( s.y.mul( 0.5 ).add( 0.4 ) ).add( s.z.mul( 50 ) ) ) ).mul( mix( float( 1.3 ), float( 0.28 ), guide ) );
		const rise = t.mul( s.x.mul( 0.25 ).add( 0.2 ) ).add( s.y.mul( 14 ) ).mod( 14 ), p = h.add( swing ).add( vec3( 0, rise.mul( spore ), 0 ) ), off = p.sub( ball ), l = off.length().max( 0.05 );
		const c = p.add( off.div( l ).mul( smoothstep( 3.6, 0.4, l ).mul( 2.6 ) ).mul( vec3( 1, 0.7, 1 ) ) );
		const blink = mix( smoothstep( - 0.35, 0.5, sin( t.mul( s.z.mul( 1.1 ).add( 1.1 ) ).add( s.y.mul( 70 ) ) ) ), float( 1 ), max( guide, spore ) ), fade = spore.mul( smoothstep( 0, 2, rise ).mul( smoothstep( 14, 10, rise ) ).sub( 1 ) ).add( 1 );
		const size = mix( mix( float( 0.85 ), float( 0.36 ), spore ), float( 0.8 ), guide ).mul( smoothstep( 0.5, 7, modelWorldMatrix.mul( vec4( c, 1 ) ).xyz.sub( cameraPosition ).length() ).mul( 0.65 ).add( 0.35 ) ), side = cameraWorldMatrix.mul( vec4( positionGeometry.xy.mul( size ), 0, 0 ) ).xyz;
		fm.positionNode = c.add( side );
		const d = uv().sub( 0.5 ).length().mul( 2 ), core = smoothstep( 0.24, 0.12, d );
		fm.colorNode = vec4( mix( mix( vec3( 0.75, 1, 0.22 ), vec3( 0.35, 0.95, 0.9 ), spore ), vec3( 1, 0.85, 0.3 ), guide ).mul( core.mul( 2.2 ).add( 0.8 ) ), smoothstep( 1, 0, d ).pow( 2.4 ).mul( 0.75 ).add( core ).clamp( 0, 1 ).mul( blink ).mul( fade ).mul( mix( float( 1 ), float( 0.6 ), spore ) ) ); fm.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );

	}
	fg.instanceCount = MAX;
	const flies = new THREE.Mesh( fg, fm ); flies.frustumCulled = false; root.add( flies );
	const all = [ falls, mist, flies ]; for ( const o of all ) o.visible = false;

	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 );
	return {
		light, flies,
		/** a place with none of it */
		off() { on.value = 0; for ( const o of all ) o.visible = false; },
		/** set down what's put by hand. set( kind, x, z, yaw, big, y, colour ): land.js's; ground( x, z ): how high it's drawn; wet( x, z ): m to the middle of the water */
		furnish( { set, put, ground, wet, bend, POND, level, more, leaves } ) {

			const r = mulberry32( 404 ), tint = () => leaves[ floor( r() * leaves.length ) ], clear = ( x, z, w ) => put.every( ( o ) => hypot( x - o[ 0 ], z - o[ 1 ] ) > w + o[ 2 ] );
			for ( const [ kind, n, w, near, far, b0, b1 ] of [ [ 'giant', 30, 5, 64, 165, 0.75, 1.6 ], [ 'trunk', 12, 7, 78, 170, 0.8, 1.25 ] ] ) for ( let i = 0, k = 0; i < 900 && k < n; i ++ ) {

				const a = ( ( k + 0.8 * r() ) / n + ( kind === 'trunk' ? 0.04 : 0 ) ) * PI * 2, d = near + ( far - near ) * r() ** 1.3, b = b0 + ( b1 - b0 ) * r(), x = Math.sin( a ) * d, z0 = Math.cos( a ) * d, z = z0 + Math.sign( z0 ) * more;
				if ( abs( x ) < 46 && abs( z ) < 88 + more || wet( x, z ) < 9 || ! clear( x, z, w * b ) ) continue;
				set( kind, x, z, undefined, b, ground( x, z ) - 1.2, tint() ); k ++;

			}
			// (houses, each with a lantern at its door; they face the road)
			for ( let i = 0, k = 0; i < 700 && k < 6; i ++ ) {

				const s = k % 2 ? 1 : - 1, x = s * ( 27 + 26 * r() ), z = - 30 + 100 * r(), b = 0.95 + 0.4 * r(), y = ground( x, z ), yaw = Math.atan2( - x, - 26 );
				if ( wet( x, z ) < 15 || ! clear( x, z, 5 * b ) || [ [ 3, 0 ], [ - 3, 0 ], [ 0, 3 ], [ 0, - 3 ] ].some( ( [ a, c ] ) => abs( ground( x + a, z + c ) - y ) > 1 ) ) continue;
				set( 'house', x, z, yaw, b, y - 0.35, tint() ); const X = x + Math.sin( yaw + 0.55 ) * 5.4 * b, Z = z + Math.cos( yaw + 0.55 ) * 5.4 * b; set( 'lantern', X, Z, yaw ); k ++;

			}
			for ( let i = 0, k = 0; i < 400 && k < 12; i ++ ) { const z = ( r() - 0.5 ) * 170, x = bend( z ) + ( r() < 0.5 ? - 1 : 1 ) * ( 15 + 3 * r() ); if ( abs( x ) > 60 || ! clear( x, z, 1 ) ) continue; set( 'lantern', x, z ); k ++; }
			for ( let i = 0, k = 0; i < 500 && k < 12; i ++ ) { const x = ( r() - 0.5 ) * 100, z = ( r() - 0.5 ) * 150; if ( wet( x, z ) < 11 || ! clear( x, z, 1.6 ) ) continue; set( 'snail', x, z, undefined, 0.8 + 0.8 * r(), undefined, tint() ); k ++; }
			for ( let i = 0, k = 0; i < 1500 && k < 12; i ++ ) { const x = ( r() - 0.5 ) * 110, z = ( r() - 0.5 ) * 150, y = ground( x, z ); if ( y < level + 0.1 || y > level + 1 || ! clear( x, z, 1 ) ) continue; set( 'frog', x, z, undefined, 0.9 + 0.5 * r() ); k ++; }
			// (stepping stones over the stream, lilies on the pond, reeds)
			for ( const z of [ - 34, 6, 52 ] ) for ( let k = - 3; k <= 3; k ++ ) set( 'stone', bend( z ) + k * 2.5, z + 0.5 * ( r() - 0.5 ), undefined, 0.85 + 0.2 * r(), level + 0.1 );
			for ( let i = 0; i < 14; i ++ ) { const a = i * 2.4, d = 2 + 6 * r(); set( 'lily', POND[ 0 ] + d * Math.sin( a ), POND[ 1 ] + d * Math.cos( a ), undefined, 0.7 + 0.6 * r(), level + 0.12, i % 2 ? 0xff9ad8 : 0xbff6ff ); }
			for ( let i = 0, k = 0; i < 2600 && k < 90; i ++ ) { const x = ( r() - 0.5 ) * 120, z = ( r() - 0.5 ) * 180, y = ground( x, z ); if ( y > level - 0.5 && y < level + 0.3 ) { set( 'reeds', x, z, undefined, 0.7 + 0.5 * r() ); k ++; } }
			const cx = POND[ 0 ] - 10.5, cz = POND[ 1 ] + 6, yaw = Math.atan2( POND[ 0 ] - cx, POND[ 1 ] - cz ); set( 'cascade', cx, cz, yaw, 1, level ); falls.position.set( cx, level - 0.4, cz ); falls.rotation.y = yaw;
			for ( let i = 0; i < MIST; i ++ ) { const z = ( ( i + r() ) / MIST - 0.5 ) * 210, x = i % 5 ? bend( z ) + 8 * ( r() - 0.5 ) : POND[ 0 ] + 8 * ( r() - 0.5 ), k = 20 + 16 * r(); mist.setMatrixAt( i, m4.compose( v.set( x, level + 0.9 + 1.2 * r(), i % 5 ? z : POND[ 1 ] + 6 * ( r() - 0.5 ) ), q.setFromAxisAngle( up, r() * 6 ), s3.set( k, 1, k * 0.7 ) ) ); }
			mist.instanceMatrix.needsUpdate = true;

		},
		/** the light of all that stands there now: { kind: mesh } ( land.js's ), each with its colour */
		shine( trees, count, more, extra ) {

			sum.fill( 0 ); half.value.set( 115, 115 + more ); on.value = 1; for ( const o of all ) o.visible = true;
			const splat = ( x, z, R, k, c ) => {

				const sx = N / 230, sz = N / ( 2 * ( 115 + more ) ), i0 = Math.max( 1, floor( ( x - R + 115 ) * sx ) ), i1 = min( N - 2, Math.ceil( ( x + R + 115 ) * sx ) ), j0 = Math.max( 1, floor( ( z - R + 115 + more ) * sz ) ), j1 = min( N - 2, Math.ceil( ( z + R + 115 + more ) * sz ) );
				for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) { const d = hypot( ( i + 0.5 ) / sx - 115 - x, ( j + 0.5 ) / sz - 115 - more - z ) / R; if ( d >= 1 ) continue; const w = k * ( 1 - d * d ) ** 2, o = ( j * N + i ) * 3; sum[ o ] += c.r * w; sum[ o + 1 ] += c.g * w; sum[ o + 2 ] += c.b * w; }

			};
			for ( const [ kind, [ R, k, c ] ] of Object.entries( LIGHTS ) ) for ( let i = 0; i < count[ kind ]; i ++ ) { trees[ kind ].getMatrixAt( i, m4 ); const e = m4.elements, b = hypot( e[ 0 ], e[ 2 ] ); if ( c ) cc.set( c ); else cc.fromArray( trees[ kind ].geometry.attributes.tint.array, i * 3 ); splat( e[ 12 ], e[ 14 ], R * b, k, cc ); }
			for ( const [ x, z, R, k, c ] of extra ) splat( x, z, R, k, cc.set( c ) );
			for ( let i = 0; i < N * N; i ++ ) { for ( let k = 0; k < 3; k ++ ) data[ i * 4 + k ] = 255 * ( 1 - Math.exp( - 1.3 * sum[ i * 3 + k ] ) ); data[ i * 4 + 3 ] = 255; }
			map.needsUpdate = true;

		},
		/** fireflies about this stage's road, over the ground, or where the stage would have them; o: where the land's middle is */
		swarm( stage, o, ground ) {

			at.value.set( o.x, o.z );
			const r = mulberry32( 88 ), G = stage.groups.filter( ( g ) => ! g.deco && ! g.unseen && g.pos.length ), total = G.reduce( ( s, g ) => s + g.pos.length / 9, 0 ), guide = stage.flies ?? [];
			for ( let i = 0; i < MAX; i ++ ) {

				let x, y, z, kind = 0;
				if ( i < guide.length ) { [ x, y, z ] = guide[ i ]; x -= o.x; y -= o.y; z -= o.z; kind = 2; }
				else if ( i % 3 === 0 && total ) { // (beside the road, by any bit of it)

					let t = floor( r() * total ); const g = G.find( ( h ) => { const n = h.pos.length / 9; if ( t < n ) return true; t -= n; return false; } ), a = r() * 6.283, d = 1 + 4.5 * r();
					x = g.pos[ t * 9 ] + g.x - o.x + d * Math.sin( a ); y = g.pos[ t * 9 + 1 ] + g.y - o.y + 0.6 + 2.6 * r(); z = g.pos[ t * 9 + 2 ] + g.z - o.z + d * Math.cos( a );

				} else { x = ( r() - 0.5 ) * 120; z = ( r() - 0.5 ) * ( stage.box.z1 - stage.box.z0 + 70 ); y = ground( x, z ) + 0.7 + 3 * r(); kind = i % 3 === 1 ? 1 : 0; }
				home.setXYZ( i, x, y, z ); seed.setXYZW( i, r(), r(), r(), kind );

			}
			home.needsUpdate = seed.needsUpdate = true;

		},
		/** the ball, for the fireflies to keep off */
		near( b, o ) { if ( b ) ball.value.set( b.x - o.x, b.y - o.y, b.z - o.z ); }
	};

}
