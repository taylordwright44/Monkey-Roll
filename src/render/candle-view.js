// The candles along a road nobody can see: each rises and lights as the ball comes near, and goes out behind it, slower.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, mrt, vec3, vec4, float, mix, smoothstep, sin, uv, positionLocal, positionGeometry, normalView, mx_noise_float } from 'three/tsl';
import { U, toon } from './shade.js';
import { poseOf, toWorld } from '../game/physics.js';

const MAX = 640, H = 0.5;

export function createCandleView( scene ) {

	const seed = new THREE.InstancedBufferAttribute( new Float32Array( MAX ).map( ( _, i ) => i * 7.13 % 50 ), 1 );
	const part = ( g, c ) => { g = g.toNonIndexed(); g.setAttribute( 'color', new THREE.Float32BufferAttribute( Array.from( { length: g.attributes.position.count }, () => new THREE.Color( c ).toArray() ).flat(), 3 ) ); return g; };
	const wax = mergeGeometries( [ part( new THREE.CylinderGeometry( 0.1, 0.12, H, 9 ).translate( 0, H / 2, 0 ), 0xfff0cf ), part( new THREE.CylinderGeometry( 0.22, 0.16, 0.07, 10 ).translate( 0, 0.03, 0 ), 0x8d6a35 ), part( new THREE.SphereGeometry( 0.055, 6, 5 ).scale( 1, 1.8, 1 ).translate( 0.09, H - 0.08, 0.03 ), 0xfff7e2 ) ] );
	const flick = attribute( 'seed', 'float' ), t = U.time.mul( 6 ).add( flick ), gust = mx_noise_float( vec3( t, flick, 0 ) );
	const wm = toon( { colorNode: attribute( 'color', 'vec3' ), rim: 0.2 } ); wm.emissiveNode = wm.emissiveNode.add( vec3( 0.75, 0.36, 0.1 ).mul( smoothstep( 0, H, positionGeometry.y ) ).mul( gust.mul( 0.35 ).add( 0.85 ) ) );
	// the flame: a drop that leans and stretches with the draught
	const drop = new THREE.LatheGeometry( [ [ 0, 0 ], [ 0.07, 0.04 ], [ 0.1, 0.12 ], [ 0.075, 0.24 ], [ 0.03, 0.36 ], [ 0.001, 0.45 ] ].map( ( p ) => new THREE.Vector2( ...p ) ), 9 ), up = positionGeometry.y;
	const fm = new THREE.MeshBasicNodeMaterial(); fm.positionNode = vec3( positionLocal.x.add( gust.mul( up ).mul( 0.45 ) ), positionLocal.y, positionLocal.z.add( sin( t.mul( 1.7 ) ).mul( up ).mul( 0.1 ) ) );
	fm.colorNode = mix( vec3( 2.6, 2.1, 1.1 ), vec3( 2.2, 0.75, 0.12 ), smoothstep( 0.05, 0.4, up ) ); fm.mrtNode = mrt( { normal: vec4( normalView, 1 ) } );
	// and its light on what can't be seen
	const pm = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } ), r = uv().sub( 0.5 ).length().mul( 2 );
	pm.colorNode = vec4( vec3( 1, 0.52, 0.16 ), smoothstep( 1, 0, r ).pow( 1.8 ).mul( gust.mul( 0.3 ).add( float( 0.42 ) ) ) ); pm.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
	const all = [ [ wax, wm, 0 ], [ drop, fm, H + 0.02 ], [ new THREE.PlaneGeometry( 2.6, 2.6 ).rotateX( - Math.PI / 2 ), pm, 0.02 ] ].map( ( [ g, m, y ] ) => { g.setAttribute( 'seed', seed ); const o = new THREE.InstancedMesh( g, m, MAX ); o.frustumCulled = false; o.visible = false; o.userData.y = y; scene.add( o ); return o; } );
	const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3(), Y = new THREE.Vector3( 0, 1, 0 );
	let stage = null, lit = [];
	return {
		/** all out again: a new go at a stage */
		out() { stage = null; for ( const m of all ) m.visible = false; },
		/** at the stage's time T; p: whoever they light for */
		update( st, T, dt, p ) {

			if ( stage !== st ) { stage = st; lit = st.candles.map( () => - 1 ); // (−1: not even its place written yet)
				 for ( const o of all ) { o.count = Math.min( MAX, st.candles.length ); o.visible = o.count > 0; } }
			if ( ! st.candles.length ) return;
			const reach = st.reach;
			for ( let i = 0; i < Math.min( MAX, st.candles.length ); i ++ ) {

				const c = st.candles[ i ], o = c.g ? poseOf( c.g, T ) : null, [ x, y, z ] = o ? toWorld( o, c.x, c.y, c.z ) : [ c.x, c.y, c.z ];
				const near = Math.hypot( x - p.x, y - p.y, z - p.z ) < reach || st.keep && lit[ i ] > 0 ? 1 : 0, was = lit[ i ], k = Math.max( 0, was ) + Math.max( - dt * 0.9, Math.min( dt * 4.5, near - Math.max( 0, was ) ) );
				if ( k === was && ! ( o && k ) ) continue;
				lit[ i ] = k;
				const [ ux, uy, uz ] = c.up, pop = k * ( 1 + 0.9 * ( 1 - k ) * k ); // (up a little too far, and back)
				q.setFromUnitVectors( Y, n.set( ux, uy, uz ) );
				for ( const m of all ) { const h = m.userData.y * ( m === all[ 1 ] ? pop : 1 ); m.setMatrixAt( i, M.compose( v.set( x + ux * h, y + uy * h, z + uz * h ), q, s.setScalar( Math.max( 1e-4, pop ) ) ) ); m.instanceMatrix.needsUpdate = true; }

			}

		}
	};

}
