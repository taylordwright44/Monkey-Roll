// A monkey in its ball. The monkey (public/models/monkey.glb: a rig with no animations) is moved in code: runs as fast
// as the ball rolls, waves its arms in the air, looks about when still, cheers at the goal. The ball (ball.glb): the
// player's colour below, clear above, rolling round it.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { uniform, texture, uv, vec3, vec4, float, mix, pow, max, dot, smoothstep, normalView, positionViewDirection, normalWorld, normalize } from 'three/tsl';
import { U, toon } from './shade.js';
import { R } from '../game/physics.js';

const SIZE = 0.183, FEET = - 0.415;

export async function loadModels( base = import.meta.env.BASE_URL ) {

	const L = new GLTFLoader(), [ m, b ] = await Promise.all( [ L.loadAsync( base + 'models/monkey.glb' ), L.loadAsync( base + 'models/ball.glb' ) ] );
	const mats = new Map();
	m.scene.traverse( ( o ) => { if ( o.isMesh ) { if ( ! mats.has( o.material ) ) mats.set( o.material, toon( { colorNode: texture( o.material.map, uv() ).rgb, rim: 0.35 } ) ); o.material = mats.get( o.material ); o.castShadow = true; o.frustumCulled = false; } } );
	const parts = {};
	b.scene.updateMatrixWorld( true );
	b.scene.traverse( ( o ) => { if ( o.isMesh ) parts[ /Lid/.test( o.material.name ) ? 'lid' : 'base' ] = o.geometry.clone().applyMatrix4( o.matrixWorld ); } );
	return { monkey: m.scene, ball: parts };

}

const Q = new THREE.Quaternion(), AX = { x: new THREE.Vector3( 1, 0, 0 ), y: new THREE.Vector3( 0, 1, 0 ), z: new THREE.Vector3( 0, 0, 1 ) };

// ---- glass, one for every ball: thin in the middle, thick and dark at the edge, a painted shine. Each ball's own colour
// and fade are looked up as it's drawn (a uniform of its own a material would be the first ball's for all of them)
let made = null;
function glass() {

	if ( made ) return made;
	const tint = uniform( new THREE.Color() ).onObjectUpdate( ( { object }, self ) => { self.value.copy( object.userData.paint?.tint ?? self.value ); } );
	const fade = uniform( 1 ).onObjectUpdate( ( { object } ) => object.userData.paint?.fade ?? 1 );
	const one = ( colour, body ) => {

		const nv = max( dot( normalView, positionViewDirection ), 0 ), edge = pow( float( 1 ).sub( nv ), 2.2 ), line = smoothstep( 0.27, 0.2, nv );
		const shine = smoothstep( 0.965, 0.975, dot( normalView, normalize( vec3( - 0.45, 0.62, 0.62 ) ) ) ), light = smoothstep( - 0.1, 0.1, dot( normalWorld, U.sunDir ) ).mul( 0.35 ).add( 0.75 );
		const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false } );
		m.colorNode = vec4( mix( mix( colour.mul( light ), colour.mul( 0.16 ), line ), vec3( 1 ), shine ), max( max( float( body ).add( edge.mul( 0.4 ) ), line.mul( 0.85 ) ), shine.mul( 0.85 ) ).min( 1 ).mul( fade ) );
		return m;

	};
	return made = [ one( tint, 0.5 ), one( mix( tint, vec3( 1 ), 0.6 ), 0.12 ) ];

}

