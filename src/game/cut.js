// Holes cut in a stage's pieces, with three-bvh-csg: what's left has real edges, so the ball falls in and the drawing agrees.
//   cutOut( { pos, nrm, uv, kind }, holes, rim )   → the same, cut. The piece has to be closed (watertight).
//   a hole: { x, z, r } round, { x, z, w, d, yaw } square, { x, z, star: r }, { x, z, flat: shape, r }   (right through, top to bottom)
//           { x, y, z, arch: w, h, d, yaw }   a doorway: w wide, h to the top of its round head, d deep
//           { x, y, z, up: shape, r, d }   through a wall (along z), standing on the floor at y: big enough for a ball
//   shapes: round, heart, star, square, triangle, flower, diamond, spade, club, monkey
import { BufferGeometry, Float32BufferAttribute, CylinderGeometry, BoxGeometry, ExtrudeGeometry, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';

const evaluator = new Evaluator();
evaluator.attributes = [ 'position', 'normal', 'uv', 'kind' ]; evaluator.useGroups = false;

// [ how far below its middle the floor is, its outline ], for a size of 1
const around = ( f, n = 48 ) => Array.from( { length: n }, ( _, i ) => { const t = i / n * Math.PI * 2, q = f( t ); return [ Math.cos( t ) * q, Math.sin( t ) * q ]; } );
const HEADS = [ [ 0, - 0.55, 0.72 ], [ 0, 0.45, 0.58 ], [ - 0.62, 0.58, 0.28 ], [ 0.62, 0.58, 0.28 ] ]; // (a monkey: its body, its head, its ears)
export const SHAPES = {
	round: [ 0.75, around( () => 1 ) ],
	heart: [ 0.35, Array.from( { length: 48 }, ( _, i ) => { const t = - i / 48 * Math.PI * 2; return [ Math.sin( t ) ** 3, ( 13 * Math.cos( t ) - 5 * Math.cos( 2 * t ) - 2 * Math.cos( 3 * t ) - Math.cos( 4 * t ) ) / 16 ]; } ) ],
	star: [ 0.5, Array.from( { length: 10 }, ( _, i ) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.6 : 1; return [ Math.cos( a ) * r, Math.sin( a ) * r ]; } ) ],
	square: [ 0.95, [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] ],
	triangle: [ 0.75, [ [ - 1.3, - 0.8 ], [ 1.3, - 0.8 ], [ 0, 1.4 ] ] ],
	flower: [ 0.7, around( ( t ) => 0.84 + 0.16 * Math.cos( 5 * ( t - Math.PI / 2 ) ), 60 ) ],
	diamond: [ 0.9, [ [ 0, - 1.05 ], [ 0.95, 0 ], [ 0, 1.05 ], [ - 0.95, 0 ] ] ],
	spade: [ 0.8, [ [ 0.32, - 1 ], [ 0.14, - 0.55 ], [ 0.5, - 0.72 ], [ 0.86, - 0.56 ], [ 0.98, - 0.2 ], [ 0.8, 0.2 ], [ 0.4, 0.62 ], [ 0, 1.1 ], [ - 0.4, 0.62 ], [ - 0.8, 0.2 ], [ - 0.98, - 0.2 ], [ - 0.86, - 0.56 ], [ - 0.5, - 0.72 ], [ - 0.14, - 0.55 ], [ - 0.32, - 1 ] ] ],
	club: [ 0.8, around( ( t ) => Math.max( ...[ [ 0, 0.5, 0.52 ], [ - 0.5, - 0.2, 0.52 ], [ 0.5, - 0.2, 0.52 ], [ 0, - 0.75, 0.3 ] ].map( ( [ x, y, r ] ) => { const b = x * Math.cos( t ) + y * Math.sin( t ), d = r * r - ( x * x + y * y - b * b ); return d < 0 ? 0.05 : b + Math.sqrt( d ); } ) ), 72 ) ],
	monkey: [ 1, around( ( t ) => Math.max( ...HEADS.map( ( [ x, y, r ] ) => { const b = x * Math.cos( t ) + y * Math.sin( t ), d = r * r - ( x * x + y * y - b * b ); return d < 0 ? 0.05 : b + Math.sqrt( d ); } ) ), 72 ) ]
};
const outline = ( name, r ) => { const s = new Shape(); SHAPES[ name ][ 1 ].forEach( ( [ x, y ], i ) => s[ i ? 'lineTo' : 'moveTo' ]( x * r, y * r ) ); s.closePath(); return s; };

