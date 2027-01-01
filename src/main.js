// Starts the page: the picture, the title, then a game alone, hosted, or joined with a code.
// URL: ?join=CODE (fills it in); for tests ?solo=1 or ?host=1 (straight in), name=, t=loop (tabs of one browser, no
// internet), lag= (ms), character=, course=, stage= (starts there), webgl (no WebGPU).
import { createFullscreen } from './ui/fullscreen.js';
import { song } from './render/themes.js';
import { createEngine } from './render/engine.js';
import { loadModels } from './render/avatar.js';
import { createGame } from './game/game.js';
import { COLORS, hex, ownColor } from './game/colors.js';
import { createInput } from './game/input.js';
import { createAwake } from './ui/awake.js';
import { USUAL } from './game/tilt.js';
import { outerPage } from './ui/outer.js';
import { createUI } from './ui/ui.js';
import { Session } from './net/session.js';
import { NetlibTransport, LoopbackTransport } from './net/transport.js';
import { link } from './net/link.js';
import { createFinder, lobbies, quickest, VERSION } from './net/lobbies.js';
import { COURSES } from './game/levels.js';
import { MIX } from './game/match.js';
import { createVoice } from './net/voice.js';
import { GAME_NAME, saved, save } from './game/name.js';
import { unlock, setVolume } from './game/audio.js';
import { createMusic, MUSIC } from './game/music.js';
import { known } from './game/characters.js';
import { lookOf, readLooks } from './game/looks.js';
import { U } from './render/shade.js';

const q = new URLSearchParams( location.search ), load = document.querySelector( '#load' );
document.title = GAME_NAME;
const me = { name: q.get( 'name' ) ?? saved( 'name', '' ), character: known( q.get( 'character' ) ?? saved( 'character' ) ), color: saved( 'color' ) ?? COLORS[ Math.floor( Math.random() * COLORS.length ) ], ...readLooks( saved ) };
if ( ! COLORS.includes( me.color ) ) me.color = COLORS[ 0 ];
let controls = null, using = null, since = 0; // (what they play with: told to the others once it's been that for a second)
const look = () => ( { ...lookOf( me ), controls } );
const myName = () => ( me.name || 'Monkey' ).slice( 0, 18 );
// (what a ban goes by: made up here, says nothing about anyone)
let tag = saved( 'tag' );
if ( typeof tag !== 'string' ) save( 'tag', tag = [ ...crypto.getRandomValues( new Uint8Array( 12 ) ) ].map( ( v ) => v.toString( 16 ).padStart( 2, '0' ) ).join( '' ) );
const say = ( t ) => { load.querySelector( 'p' ).textContent = t; };

