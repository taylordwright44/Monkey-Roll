// The land round and under a stage, in place of a skybox: a made-up valley with hills or mountains about it, trees and
// short grass. Only to look at: nothing rolls on it. Made again when the theme changes; moved under each stage.
import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mrt, vec2, vec3, vec4, float, mix, pow, dot, attribute, color, normalView, positionLocal, positionGeometry, positionWorld, normalGeometry, cameraViewMatrix } from 'three/tsl';
import { createNoise3, fbm, ridged, mulberry32 } from './noise.js';
import { U, toon, mottled, sway } from './shade.js';

const RINGS = 92, SEGS = 144, FAR = 950, DEEP = 11; // DEEP: m from the stage's lowest point down to the valley
const PATCH = 3, BLADES = 64, GRASS_R = 57;
const step = ( a, b, v ) => { const t = Math.min( 1, Math.max( 0, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

const painted = ( g, c ) => { const n = g.attributes.position.count, a = new Float32Array( n * 3 ), k = new THREE.Color( c ); for ( let i = 0; i < n; i ++ ) k.toArray( a, i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); g.deleteAttribute( 'uv' ); return g.index ? g.toNonIndexed() : g; };
// (white takes the instance's own colour; the trunk and the snow keep theirs: 'own' 1 / 0)
const part = ( g, c, own ) => { const p = painted( g, c ); p.setAttribute( 'own', new THREE.BufferAttribute( new Float32Array( p.attributes.position.count ).fill( own ), 1 ) ); return p; };
const lump = ( r, seed, d = 2 ) => { const i0 = new THREE.IcosahedronGeometry( r, d ); i0.deleteAttribute( 'uv' ); i0.deleteAttribute( 'normal' ); const g = d > 1 ? mergeVertices( i0 ) : i0, n = createNoise3( seed ), p = g.attributes.position, v = new THREE.Vector3(); for ( let i = 0; i < p.count; i ++ ) { v.fromBufferAttribute( p, i ); v.multiplyScalar( 1 + 0.22 * n( v.x * 0.8, v.y * 0.8, v.z * 0.8 ) ); p.setXYZ( i, v.x, v.y, v.z ); } g.computeVertexNormals(); return g; };
const KINDS = {
	round: () => [ part( new THREE.CylinderGeometry( 0.28, 0.45, 3.4, 7 ).translate( 0, 1.5, 0 ), 0x7a5230, 0 ), part( lump( 2.3, 3 ).translate( 0, 4.6, 0 ), 0xffffff, 1 ), part( lump( 1.5, 5 ).translate( 1.4, 3.7, 0.6 ), 0xffffff, 1 ), part( lump( 1.4, 9 ).translate( - 1.3, 3.9, - 0.5 ), 0xffffff, 1 ) ],
	pine: ( snow = false ) => [ part( new THREE.CylinderGeometry( 0.22, 0.4, 2.4, 7 ).translate( 0, 1, 0 ), 0x6b4529, 0 ), ...[ [ 2.2, 3, 3.1 ], [ 1.75, 2.7, 4.7 ], [ 1.2, 2.4, 6.2 ] ].flatMap( ( [ r, h, y ] ) => [ part( new THREE.ConeGeometry( r, h, 9 ).translate( 0, y, 0 ), 0xffffff, 1 ), ...( snow ? [ part( new THREE.ConeGeometry( r * 0.66, h * 0.62, 9 ).translate( 0, y + h * 0.215, 0 ), 0xf4f9ff, 0 ) ] : [] ) ] ) ],
	snowpine: () => KINDS.pine( true ),
	cactus: () => [ part( new THREE.CapsuleGeometry( 0.55, 3.2, 4, 9 ).translate( 0, 2, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.32, 1.2, 4, 8 ).translate( 1.25, 2.9, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.28, 0.7, 4, 8 ).rotateZ( Math.PI / 2 ).translate( 0.8, 2.2, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.28, 0.9, 4, 8 ).translate( - 1.1, 2.4, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.25, 0.5, 4, 8 ).rotateZ( Math.PI / 2 ).translate( - 0.7, 1.9, 0 ), 0xffffff, 1 ) ],
	rock: () => [ part( lump( 2.4, 12, 1 ).scale( 1, 1.5, 0.9 ).translate( 0, 1.6, 0 ), 0xffffff, 1 ), part( lump( 1.5, 7, 1 ).translate( 2.2, 0.6, 0.8 ), 0xffffff, 1 ) ]
};

export function createLand( scene ) {

	const root = new THREE.Group();
	scene.add( root );
	// ---- the ground: rings, wider apart further out
	const N = RINGS * ( SEGS + 1 ), pos = new Float32Array( N * 3 ), col = new Float32Array( N * 3 ), idx = [];
	for ( let i = 0; i < RINGS - 1; i ++ ) for ( let j = 0; j < SEGS; j ++ ) { const a = i * ( SEGS + 1 ) + j, b = a + SEGS + 1; idx.push( a, b, a + 1, a + 1, b, b + 1 ); }
	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
	geo.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );
	geo.setAttribute( 'normal', new THREE.BufferAttribute( new Float32Array( N * 3 ), 3 ) );
	geo.setIndex( idx );
	const ground = new THREE.Mesh( geo, toon( { colorNode: mottled( attribute( 'color', 'vec3' ) ), rim: 0.1 } ) );
	ground.receiveShadow = true; ground.frustumCulled = false;
	root.add( ground );
	// ---- grass: low, a few wide blades a patch
	const blades = ( () => {

		const r = mulberry32( 5 ), W = 0.15, P = [], Nn = [], I = [];
		for ( let b = 0; b < BLADES; b ++ ) {

			const x = ( r() - 0.5 ) * PATCH, z = ( r() - 0.5 ) * PATCH, h = 0.6 + r() * 0.4, a = r() * 6.283, l = r() * 6.283, ux = Math.sin( a ) * W / 2, uz = Math.cos( a ) * W / 2, o = P.length / 3;
			P.push( x + ux, 0, z + uz, x - ux, 0, z - uz, x + Math.sin( l ) * 0.16, h, z + Math.cos( l ) * 0.16 );
			for ( let k = 0; k < 3; k ++ ) Nn.push( x, 1, z );
			I.push( o, o + 1, o + 2 );

		}
		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( Nn, 3 ) ); g.setIndex( I );
		return g;

	} )();
	const fy = positionGeometry.y.clamp( 0, 1 ), rootXZ = positionWorld.xz.sub( positionGeometry.xz.sub( normalGeometry.xz ) );
	const gm = toon( { colorNode: mottled( U.grass, rootXZ ).mul( mix( float( 0.72 ), float( 1.2 ), pow( fy, 1.3 ) ) ), rim: 0.1, side: THREE.DoubleSide } );
	gm.normalNode = cameraViewMatrix.mul( vec4( 0, 1, 0, 0 ) ).xyz;
	const lean = vec2( 0.93, 0.37 ).mul( sway( positionLocal.xz ) ).mul( fy.mul( fy ) );
	gm.positionNode = positionLocal.add( vec3( lean.x, dot( lean, lean ).mul( - 0.3 ), lean.y ) );
	gm.mrtNode = mrt( { normal: vec4( normalView, 1 ) } ); // (no outlines)
	const spots = [];
	for ( let x = - GRASS_R; x <= GRASS_R; x += PATCH ) for ( let z = - GRASS_R; z <= GRASS_R; z += PATCH ) if ( Math.hypot( x, z ) < GRASS_R ) spots.push( [ x, z ] );
	const grass = new THREE.InstancedMesh( blades, gm, spots.length );
	grass.frustumCulled = false; grass.receiveShadow = true;
	root.add( grass );
	// ---- trees (one mesh a kind)
	const own = attribute( 'own', 'float' ), treeMat = toon( { rim: 0.25 } ), MAX = 420, trees = {};
	treeMat.colorNode = mix( attribute( 'color', 'vec3' ), attribute( 'tint', 'vec3' ), own );
	for ( const [ k, f ] of Object.entries( KINDS ) ) {

		const g = mergeGeometries( f() ), m = new THREE.InstancedMesh( g, treeMat, MAX );
		g.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( MAX * 3 ), 3 ) );
		m.frustumCulled = false; m.castShadow = true; m.count = 0; m.visible = false;
		root.add( m ); trees[ k ] = m;

	}

	let theme = null, heightAt = () => 0;
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3( 0, 1, 0 ), v = new THREE.Vector3(), s3 = new THREE.Vector3(), cc = new THREE.Color();
	const api = {
		root,
		get heightAt() { return ( x, z ) => heightAt( x - root.position.x, z - root.position.z ) + root.position.y; },
		set( T ) {

			if ( theme === T ) return;
			theme = T;
			const seed = { hills: 11, mesas: 23, peaks: 37 }[ T.land ], n = createNoise3( seed ), r = mulberry32( seed );
			heightAt = ( x, z ) => {

				const d = Math.hypot( x, z ), roll = 2.2 * n( x * 0.03, 0.4, z * 0.03 ) + 0.7 * n( x * 0.09, 3, z * 0.09 );
				const hills = step( 70, 260, d ) * ( 12 + 34 * ( 0.5 + fbm( n, x * 0.006, 1.5, z * 0.006, { octaves: 3 } ) ) );
				if ( T.land === 'mesas' ) { const m = fbm( n, x * 0.0075, 4, z * 0.0075, { octaves: 3 } ) + step( 200, 700, d ) * 0.35, k = step( 60, 130, d ); return roll + k * ( 30 * step( 0.02, 0.09, m ) + 34 * step( 0.2, 0.27, m ) + 40 * step( 0.38, 0.45, m ) + 6 * Math.max( 0, m ) ); }
				const mt = ridged( n, x * 0.0035, 7, z * 0.0035, { octaves: 5 } );
				return roll + ( T.land === 'peaks' ? hills * 0.7 + step( 110, 520, d ) * ( 60 + 260 * mt * mt ) : hills + step( 300, 850, d ) * 210 * mt * mt );

			};
			const G = new THREE.Color( T.ground ), K = new THREE.Color( T.rock ), S = new THREE.Color( T.cap );
			for ( let i = 0; i < RINGS; i ++ ) for ( let j = 0; j <= SEGS; j ++ ) {

				const f = i / ( RINGS - 1 ), R = 110 * f + ( FAR - 110 ) * f ** 3.2, a = j / SEGS * Math.PI * 2, k = ( i * ( SEGS + 1 ) + j ) * 3;
				pos[ k ] = Math.sin( a ) * R; pos[ k + 2 ] = Math.cos( a ) * R; pos[ k + 1 ] = heightAt( pos[ k ], pos[ k + 2 ] );

			}
			geo.computeVertexNormals();
			// (the seam, where the ring closes: the same normal both sides)
			const nr = geo.attributes.normal;
			for ( let i = 0; i < RINGS; i ++ ) { const a = i * ( SEGS + 1 ), b = a + SEGS; v.set( nr.getX( a ) + nr.getX( b ), nr.getY( a ) + nr.getY( b ), nr.getZ( a ) + nr.getZ( b ) ).normalize(); nr.setXYZ( a, v.x, v.y, v.z ); nr.setXYZ( b, v.x, v.y, v.z ); }
			for ( let i = 0; i < N; i ++ ) {

				const y = pos[ i * 3 + 1 ], steep = step( 0.86, 0.68, nr.getY( i ) ), cap = step( T.capAt - 10, T.capAt + 12, y + 14 * n( pos[ i * 3 ] * 0.03, 9, pos[ i * 3 + 2 ] * 0.03 ) );
				cc.copy( G ).lerp( K, steep ).lerp( S, cap * ( 1 - steep * 0.75 ) ).toArray( col, i * 3 );
				if ( T.land === 'mesas' && steep > 0.3 ) { const band = 0.88 + 0.16 * Math.sin( y * 0.75 ); for ( let k = 0; k < 3; k ++ ) col[ i * 3 + k ] *= band; }

			}
			for ( const a of [ 'position', 'normal', 'color' ] ) geo.attributes[ a ].needsUpdate = true;

			U.grass.value.set( T.grass );
			let g = 0;
			for ( const [ x, z ] of spots ) {

				if ( r() > T.blades ) continue;
				const dx = heightAt( x + 0.5, z ) - heightAt( x - 0.5, z ), dz = heightAt( x, z + 0.5 ) - heightAt( x, z - 0.5 );
				m4.set( 1, 0, 0, x, dx, 0.62, dz, heightAt( x, z ) - 0.02, 0, 0, 1, z, 0, 0, 0, 1 );
				grass.setMatrixAt( g ++, m4 );

			}
			grass.count = g; grass.instanceMatrix.needsUpdate = true;

			const count = Object.fromEntries( Object.keys( trees ).map( ( k ) => [ k, 0 ] ) );
			for ( let i = 0; i < 2600; i ++ ) {

				const d = 26 + 430 * r() ** 1.5, a = r() * 6.283, x = Math.sin( a ) * d, z = Math.cos( a ) * d, kind = T.trees[ Math.floor( r() * T.trees.length ) ], big = 0.75 + r() * 0.6;
				if ( n( x * 0.02, 20, z * 0.02 ) < 0.02 || count[ kind ] >= MAX ) continue;
				const y = heightAt( x, z );
				if ( Math.abs( heightAt( x + 1.5, z ) - y ) > 1.4 || Math.abs( heightAt( x, z + 1.5 ) - y ) > 1.4 || ( T.land === 'hills' && y > 80 ) ) continue;
				const m = trees[ kind ], c = count[ kind ] ++, tints = kind === 'pine' || kind === 'snowpine' || kind === 'rock' ? T.pines : T.leaves;
				m.setMatrixAt( c, m4.compose( v.set( x, y - 0.2, z ), q.setFromAxisAngle( up, r() * 6.283 ), s3.setScalar( big ) ) );
				cc.set( tints[ Math.floor( r() * tints.length ) ] ).toArray( m.geometry.attributes.tint.array, c * 3 );

			}
			for ( const [ k, m ] of Object.entries( trees ) ) { m.count = count[ k ]; m.visible = count[ k ] > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.tint.needsUpdate = true; }

		},
		/** under this stage */
		under( stage ) { const b = stage.box; root.position.set( ( b.x0 + b.x1 ) / 2, b.y0 - DEEP, ( b.z0 + b.z1 ) / 2 ); }
	};
	return api;

}
