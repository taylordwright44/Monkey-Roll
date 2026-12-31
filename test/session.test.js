// The session's admission and authority handoff, over an in-memory network that's flushed by hand.
// node --test test/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../src/net/session.js';

let clock = 0;
const now = () => clock;

// net: null — instant and in order; or { rnd, lossy } — 20–150 ms latency, reliable messages in order per pair,
// unreliable ones reordered and (lossy) 5 % lost
class Hub {

	constructor( net = null ) { this.nodes = new Map(); this.queue = []; this.cut = new Set(); this.net = net; this.lastDue = new Map(); }
	push( item ) {

		if ( ! this.net ) { this.queue.push( item ); return; }
		const [ to, ev, from, channel ] = item;
		if ( ev === 'message' && channel === 'unreliable' && this.net.lossy && this.net.rnd() < 0.05 ) return;
		let due = clock + 20 + this.net.rnd() * 130;
		if ( ev !== 'message' || channel === 'reliable' ) { const k = from + '>' + to; due = Math.max( due, this.lastDue.get( k ) ?? 0 ); this.lastDue.set( k, due ); }
		this.queue.push( Object.assign( item, { due } ) );

	}

	flush( limit = 10000 ) {

		let n = 0;
		while ( n ++ < limit ) {

			let i = 0;
			if ( this.net ) { i = - 1; for ( let j = 0; j < this.queue.length; j ++ ) if ( this.queue[ j ].due <= clock && ( i < 0 || this.queue[ j ].due < this.queue[ i ].due ) ) i = j; }
			if ( i < 0 || ! this.queue.length ) break;
			const [ to, ev, ...a ] = this.queue.splice( i, 1 )[ 0 ];
			const node = this.nodes.get( to );
			if ( node && ! this.cut.has( a[ 0 ] ) && ! this.cut.has( to ) ) node.emit( ev, ...a );

		}

	}

}

class FakeTransport {

	constructor( hub, id ) { this.hub = hub; this.id = id; this.handlers = {}; this.ready = Promise.resolve(); this.lobby = null; this.peers = new Set(); hub.nodes.set( id, this ); }
	on( e, fn ) { ( this.handlers[ e ] ??= [] ).push( fn ); }
	emit( e, ...a ) { for ( const fn of this.handlers[ e ] ?? [] ) fn( ...a ); }
	async create() { this.lobby = 'CODE'; return 'CODE'; }
	async join( code ) {

		this.lobby = code;
		for ( const n of this.hub.nodes.values() ) if ( n !== this && n.lobby === code ) {

			n.peers.add( this.id ); this.peers.add( n.id );
			this.hub.push( [ n.id, 'connected', this.id ] ); this.hub.push( [ this.id, 'connected', n.id ] );

		}

		return code;

	}

	send( to, channel, data ) { if ( this.peers.has( to ) ) this.hub.push( [ to, 'message', this.id, channel, data ] ); }
	broadcast( channel, data ) { for ( const p of this.peers ) this.send( p, channel, data ); }
	drop( id ) { if ( this.peers.delete( id ) ) { this.hub.nodes.get( id )?.peers.delete( this.id ); this.hub.push( [ this.id, 'disconnected', id ] ); this.hub.push( [ id, 'disconnected', this.id ] ); } }
	leave() { for ( const p of [ ...this.peers ] ) this.drop( p ); this.lobby = null; }

}

// a player: a session, its visibility, and a toy simulation (a counter the authority steps)
function player( hub, id ) {

	let visible = true, fire = () => {};
	const t = new FakeTransport( hub, id );
	const p = { id, t, sim: { v: 0, running: false }, log: [] };
	p.visibility = { get: () => visible, on: ( fn ) => { fire = fn; } };
	p.setVisible = ( v ) => { visible = v; fire(); };
	p.wire = ( s ) => {

		p.s = s;
		clearInterval( s.timer );
		s.provider = () => ( { v: p.sim.v, tick: p.sim.v } );
		s.on( 'start', ( snap ) => { if ( snap ) p.sim.v = snap.v; p.sim.running = true; p.log.push( 'start' ); } );
		s.on( 'stop', () => { p.sim.running = false; p.log.push( 'stop' ); } );
		s.on( 'snapshot', ( snap ) => { p.sim.v = snap.v; } );
		s.on( 'welcome', ( w ) => { if ( w.snap ) p.sim.v = w.snap.v; } );
		s.on( 'ended', ( r ) => { p.ended = r; } );
		s.on( 'denied', ( r ) => { p.denied = r; } );
		return s;

	};
	return p;

}

