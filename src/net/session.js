// A multiplayer session: the owner's roster and admission, who's present, and who runs the shared simulation
// (README.md; from cel-coop). The game talks to it through events and a few calls; the simulation itself is the game's.
//
//   const s = await Session.host( { transport, name, look, seed, config } )   (owner)
//   const s = await Session.join( { transport, code, name, look } )           (then wait for 'welcome')
//   s.provider = () => fullSnapshot          the simulation's whole state, for handoffs, claims and joiners; its
//                                            .tick counts the steps taken (the newer of two states: the higher)
//   s.currentTick = () => tick               the same tick, cheaply (checked on every snapshot received)
//   s.fit = ( look, members ) => look       (owner) a newcomer's look, made to suit those already here
//   s.setReady()                             my world is loaded (I can now be chosen to run it)
//
// Events
//   welcome( { seed, config, snap } )     joiner admitted: build the world from seed, then load snap (may be null)
//   denied( reason )                       joiner turned away; s.outdated: 'mine' or 'theirs' (the host's), if it's an old version
//   asked()                                joiner: the host has been asked, and has yet to answer
//   mismatch( name, whose )                owner: turned away for being on another version; whose is older
//   request( id, { name } )                owner: someone asks to join → s.accept( id ) / s.deny( id )
//   roster( members )                      [ { id, name, look, order } ]
//   authority( { id, term, mine } )        who runs the simulation now (id null: nobody — paused)
//   start( snap )                          I run it from now on; snap: the state to continue from (null: mine as it is).
//                                          May come again while running: a newer state turned up — continue from it
//   stop()                                 I no longer run it
//   snapshot( snap, full )                 the authority's state: apply it (non-authorities)
//   pose( id, pose )                       another player's avatar
//   look( id, look )                       another player changed their look
//   direct( id, d )                        something from one player to me alone
//   chat( id, text )                       a chat message (from a member; mine are not echoed)
//                                          s.said: all of it, [ name, text, color ] each: everyone keeps it, whoever's host gives it to who comes in
//   action( id, act )                      (authority) a player asks for something to happen in the world
//   left( id )                             a player is gone
//   owner( id, was )                       someone else is the host now (passHost, or the last one left)
//   ended( reason )                        session over (kicked, host ended it, connection lost)
//
// The host: admits, kicks, bans, sets the rules. It can be handed on ( s.passHost( id ) ), and is when the host leaves
// or vanishes: everyone knows the roster, so everyone picks the same heir (whoever joined first). The heir takes it only
// once nobody else can see the old host either; one who alone lost sight of them has lost their own connection.
// A ban goes by a tag kept in the player's browser (and their id): enough among friends, not against someone determined.

import { elect, STALE_MS } from './election.js';
import { pack, unpack } from './pack.js';
import { MAX_PLAYERS } from '../game/name.js';

const HEARTBEAT_MS = 500;
const CLAIM_WAIT_MS = 1500; // the election names me but the current authority is alive: it should hand over by then
export const PROTOCOL = 4; // (3: places packed; 4: builds compared)
/** this build: its commit, and when that was made (vite.config.js; a check in node has neither). Another build may have other stages: no mixing */
export const BUILD = typeof __BUILD__ === 'undefined' ? { id: '', time: 0 } : __BUILD__;
/** two greetings: null, the same version; or whose is older, 'mine' or 'theirs' */
export const older = ( mine, theirs ) => { if ( mine.v === theirs.v && mine.b?.id === theirs.b?.id ) return null; const n = ( x ) => ( Number.isFinite( x ) ? x : 0 ), d = n( mine.v ) - n( theirs.v ) || n( mine.b?.time ) - n( theirs.b?.time ); return d > 0 ? 'theirs' : 'mine'; };
const TOLD_MS = 1000, UNTOLD_MS = 2500; // turned away: the line's kept open this long, or word of it may never arrive; every greeting from another version, and no word this long: that's why
const LOST_MS = 20000; // the host gone for me but not for others, this long: it's my connection
export const CHAT_MAX = 200;
// how fast anyone may talk: so many at once, then one every so many ms. Kept to by who sends, and by everyone who hears them (a little looser: they arrive unevenly)
const TALK = { most: 4, each: 2500 }, HEARD = { most: 7, each: 2000 };
// one line of plain text (shown with textContent, never as HTML), at most CHAT_MAX characters
const cleanChat = ( t ) => ( typeof t === 'string' ? t.replace( /[\s\u0000-\u001f\u007f]+/g, ' ' ).trim().slice( 0, CHAT_MAX ) : '' );

