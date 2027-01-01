// The cel look, from cel-coop (its world.js and celpost.js): two bands of light, a rim, ink outlines from depth and
// normals, painted clouds, mottled meadows. Here with a sky of its own a theme, and no weather or night.
import * as THREE from 'three/webgpu';
import { color, Fn, If, atan, uniform, vec2, vec3, vec4, float, mix, smoothstep, max, dot, pow, sin, normalize, exp, floor, fract, abs, texture, positionWorld, positionGeometry, normalView, normalWorld, positionViewDirection, cameraPosition, mx_noise_float, perspectiveDepthToViewZ, saturation, neutralToneMapping, fog } from 'three/tsl';

const C = ( v ) => uniform( new THREE.Color( v ) );
/** what a theme sets (themes.js) */
export const U = {
	sunDir: uniform( new THREE.Vector3( 0.4, 0.7, 0.3 ).normalize() ), sunCol: C( 0xfff0d0 ), zenith: C( 0x3f86d6 ), horizon: C( 0xcfe6f2 ),
	golden: uniform( 0 ), cover: uniform( 0.5 ), time: uniform( 0 ), haze: uniform( 420 ), mottle: uniform( 1 ), stars: uniform( 0 ), aurora: uniform( 0 ), moon: uniform( 0 ), lume: uniform( 0 ), blocks: uniform( 0 ), // (blocks: walls of cut stone; moon: how wide, rad; lume: how much what glows does)
	tileA: C( 0xffffff ), tileB: C( 0xffffff ), moveA: C( 0xffffff ), moveB: C( 0xffffff ), side: C( 0xffffff ), sideB: C( 0xffffff ), boost: C( 0xffffff ), boostB: C( 0xffffff ), rail: C( 0xffffff ), wall: C( 0xffffff ), bumper: C( 0xffffff ),
	ice: C( 0xffffff ), iceB: C( 0xffffff ), pad: C( 0xffffff ), padB: C( 0xffffff ), cap: C( 0xffffff ), spot: C( 0xffffff ), stem: C( 0xffffff ), solar: C( 0xffffff ), solarB: C( 0xffffff ), rock: C( 0xffffff ), rockB: C( 0xffffff ),
	spook: C( 0xffffff ), spookB: C( 0xffffff ), glow: C( 0xffffff ),
	plankA: C( 0xffffff ), plankB: C( 0xffffff ), grass: C( 0x557f34 )
};

/** a colour that's only worked out where `when` holds, and nothing otherwise: what one place has costs the others nothing */
export const only = ( when, make ) => Fn( () => { const v = vec3( 0 ).toVar(); If( when, () => { v.assign( make() ); } ); return v; } )();
export const glowing = ( make ) => only( U.lume.greaterThan( 0 ), make );
/** the lights on a dark road ( KIND.dim ): x, y, z, how bright; the first the ball's own, the rest what's lit nearest (spore-view.js) */
export const LAMPS = Array.from( { length: 7 }, () => uniform( new THREE.Vector4( 0, 0, 0, 0 ) ) );

// Lit, or in shade: one shade, whether a surface faces away or something's in the light's way. What the sun only grazes (under
// 8°) counts as facing away, so the shadow map, which can't tell there and leaves stripes, isn't asked.
const SHADE = 0.2;
const GRADIENT = ( () => {

	const n = 256, data = new Uint8Array( n * 4 );
	for ( let i = 0; i < n; i ++ ) { const t = i / ( n - 1 ), v = 255 * ( t < 0.57 ? SHADE : t < 0.62 ? SHADE + ( t - 0.57 ) / 0.05 * ( 1 - SHADE ) : 1 ); data.set( [ v, v, v, 255 ], i * 4 ); }
	const t = new THREE.DataTexture( data, n, 1 );
	t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
	return t;

} )();

// (for who's drawn close to: from light to shade little by little)
const ease = ( t ) => { const k = Math.min( 1, Math.max( 0, ( t - 0.36 ) / 0.42 ) ); return k * k * ( 3 - 2 * k ); }, SOFT = ( () => { const n = 256, data = new Uint8Array( n * 4 ); for ( let i = 0; i < n; i ++ ) { const v = 255 * ( SHADE + ( 1 - SHADE ) * ease( i / ( n - 1 ) ) ); data.set( [ v, v, v, 255 ], i * 4 ); } const t = new THREE.DataTexture( data, n, 1 ); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; } )();

