// Loads the models: Draco meshes, KTX2 pictures. Their decoders are three's own: from its package on the dev server, copied to
// libs/ by a build (vite.config.js).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export async function loadAll( renderer, names ) {

	const base = import.meta.env.BASE_URL, libs = base + ( import.meta.env.DEV ? 'node_modules/three/examples/jsm/libs/' : 'libs/' );
	const draco = new DRACOLoader().setDecoderPath( libs + 'draco/gltf/' ).setWorkerLimit( 2 ), ktx2 = new KTX2Loader().setTranscoderPath( libs + 'basis/' ).setWorkerLimit( 2 ).detectSupport( renderer );
	const L = new GLTFLoader().setDRACOLoader( draco ).setKTX2Loader( ktx2 );
	try { return await Promise.all( names.map( ( n ) => L.loadAsync( `${ base }models/${ n }.glb` ) ) ); } finally { draco.dispose(); ktx2.dispose(); } // (and their workers)

}
