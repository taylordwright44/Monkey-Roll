// Mines as they're drawn: a dark disc on a striped plate with a lamp that blinks, quicker as a ball comes near; and what's
// seen when one goes off: a cloud of painted puffs, a ring running out as far as it's felt.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, mix, vec3, vec4, uniform, mrt, normalView } from 'three/tsl';
import { toon } from './shade.js';
import { poseOf } from '../game/physics.js';
import { BLAST } from '../game/mines.js';

const MAX = 80, PUFFS = 160;
function shape() {

	const part = ( g, y, paint, lamp = 0 ) => {

		g = g.index ? g.toNonIndexed() : g; g.translate( 0, y, 0 ); g.computeVertexNormals();
		const n = g.attributes.position.count, col = [], l = new Float32Array( n ).fill( lamp ), c = new THREE.Color(), p = g.attributes.position;
		for ( let i = 0; i < n; i += 3 ) { const a = Math.atan2( p.getX( i ) + p.getX( i + 1 ) + p.getX( i + 2 ), p.getZ( i ) + p.getZ( i + 1 ) + p.getZ( i + 2 ) ); c.set( typeof paint === 'function' ? paint( a ) : paint ); for ( let k = 0; k < 3; k ++ ) col.push( c.r, c.g, c.b ); }
		g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) ); g.setAttribute( 'lamp', new THREE.BufferAttribute( l, 1 ) ); g.deleteAttribute( 'uv' );
		return g;

	};
	const nubs = [ 0, 1, 2, 3 ].map( ( k ) => { const g = new THREE.CylinderGeometry( 0.05, 0.07, 0.12, 8 ); g.translate( Math.sin( k * 1.571 + 0.785 ) * 0.33, 0, Math.cos( k * 1.571 + 0.785 ) * 0.33 ); return part( g, 0.27, 0xb9c0cc ); } );
	return mergeGeometries( [ part( new THREE.CylinderGeometry( 0.66, 0.72, 0.06, 32 ), 0.03, ( a ) => ( Math.floor( ( a / Math.PI / 2 + 1 ) * 16 ) % 2 ? 0xffc21f : 0x1d1f27 ) ), part( new THREE.CylinderGeometry( 0.44, 0.52, 0.18, 24 ), 0.14, 0x3a4152 ), ...nubs, part( new THREE.SphereGeometry( 0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2 ), 0.22, 0xff2b2b, 1 ) ] );

}

