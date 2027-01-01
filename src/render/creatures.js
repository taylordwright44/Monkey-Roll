// Who's in the balls, drawn: the monkey and Snailcat, of smooth shapes in flat colours, their faces painted on by sums ( so there's no picture to
// blur, and only what's fur or shell takes another colour ). They hang on the bones their first models had, and move as those did ( clips.js,
// moves.js ); what those left still moves by sums: soft ears, a tail, a blink now and then, a cat's ears flicking.
//   const c = createCreature( 'snailcat' );  ball.add( c.root );   c.clips: for createMoves( c.root, c.clips )       c.fur = THREE.Vector4( r, g, b, 1 ) | ( …, 0 ): as it comes
//   c.update( { now, quick, g, boost, turn }, dt )      after the moves: now: the one that's on, quick: 0 … 1, g: on the floor, turn: to its left or right, rad/s
// As big as those models were, m: +z ahead, +x to its left, its feet at 0. (SnailKart's drivers are the same two, sat down)
import * as THREE from 'three/webgpu';
import { bodyForm, headForm } from './forms.js';
import { abs, atan, attribute, color, cos as cosN, float, fwidth, length, mix, positionGeometry, sign, sin, smoothstep, step, uniform, vec2, vec3 } from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './shade.js';
import { CLIPS } from './clips.js';
import { clipsOf } from './moves.js';

const { PI, cos: cs, sin: sn, exp, hypot } = Math, { damp, clamp } = THREE.MathUtils;
const CREAM = 0xffdcab, PINK = 0xf98078, SHELL = 0xdf5c12, GOLD = 0xf8a728, FACE = 0xffdba2, INK = 0x2a1512;
const NECK = [ 0.68, 0.437 ]; // (where the cat's head is, up and ahead)
const SIZE = { monkey: 0.5, snailcat: 1 / 1.75 }; // (they're drawn bigger than they are)

// ---- shapes. What's fur on them ( 0 … 1 ) can be another colour; where it fades into the face's, so does that
const mixed = new THREE.Color(), other = new THREE.Color();
/** how( x, y, z, i ) → [ colour, tone, fur: 0 … 1 ( of GOLD ) ]: blended over its points; or a colour, and no fur. What's FACE takes the second colour; else it's
 *  said how much does: [ …, second: how bright it'd be, and what it takes the place of: a colour, how much of it ] */
const paint = ( g, how ) => {

	const p = g.index ? g.toNonIndexed() : g, P = p.attributes.position, n = P.count, a = new Float32Array( n * 3 ), d = new Float32Array( n ), t = new Float32Array( n * 2 ), f = new Float32Array( n * 3 ); p.deleteAttribute( 'uv' ); p.deleteAttribute( 'way' );
	for ( let i = 0; i < n; i ++ ) { const [ c, tone = 1, fur = 0, second = c === FACE ? ( 1 - fur ) * tone : 0, soft = c, of = second ] = typeof how === 'function' ? how( P.getX( i ), P.getY( i ), P.getZ( i ), g.userData.way?.[ g.index ? g.index.getX( i ) : i ] ) : [ how ]; mixed.set( c ).lerp( other.set( GOLD ), fur ).multiplyScalar( tone ).toArray( a, i * 3 ); d[ i ] = fur; t[ i * 2 ] = tone; t[ i * 2 + 1 ] = second; mixed.set( soft ).multiplyScalar( of ).toArray( f, i * 3 ); }
	p.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); p.setAttribute( 'dye', new THREE.BufferAttribute( d, 1 ) ); p.setAttribute( 'tone', new THREE.BufferAttribute( t, 2 ) ); p.setAttribute( 'soft', new THREE.BufferAttribute( f, 3 ) ); return p;

};
const fade = ( v, a, b ) => { const t = clamp( ( v - a ) / ( b - a ), 0, 1 ); return t * t * ( 3 - 2 * t ); }, fur = ( tone = 1 ) => [ GOLD, tone, 1 ], FUR = () => fur();
const round = new Map(); // (balls, by how fine they are)
/** a ball pushed into shape: bend( v ) moves a point of it. No seam anywhere. near: its points closer together ahead, for a face */
const ball = ( bend, fine = 9, near = false ) => {

	let g = round.get( fine ); if ( ! g ) { g = new THREE.IcosahedronGeometry( 1, fine ); g.deleteAttribute( 'uv' ); g.deleteAttribute( 'normal' ); round.set( fine, g = mergeVertices( g, 1e-5 ) ); } g = g.clone(); const P = g.attributes.position, v = new THREE.Vector3(), way = [];
	for ( let i = 0; i < P.count; i ++ ) { v.fromBufferAttribute( P, i ); if ( near ) { const a = Math.acos( clamp( v.z, - 1, 1 ) ), b = a * ( 0.45 + 0.55 * a / PI ), k = hypot( v.x, v.y ) || 1; v.set( v.x / k * sn( b ), v.y / k * sn( b ), cs( b ) ); } way.push( v.clone() ); bend( v ); P.setXYZ( i, v.x, v.y, v.z ); }
	g.computeVertexNormals(); g.userData.way = way; return g;

};
const egg = ( x, y, z, a, b, c, fine = 6 ) => ball( ( v ) => v.set( x + v.x * a, y + v.y * b, z + v.z * c ), fine );
/** a tube through points [ x, y, z, r ], round at both ends */
const tube = ( pts, sides = 12, steps = 30 ) => {

	const curve = new THREE.CatmullRomCurve3( pts.map( ( p ) => new THREE.Vector3( ...p ) ) ), F = curve.computeFrenetFrames( steps ), P = [], I = [], v = new THREE.Vector3(), fat = ( t ) => { const k = Math.min( pts.length - 1.0001, t * ( pts.length - 1 ) ), i = Math.floor( k ), f = k - i, e = f * f * ( 3 - 2 * f ); return pts[ i ][ 3 ] + ( pts[ i + 1 ][ 3 ] - pts[ i ][ 3 ] ) * e; };
	const ring = ( t, i, k, on ) => { curve.getPoint( t, v ); const r = fat( t ); for ( let j = 0; j < sides; j ++ ) { const a = j / sides * 2 * PI, c = cs( a ) * r * k, s = sn( a ) * r * k; P.push( ...[ 'x', 'y', 'z' ].map( ( q ) => v[ q ] + F.normals[ i ][ q ] * c + F.binormals[ i ][ q ] * s + F.tangents[ i ][ q ] * r * on ) ); } };
	for ( const a of [ 0, 0.5, 1, 1.3 ] ) ring( 0, 0, sn( a ), - cs( a ) ); for ( let i = 0; i <= steps; i ++ ) ring( i / steps, i, 1, 0 ); for ( const a of [ 1.3, 1, 0.5, 0 ] ) ring( 1, steps, sn( a ), cs( a ) );
	const n = P.length / 3 / sides; for ( let i = 1; i < n; i ++ ) for ( let j = 0; j < sides; j ++ ) { const a = ( i - 1 ) * sides + j, b = ( i - 1 ) * sides + ( j + 1 ) % sides; I.push( a, b, a + sides, b, b + sides, a + sides ); }
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setIndex( I ); g.computeVertexNormals(); return g;

};
/** an ear like a dish: to( v ) puts a point of a ball where the ear has it, flat; its front's scooped out by `deep` */
const ear = ( to, thick, back, deep ) => ball( ( v ) => { const q = Math.min( 1, hypot( v.x, v.y ) ), z = v.z > 0 ? thick * Math.sqrt( Math.max( 0, 1 - q * q ) ) ** 0.5 - deep * fade( 1 - q, 0.08, 0.7 ) : v.z * back; to( v ); v.z += z; }, 15 );
const lining = ( w, part = 0.74 ) => ( w.z > 0 ? 1 - fade( hypot( w.x, w.y ), part - 0.07, part + 0.07 ) : 0 );
/** how far a bump at c, r wide, comes out at ( x, y ); an eye in its socket: round, in a groove */
const bump = ( x, y, c, r ) => exp( - ( ( ( Math.abs( x ) - c[ 0 ] ) / r[ 0 ] ) ** 2 + ( ( y - c[ 1 ] ) / r[ 1 ] ) ** 2 ) );
const socket = ( x, y, c, r, soft = 0.5 ) => { const e = hypot( ( Math.abs( x ) - c[ 0 ] ) / r[ 0 ], ( y - c[ 1 ] ) / r[ 1 ] ); return 0.5 * Math.max( 0, 1 - e * e ) ** soft - 0.38 * exp( - ( ( ( e - 1.08 ) / ( e < 1.08 ? 0.2 : 0.34 ) ) ** 2 ) ); };

