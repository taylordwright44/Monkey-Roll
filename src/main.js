// Starts the page: the picture, the title, then a game alone, hosted, or joined with a code.
// URL: ?join=CODE (fills it in); for tests ?solo=1 or ?host=1 (straight in), name=, t=loop (tabs of one browser, no
// internet), lag= (ms), course=, stage= (starts there), webgl (no WebGPU).
import { createEngine } from './render/engine.js';
import { loadModels } from './render/avatar.js';
import { createGame, COLORS } from './game/game.js';
import { createInput } from './game/input.js';
import { createUI } from './ui/ui.js';
import { Session } from './net/session.js';
import { NetlibTransport, LoopbackTransport } from './net/transport.js';
import { link } from './net/link.js';
import { GAME_NAME, saved, save } from './game/name.js';
import { unlock, setVolume } from './game/audio.js';
import { U } from './render/shade.js';

const q = new URLSearchParams( location.search ), load = document.querySelector( '#load' );
document.title = GAME_NAME;
const me = { name: q.get( 'name' ) ?? saved( 'name', '' ), color: saved( 'color' ) ?? COLORS[ Math.floor( Math.random() * COLORS.length ) ] };
if ( ! COLORS.includes( me.color ) ) me.color = COLORS[ 0 ];
const myName = () => ( me.name || 'Monkey' ).slice( 0, 18 );
const say = ( t ) => { load.querySelector( 'p' ).textContent = t; };

try {

	say( 'Starting' );
	const engine = await createEngine( { scale: saved( 'scale', 1 ) } );
	say( 'Fetching the monkeys' );
	const models = await loadModels(), input = createInput( engine.renderer.domElement ), G = createGame( { engine, models, input, me } );
	await G.warm( say );
	setVolume( saved( 'volume', 0.6 ) );
	for ( const e of [ 'pointerdown', 'keydown' ] ) addEventListener( e, unlock );

	const state = () => G.M.state;
	let online = null;
	const transport = () => ( q.get( 't' ) === 'loop' ? new LoopbackTransport( { lag: + ( q.get( 'lag' ) ?? 0 ) } ) : new NetlibTransport() );
	const enter = ( s ) => {

		online = s;
		s.on( 'chat', ( id, text ) => { const o = G.net?.others.get( id ); ui.say( o?.name ?? '?', text, o?.color ); } );
		s.on( 'request', ( id, r ) => ui.ask( r.name, () => s.accept( id ), () => s.deny( id ) ) );
		s.on( 'direct', ( id, d ) => G.direct( id, d ) );
		s.on( 'ended', ( why ) => { online = null; G.stopped(); ui.over( why[ 0 ].toUpperCase() + why.slice( 1 ) + '.' ); } );
		let known = new Map( s.members.map( ( m ) => [ m.id, m.name ] ) );
		s.on( 'roster', ( list ) => { const now = new Map( list.map( ( m ) => [ m.id, m.name ] ) ); for ( const [ id, n ] of now ) if ( ! known.has( id ) && id !== s.me ) ui.say( '', `${ n } joined` ); for ( const [ id, n ] of known ) if ( ! now.has( id ) && id !== s.me ) ui.say( '', `${ n } left` ); known = now; } );
		G.play( link( s, G.M ) );
		s.setReady();
		ui.status( '' ); ui.busy( false );

	};
	const failed = ( e ) => { ui.status( e?.message ? e.message[ 0 ].toUpperCase() + e.message.slice( 1 ) + '.' : 'Something went wrong.' ); ui.busy( false ); };
	const ui = createUI( { me, on: {
		online: () => !! online,
		solo() { G.play( null ); },
		async host() {

			ui.busy( true ); ui.status( 'Making a game…' );
			try { enter( await Session.host( { transport: transport(), name: myName(), look: { color: me.color }, seed: 0 } ) ); } catch ( e ) { failed( e ); }

		},
		async join( code ) {

			if ( ! code.trim() ) { ui.status( 'Type the code your friend gave you.' ); return; }
			ui.busy( true ); ui.status( 'Joining…' );
			try {

				const s = await Session.join( { transport: transport(), code, name: myName(), look: { color: me.color } } );
				ui.status( 'Waiting to be let in…' );
				let snap = null;
				s.on( 'denied', ( why ) => failed( new Error( why ) ) );
				s.on( 'ended', ( why ) => { if ( ! online ) failed( new Error( why ) ); } );
				s.on( 'welcome', ( w ) => { snap = w.snap; G.M.stop(); G.M.apply( snap, true ); enter( s ); } );

			} catch ( e ) { failed( e ); }

		},
		color( c ) { me.color = c; save( 'color', c ); online?.setLook( { color: c } ); ui.redraw(); },
		async copy( _, b ) { const url = `${ location.origin }${ location.pathname }?join=${ online.code }`; try { await navigator.clipboard.writeText( url ); b.textContent = 'Copied'; } catch { prompt( 'Invite link:', url ); } },
		kick( id ) { online?.kick( id ); },
		auto() { online.autoAccept = ! online.autoAccept; },
		course( i ) { G.act( { type: 'course', course: + i } ); },
		collide() { G.act( { type: 'opts', opts: { ...state().opts, collide: ! state().opts.collide } } ); },
		limit( t ) { G.act( { type: 'opts', opts: { ...state().opts, limit: + t } } ); },
		start() { G.act( { type: 'start', course: state().course } ); document.activeElement?.blur(); },
		again() { G.act( { type: 'start', course: state().course } ); },
		skip() { G.act( { type: 'next' } ); ui.menu( false ); },
		lobby() { G.act( { type: 'lobby' } ); ui.menu( false ); },
		resume() { ui.menu( false ); },
		leave() { ui.menu( false ); if ( online ) { if ( online.isOwner ) online.end(); else online.leave(); } else { G.stopped(); G.M.start( { ...G.M.full(), phase: 'lobby', players: {}, taken: {}, n: state().n + 1 } ); G.M.stop(); } },
		title() { location.assign( location.pathname ); },
		chat( text ) { const t = online?.chat( text ); if ( t ) ui.say( myName(), t, me.color ); },
		volume( v ) { setVolume( v ); save( 'volume', v ); },
		scale( v ) { engine.scale = v; engine.resize(); save( 'scale', v ); }
	} } );

	let last = performance.now();
	engine.renderer.setAnimationLoop( () => {

		const now = performance.now(), dt = Math.min( 0.1, ( now - last ) / 1000 );
		last = now;
		U.time.value = now / 1000;
		G.frame( dt, now );
		ui.update( G );
		engine.render();

	} );
	window.__mr = { G, engine, get session() { return online; } };
	load.remove();
	if ( q.get( 'join' ) ) ui.code = q.get( 'join' );
	if ( q.has( 'solo' ) ) { G.play( null ); if ( q.has( 'course' ) ) G.act( { type: 'start', course: + q.get( 'course' ), idx: + ( q.get( 'stage' ) ?? 0 ) } ); }
	if ( q.has( 'host' ) ) document.querySelector( '[data-a=host]' ).click();

} catch ( e ) { console.error( e ); say( `This didn't start: ${ e.message }` ); load.classList.add( 'bad' ); }
