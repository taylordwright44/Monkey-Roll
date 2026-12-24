// A stage drawn: its tiles, its moving parts, the bananas, the goal.
import * as THREE from 'three/webgpu';
import { attribute, uv, fract, abs, fwidth, smoothstep, mix, float, step, positionLocal, normalLocal, texture } from 'three/tsl';
import { U, toon } from './shade.js';
import { poseOf, GOAL } from '../game/physics.js';

const TILE = 1.25;
const tileMaterial = () => {

	const k = attribute( 'kind', 'float' ), p = uv().div( TILE * 2 ), w = abs( fract( p ).sub( 0.5 ) ).mul( 2 ), f = fwidth( p ).mul( 2 ).max( 1e-4 );
	const c = smoothstep( float( 0.5 ).sub( f ), float( 0.5 ).add( f ), w ), check = c.x.add( c.y ).sub( c.x.mul( c.y ).mul( 2 ) );
	const is = ( n ) => step( n - 0.5, k ).mul( step( k, n + 0.5 ) );
	const top = smoothstep( 0.4, 0.6, normalLocal.y ); // (a moving block's sides, not checked)
	return toon( { rim: 0.12, colorNode: mix( U.tileA, U.tileB, check ).mul( is( 0 ) ).add( U.side.mul( is( 1 ) ) ).add( U.rail.mul( is( 2 ) ) ).add( U.wall.mul( is( 3 ) ) ).add( mix( U.moveA, mix( U.moveA, U.moveB, check ), top ).mul( is( 4 ) ) ).add( mix( U.bumper, U.tileB, smoothstep( 0.42, 0.44, positionLocal.y ).mul( smoothstep( 0.66, 0.64, positionLocal.y ) ) ).mul( is( 5 ) ) ) } );

};

function bananaGeometry() {

	const g = new THREE.TorusGeometry( 0.36, 0.13, 8, 14, 2.3 ), p = g.attributes.position, v = new THREE.Vector3(), col = [];
	for ( let i = 0; i < p.count; i ++ ) { // (thinner toward its ends)

		v.fromBufferAttribute( p, i );
		const a = Math.atan2( v.y, v.x ), t = Math.abs( a / 2.3 * 2 - 1 ), cx = Math.cos( a ) * 0.36, cy = Math.sin( a ) * 0.36, k = 1 - 0.72 * t ** 3;
		p.setXYZ( i, cx + ( v.x - cx ) * k, cy + ( v.y - cy ) * k, v.z * k );
		col.push( ...( t > 0.9 ? [ 0.28, 0.17, 0.05 ] : [ 1, 0.8, 0.08 ] ) );

	}
	g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) );
	g.rotateZ( - 2.3 / 2 - Math.PI / 2 ).translate( 0, 0.25, 0 );
	g.computeVertexNormals();
	return g;

}

function sign() {

	const c = document.createElement( 'canvas' ), x = c.getContext( '2d' );
	c.width = 512; c.height = 128;
	x.fillStyle = '#e5383b'; x.fillRect( 0, 0, 512, 128 );
	x.fillStyle = '#fff'; x.fillRect( 0, 0, 512, 10 ); x.fillRect( 0, 118, 512, 10 );
	x.font = '900 92px "Arial Black", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'GOAL', 256, 68 );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return t;

}

