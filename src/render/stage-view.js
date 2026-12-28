// A stage drawn: its tiles, its moving parts, the bananas, the goal.
import * as THREE from 'three/webgpu';
import { attribute, uv, vec2, vec3, vec4, fract, abs, fwidth, smoothstep, mix, float, step, max, min, sin, atan, positionLocal, positionWorld, normalLocal, normalView, texture, mrt, mx_noise_float, cameraPosition, modelWorldMatrixInverse } from 'three/tsl';
import { U, LAMPS, only, toon, strata } from './shade.js';
import { faces } from './faces.js';
import { poseOf, GOAL } from '../game/physics.js';

const TILE = 1.25, NEARER = 0.0002; // (a layer: this much of the way to the camera)
const tileMaterial = () => {

	const k = attribute( 'kind', 'float' ), p = uv().div( TILE * 2 ), w = abs( fract( p ).sub( 0.5 ) ).mul( 2 ), f = fwidth( p ).mul( 2 ).max( 1e-4 );
	const c = smoothstep( float( 0.5 ).sub( f ), float( 0.5 ).add( f ), w ), check = c.x.add( c.y ).sub( c.x.mul( c.y ).mul( 2 ) );
	const is = ( n ) => step( n - 0.5, k ).mul( step( k, n + 0.5 ) );
	const top = smoothstep( 0.4, 0.6, normalLocal.y ); // (a moving block's sides, not checked)
	// ice: scratches and a sheen; a trampoline: rings; a mushroom's cap: spots
	const q = positionWorld.xz, scratch = smoothstep( 0.46, 0.5, abs( mx_noise_float( vec3( q.x.add( q.y ).mul( 0.35 ), q.x.sub( q.y ).mul( 1.6 ), 1 ) ) ) ), sheen = smoothstep( 0.1, 0.16, mx_noise_float( vec3( q.mul( 0.16 ), 4 ) ) );
	const ice = mix( mix( U.ice, U.iceB, sheen.mul( 0.55 ) ), vec3( 1 ), scratch.mul( 0.7 ) );
	const r = uv().length(), rings = smoothstep( 0.47, 0.5, abs( fract( r.mul( 0.62 ) ).sub( 0.5 ) ).mul( 2 ) );
	let spots = smoothstep( 0.27, 0.25, r );
	for ( let i = 0; i < 6; i ++ ) spots = max( spots, smoothstep( 0.19, 0.17, uv().sub( vec2( Math.sin( i * 1.047 ) * 0.66, Math.cos( i * 1.047 ) * 0.66 ) ).length() ) );
	// checkered earth (the same colour twice, but in places that have two), a loop's track of it, a speed pad's arrows running on
	const checks = ( v ) => { const g = fwidth( v ).mul( 2 ).max( 1e-4 ), d = smoothstep( float( 0.5 ).sub( g ), float( 0.5 ).add( g ), abs( fract( v ).sub( 0.5 ) ).mul( 2 ) ); return d.x.add( d.y ).sub( d.x.mul( d.y ).mul( 2 ) ); };
	const earth = mix( U.side, U.sideB, checks( vec2( positionLocal.x.add( positionLocal.z ), positionLocal.y ).div( 2 ) ) ), track = mix( U.side, U.sideB, check );
	const run = abs( fract( uv().y.add( abs( uv().x ).mul( 0.9 ) ).div( 1.3 ).sub( U.time.mul( 1.8 ) ) ).sub( 0.5 ) ).mul( 2 ), arrows = mix( U.boost, U.boostB, smoothstep( 0.46, 0.54, run ) );
	// track to ride: its two greens, a bright band across every few metres to run by, and lit a little: it's dark in a cave
	const band = smoothstep( 0.86, 0.88, abs( fract( uv().y.div( 9 ) ).sub( 0.5 ) ).mul( 2 ) ), rideway = mix( mix( U.moveA, U.moveB, check ), U.rail, band ).mul( 1.25 );
	// a coaster's: planks across, one in every few of them bright; wings of solar cells; a rock's craters
	const plank = uv().y.div( 1.1 ), seam = smoothstep( 0.8, 0.86, abs( fract( plank ).sub( 0.5 ) ).mul( 2 ) ), planks = mix( mix( U.plankA, U.plankB, step( 0.72, fract( plank.sub( 0.5 ).floor().div( 4 ).add( 0.01 ) ) ) ), U.side.mul( 0.55 ), seam.mul( 0.8 ) ).mul( 1.1 );
	const cell = abs( fract( positionLocal.xyz.mul( 1.6 ) ).sub( 0.5 ) ).mul( 2 ), cells = mix( U.solar, U.solarB, max( smoothstep( 0.84, 0.9, cell.x ), smoothstep( 0.84, 0.9, cell.y ) ) ).mul( 1.3 );
	const rocky = mix( U.rock, U.rockB, smoothstep( 0.12, 0.2, mx_noise_float( positionLocal.mul( 1.5 ) ) ) );
	// sweets: a swirl of two colours and white, slanting stripes; a cloud, pink beneath
	const swirl = fract( atan( uv().y, uv().x ).div( Math.PI * 2 ).mul( 2 ).add( r.mul( 1.5 ) ) ).mul( 4 ), candy = mix( mix( U.bumper, U.tileB, step( 1, swirl ) ), mix( U.wall, U.tileB, step( 3, swirl ) ), step( 2, swirl ) );
	const slant = abs( fract( positionLocal.y.add( positionLocal.x ).add( positionLocal.z ).mul( 0.42 ) ).sub( 0.5 ) ).mul( 2 ), cane = mix( U.bumper, U.tileB, smoothstep( 0.47, 0.53, slant ) );
	const cloud = mix( mix( U.tileA, vec3( 1 ), 0.55 ), vec3( 1.08 ), smoothstep( - 0.5, 0.35, normalLocal.y ) );
	// haunted: old boards with a cold light creeping over them; a trampoline of the same, its rings running out
	const creep = mx_noise_float( vec3( uv().mul( 0.42 ), U.time.mul( 0.35 ) ) ), vein = smoothstep( 0.1, 0, abs( creep ) ), breathe = sin( U.time.mul( 1.6 ) ).mul( 0.12 ).add( 0.88 );
	const haunted = mix( mix( U.spook, U.spookB, check ), U.glow, vein.mul( 0.75 ).mul( breathe ) ).mul( 1.12 ), ghostly = mix( U.spookB.mul( 0.8 ), U.glow, smoothstep( 0.4, 0.6, abs( fract( r.mul( 0.8 ).sub( U.time.mul( 0.9 ) ) ).sub( 0.5 ) ).mul( 2 ) ) ).mul( 1.2 );
	// a balloon: stripes from its crown down, a band round it
	const gore = step( 0.5, fract( uv().x.mul( 6 ) ) ), belt = smoothstep( 0.05, 0.045, abs( uv().y.sub( 0.62 ) ) ), gores = mix( mix( U.wall, U.stem, gore ), U.rail, belt );
	// a railway: sleepers in the gravel, two rails; a crossing's bar
	const across = abs( uv().x ), tie = smoothstep( 0.44, 0.5, abs( fract( uv().y.div( 1.05 ) ).sub( 0.5 ) ).mul( 2 ) ).mul( smoothstep( 1.5, 1.44, across ) ), steel = smoothstep( 0.13, 0.09, abs( across.sub( 0.85 ) ) );
	const railway = mix( mix( mix( vec3( 0.72, 0.5, 0.3 ), vec3( 0.6, 0.39, 0.22 ), smoothstep( - 0.05, 0.1, mx_noise_float( uv().mul( 1.7 ) ) ).mul( 0.6 ) ), vec3( 0.2, 0.085, 0.04 ), tie ), vec3( 0.78, 0.83, 0.92 ), steel ), warning = mix( vec3( 0.85, 0.04, 0.03 ), vec3( 1, 0.95, 0.88 ), smoothstep( 0.47, 0.53, slant ) );
	// a road in the dark: next to nothing of it, but where a lamp's lit
	const dim = mix( U.tileA, U.tileB, check ), shown = only( is( 28 ).greaterThan( 0.5 ), () => LAMPS.reduce( ( s, l, i ) => s.add( smoothstep( i ? 13 : 4.5, i ? 3 : 0.5, positionWorld.sub( l.xyz ).length() ).mul( l.w ) ), float( 0 ) ).min( 1 ).toVec3() ).x;
	// a great stalk: fibres up it, and lights running in its veins
	const onStalk = is( 29 ).greaterThan( 0.5 ), stalk = only( onStalk, () => { const fibre = smoothstep( - 0.25, 0.25, sin( uv().x.mul( 3 ).add( sin( uv().y.mul( 0.4 ) ).mul( 0.9 ) ) ).add( sin( uv().x.mul( 7.3 ).sub( uv().y.mul( 0.2 ) ) ).mul( 0.6 ) ) ); return mix( vec3( 0.6, 0.38, 0.66 ), vec3( 0.86, 0.66, 0.8 ), fibre ); } ), veins = only( onStalk, () => { const sap = smoothstep( 0.075, 0.03, abs( sin( uv().x.mul( 0.5 ).add( sin( uv().y.mul( 0.45 ) ).mul( 0.9 ) ).add( sin( uv().y.mul( 1.1 ).add( uv().x.mul( 0.7 ) ) ).mul( 0.35 ) ) ) ) ); return vec3( 0.08, 0.95, 0.85 ).mul( sap ).mul( sin( uv().y.mul( 0.9 ).sub( U.time.mul( 2 ) ) ).mul( 0.35 ).add( 0.65 ) ); } );
	// a wall of cut stone (a temple's): courses, each block its own shade, moss in the joints
	const wn = abs( normalLocal ), wx = mix( positionLocal.x, positionLocal.z, step( 0.7, wn.x ) ), wy = mix( positionLocal.y, positionLocal.z, step( 0.7, wn.y ) ).add( 100 ).div( 0.9 ), wf = fwidth( wx ).add( fwidth( wy ) ).max( 1e-4 ).toVar(); // (how fine: worked out for all, a branch can't)
	const walls = only( is( 3 ).greaterThan( 0.5 ), () => {

		const row = wy.floor(), q = wx.div( 1.7 ).add( fract( row.mul( 0.5 ) ) ).add( sin( row.mul( 12.9 ) ).mul( 0.12 ) ), own = fract( sin( q.floor().mul( 12.7 ).add( row.mul( 78.2 ) ) ).mul( 437.5 ) );
		const edge = min( float( 0.5 ).sub( abs( fract( q ).sub( 0.5 ) ) ).mul( 1.7 ), float( 0.5 ).sub( abs( fract( wy ).sub( 0.5 ) ) ).mul( 0.9 ) ), joint = float( 1 ).sub( smoothstep( float( 0.03 ), float( 0.035 ).add( wf ), edge ) ).mul( float( 1 ).sub( smoothstep( 0.1, 0.35, wf ) ) );
		const moss = smoothstep( 0.12, 0.2, mx_noise_float( positionWorld.mul( 0.55 ) ).add( float( 1 ).sub( smoothstep( 0, 0.16, edge ) ).mul( 0.16 ) ) ), cut = mix( mix( U.wall.mul( own.mul( 0.3 ).add( 0.85 ) ), U.grass.mul( 0.85 ), moss.mul( 0.7 ) ), U.wall.mul( 0.4 ), joint );
		return mix( U.wall, cut, U.blocks );

	} );
	const pics = texture( faces(), uv() ).rgb;
	const m = toon( { rim: 0.12, colorNode: mix( U.tileA, U.tileB, check ).mul( is( 0 ) ).add( earth.mul( is( 1 ) ) ).add( track.mul( is( 10 ) ) ).add( arrows.mul( is( 11 ) ) ).add( rideway.mul( is( 12 ).add( is( 16 ) ) ) ).add( planks.mul( is( 13 ) ) ).add( cells.mul( is( 14 ) ) ).add( rocky.mul( is( 15 ) ) ).add( U.rail.mul( is( 2 ) ) ).add( walls ).add( mix( U.moveA, mix( U.moveA, U.moveB, check ), top ).mul( is( 4 ) ) ).add( mix( U.bumper, U.tileB, smoothstep( 0.42, 0.44, positionLocal.y ).mul( smoothstep( 0.66, 0.64, positionLocal.y ) ) ).mul( is( 5 ) ) )
		.add( ice.mul( is( 6 ).add( is( 24 ) ) ) ).add( mix( U.pad, U.padB, rings ).mul( is( 7 ) ) ).add( mix( U.cap, U.spot, spots ).mul( is( 8 ) ) ).add( U.stem.mul( is( 9 ) ) ).add( candy.mul( is( 17 ) ) ).add( cane.mul( is( 18 ) ) ).add( cloud.mul( is( 19 ) ) ).add( haunted.mul( is( 20 ) ) ).add( ghostly.mul( is( 21 ) ) ).add( gores.mul( is( 22 ) ) ).add( pics.mul( is( 23 ) ) ).add( railway.mul( is( 25 ) ) ).add( warning.mul( is( 26 ) ) ).add( strata( positionWorld ).mul( is( 27 ) ) ).add( dim.mul( shown.mul( 0.5 ).add( 0.06 ) ).mul( is( 28 ) ) ).add( stalk.mul( is( 29 ) ) ).add( vec3( 0.045, 0.04, 0.06 ).mul( is( 30 ) ) ) } );
	m.emissiveNode = m.emissiveNode.add( haunted.mul( is( 20 ) ).add( ghostly.mul( is( 21 ) ) ).mul( 0.42 ) ).add( pics.mul( is( 23 ) ).mul( 0.16 ) ).add( mix( U.cap, U.spot, spots ).mul( is( 8 ) ).mul( U.lume ).mul( 0.5 ) ).add( U.stem.mul( vec3( 0.75, 0.6, 0.8 ) ).mul( is( 9 ) ).mul( U.lume ).mul( 0.28 ) ).add( dim.mul( vec3( 1, 0.86, 0.6 ) ).mul( shown ).mul( is( 28 ) ).mul( 0.55 ) ).add( veins.add( stalk.mul( 0.12 ) ).mul( is( 29 ) ) ); // (its own light: walls and ceilings are out of the moon's)
	// (pieces lying in one another: each layer drawn nearer the camera along its own line of sight, so it covers the same
	// pixels; the shadows see them where they are)
	m.positionNode = mix( positionLocal, modelWorldMatrixInverse.mul( vec4( cameraPosition, 1 ) ).xyz, attribute( 'layer', 'float' ).mul( NEARER ) );
	m.castShadowPositionNode = positionLocal;
	return m;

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

// a bunch: five from one stem, side by side, bowed outward, their tips coming back in
function bunchGeometry() {

	const pos = [], col = [], index = [], N = 11, M = 7, YELLOW = [ 1, 0.8, 0.08 ], GREEN = [ 0.62, 0.72, 0.12 ], BROWN = [ 0.28, 0.17, 0.05 ];
	const tube = ( at, thick, color ) => {

		const first = pos.length / 3;
		for ( let i = 0; i <= N; i ++ ) {

			const t = i / N, p = at( t ), d = at( Math.min( 1, t + 0.01 ) ).sub( at( Math.max( 0, t - 0.01 ) ) ).normalize(), a = new THREE.Vector3( 0, 0, 1 ).applyAxisAngle( new THREE.Vector3( 0, 1, 0 ), at.turn ?? 0 ).cross( d ).normalize(), b = d.clone().cross( a );
			for ( let k = 0; k < M; k ++ ) { const w = k / M * Math.PI * 2, q = p.clone().addScaledVector( a, Math.cos( w ) * thick( t ) ).addScaledVector( b, Math.sin( w ) * thick( t ) ); pos.push( q.x, q.y, q.z ); col.push( ...color( t ) ); }

		}
		for ( let i = 0; i < N; i ++ ) for ( let k = 0; k < M; k ++ ) { const a = first + i * M + k, b = first + i * M + ( k + 1 ) % M; index.push( a, b, a + M, b, b + M, a + M ); }
		for ( let k = 1; k < M - 1; k ++ ) { const e = first + N * M; index.push( first, first + k + 1, first + k, e, e + k, e + k + 1 ); }

	};
	for ( const [ turn, out, low ] of [ [ - 1.15, 0.9, 0.06 ], [ - 0.58, 1, 0 ], [ 0, 1.06, - 0.03 ], [ 0.58, 1, 0 ], [ 1.15, 0.9, 0.06 ] ] ) {

		const at = ( t ) => { const a = 1.45 - 2.35 * t, r = - 0.06 + 0.5 * out * Math.cos( a ); return new THREE.Vector3( Math.sin( turn ) * r, 0.02 + low * t + 0.52 * Math.sin( a ), Math.cos( turn ) * r - 0.15 ); };
		at.turn = turn; tube( at, ( t ) => 0.135 * ( t < 0.3 ? 0.42 + 0.58 * Math.sin( t / 0.3 * Math.PI / 2 ) : 1 - 0.72 * ( ( t - 0.3 ) / 0.7 ) ** 3.5 ), ( t ) => ( t > 0.93 ? BROWN : t < 0.12 ? GREEN : YELLOW ) );

	}
	tube( ( t ) => new THREE.Vector3( 0, 0.46 + 0.24 * t, - 0.17 - 0.07 * t * t ), ( t ) => 0.115 - 0.045 * t, ( t ) => ( t > 0.8 ? BROWN : GREEN ) );
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) ); g.setIndex( index );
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
	const bananas = new THREE.InstancedMesh( bananaGeometry(), toon( { colorNode: attribute( 'color', 'vec3' ), rim: 0.5 } ), MAX );
	bananas.material.emissiveNode = bananas.material.emissiveNode.add( attribute( 'color', 'vec3' ).mul( U.lume ).mul( 0.6 ) ); // (by night: to be seen)
	const bunches = new THREE.InstancedMesh( bunchGeometry(), bananas.material, MAX );
	for ( const m of [ bananas, bunches ] ) { m.frustumCulled = false; m.castShadow = true; scene.add( m ); }
	// the goal: a sign over two posts (the posts: the stage's), a tape across
	const goal = new THREE.Group(), white = toon( { color: 0xffffff } ), tex = sign();
	const board = new THREE.Mesh( new THREE.BoxGeometry( GOAL.w + 1.1, 1.35, 0.3 ), [ white, white, white, white, toon( { colorNode: texture( tex, uv() ).rgb } ), toon( { colorNode: texture( tex, uv() ).rgb } ) ] );
	board.position.y = GOAL.h + 0.7;
	const tape = new THREE.Mesh( new THREE.BoxGeometry( GOAL.w + 0.1, 0.2, 0.05 ), toon( { colorNode: mix( float( 1 ), float( 0.05 ), step( 0.5, fract( uv().x.mul( 9 ) ) ) ).toVec3() } ) );
	tape.position.y = 0.95;
	goal.add( board, tape );
	goal.traverse( ( o ) => { o.castShadow = true; } );
	scene.add( goal );
	// rings to roll into (blue) and out of (orange): a hoop, a whirl in it
	const hoops = new THREE.InstancedMesh( new THREE.TorusGeometry( 1.32, 0.17, 10, 40 ), toon( { colorNode: attribute( 'tint', 'vec3' ), rim: 0.6 } ), 16 );
	const wm = new THREE.MeshBasicNodeMaterial( { side: THREE.DoubleSide, transparent: true, depthWrite: false } ), wp = uv().sub( 0.5 ).mul( 2 ), wr = wp.length(), arms = smoothstep( - 0.1, 0.25, sin( atan( wp.y, wp.x ).mul( 3 ).add( wr.mul( 9 ) ).add( U.time.mul( 5 ).mul( attribute( 'spin', 'float' ) ) ) ) );
	wm.colorNode = vec4( mix( attribute( 'tint', 'vec3' ), vec3( 1 ), arms.mul( 0.65 ) ), mix( float( 0.92 ), float( 0.45 ), wr ) ); wm.mrtNode = mrt( { normal: vec4( normalView, 0 ) } );
	const whirls = new THREE.InstancedMesh( new THREE.CircleGeometry( 1.25, 40 ), wm, 16 );
	for ( const o of [ hoops, whirls ] ) { o.geometry.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( 48 ), 3 ) ); o.frustumCulled = false; o.visible = false; scene.add( o ); }
	whirls.geometry.setAttribute( 'spin', new THREE.InstancedBufferAttribute( new Float32Array( 16 ), 1 ) );
	hoops.castShadow = true;

	// buttons: a plate that lights up once it's been rolled over
	const plates = new THREE.InstancedMesh( new THREE.CylinderGeometry( 0.95, 1.1, 0.16, 28 ), toon( { rim: 0.4, colorNode: mix( attribute( 'tint', 'vec3' ), vec3( 1 ), smoothstep( 0.62, 0.58, positionLocal.xz.length() ).mul( 0.55 ) ) } ), 9 ); plates.geometry.setAttribute( 'tint', new THREE.InstancedBufferAttribute( new Float32Array( 27 ), 3 ) ); plates.frustumCulled = false; plates.visible = false; plates.receiveShadow = true; scene.add( plates );
	const setPlates = ( open ) => { stage.buttons.forEach( ( b, i ) => { const on = open >> b.id & 1; q.setFromUnitVectors( v.set( 0, 1, 0 ), s.fromArray( b.up ) ); plates.setMatrixAt( i, m4.compose( v.set( b.x + b.up[ 0 ] * ( on ? 0 : 0.06 ), b.y + b.up[ 1 ] * ( on ? 0 : 0.06 ), b.z + b.up[ 2 ] * ( on ? 0 : 0.06 ) ), q, s.setScalar( 1 ) ) ); new THREE.Color( on ? 0x4dff9e : 0xff3b4e ).toArray( plates.geometry.attributes.tint.array, i * 3 ); } ); plates.instanceMatrix.needsUpdate = plates.geometry.attributes.tint.needsUpdate = true; };

	let stage = null, parts = [], pressed = - 1;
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
				geo.setAttribute( 'uv', new THREE.BufferAttribute( g.uv, 2 ) ); geo.setAttribute( 'kind', new THREE.BufferAttribute( g.kind, 1 ) ); geo.setAttribute( 'layer', new THREE.BufferAttribute( g.layer, 1 ) );
				if ( g.unseen ) { const seen = []; for ( let i = 0; i < g.kind.length; i ++ ) if ( ! g.unseen.some( ( [ a, b ] ) => i >= a && i < b ) ) seen.push( i ); geo.setIndex( seen.length ? seen : [ 0, 0, 0 ] ); }
				const mesh = new THREE.Mesh( geo, mat );
				mesh.castShadow = mesh.receiveShadow = true;
				mesh.matrixAutoUpdate = false; mesh.visible = g.pos.length > 0; // (a part that only carries a mine)
				scene.add( mesh );
				return { g, seen: g.look ? { x: g.x, y: g.y, z: g.z, yaw: g.yaw, move: g.look } : g, mesh, still: ! g.move, kick: 0, there: g.need ? 0 : 1 };

			} );
			goal.visible = !! st.goal; tape.visible = true; plates.count = st.buttons.length; plates.visible = plates.count > 0; pressed = - 1;
			if ( st.goal ) { goal.position.set( st.goal.x, st.goal.y, st.goal.z ); goal.rotation.y = st.goal.yaw; }
			let n = 0;
			for ( const w of st.warps ) for ( const [ o, c, spin ] of [ [ w, w.color ?? 0x2f7bff, 1 ], [ w.to, 0xff8a1f, - 1 ] ] ) {

				m4.compose( v.set( o.x, o.y + 1.25, o.z ), q.setFromEuler( e.set( 0, o.yaw, 0 ) ), s.setScalar( 1 ) );
				for ( const h of [ hoops, whirls ] ) { h.setMatrixAt( n, m4 ); new THREE.Color( c ).toArray( h.geometry.attributes.tint.array, n * 3 ); h.geometry.attributes.tint.needsUpdate = h.instanceMatrix.needsUpdate = true; }
				whirls.geometry.attributes.spin.array[ n ++ ] = spin; whirls.geometry.attributes.spin.needsUpdate = true;

			}
			for ( const h of [ hoops, whirls ] ) { h.count = n; h.visible = n > 0; }
			api.update( 0, 0, {}, true );

		},
		/** a bumper or a spring just hit (its group's number): it swells for a moment */
		kick( i ) { if ( parts[ i ] ) parts[ i ].kick = 1; },
		update( T, now, gone, all = false, dt = 0, open = 0 ) {

			if ( ! stage ) return;
			if ( open !== pressed ) { pressed = open; setPlates( open ); }
			for ( const p of parts ) {

				if ( p.still && ! all && ! p.kick ) continue;
				// (a gate sinks away once it's open to me; a bridge grows once it's there)
				if ( p.g.lock || p.g.need ) { const to = p.g.need ? open >> p.g.need & 1 : open >> p.g.lock & 1 ? 0 : 1; p.there += Math.sign( to - p.there ) * Math.min( Math.abs( to - p.there ), dt * 1.8 ); p.mesh.visible = p.there > 0.01; }
				const o = poseOf( p.seen, T ), m = o.m, k = ( 1 + 0.18 * p.kick ) * ( p.g.need ? Math.max( 0.01, p.there ) : 1 ), h = p.g.spring ? 1 - 0.3 * p.kick : 1; // (a spring: squashed)
				p.kick = p.kick > 0.02 ? p.kick * Math.exp( - 9 * dt ) : 0;
				p.mesh.matrix.set( m[ 0 ] * k, m[ 1 ] * h, m[ 2 ] * k, o.x, m[ 3 ] * k, m[ 4 ] * h, m[ 5 ] * k, o.y - ( 1 - h ) * 1.2 - ( p.g.lock ? 4 * ( 1 - p.there ) : 0 ), m[ 6 ] * k, m[ 7 ] * h, m[ 8 ] * k, o.z, 0, 0, 0, 1 );
				p.mesh.matrixWorldNeedsUpdate = true;

			}
			let n = 0, l = 0;
			stage.bananas.forEach( ( b, i ) => {

				if ( gone[ i ] || n >= MAX || l >= MAX ) return;
				const a = now * 2.2 + i * 0.7, y = b.y + 0.08 * Math.sin( now * 3 + i );
				if ( b.worth === 1 ) bananas.setMatrixAt( n ++, m4.compose( v.set( b.x, y, b.z ), q.setFromEuler( e.set( 0, a, 0.3 ) ), s.setScalar( 1 ) ) );
				else bunches.setMatrixAt( l ++, m4.compose( v.set( b.x, y + 0.1, b.z ), q.setFromEuler( e.set( 0, a, 0.12 ) ), s.setScalar( 1.15 ) ) );

			} );
			bananas.count = n; bananas.visible = n > 0; bananas.instanceMatrix.needsUpdate = true;
			bunches.count = l; bunches.visible = l > 0; bunches.instanceMatrix.needsUpdate = true;

		}
	};
	return api;

}
