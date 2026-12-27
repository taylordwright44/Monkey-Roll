// The canyon's railway: nothing it runs through shows through it. Measured on the ground as it's drawn (its triangles), not as it's reckoned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { createLand } from '../src/render/land.js';
import { THEMES } from '../src/render/themes.js';
import { COURSES, getStage } from '../src/game/levels.js';
import { poseOf, KIND } from '../src/game/physics.js';

const ci = COURSES.findIndex( ( c ) => c.theme === 'canyon' ), land = createLand( new THREE.Scene() ), CELL = 8;
const drawn = () => { // → ( x, z ) => how high the ground's drawn there

	const { attributes: { position: P }, index: { array: I } } = land.ground.geometry, grid = new Map();
	for ( let t = 0; t < I.length; t += 3 ) { const x = [ 0, 1, 2 ].map( ( k ) => P.getX( I[ t + k ] ) ), z = [ 0, 1, 2 ].map( ( k ) => P.getZ( I[ t + k ] ) ); if ( Math.hypot( x[ 0 ], z[ 0 ] ) < 280 ) for ( let a = Math.floor( Math.min( ...x ) / CELL ); a <= Math.floor( Math.max( ...x ) / CELL ); a ++ ) for ( let b = Math.floor( Math.min( ...z ) / CELL ); b <= Math.floor( Math.max( ...z ) / CELL ); b ++ ) { const k = `${ a },${ b }`; if ( ! grid.has( k ) ) grid.set( k, [] ); grid.get( k ).push( t ); } }
	return ( x, z ) => { let top = - 99; for ( const t of grid.get( `${ Math.floor( x / CELL ) },${ Math.floor( z / CELL ) }` ) ?? [] ) { const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => I[ t + k ] ), X = P.getX( a ), Z = P.getZ( a ), bx = P.getX( b ) - X, bz = P.getZ( b ) - Z, cx = P.getX( c ) - X, cz = P.getZ( c ) - Z, D = bx * cz - cx * bz, u = ( ( x - X ) * cz - cx * ( z - Z ) ) / D, v = ( bx * ( z - Z ) - ( x - X ) * bz ) / D; if ( u >= - 1e-6 && v >= - 1e-6 && u + v < 1.000001 ) top = Math.max( top, P.getY( a ) + u * ( P.getY( b ) - P.getY( a ) ) + v * ( P.getY( c ) - P.getY( a ) ) ); } return top; };

};
const REACH = { palm: 1, saloon: 5.4, store: 3.6, tower: 2.6, mine: 5, arch: 7.3, cactus: 1.3, bush: 1, rock: 3 };

