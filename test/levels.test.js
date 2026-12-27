// Every stage can be finished, by a bot that only tips the floor (bot.js); and the pieces are sound
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, getStage } from '../src/game/levels.js';
import { startSpot } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, poseOf, toLocal, KIND, G, JUMP } from '../src/game/physics.js';
import { MAX_PLAYERS } from '../src/game/name.js';
import { roll } from './bot.js';
import { pipeLine } from '../src/game/stage.js';
import { fallen } from '../src/game/physics.js';

// (just off track to ride, whichever way up that is)
const onTrack = ( { groups: [ g ] }, n ) => { for ( let k = 0; k < g.kind.length; k ++ ) if ( [ KIND.ride, KIND.coaster, KIND.glide ].includes( g.kind[ k ] ) ) { const d = [ 0, 1, 2 ].map( ( a ) => [ n.x, n.y, n.z ][ a ] - g.pos[ k * 3 + a ] ), up = d.reduce( ( s, v, a ) => s + v * g.nrm[ k * 3 + a ], 0 ); if ( up > 0.4 && up < 1 && Math.hypot( ...d ) < 1.1 ) return true; } return false; };

// (over a haunted floor, whichever way that faces: at some time)
const haunted = ( { groups }, n ) => groups.some( ( g ) => g.kind.includes( KIND.spook ) && [ 0, 1, 2, 3, 4, 5, 6, 8 ].some( ( T ) => {

	const p = g.move ? toLocal( poseOf( g, T ), n.x, n.y, n.z ) : [ n.x, n.y, n.z ];
	for ( let t = 0; t < g.kind.length; t += 3 ) if ( g.kind[ t ] === KIND.spook ) {

		const N = [ 0, 1, 2 ].map( ( a ) => g.nrm[ t * 3 + a ] ), at = ( k ) => [ 0, 1, 2 ].map( ( a ) => g.pos[ ( t + k ) * 3 + a ] ), [ A, B, C ] = [ at( 0 ), at( 1 ), at( 2 ) ], up = N.reduce( ( s, v, a ) => s + v * ( p[ a ] - A[ a ] ), 0 );
		const side = ( u, v ) => { const e = [ 0, 1, 2 ].map( ( a ) => v[ a ] - u[ a ] ), f = [ 0, 1, 2 ].map( ( a ) => p[ a ] - u[ a ] ); return N[ 0 ] * ( e[ 1 ] * f[ 2 ] - e[ 2 ] * f[ 1 ] ) + N[ 1 ] * ( e[ 2 ] * f[ 0 ] - e[ 0 ] * f[ 2 ] ) + N[ 2 ] * ( e[ 0 ] * f[ 1 ] - e[ 1 ] * f[ 0 ] ); };
		if ( up > 0.3 && up < 1.3 && side( A, B ) > - 1e-6 && side( B, C ) > - 1e-6 && side( C, A ) > - 1e-6 ) return true;

	}
	return false;

} ) );

// (in a fan's stream, not above where the ball floats)
const blownTo = ( { fans }, n ) => fans.some( ( f ) => { const d = [ n.x - f.x, n.y - f.y, n.z - f.z ], a = d.reduce( ( s, v, i ) => s + v * f.f[ i ], 0 ); return a > 0 && a < ( f.up ? f.len * ( 1 - 3.5 / f.v ) + 0.6 : f.len ) && Math.hypot( ...d.map( ( v, i ) => v - f.f[ i ] * a ) ) < f.r * 0.8; } );

