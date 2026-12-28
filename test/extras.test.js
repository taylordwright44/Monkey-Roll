// Turning by the phone's tilt; who's watched; the chat kept
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wayUp } from '../src/ui/fullscreen.js';
import { createTilt, lean, turnOf, pitchOf, rollOf } from '../src/game/tilt.js';
import { steer, meant } from '../src/game/steer.js';
import { newBall } from '../src/game/physics.js';
import { createAwake } from '../src/ui/awake.js';
import { controlsIcon } from '../src/ui/controls.js';
import { watched } from '../src/game/watch.js';
import { createChatLog } from '../src/ui/chatlog.js';

const D = Math.PI / 180, near = ( a, b ) => assert.ok( Math.abs( a - b ) < 1e-9, `${ a }, ${ b }` );
test( 'tilt: the right edge dipped turns right, however the phone is held', () => {

	near( lean( 0, 20 ), 20 * D ); near( lean( 0, - 20 ), - 20 * D ); // (flat)
	near( lean( 90, 0 ), 0 ); near( lean( 45, 0 ), 0 ); // (upright, level, leant back or not)
	near( lean( 0, - 90, 90 ), 0 ); near( lean( 0, - 45, 90 ), 0 ); near( lean( 0, 45, 270 ), 0 ); // (on either side, level)
	// (on its side, its top to the left: a wheel turned right lifts its top; the other way up, the other way)
	near( lean( 20, 0, 90 ), 20 * D ); near( lean( - 20, 0, 90 ), - 20 * D ); near( lean( - 20, 0, 270 ), 20 * D ); near( lean( 0, - 20, 180 ), 20 * D );

} );
test( 'tilt: nothing when nearly level, all of it at 30°, the same both ways, never a jump', () => {

	assert.equal( Math.abs( turnOf( 2.9 * D ) ), 0 ); near( turnOf( 30 * D ), 1 ); near( turnOf( 80 * D ), 1 ); near( turnOf( - 15 * D ), - turnOf( 15 * D ) );
	for ( let a = - 40, was = turnOf( - 40 * D ); a <= 40; a += 0.5 ) { const v = turnOf( a * D ); assert.ok( v >= was - 1e-12 && v - was < 0.05 ); was = v; }

} );
test( 'tilt to roll: the top tipped away rolls ahead, from however it\'s held', () => {

	near( pitchOf( 0, 0, 1 ), 0 ); near( pitchOf( 0, 1, 0 ), 90 * D ); near( pitchOf( Math.sin( 40 * D ), 0, Math.cos( 40 * D ), 90 ), 40 * D ); near( pitchOf( - Math.sin( 40 * D ), 0, Math.cos( 40 * D ), 270 ), 40 * D );
	near( pitchOf( 0.6, 0.8 * Math.sin( 1 ), 0.8 * Math.cos( 1 ) ), 1 ); // (turned like a wheel meanwhile: the same)
	for ( const held of [ 0, 45, 90, 175 ] ) { const r = ( d ) => rollOf( ( held + d ) * D, held * D ); assert.equal( Math.abs( r( 2 ) ), 0 ); near( r( - 20 ), 1 ); near( r( 20 ), - 1 ); near( r( - 60 ), 1 ); assert.ok( r( - 10 ) > 0.3 && r( - 10 ) < 0.5 ); }

} );
test( 'tilt: tipped as far as is set for all of it, and rolling two thirds of that', () => {

	for ( const tip of [ 10, 30, 60 ] ) { near( turnOf( tip * D, tip ), 1 ); assert.ok( turnOf( tip * 0.8 * D, tip ) < 0.95 ); near( rollOf( 0, tip * 2 / 3 * D, tip ), 1 ); assert.ok( rollOf( 0, tip * 0.5 * D, tip ) < 0.95 ); }

} );
test( 'tilt: what\'s level is found once and stays: not by how the next stage is begun, nor by switching off and on; only when asked', async () => {

	const on = {}, was = [ globalThis.window, globalThis.addEventListener, globalThis.removeEventListener ];
	const w = { screen: { orientation: { angle: 90 } }, addEventListener: ( k, f ) => { on[ k ] = f; }, removeEventListener: ( k ) => { delete on[ k ]; } }; w.self = w.top = w.parent = w;
	Object.assign( globalThis, { window: w, addEventListener: w.addEventListener, removeEventListener: w.removeEventListener } );
	const t = createTilt(); t.rolls = true;
	// (held wide, its picture leaning back d degrees)
	const hold = ( d, n = 80 ) => { for ( let k = 0; k < n; k ++ ) { on.deviceorientation( { beta: 0, gamma: - d } ); if ( ready ) t.settle(); } }; let ready = true;
	await t.start( true ); hold( 80 ); ready = false; t.settled(); assert.equal( Math.abs( t.roll ), 0 );
	hold( 60 ); assert.ok( t.roll > 0.9 ); ready = true; hold( 60 ); ready = false; t.settled(); assert.ok( t.roll > 0.9, 'still tipped ahead as the next begins' );
	hold( 80 ); assert.ok( Math.abs( t.roll ) < 1e-9, 'held as at first: still' );
	on.devicemotion( { accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 } } ); assert.ok( Math.abs( t.roll ) < 1e-9, 'one sensor, not two by turns' );
	t.stop(); await t.start( true ); hold( 60 ); assert.ok( t.roll > 0.9, 'off and on' );
	const kept = t.level(); assert.ok( Math.abs( t.roll ) < 0.01 ); t.stop();
	const u = createTilt(); u.rolls = true; u.fix( kept ); await u.start( true ); on.deviceorientation( { beta: 0, gamma: - 60 } ); u.settle(); assert.ok( Math.abs( u.roll ) < 0.01, 'kept for next time' ); u.stop();
	[ globalThis.window, globalThis.addEventListener, globalThis.removeEventListener ] = was;

} );
test( 'full screen: held the one way up it\'s in', () => {

	assert.deepEqual( [ 'landscape-primary', 'landscape-secondary', 'portrait-primary', undefined ].map( wayUp ), [ 'landscape-primary', 'landscape-secondary', 'landscape-primary', 'landscape-primary' ] );

} );
test( 'watching: on and back, round at the ends; stays with who it was; the first when they\'re gone', () => {

	const on = [ 'a', 'b', 'c' ].map( ( id ) => ( { id } ) ), w = ( id, step ) => watched( on, id, step )?.id;
	assert.deepEqual( [ w( 'a', 1 ), w( 'c', 1 ), w( 'a', - 1 ), w( 'b', 0 ), w( 'b', - 5 ), w( 'gone', 1 ), w( null ) ], [ 'b', 'a', 'c', 'b', 'c', 'a', 'a' ] );
	assert.equal( watched( [], 'a', 1 ), undefined );

} );
test( 'chat: kept for the same game, not another; capped; dropped after a day; rubbish let go', () => {

	const box = {}, o = { saved: ( k ) => JSON.parse( box[ k ] ?? 'null' ), save: ( k, v ) => { box[ k ] = JSON.stringify( v ); } }; let t = 1e12;
	const make = () => createChatLog( { ...o, now: () => t } ), a = make(); a.add( 'x', 'no game yet', '#fff' ); assert.ok( ! box.chat );
	assert.deepEqual( a.open( 'AB12' ), [] ); a.add( 'Ann', 'hi', '#ff4d5e' ); a.add( '', 'Ben joined', '#fff' );
	assert.deepEqual( make().open( 'AB12' ), [ [ 'Ann', 'hi', '#ff4d5e' ], [ '', 'Ben joined', '#fff' ] ] ); assert.deepEqual( make().open( 'ZZ99' ), [] );
	for ( let i = 0; i < 250; i ++ ) a.add( 'Ann', 'n' + i, '#fff' ); const l = make().open( 'AB12' ); assert.equal( l.length, a.KEPT ); assert.equal( l.at( - 1 )[ 1 ], 'n249' );
	t += 24 * 3600e3; assert.deepEqual( make().open( 'AB12' ), [] );
	box.chat = JSON.stringify( { code: 'AB12', at: t, lines: [ 1, [ 'a' ], [ 'a', 'b', {} ], [ 'a', 'b', 'c' ] ] } ); assert.deepEqual( make().open( 'AB12' ), [ [ 'a', 'b', 'c' ] ] );

} );
test( 'steering a phone: the ball comes round to the way it\'s meant to go as fast as it was; not when that\'s braking', () => {

	const go = ( want, push, sec, o = {}, C = [] ) => { const b = Object.assign( newBall(), { vz: 8 }, o ); for ( let i = 0; i < sec * 120; i ++ ) steer( C, b, want, i / 120, 1 / 120, push ); return b; }, way = ( b ) => Math.atan2( b.vx, b.vz ), v = ( b ) => Math.hypot( b.vx, b.vz );
	const b = go( 1, 1, 0.5 ); assert.ok( Math.abs( way( b ) - 1 ) < 0.05 ); near( v( b ), 8 );
	const q = go( 1, 0, 0.5 ); assert.ok( Math.abs( way( q ) - 1 ) < 0.05, 'just rolling, too' );
	near( way( go( Math.PI, 1, 1 ) ), 0 ); near( go( 0, - 1, 1 ).vz, 8 ); // (against it: that slows it, the floor does that)
	const r = go( 0.5, - 1, 1, { vz: - 8 } ); assert.ok( Math.abs( Math.atan2( - r.vx, - r.vz ) - 0.5 ) < 0.05, 'backwards: straight back' );
	assert.ok( Math.abs( way( go( 1, 1, 0.1, { vz: 25 } ) ) ) < 0.2, 'very fast: only so hard' );
	for ( const o of [ { ride: 1 }, { loop: true } ] ) near( go( 1, 1, 1, o ).vz, 8 );
	const C = [ { g: { move: ( T ) => ( { x: 3 * T, y: 0, z: 0 } ), x: 0, y: 0, z: 0, yaw: 0 } } ], p = go( 1, 1, 1, { vx: 3, vz: 0, on: 0 }, C ); assert.ok( Math.abs( p.vx - 3 ) < 0.1 && Math.abs( p.vz ) < 0.1, 'standing on something that moves: not off it' );

} );
test( 'steering a phone: which way is meant', () => {

	assert.deepEqual( meant( 1, 0, 1, true ), { want: 1, push: 1 } ); assert.deepEqual( meant( 1, 0, - 0.5, true ), { want: 1, push: - 1 } ); assert.deepEqual( meant( 1, 0, 0, true ), { want: 1, push: 0 } );
	assert.equal( meant( 1, 0, 0, false ), null ); near( meant( 0, 1, 0, false ).want, - Math.PI / 2 ); near( meant( 0, 1, 1, true ).want, - Math.PI / 4 );

} );
test( 'the screen kept on: while wanted, again once the page is back, at a tap if it wasn\'t let before', async () => {

	const on = {}, locks = [], say = ( e ) => ( on[ e ] ?? [] ).forEach( ( f ) => f() ), hear = ( e, f ) => ( on[ e ] ??= [] ).push( f ), wait = () => new Promise( ( r ) => setTimeout( r ) ); let let_ = false;
	const nav = { wakeLock: { request: async () => { if ( ! let_ ) throw new Error( 'no' ); const l = { h: [], addEventListener: ( _, f ) => l.h.push( f ), release() { l.gone = true; l.h.forEach( ( f ) => f() ); } }; locks.push( l ); return l; } } }, doc = { hidden: false, addEventListener: hear };
	const a = createAwake( nav, doc, hear ); a.on = true; await wait(); assert.ok( ! a.held );
	let_ = true; say( 'click' ); await wait(); assert.ok( a.held ); say( 'click' ); await wait(); assert.equal( locks.length, 1 );
	doc.hidden = true; locks[ 0 ].release(); say( 'visibilitychange' ); await wait(); assert.ok( ! a.held ); doc.hidden = false; say( 'visibilitychange' ); await wait(); assert.ok( a.held );
	a.on = false; assert.ok( ! a.held && locks[ 1 ].gone ); const none = createAwake( {}, doc, hear ); none.on = true; await wait(); assert.ok( ! none.held );

} );
test( 'what they play with: a picture each, and nothing for anything else', () => {

	const all = [ 'pad', 'keys', 'touch', 'tilt' ].map( controlsIcon ); assert.equal( new Set( all ).size, 4 ); assert.ok( all.every( ( s ) => s.startsWith( '<svg' ) ) );
	for ( const k of [ undefined, null, '', 'constructor', '__proto__', '<b>', 3, {} ] ) assert.equal( controlsIcon( k ), '' );

} );