// everyone steps time in 10 ms steps: the authority's simulation and its snapshots every 100 ms, heartbeats every
// 500 ms, messages delivered when due
function run( hub, players, ms = 500 ) {

	for ( let t = 0; t < ms; t += 10 ) {

		clock += 10;
		if ( clock % 100 === 0 ) for ( const p of players ) if ( p.s && ! p.s.ended && p.sim.running ) { p.sim.v ++; p.s.sendSnapshot( { v: p.sim.v, tick: p.sim.v } ); }
		if ( clock % 500 === 0 ) for ( const p of players ) if ( p.s && ! p.s.ended && ! hub.cut.has( p.id ) ) p.s.tick();
		hub.flush();

	}

}

async function party( n = 4, net = null ) {

	const hub = new Hub( net );
	const ps = [ ...'ABCD' ].slice( 0, n ).map( ( id ) => player( hub, id ) );
	const [ A, ...rest ] = ps;
	A.wire( await Session.host( { transport: A.t, name: 'A', seed: 42, now, visibility: A.visibility, autoAccept: false } ) ); // (asking: the deny tests)
	A.s.on( 'request', ( id ) => A.s.accept( id ) );
	A.s.setReady();
	for ( const p of rest ) {

		p.wire( await Session.join( { transport: p.t, code: 'CODE', name: p.id, now, visibility: p.visibility } ) );
		if ( net ) { for ( let i = 0; i < 100 && ! p.s.admitted; i ++ ) run( hub, ps, 50 ); } else hub.flush();
		p.s.setReady();
		if ( net ) run( hub, ps, 400 ); else hub.flush();

	}

	run( hub, ps, 1000 );
	return { hub, ps, A, B: ps[ 1 ], C: ps[ 2 ], D: ps[ 3 ] };

}

const agree = ( ps ) => {

	const live = ps.filter( ( p ) => ! p.s.ended );
	const a = live[ 0 ].s.authority;
	for ( const p of live ) assert.equal( p.s.authority, a, `${ p.id } thinks ${ p.s.authority }, ${ live[ 0 ].id } thinks ${ a }` );
	const running = live.filter( ( p ) => p.sim.running ).map( ( p ) => p.id );
	assert.ok( running.length <= 1, 'two simulations running: ' + running );
	return a;

};

test( 'the owner runs the world; everyone sees the same seed and roster', async () => {

	const { ps, A } = await party();
	assert.equal( agree( ps ), 'A' );
	for ( const p of ps ) { assert.equal( p.s.seed, 42 ); assert.equal( p.s.members.length, 4 ); }
	assert.ok( ps.every( ( p ) => Math.abs( p.sim.v - A.sim.v ) <= 1 ), 'replicas follow the authority' );

} );

test( 'owner tabs out: the next player continues from the same state, then hands back', async () => {

	const { hub, ps, A, B } = await party();
	const v = A.sim.v;
	A.setVisible( false );
	hub.flush();
	assert.equal( agree( ps ), 'B' );
	assert.equal( B.sim.v, v, 'B continues from where A stopped' );
	run( hub, ps, 1000 );
	assert.ok( B.sim.v > v );
	A.setVisible( true );
	hub.flush();
	run( hub, ps, 500 );
	assert.equal( agree( ps ), 'A', 'B hands back to the owner' );
	assert.ok( A.sim.v >= B.sim.v - 1 );

} );

