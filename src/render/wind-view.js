// The wind of a stage's fans: pale streaks that run along each stream, faster and further where it blows harder; none where it's sheltered.
import * as THREE from 'three/webgpu';
import { attribute, mrt, vec3, vec4, float, smoothstep, uv, normalView } from 'three/tsl';

const EACH = 34, MAX = 14 * EACH;
export function createWindView( scene ) {

	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide } ), see = attribute( 'see', 'float' );
	// (thin at both ends)
	m.colorNode = vec4( vec3( 1.1 ), smoothstep( 0, 0.35, uv().y ).mul( smoothstep( 1, 0.7, uv().y ) ).mul( smoothstep( 0, 0.4, uv().x ) ).mul( smoothstep( 1, 0.6, uv().x ) ).mul( see ).mul( float( 0.75 ) ) );
	m.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
	const a = new THREE.PlaneGeometry( 0.1, 1 ), g = a.clone(), b = new THREE.PlaneGeometry( 0.1, 1 ).rotateY( Math.PI / 2 ); // (two, crossed: seen from any side)
	for ( const k of [ 'position', 'normal', 'uv' ] ) { const p = a.attributes[ k ], q = b.attributes[ k ], n = new Float32Array( p.array.length * 2 ); n.set( p.array ); n.set( q.array, p.array.length ); g.setAttribute( k, new THREE.BufferAttribute( n, p.itemSize ) ); }
	g.setIndex( [ ...a.index.array, ...Array.from( b.index.array, ( i ) => i + 4 ) ] );
	const S = new THREE.InstancedBufferAttribute( new Float32Array( MAX ), 1 ); g.setAttribute( 'see', S );
	const mesh = new THREE.InstancedMesh( g, m, MAX ); mesh.frustumCulled = false; mesh.visible = false; scene.add( mesh );
	const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), f3 = new THREE.Vector3(), Y = new THREE.Vector3( 0, 1, 0 );
	const rnd = ( i ) => { const x = Math.sin( i * 127.1 + 3.3 ) * 43758.5453; return x - Math.floor( x ); };
	return {
		mesh,
		/** at the stage's time T */
		update( fans, T ) {

			const n = Math.min( MAX, fans.length * EACH ); mesh.count = n; mesh.visible = n > 0;
			for ( let i = 0; i < n; i ++ ) {

				const f = fans[ Math.floor( i / EACH ) ], [ fx, fy, fz ] = f.f, p = f.blow ? f.blow( T ) : 1, far = f.up ? f.len * ( 1 - 3.5 / f.v ) + 1 : f.len, len = f.up ? 1.6 : 1 + f.v * 0.12;
				const u = ( ( T * f.v * ( 0.55 + 0.3 * rnd( i ) ) / far + rnd( i + 500 ) ) % 1 + 1 ) % 1, d = u * far, a = rnd( i + 900 ) * 6.283 + ( f.carry || f.up ? T * 1.2 : 0 ), r = f.r * Math.sqrt( rnd( i + 1300 ) ) * 0.95;
				// (across the stream: along its side, and its up)
				const sx = f.up ? 1 : fz, sz = f.up ? 0 : - fx, cx = Math.cos( a ) * r, cy = Math.sin( a ) * r, x = f.x + fx * d + sx * cx, y = f.y + fy * d + ( f.up ? 0 : cy ), z = f.z + fz * d + sz * cx + ( f.up ? cy : 0 );
				const hid = f.lee.some( ( [ x0, x1, z0, z1 ] ) => x > x0 && x < x1 && z > z0 && z < z1 );
				S.array[ i ] = hid ? 0 : p * Math.min( 1, u * 8 ) * Math.min( 1, ( 1 - u ) * 5 );
				mesh.setMatrixAt( i, M.compose( v.set( x, y, z ), q.setFromUnitVectors( Y, f3.set( fx, fy, fz ) ), s.set( 1, len, 1 ) ) );

			}
			if ( n ) { S.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; }

		}
	};

}
