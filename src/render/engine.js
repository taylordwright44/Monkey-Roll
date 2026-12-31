// The renderer: the scene (colour and normals), then the sky, the ink and the grade. WebGPU, or WebGL 2 where there's none.
import * as THREE from 'three/webgpu';
import { Fn, mrt, output, vec2, vec3, vec4, float, uniform, texture, screenUV, normalView, normalize, mix, select } from 'three/tsl';
import { U, sky, outlineEdge, ink, grade, hazeFog } from './shade.js';
import { createSpeedFx } from './speedfx.js';
import { THEMES, TILES } from './themes.js';

export async function createEngine( { scale = 1 } = {} ) {

	const renderer = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance', forceWebGL: new URLSearchParams( location.search ).has( 'webgl' ) } );
	await renderer.init();
	renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.setClearColor( 0x000000, 0 );
	document.body.prepend( renderer.domElement );
	const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera( 58, 1, 0.1, 2200 );
	scene.fogNode = hazeFog();
	const sun = new THREE.DirectionalLight( 0xffffff, 3 ), hemi = new THREE.HemisphereLight( 0xffffff, 0xffffff, 1.3 );
	sun.castShadow = true; sun.shadow.mapSize.set( 2048, 2048 ); sun.shadow.bias = - 0.0012; sun.shadow.normalBias = 0.09;
	Object.assign( sun.shadow.camera, { left: - 34, right: 34, top: 34, bottom: - 34, near: 1, far: 190 } );
	scene.add( sun, sun.target, hemi );

	const uInv = uniform( new THREE.Matrix4() ), uWorld = uniform( new THREE.Matrix4() ), uCam = uniform( new THREE.Vector3() ), uNear = uniform( 0.1 ), uFar = uniform( 2200 );
	const sceneMRT = mrt( { output, normal: vec4( normalView, 0 ) } );
	sceneMRT.setBlendMode( 'normal', new THREE.BlendMode( THREE.MaterialBlending ) ); // (glass, normal w 0: leaves what's behind it as it is)
	const speedFx = createSpeedFx();
	let fov = 58, rt = null, quad = null, W = 0, H = 0;
	const make = () => {

		rt?.dispose(); quad?.material.dispose();
		rt = new THREE.RenderTarget( W, H, { count: 2, type: THREE.HalfFloatType, depthBuffer: true, samples: 4 } );
		rt.textures[ 0 ].name = 'output'; rt.textures[ 1 ].name = 'normal';
		rt.depthTexture = new THREE.DepthTexture( W, H, THREE.FloatType );
		const post = Fn( () => {

			const v = uInv.mul( vec4( screenUV.x.mul( 2 ).sub( 1 ), float( 1 ).sub( screenUV.y.mul( 2 ) ), 0.5, 1 ) ), dir = normalize( uWorld.mul( vec4( v.xyz.div( v.w ), 0 ) ).xyz );
			const { edge, d } = outlineEdge( { depthTex: rt.depthTexture, normalTex: rt.textures[ 1 ], uv: screenUV, px: vec2( 1 / W, 1 / H ), near: uNear, far: uFar } );
			const c = speedFx.sample( rt.textures[ 0 ] ).toVar(), over = sky( dir, uCam ).mul( float( 1 ).sub( c.a ) ).add( c.rgb ); // (blurred, a thing's edge has some sky in it)
			return vec4( grade( select( d.greaterThanEqual( 1 ), over, ink( over, edge ) ) ).mul( speedFx.dark() ).add( speedFx.lines() ), 1 );

		} );
		quad = new THREE.QuadMesh( new THREE.MeshBasicNodeMaterial( { colorNode: post(), blending: THREE.NoBlending } ) );

	};
	const E = {
		renderer, scene, camera, sun, scale, speedFx,
		resize() {

			const k = Math.min( devicePixelRatio, 2 ) * E.scale, w = Math.max( 2, Math.round( innerWidth * k ) ), h = Math.max( 2, Math.round( innerHeight * k ) );
			if ( w === W && h === H ) return;
			W = w; H = h;
			renderer.setSize( W, H, false );
			camera.aspect = W / H; fov = W < H ? 78 : 58; speedFx.aspect = W / H; camera.fov = fov; camera.updateProjectionMatrix();
			make();

		},
		/** sun: where a stage has it, if not where its place does */
		theme( name, sunAt = null ) {

			const T = THEMES[ name ];
			U.sunDir.value.set( ...( sunAt ?? T.sun ) ).normalize(); U.sunCol.value.set( T.sunCol ); U.zenith.value.set( T.zenith ); U.horizon.value.set( T.horizon );
			U.golden.value = T.golden; U.cover.value = T.cover; U.haze.value = T.haze; U.mottle.value = T.mottle ?? 1; U.stars.value = T.stars ?? 0; U.aurora.value = T.aurora ?? 0; U.moon.value = T.moon ?? 0; U.lume.value = T.lume ?? 0; U.blocks.value = T.blocks ? 1 : 0;
			for ( const [ k, c ] of Object.entries( { ...TILES, sideB: T.tiles.side, plankA: T.tiles.moveA, plankB: T.tiles.moveB, ...T.tiles } ) ) U[ k ].value.set( c );
			sun.color.set( T.sunCol ); sun.intensity = T.strength * ( sunAt ? 1.25 : 1 );
			hemi.color.set( T.fill[ 0 ] ); hemi.groundColor.set( T.fill[ 1 ] ); hemi.intensity = T.fill[ 2 ] * ( sunAt ? 0.45 : 1 ); // (a level about its shadows: deeper ones)
			return T;

		},
		/** the shadows: about here */
		light( x, y, z ) { const s = 2 * 68 / 2048; x = Math.round( x / s ) * s; z = Math.round( z / s ) * s; sun.target.position.set( x, y - 6, z ); sun.position.copy( U.sunDir.value ).multiplyScalar( 95 ).add( sun.target.position ); },
		/** the shaders of all there is to see, many at once ( each( e ): how far it is ) */
		compile( each ) { renderer.setRenderTarget( rt ); renderer.setMRT( sceneMRT ); try { return renderer.compileAsync( scene, camera, null, each ); } finally { renderer.setRenderTarget( null ); renderer.setMRT( null ); } },
		render() {

			const f = fov + speedFx.widen * ( W < H ? 0.7 : 1 );
			if ( Math.abs( f - camera.fov ) > 1e-3 ) { camera.fov = f; camera.updateProjectionMatrix(); }
			camera.updateMatrixWorld();
			uInv.value.copy( camera.projectionMatrixInverse ); uWorld.value.copy( camera.matrixWorld ); uCam.value.setFromMatrixPosition( camera.matrixWorld ); uNear.value = camera.near; uFar.value = camera.far;
			renderer.setRenderTarget( rt ); renderer.setMRT( sceneMRT );
			renderer.render( scene, camera );
			renderer.setMRT( null ); renderer.setRenderTarget( null );
			quad.render( renderer );

		}
	};
	E.resize();
	addEventListener( 'resize', () => E.resize() );
	return E;

}