test( 'everyone tabs out: paused; the first back resumes from the latest state', async () => {

	const { hub, ps, C } = await party();
	for ( const p of ps ) { p.setVisible( false ); hub.flush(); }
	assert.equal( agree( ps ), null );
	const v = ps.find( ( p ) => p.id === 'D' ).sim.v;
	run( hub, ps, 3000 );
	assert.ok( ps.every( ( p ) => p.sim.v === v ), 'nothing ran while paused' );
	C.setVisible( true );
	hub.flush();
	assert.equal( agree( ps ), 'C' );
	assert.equal( C.sim.v, v );

} );

test( 'authority vanishes without a word: the next one claims after the heartbeat goes stale', async () => {

	const { hub, ps, A, B, C } = await party();
	A.setVisible( false ); hub.flush(); // B runs it
	assert.equal( agree( ps ), 'B' );
	hub.cut.add( 'B' ); // B's machine sleeps: nothing in or out
	const others = ps.filter( ( p ) => p.id !== 'B' );
	run( hub, ps, 3000 );
	assert.equal( others[ 1 ].s.authority, 'C', 'C took over' );
	for ( const p of others ) assert.equal( p.s.authority, 'C' );
	// B wakes with its old term: its snapshots are ignored, and it learns the new term
	hub.cut.delete( 'B' );
	run( hub, ps, 1000 );
	assert.equal( agree( ps ), 'C' );
	assert.equal( B.sim.running, false );
	assert.ok( C.s.term >> 4 < 6, 'no claim war: ' + ( C.s.term >> 4 ) + ' changes' );

} );

test( 'two players return to a paused world at once: one wins, the other follows', async () => {

	const { hub, ps, C, D } = await party();
	for ( const p of ps ) { p.setVisible( false ); hub.flush(); }
	// both come back before either hears from the other
	C.setVisible( true ); D.setVisible( true );
	hub.flush();
	run( hub, ps, 1000 );
	assert.equal( agree( ps ), 'C' );
	assert.equal( D.sim.running, false );

} );

test( 'kick, deny, and the host leaving', async () => {

	const { hub, ps, A, C } = await party();
	A.s.kick( 'C' );
	run( hub, ps, 1000 );
	assert.match( C.ended, /removed/ );
	assert.equal( A.s.members.length, 3 );
	assert.ok( ps.filter( ( p ) => p !== C ).every( ( p ) => ! p.s.member( 'C' ) ) );

	// a stranger is denied
	const E = player( hub, 'E' );
	A.s.handlers.request = [ ( id ) => A.s.deny( id ) ];
	E.wire( await Session.join( { transport: E.t, code: 'CODE', name: 'E', now, visibility: E.visibility } ) );
	hub.flush();
	assert.match( E.denied, /said no/ );

	// the host closes the tab: whoever joined first is host now, and the world goes on
	const { B, D } = { B: ps[ 1 ], D: ps[ 3 ] }, v = B.sim.v;
	A.t.leave(); A.s.ended = true; A.sim.running = false;
	hub.flush(); run( hub, [ B, D ], 1500 );
	for ( const p of [ B, D ] ) { assert.ok( ! p.ended ); assert.equal( p.s.ownerId, 'B' ); assert.equal( p.s.isOwner, p === B ); }
	assert.equal( agree( [ B, D ] ), 'B' ); assert.ok( B.sim.v > v && Math.abs( B.sim.v - D.sim.v ) <= 1 );

} );

const joins = async ( hub, id, tag ) => { const p = player( hub, id ); p.wire( await Session.join( { transport: p.t, code: 'CODE', name: id, tag, now, visibility: p.visibility } ) ); hub.flush(); if ( p.s.admitted ) { p.s.setReady(); hub.flush(); } return p; };

