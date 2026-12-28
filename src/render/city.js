// The casino's city: blocks of towers between streets of light, laid out anew for each stage; the Monkey Casino itself ahead of the
// start, signs on whatever faces the road, lights that sweep the sky, blimps going round, traffic far below. Nothing of it is ever
// near the track. About the land's middle; the streets are at y −95.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, attribute, cameraPosition, color, dot, float, floor, fract, max, min, mix, mrt, normalGeometry, normalView, positionGeometry, positionViewDirection, positionWorld, sin, smoothstep, step, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mulberry32 } from './noise.js';
import { U, toon } from './shade.js';
import { faces } from './faces.js';
import { FACE, cellAt } from '../game/stage.js';
import { SIGNS, signAt, signs, ticker } from './signs.js';

const { PI, hypot, atan2 } = Math;
const BLOCK = 46, FLOOR = - 95, NEON = [ 0xff2f92, 0x35d6ff, 0xffc73a, 0x9d5cff, 0x3dffa2 ];
const SHAPES = [ 'box', 'round', 'steps' ], TOWERS = 340, POSTERS = 34, REELS = 5, BEAMS = 10, CARS = 520, JETS = 11;
const plain = ( m ) => { m.mrtNode = mrt( { normal: vec4( normalView, 0 ) } ); return m; }; // (no ink round it)