export function toon( { colorNode = null, color = 0xffffff, rim = 0.3, soft = false, ...o } = {} ) {

	const m = new THREE.MeshToonNodeMaterial( { color, gradientMap: soft ? SOFT : GRADIENT, ...o } );
	if ( colorNode ) m.colorNode = colorNode;
	m.receivedShadowNode = ( s ) => mix( float( SHADE ).div( mix( float( SHADE ), float( 1 ), soft ? smoothstep( 0.36, 0.78, dot( normalWorld, U.sunDir ).mul( 0.5 ).add( 0.5 ) ) : dot( normalWorld, U.sunDir ).sub( 0.14 ).div( 0.1 ).clamp( 0, 1 ) ) ), float( 1 ), s ); // (times the ramp above: SHADE)
	const edge = pow( float( 1 ).sub( max( dot( normalView, positionViewDirection ), 0 ) ), 3 );
	m.emissiveNode = U.sunCol.mul( edge.mul( smoothstep( - 0.2, 0.6, dot( normalWorld, U.sunDir ) ) ).mul( rim ) );
	return m;

}

// a meadow's mottle over a colour
export const mottled = ( base, p = positionWorld.xz ) => {

	const m1 = mx_noise_float( vec3( p.mul( 0.4 ), 0.5 ) ), m2 = mx_noise_float( vec3( p.mul( 0.09 ), 2.5 ) );
	const c = mix( base, base.mul( vec3( 1.18, 1.14, 0.7 ) ).add( vec3( 0.04, 0.04, 0 ) ), smoothstep( 0.05, 0.45, m1.add( m2.mul( 0.6 ) ) ).mul( U.mottle.mul( 0.8 ) ) );
	return mix( c, c.mul( vec3( 0.6, 0.78, 0.82 ) ), smoothstep( - 0.15, - 0.5, m1.mul( 0.5 ).add( m2 ) ).mul( U.mottle.mul( 0.7 ) ) );

};
// a canyon's cliffs: layer on layer, each its own colour, not quite level
const LAYERS = [ 0xc4613a, 0xf0cd98, 0xd98148, 0x8d4a5c, 0xe6a869, 0xa8432f ];
export const strata = ( p ) => { const seam = p.y.add( mx_noise_float( vec3( p.xz.mul( 0.022 ), 3 ) ).mul( 5 ) ).div( 26 ).fract().mul( 6 ); return LAYERS.map( ( c ) => color( c ) ).reduce( ( a, c, i ) => mix( a, c, smoothstep( i - 0.04, i + 0.04, seam ) ) ); };
export const sway = ( p ) => { const t = U.time.mul( 1.7 ).sub( p.x.mul( 0.3 ) ).sub( p.y.mul( 0.12 ) ); return sin( t ).mul( 0.2 ).add( sin( t.mul( 2.3 ).add( positionGeometry.x.mul( 9 ) ) ).mul( 0.05 ) ).add( 0.1 ); };

