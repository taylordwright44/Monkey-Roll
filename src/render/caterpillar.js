// The caterpillar of Mushroom Hollow: he sits on a mushroom of his own by the start of the road, its colours going round, with
// his hookah. He looks down his nose at whoever's rolling, leans over for a puff now and then, and blows rings after them.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, atan, attribute, cos, float, fract, mix, mrt, normalView, positionGeometry, sin, smoothstep, vec3, vec4 } from 'three/tsl';
import { U, toon } from './shade.js';
import { offTrack } from './temple.js';

const { PI, hypot, min, max, atan2 } = Math;
const CAP = 5, TALL = 0.42, BIG = 1.25, BEAT = 8; // the cap: how wide (half), how high for that; he: how big; s from puff to puff
const SEAT = [ 0, CAP * TALL - 0.1, 0.7 ], MOUTH = [ 0.12, - 0.3, 1.12 ], PIPE = [ 1.25, 3.75, 1.75 ];
const ease = ( a, b, t ) => { const k = min( 1, max( 0, ( t - a ) / ( b - a ) ) ); return k * k * ( 3 - 2 * k ); };

/** what he's up to at T: puff 0–1 (leant over to the pipe), blow 0–1 (his mouth round, the rings coming), t: s into it */
export const mood = ( T ) => { const t = ( T % BEAT + BEAT ) % BEAT; return { t, puff: ease( 0.6, 1.3, t ) * ( 1 - ease( 2.5, 3.2, t ) ), blow: ease( 3.5, 3.7, t ) * ( 1 - ease( 5.1, 5.4, t ) ) }; };