function cutter( h, y0, y1, rim ) {

	let g;
	const mid = ( y0 + y1 ) / 2, tall = y1 - y0 + 2;
	if ( h.arch ) {

		const w = h.arch / 2, s = new Shape(), d = h.d ?? 3;
		s.moveTo( - w, - 0.01 ); s.lineTo( w, - 0.01 ); s.lineTo( w, h.h - w ); s.absarc( 0, h.h - w, w, 0, Math.PI, false ); s.lineTo( - w, - 0.01 );
		g = new ExtrudeGeometry( s, { depth: d, bevelEnabled: false, curveSegments: 14 } ).translate( 0, 0, - d / 2 ).rotateY( h.yaw ?? 0 ).translate( h.x, h.y, h.z );

	} else if ( h.up ) {

		const d = h.d ?? 3;
		g = new ExtrudeGeometry( outline( h.up, h.r ), { depth: d, bevelEnabled: false } ).translate( h.x, h.y + SHAPES[ h.up ][ 0 ] * h.r, h.z - d / 2 );

	} else if ( h.flat ) {

		g = new ExtrudeGeometry( outline( h.flat, h.r ), { depth: tall, bevelEnabled: false } ).translate( 0, 0, - tall / 2 ).rotateX( - Math.PI / 2 ).rotateY( h.yaw ?? 0 ).translate( h.x, mid, h.z );

	} else if ( h.star ) {

		const s = new Shape();
		for ( let i = 0; i < 10; i ++ ) { const a = i / 10 * Math.PI * 2, r = i % 2 ? h.star * 0.5 : h.star; s[ i ? 'lineTo' : 'moveTo' ]( Math.sin( a ) * r, Math.cos( a ) * r ); }
		g = new ExtrudeGeometry( s, { depth: tall, bevelEnabled: false } ).translate( 0, 0, - tall / 2 ).rotateX( Math.PI / 2 ).translate( h.x, mid, h.z );

	} else if ( h.r ) g = new CylinderGeometry( h.r, h.r, tall, 32 ).translate( h.x, mid, h.z );
	else g = new BoxGeometry( h.w, tall, h.d ).rotateY( h.yaw ?? 0 ).translate( h.x, mid, h.z );
	g = g.index ? g.toNonIndexed() : g;
	g.clearGroups();
	g.setAttribute( 'kind', new Float32BufferAttribute( new Float32Array( g.attributes.position.count ).fill( rim ), 1 ) );
	return g;

}

export function cutOut( t, holes, rim ) {

	const g = new BufferGeometry(); let y0 = Infinity, y1 = - Infinity;
	for ( const [ k, a, n ] of [ [ 'position', t.pos, 3 ], [ 'normal', t.nrm, 3 ], [ 'uv', t.uv, 2 ], [ 'kind', t.kind, 1 ] ] ) g.setAttribute( k, new Float32BufferAttribute( a, n ) );
	for ( let i = 1; i < t.pos.length; i += 3 ) { y0 = Math.min( y0, t.pos[ i ] ); y1 = Math.max( y1, t.pos[ i ] ); }
	const a = new Brush( g ), b = new Brush( mergeGeometries( holes.map( ( h ) => cutter( h, y0, y1, rim ) ) ) ); // (holes apart from each other: one cutter)
	a.updateMatrixWorld(); b.updateMatrixWorld();
	const A = evaluator.evaluate( a, b, SUBTRACTION ).geometry.toNonIndexed().attributes;
	return { pos: Array.from( A.position.array ), nrm: Array.from( A.normal.array ), uv: Array.from( A.uv.array ), kind: Array.from( A.kind.array, Math.round ) };

}