// (how far from any floor, at the nearest it comes)
const fromFloor = ( stage, n ) => {

	const S = ( a, b ) => a.map( ( v, i ) => v - b[ i ] ), D = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
	const away = ( P, t, p ) => {

		const [ A, B, C ] = [ 0, 3, 6 ].map( ( k ) => [ P[ t + k ], P[ t + k + 1 ], P[ t + k + 2 ] ] ), ab = S( B, A ), ac = S( C, A ), ap = S( p, A ), N = [ ab[ 1 ] * ac[ 2 ] - ab[ 2 ] * ac[ 1 ], ab[ 2 ] * ac[ 0 ] - ab[ 0 ] * ac[ 2 ], ab[ 0 ] * ac[ 1 ] - ab[ 1 ] * ac[ 0 ] ], nn = D( N, N );
		if ( nn > 1e-12 ) { const a = D( ab, ab ), b = D( ab, ac ), c = D( ac, ac ), d = D( ap, ab ), e = D( ap, ac ), v = ( c * d - b * e ) / ( a * c - b * b ), w = ( a * e - b * d ) / ( a * c - b * b ); if ( v >= 0 && w >= 0 && v + w <= 1 ) return Math.abs( D( ap, N ) ) / Math.sqrt( nn ); }
		return Math.min( ...[ [ A, B ], [ B, C ], [ C, A ] ].map( ( [ a, b ] ) => { const e = S( b, a ), k = Math.max( 0, Math.min( 1, D( S( p, a ), e ) / ( D( e, e ) || 1 ) ) ); return Math.hypot( ...p.map( ( v, i ) => v - a[ i ] - e[ i ] * k ) ); } ) );

	};
	let best = Infinity;
	for ( const g of stage.groups ) if ( ! g.deco ) for ( let T = 0; T < ( g.move ? 16 : 0.1 ) && best > 1.4; T += 0.25 ) { const p = g.move ? toLocal( poseOf( g, T ), n.x, n.y, n.z ) : [ n.x - g.x, n.y - g.y, n.z - g.z ]; for ( let t = 0; t < g.pos.length; t += 9 ) best = Math.min( best, away( g.pos, t, p ) ); }
	return best;

};

COURSES.forEach( ( c, ci ) => c.stages.forEach( ( s, i ) => test( `${ c.name }: ${ s.name }`, () => {

	const stage = getStage( ci, i ), C = createCollider( stage );
	const near = stage.bananas.map( () => Infinity ), met = new Set(); // (bananas in the air, over a jump: rolled through)
	for ( const spot of [ 0, 3, 6 ] ) { const r = roll( stage, { spot, each: ( b ) => stage.bananas.forEach( ( n, j ) => { const d = Math.hypot( n.x - b.x, n.y - b.y, n.z - b.z ); near[ j ] = Math.min( near[ j ], d ); if ( d < 0.95 ) met.add( j ); } ) } ); assert.ok( r.done !== null, `from place ${ spot }: ${ JSON.stringify( r ) }` ); assert.ok( r.i >= stage.route.length - 2, `in at its end, not over it on the way (${ r.i } of ${ stage.route.length })` ); assert.ok( r.done < stage.limit * 0.75, `with time to spare (${ r.done.toFixed( 1 ) } s)` ); }
	// (all twelve stand where they start; every banana can be reached: something to stand on under it, at some time)
	for ( let k = 0; k < MAX_PLAYERS; k ++ ) { const q = startSpot( stage, k ), b = newBall( q.x, q.y, q.z ); for ( let n = 0; n < 240; n ++ ) stepBall( C, b, { x: 0, z: 0 }, n / 120 ); assert.ok( Math.hypot( b.x - q.x, b.y - q.y, b.z - q.z ) < 0.4, `place ${ k } holds` ); }
	for ( const [ j, n ] of stage.bananas.entries() ) assert.ok( met.has( j ) || onTrack( stage, n ) || haunted( stage, n ) || blownTo( stage, n ) || [ 0, 1, 2, 3, 4, 5, 6, 8 ].some( ( T ) => { const b = newBall( n.x, n.y + 0.2, n.z ); for ( let t = 0; t < 120; t ++ ) { stepBall( C, b, { x: 0, z: 0 }, T + t / 120 ); if ( b.on >= 0 ) return true; } return false; } ), `banana ${ j } at ${ n.x.toFixed( 1 ) } ${ n.z.toFixed( 1 ) } hangs over nothing` );
	// (none hung up out of reach over a floor, with nothing there that throws or blows you up to it)
	if ( ! stage.fans.length && ! stage.groups.some( ( g ) => g.spring ) ) for ( const [ j, n ] of stage.bananas.entries() ) if ( near[ j ] > 1.3 ) { const d = fromFloor( stage, n ); assert.ok( d < 1.5 || d > 4, `banana ${ j } at ${ n.x.toFixed( 1 ) } ${ n.y.toFixed( 1 ) } ${ n.z.toFixed( 1 ) } hangs ${ d.toFixed( 1 ) } m from any floor` ); }
	assert.ok( stage.bananas.length <= 60 && stage.bananas.some( ( b ) => b.worth === 10 ) || ci === 0 );

} ) ) );

