// Little bursts: confetti at the goal, stars for a banana or a bump. One instanced mesh.
import * as THREE from 'three/webgpu';
import { attribute, mrt, vec4, normalView } from 'three/tsl';

export function createFx( scene, MAX = 260 ) {

	const s = new THREE.Shape();
	for ( let i = 0; i < 10; i ++ ) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.45 : 1; s[ i ? 'lineTo' : 'moveTo' ]( Math.sin( a ) * r, Math.cos( a ) * r ); }
	const geo = new THREE.ShapeGeometry( s ), tint = new THREE.InstancedBufferAttribute( new Float32Array( MAX * 3 ), 3 );
	geo.setAttribute( 'tint', tint );
	const m = new THREE.MeshBasicNodeMaterial( { side: THREE.DoubleSide } );
	m.colorNode = attribute( 'tint', 'vec3' ); m.mrtNode = mrt( { normal: vec4( normalView, 1 ) } );
	const mesh = new THREE.InstancedMesh( geo, m, MAX ), P = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
	mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
	scene.add( mesh );
	return {
		burst( x, y, z, { n = 12, colors = [ 0xffd23f, 0xffffff ], speed = 4, size = 0.09, up = 2, life = 0.7, g = 9 } = {} ) {

			for ( let i = 0; i < n && P.length < MAX; i ++ ) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt( 1 - u * u ) * speed * ( 0.5 + Math.random() * 0.5 ); P.push( { x, y, z, vx: Math.cos( a ) * r, vy: u * speed * 0.6 + up, vz: Math.sin( a ) * r, t: 0, life: life * ( 0.6 + Math.random() * 0.6 ), size, g, r: Math.random() * 6, c: colors[ i % colors.length ] } ); }

		},
		update( dt ) {

			let n = 0;
			for ( let i = P.length - 1; i >= 0; i -- ) { const p = P[ i ]; p.t += dt; if ( p.t > p.life ) { P[ i ] = P[ P.length - 1 ]; P.pop(); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
			for ( const p of P ) { mesh.setMatrixAt( n, m4.compose( v.set( p.x, p.y, p.z ), q.setFromEuler( e.set( p.r + p.t * 7, p.r * 2 + p.t * 9, 0 ) ), sc.setScalar( p.size * Math.min( 1, ( 1 - p.t / p.life ) * 3 ) ) ) ); c.set( p.c ).toArray( tint.array, n * 3 ); n ++; }
			mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = tint.needsUpdate = true;

		}
	};

}