export function createCaterpillar( root, { part, bend, toWater } ) {

	const group = new THREE.Group(); group.visible = false; root.add( group );
	const ball = ( r, x, y, z, c, own = 0, sx = 1, sy = 1, sz = 1, n = 14 ) => part( new THREE.SphereGeometry( r, n, Math.round( n * 0.7 ) ).scale( sx, sy, sz ).translate( x, y, z ), c, own );
	const tube = ( pts, r, c, own = 0, n = 24 ) => part( new THREE.TubeGeometry( new THREE.CatmullRomCurve3( pts.map( ( p ) => new THREE.Vector3( ...p ) ) ), n, r, 6 ), c, own );
	// (own: how much it glows of itself: it's night)
	const skin = toon( { rim: 0.35, colorNode: attribute( 'color', 'vec3' ) } ); skin.emissiveNode = skin.emissiveNode.add( attribute( 'color', 'vec3' ).mul( attribute( 'own', 'float' ).add( 0.2 ) ) );
	const add = ( parent, parts, mat = skin ) => { const m = new THREE.Mesh( mergeGeometries( parts ), mat ); m.castShadow = true; m.receiveShadow = true; parent.add( m ); return m; };

	// ---- the mushroom: a swirl of colours over its cap, turning and changing
	const p = positionGeometry, r = p.xz.length().div( CAP ), arm = fract( atan( p.x, p.z ).div( PI * 2 ).mul( 5 ).add( r.mul( 1.6 ) ).sub( U.time.mul( 0.07 ) ) ), band = smoothstep( 0.46, 0.54, abs( arm.sub( 0.5 ) ).mul( 2 ) );
	const wheel = ( k ) => cos( vec3( 0, 2.1, 4.2 ).add( k ).add( U.time.mul( 0.22 ) ).add( r.mul( 1.8 ) ) ).mul( 0.42 ).add( 0.5 ), eyes = smoothstep( 0.24, 0.16, abs( r.sub( 0.72 ) ).add( abs( fract( atan( p.x, p.z ).div( PI * 2 ).mul( 9 ) ).sub( 0.5 ) ).mul( 0.35 ) ) );
	const trip = mix( mix( wheel( float( 0 ) ), wheel( float( 2.6 ) ), band ), vec3( 1, 0.95, 0.8 ), eyes ), swirl = toon( { rim: 0.4, colorNode: trip } ); swirl.emissiveNode = swirl.emissiveNode.add( trip.mul( 0.38 ) );
	add( group, [ part( new THREE.SphereGeometry( CAP, 40, 12, 0, PI * 2, 0, PI / 2 ).scale( 1, TALL, 1 ), 0xffffff, 0 ) ], swirl );
	add( group, [ part( new THREE.ConeGeometry( CAP - 0.02, 1.1, 40, 1, true ).rotateX( PI ).translate( 0, - 0.54, 0 ), 0xff9ad8, 0.35 ), ...Array.from( { length: 24 }, ( _, k ) => part( new THREE.BoxGeometry( 0.12, 0.5, 3.6 ).translate( 0, - 0.45, 2.7 ).rotateY( k * PI / 12 ), 0xffd0ee, 0.6 ) ), part( new THREE.ConeGeometry( 1.75, 1, 16, 1, true ).translate( 0, - 1.9, 0 ), 0xf6e6ff, 0.1 ) ] );
	const stalk = add( group, [ part( new THREE.CylinderGeometry( 0.95, 1.75, 1, 14, 5 ).translate( 0, - 0.5, 0 ), 0xd9c8ea, 0 ) ] );

	// ---- he: coiled over the cap, reared up at the front, legs folded, the pipe in a hand
	const he = new THREE.Group(); he.position.set( ...SEAT ); he.scale.setScalar( BIG ); group.add( he );
	const GREEN = [ 0x3fd06a, 0x1fa88f ], line = [ [ 1.1, 0.05, - 2.5, 0.42 ], [ 0.3, 0.3, - 2.5, 0.56 ], [ - 0.6, 0.42, - 2.15, 0.7 ], [ - 1.2, 0.55, - 1.4, 0.82 ], [ - 1.05, 0.72, - 0.45, 0.93 ], [ - 0.3, 0.85, 0.2, 1 ], [ 0.05, 1.6, 0.42, 0.98 ], [ 0.05, 2.45, 0.3, 0.9 ], [ 0, 3.2, 0.12, 0.8 ] ];
	add( he, [
		...line.map( ( [ x, y, z, s ], i ) => ball( s, x, y, z, GREEN[ i % 2 ], 0.12 ) ),
		...line.slice( 1, 8 ).flatMap( ( [ x, y, z, s ], i ) => { const o = line[ i + 2 ], a = i < 4 ? atan2( o[ 0 ] - x, o[ 2 ] - z ) : 0; return [ - 1, 1 ].map( ( k ) => ball( s * 0.24, x + k * Math.cos( a ) * s * 0.9, y + s * 0.38, z - k * Math.sin( a ) * s * 0.9, 0xffd23f, 0.5 ) ); } ), // (spots down his sides)
		...line.slice( 1, 6 ).flatMap( ( [ x, y, z, s ] ) => [ - 1, 1 ].map( ( k ) => ball( 0.2, x + k * s * 0.72, y - s * 0.72, z + 0.25, 0xff5fa2, 0.1, 1, 0.7, 1.35, 8 ) ) ),
		ball( 0.72, 0.04, 1.65, 0.88, 0xc8f59a, 0.08, 0.95, 1, 0.7 ), ball( 0.64, 0.04, 2.5, 0.7, 0xc8f59a, 0.08, 0.95, 1, 0.7 ),
		// (one pair folded over his belly, one hand on his hip, one with the pipe)
		tube( [ [ - 0.8, 2, 0.6 ], [ - 0.75, 1.55, 1.3 ], [ 0.25, 1.6, 1.55 ] ], 0.13, GREEN[ 1 ], 0.1, 10 ), tube( [ [ 0.9, 1.95, 0.6 ], [ 0.8, 1.42, 1.35 ], [ - 0.2, 1.75, 1.58 ] ], 0.13, GREEN[ 1 ], 0.1, 10 ), ball( 0.2, 0.3, 1.6, 1.56, 0xff5fa2, 0.1 ), ball( 0.2, - 0.25, 1.77, 1.6, 0xff5fa2, 0.1 ),
		tube( [ [ - 0.72, 2.9, 0.3 ], [ - 1.6, 2.7, 0.35 ], [ - 0.95, 2.15, 0.6 ] ], 0.13, GREEN[ 0 ], 0.1, 10 ), ball( 0.2, - 0.93, 2.13, 0.62, 0xff5fa2, 0.1 ),
		tube( [ [ 0.7, 2.9, 0.3 ], [ 1.55, 2.75, 0.85 ], [ PIPE[ 0 ], PIPE[ 1 ] - 0.42, PIPE[ 2 ] - 0.05 ] ], 0.13, GREEN[ 0 ], 0.1, 10 ), ball( 0.22, PIPE[ 0 ], PIPE[ 1 ] - 0.35, PIPE[ 2 ], 0xff5fa2, 0.1 )
	] );

	// ---- his head: eyes half shut, one brow up, a smile on one side
	const head = new THREE.Group(); head.position.set( 0, 4.1, 0.35 ); head.rotation.order = 'YXZ'; he.add( head );
	const lid = ( s, c ) => part( new THREE.SphereGeometry( 0.375, 14, 8, 0, PI * 2, 0, PI * 0.5 ).rotateX( 0.12 ).rotateZ( s * 0.1 ).translate( s * 0.38, 0.27, 0.72 ), c, 0.08 );
	add( head, [
		ball( 1, 0, 0, 0, GREEN[ 0 ], 0.12, 1.08, 0.98, 1, 18 ), ball( 0.52, 0, - 0.33, 0.62, 0xc8f59a, 0.08, 1.35, 0.72, 0.85 ), ball( 0.13, 0, - 0.02, 1.05, 0xff5fa2, 0.2 ),
		...[ - 1, 1 ].flatMap( ( s ) => [
			ball( 0.35, s * 0.38, 0.27, 0.72, 0xfffbe6, 0.45 ), lid( s, 0x8a5bff ), part( new THREE.TorusGeometry( 0.37, 0.035, 5, 14, PI ).rotateX( PI / 2 + 0.12 ).translate( s * 0.38, 0.27, 0.72 ), 0x2a1450, 0 ), // (lids down to the middle)
			ball( 0.15, s * 0.36, 0.17, 1.0, 0x140f18, 0, 1, 1, 0.45, 10 ), ball( 0.045, s * 0.36 + 0.05, 0.2, 1.08, 0xffffff, 1, 1, 1, 1, 6 ),
			tube( [ [ s * 0.35, 0.85, 0.1 ], [ s * 0.55, 1.5, 0.15 ], [ s * 0.95, 1.85, 0.3 ], [ s * 1.15, 1.6, 0.45 ] ], 0.05, 0x1fa88f, 0.1, 12 ), ball( 0.17, s * 1.15, 1.56, 0.46, 0xffd23f, 0.9 ),
			ball( 0.18, s * 0.78, - 0.2, 0.62, 0xff8fb8, 0.15, 1, 0.7, 0.5, 8 )
		] ),
		tube( [ [ - 0.62, 0.62, 0.86 ], [ - 0.38, 0.68, 0.98 ], [ - 0.14, 0.58, 0.98 ] ], 0.06, 0x2a1450, 0, 8 ), tube( [ [ 0.14, 0.72, 0.96 ], [ 0.42, 0.98, 0.84 ], [ 0.68, 0.88, 0.72 ] ], 0.06, 0x2a1450, 0, 8 )
	] );
	const smirk = add( head, [ tube( [ [ - 0.26, - 0.36, 1.06 ], [ 0.02, - 0.41, 1.09 ], [ 0.32, - 0.32, 1.02 ], [ 0.52, - 0.12, 0.9 ] ], 0.045, 0x2a1450, 0, 12 ) ] );
	const pout = add( head, [ part( new THREE.TorusGeometry( 0.13, 0.06, 6, 14 ).translate( ...MOUTH ), 0xff5fa2, 0.1 ), part( new THREE.CircleGeometry( 0.12, 12 ).translate( ...MOUTH ), 0x2a1450, 0 ) ] );

	// ---- the hookah, beside him; its hose round to his hand
	const HX = 2.35, HZ = 1.1, HY = - 0.42, brass = 0xffb52e, up = ( a, b, h, y, c, own = 0.1 ) => part( new THREE.CylinderGeometry( a, b, h, 14 ).translate( HX, HY + y, HZ ), c, own );
	add( he, [ up( 0.62, 0.72, 0.14, 0.07, brass ), ball( 0.62, HX, HY + 0.62, HZ, 0x2f9fe8, 0.5, 1, 0.92, 1, 16 ), up( 0.2, 0.36, 0.4, 1.25, 0x2f9fe8, 0.5 ), up( 0.27, 0.27, 0.1, 1.48, brass ), up( 0.07, 0.07, 1.5, 2.2, brass ), ball( 0.2, HX, HY + 1.95, HZ, 0xff5fa2, 0.3 ), ball( 0.14, HX, HY + 2.4, HZ, brass, 0.1 ), up( 0.5, 0.42, 0.06, 2.75, brass ), up( 0.33, 0.14, 0.34, 2.98, 0xc8402f ),
		tube( [ [ HX, HY + 1.6, HZ ], [ HX + 0.7, HY + 1.5, HZ + 0.5 ], [ HX + 0.75, 0.1, HZ + 1 ], [ HX - 0.4, - 0.12, HZ + 1.25 ], [ 1.1, 0.75, 2.3 ], [ 1.55, 2.2, 2.2 ], [ PIPE[ 0 ] + 0.05, PIPE[ 1 ] - 0.45, PIPE[ 2 ] ] ], 0.08, 0xe8362f, 0.25, 44 ), tube( [ [ PIPE[ 0 ] + 0.05, PIPE[ 1 ] - 0.5, PIPE[ 2 ] ], [ PIPE[ 0 ], PIPE[ 1 ] - 0.2, PIPE[ 2 ] - 0.02 ], [ PIPE[ 0 ] - 0.12, PIPE[ 1 ], PIPE[ 2 ] - 0.05 ] ], 0.065, brass, 0.2, 6 ) ] );
	const embers = new THREE.MeshBasicNodeMaterial( { color: 0xff6a1f } ), ember = new THREE.Mesh( new THREE.SphereGeometry( 0.27, 10, 6 ).scale( 1, 0.55, 1 ).translate( HX, HY + 3.16, HZ ), embers ); embers.mrtNode = mrt( { normal: vec4( normalView, 0 ) } ); he.add( ember );

	// ---- smoke: the rings he blows, and what curls up from the bowl
	const RINGS = 4, WISPS = 7, smoky = ( geo, n ) => {

		const mat = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false } ), fade = new THREE.InstancedBufferAttribute( new Float32Array( n * 2 ), 2 ); geo.setAttribute( 'fade', fade );
		const f = attribute( 'fade', 'vec2' ); mat.colorNode = vec4( mix( vec3( 0.93, 0.9, 1 ), cos( vec3( 0, 2.1, 4.2 ).add( f.y ) ).mul( 0.4 ).add( 0.6 ), 0.5 ).mul( sin( positionGeometry.y.mul( 3 ) ).mul( 0.08 ).add( 1 ) ), f.x ); mat.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
		const m = new THREE.InstancedMesh( geo, mat, n ); m.frustumCulled = false; group.add( m ); return m;

	};
	const rings = smoky( new THREE.TorusGeometry( 1, 0.26, 8, 24 ), RINGS ), wisps = smoky( new THREE.IcosahedronGeometry( 1, 1 ), WISPS );
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), s3 = new THREE.Vector3(), way = new THREE.Vector3( 0, 0, 1 ), from = new THREE.Vector3(), Z = new THREE.Vector3( 0, 0, 1 );

	let P = null, yaw = 0, pitch = 0.3, last = 0;
	return {
		/** where he is: { x, y, z } the top of his cap, about the land's middle */
		get spot() { return P; },
		/** his place at this stage: beside the road, a bit to one side of what's ahead of the start, clear of it and of the water. A key, like the temple's. deep: from the stage's lowest point down to the land's middle */
		plan( stage, deep ) {

			P = null; if ( ! stage?.start ) return '';
			const b = stage.box, cx = ( b.x0 + b.x1 ) / 2, cz = ( b.z0 + b.z1 ) / 2, off = offTrack( stage ), { x: X, y, z, yaw: a } = stage.start, x0 = X - cx, z0 = z - cz; let best = - 1e9;
			for ( let d = 34; d <= 72; d += 2 ) for ( let t = 0.2; t <= 0.62; t += 0.06 ) for ( const s of [ 1, - 1 ] ) { const x = x0 + d * Math.sin( a + s * t ), k = z0 + d * Math.cos( a + s * t ), o = off( x, k ), score = - d - 40 * Math.abs( t - 0.34 ) - max( 0, 10 - o ) * 2; if ( o < CAP + 2 || toWater( x, k ) < 9 || score <= best ) continue; best = score; P = { x, z: k }; }
			if ( P ) { P.y = y - b.y0 + deep + 0.6; P.from = [ x0, z0 ]; }
			return P ? [ P.x, P.y, P.z ].map( ( n ) => n.toFixed( 1 ) ).join() : '';

		},
		/** set down there, and nothing put in the way of the sight of him */
		furnish( { put, ground } ) {

			group.visible = !! P; if ( ! P ) return;
			const g = ground( P.x, P.z ), h = P.y - g; group.position.set( P.x, P.y - CAP * TALL, P.z ); stalk.scale.set( 1, h - CAP * TALL + 0.8, 1 ); P.g = g;
			group.rotation.y = P.yaw = atan2( P.from[ 0 ] - P.x, P.from[ 1 ] - P.z ) + 0.001; put.push( [ P.x, P.z, CAP + 1 ] );
			for ( let k = 0.15; k < 0.9; k += 0.12 ) put.push( [ P.x + ( P.from[ 0 ] - P.x ) * k, P.z + ( P.from[ 1 ] - P.z ) * k, 3 ] );

		},
		show( on ) { if ( ! on ) group.visible = false; },
		/** b: the ball, o: the land's middle */
		update( b, o ) {

			if ( ! group.visible ) return;
			const T = U.time.value, dt = min( 0.1, max( 0, T - last ) ), { t, puff, blow } = mood( T ), idle = 0.12 * Math.sin( T * 0.7 ); last = T;
			// (after the ball with his nose in the air, slowly; as far round as a neck goes)
			let ty = idle, tp = 0.12;
			if ( b ) { const c = Math.cos( P.yaw ), s = Math.sin( P.yaw ), x = b.x - o.x - P.x, y = b.y - o.y - P.y - 4.9 * BIG, z = b.z - o.z - P.z; ty = max( - 1.7, min( 1.7, atan2( c * x - s * z, s * x + c * z ) ) ) + idle * 0.3; tp = max( - 0.3, min( 0.62, - atan2( y, hypot( x, z ) ) - 0.06 ) ); }
			const k = 1 - Math.exp( - 2.6 * dt ); yaw += ( ty - yaw ) * k; pitch += ( tp - pitch ) * k;
			head.rotation.set( pitch * ( 1 - puff ) + 0.1 * puff - 0.14 * blow, yaw * ( 1 - puff ) + 0.42 * puff, - 0.13 * ( 1 - puff ) - 0.1 * puff + 0.03 * Math.sin( T * 1.1 ) ); head.position.set( 0.35 * puff, 4.1 - 0.02 * puff + 0.04 * Math.sin( T * 1.6 ), 0.35 + 0.2 * puff );
			he.scale.set( BIG, BIG * ( 1 + 0.012 * Math.sin( T * 1.6 ) + 0.02 * puff ), BIG );
			smirk.visible = blow < 0.5 && puff < 0.6; pout.visible = ! smirk.visible;
			embers.color.setRGB( 1 + 1.6 * puff, 0.2 + 0.5 * puff, 0.04 + 0.1 * puff );
			// (the rings: from where his mouth was when he blew the first, on that way)
			if ( t < 3.6 || t > 7.9 ) { group.updateWorldMatrix( true, true ); from.set( ...MOUTH ).applyMatrix4( m4.copy( group.matrixWorld ).invert().multiply( head.matrixWorld ) ); way.set( 0, 0, 1 ).transformDirection( head.matrixWorld ).applyQuaternion( q.copy( group.quaternion ).invert() ); }
			for ( let i = 0; i < RINGS; i ++ ) { const a = t - 3.65 - i * 0.45, on = a > 0 && a < 3, d = 5.2 * ( 1 - Math.exp( - 0.75 * a ) ) + 0.6 * a; v.copy( from ).addScaledVector( way, 0.15 + d ); v.y += 0.13 * a * a; rings.setMatrixAt( i, m4.compose( v, q.setFromUnitVectors( Z, way ), s3.setScalar( on ? 0.2 + 0.27 * a : 0 ) ) ); rings.geometry.attributes.fade.setXY( i, on ? 0.85 * min( 1, a * 6 ) * ( 1 - a / 3 ) : 0, T * 0.5 + i * 1.3 ); }
			for ( let i = 0; i < WISPS; i ++ ) { const a = ( ( T * 0.32 + i / WISPS ) % 1 + 1 ) % 1; w.set( HX + 0.35 * a * Math.sin( T * 0.9 + a * 5 ), HY + 3.35 + 2.8 * a, HZ + 0.3 * a * Math.cos( T * 0.7 + a * 4 ) ).multiplyScalar( BIG ); wisps.setMatrixAt( i, m4.compose( w.add( he.position ), q.identity(), s3.setScalar( 0.1 + 0.36 * a ) ) ); wisps.geometry.attributes.fade.setXY( i, 0.5 * min( 1, a * 5 ) * ( 1 - a ), a * 3 ); }
			for ( const m of [ rings, wisps ] ) m.instanceMatrix.needsUpdate = m.geometry.attributes.fade.needsUpdate = true;

		}
	};

}