try {

	say( 'Starting' );
	const engine = await createEngine( { scale: saved( 'scale', matchMedia( '(hover: none) and (pointer: coarse)' ).matches ? 0.75 : 1 ) } );
	say( 'Fetching the monkeys' );
	const models = await loadModels( engine.renderer ), input = createInput( engine.renderer.domElement ), G = createGame( { engine, models, input, me } );
	await G.warm( say );
	setVolume( saved( 'volume', 0.6 ) ); input.speed = saved( 'mouse', 1 ); input.gyro.rolls = saved( 'gyroRoll', true ); input.bare = saved( 'bare', true ); Object.assign( input.gyro.set, saved( 'gyroSet', {} ) ); input.gyro.fix( saved( 'gyroLevel', null ) );
	// (a phone is tilted, unless its player said not to; one that gives no tilt has its sticks: input.js)
	if ( saved( 'gyro', true ) && input.touch ) input.gyro.start( false );
	 G.cam.leans = + saved( 'leans', ! matchMedia( '(prefers-reduced-motion: reduce)' ).matches ); // (it was on or off once)
	 engine.speedFx.enabled = saved( 'rush', ! matchMedia( '(prefers-reduced-motion: reduce)' ).matches );
	const music = createMusic(); music.volume = saved( 'music', MUSIC );
	for ( const e of [ 'pointerdown', 'pointerup', 'keydown' ] ) addEventListener( e, () => music.start( unlock() ) );

	const full = G.full = createFullscreen( { isTouch: () => input.touch, saved, save } );

	const state = () => G.M.state, awake = createAwake();
	let online = null, voice = null;
	const transport = () => ( q.get( 't' ) === 'loop' ? new LoopbackTransport( { lag: + ( q.get( 'lag' ) ?? 0 ) } ) : new NetlibTransport() );
	const enter = ( s ) => {

		online = s; s.fit = ownColor; ui.chatOf( s.code, s.said );
		// (someone had my colour: the host gave me another, for this game; the one I like stays saved)
		const mine = s.member( s.me )?.look?.color, other = COLORS.includes( mine ) && mine !== me.color;
		if ( other ) { me.color = mine; ui.redraw(); }
		voice = createVoice( { transport: s.t, session: s } ); voice.volume = saved( 'voices', 1 ); voice.input = saved( 'mic', 'ptt' );
		s.on( 'chat', ( id, text ) => { if ( voice?.muted( id ) ) return; const o = G.net?.others.get( id ); ui.say( o?.name ?? '?', text, o?.color ); } );
		s.on( 'request', ( id, r ) => ui.ask( r.name, () => s.accept( id ), () => s.deny( id ) ) );
		s.on( 'owner', ( id ) => { ui.clearAsks(); ui.say( '', id === s.me ? 'You\'re the host now' : `${ s.member( id )?.name ?? 'Someone else' } is the host now` ); } );
		s.on( 'direct', ( id, d ) => G.direct( id, d ) );
		s.on( 'mismatch', ( n, whose ) => ui.say( '', whose === 'mine' ? `${ n } couldn't join: this page is an older version than theirs. Reload it and host again` : `${ n } couldn't join: they're on an older version, and have to reload` ) );
		s.on( 'ended', ( why ) => { online = null; voice?.close(); voice = null; G.stopped(); ui.over( why[ 0 ].toUpperCase() + why.slice( 1 ) + '.' ); } );
		let known = new Map( s.members.map( ( m ) => [ m.id, m.name ] ) );
		s.on( 'roster', ( list ) => { const now = new Map( list.map( ( m ) => [ m.id, m.name ] ) ); for ( const [ id, n ] of now ) if ( ! known.has( id ) && id !== s.me ) ui.say( '', `${ n } joined` ); for ( const [ id, n ] of known ) if ( ! now.has( id ) && id !== s.me ) ui.say( '', `${ n } left` ); known = now; } );
		G.play( link( s, G.M ) );
		s.setReady();
		ui.status( '' ); ui.busy( false );
		if ( other ) ui.say( '', 'Someone already has your color, so you got a new one' );

	};
	let retry = ''; // (the code to come back with)
	const failed = ( e ) => { ui.status( e?.message ? e.message[ 0 ].toUpperCase() + e.message.slice( 1 ) + '.' : 'Something went wrong.' ); if ( e?.old ) { retry = e.old; ui.reload(); } ui.busy( false ); };
	const open = async ( pub ) => { enter( await Session.host( { transport: transport(), name: myName(), look: look(), tag, seed: 0, config: { public: pub, voice: pub ? false : saved( 'voice', true ) } } ) ); advertise(); };
	// into someone's game. (there's an answer soon, or word that the host's been asked, or nobody's there. patient: it may be a slow connection)
	const reach = async ( code, patient ) => {

		const t = transport(); let s; try { s = await Session.join( { transport: t, code, name: myName(), look: look(), tag } ); } catch ( e ) { t.close(); throw e; }
		ui.status( 'Connecting…' );
		await new Promise( ( done, fail ) => {

			let silent = false; const no = ( why ) => { clearTimeout( timer ); s.finish( why ); t.close(); fail( Object.assign( new Error( why ), { old: ( s.outdated === 'mine' || silent ) && code.trim().toUpperCase() } ) ); }, timer = setTimeout( () => { silent = true; no( 'that game isn\'t answering. Reload the page and try again' ); }, patient ? 15000 : 10000 );
			s.on( 'asked', () => { clearTimeout( timer ); ui.status( 'Waiting for the host to let you in…' ); } );
			s.on( 'denied', no ); s.on( 'ended', ( why ) => { if ( online !== s ) no( why ); } ); s.on( 'welcome', ( w ) => { clearTimeout( timer ); G.M.stop(); G.M.apply( w.snap, true ); enter( s ); done(); } );

		} );

	};
	// ---- open games: what mine says of itself, and the list of the others'
	const room = () => saved( 'room', '' ) || ( me.name ? `${ myName() }'s game` : 'Open game' );
	const advertise = () => { if ( ! online?.isOwner ) return; const S = state(); online.advertise( { v: VERSION, name: room(), host: myName(), ...( S.pick === MIX ? { where: 'Random mix', how: 'Any stage, any order' } : { where: COURSES[ S.pick ].name, how: S.only >= 0 ? COURSES[ S.pick ].stages[ S.only ].name : COURSES[ S.pick ].level } ), busy: S.phase !== 'lobby', ask: ! online.autoAccept } ); };
	setInterval( advertise, 1000 );
	let seen = []; const finder = createFinder( { transport, show: ( r ) => { seen = r?.games ?? []; ui.finder.show( r ); } } );
	const ui = createUI( { me, on: {
		online: () => !! online, pad: () => input.pad,
		solo() { G.play( null ); },
		async host() { ui.busy( true ); ui.status( 'Making a game…' ); try { await open( false ); } catch ( e ) { failed( e ); } },
		async join( code ) { if ( ! code.trim() ) { ui.status( 'Type the code your friend gave you.' ); return; } ui.busy( true ); ui.status( 'Joining…' ); try { await reach( code, true ); } catch ( e ) { failed( e ); } },
		reload() { location.assign( `${ location.pathname }?join=${ encodeURIComponent( retry ) }&fresh=${ Date.now() }${ outerPage() ? '&in=1' : '' }` ); }, // (fresh: not a copy the browser kept)
		// ---- open games
		find( v ) { if ( v ) finder.open(); else finder.close(); }, nofind() { ui.finder.close(); },
		async joinGame( code ) { const g = seen.find( ( x ) => x.code === code ); ui.finder.close(); ui.busy( true ); ui.status( 'Joining…' ); try { await reach( code, g?.ask ); } catch ( e ) { failed( e ); } },
		async quick() {

			ui.finder.close(); ui.busy( true ); ui.status( 'Looking for a game…' ); const t = transport();
			try {

				const { games } = await lobbies( t ).finally( () => t.close() );
				for ( const g of quickest( games ) ) { ui.status( 'Joining…' ); try { await reach( g.code ); return; } catch { /* (gone, or full by now: the next) */ } }
				ui.status( 'Starting one…' ); await open( true ); ui.say( '', 'No open games just now, so this is one: others can find it and join.' );

			} catch ( e ) { failed( e ); }

		},
		pub() { const v = ! online.config.public; online.setConfig( { public: v, voice: v ? false : saved( 'voice', true ) } ); advertise(); ui.say( '', v ? 'Anyone can find this game now. Voice chat is off: the switch turns it on' : 'Only those with the code can join now' ); },
		room( v ) { save( 'room', v.trim().slice( 0, 24 ) ); advertise(); },
		color( c ) { me.color = c; save( 'color', c ); online?.setLook( look() ); ui.redraw(); },
		dye( v ) { const [ part, c ] = v.split( ',' ); if ( part === 'trim' ) save( 'trim', me.trim = hex( c ) ); else { me.dyes[ me.character ][ part ] = hex( c ); save( 'dyes', me.dyes ); } online?.setLook( look() ); ui.redraw(); },
		character( c ) { me.character = known( c ); save( 'character', me.character ); online?.setLook( look() ); ui.redraw(); },
		async copy( _, b ) { const url = `${ location.origin }${ location.pathname }?join=${ online.code }`; try { await navigator.clipboard.writeText( url ); b.textContent = 'Copied'; } catch { prompt( 'Invite link:', url ); } },
		kick( id ) { online?.kick( id ); },
		ban( id ) { online?.kick( id, true ); },
		unban( t ) { online?.unban( t ); },
		pass( id ) { online?.passHost( id ); },
		voice: () => voice,
		voiceOn() { const v = online.config.voice === false; online.setConfig( { voice: v } ); if ( ! online.config.public ) save( 'voice', v ); },
		mute( id ) { voice?.mute( id ); },
		mic( v ) { if ( voice ) voice.input = v; save( 'mic', v ); },
		voices( v ) { if ( voice ) voice.volume = v; save( 'voices', v ); },
		talk( v ) { voice?.talk( v ); },
		gyroSet( k, v ) { input.gyro.set[ k ] = v; save( 'gyroSet', input.gyro.set ); },
		usual() { // (the sliders as they were to start with; what's switched on stays on)

			input.speed = 1; Object.assign( input.gyro.set, USUAL ); input.gyro.fix( null ); G.cam.leans = + ! matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
			save( 'mouse', 1 ); save( 'gyroSet', USUAL ); save( 'gyroLevel', null ); save( 'leans', G.cam.leans );

		},
		bare() { save( 'bare', input.bare = ! input.bare ); },
		install() { full.add(); },
		gyroRoll() { save( 'gyroRoll', input.gyro.rolls = ! input.gyro.rolls ); },
		gyroLevel() { save( 'gyroLevel', input.gyro.level() ); },
		gyro() { const v = input.gyro.state === 'off'; save( 'gyro', v ); if ( v ) input.gyro.start( true ); else input.gyro.stop(); },
		mouse( v ) { input.speed = v; save( 'mouse', v ); },
		auto() { online.autoAccept = ! online.autoAccept; online.setConfig( { ask: ! online.autoAccept } ); },
		course( i ) { G.act( { type: 'course', course: + i } ); },
		level( i ) { G.act( { type: 'course', course: state().pick, only: + i } ); },
		collide() { G.act( { type: 'opts', opts: { collide: ! state().opts.collide } } ); },
		jump( v ) { G.act( { type: 'opts', opts: { jump: + v } } ); },
		boost() { G.act( { type: 'opts', opts: { boost: ! state().opts.boost } } ); },
		lives( v ) { G.act( { type: 'opts', opts: { lives: + v } } ); },
		count( v ) { G.act( { type: 'opts', opts: { count: + v } } ); },
		limit( t ) { G.act( { type: 'opts', opts: { limit: + t } } ); },
		start() { G.act( { type: 'start', course: state().pick } ); document.activeElement?.blur(); input.lock(); },
		reset() { G.reset(); document.activeElement?.blur(); },
		again() { G.act( state().phase === 'results' ? { type: 'again' } : { type: 'start', course: state().pick } ); input.wanted = true; input.lock(); },
		next() { const s = state(); G.act( s.phase === 'results' ? { type: 'next' } : { type: 'start', course: s.pick, only: s.only + 1 } ); input.wanted = true; input.lock(); },
		skip() { G.act( { type: 'next' } ); ui.menu( false ); },
		lobby() { G.act( { type: 'lobby' } ); ui.menu( false ); },
		resume() { ui.menu( false ); if ( ! G.title ) input.lock(); },
		leave() { ui.menu( false ); if ( online ) online.leave(); else { G.stopped(); G.M.start( { ...G.M.full(), phase: 'lobby', players: {}, taken: {}, n: state().n + 1 } ); G.M.stop(); } },
		end() { ui.menu( false ); online?.end(); },
		title() { location.assign( location.pathname + ( outerPage() ? '?in=1' : '' ) ); },
		chat( text ) { const t = online?.chat( text ); if ( t ) ui.say( myName(), t, me.color ); return t || ! online ? 0 : online.wait; },
		leans( v ) { G.cam.leans = v; save( 'leans', v ); },
		rush( v ) { engine.speedFx.enabled = v; save( 'rush', v ); },
		music( v ) { music.volume = v; save( 'music', v ); },
		volume( v ) { setVolume( v ); save( 'volume', v ); },
		full( v ) { full.wanted = v; },
		scale( v ) { engine.scale = v; engine.resize(); save( 'scale', v ); }
	} } );

	// (the mouse let go: in a stage that's the menu; in the lobby it's to use the panel)
	input.onFree = () => { if ( ! G.title && state().phase !== 'lobby' && ! document.hidden ) ui.menu( true ); };
	// (the page closed or reloaded: the host's part goes to someone else at once)
	addEventListener( 'pagehide', () => online?.leave( true ) );
	let last = performance.now();
	engine.renderer.setAnimationLoop( () => {

		const now = performance.now(), dt = Math.min( 0.1, ( now - last ) / 1000 );
		last = now;
		U.time.value = now / 1000;
		input.pad.poll( now ); if ( input.pad.using && input.pad.any ) music.start( unlock() ); ui.pads.tick( now );
		G.frame( dt, now );
		if ( input.using !== using ) { using = input.using; since = now; } if ( using !== controls && ( ! controls || now - since > 1000 ) ) { controls = using; online?.setLook( look() ); }
	 voice?.update(); music.update( G.title || state().phase === 'lobby' ? 'title' : song( G.hud.stage?.theme ) );
		ui.update( G ); awake.on = input.touch && ! G.title;
		engine.render();

	} );
	window.__mr = { awake, G, engine, music, get session() { return online; }, get voice() { return voice; } };
	load.remove();
	if ( q.get( 'join' ) ) ui.code = q.get( 'join' );
	if ( q.has( 'solo' ) ) { G.play( null ); if ( q.has( 'course' ) ) G.act( { type: 'start', course: + q.get( 'course' ), idx: + ( q.get( 'stage' ) ?? 0 ) } ); }
	if ( q.has( 'host' ) ) document.querySelector( '[data-a=host]' ).click();

} catch ( e ) { console.error( e ); say( `This didn't start: ${ e.message }` ); load.classList.add( 'bad' ); }