// ---- the sky: a gradient, the sun, painted clouds
export const skyColor = ( dir ) => {

	const up = max( dir.y, 0 ), s = max( dot( dir, U.sunDir ), 0 );
	const c = mix( U.horizon, U.zenith, pow( up, 0.55 ) ).add( U.sunCol.mul( pow( s, 8 ).mul( 0.16 ).add( pow( s, 64 ).mul( 0.3 ) ) ) );
	return mix( c, c.mul( vec3( 1.25, 0.94, 0.72 ) ).add( vec3( 0.12, 0.05, 0 ) ), U.golden.mul( pow( float( 1 ).sub( up ), 2.5 ) ).mul( 0.8 ) );

};
/** the haze things far off fade into: the sky near the horizon that way */
export const hazeFog = () => {

	const d = positionWorld.sub( cameraPosition ), l = d.length();
	return fog( skyColor( normalize( vec3( d.x, max( d.y, 0 ).mul( 0.3 ).add( l.mul( 0.02 ) ), d.z ) ) ).mul( 0.97 ), float( 1 ).sub( exp( max( l.sub( 50 ), 0 ).div( U.haze ).negate() ) ).min( 0.92 ) );

};
// stars: the sky cut into little boxes, a star in some of them; and a band of glowing dust across
const starry = ( dir ) => {

	const hash = ( p ) => fract( sin( vec3( dot( p, vec3( 127.1, 311.7, 74.7 ) ), dot( p, vec3( 269.5, 183.3, 246.1 ) ), dot( p, vec3( 113.5, 271.9, 124.6 ) ) ) ).mul( 43758.5453 ) );
	const layer = ( n, rare, size ) => { const p = dir.mul( n ), h = hash( floor( p ) ), d = fract( p ).sub( h.mul( 0.5 ).add( 0.25 ) ).length(); return smoothstep( size, size * 0.35, d ).mul( smoothstep( rare, rare + 0.02, h.x ) ).mul( h.y.mul( 0.8 ).add( 0.5 ).add( sin( U.time.mul( 2 ).add( h.z.mul( 40 ) ) ).mul( 0.15 ) ) ); };
	const w = float( 1 ).sub( abs( dot( dir, vec3( 0.36, 0.8, - 0.48 ) ) ) ), dust = smoothstep( - 0.25, 0.5, mx_noise_float( dir.mul( 2.6 ) ).add( mx_noise_float( dir.mul( 7 ) ).mul( 0.4 ) ) ).mul( pow( w, 5 ) );
	return vec3( 0.9, 0.95, 1 ).mul( layer( 70, 0.82, 0.16 ) ).add( vec3( 1, 0.86, 0.7 ).mul( layer( 34, 0.9, 0.12 ).mul( 1.5 ) ) ).add( mix( vec3( 0.32, 0.1, 0.55 ), vec3( 0.1, 0.35, 0.6 ), smoothstep( - 0.3, 0.3, mx_noise_float( dir.mul( 1.7 ).add( 9 ) ) ) ).mul( dust ).mul( 0.7 ) );

};
// northern lights: curtains hung round the sky one behind another, sharp below, in rays above, green to violet; slowly waving
const aurora = Fn( ( [ dir ] ) => {

	const sum = vec3( 0 ).toVar();
	If( U.aurora.greaterThan( 0 ).and( dir.y.greaterThan( 0 ) ), () => {

		// (sines alone, whole numbers of them round the sky: cheap, and no seam)
		const e = dir.y.div( max( dir.xz.length(), 0.05 ) ), a = atan( dir.x, dir.z ), t = U.time, wave = ( n, speed, by ) => sin( a.mul( n ).add( t.mul( speed ) ).add( by ) );
		for ( const [ at, tall, seed, k ] of [ [ 0.07, 0.15, 3, 0.8 ], [ 0.15, 0.24, 11, 1 ], [ 0.36, 0.45, 23, 0.8 ] ] ) {

			const fold = wave( 3, 0.05, seed ).mul( 0.3 ).add( wave( 7, - 0.08, seed * 2 ).mul( 0.2 ) ).add( wave( 16, 0.13, seed * 3 ).mul( 0.07 ) );
			const up = e.sub( fold.mul( at ).add( at ) ).div( tall ), rays = sin( a.mul( 41 ).add( fold.mul( 14 ) ).add( t.mul( 0.3 ) ) ).mul( sin( a.mul( 67 ).sub( fold.mul( 9 ) ).sub( t.mul( 0.21 ) ) ) ).mul( 0.3 ).add( sin( a.mul( 149 ).add( fold.mul( 30 ) ) ).mul( 0.12 ) ).add( 0.65 );
			const there = smoothstep( - 0.7, 0.5, wave( 2, 0.03, seed ).add( wave( 5, - 0.04, seed * 1.7 ).mul( 0.6 ) ) );
			const glow = smoothstep( - 0.05, 0.07, up ).mul( exp( max( up, 0 ).mul( - 2.6 ) ) ).mul( mix( float( 1 ), rays, smoothstep( 0, 0.35, up ) ) );
			sum.addAssign( mix( mix( vec3( 0.12, 1, 0.5 ), vec3( 0.08, 0.7, 0.85 ), smoothstep( 0.1, 0.45, up ) ), vec3( 0.65, 0.2, 0.95 ), smoothstep( 0.35, 1, up ) ).mul( glow ).mul( there ).mul( k ) );

		}

	} );
	return sum.mul( U.aurora );

} );
// a great moon, low ahead
const MOON = new THREE.Vector3( - 0.3, 0.2, 0.93 ).normalize();
const moonlit = Fn( ( [ dir ] ) => {

	const sum = vec4( 0 ).toVar();
	If( U.moon.greaterThan( 0 ), () => {

		const d = dot( dir, vec3( MOON ) ), a = max( float( 1 ).sub( d ), 0 ).mul( 2 ).sqrt().div( U.moon ), seas = float( 0 ).toVar();
		If( a.lessThan( 1 ), () => { seas.assign( smoothstep( 0, 0.12, mx_noise_float( dir.mul( 17 ) ).add( mx_noise_float( dir.mul( 41 ) ).mul( 0.4 ) ) ) ); } );
		sum.assign( vec4( mix( vec3( 1.25, 1.2, 0.98 ), vec3( 0.86, 0.86, 0.78 ), seas ).mul( smoothstep( 1, 0.985, a ) ).add( vec3( 0.35, 0.6, 0.62 ).mul( exp( max( a.sub( 1 ), 0 ).mul( - 1.1 ) ) ).mul( 0.55 ) ), smoothstep( 1, 0.985, a ) ) );

	} );
	return sum;

} );
const CLOUD_ALT = 1400, EDGE = [ 0.16, 0.22 ];
const cloudField = ( xz, detail ) => {

	const p = xz.add( vec2( U.time.mul( 22 ), U.time.mul( 9 ) ) );
	return mx_noise_float( vec3( p.div( 1500 ), 0.3 ) ).add( mx_noise_float( vec3( p.div( 520 ), 1.7 ) ).mul( 0.5 ) ).add( mx_noise_float( vec3( p.div( 170 ), 4.1 ) ).mul( detail.mul( 0.16 ) ) ).sub( float( 0.6 ).sub( U.cover.mul( 1.04 ) ) );

};
export const sky = ( dir, camPos ) => {

	const t = float( CLOUD_ALT ).sub( camPos.y ).div( max( dir.y, 0.004 ) ), hit = camPos.xz.add( dir.xz.mul( t ) ), detail = smoothstep( 14000, 5000, t );
	const n = cloudField( hit, detail ), toSun = normalize( U.sunDir.xz.add( vec2( 1e-4, 0 ) ) );
	const thick = smoothstep( 0.3, 0.36, cloudField( hit.add( toSun.mul( 160 ) ), detail ) );
	const lit = mix( vec3( 1, 0.99, 0.97 ), U.sunCol.mul( vec3( 1.05, 0.95, 0.9 ) ), U.golden.mul( 0.7 ) ), shade = mix( vec3( 0.66, 0.73, 0.86 ), vec3( 0.72, 0.55, 0.6 ), U.golden.mul( 0.8 ) );
	const far = skyColor( normalize( vec3( dir.x, max( dir.y, 0.02 ).mul( 0.3 ), dir.z ) ) );
	const cc = mix( mix( lit, shade, thick.mul( 0.85 ) ), far, smoothstep( 3000, 26000, t ).mul( 0.85 ) );
	const base = skyColor( dir ).add( U.sunCol.mul( 6 ).mul( smoothstep( 0.9993, 0.9996, dot( dir, U.sunDir ) ) ) );
	const m = moonlit( dir ), night = mix( base, cc, smoothstep( EDGE[ 0 ], EDGE[ 1 ], n ).mul( smoothstep( 0, 0.06, dir.y ) ) ).add( starry( dir ).mul( U.stars ) ).add( aurora( dir ) );
	return mix( night, vec3( 0 ), m.w ).add( m.xyz );

};

