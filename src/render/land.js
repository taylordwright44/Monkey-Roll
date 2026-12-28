// The land round and under a stage, in place of a skybox: a made-up valley with hills or mountains about it, trees and
// short grass. Only to look at: nothing rolls on it. Made again when the theme changes; moved under each stage.
import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { uniform, max, mrt, vec2, vec3, vec4, float, mix, pow, dot, sin, smoothstep, uv, mx_noise_float, attribute, color, normalView, cameraPosition, positionLocal, normalLocal, positionGeometry, positionWorld, normalGeometry, cameraViewMatrix } from 'three/tsl';
import { createNoise3, fbm, ridged, mulberry32 } from './noise.js';
import { createRailway } from './train.js';
import { createHollow, hollowKinds } from './hollow.js';
import { createCaterpillar } from './caterpillar.js';
import { createTemple, templeKinds } from './temple.js';
import { U, glowing, toon, mottled, strata, sway } from './shade.js';

const RINGS = 92, SEGS = 144, FAR = 950, DEEP = 11; // DEEP: m from the stage's lowest point down to the valley
const PATCH = 3, BLADES = 64, GRASS_R = 57;
const step = ( a, b, v ) => { const t = Math.min( 1, Math.max( 0, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

// a river winding through (a place's `river`: how high its water), across under the way ahead, and a pond beside: how far from the middle of the water
const bend = ( z ) => 10 + 38 * Math.sin( z * 0.024 + 1.92 ), POND = [ - 27, 20 ];
const toWater = ( x, z ) => Math.min( Math.abs( x - bend( z ) ) / Math.hypot( 1, 0.912 * Math.cos( z * 0.024 + 1.92 ) ), Math.hypot( x - POND[ 0 ], z - POND[ 1 ] ) - 4.5 );

const TOWN = [ [ 'saloon', - 37, 47, 2.5 ], [ 'store', - 46, 36, 2.1, 0x3f8f86 ], [ 'store', - 25, 50, 2.9, 0xe0a63a ], [ 'tower', - 48, 22, 1 ], [ 'mine', 36, 44, - 2.4 ], [ 'store', 22, - 32, - 0.4, 0xc8603c ] ]; // (by the canyon's railway)

const painted = ( g, c ) => { const n = g.attributes.position.count, a = new Float32Array( n * 3 ), k = new THREE.Color( c ); for ( let i = 0; i < n; i ++ ) k.toArray( a, i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); g.deleteAttribute( 'uv' ); return g.index ? g.toNonIndexed() : g; };
// (white takes the instance's own colour; the trunk and the snow keep theirs: 'own' 1 / 0)
const part = ( g, c, own ) => { const p = painted( g, c ); p.setAttribute( 'own', new THREE.BufferAttribute( new Float32Array( p.attributes.position.count ).fill( own ), 1 ) ); return p; };
const lump = ( r, seed, d = 2 ) => { const i0 = new THREE.IcosahedronGeometry( r, d ); i0.deleteAttribute( 'uv' ); i0.deleteAttribute( 'normal' ); const g = d > 1 ? mergeVertices( i0 ) : i0, n = createNoise3( seed ), p = g.attributes.position, v = new THREE.Vector3(); for ( let i = 0; i < p.count; i ++ ) { v.fromBufferAttribute( p, i ); v.multiplyScalar( 1 + 0.22 * n( v.x * 0.8, v.y * 0.8, v.z * 0.8 ) ); p.setXYZ( i, v.x, v.y, v.z ); } g.computeVertexNormals(); return g; };
const cone = ( r0, r1, h, n, y ) => new THREE.CylinderGeometry( r0, r1, h, n, 1, true ).translate( 0, y, 0 );
// (striped: every other side the colour of its own, the rest white)
const striped = ( g, n ) => { const p = g.toNonIndexed(), P = p.attributes.position, own = new Float32Array( P.count ); for ( let t = 0; t < P.count; t += 3 ) { let x = 0, z = 0; for ( let k = 0; k < 3; k ++ ) { x += P.getX( t + k ); z += P.getZ( t + k ); } if ( Math.floor( ( Math.atan2( x, z ) / Math.PI + 1 ) / 2 * n ) % 2 ) own.fill( 1, t, t + 3 ); } p.deleteAttribute( 'uv' ); p.setAttribute( 'color', new THREE.BufferAttribute( new Float32Array( P.count * 3 ).fill( 1 ).map( ( v, i ) => ( own[ Math.floor( i / 3 ) ] ? 1 : [ 1, 0.94, 0.84 ][ i % 3 ] ) ), 3 ) ); p.setAttribute( 'own', new THREE.BufferAttribute( own, 1 ) ); return p; };
const faceted = ( g ) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
// (a light in it: brighter than any sun would have it)
const lit = ( g ) => { const p = part( g, 0xffc24a, 0 ), c = p.attributes.color.array; for ( let i = 0; i < c.length; i ++ ) c[ i ] *= 3.2; return p; };
const KINDS = {
	tent: () => [ striped( cone( 4.6, 4.6, 3.6, 16, 1.8 ), 16 ), striped( cone( 0.15, 5.4, 3.6, 16, 5.4 ), 16 ), part( new THREE.CylinderGeometry( 0.06, 0.06, 1.6, 5 ).translate( 0, 7.8, 0 ), 0xf3e3cf, 0 ), part( new THREE.ConeGeometry( 0.35, 1.1, 4 ).rotateZ( - Math.PI / 2 ).translate( 0.6, 8.2, 0 ), 0xffffff, 1 ) ],
	stall: () => [ part( new THREE.BoxGeometry( 3.4, 1.2, 2 ).translate( 0, 0.6, 0 ), 0x9a5b34, 0 ), ...[ - 1.55, 1.55 ].flatMap( ( x ) => [ - 0.85, 0.85 ].map( ( z ) => part( new THREE.BoxGeometry( 0.14, 2.8, 0.14 ).translate( x, 1.4, z ), 0xf3e3cf, 0 ) ) ), ...[ 0, 1, 2, 3, 4, 5 ].map( ( i ) => part( new THREE.BoxGeometry( 0.66, 0.14, 2.9 ).rotateX( 0.22 ).translate( - 1.65 + i * 0.66, 2.95, 0 ), 0xffffff, i % 2 ) ) ],
	balloons: () => [ [ 0, 6, 0 ], [ 0.9, 5.2, 0.3 ], [ - 0.8, 5.3, 0.4 ], [ 0.1, 5, - 0.9 ] ].flatMap( ( [ x, y, z ], i ) => [ part( new THREE.SphereGeometry( 0.72, 12, 9 ).scale( 1, 1.2, 1 ).translate( x, y, z ), [ 0xffffff, 0xffd23f, 0x35c4e8, 0xff6fa8 ][ i ], i ? 0 : 1 ), part( new THREE.CylinderGeometry( 0.025, 0.025, y, 4 ).translate( 0, y / 2 - 0.4, 0 ).applyMatrix4( new THREE.Matrix4().makeShear( 0, 0, x / y, 0, z / y, 0 ) ), 0xf3e3cf, 0 ) ] ),
	round: () => [ part( new THREE.CylinderGeometry( 0.28, 0.45, 3.4, 7 ).translate( 0, 1.5, 0 ), 0x7a5230, 0 ), part( lump( 2.3, 3 ).translate( 0, 4.6, 0 ), 0xffffff, 1 ), part( lump( 1.5, 5 ).translate( 1.4, 3.7, 0.6 ), 0xffffff, 1 ), part( lump( 1.4, 9 ).translate( - 1.3, 3.9, - 0.5 ), 0xffffff, 1 ) ],
	pine: ( snow = false ) => [ part( new THREE.CylinderGeometry( 0.22, 0.4, 2.4, 7 ).translate( 0, 1, 0 ), 0x6b4529, 0 ), ...[ [ 2.2, 3, 3.1 ], [ 1.75, 2.7, 4.7 ], [ 1.2, 2.4, 6.2 ] ].flatMap( ( [ r, h, y ] ) => [ part( new THREE.ConeGeometry( r, h, 9 ).translate( 0, y, 0 ), 0xffffff, 1 ), ...( snow ? [ part( new THREE.ConeGeometry( r * 0.66, h * 0.62, 9 ).translate( 0, y + h * 0.215, 0 ), 0xf4f9ff, 0 ) ] : [] ) ] ) ],
	snowpine: () => KINDS.pine( true ),
	cactus: () => [ part( new THREE.CapsuleGeometry( 0.55, 3.2, 4, 9 ).translate( 0, 2, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.32, 1.2, 4, 8 ).translate( 1.25, 2.9, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.28, 0.7, 4, 8 ).rotateZ( Math.PI / 2 ).translate( 0.8, 2.2, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.28, 0.9, 4, 8 ).translate( - 1.1, 2.4, 0 ), 0xffffff, 1 ), part( new THREE.CapsuleGeometry( 0.25, 0.5, 4, 8 ).rotateZ( Math.PI / 2 ).translate( - 0.7, 1.9, 0 ), 0xffffff, 1 ) ],
	// (a tall jungle tree: a bare trunk with a flared foot, flat crowns one over another)
	canopy: () => [ part( new THREE.CylinderGeometry( 0.42, 0.62, 11, 8 ).translate( 0, 5, 0 ), 0x6d5233, 0 ), part( new THREE.ConeGeometry( 1.7, 2.6, 6 ).translate( 0, 0.9, 0 ), 0x6d5233, 0 ), ...[ [ 4.6, 0, 10.6, 0, 3 ], [ 3.2, 2.4, 8.7, 1, 7 ], [ 2.9, - 2.3, 9.2, - 1.2, 11 ], [ 2.6, 0.4, 12.4, - 0.3, 5 ] ].map( ( [ r, x, y, z, s ] ) => part( lump( r, s ).scale( 1, 0.42, 1 ).translate( x, y, z ), 0xffffff, 1 ) ) ],
	palm: () => { const leaf = ( a ) => { const g = new THREE.PlaneGeometry( 1, 3.6, 2, 5 ), p = g.attributes.position; for ( let i = 0; i < p.count; i ++ ) { const t = p.getY( i ) / 3.6 + 0.5, w = p.getX( i ) * Math.sin( Math.PI * ( 0.12 + 0.88 * t ) ); p.setXYZ( i, w, 0.9 * t - 2.3 * t * t - Math.abs( w ) * 0.5, t * 3.4 ); } const b = g.clone(); b.setIndex( Array.from( g.index.array ).reverse() ); const m = mergeGeometries( [ g, b ] ); m.computeVertexNormals(); return part( m.rotateY( a ).translate( 0.9, 6.6, 0 ), 0xffffff, 1 ); }; const tr = new THREE.CylinderGeometry( 0.2, 0.36, 7, 7, 5 ).translate( 0, 3.2, 0 ), p = tr.attributes.position; for ( let i = 0; i < p.count; i ++ ) { const y = Math.max( 0, p.getY( i ) ) / 6.7; p.setX( i, p.getX( i ) + 0.9 * y * y ); } return [ part( tr, 0x9a7446, 0 ), ...[ 0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4 ].map( leaf ), part( new THREE.SphereGeometry( 0.42, 8, 6 ).translate( 0.95, 6.35, 0.2 ), 0x6b4529, 0 ) ]; },
	fern: () => [ 0, 1.05, 2.1, 3.14, 4.19, 5.24 ].map( ( a ) => part( new THREE.ConeGeometry( 0.5, 2.8, 4 ).scale( 1, 1, 0.25 ).translate( 0, 1.4, 0 ).rotateX( 0.85 ).rotateY( a ), 0xffffff, 1 ) ).concat( part( lump( 0.8, 4, 1 ).translate( 0, 0.4, 0 ), 0xffffff, 1 ) ),
	shroom: () => { const R = 3.1, spots = [ [ 0, 0.18, 0.75 ], ...[ 0, 1, 2, 3, 4, 5 ].map( ( i ) => [ i * 1.047, 0.95, 0.5 ] ) ]; return [ part( new THREE.CylinderGeometry( 0.55, 0.95, 5.4, 10 ).translate( 0, 2.4, 0 ), 0xf6e6d6, 0 ), part( new THREE.SphereGeometry( R, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2 ).scale( 1, 0.72, 1 ).translate( 0, 4.7, 0 ), 0x000000, 1.1 ), part( new THREE.ConeGeometry( R, 0.7, 18, 1 ).rotateX( Math.PI ).translate( 0, 4.36, 0 ), 0x000000, 1.9 ), ...spots.map( ( [ a, t, r ] ) => part( new THREE.SphereGeometry( r, 9, 6 ).scale( 1, 0.35, 1 ).rotateX( t ).translate( 0, Math.cos( t ) * R * 0.72, Math.sin( t ) * R * 0.98 ).rotateY( a ).translate( 0, 4.7, 0 ), 0xfff4fb, 0 ) ) ]; },
	puffs: () => [ [ 0, 0, 1 ], [ 1.2, 0.4, 0.65 ], [ - 0.8, 1, 0.5 ] ].flatMap( ( [ x, z, k ] ) => [ part( new THREE.CylinderGeometry( 0.2 * k, 0.3 * k, 1.5 * k, 8 ).translate( x, 0.6 * k, z ), 0xf6e6d6, 0 ), part( new THREE.SphereGeometry( 1.05 * k, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2 ).translate( x, 1.25 * k, z ), 0x000000, 1.1 ), part( new THREE.ConeGeometry( 1.05 * k, 0.2 * k, 12, 1 ).rotateX( Math.PI ).translate( x, 1.16 * k, z ), 0x000000, 1.9 ) ] ),
	// (a sunflower, tall as a hut)
	bloom: () => [ part( new THREE.CylinderGeometry( 0.09, 0.13, 3, 6 ).translate( 0, 1.4, 0 ), 0x2f9a35, 0 ), ...[ 0, 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( i ) => part( new THREE.SphereGeometry( 0.42, 7, 5 ).scale( 0.62, 1.25, 0.3 ).translate( 0, 0.92, 0 ).rotateZ( i * 0.698 ).translate( 0, 3.1, 0 ), 0xffcf24, 0 ) ), part( new THREE.SphereGeometry( 0.58, 10, 7 ).scale( 1, 1, 0.45 ).translate( 0, 3.1, 0 ), 0x7a4a1e, 0 ), ...[ - 1, 1 ].map( ( k ) => part( new THREE.SphereGeometry( 0.6, 7, 5 ).scale( 1, 0.22, 0.5 ).rotateZ( k * 0.5 ).translate( k * 0.6, 0.9, 0 ), 0xffffff, 1 ) ) ],
	// (a land of sweets)
	lolly: () => [ part( new THREE.CylinderGeometry( 0.16, 0.16, 5, 8 ).translate( 0, 2.4, 0 ), 0xfffaf2, 0 ), part( new THREE.CylinderGeometry( 1.9, 1.9, 0.6, 26 ).rotateX( Math.PI / 2 ).translate( 0, 6, 0 ), 0xffffff, 1 ), ...[ 1.45, 0.75 ].flatMap( ( r ) => [ - 1, 1 ].map( ( s ) => part( new THREE.TorusGeometry( r, 0.17, 6, 26 ).scale( 1, 1, 0.6 ).translate( 0, 6, s * 0.3 ), 0xfff6fb, 0 ) ) ) ],
	cane: () => { const pts = [ [ 0, 0 ], [ 0, 2.4 ], [ 0, 4.4 ], [ 0.35, 5.5 ], [ 1.2, 6 ], [ 2.05, 5.5 ], [ 2.3, 4.6 ] ].map( ( [ x, y ] ) => new THREE.Vector3( x, y, 0 ) ), g = new THREE.TubeGeometry( new THREE.CatmullRomCurve3( pts ), 30, 0.36, 8 ).toNonIndexed(), own = new Float32Array( g.attributes.position.count ), c = new Float32Array( own.length * 3 ); for ( let i = 0; i < own.length; i += 3 ) { const t = Math.floor( i / 6 ), red = ( Math.floor( t / 8 ) + Math.floor( t % 8 / 3 ) ) % 4 < 2; for ( let k = i; k < i + 3; k ++ ) { own[ k ] = 0; c.set( red ? [ 0.9, 0.03, 0.12 ] : [ 1, 0.97, 0.95 ], k * 3 ); } } g.deleteAttribute( 'uv' ); g.setAttribute( 'color', new THREE.BufferAttribute( c, 3 ) ); g.setAttribute( 'own', new THREE.BufferAttribute( own, 1 ) ); return [ g ]; },
	gumdrops: () => [ [ 0, 0, 1.3 ], [ 1.8, 0.7, 0.9 ], [ - 1.2, 1.4, 0.75 ] ].map( ( [ x, z, r ], i ) => part( new THREE.SphereGeometry( r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2 ).scale( 1, 1.35, 1 ).translate( x, 0, z ), [ 0xffffff, 0xffe27a, 0x8fe9d6 ][ i ], i ? 0 : 1 ) ),
	floss: () => [ part( new THREE.ConeGeometry( 0.5, 3.4, 10 ).rotateX( Math.PI ).translate( 0, 1.7, 0 ), 0xfff1d6, 0 ), part( lump( 2, 31 ).translate( 0, 4.6, 0 ), 0xffffff, 1 ), part( lump( 1.4, 14 ).translate( 0.9, 5.9, 0.3 ), 0xffffff, 1 ), part( lump( 1.3, 8 ).translate( - 1.1, 5.2, - 0.4 ), 0xffffff, 1 ) ],
	cupcake: () => [ striped( new THREE.CylinderGeometry( 2.1, 1.5, 1.9, 20, 1, true ).translate( 0, 0.95, 0 ), 20 ), ...[ [ 2.35, 2.2 ], [ 1.75, 3.1 ], [ 1.05, 3.9 ] ].map( ( [ r, y ] ) => part( new THREE.SphereGeometry( r, 16, 8 ).scale( 1, 0.42, 1 ).translate( 0, y, 0 ), 0xfff2f7, 0 ) ), part( new THREE.SphereGeometry( 0.5, 10, 8 ).translate( 0, 4.7, 0 ), 0xe8103c, 0 ) ],
	// (a graveyard: bent bare trees, stones, pumpkins with a candle in, an old house, a railing)
	bare: () => { const limb = ( a, b, r0, r1 ) => { const d = new THREE.Vector3( ...b ).sub( new THREE.Vector3( ...a ) ), g = new THREE.CylinderGeometry( r1, r0, d.length(), 6 ).translate( 0, d.length() / 2, 0 ); return part( g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( new THREE.Vector3( 0, 1, 0 ), d.normalize() ) ).translate( ...a ), 0x3a2c40, 0 ); }; return [ limb( [ 0, - 0.4, 0 ], [ 0.3, 2.6, 0 ], 0.5, 0.34 ), limb( [ 0.3, 2.5, 0 ], [ - 0.2, 4.8, 0.2 ], 0.34, 0.2 ), limb( [ - 0.2, 4.7, 0.2 ], [ 0.5, 6.6, 0 ], 0.2, 0.05 ), limb( [ 0.25, 2.4, 0 ], [ 2, 4.1, 0.4 ], 0.22, 0.12 ), limb( [ 1.95, 4, 0.4 ], [ 2.4, 5.6, 0 ], 0.12, 0.03 ), limb( [ 1.95, 4, 0.4 ], [ 3.2, 4.3, 0.9 ], 0.1, 0.03 ), limb( [ 0, 3.6, 0.1 ], [ - 1.7, 4.8, - 0.5 ], 0.18, 0.09 ), limb( [ - 1.65, 4.7, - 0.5 ], [ - 2.1, 6.1, - 0.2 ], 0.09, 0.03 ), limb( [ - 1.65, 4.7, - 0.5 ], [ - 2.8, 4.6, - 1 ], 0.08, 0.03 ), limb( [ - 0.15, 4.7, 0.2 ], [ - 0.9, 6.1, 1 ], 0.12, 0.03 ) ]; },
	grave: () => [ [ 0, 0, 1 ], [ 2.2, 0.6, 0.75 ] ].flatMap( ( [ x, z, k ] ) => [ part( new THREE.BoxGeometry( 1.3 * k, 1.5 * k, 0.34 ).translate( x, 0.7 * k, z ), 0xffffff, 1 ), part( new THREE.CylinderGeometry( 0.65 * k, 0.65 * k, 0.34, 16, 1, false, 0, Math.PI ).rotateZ( Math.PI / 2 ).rotateY( Math.PI / 2 ).translate( x, 1.45 * k, z ), 0xffffff, 1 ), part( new THREE.BoxGeometry( 0.14, 0.75 * k, 0.4 ).translate( x, 1.15 * k, z ), 0x4a4462, 0 ), part( new THREE.BoxGeometry( 0.5 * k, 0.14, 0.4 ).translate( x, 1.3 * k, z ), 0x4a4462, 0 ) ] ),
	pumpkin: () => [ ...Array.from( { length: 8 }, ( _, i ) => part( new THREE.SphereGeometry( 0.62, 9, 8 ).scale( 0.8, 1.25, 1 ).translate( 0, 0.7, 0.55 ).rotateY( i * Math.PI / 4 ), i % 2 ? 0xe8711c : 0xf58a2a, 0 ) ), part( new THREE.CylinderGeometry( 0.1, 0.17, 0.5, 6 ).translate( 0.05, 1.6, 0 ), 0x4f6a35, 0 ), ...[ - 1, 1 ].map( ( s ) => lit( new THREE.ConeGeometry( 0.2, 0.3, 3 ).scale( 1, 1, 0.5 ).translate( s * 0.34, 0.98, 1.1 ) ) ), lit( new THREE.BoxGeometry( 0.8, 0.16, 0.2 ).translate( 0, 0.5, 1.13 ) ), ...[ - 0.25, 0.1 ].map( ( x ) => lit( new THREE.BoxGeometry( 0.15, 0.2, 0.2 ).translate( x, 0.6, 1.13 ) ) ) ],
	manor: () => { const roof = ( w, h, d, x, y, z ) => part( new THREE.ConeGeometry( 0.72, 1, 4 ).rotateY( Math.PI / 4 ).scale( w, h, d ).translate( x, y + h / 2, z ), 0x2a2145, 0 ), win = ( x, y, z, w = 0.7, h = 1.1 ) => lit( new THREE.BoxGeometry( w, h, 0.14 ).translate( x, y, z ) ); return [ part( new THREE.BoxGeometry( 6, 5.4, 5 ).translate( 0, 2.5, 0 ), 0x5d4a78, 0 ), roof( 7, 3.4, 6, 0, 5.2, 0 ), part( new THREE.BoxGeometry( 2.5, 8.6, 2.5 ).translate( 3, 4.1, 1.4 ), 0x6a5588, 0 ), roof( 3.3, 4.4, 3.3, 3, 8.4, 1.4 ), part( new THREE.BoxGeometry( 0.7, 2.4, 0.7 ).translate( - 1.9, 7.2, - 0.6 ), 0x453a5e, 0 ), part( new THREE.BoxGeometry( 1.2, 2.1, 0.2 ).translate( - 0.4, 1, 2.52 ), 0x2b1d33, 0 ), win( - 2, 3.7, 2.5 ), win( - 0.4, 3.7, 2.5 ), win( - 2.1, 1.5, 2.5 ), win( 3, 6.6, 2.65 ), win( 3, 3.6, 2.65, 0.8, 1.4 ), ...[ - 1.4, 1 ].map( ( x ) => win( x, 3.4, - 2.5 ) ) ]; },
	fence: () => [ ...Array.from( { length: 9 }, ( _, i ) => part( new THREE.CylinderGeometry( 0.05, 0.05, 1.7, 5 ).translate( - 2 + i * 0.5, 0.8, 0 ), 0x221a35, 0 ) ), ...Array.from( { length: 9 }, ( _, i ) => part( new THREE.ConeGeometry( 0.1, 0.3, 5 ).translate( - 2 + i * 0.5, 1.78, 0 ), 0x221a35, 0 ) ), ...[ 0.45, 1.35 ].map( ( y ) => part( new THREE.BoxGeometry( 4.2, 0.08, 0.08 ).translate( 0, y, 0 ), 0x221a35, 0 ) ) ],
	// (the meadow: sheep, bales, a cottage, a bridge, reeds, lily pads)
	sheep: () => [ part( lump( 0.75, 6 ).scale( 0.95, 0.85, 1.3 ).translate( 0, 1.05, 0 ), 0xfffaf0, 0 ), part( new THREE.SphereGeometry( 0.34, 9, 7 ).scale( 0.85, 1, 1.25 ).translate( 0, 1.35, 1.1 ), 0x3a3238, 0 ), part( new THREE.SphereGeometry( 0.3, 7, 5 ).translate( 0, 1.66, 0.95 ), 0xfffaf0, 0 ), ...[ - 1, 1 ].map( ( s ) => part( new THREE.SphereGeometry( 0.16, 6, 4 ).scale( 1.7, 0.6, 0.8 ).translate( s * 0.38, 1.45, 1 ), 0x3a3238, 0 ) ), ...[ [ - 0.35, 0.5 ], [ 0.35, 0.5 ], [ - 0.35, - 0.5 ], [ 0.35, - 0.5 ] ].map( ( [ x, z ] ) => part( new THREE.CylinderGeometry( 0.1, 0.09, 0.8, 5 ).translate( x, 0.35, z ), 0x3a3238, 0 ) ) ],
	bale: () => [ part( new THREE.CylinderGeometry( 0.95, 0.95, 1.5, 16 ).rotateZ( Math.PI / 2 ).translate( 0, 0.95, 0 ), 0xe9bf55, 0 ), ...[ - 0.4, 0.4 ].map( ( x ) => part( new THREE.CylinderGeometry( 0.98, 0.98, 0.1, 16, 1, true ).rotateZ( Math.PI / 2 ).translate( x, 0.95, 0 ), 0xb5823a, 0 ) ) ],
	cottage: () => { const roof = new THREE.CylinderGeometry( 1, 1, 7, 3, 1 ).rotateX( Math.PI / 2 ).rotateZ( Math.PI ).rotateY( Math.PI / 2 ).scale( 1, 1.5, 3.1 ).translate( 0, 3.85, 0 ), box = ( w, h, d, x, y, z, c ) => part( new THREE.BoxGeometry( w, h, d ).translate( x, y, z ), c, 0 ); return [ box( 6, 3.4, 4.4, 0, 1.5, 0, 0xfff1d8 ), part( faceted( roof ), 0xd8452f, 0 ), box( 0.8, 2.4, 0.8, 1.9, 5.2, - 0.6, 0x9a6a55 ), box( 1.1, 2.1, 0.16, 0, 0.95, 2.22, 0x7a4a2b ), ...[ - 1.9, 1.9 ].flatMap( ( x ) => [ box( 1.1, 1, 0.12, x, 1.8, 2.21, 0x6fc3ea ), box( 1.4, 0.26, 0.4, x, 1.15, 2.3, 0xff5f8e ) ] ) ]; },
	bridge: () => { const at = ( t ) => 2.1 * Math.cos( t * Math.PI / 2 ), box = ( w, h, d, x, y, z, a, c ) => part( new THREE.BoxGeometry( w, h, d ).rotateZ( a ).translate( x, y, z ), c, 0 ), bits = []; for ( let i = 0; i < 22; i ++ ) { const t = ( i + 0.5 ) / 11 - 1, x = t * 11, a = Math.atan( - 2.1 * Math.PI / 2 / 11 * Math.sin( t * Math.PI / 2 ) ); bits.push( box( 0.92, 0.22, 3.4, x, at( t ), 0, a, i % 2 ? 0xb07a45 : 0xc48c54 ) ); for ( const s of [ - 1.6, 1.6 ] ) { bits.push( box( 1.06, 0.16, 0.16, x, at( t ) + 1.15, s, a, 0x8a5a33 ) ); if ( i % 3 === 0 ) bits.push( box( 0.2, 1.2, 0.2, x, at( t ) + 0.6, s, 0, 0x8a5a33 ) ); } } for ( const x of [ - 4.5, 4.5 ] ) for ( const s of [ - 1.4, 1.4 ] ) bits.push( box( 0.35, 6, 0.35, x, - 1.4, s, 0, 0x7a4f2e ) ); return bits; },
	reeds: () => [ [ 0, 0, 2, 0.05 ], [ 0.3, 0.2, 1.6, - 0.12 ], [ - 0.28, 0.12, 1.8, 0.14 ], [ 0.1, - 0.3, 1.4, 0.2 ], [ - 0.15, - 0.25, 1.7, - 0.08 ] ].flatMap( ( [ x, z, h, a ], i ) => [ part( new THREE.ConeGeometry( 0.07, h, 4 ).translate( 0, h / 2, 0 ).rotateZ( a ).translate( x, 0, z ), 0x5f9a3c, 0 ), ...( i < 3 ? [ part( new THREE.CylinderGeometry( 0.1, 0.1, 0.45, 6 ).translate( 0, h * 0.92, 0 ).rotateZ( a ).translate( x, 0, z ), 0x7a4a28, 0 ) ] : [] ) ] ),
	lily: () => [ part( new THREE.CylinderGeometry( 0.95, 0.95, 0.08, 14, 1, false, 0.25, 5.8 ), 0x3f9a45, 0 ), part( new THREE.ConeGeometry( 0.42, 0.42, 7 ).rotateX( Math.PI ).translate( 0.15, 0.28, 0.1 ), 0xffffff, 1 ), part( new THREE.SphereGeometry( 0.16, 6, 4 ).translate( 0.15, 0.5, 0.1 ), 0xffd23f, 0 ) ],
	// (the canyon: a dry bush, a saloon, a shop, a water tower, the way into a mine, an arch of rock)
	bush: () => [ [ 0, 0, 0.7 ], [ 0.7, 0.3, 0.5 ], [ - 0.5, 0.5, 0.45 ] ].map( ( [ x, z, k ], i ) => part( lump( k, 4 + i, 1 ).scale( 1, 0.75, 1 ).translate( x, k * 0.5, z ), 0xffffff, 1 ) ),
	saloon: () => { const b = ( w, h, d, x, y, z, c, own = 0 ) => part( new THREE.BoxGeometry( w, h, d ).translate( x, y, z ), c, own ); return [ b( 8, 5.6, 6, 0, 2.7, 0, 0xb5703f ), b( 8.6, 3, 0.3, 0, 6.2, 3, 0xc98a4e ), b( 5.4, 1.2, 0.36, 0, 6.5, 3.06, 0xf6e6c4 ), b( 4.4, 0.36, 0.4, 0, 6.5, 3.1, 0x8e2f26 ), b( 9, 0.4, 0.5, 0, 7.8, 3, 0x7a4a2b ), b( 8.8, 0.24, 2.4, 0, 3.2, 4.1, 0x8e2f26 ), b( 8.8, 0.3, 2.4, 0, 0.1, 4.1, 0x8a5a33 ), ...[ - 4.1, - 1.5, 1.5, 4.1 ].map( ( x ) => b( 0.22, 3.2, 0.22, x, 1.6, 5.1, 0xf3e3cf ) ), b( 1.5, 2.3, 0.2, 0, 1.3, 3.02, 0x5a2a20 ), ...[ - 2.6, 2.6 ].flatMap( ( x ) => [ lit( new THREE.BoxGeometry( 1.3, 1.2, 0.2 ).translate( x, 1.7, 3.02 ) ), lit( new THREE.BoxGeometry( 1.1, 1, 0.2 ).translate( x, 4.3, 3.02 ) ) ] ) ]; },
	store: () => { const b = ( w, h, d, x, y, z, c, own = 0 ) => part( new THREE.BoxGeometry( w, h, d ).translate( x, y, z ), c, own ); return [ b( 5.4, 3.8, 5, 0, 1.8, 0, 0xffffff, 1 ), b( 5.8, 2, 0.3, 0, 4.4, 2.5, 0xffffff, 1 ), b( 3.8, 0.9, 0.36, 0, 4.5, 2.56, 0xf6e6c4 ), b( 6.1, 0.3, 0.45, 0, 5.5, 2.5, 0x6a4028 ), b( 6, 0.2, 1.8, 0, 2.8, 3.3, 0x8a5a33 ), ...[ - 2.7, 2.7 ].map( ( x ) => b( 0.2, 2.8, 0.2, x, 1.4, 4, 0xf3e3cf ) ), b( 1.1, 2, 0.2, 0, 1, 2.52, 0x5a2a20 ), ...[ - 1.7, 1.7 ].map( ( x ) => lit( new THREE.BoxGeometry( 1, 1, 0.2 ).translate( x, 1.6, 2.52 ) ) ) ]; },
	tower: () => [ ...[ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].map( ( [ x, z ] ) => part( new THREE.BoxGeometry( 0.32, 5.4, 0.32 ).translate( x * 1.6, 2.4, z * 1.6 ), 0x7a4a2b, 0 ) ), part( new THREE.BoxGeometry( 4.2, 0.3, 4.2 ).translate( 0, 5, 0 ), 0x6a4028, 0 ), part( new THREE.CylinderGeometry( 2.1, 2.2, 3.4, 18 ).translate( 0, 6.8, 0 ), 0xb5703f, 0 ), ...[ 5.7, 7.9 ].map( ( y ) => part( new THREE.CylinderGeometry( 2.24, 2.24, 0.2, 18 ).translate( 0, y, 0 ), 0x4a3a3a, 0 ) ), part( new THREE.ConeGeometry( 2.6, 1.6, 18 ).translate( 0, 9.3, 0 ), 0x8e2f26, 0 ) ],
	mine: () => [ part( lump( 5, 12, 1 ).scale( 1.1, 0.85, 0.8 ).translate( 0, 1.4, - 2.6 ), 0xa8553a, 0 ), part( new THREE.BoxGeometry( 3.2, 3.4, 0.4 ).translate( 0, 1.6, 1.7 ), 0x150d12, 0 ), ...[ - 1.8, 1.8 ].map( ( x ) => part( new THREE.BoxGeometry( 0.5, 3.8, 0.7 ).translate( x, 1.8, 1.8 ), 0x8a5a33, 0 ) ), part( new THREE.BoxGeometry( 4.8, 0.6, 0.8 ).translate( 0, 3.9, 1.8 ), 0x7a4a2b, 0 ), ...[ - 0.6, 0.6 ].map( ( x ) => part( new THREE.BoxGeometry( 0.12, 0.14, 7 ).translate( x, 0.3, 5 ), 0xb9c0ca, 0 ) ), part( new THREE.CylinderGeometry( 1, 0.7, 1.3, 4 ).rotateY( Math.PI / 4 ).translate( 0, 1.3, 5.6 ), 0x5f6a74, 0 ), part( lump( 0.7, 5, 1 ).translate( 0, 1.9, 5.6 ), 0xffc93d, 0 ) ],
	arch: () => { const g = new THREE.TorusGeometry( 5, 1.5, 7, 14, Math.PI ).scale( 1, 1.25, 1 ), n = createNoise3( 8 ), p = g.attributes.position; for ( let i = 0; i < p.count; i ++ ) { const k = 1 + 0.14 * n( p.getX( i ) * 0.4, p.getY( i ) * 0.4, p.getZ( i ) * 0.4 ); p.setXYZ( i, p.getX( i ) * k, p.getY( i ) * k - 0.4, p.getZ( i ) * ( 1 + 0.35 * n( p.getX( i ) * 0.3, 4, 1 ) ) ); } return [ part( faceted( g ), 0xc96a42, 0 ), part( lump( 2.4, 3, 1 ).scale( 1, 0.8, 1 ).translate( - 5, 0.6, 0 ), 0xb0563a, 0 ), part( lump( 2.2, 9, 1 ).scale( 1, 0.7, 1 ).translate( 5, 0.6, 0 ), 0xb0563a, 0 ) ]; },
	// (the snow: spires of ice, an igloo with a fire in, a snowman in a hat and scarf; doors and faces to +z)
	crystals: () => [ [ 0, 0, 0.62, 5.2, 0, 0 ], [ 0.75, 0.25, 0.45, 3.5, 0.32, 0.1 ], [ - 0.7, 0.3, 0.42, 3.1, - 0.36, 0.14 ], [ 0.15, - 0.7, 0.4, 2.7, 0.06, - 0.4 ], [ - 0.2, 0.85, 0.34, 1.9, - 0.1, 0.5 ], [ 1.2, - 0.4, 0.28, 1.5, 0.6, - 0.2 ] ].flatMap( ( [ x, z, w, h, lx, lz ], i ) => [ [ w, w * 0.8, h * 0.74, h * 0.37 - 0.2, 0xffffff, 1 ], [ 0, w, h * 0.26, h * 0.87 - 0.2, 0xeafaff, 0 ] ].map( ( [ r1, r0, k, y, c, own ] ) => part( faceted( new THREE.CylinderGeometry( r1, r0, k, 6, 1, true ).rotateY( i ).translate( 0, y, 0 ).rotateZ( - lx ).rotateX( lz ).translate( x, 0, z ) ), c, own ) ) ),
	igloo: () => {

		const R = 3.1, rows = 6, bits = [], block = ( g, i ) => bits.push( part( faceted( g ), [ 0xf6fbff, 0xd3e4f6, 0xe6f1fc ][ i % 3 ], 0 ) );
		for ( let j = 0; j < rows; j ++ ) { const n = [ 16, 15, 13, 10, 7, 4 ][ j ], a = Math.PI * 2 / n, t = Math.PI / 2 / rows; for ( let i = 0; i < n; i ++ ) block( new THREE.SphereGeometry( R, 2, 1, ( i + j * 0.5 ) * a, a, Math.PI / 2 - ( j + 1 ) * t, t ), i * 2 + j ); }
		for ( let i = 0; i < 7; i ++ ) for ( let k = 0; k < 2; k ++ ) block( new THREE.CylinderGeometry( 1.35, 1.35, 0.95, 1, 1, true, - Math.PI / 2 + i * Math.PI / 7, Math.PI / 7 ).rotateX( - Math.PI / 2 ).scale( 1, 1.15, 1 ).translate( 0, 0, 2.95 + k * 0.95 ), i + k );
		bits.push( part( new THREE.RingGeometry( 0.95, 1.36, 14, 1, 0, Math.PI ).scale( 1, 1.15, 1 ).translate( 0, 0, 4.37 ), 0xf6fbff, 0 ), lit( new THREE.CircleGeometry( 0.97, 14, 0, Math.PI ).scale( 1, 1.15, 1 ).translate( 0, 0, 4.34 ) ) );
		return bits.map( ( g ) => g.translate( 0, 0.1, 0 ) );

	},
	snowman: () => { const ball = ( r, y ) => part( new THREE.SphereGeometry( r, 14, 9 ).translate( 0, y, 0 ), 0xf8fcff, 0 ), dot3 = ( r, x, y, z, c = 0x1c2233 ) => part( new THREE.IcosahedronGeometry( r, 0 ).translate( x, y, z ), c, 0 ); return [ ball( 1.15, 0.95 ), ball( 0.82, 2.45 ), ball( 0.6, 3.6 ), dot3( 0.09, - 0.21, 3.75, 0.54 ), dot3( 0.09, 0.21, 3.75, 0.54 ), ...[ - 0.26, - 0.13, 0, 0.13, 0.26 ].map( ( x ) => dot3( 0.05, x, 3.3 + x * x * 1.6, 0.53 ) ), dot3( 0.09, 0, 2.75, 0.78 ), dot3( 0.09, 0, 2.4, 0.83 ), part( new THREE.ConeGeometry( 0.12, 0.75, 8 ).rotateX( Math.PI / 2 ).translate( 0, 3.58, 0.88 ), 0xff8a2b, 0 ), part( new THREE.TorusGeometry( 0.56, 0.17, 6, 14 ).rotateX( Math.PI / 2 ).translate( 0, 3.08, 0 ), 0xffffff, 1 ), part( new THREE.BoxGeometry( 0.3, 1, 0.14 ).rotateX( - 0.12 ).translate( 0.32, 2.6, 0.84 ), 0xffffff, 1 ), part( new THREE.CylinderGeometry( 0.78, 0.78, 0.09, 18 ).translate( 0, 4.02, 0 ), 0x252a44, 0 ), part( new THREE.CylinderGeometry( 0.5, 0.46, 0.75, 18 ).translate( 0, 4.42, 0 ), 0x252a44, 0 ), part( new THREE.CylinderGeometry( 0.49, 0.49, 0.18, 18, 1, true ).translate( 0, 4.16, 0 ), 0xffffff, 1 ), ...[ - 1, 1 ].flatMap( ( s ) => [ [ 1.3, 0.055, 1.25, 2.95, 0.95 ], [ 0.4, 0.04, 1.6, 3.35, 0.2 ] ].map( ( [ l, r, x, y, a ] ) => part( new THREE.CylinderGeometry( r, r * 1.4, l, 5 ).rotateZ( - s * a ).translate( s * x, y, 0 ), 0x5a3b28, 0 ) ) ) ]; },
	rock: () => [ part( lump( 2.4, 12, 1 ).scale( 1, 1.5, 0.9 ).translate( 0, 1.6, 0 ), 0xffffff, 1 ), part( lump( 1.5, 7, 1 ).translate( 2.2, 0.6, 0.8 ), 0xffffff, 1 ) ]
};

Object.assign( KINDS, hollowKinds( { part, lump, lit } ) );
{ const { hung, vine, ...more } = templeKinds( { part, lump, lit } ), crown = KINDS.canopy; Object.assign( KINDS, more, { canopy: () => hung( crown() ) } ); } // (the jungle's trees: hung with vines)

export function createLand( scene ) {

	const root = new THREE.Group();
	scene.add( root );
	const hollow = createHollow( root ), temple = createTemple( root, { part, bend, toWater } ), smoker = createCaterpillar( root, { part, bend, toWater } );
	// ---- the ground: rings, wider apart further out
	const N = RINGS * ( SEGS + 1 ), pos = new Float32Array( N * 3 ), col = new Float32Array( N * 3 ), idx = [];
	for ( let i = 0; i < RINGS - 1; i ++ ) for ( let j = 0; j < SEGS; j ++ ) { const a = i * ( SEGS + 1 ) + j, b = a + SEGS + 1; idx.push( a, b, a + 1, a + 1, b, b + 1 ); }
	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
	geo.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );
	geo.setAttribute( 'normal', new THREE.BufferAttribute( new Float32Array( N * 3 ), 3 ) );
	geo.setIndex( idx );
	const ground = new THREE.Mesh( geo, toon( { rim: 0.1 } ) );
	// (a canyon's cliffs: layer on layer, each its own colour, not quite level)
	const layered = uniform( 0 );
	ground.material.colorNode = mix( mottled( attribute( 'color', 'vec3' ) ), strata( positionLocal ), smoothstep( 0.9, 0.8, normalLocal.y ).mul( smoothstep( 4, 7, positionLocal.y ) ).mul( layered ) );
	ground.material.emissiveNode = ground.material.emissiveNode.add( glowing( () => hollow.light.mul( attribute( 'color', 'vec3' ).mul( 1.6 ).add( 0.16 ) ) ) );
	ground.receiveShadow = true; ground.frustumCulled = false;
	root.add( ground );
	// ---- a sea to one side (a place's `sea`: how high), a river to the other, tables of checkered earth standing in it with water coming down them
	const deepC = uniform( new THREE.Color() ), shoalC = uniform( new THREE.Color() ), calm = uniform( 0 ); // (a river: little foam)
	const wq = positionWorld.xz, wave = mx_noise_float( vec3( wq.mul( 0.055 ), U.time.mul( 0.35 ) ) ).add( mx_noise_float( vec3( wq.mul( 0.17 ), U.time.mul( 0.6 ) ) ).mul( 0.45 ) );
	const wet = new THREE.Mesh( new THREE.PlaneGeometry( 2 * FAR, 2 * FAR ).rotateX( - Math.PI / 2 ), toon( { rim: 0, colorNode: mix( mix( deepC, shoalC, smoothstep( - 0.12, - 0.06, wave ) ), color( 0xd8f6ff ), smoothstep( 0.44, 0.47, wave.sub( calm ) ) ) } ) );
	wet.material.emissiveNode = wet.material.emissiveNode.add( glowing( () => mix( deepC, shoalC, 0.6 ).mul( 0.55 ).add( hollow.light.mul( 0.3 ) ) ) );
	wet.frustumCulled = false; root.add( wet );
	const box2 = ( v ) => { const d = sin( v.x ).mul( sin( v.y ) ); return smoothstep( - 0.05, 0.05, d ); };
	const tableSide = toon( { rim: 0.1, colorNode: mix( color( 0x9a5526 ), color( 0xe2a052 ), box2( vec2( uv().x.mul( attribute( 'size', 'vec2' ).x ).mul( Math.PI * 2 / 6 ).mul( 0.5 ), positionWorld.y.mul( Math.PI / 5 ) ) ) ) } ), tableTop = toon( { color: 0x58c03a, rim: 0.2 } );
	const TABLES = 14, earthy = new THREE.InstancedMesh( new THREE.CylinderGeometry( 1, 0.94, 1, 32, 1, true ).translate( 0, 0.5, 0 ), tableSide, TABLES ), turf = new THREE.InstancedMesh( new THREE.CylinderGeometry( 1.05, 1.02, 1, 32 ), tableTop, TABLES );
	earthy.geometry.setAttribute( 'size', new THREE.InstancedBufferAttribute( new Float32Array( TABLES * 2 ), 2 ) );
	const pour = uv().y.mul( 5 ).add( U.time.mul( 1.5 ) ), streak = mx_noise_float( vec3( uv().x.mul( 9 ), pour, 2 ) ), falls = new THREE.InstancedMesh( new THREE.CylinderGeometry( 1.035, 1.0, 1, 8, 1, true, - 0.27, 0.54 ).translate( 0, 0.5, 0 ), toon( { rim: 0, colorNode: mix( mix( color( 0x3aa5f2 ), color( 0xa8e4ff ), smoothstep( - 0.1, 0, streak ) ), color( 0xffffff ), max( smoothstep( 0.22, 0.27, streak ), smoothstep( 0.09, 0.05, uv().y ) ) ) } ), TABLES );
	for ( const m of [ earthy, turf, falls ] ) { m.frustumCulled = false; root.add( m ); }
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
	gm.emissiveNode = gm.emissiveNode.add( glowing( () => hollow.light.mul( U.grass.mul( 1.6 ).add( 0.16 ) ).mul( mix( float( 0.6 ), float( 1.1 ), fy ) ) ) );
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
	treeMat.emissiveNode = treeMat.emissiveNode.add( attribute( 'tint', 'vec3' ).mul( smoothstep( 1.02, 1.1, own ).mul( 0.34 ).add( smoothstep( 1.1, 2, own ).mul( 0.7 ) ) ).mul( U.lume ) ); // (what glows)
	for ( const [ k, f ] of Object.entries( KINDS ) ) {

		const g = mergeGeometries( f() ), m = new THREE.InstancedMesh( g, treeMat, MAX );
		g.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( MAX * 3 ), 3 ) );
		m.frustumCulled = false; m.castShadow = true; m.count = 0; m.visible = false;
		root.add( m ); trees[ k ] = m;

	}

	// ---- wild flowers in drifts, each of a colour; windmills
	const FLOWERS = 1500, bloomGeo = mergeGeometries( [ ...[ 0, 1, 2, 3, 4 ].map( ( k ) => part( new THREE.CircleGeometry( 0.17, 5 ).scale( 0.85, 1.15, 1 ).translate( 0, 0.2, 0 ).rotateX( - Math.PI / 2 + 0.25 ).rotateY( k * Math.PI * 0.4 ).translate( 0, 0.5, 0 ), 0xffffff, 1 ) ), part( new THREE.ConeGeometry( 0.1, 0.08, 5 ).translate( 0, 0.55, 0 ), 0xffd23f, 0 ), part( new THREE.ConeGeometry( 0.05, 0.55, 3, 1, true ).translate( 0, 0.27, 0 ), 0x4f8f35, 0 ) ] );
	const flowers = new THREE.InstancedMesh( bloomGeo, treeMat, FLOWERS ); bloomGeo.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( FLOWERS * 3 ), 3 ) ); flowers.frustumCulled = false; root.add( flowers );
	// (which drift is there: how thick, and its colour)
	const drifts = ( n, x, z ) => step( 0.1, 0.22, n( x * 0.032, 30, z * 0.032 ) ) * step( 98, 70, Math.hypot( x, z ) ), hue = ( n, x, z, of ) => of[ Math.min( of.length - 1, Math.max( 0, Math.floor( ( n( x * 0.014, 40, z * 0.014 ) * 0.9 + 0.5 ) * of.length ) ) ) ];
	const mills = new THREE.Group(), millMat = toon( { rim: 0.3, colorNode: attribute( 'color', 'vec3' ), side: THREE.DoubleSide } );
	const tower = mergeGeometries( [ painted( new THREE.CylinderGeometry( 2.1, 3.3, 12, 12 ).translate( 0, 5.4, 0 ), 0xfff4e0 ), painted( new THREE.ConeGeometry( 2.7, 2.6, 12 ).translate( 0, 12.6, 0 ), 0xd8452f ), painted( new THREE.CylinderGeometry( 2.5, 2.7, 0.3, 12 ).translate( 0, 8, 0 ), 0x9a6a3f ), painted( new THREE.BoxGeometry( 1.5, 2.6, 0.3 ).translate( 0, 1.2, 3.1 ), 0x7a4a2b ), painted( new THREE.BoxGeometry( 0.9, 1.1, 0.3 ).translate( 0, 6, 2.55 ), 0x6fc3ea ), painted( new THREE.CylinderGeometry( 0.25, 0.25, 2, 6 ).rotateX( Math.PI / 2 ).translate( 0, 11, 2.6 ), 0x7a4a2b ) ] );
	const sails = mergeGeometries( [ 0, 1, 2, 3 ].flatMap( ( k ) => [ painted( new THREE.BoxGeometry( 0.26, 7.6, 0.2 ).translate( 0, 3.8, 0 ).rotateZ( k * Math.PI / 2 ), 0x7a4a2b ), painted( new THREE.BoxGeometry( 1.7, 5.6, 0.08 ).translate( 0.95, 4.6, 0.05 ).rotateZ( k * Math.PI / 2 ), 0xffffff ), ...[ 2.6, 4, 5.4, 6.8 ].map( ( y ) => painted( new THREE.BoxGeometry( 1.8, 0.14, 0.14 ).translate( 0.95, y, 0.08 ).rotateZ( k * Math.PI / 2 ), 0xc9a06a ) ) ] ) );
	for ( const [ x, z, yaw, k ] of [ [ - 50, 66, 2.5, 1.15 ], [ 62, 84, - 2.5, 1.35 ] ] ) { const g = new THREE.Group(), s = new THREE.Mesh( sails, millMat ), b = new THREE.Mesh( tower, millMat ); s.position.set( 0, 11, 3.7 ); s.frustumCulled = b.frustumCulled = false; g.add( b, s ); g.position.set( x, 0, z ); g.rotation.y = yaw; g.scale.setScalar( k ); g.userData.sails = s; mills.add( g ); }
	root.add( mills );
	// ---- a railway, and a windpump
	const line = createRailway( root ), pump = new THREE.Group(), fan = new THREE.Mesh( mergeGeometries( [ ...Array.from( { length: 12 }, ( _, k ) => painted( new THREE.BoxGeometry( 0.55, 1.5, 0.06 ).rotateY( 0.5 ).translate( 0, 1.25, 0 ).rotateZ( k * Math.PI / 6 ), k % 3 ? 0xf3ead8 : 0xc8342c ) ), painted( new THREE.SphereGeometry( 0.3, 8, 6 ), 0x5a4a44 ) ] ), millMat );
	pump.add( fan, new THREE.Mesh( mergeGeometries( [ ...[ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].map( ( [ x, z ] ) => painted( new THREE.BoxGeometry( 0.2, 9.4, 0.2 ).translate( 0, 4.6, 0 ).applyMatrix4( new THREE.Matrix4().makeShear( 0, 0, - x * 0.13, 0, - z * 0.13, 0 ) ).translate( x * 1.35, 0, z * 1.35 ), 0x7a4a2b ) ), ...[ 2, 4.6, 7 ].map( ( y ) => painted( new THREE.BoxGeometry( 2.8 - y * 0.26, 0.14, 2.8 - y * 0.26 ).translate( 0, y, 0 ), 0x8a5a33 ) ), painted( new THREE.BoxGeometry( 0.08, 1.2, 1.8 ).translate( 0, 9.4, - 1.9 ), 0xc8342c ), painted( new THREE.CylinderGeometry( 1.6, 1.6, 1, 14 ).translate( 3, 0.6, 0 ), 0x8f9aa4 ) ] ), millMat ) );
	fan.position.set( 0, 9.4, 0.7 ); pump.rotation.y = - 2; pump.children.forEach( ( m ) => { m.frustumCulled = false; } ); root.add( pump );

	// ---- space: a planet with a ring, a moon, rocks afloat all about
	const space = new THREE.Group(), far = ( o ) => toon( { rim: 0.5, fog: false, ...o } ), bands = positionLocal.y.div( 150 ).add( mx_noise_float( vec3( positionLocal.x.mul( 0.008 ), positionLocal.y.mul( 0.05 ), positionLocal.z.mul( 0.008 ) ) ).mul( 0.12 ) );
	const planet = new THREE.Mesh( new THREE.SphereGeometry( 150, 48, 32 ), far( { colorNode: mix( color( 0xff9a5c ), color( 0xffe0b0 ), smoothstep( - 0.15, 0.15, sin( bands.mul( 17 ) ) ) ) } ) ), gap = uv().sub( 0.5 ).length().mul( 2 );
	const ring = new THREE.Mesh( new THREE.RingGeometry( 195, 290, 72 ), far( { side: THREE.DoubleSide, colorNode: mix( color( 0xffc9a0 ), color( 0xb58cff ), smoothstep( - 0.1, 0.1, sin( gap.mul( 60 ) ) ) ) } ) );
	ring.rotation.x = Math.PI / 2; planet.add( ring ); planet.position.set( - 420, 190, 1050 ); planet.rotation.set( 0.35, 0, - 0.32 );
	const moon = new THREE.Mesh( lump( 60, 21, 4 ), far( { colorNode: mix( color( 0xbfc4e0 ), color( 0x8a8fb8 ), smoothstep( 0.1, 0.2, mx_noise_float( positionLocal.mul( 0.05 ) ) ) ) } ) ); moon.geometry.computeVertexNormals(); moon.position.set( 560, 60, 620 );
	const drift = new THREE.InstancedMesh( lump( 1, 33, 2 ), toon( { rim: 0.4, colorNode: mix( color( 0x8d8496 ), color( 0x5c5468 ), smoothstep( 0.05, 0.15, mx_noise_float( positionGeometry.mul( 2.4 ) ) ) ) } ), 260 );
	drift.geometry.computeVertexNormals(); drift.frustumCulled = false;
	space.add( planet, moon, drift ); root.add( space );
	// ---- a fair: big wheels, slowly turning
	const wheels = new THREE.Group(), WR = 21, bits = [], COL = [ 0xe8362f, 0xffb52e, 0x2f7fe8, 0x21b8a6, 0x8f4dff, 0xff5fa2 ];
	for ( const z of [ - 1.6, 1.6 ] ) { bits.push( painted( new THREE.TorusGeometry( WR, 0.32, 6, 48 ).translate( 0, 0, z ), 0xfff3dd ), painted( new THREE.TorusGeometry( WR * 0.62, 0.2, 5, 40 ).translate( 0, 0, z ), 0xe5383b ) ); for ( let k = 0; k < 12; k ++ ) bits.push( painted( new THREE.BoxGeometry( 0.26, WR, 0.2 ).translate( 0, WR / 2, z ).rotateZ( k * Math.PI / 6 ), COL[ k % 6 ] ) ); for ( let k = 0; k < 48; k ++ ) bits.push( painted( new THREE.SphereGeometry( 0.42, 6, 4 ).translate( 0, WR, z * 1.3 ).rotateZ( k * Math.PI / 24 ), 0xffe98a ) ); }
	const spokes = mergeGeometries( bits ), wheelMat = toon( { rim: 0.4, colorNode: attribute( 'color', 'vec3' ).mul( 1.25 ) } );
	const cabin = mergeGeometries( [ painted( new THREE.CylinderGeometry( 1.5, 1.2, 1.5, 10 ).translate( 0, - 2.2, 0 ), 0xffffff ), painted( new THREE.ConeGeometry( 1.9, 1.1, 10 ).translate( 0, - 0.2, 0 ), 0xffd23f ) ] );
	const legs = mergeGeometries( [ - 1, 1 ].flatMap( ( s ) => [ - 3, 3 ].map( ( z ) => painted( new THREE.CylinderGeometry( 0.45, 0.7, WR * 1.45, 7 ).translate( 0, - WR * 0.72, 0 ).rotateZ( s * 0.36 ).translate( 0, 0, z ), 0xf7efe4 ) ) ) );
	const spots3 = [ [ - 95, 120, 0.5 ], [ 105, 60, - 0.7 ], [ - 85, - 60, 1.9 ], [ 60, 175, 0 ] ];
	for ( const [ x, z, a ] of spots3 ) {

		const w = new THREE.Group(), turn = new THREE.Mesh( spokes, wheelMat ), cabs = new THREE.InstancedMesh( cabin, toon( { rim: 0.4, colorNode: attribute( 'color', 'vec3' ) } ), 12 ), M = new THREE.Matrix4();
		w.position.set( x, 0, z ); w.rotation.y = a; cabs.frustumCulled = turn.frustumCulled = false;
		const set = () => { const t = U.time.value * 0.13 + x; turn.rotation.z = t; for ( let k = 0; k < 12; k ++ ) cabs.setMatrixAt( k, M.makeTranslation( Math.sin( - t + k * Math.PI / 6 ) * WR, Math.cos( - t + k * Math.PI / 6 ) * WR, 0 ) ); cabs.instanceMatrix.needsUpdate = true; };
		set(); wheels.add( w ); w.add( turn, cabs, new THREE.Mesh( legs, wheelMat ) ); w.userData.turn = set;

	}
	root.add( wheels );

	// ---- the sky: clouds far below and about, balloons between them, a plane
	const sky = new THREE.Group(), puff = mergeGeometries( [ [ 0, 0, 0, 1 ], [ 1.05, - 0.12, 0.1, 0.72 ], [ - 1, - 0.15, - 0.1, 0.76 ], [ 0.3, - 0.1, 0.75, 0.68 ], [ - 0.35, - 0.12, - 0.7, 0.66 ], [ 1.75, - 0.25, - 0.1, 0.42 ], [ - 1.7, - 0.28, 0.15, 0.45 ] ].map( ( [ x, y, z, r ] ) => new THREE.IcosahedronGeometry( r, 3 ).scale( 1, 0.72, 1 ).translate( x, y, z ) ) );
	const puffs = new THREE.InstancedMesh( puff, toon( { rim: 0.3, colorNode: mix( color( 0xb9d3f2 ), color( 0xffffff ), smoothstep( - 0.5, 0.25, normalGeometry.y ) ) } ), 360 );
	const gore = Array.from( { length: 10 }, ( _, i ) => part( new THREE.SphereGeometry( 5, 3, 14, i * Math.PI / 5, Math.PI / 5, 0, 2.5 ).scale( 1, 1.12, 1 ).translate( 0, 9, 0 ), 0xffffff, i % 2 ) );
	const aloft = new THREE.InstancedMesh( mergeGeometries( [ ...gore, part( new THREE.CylinderGeometry( 3, 1, 2.6, 14, 1, true ).translate( 0, 3.4, 0 ), 0xffc93d, 0 ), part( new THREE.BoxGeometry( 1.7, 1.3, 1.7 ), 0x9a5b34, 0 ), ...[ - 0.7, 0.7 ].flatMap( ( x ) => [ - 0.7, 0.7 ].map( ( z ) => part( new THREE.CylinderGeometry( 0.05, 0.05, 2, 4 ).translate( x, 1.4, z ), 0x6b4529, 0 ) ) ) ] ), treeMat, 16 );
	aloft.geometry.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( 48 ), 3 ) ); puffs.frustumCulled = aloft.frustumCulled = false; const floats = [];
	const drifting = () => { const t = U.time.value; floats.forEach( ( [ x, y, z, k ], i ) => aloft.setMatrixAt( i, m4.makeScale( k, k, k ).setPosition( x + 5 * Math.sin( t * 0.05 + i ), y + 2 * Math.sin( t * 0.3 + i * 2 ), z ) ) ); aloft.instanceMatrix.needsUpdate = true; };
	// a little plane that flies round it all, its propeller turning and a trail of puffs behind it
	const plane = new THREE.Group(), prop = new THREE.Mesh( mergeGeometries( [ 0, 1 ].map( ( k ) => part( new THREE.BoxGeometry( 0.28, 5, 0.1 ).rotateZ( k * Math.PI / 2 ), 0x3a4152, 0 ) ) ), treeMat );
	plane.add( prop, new THREE.Mesh( mergeGeometries( [
		part( new THREE.CylinderGeometry( 1.15, 0.45, 8.4, 14 ).rotateX( Math.PI / 2 ), 0xf4583e, 0 ), part( new THREE.CylinderGeometry( 1.25, 1.2, 1.5, 14 ).rotateX( Math.PI / 2 ).translate( 0, 0, 4.7 ), 0xffd23f, 0 ), part( new THREE.SphereGeometry( 0.42, 10, 8 ).translate( 0, 0, 5.6 ), 0xffffff, 0 ),
		...[ - 0.75, 2 ].map( ( y ) => part( new THREE.BoxGeometry( 13, 0.24, 2.1 ).translate( 0, y, 1.6 ), 0xffd23f, 0 ) ), ...[ - 4.6, 4.6 ].flatMap( ( x ) => [ 1, 2.2 ].map( ( z ) => part( new THREE.CylinderGeometry( 0.09, 0.09, 2.7, 5 ).translate( x, 0.62, z ), 0xffffff, 0 ) ) ),
		part( new THREE.BoxGeometry( 4.8, 0.2, 1.4 ).translate( 0, 0.2, - 3.8 ), 0xffd23f, 0 ), part( new THREE.BoxGeometry( 0.2, 1.9, 1.5 ).translate( 0, 1.1, - 3.9 ), 0xffd23f, 0 ),
		part( new THREE.SphereGeometry( 0.62, 10, 8 ).translate( 0, 1.25, - 0.6 ), 0x9a5b34, 0 ), ...[ - 1.1, 1.1 ].map( ( x ) => part( new THREE.CylinderGeometry( 0.55, 0.55, 0.35, 12 ).rotateZ( Math.PI / 2 ).translate( x, - 1.75, 2.6 ), 0x3a4152, 0 ) )
	] ), treeMat ) );
	prop.position.z = 5.55; plane.rotation.order = 'YXZ'; plane.scale.setScalar( 2.4 ); for ( const o of plane.children ) o.geometry.setAttribute( 'tint', new THREE.BufferAttribute( new Float32Array( o.geometry.attributes.position.count * 3 ), 3 ) );
	const wake = new THREE.InstancedMesh( new THREE.IcosahedronGeometry( 1, 2 ), puffs.material, 16 ); wake.frustumCulled = false;
	const flight = ( t, o ) => { const a = t * 0.13; return o.set( Math.sin( a ) * 210, 34 + 8 * Math.sin( a * 2 + 1 ), Math.cos( a ) * ( 210 + longer ) ); /* (outside the balloons) */ }, p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
	const flying = () => {

		const t = U.time.value; flight( t, p0 ); flight( t + 0.1, p1 ).sub( p0 ); plane.position.copy( p0 ); prop.rotation.z = t * 26;
		plane.rotation.set( - Math.atan2( p1.y, Math.hypot( p1.x, p1.z ) ), Math.atan2( p1.x, p1.z ), - 0.38 + 0.06 * Math.sin( t * 0.9 ) );
		// (each puff stays where it was let go, and swells, and is gone)
		for ( let i = 0; i < 16; i ++ ) { const age = ( ( t * 4 ) % 1 + i ) / 4, k = Math.max( 1e-3, ( 0.8 + 0.8 * age ) * Math.min( 1, ( 4 - age ) * 1.5 ) ); flight( t - 0.4 - age, p1 ); wake.setMatrixAt( i, m4.makeScale( k, k, k ).setPosition( p1 ) ); }
		wake.instanceMatrix.needsUpdate = true;

	};
	sky.add( puffs, aloft, plane, wake ); root.add( sky );

	// ---- the city: towers with their windows lit and bands of neon, streets of light far below
	const city = new THREE.Group(), towers = new THREE.InstancedMesh( new THREE.BoxGeometry( 1, 1, 1 ).translate( 0, 0.5, 0 ), new THREE.MeshBasicNodeMaterial(), 190 ), streets = new THREE.Mesh( new THREE.PlaneGeometry( 1, 1 ).rotateX( - Math.PI / 2 ), new THREE.MeshBasicNodeMaterial() );
	towers.geometry.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( 570 ), 3 ) );
	{

		const w = positionWorld, u = mix( w.x, w.z, smoothstep( 0.4, 0.6, normalGeometry.x.abs() ) ), side = float( 1 ).sub( smoothstep( 0.4, 0.6, normalGeometry.y.abs() ) ), at = vec2( u.div( 3.2 ), w.y.div( 4 ) ), f = at.fract(), id = at.floor(), tint = attribute( 'tint', 'vec3' );
		const pane = smoothstep( 0.16, 0.22, f.x ).mul( smoothstep( 0.84, 0.78, f.x ) ).mul( smoothstep( 0.22, 0.3, f.y ) ).mul( smoothstep( 0.8, 0.72, f.y ) ), on = smoothstep( 0.45, 0.5, sin( dot( id, vec2( 12.9898, 78.233 ) ) ).mul( 43758.5453 ).fract() );
		const h = positionGeometry.y, neon = smoothstep( 0.972, 0.978, h ).add( smoothstep( 0.02, 0.012, h.sub( 0.8 ).abs() ) ).clamp( 0, 1 ), far = smoothstep( 520, 140, w.xz.sub( cameraPosition.xz ).length() );
		towers.material.colorNode = mix( color( 0x35105c ), mix( color( 0x1a0c38 ), mix( color( 0xffd58a ), tint, 0.35 ), pane.mul( on ).mul( 0.75 ) ).add( tint.mul( neon ).mul( side ).mul( 1.2 ) ), far.mul( 0.75 ).add( 0.25 ) );
		const g = w.xz.div( 46 ).fract().sub( 0.5 ).abs(), road = smoothstep( 0.45, 0.49, g.x.max( g.y ) );
		streets.material.colorNode = mix( color( 0x35105c ), mix( color( 0x120726 ), color( 0xff5fb8 ), road.mul( 0.8 ) ), far );
		for ( const o of [ towers, streets ] ) { o.material.mrtNode = mrt( { normal: vec4( normalView, 0 ) } ); o.frustumCulled = false; }

	}
	city.add( towers, streets ); root.add( city );

	let theme = null, longer = 0, placed = '', heightAt = () => 0;
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3( 0, 1, 0 ), v = new THREE.Vector3(), s3 = new THREE.Vector3(), cc = new THREE.Color();
	// (how high the ground's drawn there: its triangles cut corners, so on a slope that's not heightAt)
	const ringAt = ( f ) => 110 * f + ( FAR - 110 ) * f ** 3.2, drawnAt = ( x, z ) => {

		const R = Math.hypot( x, z ); let lo = 0, hi = RINGS - 1; while ( hi - lo > 1 ) { const m = lo + hi >> 1; if ( ringAt( m / ( RINGS - 1 ) ) <= R ) lo = m; else hi = m; }
		const j = Math.floor( ( Math.atan2( x, z ) / ( Math.PI * 2 ) + 1 ) % 1 * SEGS ) % SEGS;
		for ( const i of [ lo, lo - 1, lo + 1 ] ) if ( i >= 0 && i < RINGS - 1 ) { const a = i * ( SEGS + 1 ) + j, b = a + SEGS + 1; for ( const [ p, q, s ] of [ [ a, b, a + 1 ], [ a + 1, b, b + 1 ] ] ) { const X = pos[ p * 3 ], Z = pos[ p * 3 + 2 ], bx = pos[ q * 3 ] - X, bz = pos[ q * 3 + 2 ] - Z, cx = pos[ s * 3 ] - X, cz = pos[ s * 3 + 2 ] - Z, D = bx * cz - cx * bz; if ( Math.abs( D ) < 1e-9 ) continue; const u = ( ( x - X ) * cz - cx * ( z - Z ) ) / D, v = ( bx * ( z - Z ) - ( x - X ) * bz ) / D; if ( u >= - 1e-4 && v >= - 1e-4 && u + v <= 1.0001 ) return pos[ p * 3 + 1 ] + u * ( pos[ q * 3 + 1 ] - pos[ p * 3 + 1 ] ) + v * ( pos[ s * 3 + 1 ] - pos[ p * 3 + 1 ] ); } }
		return heightAt( x, z );

	};
	const api = {
		root, ground, line,
		/** what stands on it, for the tests: { kind: [ [ x, z, how big, y ], … ] } */
		get standing() { return Object.fromEntries( Object.entries( trees ).filter( ( [ , m ] ) => m.count ).map( ( [ k, m ] ) => [ k, Array.from( { length: m.count }, ( _, i ) => { m.getMatrixAt( i, m4 ); return [ m4.elements[ 12 ], m4.elements[ 14 ], Math.hypot( m4.elements[ 0 ], m4.elements[ 2 ] ), m4.elements[ 13 ] ]; } ) ] ) ); },
		/** where the jungle's waterfall comes down (about the root) */
		get falls() { return temple.foot; },
		get smoker() { return smoker.spot; },
		get heightAt() { return ( x, z ) => heightAt( x - root.position.x, z - root.position.z ) + root.position.y; },
		/** stage: for one longer than the valley, that's drawn out as far */
		set( T, stage = null ) {

			const more = stage ? Math.max( 0, Math.ceil( ( ( stage.box.z1 - stage.box.z0 ) / 2 - ( T.land === 'mesas' ? 50 : 110 ) ) / 10 ) * 10 ) : 0; // (mesas stand nearer)
			// (a fair's wheels: each further out, till no track is near it)
			const wide = [];
			if ( T.land === 'fair' ) for ( const [ x, z ] of spots3 ) {

				const l = Math.hypot( x, z ), b = stage?.box, cx = b ? ( b.x0 + b.x1 ) / 2 : 0, cz = b ? ( b.z0 + b.z1 ) / 2 : 0; let k = 1;
				const near = () => stage?.groups.some( ( g ) => { if ( g.deco ) return false; for ( let i = 0; i < g.pos.length; i += 27 ) if ( Math.hypot( g.pos[ i ] + g.x - cx - x * k, g.pos[ i + 2 ] + g.z - cz - z * k ) < WR + 9 ) return true; return false; } );
				while ( k < 6 && near() ) k += 6 / l;
				wide.push( [ x * k, z * k ] );

			}
			const as = wide.join() + ( T.temple ? temple.plan( stage ) : '' ) + ( T.hollow ? smoker.plan( stage, DEEP ) : '' );
			if ( theme === T && longer === more && placed === as ) return;
			theme = T; longer = more; placed = as;
			wide.forEach( ( [ x, z ], i ) => { wheels.children[ i ].position.x = x; wheels.children[ i ].position.z = z; } );
			const none = T.land === 'space' || T.land === 'sky' || T.land === 'casino';
			ground.visible = grass.visible = ! none; space.visible = T.land === 'space'; sky.visible = T.land === 'sky'; city.visible = T.land === 'casino'; wheels.visible = T.land === 'fair';
			if ( sky.visible ) {

				const r = mulberry32( 17 ); floats.length = 0;
				for ( let i = 0; i < 360; i ++ ) { // (most of them a floor far down, the rest higher and out to the sides)

					const low = i < 270, a = r() * 6.283, d = low ? 520 * Math.sqrt( r() ) : 130 + 380 * r(), x = Math.sin( a ) * d, z = Math.cos( a ) * d, k = low ? 16 + 26 * r() : 7 + 14 * r();
					puffs.setMatrixAt( i, m4.compose( v.set( x, low ? - 62 - 14 * r() : - 25 + 100 * r(), z + Math.sign( z ) * more * ( low ? r() : 1 ) ), q.setFromAxisAngle( up, r() * 6.283 ), s3.set( k, k * ( low ? 0.55 : 0.75 ), k ) ) );

				}
				puffs.instanceMatrix.needsUpdate = true;
				for ( let i = 0; i < 16; i ++ ) { const x = ( i % 2 ? 1 : - 1 ) * ( 55 + 130 * r() ), z = ( ( i + 0.5 ) / 16 * 2 - 1 ) * ( 150 + more ); floats.push( [ x, - 8 + 50 * r(), z, 0.9 + 0.9 * r() ] ); cc.set( [ 0xf4583e, 0x2f7fe8, 0x8f4dff, 0x21b8a6, 0xff5fa2, 0xff8a1f ][ i % 6 ] ).toArray( aloft.geometry.attributes.tint.array, i * 3 ); }
				aloft.geometry.attributes.tint.needsUpdate = true; drifting(); flying();

			}
			if ( city.visible ) {

				const r = mulberry32( 77 );
				for ( let i = 0; i < 190; i ++ ) {

					const a = r() * 6.283, d = 120 + 330 * r(), x = Math.sin( a ) * d, z = Math.cos( a ) * d, w = 14 + 18 * r(), tall = 60 + 130 * r() * Math.min( 1, d / 260 );
					towers.setMatrixAt( i, m4.makeScale( w, tall, 14 + 18 * r() ).setPosition( x, - 95, z + Math.sign( z ) * more ) ); cc.set( [ 0xff2f92, 0x35d6ff, 0xffc73a, 0x9d5cff, 0x3dffa2 ][ i % 5 ] ).toArray( towers.geometry.attributes.tint.array, i * 3 );

				}
				towers.instanceMatrix.needsUpdate = towers.geometry.attributes.tint.needsUpdate = true;
				streets.position.y = - 95; streets.scale.set( 1100, 1, 1100 + more * 2 );

			}
			if ( space.visible ) { // (rocks about the stage, none near it)

				const r = mulberry32( 7 ); let c = 0;
				while ( c < 260 ) { const a = r() * 6.283, d = 95 + 330 * r() ** 1.4, x = Math.sin( a ) * d, z = Math.cos( a ) * d; drift.setMatrixAt( c ++, m4.compose( v.set( x, - 60 + 190 * r(), z + Math.sign( z ) * more ), q.setFromAxisAngle( s3.set( r(), r(), r() ).normalize(), r() * 6 ), s3.setScalar( 0.8 + 6 * r() ** 3 ) ) ); }
				drift.instanceMatrix.needsUpdate = true;

			}
			const seed = T.seed ?? { hills: 11, mesas: 23, peaks: 37 }[ T.land ], n = createNoise3( seed ), r = mulberry32( seed );
			heightAt = ( x, z ) => {

				const d = Math.hypot( x, Math.max( 0, Math.abs( z ) - more ) ), roll = 2.2 * n( x * 0.03, 0.4, z * 0.03 ) + 0.7 * n( x * 0.09, 3, z * 0.09 );
				const hills = step( 70, 260, d ) * ( 12 + 34 * ( 0.5 + fbm( n, x * 0.006, 1.5, z * 0.006, { octaves: 3 } ) ) );
				if ( T.land === 'mesas' ) { const m = fbm( n, x * 0.0075, 4, z * 0.0075, { octaves: 3 } ) + step( 200, 700, d ) * 0.35, k = step( 60, 130, d ) * step( 12, 34, toWater( x, z ) ), bed = step( 11, 5.5, toWater( x, z ) ); return ( 0.8 + roll * 0.7 ) * ( 1 - bed ) + ( T.river - 2.6 ) * bed + k * ( 30 * step( 0.02, 0.09, m ) + 34 * step( 0.2, 0.27, m ) + 40 * step( 0.38, 0.45, m ) + 6 * Math.max( 0, m ) ); }
				if ( T.land === 'fair' ) return roll * 0.5 + hills * 0.55 * step( 120, 300, d );
				const mt = ridged( n, x * 0.0035, 7, z * 0.0035, { octaves: 5 } );
				if ( T.sea !== undefined ) { // (down to the sea on one side, from about 40 m out; hills on the other, a river before them)

					const shore = x - 42 - 14 * n( z * 0.012, 5, 2 ), out = step( 0, 34, shore ), bank = Math.abs( x + 62 + 20 * Math.sin( z * 0.013 ) + 8 * n( z * 0.02, 8, 1 ) ), land = 1.2 + roll * 0.7 + hills * step( 10, 60, bank ) + step( 300, 850, d ) * 210 * mt * mt, low = T.sea - 5;
					return ( land + ( low - land ) * step( 13, 6, bank ) ) * ( 1 - out ) + low * out;

				}
				if ( T.river !== undefined ) { const bank = toWater( x, z ), land = 0.8 + roll * 0.7 + ( hills * 0.8 + step( 300, 850, d ) * 95 * mt * mt ) * step( 12, 90, bank ), low = T.river - 2.6; return land + ( low - land ) * step( 11, 5.5, bank ); }
				return roll + ( T.land === 'peaks' ? hills * 0.22 + step( 190, 640, d ) * 95 * mt * mt /* (low enough to leave the sky its lights) */ : hills + step( 300, 850, d ) * 210 * mt * mt );

			};
			if ( T.railway ) heightAt = line.lay( more, heightAt, ( x, z ) => Math.abs( x ) > 20 && toWater( x, z ) > 17 && ! TOWN.some( ( [ , a, b ] ) => Math.hypot( x - a, z - b ) < 24 ), stage?.crossings.length ? 124 : 63 ); // (wide of a stage's own rocks)
			if ( T.temple ) heightAt = temple.level( heightAt );
			const level = T.sea ?? T.river, sand = new THREE.Color(), G = new THREE.Color( T.ground ), K = new THREE.Color( T.rock ), S = new THREE.Color( T.cap );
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
				if ( level !== undefined ) sand.set( T.sand ?? ( T.sea === undefined ? 0xc9b36e : 0xf2d98a ) ).lerp( cc, T.sea === undefined ? step( level + 0.5, level + 1.3, y ) : step( level + 1.6, level + 2.6, y ) ).toArray( col, i * 3 ); // (sand by the water)
				if ( T.land === 'mesas' && steep > 0.3 ) { const band = 0.88 + 0.16 * Math.sin( y * 0.75 ); for ( let k = 0; k < 3; k ++ ) col[ i * 3 + k ] *= band; }

			}
			for ( const a of [ 'position', 'normal', 'color' ] ) geo.attributes[ a ].needsUpdate = true;

			U.grass.value.set( T.grass );
			let g = 0;
			for ( const [ x, z ] of spots ) {

				if ( r() > T.blades ) continue;
				if ( level !== undefined && heightAt( x, z ) < level + ( T.sea === undefined ? 1.2 : 2.2 ) ) continue;
				const dx = heightAt( x + 0.5, z ) - heightAt( x - 0.5, z ), dz = heightAt( x, z + 0.5 ) - heightAt( x, z - 0.5 );
				m4.set( 1, 0, 0, x, dx, 0.62, dz, heightAt( x, z ) - 0.02, 0, 0, 1, z, 0, 0, 0, 1 );
				grass.setMatrixAt( g ++, m4 );

			}
			grass.count = g; grass.instanceMatrix.needsUpdate = true;

			wet.visible = level !== undefined; if ( wet.visible ) { wet.position.y = level; deepC.value.set( T.water?.[ 0 ] ?? 0x1673d8 ); shoalC.value.set( T.water?.[ 1 ] ?? 0x2f9cf0 ); calm.value = T.sea === undefined ? 0.22 : 0; }
			earthy.visible = turf.visible = falls.visible = T.sea !== undefined;
			if ( earthy.visible ) {

				const o = mulberry32( 5 );
				for ( let i = 0; i < TABLES; i ++ ) {

					const near = i < 8, R = ( near ? 13 : 24 ) + 13 * o(), tall = ( near ? 17 : 34 ) + 16 * o(), x = ( near ? 125 : 230 ) + 55 * o(), z = ( ( near ? i + 0.5 : i - 7.5 ) / ( near ? 8 : 6 ) * 2 - 1 ) * ( 170 + more ) + 16 * o(), turn = q.setFromAxisAngle( up, Math.atan2( - x, - z * 0.4 ) );
					earthy.setMatrixAt( i, m4.compose( v.set( x, T.sea - 2, z ), turn, s3.set( R, tall, R ) ) ); turf.setMatrixAt( i, m4.compose( v.set( x, T.sea - 2 + tall, z ), turn, s3.set( R, 2.2, R ) ) ); falls.setMatrixAt( i, m4.compose( v.set( x, T.sea - 2, z ), turn, s3.set( R, tall + 1.2, R ) ) );
					earthy.geometry.attributes.size.setXY( i, Math.round( R * 2.2 / 2 ) * 2, tall );

				}
				for ( const m of [ earthy, turf, falls ] ) m.instanceMatrix.needsUpdate = true; earthy.geometry.attributes.size.needsUpdate = true;

			}
			for ( const w of wheels.children ) w.position.y = heightAt( w.position.x, w.position.z ) + WR * 1.32;
			// (at a fair everything has its own ground, tents most: nothing grows through a tent)
			const WIDE = { tent: 5.6, stall: 2.6, balloons: 1.8, round: 3, lolly: 2.1, cane: 2.4, gumdrops: 2.5, floss: 2.4, cupcake: 2.6, bare: 3.4, grave: 2.6, pumpkin: 1.5, manor: 6.5, fence: 2.4, snowpine: 2, crystals: 1.9, igloo: 4.6, snowman: 1.7, pine: 1.9, sheep: 1.3, bale: 1.4, cottage: 5, cactus: 1.7, bush: 1.2, rock: 3.6, palm: 2, saloon: 6.5, store: 4.5, tower: 3.5, mine: 5, arch: 7, bridge: 9, reeds: 0.1, lily: 0.1, shroom: 2.2, puffs: 1.6, giant: 5, trunk: 8, house: 5.5, lantern: 1.4, snail: 1.6, frog: 0.8, stone: 0.1, cascade: 8, temple: 24, totem: 2.4, totem2: 2.4, column: 1.6, stump: 2.6, ruin: 5.5, head: 4, cliff: 14, torch: 1, canopy: 2.6, fern: 1, blossom: 1.2 }, put = [];
			const count = Object.fromEntries( Object.keys( trees ).map( ( k ) => [ k, 0 ] ) );
			flowers.visible = !! T.flowers; mills.visible = !! T.farm; pump.visible = line.root.visible = !! T.railway; layered.value = T.strata ?? 0;
			const set = ( kind, x, z, yaw = r() * 6.283, big = 1, y = drawnAt( x, z ) - 0.1, c = 0xffffff ) => { const m = trees[ kind ], i = count[ kind ] ++; m.setMatrixAt( i, m4.compose( v.set( x, y, z ), q.setFromAxisAngle( up, yaw ), s3.setScalar( big ) ) ); cc.set( c ).toArray( m.geometry.attributes.tint.array, i * 3 ); put.push( [ x, z, WIDE[ kind ] * big ] ); };
			if ( T.railway ) { // (a town by the water, a mine, and the line round it all)

				line.build( heightAt );
				for ( const [ kind, x, z, yaw, c ] of TOWN ) set( kind, x, z, yaw, 1, undefined, c );
				for ( const [ x, z, b ] of [ [ 30, 60, 1.1 ], [ - 42, - 26, 1.2 ], [ 36, - 58, 0.9 ], [ - 40, - 52, 1 ], [ - 24, - 44, 1.1 ], [ 24, 14, 0.9 ] ] ) if ( count.arch < 3 && line.off( x, z ) > 7.5 * b + 3 && toWater( x, z ) > 13 && [ 0, 1.6, 3.2, 4.8 ].every( ( a ) => heightAt( x + 7 * Math.sin( a ), z + 7 * Math.cos( a ) ) < 5 ) ) set( 'arch', x, z, undefined, b );
				for ( const [ x, z ] of [ [ - 42, 14 ], [ - 30, 37 ], [ - 14, 30 ], [ - 38, 8 ], [ - 25, 3 ] ] ) set( 'palm', x, z, undefined, 0.85 + 0.3 * r(), undefined, 0x5fae4a );
				pump.position.set( 53, heightAt( 53, 24 ) - 0.2, 24 ); put.push( [ 53, 24, 4 ] );

			}
			if ( T.farm ) { // (the farm: set down by hand, the rest grows round it)

				for ( const w of mills.children ) { w.position.y = heightAt( w.position.x, w.position.z ) - 0.4; put.push( [ w.position.x, w.position.z, 7 ] ); }
				const bz = 34, bx = bend( bz ), across = Math.atan( 0.912 * Math.cos( bz * 0.024 + 1.92 ) ), c = Math.cos( across ), s = Math.sin( across ); // (square to the river)
				set( 'bridge', bx, bz, across, 1, ( heightAt( bx + 11 * c, bz - 11 * s ) + heightAt( bx - 11 * c, bz + 11 * s ) ) / 2 );
				set( 'cottage', - 38, 50, 2.4 ); set( 'cottage', 56, 58, - 2.2, 1.1 );
				for ( const [ x, z ] of [ [ - 24, 47 ], [ 27, 6 ], [ - 38, - 14 ], [ 48, 36 ] ] ) for ( let i = 0, k = 0; i < 40 && k < 5; i ++ ) { const X = x + 13 * ( r() - 0.5 ), Z = z + 13 * ( r() - 0.5 ); if ( toWater( X, Z ) < 11 || put.some( ( o ) => Math.hypot( X - o[ 0 ], Z - o[ 1 ] ) < 1.4 + o[ 2 ] ) ) continue; set( 'sheep', X, Z, undefined, 0.9 + 0.35 * r() ); k ++; }
				for ( const [ x, z ] of [ [ - 44, 40 ], [ - 41, 37 ], [ - 47, 36 ], [ 66, 66 ], [ 63, 69 ] ] ) set( 'bale', x, z );
				for ( let i = 0; i < 16; i ++ ) { const a = i * 2.4, d = 3 + 7 * r(); set( 'lily', POND[ 0 ] + d * Math.sin( a ), POND[ 1 ] + d * Math.cos( a ), undefined, 0.7 + 0.6 * r(), level + 0.12, i % 2 ? 0xffb3d0 : 0xffffff ); }
				for ( let i = 0; i < 2600 && count.reeds < 170; i ++ ) { const x = ( r() - 0.5 ) * 130, z = ( r() - 0.5 ) * 200, y = heightAt( x, z ); if ( y > level - 0.5 && y < level + 0.35 && n( x * 0.07, 50, z * 0.07 ) > - 0.05 ) set( 'reeds', x, z, undefined, 0.8 + 0.6 * r() ); }

			}
			smoker.show( !! T.hollow ); if ( T.hollow ) smoker.furnish( { put, ground: drawnAt } );
			if ( T.hollow ) hollow.furnish( { set, put, ground: drawnAt, wet: toWater, bend, POND, level, more, leaves: T.leaves } );
			temple.show( !! T.temple ); if ( T.temple ) {

				temple.furnish( { set, put, ground: drawnAt, level } );
				for ( let i = 0; i < 9; i ++ ) { const a = i * 2.4, d = 3 + 6 * r(); set( 'lily', POND[ 0 ] + d * Math.sin( a ), POND[ 1 ] + d * Math.cos( a ), undefined, 0.8 + 0.6 * r(), level + 0.12, i % 2 ? 0xff7fb8 : 0xffffff ); }

			}
			if ( flowers.visible ) {

				let f = 0; const tint = flowers.geometry.attributes.tint;
				for ( let i = 0; i < 26000 && f < FLOWERS; i ++ ) {

					const a = r() * 6.283, d = 95 * Math.sqrt( r() ), x = Math.sin( a ) * d, z = Math.cos( a ) * d;
					if ( r() > drifts( n, x, z ) ) continue;
					const y = heightAt( x, z ), k = ( 0.85 + 0.35 * r() ) * step( 98, 78, d ); if ( y < level + 1 || put.some( ( o ) => o[ 2 ] > 4 && Math.hypot( x - o[ 0 ], z - o[ 1 ] ) < o[ 2 ] - 1 ) ) continue;
					flowers.setMatrixAt( f, m4.compose( v.set( x, y - 0.05, z ), q.setFromAxisAngle( up, r() * 6.283 ), s3.setScalar( k ) ) );
					cc.set( r() < 0.12 ? T.flowers[ Math.floor( r() * T.flowers.length ) ] : hue( n, x + 5 * r(), z + 5 * r(), T.flowers ) ).toArray( tint.array, f * 3 ); f ++;

				}
				flowers.count = f; flowers.instanceMatrix.needsUpdate = tint.needsUpdate = true;

			}
			for ( let i = 0; i < ( none ? 0 : 2600 ); i ++ ) {

				const d = 26 + 430 * r() ** 1.5, a = r() * 6.283, x = Math.sin( a ) * d, z = Math.cos( a ) * d, by = T.near && Math.abs( x ) < 32 && Math.abs( z ) < 85 + more ? T.near : T.trees, kind = by[ Math.floor( r() * by.length ) ], big = ( 0.75 + r() * 0.6 ) * ( kind === 'crystals' && d > 75 ? 2.1 : 1 ), faces = kind === 'igloo' || kind === 'snowman';
				if ( n( x * 0.02, 20, z * 0.02 ) < 0.02 - ( T.thick ?? 0 ) || count[ kind ] >= MAX ) continue;
				const y = heightAt( x, z ); if ( level !== undefined && y < level + 1.4 ) continue;
				if ( Math.abs( heightAt( x + 1.5, z ) - y ) > 1.4 || Math.abs( heightAt( x, z + 1.5 ) - y ) > 1.4 || ( T.land !== 'mesas' && T.land !== 'peaks' && y > 80 ) ) continue;
				if ( kind === 'snowman' && d > 170 ) continue; // (too far to see)
				if ( kind === 'igloo' && [ [ 4, 0 ], [ - 4, 0 ], [ 0, 4 ], [ 0, - 4 ] ].some( ( [ a, b ] ) => Math.abs( heightAt( x + a, z + b ) - y ) > 0.9 ) ) continue; // (on the level)
				if ( kind === 'shroom' && by === T.near && Math.abs( x ) < 20 ) continue; // (not up through the stage)
				if ( T.land === 'fair' && wide.some( ( [ a, b ] ) => Math.hypot( x - a, z - b ) < 15 ) ) continue;
				if ( T.railway ) { const off = line.off( x, z ); if ( off < 2.6 + WIDE[ kind ] * big || off < 26 && y > line.Y - 2 ) continue; } // (off the line, and off the sides of its cuttings)
				if ( T.land === 'fair' || T.apart ) { const w = WIDE[ kind ] * big; if ( put.some( ( o ) => Math.hypot( x - o[ 0 ], z - o[ 1 ] ) < w + o[ 2 ] ) ) continue; put.push( [ x, z, w ] ); }
				if ( T.temple ) { const w = kind === 'canopy' ? 4 * big : WIDE[ kind ] * big; if ( put.some( ( o ) => Math.hypot( x - o[ 0 ], z - o[ 1 ] ) < w + o[ 2 ] ) ) continue; } // (nothing up through the ruins, nor before them)
				const m = trees[ kind ], c = count[ kind ] ++, tints = kind === 'blossom' ? T.bright : [ 'tent', 'stall', 'balloons', 'snowman' ].includes( kind ) ? T.bright : kind === 'crystals' ? T.crystal : kind === 'pine' || kind === 'snowpine' || kind === 'rock' ? T.pines : T.leaves;
				m.setMatrixAt( c, m4.compose( v.set( x, drawnAt( x, z ) - 0.2, z ), q.setFromAxisAngle( up, faces ? Math.atan2( - x, - 45 ) + r() - 0.5 : r() * 6.283 ), s3.setScalar( big ) ) ); // (faces: to whoever comes rolling)
				cc.set( tints[ Math.floor( r() * tints.length ) ] ).toArray( m.geometry.attributes.tint.array, c * 3 );

			}
			for ( const [ k, m ] of Object.entries( trees ) ) { m.count = count[ k ]; m.visible = count[ k ] > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.tint.needsUpdate = true; }
			if ( T.temple ) temple.sling( api.standing.canopy ?? [] );
			if ( T.hollow ) hollow.shine( trees, count, more, [ [ POND[ 0 ], POND[ 1 ], 17, 0.5, 0x2fe0d0 ], ...( smoker.spot ? [ [ smoker.spot.x, smoker.spot.z, 15, 0.9, 0xff6ad0 ] ] : [] ) ] ); else hollow.off();

		},
		/** under this stage */
		update( b = null ) { temple.update(); if ( theme?.hollow ) { hollow.near( b, root.position ); smoker.update( b, root.position ); } if ( sky.visible ) { drifting(); flying(); } if ( wheels.visible ) for ( const w of wheels.children ) w.userData.turn(); if ( pump.visible ) { line.update(); fan.rotation.z = U.time.value * 1.3; } if ( mills.visible ) { mills.children.forEach( ( w, i ) => { w.userData.sails.rotation.z = U.time.value * 0.45 + i; } ); } },
		under( stage ) { const b = stage.box; root.position.set( ( b.x0 + b.x1 ) / 2, b.y0 - DEEP, ( b.z0 + b.z1 ) / 2 ); if ( theme?.hollow ) hollow.swarm( stage, root.position, drawnAt ); }
	};
	return api;

}