COURSES[ ci ].stages.forEach( ( s, i ) => test( `round ${ s.name }: the line's clear of the ground, or well under it with a mouth at each end`, () => {

	const stage = getStage( ci, i ); land.set( THEMES.canyon, stage ); land.under( stage );
	const { line, root: { position: o } } = land, H = drawn(), across = ( q, w, f ) => { const [ x, z ] = line.at( q ), [ X, Z ] = line.at( q + 0.5 ), l = Math.hypot( X - x, Z - z ); return [ - w, - w / 2, 0, w / 2, w ].map( ( u ) => f( x + ( Z - z ) / l * u, z - ( X - x ) / l * u ) ); };
	assert.ok( line.tunnels.length > 0 );
	for ( let q = 0; q < line.length; q += 0.5 ) {

		if ( ! line.inside( q ) ) { const h = Math.max( ...across( q, 1.6, H ) ); assert.ok( h < line.Y - 0.3, `the ground's over the rails ${ q } m along: ${ ( h - line.Y ).toFixed( 1 ) } m` ); }
		else if ( line.deep( q ) ) { const h = Math.min( ...across( q, 1.6, H ) ); assert.ok( h > line.Y + 4.8, `the train shows through the hill ${ q } m along: ${ ( h - line.Y ).toFixed( 1 ) } m of it over the rails` ); }

	}
	// (each lining's far end: rock over all of it)
	for ( const [ a, b, cell ] of line.tunnels ) for ( const q of [ a + cell + 9, b - cell - 9 ] ) { const h = Math.min( ...across( q, 3.6, H ) ); assert.ok( h > line.Y + 6.2, `a tunnel's lining sticks out of its hill, ${ q.toFixed( 0 ) } m along: ${ ( h - line.Y ).toFixed( 1 ) }` ); }
	// (nothing stands on it, nor in a train's way; the stage itself is over it, or beside)
	for ( const [ kind, list ] of Object.entries( land.standing ) ) for ( const [ x, z, big ] of list ) if ( H( x, z ) < line.Y + 6 ) assert.ok( line.off( x, z ) > REACH[ kind ] * big + 1.5, `a ${ kind } at ${ x.toFixed( 0 ) } ${ z.toFixed( 0 ) } stands in its way` );
	for ( const g of stage.groups ) if ( ! g.move ) for ( let k = 0; k < g.pos.length; k += 9 ) { const x = g.pos[ k ] + g.x - o.x, y = g.pos[ k + 1 ] + g.y - o.y, z = g.pos[ k + 2 ] + g.z - o.z; if ( y < line.Y + 4.6 && y > line.Y - 1 ) assert.ok( line.off( x, z ) > 1.4, `the stage is in its way at ${ x.toFixed( 0 ) } ${ y.toFixed( 1 ) } ${ z.toFixed( 0 ) }` ); }
	for ( const [ kind, list ] of Object.entries( land.standing ) ) for ( const [ x, z, , y ] of list ) if ( Math.hypot( x, z ) < 260 ) { const up = y - H( x, z ); assert.ok( up < 0.05 && up > - 0.4, `a ${ kind } hangs ${ up.toFixed( 1 ) } m over the ground at ${ x.toFixed( 0 ) } ${ z.toFixed( 0 ) }` ); }
	// (the great rocks: in the way of no line and no deck, but behind its own mouths)
	for ( const g of stage.groups.filter( ( q ) => q.kind[ 0 ] === KIND.cliff ) ) {

		const V = []; for ( let k = 0; k < g.pos.length; k += 3 ) { const l = Math.hypot( g.pos[ k ], g.pos[ k + 1 ], g.pos[ k + 2 ] ); V.push( [ g.pos[ k ] / l, g.pos[ k + 1 ] / l, g.pos[ k + 2 ] / l, l ] ); }
		const within = ( x, y, z ) => { const d = [ x - g.x, y - g.y, z - g.z ], l = Math.hypot( ...d ); let best = - 2, r = 0; for ( const v of V ) { const c = ( v[ 0 ] * d[ 0 ] + v[ 1 ] * d[ 1 ] + v[ 2 ] * d[ 2 ] ) / l; if ( c > best ) { best = c; r = v[ 3 ]; } } return l < r + 0.3; };
		for ( const c of stage.crossings ) for ( let x = c.mouths[ 0 ][ 0 ] + 1; x < c.mouths[ 1 ][ 0 ] - 1; x += 1 ) for ( const u of [ - 1.7, 1.7 ] ) for ( const v of [ 0, 4 ] ) assert.ok( ! within( x, c.y + v, c.z + u ), `a rock at ${ g.x } ${ g.z } is in the way of the line at ${ c.z }, ${ x.toFixed( 0 ) } along` );
		for ( let q = 0; q < line.length; q += 2 ) { const [ x, z ] = line.at( q ); for ( const v of [ 0, 4.4 ] ) assert.ok( ! within( x + o.x, line.Y + o.y + v, z + o.z ), `a rock at ${ g.x } ${ g.z } is in the way of the line round it all` ); }

	}
	// a stage's own crossings: the ground's under their decks up to the rocks; and a train waiting in a rock is all of it in there
	for ( const [ n, c ] of stage.crossings.entries() ) {

		const [ [ a ], [ b ] ] = c.mouths; for ( let x = a; x <= b; x += 1 ) for ( const u of [ - 1.7, 0, 1.7 ] ) { const h = H( x - o.x, c.z + u - o.z ) + o.y; assert.ok( h < c.y - 0.6, `the ground's over the crossing's deck at ${ x.toFixed( 0 ) }: ${ ( h - c.y ).toFixed( 1 ) }` ); }
		const g = stage.groups.filter( ( q ) => q.train )[ n ]; let T = 0; while ( g.gone( T ) || ! g.gone( T - 0.02 ) ) T += 0.01;
		for ( const [ t, last ] of [ [ T, 0 ], [ T + 7.7, 1 ] ] ) { const x = poseOf( g, t ).x; assert.ok( x + 10.4 < a - 1 || x - 10.4 > b + 1, `${ last ? 'gone' : 'come' } in plain sight, at ${ x.toFixed( 1 ) } (mouths ${ a.toFixed( 1 ) }, ${ b.toFixed( 1 ) })` ); }

	}

} ) );
