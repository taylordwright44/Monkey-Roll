// A monkey, or whoever was picked (game/characters.js), in its ball. The monkey (creatures.js) stays upright, faces the way it's going and moves as moves.js
// says; the ball (ball.glb) rolls round it: clear glass with a breath of the player's colour, bumpers in it, and gold
// studs that light up on a boost.
import * as THREE from 'three/webgpu';
import { uniform, vec3, vec4, float, mix, pow, max, dot, smoothstep, normalView, positionViewDirection, normalWorld, normalize } from 'three/tsl';
import { U, toon } from './shade.js';
import { createCreature, ready } from './creatures.js';
import { createMoves } from './moves.js';
import { loadAll } from './assets.js';
import { CHARACTERS, known } from '../game/characters.js';
import { R } from '../game/physics.js';

export const SCALE = R / 0.62; // (made for a ball of 0.62 m)
export { ACT } from './moves.js';

export async function loadModels( renderer ) {

	const [ b ] = await loadAll( renderer, [ 'ball' ] ); ready();
	const ball = {};
	b.scene.updateMatrixWorld( true );
	b.scene.traverse( ( o ) => { if ( o.isMesh ) ball[ { Mat_Ball_Glass: 'glass', Mat_Ball_PlayerColor: 'trim', Mat_Ball_BoostGlow: 'studs' }[ o.material.name ] ] = o.geometry.clone().applyMatrix4( o.matrixWorld ); } );
	return { ball };

}

const Q = new THREE.Quaternion(), UP = new THREE.Vector3( 0, 1, 0 ), SIDE = new THREE.Vector3( 1, 0, 0 );

// ---- one material a part, for every ball: each ball's own colour, fade and glow are looked up as it's drawn (a uniform of its
// own a material would be the first ball's for all of them)
let made = null;
function looks() {

	if ( made ) return made;
	const tint = uniform( new THREE.Color() ).onObjectUpdate( ( { object }, self ) => { self.value.copy( object.userData.paint?.tint ?? self.value ); } ), band = uniform( new THREE.Color() ).onObjectUpdate( ( { object }, self ) => { self.value.copy( object.userData.paint?.trim ?? object.userData.paint?.tint ?? self.value ); } );
	const fade = uniform( 1 ).onObjectUpdate( ( { object } ) => object.userData.paint?.fade ?? 1 ), glow = uniform( 0 ).onObjectUpdate( ( { object } ) => object.userData.paint?.glow ?? 0 );
	// the glass: thin in the middle, thicker toward the edge, a line round it, a painted shine
	const nv = max( dot( normalView, positionViewDirection ), 0 ), edge = pow( float( 1 ).sub( nv ), 2.2 ), line = smoothstep( 0.27, 0.2, nv );
	const shine = smoothstep( 0.965, 0.975, dot( normalView, normalize( vec3( - 0.45, 0.62, 0.62 ) ) ) ), light = smoothstep( - 0.1, 0.1, dot( normalWorld, U.sunDir ) ).mul( 0.35 ).add( 0.75 ), hue = mix( tint, vec3( 1 ), 0.35 );
	const glass = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false } );
	glass.colorNode = vec4( mix( mix( hue.mul( light ), tint.mul( 0.16 ), line ), vec3( 1 ), shine ), max( max( edge.mul( 0.45 ).add( 0.16 ), line.mul( 0.85 ) ), shine.mul( 0.85 ) ).min( 1 ).mul( fade ) );
	const solid = ( colorNode ) => { const m = toon( { colorNode, rim: 0.3, transparent: true } ); m.opacityNode = fade; return m; };
	return made = { glass, trim: solid( band ), studs: solid( mix( vec3( 1, 0.62, 0.03 ), vec3( 2.2, 1.7, 0.6 ), glow ) ) };

}