export function createStageView( scene ) {

	const mat = tileMaterial(), MAX = 64;
	const bananas = new THREE.InstancedMesh( bananaGeometry(), toon( { colorNode: attribute( 'color', 'vec3' ), rim: 0.5 } ), MAX * 3 );
	bananas.frustumCulled = false; bananas.castShadow = true;
	scene.add( bananas );
	// the goal: a sign over two posts (the posts: the stage's), a tape across
	const goal = new THREE.Group(), white = toon( { color: 0xffffff } ), tex = sign();
	const board = new THREE.Mesh( new THREE.BoxGeometry( 4.1, 0.95, 0.3 ), [ white, white, white, white, toon( { colorNode: texture( tex, uv() ).rgb } ), toon( { colorNode: texture( tex, uv() ).rgb } ) ] );
	board.position.y = 3.3;
	const tape = new THREE.Mesh( new THREE.BoxGeometry( GOAL.w + 0.1, 0.2, 0.05 ), toon( { colorNode: mix( float( 1 ), float( 0.05 ), step( 0.5, fract( uv().x.mul( 9 ) ) ) ).toVec3() } ) );
	tape.position.y = 0.95;
	goal.add( board, tape );
	goal.traverse( ( o ) => { o.castShadow = true; } );
	scene.add( goal );

	let stage = null, parts = [];
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
	const api = {
		goal, tape,
		get stage() { return stage; },
		set( st ) {

			if ( stage === st ) return;
			for ( const { mesh } of parts ) { scene.remove( mesh ); mesh.geometry.dispose(); }
			stage = st;
			parts = st.groups.map( ( g ) => {

				const geo = new THREE.BufferGeometry();
				geo.setAttribute( 'position', new THREE.BufferAttribute( g.pos, 3 ) ); geo.setAttribute( 'normal', new THREE.BufferAttribute( g.nrm, 3 ) );
				geo.setAttribute( 'uv', new THREE.BufferAttribute( g.uv, 2 ) ); geo.setAttribute( 'kind', new THREE.BufferAttribute( g.kind, 1 ) );
				const mesh = new THREE.Mesh( geo, mat );
				mesh.castShadow = mesh.receiveShadow = true;
				mesh.matrixAutoUpdate = false;
				scene.add( mesh );
				return { g, mesh, still: ! g.move, kick: 0 };

			} );
			goal.visible = !! st.goal; tape.visible = true;
			if ( st.goal ) { goal.position.set( st.goal.x, st.goal.y, st.goal.z ); goal.rotation.y = st.goal.yaw; }
			api.update( 0, 0, {}, true );

		},
		/** a bumper just hit (its group's number): it swells for a moment */
		kick( i ) { if ( parts[ i ] ) parts[ i ].kick = 1; },
		update( T, now, gone, all = false, dt = 0 ) {

			if ( ! stage ) return;
			for ( const p of parts ) {

				if ( p.still && ! all && ! p.kick ) continue;
				const o = poseOf( p.g, T ), m = o.m, k = 1 + 0.18 * p.kick;
				p.kick = p.kick > 0.02 ? p.kick * Math.exp( - 9 * dt ) : 0;
				p.mesh.matrix.set( m[ 0 ] * k, m[ 1 ], m[ 2 ] * k, o.x, m[ 3 ] * k, m[ 4 ], m[ 5 ] * k, o.y, m[ 6 ] * k, m[ 7 ], m[ 8 ] * k, o.z, 0, 0, 0, 1 );
				p.mesh.matrixWorldNeedsUpdate = true;

			}
			let n = 0;
			stage.bananas.forEach( ( b, i ) => {

				if ( gone[ i ] || n >= MAX * 3 - 3 ) return;
				const a = now * 2.2 + i * 0.7, y = b.y + 0.08 * Math.sin( now * 3 + i );
				if ( b.worth === 1 ) bananas.setMatrixAt( n ++, m4.compose( v.set( b.x, y, b.z ), q.setFromEuler( e.set( 0, a, 0.3 ) ), s.setScalar( 1 ) ) );
				else for ( let k = 0; k < 3; k ++ ) bananas.setMatrixAt( n ++, m4.compose( v.set( b.x + Math.sin( a + k * 2.1 ) * 0.2, y + 0.1, b.z + Math.cos( a + k * 2.1 ) * 0.2 ), q.setFromEuler( e.set( 0.35, a + k * 2.1, 0.3, 'YXZ' ) ), s.setScalar( 1.45 ) ) );

			} );
			bananas.count = n; bananas.visible = n > 0; bananas.instanceMatrix.needsUpdate = true;

		}
	};
	return api;

}
