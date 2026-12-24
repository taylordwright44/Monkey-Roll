// Tornadoes: a funnel of wind in two layers that turn at their own speeds and sway, dust about the foot, and bits that fly round with it.
import * as THREE from 'three/webgpu';
import { mrt, vec3, vec4, float, mix, smoothstep, sin, uv, uniform, positionGeometry, positionLocal, normalView, mx_noise_float } from 'three/tsl';
import { U, toon } from './shade.js';
import { stormAt } from '../game/physics.js';

const MAX = 4, BITS = 46;
export function createTornadoView( scene ) {

	const layer = ( wide, speed, thick ) => {

		const g = new THREE.CylinderGeometry( 1, 1, 1, 40, 26, true ).translate( 0, 0.5, 0 ), hand = uniform( 1 ), m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide } );
		// (as wide at each height as physics.js has it: r is the mesh's own scale)
		const t = positionGeometry.y, k = t.pow( 1.4 ).mul( 0.6 ).add( 0.4 ).mul( wide ), bend = sin( t.mul( 5 ).sub( U.time.mul( 1.6 ) ) ).mul( 0.07 ).mul( t.oneMinus().mul( 0.6 ).add( 0.4 ) );
		m.positionNode = vec3( positionLocal.x.mul( k ).add( bend ), positionLocal.y, positionLocal.z.mul( k ).add( bend.mul( 0.6 ) ) );
		// (bands that wind up it: noise on a ring, so there's no seam)
		const a = uv().x.mul( Math.PI * 2 ).add( U.time.mul( speed ).mul( hand ) ).add( t.mul( 7 ).mul( hand ) ), n = mx_noise_float( vec3( sin( a ).mul( 1.6 ), sin( a.add( Math.PI / 2 ) ).mul( 1.6 ), t.mul( 9 ) ) );
		m.colorNode = vec4( mix( vec3( 0.1, 0.14, 0.27 ), vec3( 0.5, 0.6, 0.8 ), smoothstep( - 0.15, 0.2, n ) ), mix( float( thick * 0.6 ), float( thick ), smoothstep( - 0.12, 0.1, n ) ).mul( smoothstep( 0, 0.06, t ) ).mul( smoothstep( 1, 0.86, t ) ) );
		m.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
		const o = new THREE.Mesh( g, m ); o.frustumCulled = false; o.userData.hand = hand; return o;

	};
	const all = Array.from( { length: MAX }, () => { const o = new THREE.Group(); o.add( layer( 0.72, 5, 0.85 ), layer( 1, 3.2, 0.55 ) ); o.visible = false; scene.add( o ); return o; } );
	const bits = new THREE.InstancedMesh( new THREE.IcosahedronGeometry( 0.26, 0 ), toon( { color: 0x8d6b4a, rim: 0.3 } ), MAX * BITS ); bits.frustumCulled = false; bits.visible = false; scene.add( bits );
	const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), rnd = ( i ) => { const x = Math.sin( i * 91.7 + 1.9 ) * 43758.5453; return x - Math.floor( x ); };
	return {
		all,
		update( storms, T ) {

			let c = 0;
			all.forEach( ( o, i ) => {

				const s = storms[ i ]; o.visible = !! s; if ( ! s ) return;
				o.position.set( s.x, s.y, s.z ); o.scale.set( s.r, s.h, s.r ); for ( const l of o.children ) l.userData.hand.value = s.hand;
				for ( let k = 0; k < BITS; k ++ ) {

					const t = ( T * ( 0.06 + 0.06 * rnd( k ) ) + rnd( k + 60 ) ) % 1, d = stormAt( s, t ) * ( 1 + 0.25 * rnd( k + 120 ) ), a = rnd( k + 180 ) * 6.283 - s.hand * T * ( 14 / d ), z = Math.min( 1, t * 8, ( 1 - t ) * 8 ) * ( 0.5 + rnd( k + 240 ) );
					// (the way the ball goes round: physics.js)
					bits.setMatrixAt( c ++, M.compose( v.set( s.x + Math.cos( a ) * d, s.y + t * s.h, s.z + Math.sin( a ) * d ), q.setFromEuler( e.set( T * 3 + k, T * 2 + k, 0 ) ), s3.setScalar( Math.max( 1e-3, z ) ) ) );

				}

			} );
			bits.count = c; bits.visible = c > 0; if ( c ) bits.instanceMatrix.needsUpdate = true;

		}
	};

}
