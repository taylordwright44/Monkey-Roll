// The gamepad's buttons: whose job is whose, changing them, what a menu had, and the two motors. (Played through in a browser: tools/pad.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPad } from '../src/game/pad.js';
const ACTIONS = { go: [ 'Go', [ 'b7', 'b0' ] ], stop: [ 'Stop', [ 'b6' ] ], jump: [ 'Jump', [ 'b2' ] ], look: [ 'Look', [ 'a3+' ] ], talk: [ 'Talk', [] ] };
const setup = ( kept = {}, id = 'Xbox 360 (Vendor: 045e)', opts = {} ) => {

	const played = [], g = { index: 0, id, mapping: 'standard', connected: true, axes: [ 0, 0, 0, 0 ], buttons: Array.from( { length: 17 }, () => ( { value: 0, pressed: false } ) ), vibrationActuator: { playEffect: async ( type, o ) => { played.push( [ type, o.strongMagnitude, o.weakMagnitude, o.duration ] ); }, reset: async () => { played.push( 'reset' ); } } };
	let now = 0; const pad = createPad( { actions: ACTIONS, sticks: true, list: () => [ null, g ], saved: ( k, d = null ) => kept[ k ] ?? d, save: ( k, v ) => { kept[ k ] = JSON.parse( JSON.stringify( v ) ); }, ...opts } );
	const step = ( ms = 16 ) => pad.poll( now += ms ), press = ( i, v = 1 ) => { g.buttons[ i ] = { value: v, pressed: v > 0.5 }; }; step(); return { pad, g, press, step, played, kept };

};

test( 'buttons do their jobs, triggers by how far', () => {

	const { pad, press, step, g } = setup(); assert.equal( pad.on, true ); assert.equal( pad.using, false );
	press( 7, 0.4 ); step(); assert.equal( pad.value( 'go' ), 0.4 ); press( 0 ); step(); assert.equal( pad.value( 'go' ), 1 ); assert.equal( pad.using, true );
	press( 6, 0.2 ); step(); assert.equal( pad.down( 'stop' ), false ); press( 6, 0.35 ); step(); assert.equal( pad.down( 'stop' ), true );
	g.axes[ 3 ] = 0.7; step(); assert.equal( pad.down( 'look' ), true ); g.axes[ 3 ] = - 0.7; step(); assert.equal( pad.down( 'look' ), false );
	press( 15 ); step(); assert.equal( pad.spare( 15 ), 1 ); pad.assign( 'jump', 0, 'b15' ); assert.equal( pad.spare( 15 ), 0, 'a button with a job doesn\'t steer too' );

} );
test( 'a changed button: whoever had it gets the old one, it is kept, and Start stays the menu\'s', () => {

	const { pad, kept } = setup(); pad.assign( 'go', 0, 'b2' ); assert.deepEqual( pad.binds.go, [ 'b2', 'b0' ] ); assert.deepEqual( pad.binds.jump, [ 'b7' ] );
	pad.assign( 'talk', 1, 'b6' ); assert.deepEqual( pad.binds.talk, [ 'b6' ] ); assert.deepEqual( pad.binds.stop, [] );
	pad.assign( 'go', 0, 'b0' ); assert.deepEqual( pad.binds.go, [ 'b0', 'b2' ], 'its own two change places' ); pad.assign( 'go', 1, 'b2' ); assert.deepEqual( pad.binds.go, [ 'b0' ], 'the same again clears it' );
	assert.equal( pad.assign( 'go', 0, 'b9' ), false ); assert.equal( pad.assign( 'go', 0, 'a0+' ), false ); assert.deepEqual( kept.pad, pad.binds );
	assert.deepEqual( setup( kept ).pad.binds, pad.binds, 'and there next time' ); pad.usual(); assert.deepEqual( pad.binds.go, [ 'b7', 'b0' ] );
	assert.deepEqual( setup( { pad: { go: [ 'b1' ] } }, undefined, { past: [ '{"go":["b1"]}' ] } ).pad.binds.go, [ 'b7', 'b0' ], 'the old usual ones, kept: never changed, so the new ones' );

} );
test( 'what was kept is checked', () => {

	const { pad } = setup( { pad: { go: [ 'b2', 'b2', 'nonsense', 'b9' ], stop: 'x', gone: [ 'b1' ] } } ); assert.deepEqual( pad.binds, { go: [ 'b2' ], stop: [], jump: [], look: [ 'a3+' ], talk: [] } );
	assert.deepEqual( setup( { pad: 7 } ).pad.binds.go, [ 'b7', 'b0' ] );

} );
test( 'what a menu had counts for nothing till it\'s let go', () => {

	const { pad, press, step } = setup(); pad.busy = true; press( 0 ); step(); assert.equal( pad.down( 'go' ), false ); pad.eat(); pad.busy = false; step(); assert.equal( pad.down( 'go' ), false );
	press( 0, 0 ); step(); press( 0 ); step(); assert.equal( pad.down( 'go' ), true );

} );
test( 'named as they are on the controller', () => {

	assert.equal( setup().pad.name( 'go' ), 'RT' ); assert.equal( setup( {}, 'DualSense Wireless Controller (Vendor: 054c)' ).pad.name( 'go' ), 'R2' ); assert.equal( setup( {}, 'Logitech Logitech Dual Action (STANDARD GAMEPAD Vendor: 046d Product: c216)' ).pad.name( 'jump' ), 'Button 1' ); assert.equal( setup( {}, 'Pro Controller (Vendor: 057e)' ).pad.label( 'b0' ), 'B' );

} );
test( 'the motors: heavy for blows, light for speed, as strong as it\'s set, still in a menu', () => {

	const { pad, press, step, played, kept } = setup(); pad.hit( 1 ); step(); assert.equal( played.length, 0, 'not unless it\'s played with' );
	press( 0 ); step(); pad.strength = 0.5; pad.hit( 1 ); assert.equal( played.length, 1 ); const [ type, heavy, light ] = played[ 0 ]; assert.equal( type, 'dual-rumble' ); assert.ok( heavy > 0.45 && heavy <= 0.5 ); assert.ok( light < heavy ); assert.equal( kept.rumble, 0.5 );
	step( 600 ); assert.equal( played.at( - 1 ), 'reset', 'over' ); played.length = 0; pad.hum = 1; for ( let i = 0; i < 60; i ++ ) step(); assert.ok( played.length > 5 && played.length < 14, 'told now and then, not every picture: ' + played.length ); assert.ok( played.every( ( [ , h, l, d ] ) => h === 0 && l > 0.1 && d > 90 ) );
	pad.busy = true; step(); assert.equal( played.at( - 1 ), 'reset' ); pad.busy = false; pad.strength = 0; played.length = 0; pad.hit( 1 ); step( 200 ); assert.equal( played.length, 0, 'off' );

} );
