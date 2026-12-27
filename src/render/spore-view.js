// Puffballs, swelling till they burst; and the little mushrooms along a dark road, that light up once they're touched
// and stay lit: what they show of the road is in the tiles' own material (shade.js's U.lamps).
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute } from 'three/tsl';
import { toon, LAMPS } from './shade.js';
import { puffAt } from '../game/physics.js';

const MAX = 48, TOUCH = 2.3, FAR = 44;
export function createSporeView( scene ) {

	// (white takes the instance's own colour)
	const part = ( g, c, own ) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, k = new THREE.Color( c ), a = new Float32Array( n * 3 ); for ( let i = 0; i < n; i ++ ) k.toArray( a, i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); g.setAttribute( 'own', new THREE.BufferAttribute( new Float32Array( n ).fill( own ), 1 ) ); g.deleteAttribute( 'uv' ); return g; };
	const mat = toon( { rim: 0.4 } );
	const own = attribute( 'own', 'float' ), paint = attribute( 'color', 'vec3' ).mul( attribute( 'tint', 'vec3' ).mul( own ).add( own.oneMinus() ) );
	mat.colorNode = paint; mat.emissiveNode = mat.emissiveNode.add( paint.mul( own ).mul( attribute( 'glow', 'float' ) ) );
	const spots = []; for ( let i = 0; i < 22; i ++ ) { const p = Math.acos( 1 - 1.7 * ( i + 0.5 ) / 22 ), a = i * 2.4; spots.push( part( new THREE.SphereGeometry( 0.11 + 0.05 * ( i % 3 ), 12, 6 ).scale( 1, 0.22, 1 ).rotateX( p ).rotateY( a ).translate( Math.sin( p ) * Math.sin( a ) * 0.985, Math.cos( p ) * 0.985, Math.sin( p ) * Math.cos( a ) * 0.985 ), 0xfff0d8, 0 ) ); }
	const bag = mergeGeometries( [ part( new THREE.SphereGeometry( 1, 24, 16 ), 0xffffff, 1 ), part( new THREE.TorusGeometry( 0.2, 0.09, 6, 14 ).rotateX( Math.PI / 2 ).translate( 0, 1, 0 ), 0x6a3a4a, 0 ), ...spots ] );
	const lamp = mergeGeometries( [ part( new THREE.CylinderGeometry( 0.12, 0.2, 0.8, 9 ).translate( 0, 0.4, 0 ), 0xf2e2cc, 0 ), part( new THREE.SphereGeometry( 0.62, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2 ).scale( 1, 0.8, 1 ).translate( 0, 0.72, 0 ), 0xffffff, 1 ), part( new THREE.ConeGeometry( 0.62, 0.14, 16, 1 ).rotateX( Math.PI ).translate( 0, 0.65, 0 ), 0xffffff, 1 ) ] );
	const [ bags, lamps ] = [ bag, lamp ].map( ( g ) => { g.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( MAX * 3 ), 3 ) ); g.setAttribute( 'glow', new THREE.InstancedBufferAttribute( new Float32Array( MAX ), 1 ) ); const m = new THREE.InstancedMesh( g, mat, MAX ); m.frustumCulled = false; m.castShadow = true; m.count = 0; m.visible = false; scene.add( m ); return m; } );
	const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), k3 = new THREE.Color(), COLD = new THREE.Color( 0x2c5560 ), WARM = new THREE.Color( 0xffb43a ), CALM = new THREE.Color( 0xe9a7ff ), RED = new THREE.Color( 0xff4a6a );
	let stage = null, lit = [];
	return {
		/** which are lit ( for the tests ) */
		get lit() { return lit; },
		/** dark again: a new stage, or a new go at it */
		out() { stage = null; },
		/** at the stage's time T; b: the ball they light for. → how many were just touched */
		update( st, T, dt, b ) {

			if ( stage !== st ) { stage = st; lit = st.lamps.map( () => 0 ); for ( const [ m, n ] of [ [ bags, st.puffballs.length ], [ lamps, st.lamps.length ] ] ) { m.count = Math.min( MAX, n ); m.visible = n > 0; } }
			for ( let i = 0; i < bags.count; i ++ ) {

				const p = st.puffballs[ i ], { r, swell } = puffAt( p, T ), shake = swell > 0.7 ? ( swell - 0.7 ) * 0.22 * Math.sin( T * 55 + i ) : 0;
				bags.setMatrixAt( i, M.compose( v.set( p.x + shake, p.y + r * 0.8, p.z ), q.identity(), s.set( r * ( 1 - shake ), r * ( 0.94 + shake ), r ) ) ); k3.copy( CALM ).lerp( RED, swell ).toArray( bags.geometry.attributes.tint.array, i * 3 ); bags.geometry.attributes.glow.array[ i ] = 0.2 + 0.75 * swell * swell;

			}
			let touched = 0;
			for ( let i = 0; i < lamps.count; i ++ ) {

				const p = st.lamps[ i ];
				if ( ! lit[ i ] && b && Math.hypot( p.x - b.x, p.z - b.z ) < TOUCH && Math.abs( p.y + 0.5 - b.y ) < 2 ) { lit[ i ] = 0.01; touched ++; }
				if ( lit[ i ] ) lit[ i ] = Math.min( 1, lit[ i ] + dt * 1.6 );
				const k = lit[ i ], pop = 1 + 0.5 * Math.sin( Math.PI * Math.min( 1, k * 1.6 ) );
				lamps.setMatrixAt( i, M.compose( v.set( p.x, p.y, p.z ), q.identity(), s.set( pop, 2 - pop > 0.5 ? 1 + ( 1 - pop ) * 0.5 : 0.75, pop ) ) ); k3.copy( COLD ).lerp( WARM, k ).toArray( lamps.geometry.attributes.tint.array, i * 3 ); lamps.geometry.attributes.glow.array[ i ] = 0.25 + 1.2 * k;

			}
			for ( const m of [ bags, lamps ] ) if ( m.count ) m.instanceMatrix.needsUpdate = m.geometry.attributes.tint.needsUpdate = m.geometry.attributes.glow.needsUpdate = true;
			// (the ones that matter to the road drawn: the nearest lit; fading in and out as they come and go)
			if ( st.lamps.length ) {

				const near = st.lamps.map( ( p, i ) => [ b ? Math.hypot( p.x - b.x, p.z - b.z ) : 0, i ] ).filter( ( [ , i ] ) => lit[ i ] ).sort( ( a, c ) => a[ 0 ] - c[ 0 ] );
				if ( b ) LAMPS[ 0 ].value.set( b.x, b.y - 0.5, b.z, 0.3 );
				for ( let k = 1; k < LAMPS.length; k ++ ) { const n = near[ k - 1 ], p = n && st.lamps[ n[ 1 ] ]; if ( p ) LAMPS[ k ].value.set( p.x, p.y, p.z, lit[ n[ 1 ] ] * Math.max( 0, Math.min( 1, ( FAR - n[ 0 ] ) / 12 ) ) ); else LAMPS[ k ].value.w = 0; }

			}
			return touched;

		}
	};

}
