// Haunted floors: down is into them, whichever way they face; and what buttons open
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStage } from '../src/game/stage.js';
import { createCollider, newBall, stepBall, toFrame, fromFrame, turnTo, fallen, jumpBall, KIND, DT } from '../src/game/physics.js';

const make = ( f, more = {} ) => { const stage = buildStage( { name: 't', make: ( S ) => { S.start( 0, 0, 0 ); f( S ); }, ...more } ), C = createCollider( stage ); return { stage, C, go( b, lean, s, t = 0 ) { for ( let i = 0; i < s / DT; i ++ ) stepBall( C, b, lean, t + i * DT ); return b; } }; };
const near = ( a, b, e = 0.05 ) => a.forEach( ( v, i ) => assert.ok( Math.abs( v - b[ i ] ) < e, `${ a } ≈ ${ b }` ) ), up = ( b ) => b.frame?.[ 1 ] ?? [ 0, 1, 0 ];

test( 'rolled at, a haunted wall is climbed, and stood on', () => {

	const { go } = make( ( S ) => { S.box( 0, 0, 0, 10, 10 ); S.slab( 5, 4, 0, 8, 10, 'left' ); } ), b = go( newBall( 0, 0.52, 0 ), { x: 1, z: 0 }, 1.6 );
	near( up( b ), [ - 1, 0, 0 ] ); assert.ok( b.y > 1, 'on up it' );
	const y = go( b, { x: 0, z: 0 }, 0.5 ).y; b.vx = b.vy = b.vz = 0; go( b, { x: 0, z: 0 }, 2 ); assert.ok( Math.abs( b.y - y ) < 2 && b.ground && Math.abs( b.x - 4.5 ) < 0.03, 'and stays' );

} );
test( 'beside it, standing or passing, nothing happens', () => { const { go } = make( ( S ) => { S.box( 0, 0, 0, 10, 40 ); S.slab( 5, 4, 0, 8, 40, 'left' ); } ), b = newBall( 4.51, 0.5, - 10 ); go( b, { x: 0, z: 1 }, 1.5 ); assert.equal( b.frame, null ); } );
test( 'any other floor puts down right again, and the way ahead is kept', () => {

	const b = newBall(); b.look = 0.7; const was = fromFrame( b, [ Math.sin( 0.7 ), 0, Math.cos( 0.7 ) ] ); turnTo( b, [ - 1, 0, 0 ] ); turnTo( b, [ 0, 0, 1 ] ); const ahead = fromFrame( b, [ Math.sin( 0.7 ), 0, Math.cos( 0.7 ) ] );
	turnTo( b, [ 0, 1, 0 ] ); assert.equal( b.frame, null ); assert.ok( Math.abs( Math.hypot( ...ahead ) - 1 ) < 1e-9 && Math.abs( b.look - 0.7 - b.spun ) < 1e-9 && was );
	const { go } = make( ( S ) => { S.box( 0, 0, 0, 10, 10 ); S.slab( 0, 4.8, 0, 9, 9, 'down', { pad: 13 } ); } ), c = newBall( 0, 3, 0 ); turnTo( c, [ 0, - 1, 0 ] ); go( c, { x: 0, z: 0 }, 1.5 ); assert.equal( c.frame, null ); assert.ok( Math.abs( c.y - 0.5 ) < 0.6 );

} );
test( 'right over, on stays on', () => { for ( const look of [ 0, 1, 2.5, - 2 ] ) { const b = newBall(); b.look = look; const f = [ Math.sin( look ), 0, Math.cos( look ) ]; turnTo( b, [ 0, - 1, 0 ] ); near( fromFrame( b, f ), f, 1e-6 ); near( toFrame( b, [ 0, - 1, 0 ] ), [ 0, 1, 0 ], 1e-6 ); } } );
test( 'a floor that turns onto its edge takes whoever is on it along, a jump there is off it', () => {

	const { go, C } = make( ( S ) => { S.box( 0, - 9, 0, 1, 1 ); S.slab( 0, 0, 0, 6, 6, 'up', { move: ( T ) => ( { roll: Math.min( 1, T / 2 ) * Math.PI / 2 } ) } ); } ), b = go( newBall( 0, 0.5, 0 ), { x: 0, z: 0 }, 3 );
	near( up( b ), [ - 1, 0, 0 ] ); assert.ok( b.ground && Math.abs( b.x + 0.5 ) < 0.05 && Math.hypot( b.y, b.z ) < 2.5 );
	assert.ok( jumpBall( b, 1 ) ); assert.ok( b.vx < - 7 ); for ( let i = 0; i < 20; i ++ ) stepBall( C, b, { x: 0, z: 0 }, 3 + i * DT ); assert.ok( b.x < - 1 );

} );
test( 'off its edge: gone, whichever way that is', () => { const { stage, go } = make( ( S ) => { S.box( 0, 0, 0, 4, 4 ); S.slab( 8, 0, 0, 4, 4, 'down' ); } ), b = newBall( 11, - 1, 0 ); turnTo( b, [ 0, - 1, 0 ] ); assert.ok( ! fallen( stage, b ) ); go( b, { x: 0, z: 0 }, 1.7 ); assert.ok( b.y > 5 && fallen( stage, b ) ); } );
test( 'a button opens its gate and brings its bridge, for whoever pressed it', () => {

	const { go } = make( ( S ) => { S.box( 0, 0, 0, 6, 10 ); S.button( 0, 0, 2, 1 ); S.part( 0, 0, 4, { lock: 1 } ).box( 0, 3, 0, 6, 0.4, { h: 3 } ); S.part( 0, 0, 9, { need: 1 } ).box( 0, 0, 0, 6, 8 ); } );
	const a = go( newBall( 2.4, 0.5, 0 ), { x: 0, z: 1 }, 2 ); assert.ok( a.z < 4 && ! a.open, 'past the button: shut' );
	const b = newBall( 0, 0.5, 0 ); go( b, { x: 0, z: 0.6 }, 2 ); assert.ok( b.open === 2 && b.z > 5 && b.y > 0.4, 'over it: through, and over the bridge' );

} );
test( 'a haunted road that twists right over: straight on goes straight through, without a knock, wherever on it', () => {

	const { go, C } = make( ( S ) => { S.box( 0, 0, 0, 6, 8 ); S.path( [ [ 0, 0, 3.9, 5, 0 ], [ 0, 0, 7, 5, 0 ], [ 0, 1, 16, 5, Math.PI / 2 ], [ 0, 2, 25, 5, Math.PI ], [ 0, 1, 34, 5, 1.5 * Math.PI ], [ 0, 0, 43, 5, 2 * Math.PI ], [ 0, 0, 47, 5, 2 * Math.PI ] ], { kind: KIND.spook } ); S.box( 0, 0, 52, 8, 10.2 ); } );
	for ( const x of [ - 1.7, - 0.6, 0, 1, 1.7 ] ) for ( const v of [ 4, 7, 11 ] ) {

		const b = newBall( x, 0.5, 0 ); b.vz = v; let hit = 0, air = 0;
		for ( let i = 0; i < 2400 && b.z < 49; i ++ ) { stepBall( C, b, { x: 0, z: 0.12 }, i * DT ); hit = Math.max( hit, b.hit ); air += i > 5 && ! b.ground ? DT : 0; }
		assert.ok( b.z >= 49 && ! b.frame, `through, from ${ x } at ${ v }` ); assert.ok( Math.abs( b.x - x ) < 0.7, `${ x } → ${ b.x }` ); assert.ok( hit < 1 && air < 0.15, `smooth: ${ hit }, ${ air }` );

	}
	const b = go( newBall( 0, 0.5, 9 ), { x: 0, z: 0 }, 0.3 ); assert.ok( jumpBall( b, 1 ) ); stepBall( C, b, { x: 0, z: 0 }, 1 ); stepBall( C, b, { x: 0, z: 0 }, 1 ); assert.ok( ! b.ground, 'a jump still gets off it' );

} );
test( 'an aimed trampoline throws to the same place, however sloppily it was rolled onto', () => {

	const { C } = make( ( S ) => { S.slab( 2.4, 0, 0, 4.4, 4.4, 'left', { pad: 13, to: [ - 2.4, 0.5, 3 ] } ); S.slab( - 2.4, 0, 3, 8, 12, 'right' ); } );
	for ( const [ y, z, vy, vz ] of [ [ 0, 0, 0, 0 ], [ 1, - 0.8, 3, - 3 ], [ - 1, 0.6, - 3, 5 ] ] ) {

		const b = newBall( 1.7, y, z ); turnTo( b, [ - 1, 0, 0 ] ); Object.assign( b, { vx: 3, vy, vz } );
		for ( let i = 0; i < 160 && ! ( b.x < 0 && b.ground ); i ++ ) stepBall( C, b, { x: 0, z: 0 }, i * DT );
		assert.ok( b.ground && Math.abs( b.y - 0.5 ) < 0.35 && Math.abs( b.z - 3 ) < 0.35, `${ b.y }, ${ b.z }` );

	}

} );