// ---- bones
const BONES = {}, JOINTS = {}; // (each one's: its number by name; where each joint is as it rests)
const skeleton = ( id ) => { const root = new THREE.Group(), all = []; for ( const [ name, on, at, q ] of CLIPS[ id ].bones ) { const b = new THREE.Bone(); b.name = name; b.position.fromArray( at ); b.quaternion.fromArray( q ).normalize(); ( all[ on ] ?? root ).add( b ); all.push( b ); } root.updateMatrixWorld( true ); return { root, all }; };
for ( const id in CLIPS ) { if ( id === 'snailcat' ) for ( const [ i, x ] of [ [ 'Ear_L', 1 ], [ 'Ear_R', - 1 ] ] ) CLIPS[ id ].bones.find( ( b ) => b[ 0 ] === i )[ 2 ] = [ x * 0.125, 0.136, - 0.05 ]; /* (that model looked aside: this one's ears are level, either side) */ BONES[ id ] = new Map( CLIPS[ id ].bones.map( ( b, i ) => [ b[ 0 ], i ] ) ); JOINTS[ id ] = new Map( skeleton( id ).all.map( ( b ) => [ b.name, b.getWorldPosition( new THREE.Vector3() ) ] ) ); }
/** how much of each bone at v, along a line of them: [ name, where it's all that one's ] */
const along = ( v, l ) => { if ( v <= l[ 0 ][ 1 ] ) return [ [ l[ 0 ][ 0 ], 1 ] ]; for ( let i = 1; i < l.length; i ++ ) if ( v <= l[ i ][ 1 ] ) { const k = fade( v, l[ i - 1 ][ 1 ], l[ i ][ 1 ] ); return l[ i ][ 0 ] === l[ i - 1 ][ 0 ] ? [ [ l[ i ][ 0 ], 1 ] ] : [ [ l[ i - 1 ][ 0 ], 1 - k ], [ l[ i ][ 0 ], k ] ]; } return [ [ l.at( - 1 )[ 0 ], 1 ] ]; };
/** how( x, y, z ) → [ [ bone, how much ], … ], four at most */
const skin = ( g, how ) => {

	const P = g.attributes.position, n = P.count, I = new Uint16Array( n * 4 ), W = new Float32Array( n * 4 );
	for ( let i = 0; i < n; i ++ ) { const l = how( P.getX( i ), P.getY( i ), P.getZ( i ) ).filter( ( q ) => q[ 1 ] > 0.002 ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 4 ), all = l.reduce( ( s, q ) => s + q[ 1 ], 0 ); l.forEach( ( [ b, w ], k ) => { I[ i * 4 + k ] = BONES.monkey.get( b ) ?? BONES.snailcat.get( b ); W[ i * 4 + k ] = w / all; } ); }
	g.setAttribute( 'skinIndex', new THREE.BufferAttribute( I, 4 ) ); g.setAttribute( 'skinWeight', new THREE.BufferAttribute( W, 4 ) ); return g;

};