export function createCity( root, { part } ) {

	const group = new THREE.Group(); group.visible = false; root.add( group );
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 ), e = new THREE.Euler(), cc = new THREE.Color();
	const many = ( geo, mat, n, into = group ) => { const m = new THREE.InstancedMesh( geo, mat, n ); m.frustumCulled = false; m.count = 0; into.add( m ); return m; };
	const own = ( geo, name, n, size ) => geo.setAttribute( name, new THREE.InstancedBufferAttribute( new Float32Array( n * size ), size ) );
	const far = smoothstep( 560, 150, positionWorld.xz.sub( cameraPosition.xz ).length() ), HAZE = color( 0x35105c );

	// ---- towers, 1 m each way: a wall's `face` how far along it ( 0–1 ), how long that is in the tower's widths, and 1 where that's its depth
	const boxes = ( list ) => mergeGeometries( list.map( ( [ w, y0, y1 ] ) => { const g = new THREE.BoxGeometry( w, y1 - y0, w ).translate( 0, ( y0 + y1 ) / 2, 0 ), u = g.attributes.uv, n = g.attributes.normal, a = new Float32Array( u.count * 3 ); for ( let i = 0; i < u.count; i ++ ) a.set( [ u.getX( i ), w, Math.abs( n.getX( i ) ) > 0.5 ? 1 : 0 ], i * 3 ); g.setAttribute( 'face', new THREE.BufferAttribute( a, 3 ) ); return g; } ) );
	const shapes = {
		box: () => boxes( [ [ 1, 0, 1 ] ] ), steps: () => boxes( [ [ 1, 0, 0.6 ], [ 0.74, 0.6, 0.82 ], [ 0.46, 0.82, 1 ] ] ),
		round: () => { const g = new THREE.CylinderGeometry( 0.5, 0.5, 1, 28 ).translate( 0, 0.5, 0 ), u = g.attributes.uv, a = new Float32Array( u.count * 3 ); for ( let i = 0; i < u.count; i ++ ) a.set( [ u.getX( i ), PI, 0 ], i * 3 ); g.setAttribute( 'face', new THREE.BufferAttribute( a, 3 ) ); return g; }
	};
	const wall = plain( new THREE.MeshBasicNodeMaterial() );
	{

		const f = attribute( 'face', 'vec3' ), size = attribute( 'size', 'vec4' ), tint = attribute( 'tint', 'vec3' ), h = positionGeometry.y, side = float( 1 ).sub( smoothstep( 0.4, 0.6, abs( normalGeometry.y ) ) );
		// (whole windows only; some towers have long ribbons of them, some tall slits)
		const ribbon = step( 0.72, size.w ), slit = step( size.w, 0.22 ), pitch = mix( mix( float( 3.2 ), float( 9 ), ribbon ), float( 2.1 ), slit ), n = floor( mix( size.x, size.z, f.z ).mul( f.y ).div( pitch ) ).max( 1 ), at = vec2( f.x.mul( n ), h.mul( size.y ).div( mix( float( 4 ), float( 9 ), slit ) ) ), p = fract( at ), id = floor( at ).add( floor( size.w.mul( 991 ) ) );
		const edge = mix( float( 0.16 ), float( 0.05 ), ribbon ), pane = smoothstep( edge, edge.add( 0.06 ), p.x ).mul( smoothstep( float( 1 ).sub( edge ), float( 0.94 ).sub( edge ), p.x ) ).mul( smoothstep( 0.22, 0.3, p.y ) ).mul( smoothstep( 0.8, 0.72, p.y ) );
		const hash = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ).mul( 43758.5453 ) ), on = smoothstep( 0.45, 0.5, hash.add( sin( U.time.mul( 0.13 ).add( hash.mul( 90 ) ) ).mul( 0.04 ) ) ); // (now and then one goes out, or on)
		const neon = smoothstep( 0.972, 0.978, h ).add( smoothstep( 0.012, 0.007, abs( h.sub( mix( float( 0.6 ), float( 0.82 ), step( 0.5, fract( size.w.mul( 7 ) ) ) ) ) ) ) ).clamp( 0, 1 );
		wall.colorNode = mix( HAZE, mix( color( 0x1a0c38 ), mix( color( 0xffd58a ), tint, 0.35 ), pane.mul( on ).mul( side ).mul( 0.68 ) ).add( tint.mul( neon ).mul( side ).mul( 1.1 ) ), far.mul( 0.75 ).add( 0.25 ) );

	}
	const towers = Object.fromEntries( SHAPES.map( ( k ) => { const g = shapes[ k ](); own( g, 'tint', TOWERS, 3 ); own( g, 'size', TOWERS, 4 ); return [ k, many( g, wall, TOWERS ) ]; } ) );

	// ---- the streets, and what drives there: white coming, red going
	const streets = new THREE.Mesh( new THREE.PlaneGeometry( 1, 1 ).rotateX( - PI / 2 ), plain( new THREE.MeshBasicNodeMaterial() ) ); streets.frustumCulled = false; group.add( streets );
	{ const w = attribute( 'at', 'vec2' ), k = abs( fract( w.div( BLOCK ) ).sub( 0.5 ) ), road = smoothstep( 0.45, 0.49, max( k.x, k.y ) ); streets.material.colorNode = mix( HAZE, mix( color( 0x120726 ), color( 0xff5fb8 ), road.mul( 0.8 ) ), far ); }
	streets.geometry.setAttribute( 'at', new THREE.BufferAttribute( new Float32Array( 8 ), 2 ) );
	const lane = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry( 1, 1 ).rotateX( - PI / 2 ); lane.setIndex( p.index ); for ( const k of [ 'position', 'normal', 'uv' ] ) lane.setAttribute( k, p.attributes[ k ] ); own( lane, 'run', CARS, 4 ); lane.instanceCount = CARS; }
	const traffic = new THREE.Mesh( lane, plain( new THREE.MeshBasicNodeMaterial() ) ); traffic.frustumCulled = false; group.add( traffic ); // (run: which street, across or along ( 0 / 1 ), how fast, how far on)
	{

		const r = attribute( 'run', 'vec4' ), L = 920, z = fract( r.w.add( U.time.mul( r.z ).div( L ) ) ).sub( 0.5 ).mul( L ).add( positionGeometry.z.mul( 13 ) ), x = r.x.add( positionGeometry.x.mul( 1.5 ) );
		traffic.material.positionNode = mix( vec3( z, FLOOR + 0.7, x ), vec3( x, FLOOR + 0.7, z ), r.y );
		const tail = mix( float( 1 ).sub( uv().y ), uv().y, step( 0, r.z ) ); // (brighter at its head)
		traffic.material.side = THREE.DoubleSide; traffic.material.colorNode = mix( HAZE, mix( color( 0xff3040 ), color( 0xfff3cf ), step( 0, r.z ) ).mul( mix( float( 1.25 ), float( 0.5 ), tail ) ), far );

	}

	// ---- signs: a picture each ( cell ), another by turns ( also: how far off on the sheet, how often ), bulbs running round
	const frame = ( along ) => { const p = uv(), px = p.mul( along ), rim = min( min( px.x, along.x.sub( px.x ) ), min( px.y, along.y.sub( px.y ) ) ), top = step( min( px.y, along.y.sub( px.y ) ), min( px.x, along.x.sub( px.x ) ) ), t = mix( px.y, px.x, top ), k = fract( t ), lit = step( 0.5, fract( floor( t ).div( 3 ).sub( U.time.mul( 0.5 ) ).add( 0.01 ) ) ); return { rim: step( rim, 1 ), bulb: smoothstep( 0.34, 0.24, vec2( k.sub( 0.5 ), rim.sub( 0.5 ) ).length() ).mul( mix( float( 0.45 ), float( 1.1 ), lit ) ) }; };
	const framed = ( pic ) => { const { rim, bulb } = frame( attribute( 'grid', 'vec2' ) ); return mix( pic, mix( color( 0x2a0b22 ), color( 0xffe7a0 ), bulb ), rim ); };
	const flat = () => new THREE.PlaneGeometry( 1, 1 ), poster = flat(); own( poster, 'cell', POSTERS, 4 ); own( poster, 'also', POSTERS, 2 ); own( poster, 'grid', POSTERS, 2 );
	const pm = plain( new THREE.MeshBasicNodeMaterial() ), posters = many( poster, pm, POSTERS ), sheet = signs();
	{ const c = attribute( 'cell', 'vec4' ), a = attribute( 'also', 'vec2' ), turn = step( 0.5, fract( U.time.mul( 0.38 ).add( a.y ) ) ); pm.colorNode = framed( texture( sheet, c.xy.add( uv().mul( c.zw ) ).add( vec2( a.x.mul( turn ), 0 ) ) ).rgb.mul( sin( U.time.mul( 1.1 ).add( a.y.mul( 40 ) ) ).mul( 0.07 ).add( 0.93 ) ) ); }
	// (a slot machine's three reels: they run, and stop one after another)
	const reel = flat(); own( reel, 'grid', REELS, 2 ); own( reel, 'phase', REELS, 1 ); const rm = plain( new THREE.MeshBasicNodeMaterial() ), reels = many( reel, rm, REELS ), CYCLE = 9;
	{

		const T = U.time.add( attribute( 'phase', 'float' ) ), round = floor( T.div( CYCLE ) ), t = fract( T.div( CYCLE ) ).mul( CYCLE ), col = floor( uv().x.mul( 3 ) ), stop = col.mul( 0.9 ).add( 2.6 ), rnd = ( k ) => floor( fract( sin( k.mul( 17.3 ).add( col.mul( 5.1 ) ).add( attribute( 'phase', 'float' ) ) ).mul( 917.7 ) ).mul( 4 ) );
		const run = smoothstep( 0, 1, t.div( stop ).clamp( 0, 1 ) ), y = uv().y.mul( 1.3 ).sub( 0.15 ).add( rnd( round ) ).add( run.mul( rnd( round.add( 1 ) ).sub( rnd( round ) ).add( 16 ) ) ), k = floor( y ).mod( 4 ), f = vec2( fract( uv().x.mul( 3 ) ), fract( y ) );
		const id = mix( mix( float( FACE.seven ), float( FACE.cherry ), step( 0.5, k ) ), mix( float( FACE.bell ), float( FACE.chip ), step( 2.5, k ) ), step( 1.5, k ) ), pics = typeof document === 'undefined' ? new THREE.Texture() : faces();
		const pic = texture( pics, vec2( id.mod( 4 ).add( f.x.mul( 0.96 ) ).add( 0.02 ).div( 4 ), float( 1 ).sub( floor( id.div( 4 ) ).add( 0.98 ).sub( f.y.mul( 0.96 ) ).div( 5 ) ) ) ).level( 1 ).rgb;
		rm.colorNode = framed( mix( pic, color( 0x2a0b22 ), step( 0.46, abs( f.x.sub( 0.5 ) ) ) ).mul( smoothstep( 0.75, 0.25, abs( uv().y.sub( 0.5 ) ) ).mul( 0.75 ).add( 0.25 ) ) );

	}
	const POLES = 60, poles = many( new THREE.BoxGeometry( 1, 1, 1 ), plain( new THREE.MeshBasicNodeMaterial( { color: 0x3a2258 } ) ), POLES );

	// ---- on two of the roofs: dice that tumble, a card that turns
	const glow = ( k ) => { const m = toon( { rim: 0.3, colorNode: attribute( 'color', 'vec3' ) } ); m.emissiveNode = m.emissiveNode.add( attribute( 'color', 'vec3' ).mul( k ) ); return m; }, gilt = glow( 0.38 );
	const picture = toon( { rim: 0.2, colorNode: texture( typeof document === 'undefined' ? new THREE.Texture() : faces(), uv() ).rgb } ); picture.emissiveNode = picture.emissiveNode.add( picture.colorNode.mul( 0.45 ) );
	const printed = ( g, ids ) => { const u = g.attributes.uv; for ( let i = 0; i < u.count; i ++ ) u.setXY( i, ...cellAt( ids[ Math.floor( i / 4 ) ], u.getX( i ), u.getY( i ) ) ); return g; };
	const dice = [ 0, 1 ].map( () => new THREE.Mesh( printed( new THREE.BoxGeometry( 13, 13, 13 ), [ FACE.one, FACE.six, FACE.two, FACE.five, FACE.three, FACE.four ] ), picture ) ), card = new THREE.Mesh( printed( new THREE.BoxGeometry( 20, 28, 0.8 ), [ FACE.gold, FACE.gold, FACE.gold, FACE.gold, FACE.ace, FACE.back ] ), picture );
	group.add( ...dice, card );

	// ---- the Monkey Casino, about its roof: a golden head with a crown on, its name under it, wings, fountains on the terrace
	const casino = new THREE.Group(); group.add( casino );
	const ball = ( r, x, y, z, c, sx = 1, sy = 1, sz = 1, n = 22 ) => part( new THREE.SphereGeometry( r, n, Math.round( n * 0.7 ) ).scale( sx, sy, sz ).translate( x, y, z ), c, 0 ), box = ( w, h, d, x, y, z, c ) => part( new THREE.BoxGeometry( w, h, d ).translate( x, y, z ), c, 0 );
	const solid = ( parts, into, mat = gilt ) => { const m = new THREE.Mesh( mergeGeometries( parts ), mat ); into.add( m ); return m; }, GILT = 0xffb52e, CREAM = 0xffe9bd, INK = 0x24102e;
	const head = new THREE.Group(); head.position.y = 15; casino.add( head );
	solid( [
		ball( 14, 0, 0, 0, GILT, 1.05, 1, 0.85, 30 ), ball( 7.4, 0, - 5.2, 8.6, CREAM, 1.25, 0.82, 0.7 ), ball( 1.1, - 1.9, - 3, 13.4, INK, 1, 0.7, 0.6, 8 ), ball( 1.1, 1.9, - 3, 13.4, INK, 1, 0.7, 0.6, 8 ),
		part( new THREE.TorusGeometry( 5.2, 0.6, 6, 22, PI * 0.76 ).rotateZ( PI * 1.12 ).translate( 0, - 4.2, 13.2 ), INK, 0 ),
		...[ - 1, 1 ].flatMap( ( s ) => [ ball( 5.6, s * 14.6, 1, - 0.5, GILT, 1, 1, 0.5 ), ball( 3.6, s * 14.8, 1, 1.6, CREAM, 1, 1, 0.4 ), ball( 6, s * 5, 3.4, 6.6, CREAM, 0.95, 1, 0.75 ), part( new THREE.BoxGeometry( 7, 1.5, 2 ).rotateZ( s * 0.16 ).translate( s * 5.2, 9.6, 10.4 ), 0xc27a12, 0 ) ] ),
		// (the crown)
		part( new THREE.CylinderGeometry( 10, 9.4, 4.4, 24 ).translate( 0, 15, 0 ), 0xff2f92, 0 ), part( new THREE.TorusGeometry( 9.7, 0.8, 6, 28 ).rotateX( PI / 2 ).translate( 0, 13, 0 ), CREAM, 0 ), ...Array.from( { length: 8 }, ( _, k ) => { const a = k * PI / 4, x = 9 * Math.sin( a ), z = 9 * Math.cos( a ); return [ part( new THREE.ConeGeometry( 3.2, 9, 4 ).translate( x, 21, z ), 0xff2f92, 0 ), ball( 1.5, x, 26, z, CREAM, 1, 1, 1, 8 ) ]; } ).flat()
	], head );
	const eyes = [ - 1, 1 ].map( ( s ) => { const m = solid( [ ball( 2.4, 0, 0, 0, INK, 1, 1.25, 0.5 ), ball( 0.8, 0.8, 1.2, 1.1, 0xffffff, 1, 1, 0.5, 8 ) ], head ); m.position.set( s * 4.8, 3.4, 11.2 ); return m; } );
	solid( [ box( 44, 2.4, 30, 0, 0, 0, GILT ), box( 72, 1.6, 2, 0, - 1.4, 17, GILT ), box( 72, 1.6, 2, 0, - 20.6, 17, GILT ), box( 118, 5, 60, 0, - 44, 12, 0x7d1f5e ), box( 120, 1.4, 62, 0, - 41, 12, GILT ), box( 60, 1.4, 14, 0, - 40, 32, 0x35d6ff ), ...[ - 5, - 4, - 3, - 2, 2, 3, 4, 5 ].map( ( k ) => part( new THREE.CylinderGeometry( 1.6, 1.8, 30, 10 ).translate( k * 11, - 61, 43 ), CREAM, 0 ) ), box( 46, 30, 1, 0, - 61, 42.4, 0x4a1240 ), ...[ - 1, 0, 1 ].flatMap( ( k ) => [ box( 10, 17, 1, k * 13, - 67.5, 43, 0xffd36a ), part( new THREE.CylinderGeometry( 5, 5, 1, 20 ).rotateX( PI / 2 ).translate( k * 13, - 59, 43 ), 0xffd36a, 0 ), box( 0.9, 21, 1, k * 13, - 66, 43.4, 0x7d1f5e ), box( 10, 0.9, 1, k * 13, - 62, 43.4, 0x7d1f5e ) ] ), ...[ - 3, - 2, - 1, 0, 1, 2, 3 ].map( ( k ) => part( new THREE.BoxGeometry( 7, 1, 12 ).rotateX( 0.35 ).translate( k * 7, - 50, 47 ), k % 2 ? CREAM : 0xff2f92, 0 ) ), box( 120, 3, 8, 0, - 47.5, 42, GILT ) ], casino );
	const water = plain( new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false } ) ), jets = many( new THREE.CylinderGeometry( 1.5, 0.45, 1, 8, 1, true ).translate( 0, 0.5, 0 ), water, JETS, casino ); jets.count = JETS;
	water.colorNode = vec4( mix( color( 0x35d6ff ), color( 0xffffff ), positionGeometry.y ), mix( float( 0.75 ), float( 0.1 ), positionGeometry.y ) );

	// ---- lights over the sky: each a cone, brightest at its foot, soft at its sides
	const beamGeo = new THREE.CylinderGeometry( 13, 1.2, 1, 20, 1, true ).translate( 0, 0.5, 0 ); own( beamGeo, 'tint', BEAMS, 3 );
	const bm = plain( new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending } ) ), beams = many( beamGeo, bm, BEAMS );
	bm.colorNode = vec4( attribute( 'tint', 'vec3' ), smoothstep( 0.05, 0.9, abs( dot( normalView, positionViewDirection ) ) ).mul( float( 1 ).sub( positionGeometry.y ).pow( 1.4 ) ).mul( 0.34 ) );

	// ---- blimps, a message running along each side
	const news = ticker(), skin = toon( { rim: 0.35, colorNode: vec3( 1 ) } ), LONG = 21, FAT = 7;
	{

		const p = positionGeometry, s = step( 0, p.x ).mul( 2 ).sub( 1 ), z = p.z.mul( s ).negate(), on = smoothstep( 13.2, 13, abs( z ) ).mul( smoothstep( 2.75, 2.6, abs( p.y ) ) ).mul( step( 2, abs( p.x ) ) );
		const pic = texture( news.texture, vec2( z.div( 84 ).add( U.time.mul( 0.035 ) ), p.y.div( 5.4 ).add( 0.5 ) ) ).rgb, stripe = step( 0.5, fract( p.y.div( FAT ).add( 0.25 ).mul( 1 ) ) ), hull = mix( mix( color( 0x9d3dff ), color( 0xff4fa8 ), stripe ), color( 0xffc73a ), smoothstep( 15.8, 16, abs( p.z ) ) );
		skin.colorNode = mix( hull, vec3( 0 ), on ); skin.emissiveNode = skin.emissiveNode.add( mix( hull.mul( 0.4 ), pic, on ) );

	}
	const hull = new THREE.SphereGeometry( 1, 30, 20 ).scale( FAT, FAT, LONG ), under = mergeGeometries( [ box( 3, 2.4, 8, 0, - FAT - 0.7, 1, 0x3a2258 ), box( 3.1, 0.9, 5.6, 0, - FAT - 0.4, 1.6, 0xffe7a0 ), ...[ 0, 1, 2, 3 ].map( ( k ) => part( new THREE.BoxGeometry( 0.6, 7, 6 ).translate( 0, 5.6, - LONG + 4.5 ).rotateZ( k * PI / 2 + PI / 4 ), 0xffc73a, 0 ) ) ] );
	const blimps = [ 0, 1 ].map( () => { const g = new THREE.Group(); g.add( new THREE.Mesh( hull, skin ), new THREE.Mesh( under, gilt ) ); group.add( g ); return g; } );

	// ---- a big wheel, further off
	const wheel = new THREE.Group(), turning = new THREE.Group(); group.add( wheel ); wheel.add( turning );
	solid( [ part( new THREE.TorusGeometry( 40, 1, 6, 60 ), 0xff4fa8, 0 ), part( new THREE.TorusGeometry( 30, 0.6, 5, 50 ), 0x35d6ff, 0 ), ball( 4, 0, 0, 0, 0xffc73a ), ...Array.from( { length: 8 }, ( _, k ) => part( new THREE.BoxGeometry( 0.7, 80, 0.7 ).rotateZ( k * PI / 8 ), 0x9d5cff, 0 ) ), ...Array.from( { length: 16 }, ( _, k ) => ball( 3, 43 * Math.sin( k * PI / 8 ), 43 * Math.cos( k * PI / 8 ), 0, NEON[ k % 5 ], 1, 1, 1, 10 ) ) ], turning );
	solid( [ - 1, 1 ].map( ( s ) => part( new THREE.BoxGeometry( 2.4, 118, 2.4 ).translate( 0, - 59, 0 ).rotateZ( s * 0.34 ).translate( 0, 0, - 4 ), 0x5a2f8a, 0 ) ), wheel );

	let P = null, key = null, lamps = [], curve = null, round = 1, from = 0, since = 0;
	return {
		/** what stands where, about the land's middle: towers [ x, z, w, d, top ], signs [ x, y, z, w ], the casino, the blimps' way */
		get plan() { return P; },
		show( on ) { group.visible = on; },
		/** laid out for this stage; deep: from its lowest point down to the land's middle */
		place( stage, deep ) {

			const b = stage?.box ?? { x0: - 5, x1: 5, y0: 0, y1: 4, z0: - 30, z1: 30 }, hx = ( b.x1 - b.x0 ) / 2, hz = ( b.z1 - b.z0 ) / 2, name = stage?.name ?? '', k0 = [ name, hx, hz, b.y0, b.y1 ].join(); if ( k0 === key ) return; key = k0;
			let seed = 7; for ( const c of name ) seed = seed * 31 + c.charCodeAt( 0 ) | 0; const r = mulberry32( seed ), pick = ( l ) => l[ Math.floor( r() * l.length ) ];
			const st = stage?.start ?? { x: 0, y: 4, z: - 28 }, sx = st.x - ( b.x0 + b.x1 ) / 2, sz = st.z - ( b.z0 + b.z1 ) / 2, eye = st.y - b.y0 + deep, clear = ( x, z ) => hypot( Math.max( 0, Math.abs( x ) - hx ), Math.max( 0, Math.abs( z ) - hz ) );
			P = { towers: [], signs: [], hx, hz };

			// (the casino: ahead and a little to one side, as big in the sight from the start whatever's between)
			const far = hz + 122 - sz, s = far / 215, side = seed & 1 ? 1 : - 1, cx = sx + side * far * 0.25, cz = hz + 122, cy = eye - far * 0.02; P.casino = { x: cx, y: cy, z: cz, s, side };
			casino.position.set( cx, cy, cz ); casino.scale.setScalar( s ); casino.rotation.y = P.casino.yaw = atan2( sx - cx, sz - cz );
			// (the wheel: to the other side, further round)
			const wx = - side * ( hx + 150 + 30 * r() ), wz = hz * 0.4 + 60 + 50 * r(); wheel.position.set( wx, 14, wz ); wheel.rotation.y = atan2( sx - wx, sz - wz ); P.wheel = [ wx, wz ];

			// ---- blocks
			const count = { box: 0, round: 0, steps: 0 }, put = ( kind, x, z, w, tall, d, tint, style, yaw = 0 ) => { const m = towers[ kind ], i = count[ kind ]; if ( i >= TOWERS ) return; count[ kind ] ++; m.setMatrixAt( i, m4.compose( v.set( x, FLOOR, z ), q.setFromAxisAngle( up, yaw ), s3.set( w, tall, d ) ) ); cc.set( tint ).toArray( m.geometry.attributes.tint.array, i * 3 ); m.geometry.attributes.size.setXYZW( i, w, tall, d, style ); };
			const cells = [], X = Math.ceil( ( hx + 420 ) / BLOCK ), Z = Math.ceil( ( hz + 420 ) / BLOCK ), inCasino = ( x, z ) => { const c = Math.cos( P.casino.yaw ), n = Math.sin( P.casino.yaw ), a = x - cx, o = z - cz; return Math.abs( c * a - n * o ) < 66 * s + 18 && n * a + c * o > - 30 * s - 18 && n * a + c * o < 62 * s + 18; };
			const inSight = ( x, z, w ) => { const t = ( ( x - sx ) * ( cx - sx ) + ( z - sz ) * ( cz - sz ) ) / ( far * far * 1.04 ); return t > 0 && t < 1 && Math.abs( ( x - sx ) * ( cz - sz ) - ( z - sz ) * ( cx - sx ) ) / ( far * 1.02 ) < 50 * s * t + w; };
			for ( let i = - X; i < X; i ++ ) for ( let j = - Z; j < Z; j ++ ) { const x = ( i + 0.5 ) * BLOCK, z = ( j + 0.5 ) * BLOCK, o = clear( x, z ); if ( o < 84 || o > 400 || inCasino( x, z ) || hypot( x - wx, z - wz ) < 62 ) continue; cells.push( [ x, z, o ] ); }
			cells.sort( ( a, c ) => a[ 2 ] - c[ 2 ] ); cells.length = Math.min( cells.length, TOWERS - 4 );
			const hosts = [];
			for ( const [ x0, z0, o ] of cells ) {

				if ( r() < 0.07 ) continue; // (a square)
				const w = 17 + 17 * r(), d = 17 + 17 * r(), low = inSight( x0, z0, 22 ), x = x0 + ( r() - 0.5 ) * ( 38 - w ), z = z0 + ( r() - 0.5 ) * ( 38 - d ); let tall = 62 + 120 * r() ** 1.2 * Math.min( 1, 0.45 + o / 330 ); if ( low ) tall = 45 + 25 * r();
				const n = r(), kind = n < 0.6 ? 'box' : n < 0.8 ? 'round' : 'steps', wide = kind === 'round' ? Math.min( w, d ) : w, deepTo = kind === 'round' ? wide : d;
				put( kind, x, z, wide, tall, deepTo, pick( NEON ), r() ); P.towers.push( [ x, z, wide, deepTo, FLOOR + tall ] ); if ( kind === 'box' && o < 230 ) hosts.push( { x, z, w: wide, d: deepTo, top: FLOOR + tall, o } );

			}
			{ const c = Math.cos( P.casino.yaw ), n = Math.sin( P.casino.yaw ), at = ( a, o ) => [ cx + ( c * a + n * o ) * s, cz + ( - n * a + c * o ) * s ], h = cy - FLOOR; put( 'box', ...at( 0, 0 ), 42 * s, h, 28 * s, 0xffc73a, 0.5, P.casino.yaw ); for ( const k of [ - 1, 1 ] ) { put( 'steps', ...at( k * 38, - 2 ), 32 * s, h - 14 * s, 24 * s, 0xff2f92, 0.4, P.casino.yaw - k * 0.32 ); } }
			for ( const [ k, m ] of Object.entries( towers ) ) { m.count = count[ k ]; m.instanceMatrix.needsUpdate = m.geometry.attributes.tint.needsUpdate = m.geometry.attributes.size.needsUpdate = true; }

			// ---- signs: on the towers seen first from the start, on the side that faces the road
			let np = 0, nr = 0, pole = 0; const seen = ( h ) => Math.abs( atan2( h.x - sx, h.z - sz ) ), bar = ( x, y, z, w, h, d, yaw ) => { if ( pole < POLES ) poles.setMatrixAt( pole ++, m4.compose( v.set( x, y, z ), q.setFromAxisAngle( up, yaw ), s3.set( w, h, d ) ) ); };
			const sign = ( name, x, y, z, w, h, yaw ) => {

				P.signs.push( [ x, y, z, w, name ] ); const grid = [ Math.max( 6, Math.round( w / 1.3 / 3 ) * 3 ), Math.max( 6, Math.round( h / 1.3 ) ) ]; m4.compose( v.set( x, y, z ), q.setFromAxisAngle( up, yaw ), s3.set( w, h, 1 ) );
				if ( name === 'reels' ) { reels.setMatrixAt( nr, m4 ); reel.attributes.grid.setXY( nr, ...grid ); reel.attributes.phase.setX( nr ++, r() * 40 ); return; }
				const c = signAt( name ), pad = 0.002; posters.setMatrixAt( np, m4 ); poster.attributes.cell.setXYZW( np, c[ 0 ] + pad, c[ 1 ] + pad, c[ 2 ] - 2 * pad, c[ 3 ] - 2 * pad ); poster.attributes.grid.setXY( np, ...grid ); poster.attributes.also.setXY( np ++, SIGNS[ name + 2 ] ? signAt( name + 2 )[ 0 ] - c[ 0 ] : 0, r() );

			};
			{ const n = Math.sin( P.casino.yaw ), c = Math.cos( P.casino.yaw ), o = 18.2 * s; sign( 'casino', cx + n * o, cy - 11 * s, cz + c * o, 70 * s, 17.5 * s, P.casino.yaw ); }
			const WIDE = [ 'reels', 'monkey', 'hollow', 'jackpot', 'temple', 'cards', 'buffet', 'reels', 'flights', 'ball', 'odds', 'jackpot', 'monkey', 'reels' ], TALL = [ 'hotel', 'drink', 'slots', 'live' ]; let iw = Math.floor( r() * WIDE.length ), it = Math.floor( r() * 4 );
			hosts.sort( ( a, c ) => seen( a ) * 160 + a.o - seen( c ) * 160 - c.o ); const props = [];
			for ( const h of hosts ) {

				if ( np >= POSTERS - 1 || nr >= REELS && WIDE[ iw % WIDE.length ] === 'reels' && ( iw ++, false ) ) break;
				if ( P.signs.some( ( o ) => hypot( o[ 0 ] - h.x, o[ 2 ] - h.z ) < 40 ) ) continue; // (not one by another)
				const nz = Math.max( - hz, Math.min( hz, h.z ) ), ax = - h.x, az = nz - h.z, over = Math.abs( ax ) / ( hx + 80 ) > Math.abs( az ) / 90, yaw = over ? ( ax > 0 ? PI / 2 : - PI / 2 ) : az > 0 ? 0 : PI, n = Math.sin( yaw ), c = Math.cos( yaw ), len = over ? h.d : h.w, out = ( over ? h.w : h.d ) / 2 + 0.7;
				if ( h.top < eye + 16 && h.top > eye - 45 && ! inSight( h.x, h.z, 24 ) ) { // (on its roof: turned to whoever's at the start)

					if ( props.length < 2 && seen( h ) > 0.25 && seen( h ) < 1.1 && r() < 0.6 ) { props.push( h ); continue; }
					const name = WIDE[ iw ++ % WIDE.length ], face = atan2( sx - h.x, Math.min( sz + hz * 0.7, h.z - 20 ) - h.z ), q1 = SIGNS[ name ]?.[ 3 ] === 2, w = q1 ? 24 : 34, t = q1 ? 24 : 17; if ( name === 'reels' && nr >= REELS ) continue;
					sign( name, h.x, h.top + 4 + t / 2, h.z, w, t, face ); for ( const k of [ - 1, 1 ] ) bar( h.x + k * w * 0.36 * Math.cos( face ) - 0.9 * Math.sin( face ), h.top + 2 + t / 2, h.z - k * w * 0.36 * Math.sin( face ) - 0.9 * Math.cos( face ), 0.9, t + 4, 0.9, face );

				} else if ( h.top > eye + 16 ) {

					const tall = r() < 0.45, name = tall ? TALL[ it ++ % 4 ] : WIDE[ iw ++ % WIDE.length ]; if ( name === 'reels' && nr >= REELS ) continue;
					const half = SIGNS[ name ]?.[ 3 ] === 2 && ! tall, w = tall ? Math.min( 13, len * 0.6 ) : Math.min( half ? 22 : 32, len * 0.96 ), t = tall ? w * 2 : half ? w : w / 2, y = Math.min( h.top - 5 - t / 2, eye + 2 + 16 * r() );
					sign( name, h.x + n * out, y, h.z + c * out, w, t, yaw );

				}

			}
			posters.count = np; reels.count = nr; poles.count = pole; for ( const m of [ posters, reels, poles ] ) { m.instanceMatrix.needsUpdate = true; for ( const k of [ 'cell', 'also', 'grid', 'phase' ] ) if ( m.geometry.attributes[ k ] ) m.geometry.attributes[ k ].needsUpdate = true; }
			dice.forEach( ( d, i ) => { d.visible = !! props[ 0 ]; if ( d.visible ) d.position.set( props[ 0 ].x + ( i ? 7 : - 7 ), props[ 0 ].top + ( i ? 27 : 14 ), props[ 0 ].z + ( i ? 3 : - 3 ) ); } ); card.visible = !! props[ 1 ]; if ( props[ 1 ] ) card.position.set( props[ 1 ].x, props[ 1 ].top + 20, props[ 1 ].z );

			// ---- lights: two from the casino's terrace, the rest from roofs all round
			lamps = [ - 1, 1 ].map( ( k ) => { const c = Math.cos( P.casino.yaw ), n = Math.sin( P.casino.yaw ); return [ cx + ( c * k * 52 - n * 12 ) * s, cy - 30 * s, cz + ( - n * k * 52 - c * 12 ) * s, 0xffd98a ]; } );
			const roofs = P.towers.filter( ( t ) => clear( t[ 0 ], t[ 1 ] ) > 110 && clear( t[ 0 ], t[ 1 ] ) < 300 ); for ( let i = 0; i < BEAMS - 2; i ++ ) { const a = ( i + 0.5 ) / ( BEAMS - 2 ) * PI * 2, t = roofs.reduce( ( m, o ) => { const g = Math.cos( atan2( o[ 0 ], o[ 1 ] ) - a ) + o[ 4 ] * 0.002; return g > m[ 0 ] ? [ g, o ] : m; }, [ - 9, null ] )[ 1 ]; if ( t ) lamps.push( [ t[ 0 ], t[ 4 ], t[ 1 ], [ 0xff8ad0, 0x9fe6ff, 0xc9a8ff ][ i % 3 ] ] ); }
			beams.count = lamps.length; lamps.forEach( ( l, i ) => cc.set( l[ 3 ] ).toArray( beamGeo.attributes.tint.array, i * 3 ) ); beamGeo.attributes.tint.needsUpdate = true;

			// ---- the blimps' way: round the track, 46 m off it
			const pts = []; for ( const [ a, x, z ] of [ [ 0, 1, 1 ], [ 1, 1, - 1 ], [ 2, - 1, - 1 ], [ 3, - 1, 1 ] ] ) { for ( let k = 0; k <= 3; k ++ ) { const t = a * PI / 2 + k * PI / 6; pts.push( new THREE.Vector3( x * hx + 46 * Math.sin( t ), 0, z * hz + 46 * Math.cos( t ) ) ); } }
			curve = new THREE.CatmullRomCurve3( pts, true, 'catmullrom', 0.5 ); curve.arcLengthDivisions = 400; round = curve.getLength(); P.way = curve; { let near = 1e9; const x = - side * ( hx + 46 ), z = sz + 95; for ( let t = 0; t < 1; t += 0.01 ) { curve.getPointAt( t, v ); const d = hypot( v.x - x, v.z - z ); if ( d < near ) { near = d; from = t; } } } since = U.time.value; P.high = eye + 17;
			news.say( `♦  ${ ( name || 'MONKEY CASINO' ).toUpperCase() }  ♦  GOOD LUCK, MONKEY` );

			// ---- streets
			const L = 1100 + hx * 2, D = 1100 + hz * 2, at = streets.geometry.attributes.at, sp = streets.geometry.attributes.position; streets.position.y = FLOOR; streets.scale.set( L, 1, D ); for ( let i = 0; i < 4; i ++ ) at.setXY( i, sp.getX( i ) * L, sp.getZ( i ) * D ); at.needsUpdate = true;
			for ( let i = 0; i < CARS; i ++ ) { const along = r() < 0.6 ? 1 : 0, dir = r() < 0.5 ? 1 : - 1, wide = along ? hx + 190 : hz + 260, road = Math.round( ( r() * 2 - 1 ) * wide / BLOCK ) * BLOCK; lane.attributes.run.setXYZW( i, road + dir * 1.15, along, - dir * ( 16 + 14 * r() ), r() ); } lane.attributes.run.needsUpdate = true;

		},
		update() {

			if ( ! group.visible || ! P ) return;
			const T = U.time.value, c = P.casino;
			head.rotation.set( 0.05 * Math.sin( T * 0.8 ), 0.22 * Math.sin( T * 0.37 ), 0.05 * Math.sin( T * 0.55 ) );
			const w = T % 7, wink = 1 - 0.9 * Math.max( 0, 1 - Math.abs( w - 5 ) / 0.35 ), blink = 1 - 0.9 * Math.max( 0, 1 - Math.abs( w - 1.6 ) / 0.12 ); eyes[ 0 ].scale.y = blink; eyes[ 1 ].scale.y = Math.min( wink, blink );
			for ( let i = 0; i < JETS; i ++ ) { const k = i - ( JETS - 1 ) / 2, h = 4 + 11 * ( 0.5 + 0.5 * Math.sin( T * 1.3 + Math.abs( k ) * 0.7 ) ) * ( 0.75 + 0.25 * Math.sin( T * 0.41 ) ); jets.setMatrixAt( i, m4.compose( v.set( k * 5, - 39.4, 32 ), q.identity(), s3.set( 1, h, 1 ) ) ); } jets.instanceMatrix.needsUpdate = true;
			lamps.forEach( ( [ x, y, z ], i ) => beams.setMatrixAt( i, m4.compose( v.set( x, y, z ), q.setFromEuler( e.set( 0.42 * Math.sin( T * 0.23 + i * 1.9 ), 0, 0.5 * Math.sin( T * 0.31 + i * 2.7 ) ) ), s3.set( i < 2 ? c.s : 1, 290, i < 2 ? c.s : 1 ) ) ) ); beams.instanceMatrix.needsUpdate = true;
			dice.forEach( ( d, i ) => d.rotation.set( T * 0.5 + i, T * 0.34 + i * 2, 0 ) ); card.rotation.y = T * 0.7; turning.rotation.z = T * 0.1;
			// (the first in sight of the start, across from the casino; the other half way round from it)
			blimps.forEach( ( g, i ) => { const t = ( ( from + ( T - since ) * 5 / round + i * 0.5 ) % 1 + 1 ) % 1; curve.getPointAt( t, v ); g.position.set( v.x, P.high + 9 * i + 1.5 * Math.sin( T * 0.5 + i ), v.z ); curve.getTangentAt( t, v ); g.rotation.set( 0, atan2( v.x, v.z ), 0.04 * Math.sin( T * 0.7 + i ) ); } );

		}
	};

}
