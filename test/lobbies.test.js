// Open games: what's listed, what isn't, and which a quick game tries; and the host's word of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortOut, quickest, search, VERSION, GONE_MS } from '../src/net/lobbies.js';
import { Session, older } from '../src/net/session.js';

const NOW = 1e9, one = ( code, o = {}, d = {} ) => ( { code, playerCount: 2, maxPlayers: 12, public: true, ...o, customData: { v: VERSION, name: code, host: 'Ann', where: 'Snail Trail', how: 'Fast', busy: false, at: NOW, ...d } } );
const codes = ( l ) => sortOut( l, NOW ).games.map( ( g ) => g.code );

test( 'empty, full, silent and other versions\' games aren\'t offered', () => {

	const l = [ one( 'OK' ), one( 'EMPTY', { playerCount: 0 } ), one( 'FULL', { playerCount: 12 } ), one( 'GONE', {}, { at: NOW - GONE_MS - 1 } ), one( 'OLD', {}, { v: 'x' } ), { code: 'BARE', playerCount: 1, maxPlayers: 12, customData: null }, null ];
	assert.deepEqual( codes( l ), [ 'OK' ] ); assert.equal( sortOut( l, NOW ).others, 1 ); assert.deepEqual( sortOut( undefined ), { games: [], others: 0 } );

} );
test( 'waiting ones first, then the fullest; a quick game leaves out those that ask', () => {

	const { games } = sortOut( [ one( 'BUSY', { playerCount: 9 }, { busy: true } ), one( 'TWO' ), one( 'FIVE', { playerCount: 5 } ), one( 'ASK', { playerCount: 7 }, { ask: true } ) ], NOW );
	assert.deepEqual( games.map( ( g ) => g.code ), [ 'ASK', 'FIVE', 'TWO', 'BUSY' ] ); assert.deepEqual( quickest( games ).map( ( g ) => g.code ), [ 'FIVE', 'TWO', 'BUSY' ] );

} );
test( 'strangers\' words are cut to size, whatever they are', () => {

	const [ g ] = sortOut( [ one( 'A', {}, { name: 'x'.repeat( 999 ), host: { a: 1 }, where: 'a\n\u202eb', how: 7, busy: 'yes' } ) ], NOW ).games;
	assert.equal( g.name.length, 24 ); assert.equal( g.host, '' ); assert.equal( g.where, 'a b' ); assert.equal( g.how, '' ); assert.equal( g.busy, false );

} );
test( 'search: every word, anywhere', () => { const { games } = sortOut( [ one( 'A' ), one( 'B', {}, { where: 'Candy Coil' } ) ], NOW ); assert.deepEqual( search( games, ' CANDY ann' ).map( ( g ) => g.code ), [ 'B' ] ); assert.equal( search( games, '' ).length, 2 ); assert.equal( search( games, 'zz' ).length, 0 ); } );

test( 'the host says it when it changes and now and then; private says nothing more; the next host takes it on', async () => {

	let clock = 0; const said = [], t = { id: 'A', ready: Promise.resolve(), on() {}, create: async () => 'CODE', send() {}, broadcast() {}, drop() {}, leave() {}, publish: async ( pub, data ) => { said.push( [ pub, data.where ] ); } };
	const s = await Session.host( { transport: t, name: 'A', seed: 1, now: () => clock, visibility: { get: () => true, on() {} } } ); clearInterval( s.timer );
	const say = ( where, dt = 1000 ) => { clock += dt; s.advertise( { where } ); };
	say( 'x' ); assert.equal( said.length, 0, 'private from the start: nothing to say' );
	s.setConfig( { public: true } ); say( 'x' ); say( 'x' ); say( 'y' ); assert.deepEqual( said, [ [ true, 'x' ], [ true, 'y' ] ] );
	say( 'y', 31000 ); assert.equal( said.length, 3, 'still here' );
	s.setConfig( { public: false } ); say( 'y', 0 ); say( 'z' ); assert.deepEqual( said.slice( 3 ), [ [ false, undefined ] ] );
	s.members.push( { id: 'B', name: 'B', order: 1 } ); s.setConfig( { public: true } ); say( 'z' ); s.passHost( 'B' ); said.length = 0; say( 'w' ); assert.equal( said.length, 0, 'not the host: silent' );
	s.newHost( 'A', 9 ); say( 'z' ); assert.equal( said.length, 1, 'host again: said afresh' ); s.finish( 'x' ); say( 'q' ); assert.equal( said.length, 1 );

} );

test( 'whose version is older: by the rules on the wire, then by when it was built', () => {

	const g = ( v, id, time ) => ( { v, b: id && { id, time } } );
	assert.equal( older( g( 5, 'a', 10 ), g( 5, 'a', 10 ) ), null ); assert.equal( older( g( 5, 'a', 10 ), g( 5, 'b', 20 ) ), 'mine' ); assert.equal( older( g( 5, 'b', 20 ), g( 5, 'a', 10 ) ), 'theirs' );
	assert.equal( older( g( 5, 'a', 10 ), g( 4 ) ), 'theirs' ); assert.equal( older( g( 4, 'z', 99 ), g( 5, 'a', 10 ) ), 'mine' ); assert.equal( older( g( 5, 'a', 10 ), {} ), 'theirs' ); assert.equal( older( g( 5, 'a', 10 ), g( 'x', 'b', 'y' ) ), 'theirs' );

} );