export function createAvatar( models, scene ) {

	const root = new THREE.Group(), body = clone( models.monkey ), shell = new THREE.Group(), inner = new THREE.Group();
	inner.add( body ); body.scale.setScalar( SIZE ); body.position.y = FEET;
	root.add( inner, shell );
	scene.add( root );
	const paint = { tint: new THREE.Color( 0xffffff ), fade: 1 }; // (this ball's: read by the glass, below)
	[ models.ball.base, models.ball.lid ].forEach( ( g, i ) => { const o = new THREE.Mesh( g, glass()[ i ] ); o.userData.paint = paint; o.castShadow = true; o.renderOrder = 5; o.scale.setScalar( R / 0.511 ); shell.add( o ); } );
	shell.rotation.set( 0.5, 0, 0.6 );

	// ---- the bones: each turned about the monkey's own axes from how it rests
	body.updateMatrixWorld( true );
	const bones = {}, inv = new THREE.Quaternion(), rootQ = body.getWorldQuaternion( new THREE.Quaternion() ).invert();
	body.traverse( ( o ) => { if ( o.isBone ) { const w = rootQ.clone().multiply( o.getWorldQuaternion( new THREE.Quaternion() ) ); bones[ o.name.replace( /[^A-Za-z0-9]/g, '' ) ] = { o, rest: o.quaternion.clone(), w, i: w.clone().invert() }; } } );
	const turn = ( name, x = 0, y = 0, z = 0 ) => {

		const b = bones[ name ];
		if ( ! b ) return;
		inv.setFromEuler( new THREE.Euler( x, y, z, 'YXZ' ) );
		b.o.quaternion.copy( b.rest ).multiply( Q.copy( b.i ).multiply( inv ).multiply( b.w ) );

	};
	const pair = ( name, x, y, z ) => { turn( name + 'L', x[ 0 ], y, z ); turn( name + 'R', x[ 1 ], - y, - z ); };

	let phase = 0, yaw = 0, amt = { run: 0, air: 0, cheer: 0 }, clock = Math.random() * 10;
	const axis = new THREE.Vector3(), up = AX.y;
	return {
		root, bones,
		set color( c ) { paint.tint.set( c ); },
		set alpha( a ) { paint.fade = a; },
		get visible() { return root.visible; },
		set visible( v ) { root.visible = v; },
		get color() { return '#' + paint.tint.getHexString(); },
		get yaw() { return yaw; },
		set yaw( v ) { yaw = v; },
		/** st: { x, y, z, vx, vy, vz, ground, cheer, face (yaw, when still) } */
		update( st, dt ) {

			clock += dt;
			root.position.set( st.x, st.y, st.z );
			const v = Math.hypot( st.vx, st.vz );
			if ( v > 1e-3 ) shell.quaternion.premultiply( Q.setFromAxisAngle( axis.set( st.vz / v, 0, - st.vx / v ), v * dt / R ) );
			const want = v > 0.7 && ! st.cheer ? Math.atan2( st.vx, st.vz ) : st.face ?? yaw, d = Math.atan2( Math.sin( want - yaw ), Math.cos( want - yaw ) );
			yaw += d * Math.min( 1, dt * ( v > 3 ? 14 : 8 ) );
			inner.quaternion.setFromAxisAngle( up, yaw );
			const to = ( k, x, r = 10 ) => { amt[ k ] += ( x - amt[ k ] ) * Math.min( 1, dt * r ); };
			to( 'cheer', st.cheer ? 1 : 0 ); to( 'air', st.ground || st.cheer ? 0 : 1, 6 ); to( 'run', st.cheer ? 0 : Math.min( 1, v / 6 ) );
			const run = amt.run * ( 1 - amt.air ), air = amt.air, ch = amt.cheer, idle = ( 1 - amt.run ) * ( 1 - air ) * ( 1 - ch );
			phase += dt * ( 5 + Math.min( 17, v * 1.35 ) );
			const s = Math.sin( phase ), c = Math.cos( phase ), f = Math.sin( clock * 21 ), hop = Math.abs( Math.sin( clock * 7 ) ), br = Math.sin( clock * 2 );
			inner.position.y = 0.06 * run * Math.abs( c ) + 0.1 * ch * hop;
			// (x: forward and back — a leg swung back is positive; z: a left arm raised is positive)
			turn( 'spine', 0.42 * run - 0.12 * air, 0.2 * s * run, 0 );
			turn( 'spine001', 0.02 * br * idle, - 0.3 * s * run, 0 );
			turn( 'spine006', - 0.34 * run + 0.18 * air - 0.12 * ch + 0.03 * br * idle, 0.5 * idle * Math.sin( clock * 0.55 ) * Math.max( 0, Math.sin( clock * 0.21 ) ), 0.09 * c * run + 0.1 * ch * Math.sin( clock * 7 ) );
			pair( 'thigh', [ ( - 0.45 + 1.3 * s ) * run + ( 0.4 * f - 0.3 ) * air, ( - 0.45 - 1.3 * s ) * run + ( - 0.4 * f - 0.3 ) * air ], 0, 0.18 * air + 0.1 * ch * hop );
			pair( 'shin', [ ( 0.7 + 0.7 * c ) * run + 0.6 * air, ( 0.7 - 0.7 * c ) * run + 0.6 * air ], 0, 0 );
			pair( 'upperarm', [ - 1.35 * s * run + 0.5 * f * air, 1.35 * s * run - 0.5 * f * air ], 0, - 0.3 * run - 0.5 * idle + 0.03 * br * idle + ( 0.75 + 0.2 * f ) * air + ( 1.05 + 0.25 * Math.sin( clock * 14 ) ) * ch );
			pair( 'forearm', [ - 1.1 * run, - 1.1 * run ], 0, 0.35 * ch + 0.3 * air );

		},
		dispose() { scene.remove( root ); }
	};

}
