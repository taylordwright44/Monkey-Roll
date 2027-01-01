// Everything on the page over the game: the title, the lobby, the clock and scores, results, the menu, chat, name tags.
import * as THREE from 'three/webgpu';
import { GAME_NAME, MAX_PLAYERS, saved, save } from '../game/name.js';
import { COURSES } from '../game/levels.js';
import { CHARACTERS } from '../game/characters.js';
import { USUAL } from '../game/tilt.js';
import { controlsIcon } from './controls.js';
import { createChatLog } from './chatlog.js';
import { createChatBox } from './chatbox.js';
import { createFinderPanel } from './finder.js';
import { createPadUI } from './pad-ui.js';
import { COLORS, PAINTS } from '../game/colors.js';
import { MUSIC } from '../game/music.js';
import { READY, RESULTS, MIX, COUNTS, LIVES } from '../game/match.js';

const esc = ( s ) => String( s ).replace( /[&<>"']/g, ( c ) => `&#${ c.charCodeAt( 0 ) };` );
const safe = ( c ) => ( /^#[0-9a-f]{6}$/i.test( c ?? '' ) ? c : '#cccccc' );
const secs = ( t ) => t.toFixed( 2 );
const nth = ( n ) => n + ( [ 'th', 'st', 'nd', 'rd' ][ n % 100 >> 3 ^ 1 && n % 10 ] || 'th' );

const NAMES = Object.fromEntries( [ 'Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Orange', 'Teal', 'Pink', 'Lime', 'White', 'Navy', 'Brown', 'Cream', 'Gray', 'Charcoal' ].map( ( n, i ) => [ PAINTS[ i ], n ] ) );

export function createUI( { me, on } ) {

	let folded = false; // (the lobby's panel put away, on a phone: to roll about)
	let managed = null, input = null; // (whose buttons are open: make host, kick, ban)
	const root = document.createElement( 'div' );
	root.id = 'ui';
	root.innerHTML = `
	<section id="title" hidden>
		<h1>${ esc( GAME_NAME ).replace( ' ', ' <br>' ) }</h1>
		<div class="who"><div class="name"><input id="pname"maxlength="18" placeholder="Your name" autocomplete="off" spellcheck="false" aria-label="Your name"><div class="picks"></div></div><button class="alt tuner" data-a="garage">Customize</button></div>
		<div class="go"><button class="big" data-a="solo">Play solo</button><button class="big alt" data-a="host">Host a game</button><button data-a="quick">Quick game</button><button class="alt" data-a="find">Find a game</button></div>
		<form class="join"><input id="code" maxlength="8" placeholder="Code" autocomplete="off" spellcheck="false" aria-label="Game code"><button class="alt">Join</button></form>
		<p class="status" role="status"></p>
	</section>
	<section id="lobby" hidden></section>
	<div id="hud" hidden><div class="clock"><b></b><small></small></div><div class="stage"></div><div class="fruit"></div><ol class="board"></ol><div class="speed"></div></div>
	<div id="shout"></div>
	<section id="results" hidden></section>
	<div id="tags"></div>
	<div id="chat"><div class="log"></div><input maxlength="200" placeholder="Say something" hidden aria-label="Chat message"></div>
	<div id="powers" hidden><button data-p="jump"><b>Jump</b><small>Space</small></button><button data-p="boost"><b>Boost</b><small>Shift or click</small></button></div>
	<button id="talk" hidden></button><p id="hint" hidden>Click to look round with the mouse</p>
	<div id="asks"></div><div id="toasts"></div>
	<button id="chat-btn" hidden aria-label="Chat">💬</button><button id="unfold" class="big" hidden>Game settings</button>
	<button id="reset-btn" hidden data-a="reset" aria-label="Start over">↺</button><button id="menu-btn" hidden aria-label="Menu">☰</button>
	<section id="menu" hidden><div class="card"><h2>Paused?</h2><p class="note"></p>
		<button data-a="resume" class="big">Back to the game</button>
		<div class="code" hidden><small>Game code: friends can join now</small><b></b><button class="alt" data-a="copy">Copy invite link</button></div>
		<ul class="players" id="mlist"></ul>
		<label>Music <input type="range" id="music" min="0" max="1" step="0.05"></label>
		<label>Sound effects <input type="range" id="vol" min="0" max="1" step="0.05"></label>
		<label class="mouse"><span>Mouse speed</span> <input type="range" id="mouse" min="0.3" max="2.5" step="0.1"></label>
		<div class="row gyro" hidden><span>Tilt the phone to turn</span><button role="switch" class="switch" data-a="gyro" aria-label="Tilt the phone to turn"><i></i></button></div><p class="note gyro-why" hidden></p>
		<div class="row gyro-roll" hidden><span>Tilt to roll forward and back</span><button role="switch" class="switch" data-a="gyroRoll" aria-label="Tilt to roll forward and back"><i></i></button></div>
		<div class="row gyro-on rolls" hidden><span>Hold the phone how you like to play, then tap</span><button class="alt" data-a="gyroLevel" id="gyro-level" style="flex: none; white-space: nowrap">Set as level</button></div>
		<label class="gyro-on" hidden><span>Left and right strength</span> <input type="range" data-g="turn" min="0.2" max="2.5" step="0.1"></label>
		<label class="gyro-on rolls" hidden><span>Forward and back strength</span> <input type="range" data-g="roll" min="0.2" max="2.5" step="0.1"></label>
		<label class="gyro-on" hidden><span class="tip"></span> <input type="range" data-g="tip" min="10" max="60" step="5"></label>
		<div class="row gyro-on bare" hidden><span>Hide the sticks</span><button role="switch" class="switch" data-a="bare" aria-label="Hide the sticks"><i></i></button></div>
		<button data-pad="open" class="alt">Controller</button>
		<label class="voice">Microphone <select id="mic"><option value="ptt">Hold T to talk</option><option value="open">Always on</option><option value="off">Off</option></select></label>
		<label class="voice">Voices <input type="range" id="voices" min="0" max="2" step="0.1"></label>
		<label>Picture <select id="res"><option value="1">Sharp</option><option value="0.75">Balanced</option><option value="0.5">Fast</option></select></label>
		<label class="full" hidden>Full screen <select id="full"><option value="1">On</option><option value="0">Off</option></select></label>
		<button data-a="install" class="alt" hidden>Install as an app</button><p class="note install" hidden>To install it as an app: the browser's ⋮ menu, then Add to Home screen.</p>
		<p class="note home" hidden>Full screen on an iPhone: Share, then Add to Home Screen, and open it from there.</p>
		<label><span>View tilts as you steer</span> <input type="range" id="leans" min="0" max="1.5" step="0.1"></label>
		<button data-a="usual" class="alt">Reset control sliders</button>
		<label>Speed effects <select id="rush"><option value="1">On</option><option value="0">Off</option></select></label>
		<button data-a="skip" class="alt host">Skip this stage</button><button data-a="lobby" class="alt host">Back to the lobby</button><button data-a="leave" class="alt">Leave</button><button data-a="end" class="alt">End the game for everyone</button></div></section>
	<section id="garage" hidden></section>
	<section id="over" hidden><div class="card"><h2>That's all</h2><p></p><button class="big" data-a="title">Back to the title</button></div></section>`;
	document.body.append( root );
	const $ = ( s ) => root.querySelector( s );
	root.addEventListener( 'click', ( e ) => { const a = e.target.closest( '[data-a]' ); if ( ! a || a.disabled ) return; if ( a.dataset.a === 'usual' ) return; if ( a.dataset.a === 'find' ) { finder.open(); return; } if ( a.dataset.a === 'tab' ) { tab = + a.dataset.v; return; } if ( a.dataset.a === 'garage' ) { garage = ! garage; a.blur(); return; } if ( a.dataset.a === 'fold' ) folded = true; else if ( a.dataset.a === 'manage' ) managed = managed === a.dataset.v ? null : a.dataset.v; else { if ( [ 'kick', 'ban', 'pass' ].includes( a.dataset.a ) ) managed = null; on[ a.dataset.a ]?.( a.dataset.v, a ); } } );
	for ( const b of root.querySelectorAll( '#powers button' ) ) b.addEventListener( 'pointerdown', ( e ) => { e.preventDefault(); input?.press( b.dataset.p ); } );

	const name = $( '#pname' ), code = $( '#code' );
	name.value = me.name ?? '';
	name.addEventListener( 'change', () => { me.name = name.value.trim(); save( 'name', me.name ); } );
	$( '.join' ).addEventListener( 'submit', ( e ) => { e.preventDefault(); on.join( code.value ); } );
	// ---- how they look: their character and its colours, their ball and its bumpers ( null: as it comes; the ball's own colour is nobody else's )
	let garage = false, tab = 0;
	const paints = ( name, part, bare = null ) => { const own = part === 'color', now = own || part === 'trim' ? me[ part ] : me.dyes[ me.character ][ part ], one = ( c, label, more ) => `<button data-a="${ own ? 'color' : 'dye' }" data-v="${ own ? c : `${ part },${ c ?? '' }` }" class="${ c === now ? 'on' : '' }${ c ? '' : ' bare' }" aria-pressed="${ c === now }" aria-label="${ name }: ${ label }" title="${ label }" ${ more }></button>`; return `<div class="paints"><b>${ name }</b><div class="swatches">${ bare ? one( null, bare, '' ) : '' }${ ( own ? COLORS : PAINTS ).map( ( c ) => one( c, NAMES[ c ], `style="--c:${ c }"` ) ).join( '' ) }</div></div>`; };
	const wardrobe = () => `<div class="card"><h2>Customize</h2><div class="tabs" role="tablist">${ [ 'Character', 'Ball' ].map( ( n, i ) => `<button role="tab" data-a="tab" data-v="${ i }" class="${ tab === i ? 'on' : '' }" aria-selected="${ tab === i }">${ n }</button>` ).join( '' ) }</div><div class="body" data-tab="${ tab }">${ tab === 0 ? `<div class="picks">${ picks() }</div>${ CHARACTERS[ me.character ].fur.map( ( [ part, n ] ) => paints( n, part, 'Natural' ) ).join( '' ) }` : paints( 'Ball', 'color' ) + paints( 'Bumpers', 'trim', 'Same as the ball' ) }</div><button class="big" data-a="garage">Done</button></div>`;
	let garageHtml = ''; const drawGarage = () => { const el = $( '#garage' ); el.hidden = ! garage; if ( ! garage ) return; const h = wardrobe(); if ( h === garageHtml ) return; garageHtml = h; const body = el.querySelector( '.body' ), at = body?.dataset.tab === `${ tab }` ? body.scrollTop : 0; el.innerHTML = h; el.querySelector( '.body' ).scrollTop = at; };
	const picks = () => Object.entries( CHARACTERS ).map( ( [ id, c ] ) => `<button data-a="character" data-v="${ id }" class="${ id === me.character ? 'on' : '' }" aria-pressed="${ id === me.character }" title="${ c.name }"><img src="${ import.meta.env.BASE_URL }models/${ id }.webp" alt=""><span>${ c.name }</span></button>` ).join( '' );
	const drawSwatches = () => { $( '#title .picks' ).innerHTML = picks(); lobbyHtml = ''; };
	$( '#music' ).value = saved( 'music', MUSIC ); $( '#music' ).addEventListener( 'input', ( e ) => on.music( + e.target.value ) );
	$( '#vol' ).value = saved( 'volume', 0.6 ); $( '#vol' ).addEventListener( 'input', ( e ) => on.volume( + e.target.value ) );
	$( '#res' ).value = String( saved( 'scale', matchMedia( '(hover: none) and (pointer: coarse)' ).matches ? 0.75 : 1 ) ); $( '#res' ).addEventListener( 'change', ( e ) => on.scale( + e.target.value ) );

	$( '#full' ).addEventListener( 'change', ( e ) => on.full( e.target.value === '1' ) );
	// (the controls' sliders, as they're kept)
	const sliders = () => { $( '#mouse' ).value = saved( 'mouse', 1 ); $( '#leans' ).value = + saved( 'leans', ! matchMedia( '(prefers-reduced-motion: reduce)' ).matches ); for ( const r of root.querySelectorAll( '[data-g]' ) ) r.value = saved( 'gyroSet', {} )[ r.dataset.g ] ?? USUAL[ r.dataset.g ]; };
	$( '#gyro-level' ).addEventListener( 'click', ( e ) => { const b = e.currentTarget; b.textContent = 'Set ✓'; setTimeout( () => { b.textContent = 'Set as level'; }, 1500 ); } );
	sliders(); $( '[data-a=usual]' ).addEventListener( 'click', () => { on.usual(); sliders(); } );
	$( '#leans' ).addEventListener( 'input', ( e ) => on.leans( + e.target.value ) );
	for ( const r of root.querySelectorAll( '[data-g]' ) ) { r.addEventListener( 'input', () => on.gyroSet( r.dataset.g, + r.value ) ); }
	$( '#rush' ).value = saved( 'rush', ! matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) ? '1' : '0'; $( '#rush' ).addEventListener( 'change', ( e ) => on.rush( e.target.value === '1' ) );
	$( '#mouse' ).addEventListener( 'input', ( e ) => on.mouse( + e.target.value ) );
	$( '#mic' ).value = saved( 'mic', 'ptt' ); $( '#mic' ).addEventListener( 'change', ( e ) => { on.mic( e.target.value ); e.target.blur(); } );
	$( '#voices' ).value = saved( 'voices', 1 ); $( '#voices' ).addEventListener( 'input', ( e ) => on.voices( + e.target.value ) );
	// ---- push to talk: T, or the button held (a thumb)
	const talk = $( '#talk' );
	addEventListener( 'keydown', ( e ) => { if ( e.code === 'KeyT' && ! e.repeat && ! e.ctrlKey && ! e.metaKey && ! e.target.closest?.( 'input, textarea, select' ) ) on.talk( true ); } );
	addEventListener( 'keyup', ( e ) => { if ( e.code === 'KeyT' ) on.talk( false ); } );
	addEventListener( 'blur', () => on.talk( false ) );
	talk.addEventListener( 'pointerdown', ( e ) => { e.preventDefault(); talk.setPointerCapture?.( e.pointerId ); on.talk( true ); } );
	for ( const t of [ 'pointerup', 'pointercancel', 'lostpointercapture' ] ) talk.addEventListener( t, () => on.talk( false ) );

	// ---- chat
	const chat = createChatBox( { root, kept: createChatLog( { saved, save } ), send: ( t ) => on.chat( t ), touch: () => !! input?.touch } ), { say, open: openChat } = chat;
	addEventListener( 'keydown', ( e ) => {

		if ( e.target.closest?.( 'input, textarea, select' ) ) return;
		if ( ! on.online() && ! e.repeat && ! e.ctrlKey && ! e.metaKey && $( '#menu' ).hidden && ! e.target.closest?.( 'button' ) && ( e.key === 'Enter' || e.code === 'KeyR' ) ) $( `#results:not([hidden]) [data-a=${ e.key === 'Enter' ? 'next' : 'again' }]` )?.click(); // (alone: Enter for the next, R for the same again)
		if ( e.code === 'KeyR' && ! e.repeat && ! e.ctrlKey && ! e.metaKey && ! e.altKey && resets ) on.reset();
		if ( e.key === 'Enter' && on.online() && ! e.target.closest?.( 'button' ) ) { openChat( true ); e.preventDefault(); }
		if ( e.key === 'Escape' && garage ) { garage = false; return; }
		if ( e.key === 'Escape' && ! e.repeat && ! justFreed && ( $( '#title' ).hidden || ! $( '#menu' ).hidden ) && $( '#over' ).hidden ) ui.menu();

	} );

	$( '#chat-btn' ).addEventListener( 'click', () => openChat( true ) );
	$( '#unfold' ).addEventListener( 'click', () => { folded = false; } );

	let justFreed = false;
	const v = new THREE.Vector3(), tags = new Map();
	let listed = false; // (a course's levels are shown: scrolled to when they open)
	let lobbyHtml = '', resultsHtml = '', boardHtml = '', shout = '', titleOn = null;
	const people = ( G ) => { const s = G.net?.session; return s ? s.members.map( ( m ) => ( { id: m.id, name: m.name, color: safe( m.id === s.me ? me.color : G.net.others.get( m.id )?.color ), controls: m.id === s.me ? G.input.using : G.net.others.get( m.id )?.controls, me: m.id === s.me, host: m.id === s.ownerId, away: m.id !== s.me && ! s.status.get( m.id )?.active } ) ) : [ { id: 'me', name: me.name || 'You', color: me.color, me: true, host: true, away: false } ]; };
	const isHost = ( G ) => ! G.net || G.net.session.isOwner;

	// everyone here; with voice on, a way to mute each (their own machine isn't told). Who's talking is marked apart, so a
	// voice doesn't take a button away from under a click
	const peopleHtml = ( list, s, kick ) => { const vc = on.voice(), hear = vc && vc.state !== 'none' && vc.state !== 'unavailable'; return list.map( ( p ) => `<li data-id="${ esc( p.id ) }" style="--c:${ p.color }"><i></i>${ controlsIcon( p.controls ) }<span>${ esc( p.name ) }${ p.me ? ' <em>you</em>' : '' }${ p.host ? ' <em>host</em>' : '' }${ p.away ? ' <em>away</em>' : '' }</span>${ ( hear || s?.config.public ) && ! p.me ? `<button class="kick" data-a="mute" data-v="${ esc( p.id ) }" aria-pressed="${ vc.muted( p.id ) }" aria-label="${ vc.muted( p.id ) ? 'Unmute' : 'Mute' } ${ esc( p.name ) }">${ vc.muted( p.id ) ? '🔇' : '🔊' }</button>` : '' }${ kick && s.isOwner && ! p.me ? `<button class="kick" data-a="manage" data-v="${ esc( p.id ) }" aria-expanded="${ managed === p.id }" aria-label="Host's options for ${ esc( p.name ) }">•••</button>` : '' }</li>${ kick && s.isOwner && ! p.me && managed === p.id ? `<li class="manage"><button data-a="pass" data-v="${ esc( p.id ) }">Make host</button><button data-a="kick" data-v="${ esc( p.id ) }">Kick</button><button data-a="ban" data-v="${ esc( p.id ) }">Ban</button></li>` : '' }` ).join( '' ) + ( kick && s.isOwner ? s.bans.map( ( b ) => `<li class="banned"><span>${ esc( b.name ) } <em>banned</em></span><button class="kick" data-a="unban" data-v="${ esc( b.tag ) }">Let back in</button></li>` ).join( '' ) : '' ); };
	let menuHtml = '', resets = false; // (resets: it can be started over just now)
	const speaking = ( id, my ) => { const vc = on.voice(); return !! vc && ( id === my ? vc.speaking : vc.talking( id ) ); };

	const finder = createFinderPanel( { root, words: { quick: 'Quick game', busy: 'Playing' }, on } );
	// (what the host calls it: kept as it's typed; the panel around it isn't drawn anew meanwhile)
	const lobbyEl = $( '#lobby' ), naming = () => document.activeElement?.id === 'room'; lobbyEl.addEventListener( 'input', ( e ) => { if ( e.target.id === 'room' ) on.room( e.target.value ); } ); lobbyEl.addEventListener( 'keydown', ( e ) => { if ( e.target.id === 'room' && e.key === 'Enter' ) e.target.blur(); } );
	const named = () => { const e = $( '#room' ); if ( e && ! e.placeholder ) { e.placeholder = me.name ? `${ me.name }'s game` : 'Open game'; e.value = saved( 'room', '' ); } };

	const ui = {
		finder,
		say,
		/** in a game: the chat it had, if this browser was in it before */
		chatOf: chat.of,
		toast( text ) { const d = document.createElement( 'div' ); d.textContent = text; $( '#toasts' ).append( d ); setTimeout( () => d.remove(), 3500 ); },
		status( text ) { $( '#title .status' ).textContent = text; }, reload() { const b = document.createElement( 'button' ); b.dataset.a = 'reload'; b.textContent = 'Reload'; $( '#title .status' ).append( ' ', b ); },
		busy( b ) { for ( const x of root.querySelectorAll( '#title button' ) ) x.disabled = b; },
		set code( c ) { code.value = c; },
		menu( open = $( '#menu' ).hidden ) { $( '#menu' ).hidden = ! open; },
		over( why ) { $( '#over p' ).textContent = why; $( '#over' ).hidden = false; ui.menu( false ); },
		closeOver() { $( '#over' ).hidden = true; },
		redraw: drawSwatches,
		clearAsks() { $( '#asks' ).innerHTML = ''; },
		ask( who, yes, no ) { const d = document.createElement( 'div' ); d.innerHTML = '<span></span><button>Let in</button><button class="alt">No</button>'; d.firstChild.textContent = `${ who } wants to join`; const [ a, b ] = d.querySelectorAll( 'button' ); a.onclick = () => { yes(); d.remove(); }; b.onclick = () => { no(); d.remove(); }; $( '#asks' ).append( d ); },
		update( G ) {

			if ( G.hud.phase !== 'title' && G.hud.phase !== 'lobby' ) garage = false; G.dressing = garage; drawGarage();

			const h = G.hud, S = G.M.state, title = h.phase === 'title', pad = G.input.pad, padded = pad.using;
			if ( titleOn !== title ) { titleOn = title; $( '#title' ).hidden = ! title; $( '#menu-btn' ).hidden = false; $( '#menu-btn' ).textContent = title ? '⚙️' : '☰'; $( '#menu-btn' ).ariaLabel = title ? 'Settings' : 'Menu'; $( '#menu h2' ).textContent = title ? 'Settings' : 'Paused?'; $( '#menu [data-a=resume]' ).textContent = title ? 'Done' : 'Back to the game'; $( '#menu h2 + .note' ).hidden = $( '#menu [data-a=leave]' ).hidden = title; $( '#chat' ).hidden = title; if ( title ) { chat.of( null ); $( '#asks' ).innerHTML = ''; } }
			const list = people( G ), by = new Map( list.map( ( p ) => [ p.id, p ] ) ), host = isHost( G );
			root.classList.toggle( 'host', host );
			$( '#menu h2 + .note' ).textContent = G.net ? 'The others play on.' : 'The clock keeps going.';
			for ( const b of root.querySelectorAll( '#menu .host' ) ) b.hidden = title || ! host || S.phase === 'lobby' || ( b.dataset.a === 'skip' && S.phase !== 'play' );

			// ---- the lobby
			const lobby = $( '#lobby' ), touch = G.input.touch; justFreed = G.input.justFreed; input = G.input;
			if ( h.phase !== 'lobby' ) folded = false;
			lobby.hidden = h.phase !== 'lobby' || ( touch && folded ); $( '#unfold' ).hidden = h.phase !== 'lobby' || ! touch || ! folded;
			document.body.classList.toggle( 'touch', touch ); $( '#chat-btn' ).hidden = ! touch || ! G.net || title;
			resets = ! title && ( h.phase === 'play' || h.phase === 'lobby' ) && $( '#menu' ).hidden && $( '#over' ).hidden; $( '#reset-btn' ).hidden = ! touch || ! resets || ! lobby.hidden;
			G.input.sticks = [ 'lobby', 'ready', 'play' ].includes( h.phase ) && lobby.hidden && $( '#menu' ).hidden && $( '#over' ).hidden;
			if ( ! lobby.hidden && ! naming() ) {

				const s = G.net?.session, o = S.opts, dis = host ? '' : 'disabled';
				const seg = ( label, act, now, all ) => `<div class="row"><span>${ label }</span><span class="seg">${ all.map( ( [ v, l ] ) => `<button data-a="${ act }" data-v="${ v }" class="${ now === v ? 'on' : '' }" aria-pressed="${ now === v }" ${ dis }>${ l }</button>` ).join( '' ) }</span></div>`;
				const html = `
				${ s ? `<div class="code"><small>Game code</small><b>${ esc( s.code ) }</b><button class="alt" data-a="copy">Copy invite link</button></div>` : '<h2>Solo</h2>' }
				${ s ? `<ul class="players">${ peopleHtml( list, s, true ) }</ul><small class="count">${ list.length } of ${ MAX_PLAYERS } players</small>` : '' }
				${ s ? `<div class="row"><span>Public: anyone can find and join</span><button role="switch" aria-checked="${ !! s.config.public }" aria-label="Public: anyone can find and join" class="switch ${ s.config.public ? 'on' : '' }" data-a="pub" ${ dis }><i></i></button></div>${ s.isOwner && s.config.public ? '<label class="row"><span>Listed as</span><input id="room" maxlength="24" autocomplete="off" spellcheck="false"></label>' : '' }` : '' }
				<div class="picks">${ picks() }</div><button class="alt tuner" data-a="garage">Customize</button>
				<h3>Course</h3><div class="courses">${ COURSES.map( ( c, i ) => `<button data-a="course" data-v="${ i }" ${ dis } class="${ c.theme } ${ i === S.pick ? 'on' : '' }"><b>${ c.name }</b><small>${ c.level } · ${ c.stages.length } stages</small></button>` ).join( '' ) }<button data-a="course" data-v="${ MIX }" ${ dis } class="mix ${ S.pick === MIX ? 'on' : '' }"><b>Random mix</b><small>Any stage, any order</small></button></div>
				${ S.pick === MIX ? seg( 'How many stages', 'count', o.count, COUNTS.map( ( n ) => [ n, n || 'All' ] ) ) : seg( 'Play', 'level', S.only, [ [ - 1, 'Whole course' ], [ Math.max( 0, S.only ), 'Just one level' ] ] ) }
				${ S.pick !== MIX && S.only >= 0 ? `<div class="levels">${ COURSES[ S.pick ].stages.map( ( q, i ) => `<button data-a="level" data-v="${ i }" ${ dis } class="${ i === S.only ? 'on' : '' }" aria-pressed="${ i === S.only }"><small>${ i + 1 }</small>${ esc( q.name ) }</button>` ).join( '' ) }</div>` : '' }
				${ seg( 'Jumping', 'jump', o.jump, [ [ 0, 'Off' ], [ 1, 'Jump' ], [ 2, 'Super' ] ] ) }
				<div class="row"><span>Boost</span><button role="switch" aria-checked="${ o.boost }" aria-label="Boost" class="switch ${ o.boost ? 'on' : '' }" data-a="boost" ${ dis }><i></i></button></div>
				${ s ? `<div class="row"><span>Balls bump each other</span><button role="switch" aria-checked="${ o.collide }" class="switch ${ o.collide ? 'on' : '' }" data-a="collide" ${ dis }><i></i></button></div>` : '' }
				${ s ? `<div class="row"><span>Voice chat</span><button role="switch" aria-checked="${ s.config.voice !== false }" class="switch ${ s.config.voice !== false ? 'on' : '' }" data-a="voiceOn" ${ dis }><i></i></button></div>` : '' }
				${ seg( 'Lives a stage', 'lives', o.lives, LIVES.map( ( n ) => [ n, n || 'No limit' ] ) ) }
				${ seg( 'Time a stage', 'limit', o.limit, [ [ 0, 'Normal' ], [ 30, '30 s' ], [ 90, '90 s' ] ] ) }
				${ s?.isOwner ? `<div class="row"><span>Ask me before letting people in</span><button role="switch" aria-checked="${ ! s.autoAccept }" class="switch ${ s.autoAccept ? '' : 'on' }" data-a="auto"><i></i></button></div>` : '' }
				${ host ? '<button class="big" data-a="start">Start</button>' : '<p class="wait">Waiting for the host to start. Have a roll about!</p>' }
				${ touch ? '<button class="alt" data-a="fold">Try the playground</button>' : '' }
				${ pad.on ? '<button class="alt" data-pad="open">Controller buttons and rumble</button>' : '' }
				<small class="keys">${ padded ? `The D-pad is for this panel, the sticks to roll about and look. Jump: ${ esc( pad.name( 'jump' ) ) }. Boost: ${ esc( pad.name( 'boost' ) ) }. Start over: ${ esc( pad.name( 'reset' ) ) }.` : touch ? 'The left stick rolls, the right one looks. Tilt to turn: see the menu.' : `WASD or arrows to roll. Click the playground to look with the mouse, Esc to get it back. R to start over.${ s ? ' T to talk, Enter to chat.' : '' }` }</small>`;
				if ( html !== lobbyHtml ) { const y = lobby.scrollTop; lobbyHtml = html; lobby.innerHTML = html; named(); lobby.scrollTop = y; if ( host && S.only >= 0 && ! listed ) lobby.querySelector( '.levels' )?.scrollIntoView( { block: 'center' } ); listed = S.only >= 0; }

			}

			// ---- what the host allows: jump, boost
			for ( const s of [ 'left', 'right' ] ) document.body.classList.toggle( `bare-${ s }`, G.input.away( s ) );
			const pw = $( '#powers' ), able = [ 'lobby', 'ready', 'play' ].includes( h.phase ) && h.st !== 'in' && h.st !== 'dead';
			pw.hidden = ! able || ( touch && h.phase === 'lobby' && ! folded ) || ! $( '#menu' ).hidden || ! ( S.opts.jump || S.opts.boost );
			if ( ! pw.hidden ) { const [ j, q ] = pw.children, l = S.opts.jump > 1 ? 'Super jump' : 'Jump'; j.hidden = ! S.opts.jump; { const w = padded ? [ pad.name( 'jump' ), pad.name( 'boost' ) ] : [ 'Space', 'Shift or click' ]; w.forEach( ( t, i ) => { const e = pw.children[ i ].lastChild; if ( e.textContent !== t ) e.textContent = t; } ); } q.hidden = ! S.opts.boost; if ( j.firstChild.textContent !== l ) j.firstChild.textContent = l; q.style.setProperty( '--f', `${ Math.round( h.charge * 100 ) }%` ); q.classList.toggle( 'full', h.charge >= 1 ); }

			// ---- leaving: who'd be host then
			const heir = host && G.net ? G.net.session.member( G.net.session.heir() ) : null, lv = heir ? `Leave (${ heir.name } becomes host)` : 'Leave';
			if ( $( '#menu [data-a=leave]' ).textContent !== lv ) $( '#menu [data-a=leave]' ).textContent = lv;
			$( '#menu [data-a=end]' ).hidden = ! heir;

			// ---- voice, and the mouse
			const vc = on.voice(), vs = vc?.state ?? 'none', voiced = !! vc && vs !== 'none' && vs !== 'unavailable';
			talk.hidden = title || ! voiced || vc.input === 'off';
			if ( ! talk.hidden ) { const t = vs === 'denied' ? '🎤 Microphone blocked' : vs === 'asking' ? '🎤 Allow the microphone' : vc.input === 'open' ? '🎤 Mic on' : vc.transmitting ? '🎤 Talking' : padded ? `🎤 Hold ${ pad.name( 'talk' ) } to talk` : G.input.touch ? '🎤 Hold to talk' : '🎤 Hold T to talk'; if ( talk.textContent !== t ) talk.textContent = t; talk.classList.toggle( 'live', vc.transmitting ); talk.classList.toggle( 'loud', vc.speaking ); }
			if ( ! $( '#menu' ).hidden ) { const f = G.full; $( '#menu .full' ).hidden = ! touch || ! f?.can; $( '#menu .home' ).hidden = ! f?.home; if ( f && document.activeElement !== $( '#full' ) ) $( '#full' ).value = f.on ? '1' : '0'; }
			if ( ! $( '#menu' ).hidden ) { const mc = $( '#menu .code' ), cd = G.net?.session.code ?? ''; mc.hidden = ! cd; if ( mc.querySelector( 'b' ).textContent !== cd ) { mc.querySelector( 'b' ).textContent = cd; mc.querySelector( 'button' ).textContent = 'Copy invite link'; } const m = G.net ? peopleHtml( list, G.net.session, true ) : ''; if ( m !== menuHtml ) { menuHtml = m; $( '#mlist' ).innerHTML = m; } for ( const l of root.querySelectorAll( '#menu .voice' ) ) l.hidden = ! voiced; $( '#menu .mouse' ).hidden = ! G.input.offer && ! G.input.locked && ! touch; $( '#menu .mouse span' ).textContent = touch ? 'Look speed' : 'Mouse speed'; $( '#menu .gyro' ).hidden = ! touch; const gs = G.input.gyro.state, why = gs === 'denied' ? 'The phone said no. Close this tab, open the game again, turn this on and tap Allow.' : gs === 'none' ? navigator.brave ? 'Brave may be blocking it. Allow motion sensors for this site in its settings, then reload.' : 'No tilt from this phone or browser. Its site settings may block motion sensors.' : gs === 'tap' ? 'Tap anywhere: the phone will ask if it may.' : gs === 'on' ? G.input.gyro.rolls ? 'Working: tip it like the floor. How you held it when you began is level, or set it below.' : 'Working: tip it left or right, like a steering wheel.' : ''; $( '#menu .gyro-roll' ).hidden = ! touch || gs === 'off'; for ( const e of root.querySelectorAll( '#menu .gyro-on' ) ) e.hidden = ! touch || gs === 'off' || e.classList.contains( 'rolls' ) && ! G.input.gyro.rolls; const tip = `Tip for full: ${ G.input.gyro.set.tip }°`; if ( $( '#menu .tip' ).textContent !== tip ) $( '#menu .tip' ).textContent = tip; $( '#menu [data-a=install]' ).hidden = G.full.install !== 'ask'; $( '#menu .note.install' ).hidden = G.full.install !== 'menu'; for ( const [ s, on ] of [ [ '.gyro', gs !== 'off' ], [ '.gyro-roll', G.input.gyro.rolls ], [ '.bare', G.input.bare ] ] ) { const b = $( `#menu ${ s } button` ); if ( b.ariaChecked !== String( on ) ) { b.ariaChecked = String( on ); b.classList.toggle( 'on', on ); } } $( '#menu .gyro-why' ).hidden = ! touch || ! why; if ( $( '#menu .gyro-why' ).textContent !== why ) $( '#menu .gyro-why' ).textContent = why; $( '#mic option' ).textContent = touch ? 'Hold to talk' : 'Hold T to talk'; }
			$( '#hint' ).hidden = title || ! G.input.offer || ! [ 'ready', 'play' ].includes( h.phase ) || ! $( '#menu' ).hidden;
			for ( const l of root.querySelectorAll( '.players li, .board li' ) ) l.classList.toggle( 'talking', speaking( l.dataset.id, G.myId ) );

			// ---- in a stage
			const inStage = h.phase === 'ready' || h.phase === 'play' || h.phase === 'results';
			$( '#hud' ).hidden = ! inStage;
			const mine = S.players[ G.myId ];
			if ( inStage ) {

				const c = $( '#hud .clock' ), l = Math.ceil( h.left * 100 ) / 100, t = Math.floor( l );
				c.hidden = h.phase === 'results';
				if ( ! ( S.over && h.phase === 'play' ) ) { c.firstChild.textContent = String( t ).padStart( 2, '0' ); c.lastChild.textContent = '.' + String( Math.floor( ( l - t ) * 100 ) ).padStart( 2, '0' ); }
				c.classList.toggle( 'low', h.phase === 'play' && h.left < 10 && h.st !== 'in' );
				$( '#hud .stage' ).textContent = `${ S.pick === MIX ? 'Random mix' : COURSES[ S.course ].name }${ S.list.length > 1 ? ` ${ S.at + 1 } of ${ S.list.length }` : '' }: ${ h.stage.name }`;
				$( '#hud .fruit' ).textContent = `${ S.opts.lives ? `❤️ ${ Math.max( 0, S.opts.lives - ( mine?.f ?? 0 ) ) }  ` : '' }🍌 ${ mine?.b ?? 0 }`;
				$( '#hud .speed' ).textContent = `${ Math.round( h.speed * 3.6 ) } km/h`;
				const rank = Object.entries( S.players ).filter( ( [ id ] ) => by.has( id ) ).sort( ( [ , a ], [ , b ] ) => b.s - a.s );
				const html = list.length < 2 ? '' : rank.map( ( [ id, p ] ) => `<li data-id="${ esc( id ) }" style="--c:${ by.get( id ).color }" class="${ id === G.myId ? 'me' : '' }"><i></i>${ controlsIcon( by.get( id ).controls ) }<span>${ esc( by.get( id ).name ) }</span><b>${ p.s }</b>${ p.done !== null ? '<em>in</em>' : p.out ? '<em>out</em>' : '' }</li>` ).join( '' );
				if ( html !== boardHtml ) { boardHtml = html; $( '#hud .board' ).innerHTML = html; }

			}

			// ---- the big words
			let w = '', sub = ''; const watching = h.watch ? `Watching ${ h.watch }${ h.others > 1 ? ( padded ? ` · ${ pad.name( 'jump' ) } to switch` : G.input.touch ? ' · tap a side to switch' : ' · click to switch' ) : '' }` : '';
			if ( h.paused && ! title ) { w = 'Paused'; sub = 'Everyone is tabbed out'; }
			else if ( h.phase === 'ready' ) { w = h.t < 1.9 ? h.stage.name : 'Ready'; if ( S.at === 0 && G.input.touch && G.input.gyro.state === 'on' ) sub = G.input.gyro.rolls ? 'Hold the phone comfortably, then tip it to roll and steer' : 'Tip the phone to steer'; }
			else if ( h.phase === 'play' && h.t < 0.9 ) w = 'Go!';
			else if ( h.phase === 'play' && h.st === 'out' ) { w = 'Fall out!'; const n = S.opts.lives - ( mine?.f ?? 0 ); if ( S.opts.lives && n > 0 ) sub = n === 1 ? 'Last life' : `${ n } lives left`; }
			else if ( h.phase === 'play' && h.st === 'dead' && h.stT < 2 ) { w = 'Out of lives!'; sub = watching; }
			else if ( h.phase === 'play' && h.st === 'in' && h.stT < 2.6 ) { w = 'Goal!'; sub = mine?.done != null ? `${ secs( mine.done ) } s` : ''; }
			else if ( h.phase === 'play' && h.watch ) sub = watching;
			else if ( h.phase === 'results' && h.t < 1.6 && mine?.done === null ) w = mine.out ? 'Out of lives!' : 'Time over!';
			const html2 = w || sub ? `<b>${ esc( w ) }</b><small>${ esc( sub ) }</small>` : '';
			if ( html2 !== shout ) { shout = html2; const e = $( '#shout' ); e.innerHTML = html2; e.className = ''; void e.offsetWidth; e.className = 'pop'; }

			// ---- results
			const res = $( '#results' ), fin = h.phase === 'final', one = S.list.length === 1, brief = fin && ! one, alone = host && list.length === 1 && ( fin || S.list.length > 1 ), more = alone && one && S.only >= 0 && S.only + 1 < COURSES[ S.pick ].stages.length; // (just one level: its own results are the end)
			res.hidden = ! ( fin || ( h.phase === 'results' && h.t > 1.6 ) );
			if ( ! res.hidden ) {

				const rows = Object.entries( S.players ).filter( ( [ id ] ) => by.has( id ) ).sort( ( [ , a ], [ , b ] ) => ( fin ? b.s - a.s : ( a.done ?? 1e9 ) - ( b.done ?? 1e9 ) || b.pts - a.pts ) );
				const html = `<div class="card"><h2>${ fin ? ( list.length > 1 ? `${ esc( by.get( rows[ 0 ]?.[ 0 ] )?.name ?? '' ) } wins!` : one ? esc( h.stage.name ) : 'Course finished!' ) : esc( h.stage.name ) }</h2>
				<table><thead><tr><th></th><th>Player</th>${ brief ? '' : '<th>Time</th><th>🍌</th><th>Falls</th><th>Points</th>' }${ one ? '' : '<th>Total</th>' }</tr></thead><tbody>${ rows.map( ( [ id, p ], i ) => `<tr class="${ id === G.myId ? 'me' : '' }" style="--c:${ by.get( id ).color }"><td>${ nth( i + 1 ) }</td><td><i></i>${ esc( by.get( id ).name ) }</td>${ brief ? '' : `<td>${ p.done === null ? ( p.out ? 'Out' : 'Not in' ) : secs( p.done ) + ' s' }</td><td>${ p.b }</td><td>${ p.f }</td><td>+${ p.pts }</td>` }${ one ? '' : `<td><b>${ p.s }</b></td>` }</tr>` ).join( '' ) }</tbody></table>
				${ fin ? ( host ? `<div class="go"><button class="big ${ more ? 'alt' : '' }" data-a="again">Play again</button>${ more ? '<button class="big" data-a="next">Play next</button>' : '' }<button class="big alt" data-a="lobby">Back to the lobby</button></div>` : '<p>The host picks what\'s next.</p>' ) : `<p>${ S.at + 1 < S.list.length ? `Next: ${ esc( COURSES[ S.list[ S.at + 1 ][ 0 ] ].stages[ S.list[ S.at + 1 ][ 1 ] ].name ) }` : 'That was the last one' }, in <span class="in"></span></p>${ alone ? `<div class="go"><button class="big alt" data-a="again">Play again</button><button class="big" data-a="next">${ S.at + 1 < S.list.length ? 'Play next' : 'Finish' }</button></div>` : '' }` }</div>`;
				if ( html !== resultsHtml ) { resultsHtml = html; res.innerHTML = html; }
				const left = res.querySelector( '.in' ), n = String( Math.max( 1, Math.ceil( RESULTS - h.t ) ) ); if ( left && left.textContent !== n ) left.textContent = n; // (apart: a button isn't made anew under a click)

			}

			// ---- names over the balls
			const box = $( '#tags' );
			for ( const [ id, e ] of tags ) if ( ! G.net?.others.has( id ) ) { e.remove(); tags.delete( id ); }
			if ( G.net ) for ( const o of G.net.others.values() ) {

				let e = tags.get( o.id );
				if ( ! e ) { e = document.createElement( 'span' ); box.append( e ); tags.set( o.id, e ); }
				const a = G.avatars.get( o.id );
				if ( ! a?.root.visible || h.phase === 'final' ) { e.hidden = true; continue; }
				const d = v.copy( a.root.position ).distanceTo( G.camera.position );
				v.y += 0.85; v.project( G.camera );
				e.hidden = v.z > 1 || d > 70 || Math.abs( v.x ) > 1.1 || Math.abs( v.y ) > 1.1;
				const as = `${ o.controls }|${ o.name }`; if ( e.dataset.as !== as ) { e.dataset.as = as; e.innerHTML = controlsIcon( o.controls ); e.append( o.name ); }
				e.style.borderColor = safe( o.color ); e.classList.toggle( 'talking', speaking( o.id ) );
				e.style.transform = `translate(${ ( v.x * 0.5 + 0.5 ) * innerWidth }px, ${ ( 0.5 - v.y * 0.5 ) * innerHeight }px) translate(-50%, -100%)`;

			}

		}
	};
	void READY;
	// (a gamepad: through the menus, and its own panel. In the lobby the sticks roll about, the D-pad works the panel)
	ui.pads = createPadUI( { root, pad: on.pad(), shared: '#lobby', screens: [ [ '#over', '.big' ], [ '#menu', '.big' ], [ '#finder', '.big' ], [ '#garage', '.tabs .on' ], [ '#results', '.big:not(.alt)' ], [ '#lobby', '.courses .on' ], [ '#title', '.big' ] ], on: { menu: ( v ) => { if ( v ) input?.unlock(); ui.menu( v ); }, reset: () => { if ( resets ) on.reset(); }, talk: ( v ) => on.talk( v ) } } );
	$( '#menu-btn' ).addEventListener( 'click', () => ui.menu() );
	drawSwatches();
	return ui;

}
