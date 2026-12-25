// The match's rules, alone; then twelve players' sessions and matches over an in-memory network: one course played
// through, with the host tabbing out and back in the middle of it
import { MAX_PLAYERS } from '../src/game/name.js';
import { COLORS, ownColor } from '../src/game/colors.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, READY, RESULTS, PLACE, HURRY, MIX } from '../src/game/match.js';
import { Session } from '../src/net/session.js';
import { link } from '../src/net/link.js';

const stage = () => ( { limit: 60, bananas: [ { worth: 1 }, { worth: 10 }, { worth: 1 } ] } );
const make = ( ids ) => { const here = ids.map( ( id ) => ( { id, active: true } ) ), M = createMatch( { roster: () => here, stage, stages: ( c ) => ( c >= 0 && c < 3 ? 2 : 0 ) } ); M.start( null ); return { M, here, go: ( s ) => { for ( let i = 0; i < s * 60; i ++ ) M.update( 1 / 60 ); }, act: ( id, a ) => M.act( id, { n: M.state.n, ...a }, { ownerId: 'a' } ) }; };

test( 'a course: ready, play, results, the next stage, the end', () => {

	const { M, go, act } = make( [ 'a', 'b', 'c' ] );
	assert.ok( ! act( 'b', { type: 'start', course: 0 } ), 'only the host starts' );
	assert.ok( ! act( 'a', { type: 'course', course: 9 } ) );
	assert.ok( act( 'a', { type: 'start', course: 1 } ) );
	assert.equal( M.state.phase, 'ready' ); assert.ok( M.clock() < 0 && ! act( 'b', { type: 'goal', t: 1 } ), 'nobody is in before the start' );
	go( READY + 0.1 ); assert.equal( M.state.phase, 'play' );
	assert.ok( act( 'b', { type: 'banana', i: 1 } ) ); assert.ok( ! act( 'c', { type: 'banana', i: 1 } ), 'one banana, one monkey' ); assert.ok( ! act( 'c', { type: 'banana', i: 7 } ) );
	go( 10 );
	act( 'c', { type: 'goal', t: 9.5 } ); act( 'b', { type: 'goal', t: 9.2 } ); // (b was in first, though heard of second)
	assert.ok( ! act( 'b', { type: 'goal', t: 1 } ), 'in once' );
	assert.equal( M.state.players.b.pts, PLACE[ 0 ] + 50 + 100 ); assert.equal( M.state.players.c.pts, PLACE[ 1 ] + 50 );
	assert.ok( M.left() <= HURRY, 'the others are hurried' );
	act( 'a', { type: 'fall' } ); assert.equal( M.state.players.a.f, 1 );
	go( HURRY + 0.2 ); assert.equal( M.state.phase, 'results' ); assert.equal( M.state.players.a.pts, 0 );
	go( RESULTS + 0.1 ); assert.equal( M.state.idx, 1 ); assert.deepEqual( M.state.taken, {} ); assert.equal( M.state.players.b.s, 250 );
	go( READY + 1 ); for ( const p of [ 'a', 'b', 'c' ] ) act( p, { type: 'goal', t: 1 } );
	go( 2.2 ); assert.equal( M.state.phase, 'results', 'all in: no waiting for the clock' );
	go( RESULTS + 0.1 ); assert.equal( M.state.phase, 'final' );
	assert.ok( ! act( 'b', { type: 'lobby' } ) ); assert.ok( act( 'a', { type: 'lobby' } ) ); assert.equal( M.state.phase, 'lobby' );

} );
test( 'just one level of a course: that one, then the end; again the same; another course or the whole of it', () => {

	const { M, go, act } = make( [ 'a', 'b' ] ), end = () => { go( READY + 0.1 ); for ( const p of [ 'a', 'b' ] ) act( p, { type: 'goal', t: 5 } ); go( 4 ); };
	assert.ok( ! act( 'b', { type: 'course', course: 1, only: 1 } ), 'only the host picks' );
	act( 'a', { type: 'course', course: 1, only: 1 } ); act( 'a', { type: 'start', course: 1 } );
	assert.deepEqual( [ M.state.list, M.state.course, M.state.idx ], [ [ [ 1, 1 ] ], 1, 1 ] );
	end(); assert.equal( M.state.phase, 'final' ); assert.ok( M.state.players.a.pts > 0 );
	act( 'a', { type: 'start', course: 1 } ); assert.deepEqual( M.state.list, [ [ 1, 1 ] ], 'again' ); assert.equal( M.state.players.a.s, 0 );
	act( 'a', { type: 'lobby' } ); act( 'a', { type: 'course', course: 2 } ); assert.deepEqual( [ M.state.pick, M.state.only ], [ 2, 0 ], 'another course: still one level, its first' );
	act( 'a', { type: 'course', course: 2, only: 9 } ); assert.equal( M.state.only, - 1, 'no such level: all of it' );
	act( 'a', { type: 'course', course: 2, only: 1 } ); act( 'a', { type: 'course', course: MIX } ); assert.equal( M.state.only, - 1 );
	act( 'a', { type: 'course', course: 2, only: - 1 } ); act( 'a', { type: 'start', course: 2 } ); assert.equal( M.state.list.length, 2 );

} );
test( 'someone tabbed out, or gone, is not waited for; someone new can play at once', () => {

	const { M, here, go, act } = make( [ 'a', 'b' ] );
	act( 'a', { type: 'start', course: 0 } ); go( READY + 0.1 );
	here[ 1 ].active = false; act( 'a', { type: 'goal', t: 5 } ); go( 2.2 ); assert.equal( M.state.phase, 'results' );
	go( RESULTS + READY + 0.2 ); here.splice( 1, 1 ); here.push( { id: 'c', active: true } ); go( 0.1 );
	assert.deepEqual( Object.keys( M.state.players ), [ 'a', 'c' ] ); assert.ok( act( 'c', { type: 'banana', i: 0 } ) );

} );
test( 'a random mix: from every course, none twice, as many as asked; another time, others first; the host\'s options', () => {

	const M = createMatch( { roster: () => [ { id: 'a', active: true } ], stage, stages: ( c ) => ( c >= 0 && c < 5 ? 7 : 0 ), courses: 5 } ), act = ( a, from = 'a' ) => M.act( from, a, { ownerId: 'a' } ); M.start( null );
	assert.ok( act( { type: 'opts', opts: { count: 10, jump: 2, boost: true } } ) ); assert.ok( ! act( { type: 'opts', opts: { jump: 1 } }, 'b' ) );
	assert.ok( act( { type: 'opts', opts: { limit: 30 } } ) ); assert.deepEqual( M.state.opts, { collide: true, limit: 30, jump: 2, boost: true, count: 10, lives: 0 }, 'one at a time' );
	act( { type: 'opts', opts: { jump: 9, count: 3, boost: 'x' } } ); assert.deepEqual( M.state.opts, { collide: true, limit: 30, jump: 0, boost: false, count: 10, lives: 0 } );
	act( { type: 'course', course: MIX } ); act( { type: 'start', course: MIX } );
	const first = M.state.list.map( String ), seen = [];
	assert.equal( new Set( first ).size, 10 ); assert.ok( new Set( M.state.list.map( ( l ) => l[ 0 ] ) ).size > 1 );
	for ( let i = 0; i < 10; i ++ ) { seen.push( `${ M.state.course },${ M.state.idx }` ); for ( let k = 0; k < 60 * ( READY + 0.1 ); k ++ ) M.update( 1 / 60 ); act( { type: 'next' } ); act( { type: 'next' } ); M.update( 1 / 60 ); M.update( 1 / 60 ); }
	assert.deepEqual( seen, first ); assert.equal( M.state.phase, 'final' );
	act( { type: 'start', course: MIX } ); assert.ok( M.state.list.every( ( l ) => ! first.includes( String( l ) ) ), 'again: ten others' );
	act( { type: 'lobby' } ); act( { type: 'opts', opts: { count: 0 } } ); act( { type: 'start', course: MIX } ); assert.equal( M.state.list.length, 35 );

} );
test( 'lives: no limit unless asked; the last one gone, out of that stage; everyone in or out: over; new ones each stage', () => {

	const { M, here, go, act } = make( [ 'a', 'b' ] ), start = () => { act( 'a', { type: 'start', course: 0 } ); go( READY + 0.1 ); };
	start(); for ( let i = 0; i < 50; i ++ ) assert.ok( act( 'b', { type: 'fall' } ) ); assert.ok( ! M.state.players.b.out );
	act( 'a', { type: 'lobby' } ); act( 'a', { type: 'opts', opts: { lives: 2 } } ); start();
	act( 'b', { type: 'banana', i: 1 } ); act( 'b', { type: 'fall' } ); assert.ok( ! M.state.players.b.out ); act( 'b', { type: 'fall' } ); assert.ok( M.state.players.b.out );
	for ( const t of [ { type: 'fall' }, { type: 'goal', t: 3 }, { type: 'banana', i: 0 } ] ) assert.ok( ! act( 'b', t ), t.type );
	assert.equal( M.state.players.b.pts, 100, 'the bananas are kept' );
	go( 5 ); assert.equal( M.state.phase, 'play', 'a plays on' ); act( 'a', { type: 'goal', t: 5 } ); go( 2.2 ); assert.equal( M.state.phase, 'results' );
	go( RESULTS + READY + 0.2 ); assert.equal( M.state.idx, 1 ); assert.ok( ! M.state.players.b.out && M.state.players.b.f === 0 );
	for ( const p of [ 'a', 'a', 'b', 'b' ] ) act( p, { type: 'fall' } ); go( 2.2 ); assert.equal( M.state.phase, 'results', 'all out' );
	here.splice( 1, 1 ); go( RESULTS + 0.1 ); assert.equal( M.state.phase, 'final' );

} );
test( 'a copy follows the clock without jumping back', () => {

	const { M, go } = make( [ 'a' ] ), copy = createMatch( { roster: () => [], stage } );
	M.act( 'a', { type: 'start', course: 0 }, { ownerId: 'a' } ); go( 5 );
	copy.apply( M.full() ); const t0 = copy.clock(), late = M.full();
	for ( let i = 0; i < 12; i ++ ) { copy.update( 1 / 60 ); M.update( 1 / 60 ); }
	const t1 = copy.clock(); copy.apply( late ); assert.ok( copy.clock() > t1 - 0.02 && copy.clock() > t0 );
	assert.ok( Math.abs( copy.clock() - M.clock() ) < 0.05 );

} );