test( 'the host passed on: the new one has the powers, the old one doesn\'t; and back; leaving passes it on', async () => {

	const { hub, ps, A, B, C, D } = await party();
	B.s.passHost( 'C' ); hub.flush(); assert.equal( A.s.ownerId, 'A', 'only the host can' );
	assert.ok( A.s.passHost( 'C' ) ); hub.flush(); run( hub, ps, 1500 );
	for ( const p of ps ) assert.equal( p.s.ownerId, 'C' );
	assert.equal( agree( ps ), 'C' );
	A.s.kick( 'B' ); hub.flush(); assert.ok( ! B.ended ); C.s.kick( 'B' ); hub.flush(); assert.match( B.ended, /removed/ );
	const E = await joins( hub, 'E' ); assert.ok( E.s.admitted ); assert.equal( E.s.ownerId, 'C' ); assert.equal( E.s.member( 'E' ).order, 4 );
	C.s.passHost( 'A' ); hub.flush(); assert.ok( A.s.isOwner && ! C.s.isOwner );
	A.s.leave( true ); hub.flush(); run( hub, [ C, D, E ], 1500 );
	for ( const p of [ C, D, E ] ) assert.equal( p.s.ownerId, 'C', 'the first who joined' );
	assert.equal( agree( [ C, D, E ] ), 'C' );

} );

test( 'a ban outlives the connection and the host; a kick alone doesn\'t; and it can be lifted', async () => {

	const { hub, ps, A, B, C } = await party( 3 );
	const E = await joins( hub, 'E', 'tag-e' ), F = await joins( hub, 'F', 'tag-f' );
	A.s.kick( 'E', true ); A.s.kick( 'F' ); hub.flush(); assert.match( E.ended, /banned/ ); assert.match( F.ended, /removed/ );
	const E2 = await joins( hub, 'E2', 'tag-e' ), F2 = await joins( hub, 'F2', 'tag-f' );
	assert.ok( E2.denied && ! E2.s.admitted ); assert.ok( F2.s.admitted );
	A.s.passHost( 'B' ); hub.flush(); run( hub, [ ...ps, F2 ], 600 );
	const E3 = await joins( hub, 'E3', 'tag-e' ); assert.ok( E3.denied, 'the new host keeps the bans' );
	assert.deepEqual( B.s.bans.map( ( b ) => b.name ), [ 'E' ] ); C.s.unban( 'tag-e' ); assert.equal( B.s.bans.length, 1 );
	B.s.unban( 'tag-e' ); hub.flush(); const E4 = await joins( hub, 'E4', 'tag-e' ); assert.ok( E4.s.admitted );

} );

test( 'one player loses sight of the host: no second host; the host silent for all: exactly one heir', async () => {

	const { hub, ps, A, B, C, D } = await party();
	A.t.peers.delete( 'B' ); B.t.peers.delete( 'A' ); B.t.emit( 'disconnected', 'A' ); A.t.emit( 'disconnected', 'B' );
	hub.flush(); run( hub, ps, 3000 );
	assert.ok( ! B.s.isOwner && A.s.isOwner ); assert.equal( C.s.ownerId, 'A' );
	run( hub, ps, 19000 ); assert.ok( B.ended, 'B is told after a while' );
	A.t.leave(); A.s.ended = true; A.sim.running = false; hub.flush(); run( hub, [ C, D ], 2500 );
	assert.equal( C.s.ownerId, 'C' ); assert.equal( D.s.ownerId, 'C' ); assert.equal( agree( [ C, D ] ), 'C' );

} );

test( 'chat: to every member, tabbed out too; plain text, one line, capped; nothing from strangers', async () => {

	const { hub, ps, A, B, C } = await party( 3 );
	const got = new Map( ps.map( ( p ) => [ p.id, [] ] ) );
	for ( const p of ps ) p.s.on( 'chat', ( id, text ) => got.get( p.id ).push( [ id, text ] ) );
	C.setVisible( false );
	hub.flush();
	assert.equal( B.s.chat( '  hi <b>all</b>\n  there  ' ), 'hi <b>all</b> there' );
	assert.equal( B.s.chat( '   ' ), '', 'nothing to send' );
	assert.equal( A.s.chat( 'x'.repeat( 500 ) ).length, 200 );
	hub.flush();
	assert.deepEqual( got.get( 'A' ), [ [ 'B', 'hi <b>all</b> there' ] ] );
	assert.deepEqual( got.get( 'C' ).map( ( [ id ] ) => id ), [ 'B', 'A' ], 'a tabbed-out player gets them' );
	assert.equal( got.get( 'C' )[ 1 ][ 1 ].length, 200 );
	assert.deepEqual( got.get( 'B' ).map( ( [ id ] ) => id ), [ 'A' ], 'my own are not echoed back' );

	// someone still asking to join (or forcing a message through): ignored
	const E = player( hub, 'E' );
	A.s.handlers.request = [];
	E.wire( await Session.join( { transport: E.t, code: 'CODE', name: 'E', now, visibility: E.visibility } ) );
	hub.flush();
	assert.equal( E.s.chat( 'let me in' ), '', 'not admitted: not sent' );
	E.s.sendAll( { t: 'chat', text: 'let me in' } );
	hub.flush();
	assert.ok( ps.every( ( p ) => got.get( p.id ).every( ( [ id ] ) => id !== 'E' ) ) );

} );

