// Turning by the phone's tilt; who's watched; the chat kept
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lean, turnOf } from '../src/game/tilt.js';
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