export function createMineView( scene ) {

	const geo = shape(), lit = new THREE.InstancedBufferAttribute( new Float32Array( MAX ), 1 ), lamp = attribute( 'lamp', 'float' );
	geo.setAttribute( 'lit', lit );
	const mesh = new THREE.InstancedMesh( geo, toon( { rim: 0.4, colorNode: mix( attribute( 'color', 'vec3' ), mix( vec3( 0.25, 0.01, 0.01 ), vec3( 3, 0.25, 0.12 ), attribute( 'lit', 'float' ) ), lamp ) } ), MAX );
	const pg = new THREE.IcosahedronGeometry( 1, 2 ), tint = new THREE.InstancedBufferAttribute( new Float32Array( PUFFS * 3 ), 3 );
	pg.setAttribute( 'tint', tint );
	const pm = new THREE.MeshBasicNodeMaterial(); pm.colorNode = attribute( 'tint', 'vec3' );
	const puffs = new THREE.InstancedMesh( pg, pm, PUFFS );
	for ( const o of [ mesh, puffs ] ) { o.frustumCulled = false; o.count = 0; o.visible = false; scene.add( o ); }
	mesh.castShadow = true;
	const seen = uniform( 1 ).onObjectUpdate( ( { object } ) => object.userData.left ?? 1 ), rm = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide } );
	rm.colorNode = vec4( 1, 0.93, 0.72, seen.mul( 0.85 ) ); rm.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
	const rings = Array.from( { length: 8 }, () => { const o = new THREE.Mesh( new THREE.RingGeometry( 0.86, 1, 48 ).rotateX( - Math.PI / 2 ), rm ); o.visible = false; o.frustumCulled = false; o.userData = { t: 9, left: 0 }; scene.add( o ); return o; } );
	const P = [], HUE = [ 0xffffff, 0xffe45c, 0xff8a1f, 0x5a4a48 ].map( ( c ) => new THREE.Color( c ) ), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 );
	let ring = 0;
	return {
		boom( x, y, z ) {

			for ( let i = 0; i < 20 && P.length < PUFFS; i ++ ) { const a = Math.random() * 6.283, u = Math.random(), r = 1.5 + Math.random() * 5.5; P.push( { x, y: y + 0.3, z, vx: Math.cos( a ) * r * ( 1.1 - u ), vy: 1 + u * 7, vz: Math.sin( a ) * r * ( 1.1 - u ), t: - Math.random() * 0.06, life: 0.45 + Math.random() * 0.45, size: 0.35 + Math.random() * 0.45 } ); }
			const o = rings[ ring = ( ring + 1 ) % rings.length ]; o.userData.t = 0; o.position.set( x, y + 0.12, z );

		},
		/** mines: game/mines.js's; list: the stage's; near: how far off the ball is, by mine (m) */
		update( mines, list, T, now, dt, ball ) {

			let n = 0;
			for ( let i = 0; i < Math.min( MAX, list.length ); i ++ ) {

				const w = mines.wait( i, T ); if ( w > 0.9 ) continue;
				const [ x, y, z ] = mines.at( i, T ), g = list[ i ].g, d = Math.hypot( x - ball.x, y - ball.y, z - ball.z );
				q.setFromUnitVectors( up, v.set( ...( list[ i ].n ) ) );
				if ( g ) { const m = poseOf( g, T ).m; m4.set( m[ 0 ], m[ 1 ], m[ 2 ], 0, m[ 3 ], m[ 4 ], m[ 5 ], 0, m[ 6 ], m[ 7 ], m[ 8 ], 0, 0, 0, 0, 1 ); q.setFromRotationMatrix( m4 ); }
				mesh.setMatrixAt( n, m4.compose( v.set( x, y, z ), q, s.setScalar( w ? 1 - w / 0.9 : 1 ) ) );
				lit.array[ n ++ ] = w ? 1 : ( now * ( d < 3.5 ? 7 : 1.4 ) + i * 0.37 ) % 1 < 0.45 ? 1 : 0;

			}
			mesh.count = n; mesh.visible = n > 0; if ( n ) mesh.instanceMatrix.needsUpdate = lit.needsUpdate = true;
			let k = 0;
			for ( let i = P.length - 1; i >= 0; i -- ) {

				const p = P[ i ]; p.t += dt; if ( p.t > p.life ) { P[ i ] = P[ P.length - 1 ]; P.pop(); }

			}
			for ( const p of P ) {

				if ( p.t < 0 ) continue;
				const f = p.t / p.life, e = Math.exp( - 5 * dt ); p.vx *= e; p.vy *= e; p.vz *= e; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
				puffs.setMatrixAt( k, m4.compose( v.set( p.x, p.y, p.z ), q.identity(), s.setScalar( p.size * ( f < 0.35 ? 0.4 + f / 0.35 * 0.6 : 1 - ( ( f - 0.35 ) / 0.65 ) ** 2 ) + 0.001 ) ) );
				HUE[ f < 0.14 ? 0 : f < 0.36 ? 1 : f < 0.62 ? 2 : 3 ].toArray( tint.array, k ++ * 3 );

			}
			puffs.count = k; puffs.visible = k > 0; if ( k ) puffs.instanceMatrix.needsUpdate = tint.needsUpdate = true;
			for ( const o of rings ) { const u = o.userData; u.t += dt; const f = u.t / 0.38; o.visible = f < 1; if ( f < 1 ) { o.scale.setScalar( 0.3 + BLAST * ( 1 - ( 1 - f ) ** 2 ) ); u.left = 1 - f; } }

		}
	};

}