test( 'the authority is handed a session while tabbed out: it passes it on at once', async () => {

	const { hub, ps, A, B, C } = await party();
	B.setVisible( false ); hub.flush(); // B is out, but A hasn't heard yet when it hides
	A.setVisible( false ); // (A's handoff goes to... whoever A thinks is next)
	hub.flush();
	run( hub, ps, 1000 );
	assert.equal( agree( ps ), 'C' );
	assert.equal( B.sim.running, false );

} );

for ( const [ label, mkNet ] of [ [ 'an instant network', () => null ], [ 'latency, reordering and loss', ( rnd ) => ( { rnd, lossy: true } ) ] ] )
test( 'chaos (' + label + '): random tab switches and network stalls: nobody\'s world goes back, and it settles on the owner', async () => {

	let seed = Number( process.env.CHAOS_SEED ?? 1 );
	const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
	for ( let round = 0; round < Number( process.env.CHAOS_ROUNDS ?? 20 ); round ++ ) {

		const { hub, ps } = await party( 4, mkNet( rnd ) );
		// CHAOS_DEBUG=a12 (instant network, round 12) or l12 (latency): each step, and the control messages
		const debug = process.env.CHAOS_DEBUG === label[ 0 ] + round;
		const T = ( term ) => ( term >> 4 ) + '.' + ( term & 15 );
		if ( debug ) for ( const q of ps ) {

			const orig = q.s.receive.bind( q.s );
			q.s.receive = ( from, ch, data ) => {

				const m = JSON.parse( data );
				if ( ! [ 'snap', 'hb', 'pose' ].includes( m.t ) ) console.log( 'MSG', clock, from, '→', q.id, m.t, m.term !== undefined ? T( m.term ) : '', m.to ?? '', m.snap ? 'v' + m.snap.v : '', m.active !== undefined ? 'active=' + m.active : '', '| had', 'v' + q.sim.v, q.s.authority + '/' + T( q.s.term ) );
				orig( from, ch, data );

			};

		}
		const vis = new Map( ps.map( ( p ) => [ p.id, true ] ) );
		const seen = new Map(), rejoined = new Map(), cutDuring = new Set();
		for ( let step = 0; step < 60; step ++ ) {

			const p = ps[ Math.floor( rnd() * 4 ) ];
			const r = rnd();
			if ( r < 0.5 ) { vis.set( p.id, ! vis.get( p.id ) ); p.setVisible( vis.get( p.id ) ); }
			else if ( r < 0.6 && p.id !== 'A' ) { hub.cut.add( p.id ); cutDuring.add( p.id ); }
			else if ( r < 0.8 && hub.cut.delete( p.id ) ) rejoined.set( p.id, clock ); // (it catches up at the next heartbeats)
			const what = `${ p.id } ${ r < 0.5 ? ( vis.get( p.id ) ? 'shows' : 'hides' ) : r < 0.6 && p.id !== 'A' ? 'cut' : r < 0.8 ? 'uncut' : '-' }`;
			run( hub, ps, 100 + Math.floor( rnd() * 900 ) );
			if ( debug ) console.log( 'DBG', step, clock, what.padEnd( 9 ), ps.map( ( q ) => q.id + ( vis.get( q.id ) ? '' : '(h)' ) + ( hub.cut.has( q.id ) ? '(cut)' : '' ) + ':' + q.s.authority + '/' + T( q.s.term ) + ( q.sim.running ? '*' : '' ) + ' v' + q.sim.v ).join( '  ' ) );
			// what a player sees never goes back: each connected player's world only moves forward (one cut off during
			// the step, or reconnected in the last 1.5 s, may adopt the others' world: excused)
			for ( const q of ps ) {

				const was = seen.get( q.id ) ?? 0, linked = ! hub.cut.has( q.id ) && ! cutDuring.has( q.id ) && clock - ( rejoined.get( q.id ) ?? - Infinity ) > 1500;
				if ( linked ) assert.ok( q.sim.v >= was, `round ${ round } step ${ step }: ${ q.id }'s world went back ${ was } → ${ q.sim.v }` );
				seen.set( q.id, q.sim.v );

			}

			cutDuring.clear();

		}

		// calm: everyone back, connected, visible
		hub.cut.clear();
		for ( const p of ps ) { p.setVisible( true ); }
		run( hub, ps, 4000 );
		assert.equal( agree( ps ), 'A', `round ${ round }: the owner runs it once everyone's back` );
		assert.ok( ps.every( ( q ) => Math.abs( q.sim.v - ps[ 0 ].sim.v ) <= 5 ), `round ${ round }: everyone has the owner's world (within latency): ` + ps.map( ( q ) => q.sim.v ) );
		assert.ok( ps[ 0 ].s.term >> 4 < 100, 'no claim war: ' + ( ps[ 0 ].s.term >> 4 ) + ' changes in 60 steps' );

	}

} );

