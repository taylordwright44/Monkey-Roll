// A train that stays put while the canyon rushes past: one stretch of canyon, whose end fits its beginning, over and over;
// and the wagons under the roofs that are rolled on (stage.js's S.wagon, S.signals).
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, color, mix, mx_noise_float, normalGeometry, positionGeometry, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { createNoise3, mulberry32 } from './noise.js';
import { U, toon, mottled, strata } from './shade.js';
import { paint, box, models, smoke, puff } from './train.js';

const { sin, cos, PI, abs, max, min, hypot } = Math, COPIES = 5, RIVER = 64, ARCH = 170;
const step = ( a, b, v ) => { const t = max( 0, min( 1, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

/** how high the ground is, from the rails' top; the same at z and z + L */
export const canyon = ( L ) => {

	const N = createNoise3( 41 ), n = ( x, z, f, s ) => N( x * f + s, cos( z / L * 2 * PI ) * 40 * f, sin( z / L * 2 * PI ) * 40 * f + s );
	return ( x, z ) => {

		const g = step( 22, 12, abs( z - RIVER ) ), d = abs( x ) - 34 - 12 * n( x, z, 0.02, 3 ), base = - 6.4 + 1.1 * n( x, z, 0.06, 9 ) - 1.4 * step( 14, 4, abs( x ) );
		return base * ( 1 - g ) - 16 * g + ( 1 - g ) * ( 25 * step( 0, 7, d ) + 30 * step( 26, 34, d + 12 * n( x, z, 0.02, 20 ) ) + 34 * step( 74, 86, d + 26 * n( x, z, 0.015, 31 ) ) );

	};

};

export function createRush( scene ) {

	const root = new THREE.Group(); root.visible = false; scene.add( root );
	let built = null, stage = null, strip = [], cars = null, steam = null;
	const build = ( L ) => {

		const h = canyon( L ), X = [ 0, 4, 8, 13, 18, 23, 28, 32, 36, 40, 44, 48, 53, 58, 64, 70, 77, 85, 94, 104, 116, 130, 148, 170, 200, 240, 300, 380, 470 ], xs = [ ...X.slice( 1 ).reverse().map( ( x ) => - x ), ...X ], M = 84, P = [], Nn = [], C = [], I = [], v = new THREE.Vector3(), sand = new THREE.Color( 0xd9a868 ), pale = new THREE.Color( 0xe9c48c ), wet = new THREE.Color( 0xc9b36e ), c = new THREE.Color();
		for ( let j = 0; j <= M; j ++ ) for ( const x of xs ) {

			const z = j / M * L, y = h( x, z ), e = 1.2; P.push( x, y, z ); v.set( h( x - e, z ) - h( x + e, z ), 2 * e, h( x, z - e ) - h( x, z + e ) ).normalize(); Nn.push( v.x, v.y, v.z );
			c.copy( sand ).lerp( pale, step( 0, 40, y ) ).lerp( wet, step( - 9, - 11, y ) ); C.push( c.r, c.g, c.b );

		}
		const w = xs.length; for ( let j = 0; j < M; j ++ ) for ( let i = 0; i < w - 1; i ++ ) { const a = j * w + i, b = a + w; I.push( a, b, a + 1, a + 1, b, b + 1 ); }
		const g = new THREE.BufferGeometry(); for ( const [ k, a ] of [ [ 'position', P ], [ 'normal', Nn ], [ 'color', C ] ] ) g.setAttribute( k, new THREE.Float32BufferAttribute( a, 3 ) ); g.setIndex( I );
		// (its colours go with it: by where they are in the stretch, not in the world)
		const p = positionGeometry, ground = toon( { rim: 0.1, colorNode: mix( mottled( attribute( 'color', 'vec3' ), p.xz ), strata( vec3( p.x, p.y, 0 ) ), smoothstep( 0.92, 0.8, normalGeometry.y ).mul( smoothstep( - 5, - 3, p.y ) ) ) } );
		// what stands along the way
		const r = mulberry32( 12 ), bits = [], add = ( list, x, y, z, yaw = 0, k = 1 ) => { for ( const q of list ) bits.push( q.scale( k, k, k ).rotateY( yaw ).translate( x, y, z ) ); };
		const pod = ( R, l, x, y, tilt, col ) => paint( new THREE.CapsuleGeometry( R, l, 3, 7 ).rotateZ( tilt ).translate( x, y, 0 ), col ), cactus = ( q ) => [ pod( 0.55, 3.2, 0, 2, 0, q ), pod( 0.32, 1.2, 1.25, 2.9, 0, q ), pod( 0.28, 0.7, 0.8, 2.2, PI / 2, q ), pod( 0.28, 0.9, - 1.1, 2.4, 0, q ), pod( 0.25, 0.5, - 0.7, 1.9, PI / 2, q ) ];
		const rock = ( R, q ) => { const o = new THREE.IcosahedronGeometry( R, 1 ), a = o.attributes.position; for ( let i = 0; i < a.count; i ++ ) { const s = 1 + 0.2 * sin( a.getX( i ) * 3 / R + 1 ) * cos( a.getZ( i ) * 2.6 / R ); a.setXYZ( i, a.getX( i ) * s, a.getY( i ) * s * 0.9, a.getZ( i ) * s ); } o.computeVertexNormals(); return [ paint( o, q ) ]; };
		const flat = ( x, z ) => h( x, z ) < - 3 && h( x, z ) > - 8.2 && abs( h( x + 1, z ) - h( x - 1, z ) ) < 1;
		for ( let i = 0, k = 0; i < 900 && k < 64; i ++ ) { const x = ( r() < 0.5 ? - 1 : 1 ) * ( 11 + 34 * r() ), z = 3 + ( L - 6 ) * r(); if ( ! flat( x, z ) || abs( z - ARCH ) < 9 ) continue; const kind = k ++ % 4; add( kind < 2 ? cactus( [ 0x4f9150, 0x6fa54c, 0x83ad58 ][ k % 3 ] ) : rock( kind === 2 ? 1.6 + 1.6 * r() : 0.7 + 0.5 * r(), kind === 2 ? 0xb0563a : 0x7f9a4a ), x, h( x, z ) - 0.2, z, r() * 6, 0.9 + 0.5 * r() ); }
		// the line: sleepers, rails, a trestle down to the ground
		const SL = 1.5; for ( let z = SL / 2; z < L; z += SL ) bits.push( box( 6.6, 0.4, 0.8, 0, - 0.75, z, 0x7a4a2b ) );
		for ( const x of [ - 2.1, 2.1 ] ) bits.push( box( 0.3, 0.55, L, x, - 0.28, L / 2, 0xaeb6c2 ), box( 0.7, 0.8, L, x, - 1.35, L / 2, 0x6a4028 ) );
		for ( let z = 3; z < L; z += L / 36 ) { const down = - h( 0, z ) - 1.2; for ( const s of [ - 1, 1 ] ) { const g2 = new THREE.BoxGeometry( 0.6, down, 0.6 ).translate( 0, - down / 2, 0 ); g2.applyMatrix4( new THREE.Matrix4().makeShear( 0, 0, - s * 0.22, 0, 0, 0 ) ); bits.push( paint( g2.translate( s * 2.3, - 1.4, z ), 0x7a4a2b ) ); } bits.push( box( 5.4, 0.4, 0.5, 0, - 1.9, z, 0x6a4028 ) ); if ( down > 8 ) bits.push( box( 6.8, 0.4, 0.5, 0, - 7.4, z, 0x6a4028 ) ); }
		// (telegraph poles, wires sagging between them)
		const TP = L / 9; for ( let k = 0; k < 9; k ++ ) { const z = ( k + 0.5 ) * TP, y = 6; bits.push( box( 0.36, 22, 0.36, - 11, y - 11, z, 0x6a4028 ), box( 3, 0.26, 0.26, - 11, y - 0.8, z, 0x6a4028 ) ); for ( const x of [ - 12.2, - 9.8 ] ) for ( let q = 0; q < 6; q ++ ) { const at = ( u ) => y - 0.6 - 1.7 * 4 * u * ( 1 - u ), a = at( q / 6 ), b = at( ( q + 1 ) / 6 ), l = TP / 6; bits.push( paint( new THREE.BoxGeometry( 0.07, 0.07, hypot( l, b - a ) ).rotateX( - Math.atan2( b - a, l ) ).translate( x, ( a + b ) / 2, z + ( q + 0.5 ) * l ), 0x3a2c38 ) ); } }
		// (a halt with a water tower)
		const sx = 15, sz = 222, sy = h( sx, sz ); bits.push( box( 6, 1, 16, sx - 5, sy + 0.6, sz, 0x9a6a3f ), box( 6, 5, 9, sx + 1, sy + 2.6, sz, 0xc98a4e ), box( 9.5, 0.4, 11, sx - 0.6, sy + 5.3, sz, 0x8e2f26 ), box( 0.2, 1.4, 6, sx - 2.1, sy + 4, sz, 0xfff1d2 ), box( 0.2, 2.4, 1.4, sx - 2.1, sy + 2.2, sz, 0x5a2a20 ) );
		for ( const a of [ - 1.4, 1.4 ] ) for ( const b of [ - 1.4, 1.4 ] ) bits.push( box( 0.35, 7, 0.35, sx + a, sy + 3.4, sz + 15 + b, 0x7a4a2b ) ); bits.push( paint( new THREE.CylinderGeometry( 2.3, 2.4, 3.8, 14 ).translate( sx, sy + 8.8, sz + 15 ), 0xb5703f ), paint( new THREE.ConeGeometry( 2.8, 1.6, 14 ).translate( sx, sy + 11.5, sz + 15 ), 0x8e2f26 ) );
		const props = toon( { rim: 0.25, colorNode: attribute( 'color', 'vec3' ) } );
		// (an arch of rock right over the line)
		const ag = new THREE.TorusGeometry( 21, 5, 9, 22, PI ).scale( 1, 1.65, 1.2 ), ap = ag.attributes.position, N = createNoise3( 5 ); for ( let i = 0; i < ap.count; i ++ ) { const k = 1 + 0.07 * N( ap.getX( i ) * 0.15, ap.getY( i ) * 0.15, ap.getZ( i ) * 0.15 ); ap.setXYZ( i, ap.getX( i ) * k, ap.getY( i ) * k - ( ap.getY( i ) < 1 ? 13 : 6 ), ap.getZ( i ) * k + ARCH ); } ag.computeVertexNormals();
		const arch = toon( { rim: 0.15, colorNode: strata( vec3( p.x, p.y, 0 ) ) } );
		const wave = mx_noise_float( vec3( p.xz.mul( 0.09 ), U.time.mul( 0.5 ) ) ), river = toon( { rim: 0, colorNode: mix( mix( color( 0x14998f ), color( 0x2fc4b2 ), smoothstep( - 0.1, - 0.04, wave ) ), color( 0xd8fff6 ), smoothstep( 0.4, 0.43, wave ) ) } );
		strip = [ [ g, ground, false ], [ mergeGeometries( bits ), props, true ], [ ag, arch, true ], [ new THREE.PlaneGeometry( 960, 46 ).rotateX( - PI / 2 ).translate( 0, - 12.6, RIVER ), river, false ] ].map( ( [ a, m, cast ] ) => { const o = new THREE.InstancedMesh( a, m, COPIES ); for ( let k = 0; k < COPIES; k ++ ) o.setMatrixAt( k, new THREE.Matrix4().makeTranslation( 0, 0, ( k - 1 ) * L ) ); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = cast; root.add( o ); return o; } );
		steam = smoke( root, 1 ); built = L;

	};
	// a wagon's body, under its roof: from z0 to z1, its roof's top at y; rails at R
	const body = ( { kind, z0, z1, y }, R ) => {

		const out = [], l = z1 - z0, m = ( z0 + z1 ) / 2, b = ( w, t, bot, len, c, x = 0, z = m, k ) => out.push( box( w, t - bot, len, x, ( t + bot ) / 2, z, c, k ) );
		if ( kind === 'engine' ) { const g = models().engine.clone().scale( 2.3, 2.3, l / 7 ).translate( 0, R, m ); return [ g ]; }
		b( 4.4, R + 2.5, R + 1.7, l - 0.4, 0x2a2430 );
		for ( const z of [ z0 + 1.6, z0 + 3.8, z1 - 3.8, z1 - 1.6 ] ) for ( const x of [ - 2.1, 2.1 ] ) out.push( paint( new THREE.CylinderGeometry( 0.95, 0.95, 0.4, 16 ).rotateZ( PI / 2 ).translate( x, R + 0.95, z ), 0x2a2430 ), paint( new THREE.CylinderGeometry( 0.55, 0.55, 0.5, 12 ).rotateZ( PI / 2 ).translate( x, R + 0.95, z ), 0xc8342c ) );
		out.push( box( 0.5, 0.4, 2.2, 0, R + 1.9, z1, 0x4a4452 ) ); // (its coupling)
		const top = y - 0.5, low = R + 2.5, windows = ( c, k ) => { const n = Math.round( ( l - 2 ) / 2.4 ); for ( let i = 0; i < n; i ++ ) b( 5.72, top - 0.7, top - 2.4, 1.3, c, 0, z0 + 1 + ( i + 0.5 ) * ( l - 2 ) / n, k ); };
		if ( kind === 'caboose' ) { b( 5.6, top, low, l - 1.4, 0xc8342c ); windows( 0xffe0a0, 1.2 ); b( 6, low + 0.3, low, l - 0.2, 0x5a2a2a ); }
		if ( kind === 'coach' ) { b( 5.6, top, low, l - 1, 0xfff1d2 ); b( 5.66, low + 1.8, low, l - 0.94, 0xe0a63a ); windows( 0x4f86a8, 1 ); }
		if ( kind === 'safe' ) { b( 5.6, top, low, l - 1, 0x4a5a78 ); for ( let z = z0 + 0.8; z < z1; z += 2.65 ) b( 5.8, top, low, 0.3, 0xe9b44c, 0, z ); }
		if ( kind === 'box' ) { for ( const x of [ - 2.7, 2.7 ] ) { b( 0.25, top, low, l - 1, 0x2f8f8a, x ); for ( let z = z0 + 1; z < z1; z += 1.5 ) b( 0.36, top, low, 0.2, 0x1f6f70, x, z ); b( 0.4, top - 0.2, low, 3.4, 0x1f5f60, x ); } for ( const z of [ z0 + 0.6, z1 - 0.6 ] ) b( 5.6, top, low, 0.25, 0x2f8f8a, 0, z ); b( 5.4, low + 0.1, low, l - 1, 0x2a1a20 ); }
		if ( kind === 'coal' ) { b( 6.1, y + 0.7, low, l - 0.3, 0x000000 ); out.pop(); for ( const x of [ - 3.1, 3.1 ] ) { b( 0.24, top + 0.6, low, l - 0.3, 0x7d4a30, x ); for ( let z = z0 + 0.7; z < z1; z += 2.4 ) b( 0.4, top + 0.6, low, 0.35, 0x55301f, x, z ); } for ( const z of [ z0 + 0.3, z1 - 0.3 ] ) b( 6, top, low, 0.25, 0x7d4a30, 0, z ); }
		if ( kind === 'flat' ) { b( 6.2, top, top - 0.5, l - 0.2, 0x6a4028 ); for ( let z = z0 + 1; z < z1; z += 3 ) b( 5.7, top - 0.3, low, 0.3, 0x3a2c38, 0, z ); // (its load: planks, stacked right up to the deck)
			const rows = Math.round( ( top - 0.5 - low ) / 0.55 ), high = ( top - 0.5 - low ) / rows; for ( let k = 0; k < rows; k ++ ) b( 5.3 - 0.16 * ( k % 2 ), low + ( k + 1 ) * high, low + k * high, l - 1 - 0.3 * ( k % 2 ), [ 0xc4915a, 0x9a6a3f ][ k % 2 ] ); }
		if ( kind === 'tank' ) for ( const z of [ z0 + 1.2, z1 - 1.2 ] ) b( 4.6, y - 3.4, low, 0.8, 0x4a4452, 0, z );
		return out;

	};
	return {
		root, get strip() { return strip; },
		get tris() { return strip.reduce( ( s, o ) => s + ( o.geometry.index ?? o.geometry.attributes.position ).count / 3, 0 ); },
		set( st ) {

			stage = st; root.visible = !! st.rush; if ( cars ) { scene.remove( cars ); cars.geometry.dispose(); cars = null; }
			if ( ! st.rush ) return;
			if ( built !== st.rush.L ) build( st.rush.L );
			cars = new THREE.Mesh( mergeGeometries( st.wagons.flatMap( ( w ) => body( w, st.rush.rail ) ) ), models().mat ); cars.castShadow = cars.receiveShadow = true; cars.frustumCulled = false; scene.add( cars );
			root.position.y = st.rush.rail;

		},
		/** at the stage's time T */
		update( T ) {

			if ( ! root.visible ) return;
			const { V, L } = stage.rush, z = - ( ( ( T * V ) % L ) + L ) % L; for ( const o of strip ) o.position.z = z;
			// (its smoke goes up as it's left behind: over everyone's heads)
			const e = stage.wagons.find( ( w ) => w.kind === 'engine' ); if ( e ) puff( steam, 0, T, ( age ) => [ - 1.6 * age, 9.8 + 5.5 * age, ( e.z0 + e.z1 ) / 2 + 2.7 * ( e.z1 - e.z0 ) / 7 - V * age ] );

		}
	};

}