// ---- colours: each thing's own, and a face's, looked up as it's drawn
const NONE = new THREE.Vector4( 0, 0, 0, 0 ), STILL = new THREE.Vector4( 1, 0, 0, 0 ), LINE = 0.016;
// Snailcat's shell, from the middle of a side up to its back: ( out to the side, from its axle ); its foot's outline, from its front round to its tail
const HULL = [ [ 0.402, 0 ], [ 0.398, 0.028 ], [ 0.384, 0.047 ], [ 0.376, 0.064 ], [ 0.364, 0.098 ], [ 0.34, 0.14 ], [ 0.31, 0.163 ], [ 0.284, 0.17 ], [ 0.277, 0.19 ], [ 0.27, 0.228 ], [ 0.25, 0.264 ], [ 0.214, 0.294 ], [ 0.167, 0.319 ], [ 0.11, 0.337 ], [ 0.055, 0.343 ], [ 0, 0.345 ] ], RIM = [ 0.608, 0.595, 0.567, 0.506, 0.433, 0.374, 0.329, 0.303, 0.288, 0.282, 0.286, 0.306, 0.346, 0.403, 0.487, 0.571, 0.608 ], FLAT = 0.36, EYE = [ 0.217, - 0.156, - 0.063, - 0.037 ];
const CAT = { eye: [ 0.453, 0.005 ], size: [ 0.209, 0.202 ] }, APER = [ 0.425, 0.385, 0.385 ], APEF = { eye: [ 0.44, - 0.2 ], size: [ 0.205, 0.275 ] }; // ( flat on the front of the head: the cat's in parts of FLAT, the monkey's of its half breadth and height )
let made = null;
function kit() {

	if ( made ) return made;
	const own = ( key, none ) => uniform( new THREE.Vector4() ).onObjectUpdate( ( { object }, self ) => { self.value.copy( object.userData[ key ] ?? none ); } );
	const furs = () => own( 'fur', NONE ), fur2s = () => own( 'fur2', NONE ), dyed = ( c, dye, tone, fur ) => c.add( fur.xyz.sub( color( GOLD ) ).mul( tone ).mul( dye ).mul( fur.w ) ).max( 0 );
	const second = ( c, fur ) => c.add( fur.xyz.mul( attribute( 'tone', 'vec2' ).y ).sub( attribute( 'soft', 'vec3' ) ).mul( fur.w ) ).max( 0 ), or = ( c, fur ) => mix( color( c ), fur.xyz, fur.w );
	const furry = () => toon( { rim: 0.35, soft: true, colorNode: second( dyed( attribute( 'color', 'vec3' ), attribute( 'dye', 'float' ), attribute( 'tone', 'vec2' ).x, furs() ), fur2s() ) } ), plain = furry();
	// (an ear that flops: it bends the more the further out. flop: ( up, back ), rad at its rim)
	const floppy = furry(), flop = own( 'flop', NONE ), G = positionGeometry, far = G.x.abs().div( 0.36 ), b1 = flop.x.mul( far ), b2 = flop.y.mul( far ), out = G.x.abs(), x1 = out.mul( cosN( b1 ) ).sub( G.y.mul( sin( b1 ) ) ), y1 = out.mul( sin( b1 ) ).add( G.y.mul( cosN( b1 ) ) );
	floppy.positionNode = vec3( x1.mul( cosN( b2 ) ).add( G.z.mul( sin( b2 ) ) ), y1, G.z.mul( cosN( b2 ) ).sub( x1.mul( sin( b2 ) ) ) );

	// (a shell: stripes round it, by the angle from its axle; a curl at its middle)
	const S0 = positionGeometry, tilt = atan( length( S0.yz ), abs( S0.x ) ), soft = fwidth( tilt ).max( 0.008 ), from = ( v ) => smoothstep( float( v ).sub( soft ), float( v ).add( soft ), tilt ), hub = vec2( S0.z.mul( sign( S0.x ) ), S0.y ), spot = ( x, y, r ) => smoothstep( 0.003, - 0.003, length( hub.sub( vec2( x, y ) ) ).sub( r ) );
	const stripe = from( 0.223 ).sub( from( 0.43 ) ).add( from( 0.78 ) ).sub( from( 1 ) ).add( from( 1.37 ) ).max( spot( 0, 0, 0.042 ).mul( spot( - 0.014, 0.012, 0.03 ).oneMinus() ).max( spot( 0.006, 0.026, 0.014 ) ) ).clamp( 0, 1 );
	const groove = smoothstep( 0, 0.05, abs( tilt.sub( 0.56 ) ) ).mul( 0.22 ).add( 0.78 ).mul( smoothstep( 0, 0.035, abs( tilt.sub( 0.118 ) ) ).mul( 0.12 ).add( 0.88 ) );
	const shell = toon( { rim: 0.35, soft: true, colorNode: mix( mix( color( SHELL ), furs().xyz, furs().w ), or( CREAM, own( 'fur3', NONE ) ), stripe ).mul( groove ) } );

	// ---- faces. look: ( lids open, mouth open, glad, hurt ); gaze: ( x, y )
	const face = ( base, { flat = null, eye, size, pupil, lights, glow, speck = 0, brow, nose, mouth, smile, more } ) => {

		const P = positionGeometry, fur = furs(), look = own( 'look', STILL ), gaze = own( 'gaze', NONE ), at = flat ? P.xy.div( vec2( flat[ 0 ], flat[ 1 ] ) ) : vec2( atan( P.x, P.z.max( 0.001 ) ), atan( P.y, length( P.xz ) ) ), ahead = step( 0.02, P.z );
		const cover = ( d, s = 0 ) => { const w = fwidth( d ).max( 1e-4 ).add( s ); return smoothstep( w, w.negate(), d ); }, oval = ( p, c, r, s = 0 ) => cover( length( p.sub( c ).div( r ) ).sub( 1 ), s );
		const line = ( p, a, b, r, s = 0 ) => { const k = p.sub( a ), e = b.sub( a ), h = k.dot( e ).div( e.dot( e ) ).clamp( 0, 1 ); return cover( length( k.sub( e.mul( h ) ) ).sub( r ), s ); };
		const arc = ( p, c, r, up, w = LINE ) => cover( abs( length( p.sub( c ) ).sub( r ) ).sub( w ) ).mul( step( 0, p.y.sub( c.y ).mul( up ) ) );
		const side = sign( at.x ), half = vec2( abs( at.x ), at.y ), e0 = at.sub( vec2( side.mul( eye[ 0 ] ), eye[ 1 ] ) ), open = look.x.max( 0.07 ), e = vec2( e0.x, e0.y.div( open ) ), S = vec2( ...size ), calm = step( 0.5, look.z.max( look.w ) ).oneMinus();
		let c = more( { base, half, at, oval, line, arc, fur } );
		// (a little shade round the eyes, as in a socket; white at their outer side, a dark line about them, nearly black, glowing from below; shut, glad or hurt they're lines)
		c = mix( c, c.mul( vec3( 0.8, 0.66, 0.56 ) ), smoothstep( 1.28, 1, length( e0.div( S ) ) ).mul( 0.5 ).mul( calm ) );
		const o = vec2( e.x.mul( side ), e.y ), to = vec2( gaze.x.mul( side ), gaze.y ).mul( 0.03 ), white = oval( o, vec2( - 0.008, - 0.008 ), S.mul( 0.93 ) ), mid = vec2( pupil.in, 0 ).add( to ), dark = oval( o, mid, vec2( size[ 0 ] * pupil.w, size[ 1 ] * 0.95 ) ), low = smoothstep( - 0.02, - size[ 1 ] * 0.85, e.y ), lit = mix( color( 0x160c0b ), color( glow ), low.mul( low ).mul( oval( o, mid, vec2( size[ 0 ] * pupil.w * 0.92, size[ 1 ] * 0.87 ) ) ) );
		const glint = lights.map( ( [ x, y, a, b ] ) => oval( e, vec2( x * size[ 0 ], y * size[ 1 ] ).add( gaze.xy.mul( 0.03 ) ), S.mul( vec2( a, b ) ) ) ).reduce( ( a, b ) => a.max( b ) ), dot = oval( o, mid.add( vec2( size[ 0 ] * 0.2, - size[ 1 ] * 0.42 ) ), S.mul( 0.11 ) ).mul( speck );
		c = mix( c, mix( mix( color( INK ), color( 0xfffaf0 ), white ), mix( mix( lit, color( 0xd98a3a ), dot ), color( 0xffffff ), glint.mul( step( 0.4, open ) ) ), dark ), oval( e, vec2( 0, 0 ), S ).mul( calm ) );
		const h0 = half.sub( vec2( ...eye ) ), glad = arc( h0, vec2( 0, - size[ 1 ] * 0.35 ), size[ 0 ] * 0.85, 1, 0.026 ), sore = line( h0, vec2( size[ 0 ] * 0.7, size[ 1 ] * 0.5 ), vec2( - size[ 0 ] * 0.6, 0 ), 0.028 ).max( line( h0, vec2( size[ 0 ] * 0.7, - size[ 1 ] * 0.5 ), vec2( - size[ 0 ] * 0.6, 0 ), 0.028 ) );
		c = mix( c, color( INK ), mix( glad.mul( step( 0.5, look.z ) ), sore, step( 0.5, look.w ) ) );
		const q = half.sub( vec2( 0, look.z.mul( 0.05 ).sub( look.w.mul( 0.06 ) ) ) ), k = q.x.sub( brow.in[ 0 ] ).div( brow.out[ 0 ] - brow.in[ 0 ] ), bow = k.mul( k.oneMinus() ).clamp( 0, 1 ), by = mix( float( brow.in[ 1 ] ), float( brow.out[ 1 ] ), k ).add( bow.mul( 4 * brow.arch ) );
		c = mix( c, color( brow.c ), cover( abs( q.y.sub( by ) ).sub( bow.sqrt().mul( brow.w ) ), 0.006 ).mul( step( 0, k ) ).mul( step( k, 1 ) ) );
		// (a mouth: two small curves, or open, its corners up, with a tongue in it)
		const m = at.sub( vec2( 0, mouth.y ) ), mo = step( 0.06, look.y ), t = m.x.div( look.y.mul( 0.35 ).add( 0.65 ).mul( mouth.w ) ), bend = t.mul( t ), lip = bend.mul( mouth.up ), inMouth = step( bend, 1 ).mul( mo ), deep = look.y.mul( mouth.deep ).mul( bend.oneMinus().max( 0 ).sqrt() ), hole = cover( abs( m.y.sub( lip ).add( deep.mul( 0.5 ) ) ).sub( deep.mul( 0.5 ) ) ).mul( inMouth ), tongue = oval( m, vec2( 0, look.y.mul( - mouth.deep * 0.95 ) ), vec2( mouth.w * 0.62, look.y.mul( mouth.deep * 0.55 ).max( 0.001 ) ) ).mul( hole );
		if ( smile ) c = mix( c, color( 0x86401f ), arc( vec2( half.x, m.y.mul( 1.35 ) ), vec2( smile, 0 ), smile, - 1, 0.012 ).mul( mo.oneMinus() ).max( line( half, vec2( 0, nose.y ), vec2( 0, mouth.y ), 0.011 ) ) );
		c = mix( c, color( 0x7d2a22 ), hole ); c = mix( c, color( 0xf0786a ), tongue ); c = mix( c, color( 0x6a2c1c ), cover( abs( m.y.sub( lip ) ).sub( 0.016 ) ).mul( step( bend, 1.12 ) ).mul( mo ) );
		const ny = at.y.sub( nose.y ).div( nose.h ); c = mix( c, mix( color( nose.c ), color( 0xffffff ), oval( half, vec2( 0, nose.y + nose.h * 0.45 ), vec2( nose.w * 0.4, nose.h * 0.2 ), 0.3 ).mul( 0.35 ) ), oval( vec2( half.x.div( ny.mul( nose.taper ).add( 1 ).max( 0.2 ) ), half.y ), vec2( 0, nose.y ), vec2( nose.w, nose.h ), 0.06 ) );
		return toon( { rim: 0.35, soft: true, colorNode: mix( base, c, ahead ) } );

	};
	const stroke = ( p, a, b, r, line ) => line( p, vec2( ...a ), vec2( ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 + 0.012 ), r, 0.006 ).max( line( p, vec2( ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 + 0.012 ), vec2( ...b ), r, 0.006 ) ), under = ( a, b, k ) => mix( float( k ), float( 1 ), smoothstep( a, b, positionGeometry.y ) );
	const low = smoothstep( - 0.6, - 0.18, positionGeometry.y ).oneMinus().mul( 0.7 ), coat = fur2s(), catFace = face( mix( mix( color( CREAM ), color( 0xe9b47a ), low ), coat.xyz.mul( low.mul( 0.4 ).oneMinus() ), coat.w ), { flat: [ FLAT, FLAT ], ...CAT, pupil: { in: - 0.03, w: 0.85 }, lights: [ [ - 0.08, 0.55, 0.22, 0.17 ], [ - 0.44, 0.16, 0.14, 0.12 ] ], glow: 0xa85a1c, speck: 1, brow: { c: 0xa8642e, in: [ 0.275, 0.345 ], out: [ 0.535, 0.335 ], arch: 0.07, w: 0.045 }, nose: { c: 0xf2637a, y: - 0.06, w: 0.1, h: 0.055, taper: 0.5 }, mouth: { y: - 0.19, w: 0.17, up: 0.035, deep: 0.17 }, smile: 0.117,
		more: ( { base, half, line } ) => mix( base, color( 0xb06a32 ), stroke( half, [ 0.565, - 0.227 ], [ 0.9, - 0.267 ], 0.014, line ).max( stroke( half, [ 0.58, - 0.305 ], [ 0.845, - 0.4 ], 0.014, line ) ) ) } );
	const apeFur = dyed( color( GOLD ).mul( under( - 0.36, 0, 0.8 ) ), float( 1 ), under( - 0.36, 0, 0.8 ), furs() );
	const apeFace = face( apeFur, { flat: APER, ...APEF, pupil: { in: - 0.03, w: 0.8 }, lights: [ [ 0.16, 0.45, 0.25, 0.19 ], [ 0.12, 0.06, 0.13, 0.1 ] ], glow: 0x54301f, brow: { c: 0xa5672a, in: [ 0.37, 0.26 ], out: [ 0.64, 0.2 ], arch: 0.045, w: 0.05 }, nose: { c: 0x7a4a33, y: - 0.395, w: 0.125, h: 0.062, taper: 0.25 }, mouth: { y: - 0.6, w: 0.215, up: 0.075, deep: 0.2 },
		more: ( { base, half, oval } ) => mix( base, or( FACE, fur2s() ).mul( mix( vec3( 0.95, 0.86, 0.74 ), vec3( 1 ), smoothstep( - 0.98, - 0.4, half.y ) ) ), oval( half, vec2( 0.4, 0.1 ), vec2( 0.47, 0.5 ), 0.035 ).max( oval( half, vec2( 0, - 0.45 ), vec2( 0.87, 0.52 ), 0.035 ) ) ) } );

	// ---- Snailcat, to the measure of the model it was: a trunk that goes up into its jaw, a wavy skirt round its foot, a round shell with a boss on either side, a broad head with low cheeks; on that a muzzle of two pads, a nose, eyes in their sockets
	const trunk = ball( ( v ) => { v.multiplyScalar( bodyForm( v.x, v.y, v.z ) ); const y = Math.max( 0.004, 0.14 + v.y * 0.25 ), z = 0.12 + v.z * 0.5, k = 1 - 0.03 * fade( z, 0.06, 0.2 ) - 0.06 * ( 1 - fade( y, 0.06, 0.15 ) ); v.set( v.x * 0.28 * k, y, - 0.12 + ( z + 0.12 ) * k ); /* (a little within its neck's skin, and its skirt) */ }, 20 );
	// (the skirt: a ring round the foot, its upper edge in waves. ring( a, q ): a: round the foot, q: round the ring)
	const ring = ( n, m, at ) => { const P = [], I = []; for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) { P.push( ...at( i / n * 2 * PI, j / m * 2 * PI ) ); const a = i * m + j, b = ( ( i + 1 ) % n ) * m + j, c = i * m + ( j + 1 ) % m, d = ( ( i + 1 ) % n ) * m + ( j + 1 ) % m; I.push( a, b, c, c, b, d ); } const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setIndex( I ); g.computeVertexNormals(); return g; };
	const rim = ( a ) => { const u = Math.abs( Math.atan2( sn( a ), cs( a ) ) ) / PI * ( RIM.length - 1 ), i = Math.min( RIM.length - 2, Math.floor( u ) ), f = u - i, p = ( k ) => RIM[ k < 0 ? - k : k >= RIM.length ? 2 * RIM.length - 2 - k : k ]; return 0.5 * ( 2 * p( i ) + ( p( i + 1 ) - p( i - 1 ) ) * f + ( 2 * p( i - 1 ) - 5 * p( i ) + 4 * p( i + 1 ) - p( i + 2 ) ) * f * f + ( 3 * p( i ) - p( i - 1 ) - 3 * p( i + 1 ) + p( i + 2 ) ) * f ** 3 ); };
	const long = [ 0 ]; for ( let i = 1; i <= 360; i ++ ) { const a = i / 180 * PI, b = ( i - 1 ) / 180 * PI; long.push( long[ i - 1 ] + hypot( rim( a ) * sn( a ) - rim( b ) * sn( b ), rim( a ) * cs( a ) - rim( b ) * cs( b ) ) ); }
	const wave = ( a ) => { const k = ( ( a / PI * 180 ) % 360 + 360 ) % 360, i = Math.min( 359, Math.floor( k ) ); return 0.093 + 0.019 * sn( ( long[ i ] + ( long[ i + 1 ] - long[ i ] ) * ( k - i ) ) / long[ 360 ] * 2 * PI * 10 + 0.8 ); }; // ( ten waves, all as long )
	const skirt = ring( 190, 18, ( a, q ) => { const h = wave( a ) / 2, c = cs( q ), s = sn( q ), k = rim( a ) - 0.058 + 0.046 * Math.sign( c ) * Math.abs( c ) ** 0.7 - 0.008 * s; return [ sn( a ) * k, h + h * Math.sign( s ) * Math.abs( s ) ** 0.7, - 0.12 + cs( a ) * k ]; } );
	const catBody = mergeGeometries( [ paint( trunk, ( x, y ) => { const k = 0.7 * ( 1 - fade( y, 0.08, 0.5 ) ), c = mixed.set( CREAM ).lerp( other.set( 0xe9b47a ), k ).getHex(); return [ c, 1, 0, 1 - 0.4 * k, c, 1 ]; } ), paint( skirt, ( x, y, z ) => [ mixed.set( 0xee9a38 ).lerp( other.set( 0xfbb653 ), fade( y - wave( Math.atan2( x, z + 0.12 ) ), - 0.052, - 0.034 ) ).getHex() ] ) ] );
	// (its foot goes in waves, its neck bends, slowly, from its foot up to its head. One rule for both skins, its body's and its head's, which has the neck on it down into the
	// body: where they're at the same place they go the same way, or one comes out through the other as it dances. From its jaw up, 0.41, it's all head)
	const over = ( x, y, z ) => { const head = fade( y, 0.05, 0.41 ), low = ( 1 - head ) * ( 1 - fade( y, 0.04, 0.45 ) ); return [ ...along( z, [ [ 'Foot_Tail', - 0.36 ], [ 'Foot_Mid', - 0.06 ], [ 'Foot_Front', 0.24 ] ] ).map( ( [ n, w ] ) => [ n, w * low ] ), [ 'Head', head ], [ 'Body_Base', 1 - low - head ] ]; };
	skin( catBody, over );
	const catShell = ball( ( v ) => {

		const t = Math.acos( clamp( Math.abs( v.x ), 0, 1 ) ) / ( PI / 2 ) * ( HULL.length - 1 ), i = Math.min( HULL.length - 2, Math.floor( t ) ), f = t - i, p = ( k, j ) => HULL[ k < 0 ? - k : k >= HULL.length ? 2 * HULL.length - 2 - k : k ][ j ] * ( ( j ? k < 0 : k >= HULL.length ) ? - 1 : 1 ), on = ( j ) => 0.5 * ( 2 * p( i, j ) + ( p( i + 1, j ) - p( i - 1, j ) ) * f + ( 2 * p( i - 1, j ) - 5 * p( i, j ) + 4 * p( i + 1, j ) - p( i + 2, j ) ) * f * f + ( 3 * p( i, j ) - p( i - 1, j ) - 3 * p( i + 1, j ) + p( i + 2, j ) ) * f ** 3 );
		const a = Math.atan2( v.y, v.z ), x = on( 0 ), r = Math.max( 0, on( 1 ) ) + 0.055 * exp( - ( ( ( a + 0.55 ) / 0.4 ) ** 2 ) ) * fade( t, HULL.length * 0.55, HULL.length * 0.8 ); v.set( x * ( v.x < 0 ? - 1 : 1 ), r * sn( a ), r * cs( a ) ); // (and a lip, where it comes out at the neck)

	}, 30 );
	const catHead = ball( ( v ) => {

		v.multiplyScalar( headForm( v.x, v.y, v.z ) ); const X = v.x / FLAT, Y = v.y / FLAT; // (the face's own measure)
		v.z += fade( v.z, 0, 0.12 ) * ( 0.012 * bump( X, Y, [ 0.11, - 0.17 ], [ 0.11, 0.1 ] ) + 0.024 * bump( X, Y, [ 0, - 0.06 ], [ 0.11, 0.07 ] ) );
		v.y = Math.max( v.y, - 0.66 ); const ex = Math.abs( X ) - CAT.eye[ 0 ], ey = Y - CAT.eye[ 1 ], e = hypot( ex / CAT.size[ 0 ], ey / CAT.size[ 1 ] ), flat = v.z > 0.03 ? 1 - fade( e, 1, 1.9 ) : 0; v.z += ( EYE[ 0 ] + EYE[ 1 ] * ex + EYE[ 2 ] * ey + EYE[ 3 ] * ( 1 - Math.max( 0, 1 - e * e ) ** 2 ) - v.z ) * flat; // (the eyes: flat, a little to the side, as the model's were)

	}, 32, true );
	skin( catHead, ( x, y, z ) => over( x, y + NECK[ 0 ], z + NECK[ 1 ] ) );
	// ( an ear: broad and thick, its tip round, a scoop in front; to the left: the right one's its mirror )
	const catEar = paint( ball( ( v ) => {

		const q = hypot( v.x, v.y ), r = Math.sqrt( Math.max( 1e-9, 1 - v.y * v.y ) ), h = ( v.y + 1 ) / 2, end = h < 0.62 ? Math.sqrt( Math.max( 0, 1 - ( 1 - h / 0.62 ) ** 2 ) ) : 1, W = 0.164 * Math.max( 0, 1 - h ** 2.6 ) ** 0.6 * end, T = 0.235 * Math.max( 0, 1 - h ** 1.7 ) ** 0.65 * end;
		const front = v.z > 0 ? 0.02 * Math.sqrt( Math.max( 0, 1 - q * q ) ) ** 0.5 - 0.07 * ( 1 - 0.4 * h ) * fade( 1 - q, 0.06, 0.5 ) : v.z / r * T; v.set( - 0.06 + 0.105 * h ** 2.2 + v.x / r * W, - 0.13 + 0.415 * h, 0.03 - 0.065 * h - 0.05 * ( 1 - end ) + front );

	}, 22 ), ( x, y, z, w ) => { const k = lining( w, 0.8 ), deep = 1 - 0.14 * lining( w, 0.45 ); return [ mixed.set( CREAM ).lerp( other.set( PINK ), k ).getHex(), deep, 0, ( 1 - k ) * deep, CREAM ]; } );

	// ---- the monkey: a round belly, a head that's broad at the jaw with a heart of a face, a muzzle, big soft ears, a tuft; arms in two halves, feet up by the wheel, a tail that curls
	// (its bones, as they rest, in these measures: a limb goes along them, bent by whichever two are near)
	const at = ( n ) => { const g = JOINTS.monkey.get( n ); return [ g.x / SIZE.monkey, g.y / SIZE.monkey, g.z / SIZE.monkey ]; }, toes = ( x, y, z, s ) => [ - 1, 0, 1 ].map( ( k ) => egg( x + k * 0.045 * s, y, z - Math.abs( k ) * 0.014, 0.034 * s, 0.03 * s, 0.045 * s, 4 ) );
	const torso = paint( ball( ( v ) => { const k = 1 - 0.14 * v.y; v.set( v.x * 0.25 * k, 0.63 + v.y * 0.335, 0.005 + v.z * 0.215 * k ); }, 15 ), ( x, y, z ) => [ FACE, 0.84 + 0.16 * fade( y, 0.34, 0.76 ), z > 0.01 ? fade( hypot( x / 0.18, ( y - 0.6 ) / 0.26 ), 0.86, 1.06 ) : 1 ] );
	const spine = ( x, y ) => along( y, [ [ 'Hips', 0.51 ], [ 'Spine', 0.62 ], [ 'Spine1', 0.72 ], [ 'Spine2', 0.82 ] ] ), SOFT = 0.055;
	const legs = [ 'Left', 'Right' ].flatMap( ( side ) => {

		const d = side === 'Left' ? 1 : - 1, [ hx, hy ] = at( side + 'UpLeg' ), [ kx, ky, kz ] = at( side + 'Leg' ), [ fx, , fz ] = at( side + 'Foot' ), X = fx + d * 0.01, bones = ( x, y ) => along( - y, [ [ 'Hips', - hy - 0.05 ], [ side + 'UpLeg', - hy + 0.05 ], [ side + 'UpLeg', - ky - SOFT ], [ side + 'Leg', - ky + SOFT ], [ side + 'Leg', - 0.15 ], [ side + 'Foot', - 0.075 ] ] );
		const foot = ( v ) => [ [ side + 'Foot', 1 - fade( v, 0.08, 0.16 ) ], [ side + 'ToeBase', fade( v, 0.08, 0.16 ) ] ];
		return [ skin( paint( tube( [ [ hx * 0.9, hy + 0.05, 0.0, 0.115 ], [ ( hx + kx ) / 2, ( hy + ky ) / 2, kz * 0.6, 0.115 ], [ kx, ky, kz, 0.1 ], [ X, 0.1, fz - 0.03, 0.088 ] ], 16, 26 ), ( x, y ) => [ FACE, 0.94, fade( y, 0.13, 0.2 ) ] ), bones ),
			...[ ball( ( v ) => v.set( X + v.x * 0.098 * ( 1 + 0.14 * v.z ), Math.max( 0.004, 0.066 + v.y * 0.074 * ( 1 - 0.18 * v.z ) ), fz + 0.03 + v.z * 0.17 ), 9 ), ...toes( X, 0.04, fz + 0.18, 1.35 ) ].map( ( g ) => skin( paint( g, FACE ), ( x, y, z ) => foot( z ) ) ) ];

	} );
	const limbs = [ 'Left', 'Right' ].flatMap( ( side ) => {

		const d = side === 'Left' ? 1 : - 1, [ sx, sy, sz ] = at( side + 'Arm' ), [ ex, ey, ez ] = at( side + 'ForeArm' ), [ wx, wy, wz ] = at( side + 'Hand' ), m = ( x ) => x * d, hand = () => [ [ side + 'Hand', 1 ] ];
		const bones = ( x ) => along( m( x ), [ [ 'Spine2', m( sx ) - 0.1 ], [ side + 'Shoulder', m( sx ) - 0.045 ], [ side + 'Arm', m( sx ) + 0.04 ], [ side + 'Arm', m( ex ) - SOFT ], [ side + 'ForeArm', m( ex ) + SOFT ], [ side + 'ForeArm', m( wx ) - 0.045 ], [ side + 'Hand', m( wx ) + 0.03 ] ] );
		return [ skin( paint( tube( [ [ sx - d * 0.09, sy - 0.03, sz, 0.1 ], [ sx, sy, sz, 0.095 ], [ ex, ey, ez, 0.078 ], [ wx - d * 0.01, wy, wz, 0.07 ], [ wx + d * 0.04, wy, wz, 0.055 ] ], 14, 34 ), ( x ) => [ FACE, 1, 1 - fade( m( x ), m( wx ) - 0.085, m( wx ) - 0.01 ) ] ), bones ),
			...[ egg( wx + d * 0.085, wy, wz, 0.085, 0.07, 0.082, 7 ), ...[ - 1, 0, 1 ].map( ( k ) => egg( wx + d * ( 0.165 - Math.abs( k ) * 0.01 ), wy, wz + k * 0.048, 0.046, 0.035, 0.03, 4 ) ), egg( wx + d * 0.085, wy + 0.01, wz + 0.085, 0.04, 0.032, 0.03, 4 ) ].map( ( g ) => skin( paint( g, FACE ), hand ) ) ];

	} );
	const apeBody = mergeGeometries( [ skin( torso, spine ), ...legs, ...limbs ] );
	const apeHead = ball( ( v ) => {

		const p = 2.15 + 0.75 * fade( - v.y, - 0.2, 0.75 ), r = ( Math.abs( v.x ) ** p + Math.abs( v.y ) ** p + Math.abs( v.z ) ** p ) ** ( - 1 / p ); v.multiplyScalar( r ); const { x: X, y: Y } = v, on = fade( v.z, 0.05, 0.4 ); // (squarer, the lower; X, Y: the face's own measure)
		v.set( X * APER[ 0 ], Y * APER[ 1 ], v.z * APER[ 2 ] + on * ( 0.04 * bump( X, Y, [ 0, - 0.53 ], [ 0.3, 0.24 ] ) + 0.014 * bump( X, Y, [ 0.1, - 0.5 ], [ 0.13, 0.11 ] ) + 0.034 * bump( X, Y, [ 0, - 0.39 ], [ 0.12, 0.07 ] ) + 0.016 * bump( X, Y, [ 0.6, - 0.52 ], [ 0.24, 0.24 ] ) + 0.008 * bump( X, Y, [ 0.5, 0.25 ], [ 0.17, 0.06 ] ) + 0.024 * socket( X, Y, APEF.eye, APEF.size ) ) );

	}, 24, true );
	const apeTuft = mergeGeometries( [ [ [ - 0.045, 0.33, - 0.01, 0.07 ], [ - 0.045, 0.43, - 0.02, 0.07 ], [ 0.005, 0.51, - 0.01, 0.048 ], [ 0.07, 0.56, 0.01, 0.012 ] ], [ [ 0.035, 0.33, 0.01, 0.055 ], [ 0.065, 0.41, 0.01, 0.05 ], [ 0.14, 0.45, 0.02, 0.012 ] ] ].map( ( l ) => paint( tube( l, 12, 16 ), FUR ) ) );
	// ( an ear, from where it's hinged out to +x )
	const apeEar = paint( ear( ( v ) => v.set( 0.15 + v.x * 0.195, v.y * 0.235 * ( 1 - 0.1 * v.x ), 0 ), 0.045, 0.07, 0.07 ), ( x, y, z, w ) => [ FACE, 1 - 0.14 * lining( w, 0.4 ), 1 - lining( w, 0.72 ) ] );
	const curl = []; for ( let i = 0; i <= 9; i ++ ) { const a = - 1.1 + i * 0.66, r = 0.19 - i * 0.014; curl.push( [ 0.2 + r * cs( a ), 0.42 + r * sn( a ), - 0.17 - i * 0.004, 0.05 - i * 0.0012 ] ); }
	const tail = paint( tube( [ [ 0, 0, 0, 0.06 ], [ 0.05, 0.05, - 0.11, 0.056 ], [ 0.15, 0.15, - 0.16, 0.053 ], ...curl ], 10, 44 ), FUR );
	return made = { plain, floppy, shell, catFace, apeFace, catBody, catShell, catHead, catEar, apeBody, apeHead, apeTuft, apeEar, tail };

}