test( 'another build isn\'t let in, and both sides are told whose is older', async () => {

	for ( const [ his, whose, said ] of [ [ { id: 'old', time: 1 }, 'mine', /you're on an older/ ], [ { id: 'new', time: 9 }, 'theirs', /host is on an older/ ], [ { id: 'now', time: 5 }, null, null ] ] ) {

		const hub = new Hub(), A = player( hub, 'A' ), E = player( hub, 'E' ), told = [];
		A.wire( await Session.host( { transport: A.t, name: 'A', seed: 1, now, visibility: A.visibility, build: { id: 'now', time: 5 } } ) ); A.s.on( 'mismatch', ( n, w ) => told.push( n, w ) ); A.s.setReady();
		E.wire( await Session.join( { transport: E.t, code: 'CODE', name: 'E', now, visibility: E.visibility, build: his } ) ); hub.flush();
		assert.equal( E.s.outdated, whose ); assert.equal( A.s.members.length, whose ? 1 : 2 ); if ( ! whose ) { assert.equal( E.denied, undefined ); continue; }
		assert.match( E.denied, said ); assert.deepEqual( told, [ 'E', whose === 'mine' ? 'theirs' : 'mine' ] );

	}

} );
test( 'another build: known even if the host\'s word never arrives; not from others who are waiting too; and a host who\'s asked, says so', async () => {

	const join = async ( hub, n, build ) => { const p = player( hub, n ); p.asked = 0; p.wire( await Session.join( { transport: p.t, code: 'CODE', name: n, now, visibility: p.visibility, build } ) ); p.s.on( 'asked', () => p.asked ++ ); return p; }, host = async ( hub, more = {} ) => { const A = player( hub, 'A' ); A.wire( await Session.host( { transport: A.t, name: 'A', seed: 1, now, visibility: A.visibility, build: { id: 'now', time: 5 }, ...more } ) ); A.s.setReady(); return A; };
	// (the denial lost on its way: told by the greeting, as the line goes dead, or a little later)
	for ( const cut of [ true, false ] ) { const hub = new Hub(), push = hub.push; hub.push = function ( i ) { if ( i[ 1 ] === 'message' && String( i[ 4 ] ).includes( '"deny"' ) ) return; push.call( this, i ); }; await host( hub ); const E = await join( hub, 'E', { id: 'old', time: 1 } ); hub.flush(); assert.equal( E.denied, undefined ); if ( cut ) E.t.emit( 'disconnected', 'A' ); else { E.s.tick(); clock += 1500; E.s.tick(); assert.equal( E.denied, undefined ); clock += 1500; E.s.tick(); } assert.match( E.denied, /you're on an older/ ); assert.equal( E.s.outdated, 'mine' ); }
	const hub = new Hub(), A = await host( hub, { autoAccept: false } ), E = await join( hub, 'E', { id: 'now', time: 5 } ); hub.flush(); assert.equal( E.asked, 1 );
	E.s.receive( 'X', 'reliable', JSON.stringify( { t: 'hello', name: 'X', v: 1, b: { id: 'x', time: 1 }, in: false } ) ); E.s.tick(); clock += 9000; E.s.tick(); assert.equal( E.denied, undefined ); A.s.accept( 'E' ); hub.flush(); assert.ok( E.s.admitted );

} );
test( 'the chat so far: given to who comes in, by whoever\'s host by then; not too much of it; nothing odd in it', async () => {

	const hub = new Hub(), A = player( hub, 'A' ), all = async ( n ) => { const p = player( hub, n ); p.wire( await Session.join( { transport: p.t, code: 'CODE', name: n, look: { color: '#112233' }, now, visibility: p.visibility } ) ); hub.flush(); p.s.setReady(); hub.flush(); return p; };
	A.wire( await Session.host( { transport: A.t, name: 'A', look: { color: '#aabbcc' }, seed: 1, now, visibility: A.visibility } ) ); A.s.setReady(); A.s.chat( 'alone' ); const B = await all( 'B' ); assert.deepEqual( B.s.said, [ [ 'A', 'alone', '#aabbcc' ] ] );
	B.s.chat( 'hi <b>' ); hub.flush(); const so = [ [ 'A', 'alone', '#aabbcc' ], [ 'B', 'hi <b>', '#112233' ] ]; assert.deepEqual( A.s.said, so ); assert.deepEqual( B.s.said, so );
	A.s.passHost( 'B' ); hub.flush(); assert.ok( B.s.isOwner ); A.s.leave(); hub.flush(); const C = await all( 'C' ); assert.deepEqual( C.s.said, so, 'from the new host, who was given some of it' );
	for ( let i = 0; i < 260; i ++ ) { clock += 3000; B.s.chat( i + ' ' + 'x'.repeat( 190 ) ); hub.flush(); } const D = await all( 'D' ); assert.ok( D.s.said.length > 100 && D.s.said.length < 201 && D.s.said.at( - 1 )[ 1 ].startsWith( '259 ' ) && JSON.stringify( D.s.said ).length < 41000 );

} );
test( 'chat: a few at once, then one now and then; whoever sends more anyway isn\'t heard', async () => {

	const hub = new Hub(), A = player( hub, 'A' ), B = player( hub, 'B' ), got = []; A.wire( await Session.host( { transport: A.t, name: 'A', seed: 1, now, visibility: A.visibility } ) ); A.s.setReady(); B.wire( await Session.join( { transport: B.t, code: 'CODE', name: 'B', now, visibility: B.visibility } ) ); hub.flush();
	A.s.on( 'chat', ( id, t ) => got.push( t ) ); const say = ( n ) => { const l = Array.from( { length: n }, ( _, i ) => B.s.chat( 'm' + i ) ).filter( Boolean ).length; hub.flush(); return l; };
	assert.equal( say( 10 ), 4 ); assert.ok( B.s.wait > 2000 && B.s.wait <= 2500 ); clock += 2500; assert.equal( say( 5 ), 1 ); clock += 60000; assert.equal( say( 9 ), 4 ); hub.flush(); assert.equal( got.length, 9 );
	clock += 60000; got.length = 0; for ( let i = 0; i < 100; i ++ ) B.s.sendAll( { t: 'chat', text: 'y'.repeat( 9000 ) } ); hub.flush(); assert.equal( got.length, 7 ); assert.equal( got[ 0 ].length, 200 ); assert.equal( A.s.chat( 'fine' ), 'fine', 'others can still talk' );

} );