test( 'the walls that come at you: in a hole as it sinks away, nobody\'s taken down through the floor; jumping alone clears neither kind, a trampoline only the low ones', () => {

	const find = ( name ) => { for ( const [ c, q ] of COURSES.entries() ) { const i = q.stages.findIndex( ( s ) => s.name === name ); if ( i >= 0 ) return getStage( c, i ); } };
	for ( const name of [ 'Hole in the Wall', 'Step Right Up!' ] ) {

		const s = find( name ), C = createCollider( s ), walls = s.groups.filter( ( g ) => g.gone ); assert.equal( walls.length, 8 );
		for ( const g of walls ) {

			let T = 0; while ( ! g.gone( T ) ) T += 0.05;
			const { x, z } = poseOf( g, T );
			for ( let u = - 5; u <= 5; u += 0.5 ) { const b = newBall( x + u, 0.5, z ); for ( let i = 0; i < 240; i ++ ) stepBall( C, b, { x: 0, z: 0 }, T + i / 120 ); assert.ok( b.y > 0.4 && b.y < 0.6, `${ name }: ${ u } across, at ${ b.y }` ); }

		}

	}
	const s = find( 'Step Right Up!' ), tops = s.groups.filter( ( g ) => g.gone ).map( ( g ) => Math.max( ...g.pos.filter( ( _, i ) => i % 3 === 1 ) ) ), up = ( v ) => v * v / ( 2 * G );
	const pad = Math.max( ...s.groups.map( ( g ) => g.spring ) ), low = tops.filter( ( y ) => y < 3 ), tall = tops.filter( ( y ) => y >= 3 );
	assert.ok( low.length === 3 && tall.length === 5 );
	for ( const y of low ) assert.ok( up( JUMP[ 1 ] ) + 0.5 < y && up( pad ) > y + 1 );
	for ( const y of tall ) assert.ok( up( pad ) + 1 < y && up( JUMP[ 2 ] ) + 1 < y );

} );

test( 'The Far Side: whichever side of the tube you\'re on, or fallen into it, you come out the same way without steering', () => {

	const c = COURSES.findIndex( ( q ) => q.name === 'Outer Space' ), stage = getStage( c, COURSES[ c ].stages.findIndex( ( s ) => s.name === 'The Far Side' ) ), C = createCollider( stage ), z = stage.route[ 0 ][ 2 ].track.F.at( -1 ).p[ 2 ];
	const F = pipeLine( [ [ 0, 12, z ], [ 0, 12, z + 30 ], [ - 6, 11.4, z + 62 ], [ - 6, 10.6, z + 94 ], [ 0, 10, z + 126 ], [ 0, 10, z + 150 ] ], { r: 4.2, outside: true, arc: Math.PI } ).F;
	const out = ( f, a, up, v ) => { const b = newBall( ...F[ Math.floor( f * F.length ) ].at( a, up ) ); b.vz = v; for ( let T = 0; T < 45; T += 1 / 120 ) { stepBall( C, b, { x: 0, z: b.ride ? 0 : 0.6 }, T ); if ( b.z > z + 205 && ( b.ground || b.ride ) ) return true; if ( fallen( stage, b ) ) return false; } return false; };
	for ( const v of [ 14, 28 ] ) for ( let k = 0; k < 8; k ++ ) assert.ok( out( 0.04, k * Math.PI / 4, 0.47, v ), `on it, ${ k * 45 }° round, ${ v } m/s` );
	for ( const f of [ 0.32, 0.65 ] ) for ( const v of [ 2, 28 ] ) assert.ok( out( f, Math.PI, - 0.9, v ), `inside it, ${ v } m/s` );

} );