class Wire { constructor( hub, id ) { this.hub = hub; this.id = id; this.h = {}; this.ready = Promise.resolve(); this.peers = new Set(); hub.set( id, this ); }
	on( e, f ) { ( this.h[ e ] ??= [] ).push( f ); } emit( e, ...a ) { for ( const f of this.h[ e ] ?? [] ) f( ...a ); }
	async create( o ) { this.max = o.maxPlayers; return 'CODE'; }
	async join() { for ( const p of this.hub.values() ) if ( p !== this && ( p.max || p.peers.size ) ) { p.peers.add( this.id ); this.peers.add( p.id ); setTimeout( () => { p.emit( 'connected', this.id ); this.emit( 'connected', p.id ); } ); } return 'CODE'; }
	send( to, ch, d ) { if ( this.peers.has( to ) ) queueMicrotask( () => this.hub.get( to )?.emit( 'message', this.id, ch, d ) ); } broadcast( ch, d ) { for ( const p of this.peers ) this.send( p, ch, d ); }
	drop( id ) { if ( this.peers.delete( id ) ) { this.hub.get( id )?.peers.delete( this.id ); this.emit( 'disconnected', id ); this.hub.get( id )?.emit( 'disconnected', this.id ); } } leave() { for ( const p of [ ...this.peers ] ) this.drop( p ); } }