export function createAvatar( models, scene, character = 'monkey' ) {

	const root = new THREE.Group(), shell = new THREE.Group(), inner = new THREE.Group();
	root.add( inner, shell );
	scene.add( root );
	const paint = { tint: new THREE.Color( 0xffffff ), trim: null, fade: 1, glow: 0 }, furs = [ 0, 1, 2 ].map( () => new THREE.Vector4( 0, 0, 0, 0 ) ), hue = new THREE.Color(), dip = ( v, c ) => { if ( c ) { hue.set( c ); v.set( hue.r, hue.g, hue.b, 1 ); } else v.w = 0; }; // (this ball's: read by its materials, above)
	for ( const [ k, order ] of [ [ 'trim', 4 ], [ 'studs', 4 ], [ 'glass', 5 ] ] ) { const o = new THREE.Mesh( models.ball[ k ], looks()[ k ] ); o.userData.paint = paint; o.castShadow = true; o.renderOrder = order; o.scale.setScalar( SCALE ); shell.add( o ); }

	const axis = new THREE.Vector3();
	let who = null, body = null, moves = null, was = 0, spin = 0;
	const leave = () => { moves.stop(); body.dispose(); };
	const be = ( id ) => {

		id = known( id ); if ( id === who ) return;
		if ( body ) leave();
		who = id; body = createCreature( id ); body.root.scale.setScalar( SCALE ); body.root.position.y = CHARACTERS[ id ].feet * SCALE; inner.add( body.root ); [ body.fur, body.fur2, body.fur3 ] = furs;
		moves = createMoves( body.root, body.clips, CHARACTERS[ id ].once );

	};
	be( character );
	const top = new THREE.Vector3( 0, 1, 0 ), V = new THREE.Vector3(), W = new THREE.Vector3(), M4 = new THREE.Matrix4(); // (top: its up, on a wall or a ceiling)
	let yaw = 0, lean = 0;
	return {
		root,
		get moves() { return moves; },
		get character() { return who; },
		set character( id ) { be( id ); },
		set color( c ) { paint.tint.set( c ); },
		/** '#34c759', or null: as it comes. fur, fur2, fur3: whose they are is the character's ( game/characters.js ); trim: the ball's bumpers */
		set fur( c ) { dip( furs[ 0 ], c ); }, set fur2( c ) { dip( furs[ 1 ], c ); }, set fur3( c ) { dip( furs[ 2 ], c ); }, set trim( c ) { paint.trim = c ? ( paint.trim ?? new THREE.Color() ).set( c ) : null; },
		set alpha( a ) { paint.fade = a; },
		get visible() { return root.visible; },
		set visible( v ) { root.visible = v; },
		get color() { return '#' + paint.tint.getHexString(); },
		get turn() { return shell.quaternion; },
		get yaw() { return yaw; },
		set yaw( v ) { yaw = v; },
		/** once through: ACT.jump, ACT.super, ACT.hit */
		play( act ) { moves.play( act ); },
		/** st: { frame (null, or its own x, up and z, where down has turned: face is as it has it), up (null: up), x, y, z, vx, vy, vz, ground, boost, cheer, face (yaw, when still) } */
		update( st, dt ) {

			root.position.set( st.x, st.y, st.z );
			const F = st.frame, on = F ? [ F[ 0 ], F[ 2 ] ].map( ( a ) => a[ 0 ] * st.vx + a[ 1 ] * st.vy + a[ 2 ] * st.vz ) : [ st.vx, st.vz ], over = F ? F[ 1 ] : st.up;
			const v = F ? Math.hypot( ...on ) : Math.hypot( st.vx, st.vz, st.up ? st.vy : 0 ), flat = Math.hypot( ...on ), ease = ( r ) => Math.min( 1, dt * r );
			if ( v > 1e-3 ) shell.quaternion.premultiply( Q.setFromAxisAngle( ( over ? axis.fromArray( over ).cross( V.set( st.vx, st.vy, st.vz ) ).normalize() : axis.set( st.vz / v, 0, - st.vx / v ) ), v * dt / R ) );
			const want = flat > 0.7 && ! st.cheer ? Math.atan2( ...on ) : st.face ?? yaw, d = Math.atan2( Math.sin( want - yaw ), Math.cos( want - yaw ) );
			yaw += d * ease( v > 3 ? 14 : 8 );
			// (into it, the faster the more)
			lean += ( ( st.cheer ? 0 : st.boost ? 0.2 : Math.min( 0.12, v * 0.012 ) ) - lean ) * ease( 8 );
			top.lerp( over ? V.fromArray( over ) : UP, ease( 12 ) ); if ( top.lengthSq() < 0.02 ) top.set( 0.3, 0.1, 0 ); top.normalize();
			if ( F ) V.set( F[ 0 ][ 0 ] * Math.sin( yaw ) + F[ 2 ][ 0 ] * Math.cos( yaw ), F[ 0 ][ 1 ] * Math.sin( yaw ) + F[ 2 ][ 1 ] * Math.cos( yaw ), F[ 0 ][ 2 ] * Math.sin( yaw ) + F[ 2 ][ 2 ] * Math.cos( yaw ) );
			else if ( st.up && v > 3 ) V.set( st.vx, st.vy, st.vz ); else V.set( Math.sin( yaw ), 0, Math.cos( yaw ) ); V.addScaledVector( top, - V.dot( top ) ).normalize();
			inner.quaternion.setFromRotationMatrix( M4.makeBasis( W.crossVectors( top, V ), top, V ) ).multiply( Q.setFromAxisAngle( SIDE, lean ) );
			paint.glow += ( ( st.boost ? 1 : 0 ) - paint.glow ) * ease( st.boost ? 20 : 5 );
			moves.update( { speed: v, ground: st.ground, boost: st.boost, cheer: st.cheer }, dt );
			if ( dt > 0 ) { spin += ( Math.atan2( Math.sin( yaw - was ), Math.cos( yaw - was ) ) / dt - spin ) * ease( 10 ); was = yaw; } body.update( { now: moves.now, quick: Math.min( 1, v / 16 ), g: st.ground, boost: st.boost, turn: spin }, dt );

		},
		dispose() { leave(); scene.remove( root ); }
	};

}
