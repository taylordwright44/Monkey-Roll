// The ghosts of a haunted stage: they float about where stage.ghosts says, turned the way they go, and are rolled through.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, mrt, vec4, vec3, float, mix, smoothstep, sin, atan, normalView, positionGeometry, positionLocal, positionViewDirection, instanceIndex, dot } from 'three/tsl';
import { U } from './shade.js';

const MAX = 16, THROUGH = 1.15; // m: this near its middle is through it
function geometry() {

	const of = ( g, c ) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute( 'uv' ); g.setAttribute( 'ink', new THREE.BufferAttribute( new Float32Array( g.attributes.position.count ).fill( c ), 1 ) ); return g; };
	const profile = [ [ 0.001, 0.95 ], [ 0.3, 0.9 ], [ 0.55, 0.7 ], [ 0.68, 0.4 ], [ 0.7, 0 ], [ 0.72, - 0.45 ], [ 0.82, - 0.9 ] ].reverse().map( ( [ x, y ] ) => new THREE.Vector2( x, y ) );
	const body = new THREE.LatheGeometry( profile, 28 ), eye = ( s ) => new THREE.SphereGeometry( 0.12, 12, 8 ).scale( 1, 1.5, 0.5 ).translate( s * 0.23, 0.42, 0.6 );
	return mergeGeometries( [ of( body, 0 ), ...[ - 1, 1 ].map( ( s ) => of( new THREE.SphereGeometry( 0.2, 10, 8 ).scale( 1.5, 0.8, 0.8 ).translate( s * 0.78, 0.05, 0.2 ), 0 ) ), of( eye( - 1 ), 1 ), of( eye( 1 ), 1 ), of( new THREE.SphereGeometry( 0.15, 12, 8 ).scale( 1, 1.3, 0.5 ).translate( 0, 0.06, 0.66 ), 1 ) ] );

}

export function createGhostView( scene ) {

	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.FrontSide } ), ink = attribute( 'ink', 'float' ), n = float( instanceIndex );
	// (its hem waves, more the lower)
	const p = positionGeometry, low = smoothstep( 0.1, - 0.9, p.y ).mul( ink.oneMinus() ), t = U.time.mul( 3.2 ).add( n.mul( 1.7 ) );
	m.positionNode = positionLocal.add( vec3( sin( t.add( p.y.mul( 3 ) ) ).mul( 0.13 ).mul( low ), sin( atan( p.x, p.z ).mul( 6 ).add( t ) ).mul( 0.12 ).mul( low ), sin( t.mul( 0.8 ).add( p.y.mul( 2 ) ) ).mul( 0.1 ).mul( low ) ) );
	const edge = float( 1 ).sub( dot( normalView, positionViewDirection ).abs() ), body = mix( vec3( 0.72, 0.86, 1 ), vec3( 0.95, 1, 1 ), smoothstep( 0.3, 0.75, edge ) );
	m.colorNode = vec4( mix( body, vec3( 0.07, 0.03, 0.16 ), ink ), mix( mix( float( 0.5 ), float( 0.95 ), smoothstep( 0.35, 0.8, edge ) ).mul( smoothstep( - 1.05, - 0.4, p.y ).mul( 0.75 ).add( 0.25 ) ), float( 0.92 ), ink ) );
	m.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
	const mesh = new THREE.InstancedMesh( geometry(), m, MAX ); mesh.frustumCulled = false; mesh.visible = false; scene.add( mesh );
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3( 0, 1, 0 );
	let was = new Set(), pop = [];
	return {
		mesh,
		/** at the stage's time T; ball: whose way through them counts; → where each it has just gone into is */
		update( ghosts, T, dt, ball = null ) {

			const through = [], now = new Set(); mesh.count = Math.min( MAX, ghosts.length ); mesh.visible = mesh.count > 0;
			for ( let i = 0; i < mesh.count; i ++ ) {

				const [ x, y, z ] = ghosts[ i ]( T ), a = ghosts[ i ]( T + 0.1 ), dx = a[ 0 ] - x, dz = a[ 2 ] - z;
				if ( ball && Math.hypot( ball.x - x, ball.y - y, ball.z - z ) < THROUGH ) { now.add( i ); if ( ! was.has( i ) ) { through.push( [ x, y, z ] ); pop[ i ] = 1; } }
				pop[ i ] = ( pop[ i ] ?? 0 ) * Math.exp( - 4 * dt );
				mesh.setMatrixAt( i, m4.compose( v.set( x, y, z ), q.setFromAxisAngle( UP, Math.hypot( dx, dz ) > 0.004 ? Math.atan2( dx, dz ) : Math.PI ), s.setScalar( 1.05 + 0.45 * pop[ i ] ) ) );

			}
			was = now; if ( mesh.visible ) mesh.instanceMatrix.needsUpdate = true;
			return through;

		}
	};

}