test( 'twelve players: a stage played through, the host tabbing out in the middle; a thirteenth turned away', async () => {

	const hub = new Map(), P = [], settle = async () => { for ( let i = 0; i < 40; i ++ ) await null; };
	const add = async ( k ) => {

		const p = { vis: true, fire: () => {} }, t = new Wire( hub, 'p' + k ), o = { transport: t, name: 'P' + k, look: { color: COLORS[ 0 ] }, visibility: { get: () => p.vis, on: ( f ) => { p.fire = f; } } };
		p.s = k ? await Session.join( { ...o, code: 'CODE' } ) : await Session.host( { ...o, seed: 0 } );
		p.M = createMatch( { roster: () => p.s.members.map( ( m ) => ( { id: m.id, active: m.id === p.s.me || !! p.s.status.get( m.id )?.active } ) ), stage, stages: () => 2 } );
		const on = () => { p.net = link( p.s, p.M ); p.s.setReady(); };
		p.s.fit = ownColor; p.s.on( 'denied', ( why ) => { p.denied = why; } );
		if ( k ) p.s.on( 'welcome', ( w ) => { p.M.apply( w.snap, true ); on(); } ); else on();
		await new Promise( ( r ) => setTimeout( r, 5 ) ); await settle(); return p;

	};
	try {

		for ( let k = 0; k < 12; k ++ ) P.push( await add( k ) );
		assert.equal( hub.get( 'p0' ).max, 12 );
		for ( const p of P ) assert.deepEqual( p.s.members.map( ( m ) => m.look.color ).sort(), [ ...COLORS ].sort(), 'everyone wanted the same: each has their own, and all agree' );
		assert.equal( P[ 0 ].s.look.color, COLORS[ 0 ] ); assert.ok( P.every( ( p ) => p.s.look.color === p.s.member( p.s.me ).look.color ) );
		const late = await add( 12 ); assert.match( late.denied, /full/ ); clearInterval( late.s.timer );
		let now = 0;
		const run = async ( s ) => { for ( let i = 0; i < s * 30; i ++ ) { now += 33.4; for ( const [ k, p ] of P.entries() ) { if ( ! p.vis ) continue; p.M.update( 1 / 30 ); p.net.frame( now, 1 / 30, p.M.clock(), { p: [ k, 0, 0, 0, 0, 0 ], n: p.M.state.n, t: p.M.clock(), s: 0, f: 0, g: 1 } ); } await settle(); } };
		const same = () => { for ( const p of P ) { assert.equal( p.M.state.phase, P[ 1 ].M.state.phase ); assert.equal( p.M.state.idx, P[ 1 ].M.state.idx ); assert.deepEqual( Object.keys( p.M.state.players ).sort(), P.map( ( _, k ) => 'p' + k ).sort() ); } };
		await run( 0.5 ); same();
		assert.equal( P[ 5 ].net.others.size, 11 ); assert.ok( [ ...P[ 5 ].net.others.values() ].every( ( o ) => o.shown ) );
		P[ 0 ].net.act( { type: 'start', course: 0 } ); await run( READY + 1 ); same(); assert.equal( P[ 7 ].M.state.phase, 'play' );
		const n = () => P[ 1 ].M.state.n;
		P[ 3 ].net.act( { type: 'banana', n: n(), i: 1 } ); await run( 0.4 ); assert.equal( P[ 6 ].M.state.taken[ 1 ], 'p3' );
		// the host tabs out: somebody else runs it, from where it was
		const before = P[ 1 ].M.clock(); P[ 0 ].vis = false; P[ 0 ].fire(); await settle();
		assert.equal( P.filter( ( p ) => p.M.running ).length, 1 ); assert.ok( ! P[ 0 ].M.running );
		await run( 1 ); assert.ok( Math.abs( P[ 1 ].M.clock() - before - 1 ) < 0.15, 'the clock runs on' ); assert.equal( P[ 4 ].M.state.taken[ 1 ], 'p3' );
		P[ 2 ].net.act( { type: 'goal', n: n(), t: 2 } ); await run( 0.3 );
		P[ 0 ].vis = true; P[ 0 ].fire(); await settle(); await run( 0.5 );
		assert.ok( P[ 0 ].M.running, 'the host has it back' ); assert.equal( P[ 0 ].M.state.players.p2.done, 2 ); same();
		for ( const k of [ 0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11 ] ) P[ k ].net.act( { type: 'goal', n: n(), t: 3 + k * 0.1 } );
		await run( 2.5 ); same(); assert.equal( P[ 6 ].M.state.phase, 'results' );
		assert.equal( P[ 6 ].M.state.players.p2.pts, PLACE[ 0 ] + 58 ); assert.equal( P[ 6 ].M.state.players.p7.pts, PLACE[ 7 ] + 56 );
		await run( RESULTS + 0.3 ); same(); assert.equal( P[ 6 ].M.state.idx, 1 );
		P[ 0 ].s.kick( 'p4' ); await run( 0.3 ); assert.ok( P[ 4 ].s.ended ); assert.ok( ! P[ 2 ].M.state.players.p4 && P[ 2 ].net.others.size === 10 );

	} finally { for ( const p of P ) clearInterval( p.s.timer ); }

} );
test( 'alone, in the middle of it: started over, clock, bananas, falls and points; with others: not', () => {

	const { M, act, go } = make( [ 'a' ] ); act( 'a', { type: 'start', course: 1 } ); assert.ok( ! act( 'a', { type: 'again' } ), 'nothing to start over yet' );
	go( READY + 5 ); const n = M.state.n; act( 'a', { type: 'banana', n, i: 0 } ); act( 'a', { type: 'fall', n } ); assert.ok( M.state.players.a.s > 0 );
	assert.ok( act( 'a', { type: 'again' } ) ); const p = M.state.players.a; assert.deepEqual( [ M.state.phase, M.state.idx, M.state.n, p.s, p.b, p.f, Object.keys( M.state.taken ).length ], [ 'ready', 0, n + 1, 0, 0, 0, 0 ] );
	assert.ok( M.clock() < 0 ); go( 1.1 ); assert.equal( M.state.phase, 'play' ); assert.ok( M.clock() < 0.2, 'soon off again, from 0' );
	const two = make( [ 'a', 'b' ] ); two.act( 'a', { type: 'start', course: 1 } ); two.go( READY + 1 ); assert.ok( ! two.act( 'a', { type: 'again' } ) );

} );
test( 'alone: the same stage again from its results, its points only once; or the next at once; one level: the one after it', () => {

	const { M, go, act } = make( [ 'a' ] ), end = () => { go( READY + 0.1 ); act( 'a', { type: 'goal', t: 5 } ); go( 2.2 ); assert.equal( M.state.phase, 'results' ); };
	act( 'a', { type: 'start', course: 1 } ); end(); const s = M.state.players.a.s, n = M.state.n;
	assert.ok( act( 'a', { type: 'again' } ) ); assert.deepEqual( [ M.state.phase, M.state.idx, M.state.players.a.s, M.state.n ], [ 'ready', 0, 0, n + 1 ] );
	end(); assert.equal( M.state.players.a.s, s, 'counted once' );
	act( 'a', { type: 'next' } ); go( 0.1 ); assert.deepEqual( [ M.state.phase, M.state.idx ], [ 'ready', 1 ] );
	act( 'a', { type: 'lobby' } ); act( 'a', { type: 'course', course: 1, only: 0 } ); act( 'a', { type: 'start', course: 1 } ); end(); go( 2 ); assert.equal( M.state.phase, 'final' );
	act( 'a', { type: 'start', course: 1, only: 1 } ); assert.deepEqual( M.state.list, [ [ 1, 1 ] ] );
	const two = make( [ 'a', 'b' ] ); two.act( 'a', { type: 'start', course: 1 } ); two.go( READY + 0.1 ); two.act( 'a', { type: 'next' } ); assert.ok( ! two.act( 'a', { type: 'again' } ), 'not with others there' );

} );
test( 'a newcomer keeps the colour they like if it\'s free, and the rest of their look either way', () => {

	const here = [ { look: { color: COLORS[ 0 ] } }, { look: null } ], want = { color: COLORS[ 3 ], character: 'monkey' };
	assert.equal( ownColor( want, here ), want );
	for ( let i = 0; i < 50; i ++ ) { const l = ownColor( { ...want, color: COLORS[ 0 ] }, here ); assert.ok( COLORS.includes( l.color ) && l.color !== COLORS[ 0 ] ); assert.equal( l.character, 'monkey' ); }
	assert.ok( COLORS.length >= MAX_PLAYERS && new Set( COLORS ).size === COLORS.length );
	const full = COLORS.map( ( color ) => ( { look: { color } } ) ); assert.equal( ownColor( want, full ), want );

} );