test( 'the snow\'s ice and holes: straight on over them, slow or fast, ends in one', () => {

	const ci = COURSES.findIndex( ( c ) => c.theme === 'peaks' ), stage = ( name ) => getStage( ci, COURSES[ ci ].stages.findIndex( ( s ) => s.name === name ) );
	for ( const [ name, x, y, z, to ] of [ [ 'Black Ice', - 6, 3.2, 46, 63 ], [ 'The Summit', 6, 2.6, 27, 41 ], [ 'The Summit', 28, 9.8, 76, 96 ] ] ) for ( const v of [ 2.5, 5, 7 ] ) {

		const s = stage( name ), C = createCollider( s ), b = newBall( x, y + 0.5, z ); b.vz = v;
		for ( let t = 0; t < 1200 && b.z < to && b.y > y - 1; t ++ ) stepBall( C, b, { x: 0, z: 0 }, t / 120 );
		assert.ok( b.y < y - 0.9, `${ name } from ${ z } at ${ v } m/s: got to ${ b.z.toFixed( 1 ) }` );

	}

} );

test( 'a railway crossing: lamps before the train, the bar holds you back from it, nobody\'s pushed through the floor by it, and there\'s always time to cross', () => {

	const ci = COURSES.findIndex( ( c ) => c.name === 'Canyon' ), stage = getStage( ci, COURSES[ ci ].stages.findIndex( ( s ) => s.name === 'Runaway Rails' ) ), C = createCollider( stage );
	assert.equal( stage.crossings.length, 3 );
	const trains = stage.groups.filter( ( g ) => g.train ), bars = stage.groups.filter( ( g ) => g.gone && ! g.train );
	stage.crossings.forEach( ( c, k ) => {

		const g = trains[ k ], over = ( T ) => ! g.gone( T ) && Math.abs( poseOf( g, T ).x - c.x ) < 10.3 + 3.5;
		let free = 0, most = 0;
		for ( let T = 0; T < 48; T += 0.05 ) { if ( over( T ) ) assert.ok( c.on( T ) && c.on( T - 1.8 ), `lamps on at ${ T.toFixed( 1 ) }` ); if ( over( T ) ) assert.ok( ! bars[ k ].gone( T ) || ! over( T + 0.2 ), `the bar's down at ${ T.toFixed( 1 ) }` ); free = c.on( T ) ? 0 : free + 0.05; most = Math.max( most, free ); }
		assert.ok( most > 6, `${ most.toFixed( 1 ) } s to cross in` );
		for ( let from = 0; from < 12; from += 0.5 ) for ( const [ z, push ] of [ [ - 6, 1 ], [ - 3, 0 ] ] ) for ( const u of [ - 2, 0, 2 ] ) { // (rolled at it whenever, or stood under the bar)

			const b = newBall( c.x + u, c.y + 0.5, c.z + z ); let t = 0;
			for ( ; t < 1.5; t += 1 / 120 ) { stepBall( C, b, { x: 0, z: push }, from + t ); if ( b.y < c.y - 0.3 ) break; }
			assert.ok( b.y > c.y - 0.3 || over( from + t ) || over( from + t - 0.8 ) || Math.abs( b.x - c.x ) > 3.4, `from ${ from } s, ${ z } m off, ${ u } across: down at ${ b.x.toFixed( 1 ) } ${ b.z.toFixed( 1 ) }` );

		}
		// (and up against it, pushing, all the while the train's there: held)
		let T = 0; while ( bars[ k ].gone( T ) || ! bars[ k ].gone( T - 0.02 ) ) T += 0.01;
		const b = newBall( c.x + 1, c.y + 0.5, c.z - 5.5 ); for ( ; ! bars[ k ].gone( T ); T += 1 / 120 ) { stepBall( C, b, { x: 0, z: 1 }, T ); assert.ok( b.z < c.z - 3 && b.y > c.y, `held back, at ${ b.z.toFixed( 1 ) }` ); }

	} );

} );
