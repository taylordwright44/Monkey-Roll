// Every stage can be finished, by a bot that only tips the floor (bot.js); and the pieces are sound
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, getStage } from '../src/game/levels.js';
import { startSpot } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, KIND } from '../src/game/physics.js';
import { roll } from './bot.js';

// (just off track to ride, whichever way up that is)
const onTrack = ( { groups: [ g ] }, n ) => { for ( let k = 0; k < g.kind.length; k ++ ) if ( [ KIND.ride, KIND.coaster, KIND.glide ].includes( g.kind[ k ] ) ) { const d = [ 0, 1, 2 ].map( ( a ) => [ n.x, n.y, n.z ][ a ] - g.pos[ k * 3 + a ] ), up = d.reduce( ( s, v, a ) => s + v * g.nrm[ k * 3 + a ], 0 ); if ( up > 0.4 && up < 1 && Math.hypot( ...d ) < 1.1 ) return true; } return false; };

COURSES.forEach( ( c, ci ) => c.stages.forEach( ( s, i ) => test( `${ c.name }: ${ s.name }`, () => {

	const stage = getStage( ci, i ), C = createCollider( stage );
	const met = new Set(); // (bananas in the air, over a jump: rolled through)
	for ( const spot of [ 0, 3, 6 ] ) { const r = roll( stage, { spot, each: ( b ) => stage.bananas.forEach( ( n, j ) => { if ( Math.hypot( n.x - b.x, n.y - b.y, n.z - b.z ) < 0.95 ) met.add( j ); } ) } ); assert.ok( r.done !== null, `from place ${ spot }: ${ JSON.stringify( r ) }` ); assert.ok( r.done < stage.limit * 0.75, `with time to spare (${ r.done.toFixed( 1 ) } s)` ); }
	// (all eight stand where they start; every banana can be reached: something to stand on under it, at some time)
	for ( let k = 0; k < 8; k ++ ) { const q = startSpot( stage, k ), b = newBall( q.x, q.y, q.z ); for ( let n = 0; n < 240; n ++ ) stepBall( C, b, { x: 0, z: 0 }, n / 120 ); assert.ok( Math.hypot( b.x - q.x, b.y - q.y, b.z - q.z ) < 0.4, `place ${ k } holds` ); }
	for ( const [ j, n ] of stage.bananas.entries() ) assert.ok( met.has( j ) || onTrack( stage, n ) || [ 0, 1, 2, 3, 4, 5, 6, 8 ].some( ( T ) => { const b = newBall( n.x, n.y + 0.2, n.z ); for ( let t = 0; t < 120; t ++ ) { stepBall( C, b, { x: 0, z: 0 }, T + t / 120 ); if ( b.on >= 0 ) return true; } return false; } ), `banana ${ j } at ${ n.x.toFixed( 1 ) } ${ n.z.toFixed( 1 ) } hangs over nothing` );
	assert.ok( stage.bananas.length <= 60 && stage.bananas.some( ( b ) => b.worth === 10 ) || ci === 0 );

} ) ) );