/** something that swings after what it hangs from */
const spring = ( hard, soft ) => { let x = 0, v = 0; return ( to, dt ) => { v += ( ( to - x ) * hard - v * soft ) * dt; return x += v * dt; }; };
const M = new THREE.Matrix4(), moves = {};
/** made ready while the page loads, rather than when the first is wanted */
export const ready = () => { kit(); };

export function createCreature( id ) {

	const K = kit(), { root, all: bones } = skeleton( id ), size = SIZE[ id ], look = new THREE.Vector4( 1, 0, 0, 0 ), gaze = new THREE.Vector4(), all = [], bone = ( n ) => bones[ BONES[ id ].get( n ) ], cat = id === 'snailcat';
	const dress = ( o ) => { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.userData.look = look; o.userData.gaze = gaze; all.push( o ); return o; };
	// (what hangs on one bone: put where it'd be in the whole, as that rests)
	const group = ( name, x, y, z ) => { const b = bone( name ), g = new THREE.Group(); M.compose( g.position.set( x * size, y * size, z * size ), g.quaternion, g.scale.setScalar( size ) ).premultiply( b.matrixWorld.clone().invert() ).decompose( g.position, g.quaternion, g.scale ); b.add( g ); const inner = new THREE.Group(); g.add( inner ); return inner; };
	const put = ( g, m, to ) => { const o = dress( new THREE.Mesh( g, m ) ); to.add( o ); return o; };
	// (and what bends with several)
	const skel = new THREE.Skeleton( bones ), wear = ( g, m, x = 0, y = 0, z = 0 ) => { const o = dress( new THREE.SkinnedMesh( g, m ) ); root.add( o ); o.bind( skel, new THREE.Matrix4().makeScale( size, size, size ).setPosition( x * size, y * size, z * size ) ); return o; };
	const ears = []; let tail = null;
	if ( cat ) {

		wear( K.catBody, K.plain ); wear( K.catHead, K.catFace, 0, ...NECK ); put( K.catShell, K.shell, group( 'Shell', 0, 0.56, - 0.222 ) );
		for ( const d of [ - 1, 1 ] ) { const e = group( d < 0 ? 'Ear_R' : 'Ear_L', d * 0.225, 0.78, 0.387 ), o = put( K.catEar, K.plain, e ); o.scale.x = d; ears.push( { e, d } ); }

	} else {

		wear( K.apeBody, K.plain ); const head = group( 'Head', 0, 1.325, 0 ); put( K.apeHead, K.apeFace, head ); put( K.apeTuft, K.plain, head );
		for ( const d of [ - 1, 1 ] ) { const e = new THREE.Group(); e.position.set( d * 0.385, - 0.045, - 0.03 ); e.scale.x = d; head.add( e ); const o = put( K.apeEar, K.floppy, e ); ears.push( { e, d, flop: o.userData.flop = new THREE.Vector4(), up: spring( 90, 5 ), back: spring( 70, 5 ) } ); }
		tail = group( 'Hips', 0, 0.42, - 0.17 ); put( K.tail, K.plain, tail );

	}
	const wag = spring( 60, 5 ), lean = spring( 130, 9 );
	let flick = 1, side = 1, age = Math.random() * 20, blink = 1 + Math.random() * 3, wasG = true, jolt = 0, mouth = 0;
	return {
		root, look, size, clips: moves[ id ] ??= clipsOf( CLIPS[ id ] ), meshes: all,
		set fur( v ) { for ( const o of all ) o.userData.fur = v; }, set fur2( v ) { for ( const o of all ) o.userData.fur2 = v; }, set fur3( v ) { for ( const o of all ) o.userData.fur3 = v; },
		update( { now = 'Idle', quick = 0, g = true, boost = false, turn = 0 }, dt ) {

			dt = Math.min( dt, 0.05 ); age += dt; const joy = now === 'Victory_Cheer', sore = now === 'Collision_Hit', leap = now === 'Jump' || now === 'Super_Jump';
			if ( g && ! wasG ) jolt = 1; wasG = g; jolt = Math.max( 0, jolt - dt * 7 ); const swing = lean( - clamp( turn * 0.25, - 1, 1 ), dt );
			// (its face: blinking; a grin when it's boosted or in the air; glad, or hurt)
			blink -= dt; if ( blink < - 0.16 ) blink = 1.6 + Math.random() * 3.6; look.x = blink < 0 ? Math.abs( blink + 0.08 ) / 0.08 : 1; look.z = joy && sn( age * 1.4 ) > - 0.3 ? 1 : 0; look.w = sore ? 1 : 0;
			mouth = damp( mouth, joy ? 1 : sore ? 0.45 : boost ? 0.9 : leap ? 0.75 : cat ? 0 : 0.72, 14, dt ); look.y = mouth; gaze.set( clamp( turn * 0.3, - 1, 1 ), leap ? 0.4 : 0, 0, 0 );
			if ( cat ) {

				// (its ears flick, one or the other, twice quickly, as a cat's do; and lie back in the wind)
				flick -= dt; if ( flick < - 0.34 ) { flick = 0.7 + Math.random() * 2.4; side = Math.random() < 0.5 ? - 1 : 1; } const f = flick < 0 ? sn( - flick / 0.34 * 2 * PI ) ** 2 * ( 1 + flick ) : 0, back = quick * 0.12 + ( boost ? 0.12 : 0 ) + sn( age * 23 ) * 0.04 * quick;
				for ( const { e, d } of ears ) e.rotation.set( - ( d === side ? 0.3 * f : 0 ) - back, d * ( d === side ? 0.55 * f : 0 ), - d * ( d === side ? 0.28 * f : 0 ) );

			} else {

				// (ears: soft; they hang a little, swing out behind a turn, trail in the wind, fly up as it drops)
				for ( const { e, d, flop, up, back } of ears ) { const u = up( - 0.5 + ( g ? 0 : 0.75 ) - jolt * 1.5 + d * swing * 0.5 + quick * 0.1 * sn( age * 19 + d ) + ( joy ? 0.3 * sn( age * 9 ) : 0 ), dt ), v = back( quick * 0.5 + ( boost ? 0.3 : 0 ) - d * swing * 0.3 + quick * 0.1 * sn( age * 23 + d * 2 ), dt ); e.rotation.set( 0, d * ( - 0.38 + v * 0.25 ), d * ( - 0.06 + u * 0.3 ) ); flop.set( clamp( u, - 1.1, 1 ) * 0.95, clamp( v, - 0.8, 1.1 ) * 0.8, 0, 0 ); }
				tail.rotation.set( - quick * 0.12, wag( sn( age * ( joy ? 7 : 2.2 ) ) * ( joy ? 0.5 : 0.22 ) + swing * 0.7, dt ), swing * 0.3 );

			}

		},
		dispose() { root.removeFromParent(); skel.dispose(); }
	};

}