// what's been said, as it's handed on: not more than goes in one message
const SAID = 200, SAID_MAX = 40000;
const cleanSaid = ( l ) => ( Array.isArray( l ) ? l.slice( - SAID ) : [] ).filter( ( q ) => Array.isArray( q ) && typeof q[ 0 ] === 'string' && cleanChat( q[ 1 ] ) ).map( ( [ who, text, color ] ) => [ cleanChat( who ).slice( 0, 24 ), cleanChat( text ), /^#[0-9a-f]{6}$/i.test( color ) ? color : '#cccccc' ] );
const lately = ( l ) => { let n = 0, i = l.length; while ( i > 0 && ( n += JSON.stringify( l[ i - 1 ] ).length + 1 ) < SAID_MAX ) i --; return l.slice( i ); };

export class Session {

	constructor( { transport, name, look = null, tag = null, build = BUILD, now = () => performance.now(), visibility = null } ) {

		this.t = transport;
		this.build = build; this.outdated = null;
		this.name = name;
		this.look = look;
		this.now = now;
		this.handlers = {};
		this.isOwner = false;
		this.ownerId = null;
		this.code = null;
		this.seed = null;
		this.config = {};
		this.members = []; this.said = []; this.talk = new Map(); // (talk: who may say how much more just now)
		this.status = new Map(); // id → { ready, active, seen }
		this.pending = new Map(); // owner: id → { name, look } asking to join
		this.banned = new Set(); // ids: kicked or banned (the same connection isn't let back in)
		this.bans = []; // { tag, name }: not let in again however they come
		this.tag = tag;
		this.tags = new Map(); // id → its tag (each says it as it connects, to everyone: whoever becomes host has them)
		this.greeted = new Map(); this.unlike = null; // (joining) who greeted me: id → how; since when they're all of another version
		this.strangers = new Map(); // id → its greeting, not let in yet (for whoever becomes host meanwhile)
		this.era = 0; // how many times the host has changed
		this.lost = null; // the host's gone: { id, at, others }
		this.term = 0;
		this.authority = null;
		this.admitted = false;
		this.ended = false;
		this.autoAccept = false;
		this.fit = null;
		this.provider = () => null;
		this.currentTick = () => this.provider()?.tick ?? 0; // (the game gives a cheap one: checked on every snapshot)
		this.claimWaitSince = 0;
		this.nextOrder = 1;
		this.advert = null; this.advertAt = - Infinity; // what's been said of an open game, and when
		this.stats = { handoffs: 0, claims: 0, sent: 0, received: 0 };

		// visibility: the document's, unless given (tests). A hidden tab is throttled: it gives the simulation away
		// at once (this handler runs as the tab is hidden)
		this.visibility = visibility ?? {
			get: () => document.visibilityState === 'visible',
			on: ( fn ) => document.addEventListener( 'visibilitychange', fn )
		};
		this.visibility.on( () => this.setActive( this.visibility.get() ) );

		this.t.on( 'message', ( from, channel, data ) => this.receive( from, channel, data ) );
		this.t.on( 'connected', ( id ) => this.connected( id ) );
		this.t.on( 'disconnected', ( id ) => this.disconnected( id ) );
		this.t.on( 'closed', () => this.finish( 'the connection closed' ) );
		this.timer = setInterval( () => this.tick(), HEARTBEAT_MS );

	}

	// ---------------------------------------------------------------- starting
	static async host( { transport, name, look, seed, config = {}, autoAccept = true, ...o } ) { // (autoAccept: whoever has the code was invited)

		const s = new Session( { transport, name, look, ...o } );
		await transport.ready;
		s.isOwner = true;
		s.admitted = true;
		s.ownerId = transport.id;
		s.seed = seed;
		s.config = config; s.advert = '';
		s.autoAccept = autoAccept;
		s.members = [ { id: transport.id, name, look, order: 0 } ];
		s.status.set( transport.id, { ready: false, active: s.visibility.get(), seen: s.now() } );
		s.code = await transport.create( { maxPlayers: MAX_PLAYERS } );
		return s;

	}

	static async join( { transport, code, name, look, ...o } ) {

		const s = new Session( { transport, name, look, ...o } );
		await transport.ready;
		s.code = await transport.join( code );
		return s;

	}

	get me() { return this.t.id; }
	get mine() { return this.authority === this.me; }
	on( e, fn ) { ( this.handlers[ e ] ??= [] ).push( fn ); return this; }
	emit( e, ...a ) { for ( const fn of this.handlers[ e ] ?? [] ) fn( ...a ); }
	member( id ) { return this.members.find( ( m ) => m.id === id ); }

	// ---------------------------------------------------------------- wire
	sendTo( id, msg, channel = 'reliable' ) { this.stats.sent ++; this.t.send( id, channel, JSON.stringify( msg ) ); }
	sendAll( msg, channel = 'reliable' ) { this.stats.sent ++; this.t.broadcast( channel, JSON.stringify( msg ) ); }

	connected( id ) {

		// everyone greets a new connection; only the owner answers a stranger's greeting
		this.sendTo( id, { t: 'hello', name: this.name, look: this.look, v: PROTOCOL, b: this.build, tag: this.tag, in: this.admitted } );

	}

	disconnected( id ) {

		if ( this.ended ) return;
		this.pending.delete( id ); this.strangers.delete( id ); this.tags.delete( id ); this.talk.delete( id );
		if ( ! this.admitted ) { if ( this.greeted.has( id ) && this.behind() ) this.turned(); return; }
		if ( id === this.ownerId && ! this.isOwner ) { this.lost = { id, at: this.now(), others: this.members.length - 2 }; this.sendAll( { t: 'lost', id } ); }
		if ( ! this.member( id ) ) return;
		this.status.delete( id );
		this.members = this.members.filter( ( m ) => m.id !== id );
		this.emit( 'left', id );
		if ( this.isOwner ) this.sendAll( { t: 'roster', members: this.members } );
		this.emit( 'roster', this.members );
		this.reconcile();
		this.settleHost();

	}

	receive( from, channel, data ) {

		if ( this.ended ) return;
		if ( data[ 0 ] === '~' ) { this.stats.received ++; const p = unpack( data ); if ( p ) this.emit( 'pose', from, p ); return; }
		let m;
		try { m = JSON.parse( data ); } catch { return; }
		this.stats.received ++;
		const known = !! this.member( from );
		const fromOwner = from === this.ownerId;

		switch ( m.t ) {

			case 'hello':
				if ( typeof m.tag === 'string' ) this.tags.set( from, m.tag.slice( 0, 40 ) );
				if ( known ) return;
				if ( ! this.admitted ) this.greeted.set( from, m );
				if ( this.isOwner ) this.request( from, m ); else this.strangers.set( from, m );
				return;

			case 'welcome':
				if ( this.admitted ) return;
				this.admitted = true;
				this.ownerId = from;
				this.seed = m.seed;
				this.config = m.config;
				this.term = m.term;
				this.era = m.era ?? 0; this.bans = m.bans ?? []; this.said = cleanSaid( m.said );
				this.authority = m.authority;
				this.setMembers( m.members ); this.look = this.member( this.me )?.look ?? this.look;
				for ( const mem of m.members ) if ( mem.id !== this.me ) this.status.set( mem.id, { ...m.status?.[ mem.id ], seen: this.now() } );
				this.status.set( this.me, { ready: false, active: this.visibility.get(), seen: this.now() } );
				this.emit( 'welcome', { seed: m.seed, config: m.config, snap: m.snap ?? null } );
				this.emit( 'authority', { id: this.authority, term: this.term, mine: false } );
				this.sendAll( { t: 'vis', active: this.visibility.get(), ready: false } );
				return;

			case 'asked': if ( ! this.admitted ) this.emit( 'asked' ); return;

			case 'deny':
				if ( this.admitted ) return;
				// (the host's greeting came first: who has to reload is plain from that)
				this.turned( this.greeted.has( from ) ? older( { v: PROTOCOL, b: this.build }, this.greeted.get( from ) ) : null, m.reason );
				return;

		}

		if ( ! known ) return; // not on the roster: ignored
		const st = this.status.get( from );
		if ( st ) st.seen = this.now(); // (anything from it: it's alive)

		switch ( m.t ) {

			case 'roster':
				if ( ! fromOwner ) return;
				this.setMembers( m.members );
				for ( const mem of m.members ) this.strangers.delete( mem.id );
				for ( const id of [ ...this.status.keys() ] ) if ( ! this.member( id ) ) { this.status.delete( id ); this.t.drop( id ); this.emit( 'left', id ); }
				this.reconcile();
				break;

			case 'kick':
				if ( ! fromOwner ) return;
				if ( m.id === this.me ) { this.finish( m.ban ? 'the host banned you' : 'the host removed you from the session', 'kicked' ); return; }
				this.banned.add( m.id );
				this.t.drop( m.id );
				break;

			case 'bans':
				if ( fromOwner && Array.isArray( m.bans ) ) this.bans = m.bans;
				break;

			case 'lost': // (someone else can't see the host either)
				if ( st ) st.lost = m.id;
				this.settleHost();
				break;

			case 'owner': // handed on by the host, or taken by the heir of one who's gone
				if ( ! ( m.era > this.era ) || ! this.member( m.id ) || ! ( fromOwner || ( this.lost && from === m.id ) ) ) return;
				this.newHost( m.id, m.era );
				break;

			case 'end':
				if ( fromOwner ) this.finish( 'the host ended the session' );
				break;

			case 'config':
				if ( ! fromOwner ) return;
				this.config = { ...this.config, ...m.config };
				this.emit( 'config', this.config );
				break;

			case 'vis': case 'hb': {

				const s = this.status.get( from ) ?? { ready: false, active: false, seen: 0 };
				const changed = s.active !== m.active || ( m.ready !== undefined && s.ready !== m.ready );
				s.active = m.active;
				if ( m.ready !== undefined ) s.ready = m.ready;
				s.seen = this.now();
				this.status.set( from, s );
				if ( m.t === 'vis' && m.ready && this.mine && m.full ) this.sendTo( from, { t: 'snap', term: this.term, full: true, snap: this.provider() } );
				// (behind: told how things stand. Anyone tells: the authority may not know. Ahead of me: that player tells me)
				if ( m.term !== undefined && m.term < this.term ) this.correct( from );
				if ( changed || m.t === 'vis' ) this.reconcile();
				break;

			}

			case 'handoff': case 'claim':
				this.takeOver( from, m );
				break;

			case 'newer': // I claimed from an older state than this player's: continue from theirs
				if ( this.mine && m.term === this.term && ( m.snap?.tick ?? 0 ) > this.currentTick() ) {

					this.emit( 'start', m.snap );
					this.sendSnapshot( this.provider(), true, true );

				}

				break;

			case 'snap':
				if ( m.term < this.term && this.mine ) this.correct( from );
				// a newer term's snapshot: I missed a change of hands — its sender runs the world now
				if ( m.term > this.term ) this.takeOver( from, { t: 'claim', term: m.term } );
				if ( m.term !== this.term || from !== this.authority || this.mine ) return;
				// a copy only moves forward: a state older than mine (the authority continued an older world — it was cut
				// off) isn't applied; it's sent mine, to continue from
				if ( this.behindMe( m.snap ) ) { this.offerNewer( from ); return; }
				this.emit( 'snapshot', m.snap, !! m.full );
				break;

			case 'look': // a player changed their look (character creator)
				if ( ! this.member( from ) ) break;
				this.member( from ).look = m.look;
				this.emit( 'look', from, m.look );
				break;

			case 'act':
				if ( this.mine ) this.emit( 'action', from, m.act );
				break;

			case 'direct': // (one player to another: a bump, bump.js)
				this.emit( 'direct', from, m.d );
				break;

			case 'chat': { // (members only: not someone still asking to join, nor one kicked)

				const text = cleanChat( m.text );
				if ( known && text && ! this.tooFast( from, HEARD ) ) { this.keep( from, text ); this.emit( 'chat', from, text ); }
				break;

			}

		}

	}

	setMembers( members ) { this.members = members; this.emit( 'roster', members ); }

	/** (joining) is everyone in there on another version than I am? null, or whose is older. (Others still waiting to be let in don't count) */
	behind() { const l = [ ...this.greeted.values() ].filter( ( m ) => m.in !== false ).map( ( m ) => older( { v: PROTOCOL, b: this.build }, m ) ); return l.length && l.every( Boolean ) ? l[ 0 ] : null; }
	/** (joining) not let in; whose: whose version is older, if it's that */
	turned( whose = this.behind(), reason ) {

		this.outdated = whose;
		this.finish( whose === 'mine' ? 'you\'re on an older version of the game' : whose ? 'the host is on an older version of the game. Ask them to reload the page and send you the new code' : reason ?? 'the host said no', 'denied' );

	}

	// ---------------------------------------------------------------- admission (owner)
	/** not let in, and told why */
	away( id, reason ) { this.sendTo( id, { t: 'deny', reason } ); setTimeout( () => this.t.drop( id ), TOLD_MS ); }
	request( id, m ) {

		const tag = this.tags.get( id );
		if ( this.banned.has( id ) || ( tag && this.bans.some( ( b ) => b.tag === tag ) ) ) { this.away( id, 'the host doesn\'t want you in this game' ); return; }
		const whose = older( { v: PROTOCOL, b: this.build }, m ); if ( whose ) this.emit( 'mismatch', String( m.name ?? 'Someone' ).slice( 0, 24 ), whose );
		if ( whose ) { this.away( id, 'a different version of the game: reload the page' ); return; }
		if ( this.members.length >= MAX_PLAYERS ) { this.away( id, 'the session is full' ); return; }
		this.pending.set( id, { name: String( m.name ?? 'player' ).slice( 0, 24 ), look: m.look ?? null } );
		if ( this.autoAccept ) this.accept( id ); else { this.sendTo( id, { t: 'asked' } ); this.emit( 'request', id, this.pending.get( id ) ); }

	}

	accept( id ) {

		const p = this.pending.get( id );
		if ( ! p || ! this.isOwner ) return;
		this.pending.delete( id );
		this.members = [ ...this.members, { id, name: p.name, look: this.fit ? this.fit( p.look, this.members ) : p.look, order: this.nextOrder ++ } ];
		this.status.set( id, { ready: false, active: false, seen: this.now() } );
		const status = Object.fromEntries( [ ...this.status ].map( ( [ k, v ] ) => [ k, { ready: v.ready, active: v.active } ] ) );
		this.sendTo( id, { t: 'welcome', seed: this.seed, config: this.config, members: this.members, status, term: this.term, authority: this.authority, era: this.era, bans: this.bans, said: lately( this.said ), snap: this.provider() } );
		this.sendAll( { t: 'roster', members: this.members } );
		this.emit( 'roster', this.members );

	}

	deny( id, reason = 'the host said no' ) {

		if ( ! this.pending.delete( id ) ) return;
		this.sendTo( id, { t: 'deny', reason } );
		setTimeout( () => this.t.drop( id ), 300 );

	}

	/** out; ban: and not let in again */
	kick( id, ban = false ) {

		if ( ! this.isOwner || id === this.me || ! this.member( id ) ) return;
		this.banned.add( id );
		if ( ban ) { const tag = this.tags.get( id ) ?? id; this.setBans( [ ...this.bans.filter( ( b ) => b.tag !== tag ), { tag, name: this.member( id ).name } ] ); }
		this.sendAll( { t: 'kick', id, ban } );
		this.members = this.members.filter( ( m ) => m.id !== id );
		this.status.delete( id );
		this.sendAll( { t: 'roster', members: this.members } );
		this.emit( 'roster', this.members );
		this.emit( 'left', id );
		setTimeout( () => this.t.drop( id ), 300 );
		this.reconcile();

	}

	unban( tag ) { this.setBans( this.bans.filter( ( b ) => b.tag !== tag ) ); }
	setBans( bans ) { if ( ! this.isOwner ) return; this.bans = bans; this.sendAll( { t: 'bans', bans } ); }

	// ---------------------------------------------------------------- the host, handed on
	/** the one everyone would pick: whoever joined first, of the others */
	heir() { return this.members.filter( ( m ) => m.id !== this.ownerId ).sort( ( a, b ) => a.order - b.order )[ 0 ]?.id ?? null; }

	passHost( id ) {

		if ( ! this.isOwner || this.ended || id === this.me || ! this.member( id ) ) return false;
		this.sendAll( { t: 'owner', id, era: this.era + 1 } );
		this.newHost( id, this.era + 1 );
		return true;

	}

	newHost( id, era ) {

		const was = this.ownerId;
		this.era = era; this.ownerId = id; this.lost = null;
		for ( const s of this.status.values() ) s.lost = null;
		this.isOwner = id === this.me;
		this.advert = null;
		if ( this.isOwner ) {

			this.nextOrder = Math.max( ...this.members.map( ( m ) => m.order ) ) + 1;
			this.autoAccept = ! this.config.ask;
			this.sendAll( { t: 'roster', members: this.members } );
			for ( const [ k, m ] of [ ...this.strangers ] ) { this.strangers.delete( k ); if ( ! this.member( k ) ) this.request( k, m ); }

		} else { for ( const [ k, p ] of this.pending ) this.strangers.set( k, { ...p, v: PROTOCOL, b: this.build } ); this.pending.clear(); }
		this.emit( 'owner', id, was );
		this.reconcile();

	}

	// the host has gone from my sight: is it so for everyone? Then the heir is host
	settleHost() {

		if ( ! this.lost || this.ended ) return;
		const now = this.now(), rest = this.members.filter( ( m ) => m.id !== this.me );
		if ( this.lost.others > 0 && ! rest.length ) { this.finish( 'you lost the connection' ); return; } // (everyone gone at once: it's me)
		const see = rest.some( ( m ) => { const s = this.status.get( m.id ); return s && s.lost !== this.lost.id && now - s.seen < STALE_MS; } );
		if ( see ) { if ( now - this.lost.at > LOST_MS ) this.finish( 'you lost the connection to the host' ); return; }
		if ( this.heir() !== this.me ) return;
		this.sendAll( { t: 'owner', id: this.me, era: this.era + 1 } );
		this.newHost( this.me, this.era + 1 );

	}

	setConfig( patch ) {

		if ( ! this.isOwner ) return;
		this.config = { ...this.config, ...patch };
		this.sendAll( { t: 'config', config: patch } );
		this.emit( 'config', this.config );

	}

	/** (the host's machine, every second or so) the game as others find it, while config.public: said when it changes, and now and then */
	advertise( data ) {

		if ( ! this.isOwner || this.ended || ! this.t.publish ) return;
		const open = !! this.config.public, ad = open ? JSON.stringify( data ) : '', since = this.now() - this.advertAt;
		if ( ad === this.advert ? ! open || since < 30000 : open && since < 900 ) return;
		this.advert = ad; this.advertAt = this.now();
		this.t.publish( open, open ? { ...data, at: Date.now() } : {} ).catch( () => { this.advert = null; } );

	}

	end() { if ( this.isOwner ) this.sendAll( { t: 'end' } ); setTimeout( () => this.finish( 'you ended the session' ), 200 ); }
	/** out; if I'm the host, someone else is from now on. now: the page is closing, no time to wait */
	leave( now = false ) {

		const id = this.isOwner ? this.heir() : null;
		if ( id ) this.passHost( id );
		if ( id && ! now ) setTimeout( () => this.finish( 'you left' ), 200 ); else this.finish( 'you left' );

	}

	finish( reason, kind = 'ended' ) {

		if ( this.ended ) return;
		this.ended = true;
		clearInterval( this.timer );
		const wasMine = this.mine;
		this.authority = null;
		if ( wasMine ) this.emit( 'stop' );
		this.t.leave();
		this.emit( kind === 'denied' ? 'denied' : 'ended', reason, kind );

	}

	// ---------------------------------------------------------------- presence
	presence() { const s = this.status.get( this.me ); return { active: !! s?.active, ready: !! s?.ready }; }

	setReady() {

		const s = this.status.get( this.me );
		if ( ! s ) throw new Error( 'setReady before being admitted (wait for welcome)' );
		s.ready = true;
		s.active = this.visibility.get();
		// (full: ask the authority for its whole state now — the welcome's may be seconds old after loading)
		this.sendAll( { t: 'vis', active: s.active, ready: true, full: true } );
		this.reconcile();

	}

	setActive( active ) {

		const s = this.status.get( this.me );
		if ( ! s || s.active === active ) return;
		s.active = active;
		this.reconcile(); // (hidden and running it: handed over right here — before the news that I'm hidden, which
		// would otherwise reach the others first and have them claim from their older copies)
		this.sendAll( { t: 'vis', active, ready: s.ready, term: this.term } );

	}

	tick() {

		if ( this.ended ) return;
		if ( ! this.admitted ) { if ( ! this.behind() ) this.unlike = null; else if ( this.now() - ( this.unlike ??= this.now() ) > UNTOLD_MS ) this.turned(); return; }
		const s = this.status.get( this.me );
		s.seen = this.now();
		// (hidden too: its timers still fire, ~1/s — so whoever sees it behind can tell it, and it stays current)
		this.sendAll( { t: 'hb', active: s.active, ready: s.ready, term: this.term }, 'unreliable' );
		if ( this.lost ) { this.sendAll( { t: 'lost', id: this.lost.id } ); this.settleHost(); if ( this.ended ) return; }
		this.reconcile(); // (catches an authority that went silent)

	}

	// ---------------------------------------------------------------- authority
	reconcile() {

		if ( this.ended || ! this.admitted ) return;
		const now = this.now();
		const want = elect( { members: this.members, ownerId: this.ownerId, status: this.status, me: this.me, now, current: this.authority } );
		if ( this.mine ) {

			if ( want !== this.me ) this.handOff( want );
			return;

		}

		if ( want !== this.me ) { this.claimWaitSince = 0; return; }
		// nobody runs it, or whoever did has gone silent: take it now. Still heard from (it hid, or I'm the owner,
		// back): it hands over with its latest state — give it a moment, then take it
		const st = this.authority === null ? null : this.status.get( this.authority );
		if ( ! st || now - st.seen >= STALE_MS ) { this.claim(); return; }
		if ( this.claimWaitSince === 0 ) this.claimWaitSince = now;
		else if ( now - this.claimWaitSince > CLAIM_WAIT_MS ) this.claim();

	}

	// the next term: one more than any seen, made unique to its maker — the step counts in the high part, the maker's
	// rank (who joined first: higher) in the low 4 bits. Two players stepping from the same term at once (a claim
	// here, a handover there) never make the same number, so which came "later" is never in doubt
	nextTerm() {

		const order = this.member( this.me )?.order ?? 15;
		return ( Math.floor( this.term / 16 ) + 1 ) * 16 + ( 15 - ( order % 16 ) );

	}

	handOff( to ) {

		const snap = this.provider();
		this.term = this.nextTerm();
		this.authority = to;
		this.stats.handoffs ++;
		this.sendAll( { t: 'handoff', term: this.term, to, snap, me: this.presence() } );
		this.emit( 'stop' );
		this.emit( 'authority', { id: to, term: this.term, mine: false } );

	}

	claim() {

		this.claimWaitSince = 0;
		this.term = this.nextTerm();
		const was = this.mine;
		this.authority = this.me;
		this.stats.claims ++;
		if ( ! was ) this.emit( 'start', null ); // (from my state as it is: the latest I received)
		this.sendAll( { t: 'claim', term: this.term, snap: this.provider(), me: this.presence() } );
		this.emit( 'authority', { id: this.me, term: this.term, mine: true } );

	}

	// someone is behind (it slept through a claim or a handover, and may think it runs the world, or that someone
	// else does): tell it how things stand — the authority with a claim; anyone else by repeating the last handover
	// as it knows it (which may name that very player: it was handed the world while cut off)
	correct( id ) {

		const t = this.now();
		this.corrected ??= new Map();
		if ( t - ( this.corrected.get( id ) ?? - Infinity ) < 1000 ) return;
		this.corrected.set( id, t );
		if ( this.mine ) this.sendTo( id, { t: 'claim', term: this.term, snap: this.provider(), me: this.presence() } );
		else this.sendTo( id, { t: 'handoff', term: this.term, to: this.authority, snap: this.provider(), me: this.presence() } );

	}

	behindMe( snap ) { return !! snap && this.currentTick() > ( snap.tick ?? 0 ); }

	offerNewer( to ) {

		const t = this.now();
		this.offered ??= new Map();
		if ( t - ( this.offered.get( to ) ?? - Infinity ) < 1000 ) return;
		this.offered.set( to, t );
		this.sendTo( to, { t: 'newer', term: this.term, snap: this.provider() } );

	}

	takeOver( from, m ) {

		const to = m.t === 'handoff' ? m.to : from;
		const newer = m.term > this.term;
		if ( ! newer ) {

			// a stale claim: whoever made it missed the newer term — if I run the world, tell them
			if ( m.term < this.term ) this.correct( from );
			return;

		}

		// states count their steps (tick): one older than mine (its maker was cut off, or missed the latest) isn't
		// applied over mine — I keep mine and give it to whoever runs the world next. The world that ran longest wins
		const older = this.behindMe( m.snap );
		const wasMine = this.mine;
		this.term = m.term;
		this.authority = to;
		const st = this.status.get( from );
		if ( st && m.me ) { st.active = m.me.active; st.ready = m.me.ready; } // (the maker's own presence, as it says)
		this.claimWaitSince = 0;
		if ( wasMine && to !== this.me ) this.emit( 'stop' );
		if ( to === this.me ) {

			this.emit( 'start', older ? null : m.snap ?? null );
			if ( older ) this.sendSnapshot( this.provider(), true, true );

		} else if ( m.snap && ! older ) this.emit( 'snapshot', m.snap, true );
		this.emit( 'authority', { id: to, term: this.term, mine: to === this.me } );
		if ( older && to && to !== this.me ) this.offerNewer( to );
		this.reconcile(); // (handed to me while I'm tabbed out, say: passed on at once)

	}

	// ---------------------------------------------------------------- the game's traffic
	sendPose( p ) { this.stats.sent ++; this.t.broadcast( 'unreliable', pack( p ) ); }

	sendDirect( id, d ) { this.sendTo( id, { t: 'direct', d } ); }

	setLook( look ) {

		this.look = look;
		const m = this.member( this.me );
		if ( m ) m.look = look;
		this.sendAll( { t: 'look', look } );

	}

	/** ms till they may say something more; 0: now, and that's counted */
	tooFast( id, { most, each } ) {

		const now = this.now(), b = this.talk.get( id ) ?? { left: most, at: now }; b.left = Math.min( most, b.left + ( now - b.at ) / each ); b.at = now; this.talk.set( id, b );
		if ( b.left < 1 ) return this.wait = Math.ceil( ( 1 - b.left ) * each ); b.left --; return this.wait = 0;

	}
	keep( id, text ) { const m = this.member( id ); this.said = [ ...this.said, ...cleanSaid( [ [ String( m?.name ?? '?' ), text, m?.look?.color ] ] ) ].slice( - SAID ); }

	// a chat message to everyone; returns what was sent ('' if nothing; too fast: s.wait, ms)
	chat( text ) {

		text = cleanChat( text );
		if ( ! text || ! this.admitted || this.ended || this.tooFast( this.me, TALK ) ) return '';
		this.sendAll( { t: 'chat', text } ); this.keep( this.me, text );
		return text;

	}

	// a snapshot: on the unreliable channel by default (Netlib's is ordered: a lost one is skipped, never overtaken);
	// reliable for the ones that must arrive (a newer state taken over)
	sendSnapshot( snap, full = false, reliable = false ) {

		if ( ! this.mine ) return;
		this.sendAll( { t: 'snap', term: this.term, full, snap }, reliable ? 'reliable' : 'unreliable' );

	}

	// ask the authority to do something to the world (it may be me). Dropped while the world is paused
	sendAction( act ) {

		if ( this.mine ) this.emit( 'action', this.me, act );
		else if ( this.authority ) this.sendTo( this.authority, { t: 'act', act } );

	}

}
