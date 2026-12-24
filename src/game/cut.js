// Holes cut in a stage's pieces, with three-bvh-csg: what's left has real edges, so the ball falls in and the drawing agrees.
//   cutOut( { pos, nrm, uv, kind }, holes, rim )   → the same, cut. The piece has to be closed (watertight).
//   a hole: { x, z, r } round, { x, z, w, d, yaw } square, { x, z, star: r }   (right through, top to bottom)
//           { x, y, z, arch: w, h, d, yaw }   a doorway: w wide, h to the top of its round head, d deep
import { BufferGeometry, Float32BufferAttribute, CylinderGeometry, BoxGeometry, ExtrudeGeometry, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';

const evaluator = new Evaluator();
evaluator.attributes = [ 'position', 'normal', 'uv', 'kind' ]; evaluator.useGroups = false;

function cutter( h, y0, y1, rim ) {

	let g;
	const mid = ( y0 + y1 ) / 2, tall = y1 - y0 + 2;
	if ( h.arch ) {

		const w = h.arch / 2, s = new Shape(), d = h.d ?? 3;
		s.moveTo( - w, - 0.01 ); s.lineTo( w, - 0.01 ); s.lineTo( w, h.h - w ); s.absarc( 0, h.h - w, w, 0, Math.PI, false ); s.lineTo( - w, - 0.01 );
		g = new ExtrudeGeometry( s, { depth: d, bevelEnabled: false, curveSegments: 14 } ).translate( 0, 0, - d / 2 ).rotateY( h.yaw ?? 0 ).translate( h.x, h.y, h.z );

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