// ---- ink: a pixel nearer than its neighbour (a silhouette), or whose normal turns sharply (a crease). Normal w 1: no line
export function outlineEdge( { depthTex, normalTex, uv, px, near, far } ) {

	const d = texture( depthTex, uv ).level( 0 ).x, z = perspectiveDepthToViewZ( d, near, far ).negate(), nc = texture( normalTex, uv ).level( 0 );
	const edge = float( 0 ).toVar();
	for ( const [ ox, oy ] of [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) {

		const o = uv.add( px.mul( vec2( ox, oy ) ) ), zn = perspectiveDepthToViewZ( texture( depthTex, o ).level( 0 ).x, near, far ).negate(), nn = texture( normalTex, o ).level( 0 );
		edge.assign( max( edge, max( smoothstep( 0.04, 0.09, zn.sub( z ).div( z ) ), smoothstep( 0.82, 0.6, dot( nc.xyz, nn.xyz ) ).mul( float( 1 ).sub( nn.w ) ) ) ) );

	}
	return { edge: edge.mul( float( 1 ).sub( nc.w ) ).mul( float( 1 ).sub( smoothstep( 40, 150, z ) ) ), d };

}
export const ink = ( c, line ) => mix( c, c.mul( 0.28 ).add( vec3( 0.01, 0.012, 0.02 ) ), line.mul( 0.85 ) );
export const grade = ( rgb ) => { const g = saturation( neutralToneMapping( rgb, float( 1 ) ), 1.12 ); return mix( g, g.mul( vec3( 1.08, 0.99, 0.84 ) ).add( vec3( 0.025, 0.008, 0 ) ), U.golden.mul( 0.7 ) ); };
