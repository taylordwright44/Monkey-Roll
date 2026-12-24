// Everything on the page over the game: the title, the lobby, the clock and scores, results, the menu, chat, name tags.
import * as THREE from 'three/webgpu';
import { GAME_NAME, MAX_PLAYERS, saved, save } from '../game/name.js';
import { COURSES } from '../game/levels.js';
import { COLORS } from '../game/game.js';
import { READY, RESULTS } from '../game/match.js';

const esc = ( s ) => String( s ).replace( /[&<>"']/g, ( c ) => `&#${ c.charCodeAt( 0 ) };` );
const safe = ( c ) => ( /^#[0-9a-f]{6}$/i.test( c ?? '' ) ? c : '#cccccc' );
const secs = ( t ) => t.toFixed( 2 );
const nth = ( n ) => n + ( [ 'th', 'st', 'nd', 'rd' ][ n % 100 >> 3 ^ 1 && n % 10 ] || 'th' );

export function createUI( { me, on } ) {

	const root = document.createElement( 'div' );
	root.id = 'ui';
	root.innerHTML = `
	<section id="title" hidden>
		<h1>${ esc( GAME_NAME ).replace( ' ', ' <br>' ) }</h1>
		<div class="who"><input id="pname" maxlength="18" placeholder="Your name" autocomplete="off" spellcheck="false" aria-label="Your name"><div class="swatches"></div></div>
		<div class="go"><button class="big" data-a="solo">Play solo</button><button class="big alt" data-a="host">Host a game</button></div>
		<form class="join"><input id="code" maxlength="8" placeholder="Code" autocomplete="off" spellcheck="false" aria-label="Game code"><button class="alt">Join</button></form>
		<p class="status" role="status"></p>
	</section>
	<section id="lobby" hidden></section>
	<div id="hud" hidden><div class="clock"><b></b><small></small></div><div class="stage"></div><div class="fruit"></div><ol class="board"></ol><div class="speed"></div></div>
	<div id="shout"></div>
	<section id="results" hidden></section>
	<div id="tags"></div>
	<div id="chat"><div class="log"></div><input maxlength="200" placeholder="Say something" hidden aria-label="Chat message"></div>
	<div id="asks"></div><div id="toasts"></div>
	<button id="menu-btn" hidden aria-label="Menu">☰</button>
	<section id="menu" hidden><div class="card"><h2>Paused?</h2><p class="note"></p>
		<label>Sound <input type="range" id="vol" min="0" max="1" step="0.05"></label>
		<label>Picture <select id="res"><option value="1">Sharp</option><option value="0.75">Balanced</option><option value="0.5">Fast</option></select></label>
		<button data-a="resume" class="big">Back to the game</button><button data-a="skip" class="alt host">Skip this stage</button><button data-a="lobby" class="alt host">Back to the lobby</button><button data-a="leave" class="alt">Leave</button></div></section>
	<section id="over" hidden><div class="card"><h2>That's all</h2><p></p><button class="big" data-a="title">Back to the title</button></div></section>`;
	document.body.append( root );
	const $ = ( s ) => root.querySelector( s );
	root.addEventListener( 'click', ( e ) => { const a = e.target.closest( '[data-a]' ); if ( a && ! a.disabled ) on[ a.dataset.a ]?.( a.dataset.v, a ); } );

	const name = $( '#pname' ), code = $( '#code' );
	name.value = me.name ?? '';
	name.addEventListener( 'change', () => { me.name = name.value.trim(); save( 'name', me.name ); } );
	$( '.join' ).addEventListener( 'submit', ( e ) => { e.preventDefault(); on.join( code.value ); } );
	const swatches = () => COLORS.map( ( c ) => `<button data-a="color" data-v="${ c }" style="--c:${ c }" class="${ c === me.color ? 'on' : '' }" aria-label="ball colour ${ c }"></button>` ).join( '' );
	const drawSwatches = () => { $( '#title .swatches' ).innerHTML = swatches(); lobbyHtml = ''; };
	$( '#vol' ).value = saved( 'volume', 0.6 ); $( '#vol' ).addEventListener( 'input', ( e ) => on.volume( + e.target.value ) );
	$( '#res' ).value = String( saved( 'scale', 1 ) ); $( '#res' ).addEventListener( 'change', ( e ) => on.scale( + e.target.value ) );

	// ---- chat
	const log = $( '#chat .log' ), line = $( '#chat input' );
	const say = ( who, text, color = '#fff' ) => { const d = document.createElement( 'div' ); if ( who ) { const n = document.createElement( 'b' ); n.style.color = safe( color ); n.textContent = who + ' '; d.append( n ); } d.append( text ); log.append( d ); while ( log.children.length > 7 ) log.firstChild.remove(); setTimeout( () => d.classList.add( 'old' ), 9000 ); };
	line.addEventListener( 'keydown', ( e ) => { e.stopPropagation(); if ( e.key === 'Enter' ) { if ( line.value.trim() ) on.chat( line.value ); line.value = ''; } if ( e.key === 'Enter' || e.key === 'Escape' ) { line.hidden = true; line.blur(); } } );
	addEventListener( 'keydown', ( e ) => {

		if ( e.target.closest?.( 'input, textarea, select' ) ) return;
		if ( e.key === 'Enter' && on.online() && ! e.target.closest?.( 'button' ) ) { line.hidden = false; line.focus(); e.preventDefault(); }
		if ( e.key === 'Escape' && $( '#title' ).hidden && $( '#over' ).hidden ) ui.menu();

	} );

	const v = new THREE.Vector3(), tags = new Map();
	let lobbyHtml = '', resultsHtml = '', boardHtml = '', shout = '', titleOn = null;
	const people = ( G ) => { const s = G.net?.session; return s ? s.members.map( ( m ) => ( { id: m.id, name: m.name, color: safe( m.id === s.me ? me.color : G.net.others.get( m.id )?.color ), me: m.id === s.me, host: m.id === s.ownerId, away: m.id !== s.me && ! s.status.get( m.id )?.active } ) ) : [ { id: 'me', name: me.name || 'You', color: me.color, me: true, host: true, away: false } ]; };
	const isHost = ( G ) => ! G.net || G.net.session.isOwner;

	const ui = {
		say,
		toast( text ) { const d = document.createElement( 'div' ); d.textContent = text; $( '#toasts' ).append( d ); setTimeout( () => d.remove(), 3500 ); },
		status( text ) { $( '#title .status' ).textContent = text; },
		busy( b ) { for ( const x of root.querySelectorAll( '#title button' ) ) x.disabled = b; },
		set code( c ) { code.value = c; },
		menu( open = $( '#menu' ).hidden ) { $( '#menu' ).hidden = ! open; },
		over( why ) { $( '#over p' ).textContent = why; $( '#over' ).hidden = false; ui.menu( false ); },
		closeOver() { $( '#over' ).hidden = true; },
		redraw: drawSwatches,
		ask( who, yes, no ) { const d = document.createElement( 'div' ); d.innerHTML = '<span></span><button>Let in</button><button class="alt">No</button>'; d.firstChild.textContent = `${ who } wants to join`; const [ a, b ] = d.querySelectorAll( 'button' ); a.onclick = () => { yes(); d.remove(); }; b.onclick = () => { no(); d.remove(); }; $( '#asks' ).append( d ); },
		update( G ) {

			const h = G.hud, S = G.M.state, title = h.phase === 'title';
			if ( titleOn !== title ) { titleOn = title; $( '#title' ).hidden = ! title; $( '#menu-btn' ).hidden = title; $( '#chat' ).hidden = title; if ( title ) { log.innerHTML = ''; $( '#asks' ).innerHTML = ''; } }
			const list = people( G ), by = new Map( list.map( ( p ) => [ p.id, p ] ) ), host = isHost( G );
			root.classList.toggle( 'host', host );
			$( '#menu .note' ).textContent = G.net ? 'The others play on.' : 'The clock keeps going.';
			for ( const b of root.querySelectorAll( '#menu .host' ) ) b.hidden = ! host || S.phase === 'lobby' || ( b.dataset.a === 'skip' && S.phase !== 'play' );

			// ---- the lobby
			const lobby = $( '#lobby' ); lobby.hidden = h.phase !== 'lobby';
			if ( ! lobby.hidden ) {

				const s = G.net?.session, o = S.opts, dis = host ? '' : 'disabled';
				const html = `
				${ s ? `<div class="code"><small>Game code</small><b>${ esc( s.code ) }</b><button class="alt" data-a="copy">Copy invite link</button></div>` : '<h2>Solo</h2>' }
				${ s ? `<ul class="players">${ list.map( ( p ) => `<li style="--c:${ p.color }"><i></i><span>${ esc( p.name ) }${ p.me ? ' <em>you</em>' : '' }${ p.host ? ' <em>host</em>' : '' }${ p.away ? ' <em>away</em>' : '' }</span>${ s.isOwner && ! p.me ? `<button class="kick" data-a="kick" data-v="${ esc( p.id ) }" aria-label="Remove ${ esc( p.name ) }">✕</button>` : '' }</li>` ).join( '' ) }</ul><small class="count">${ list.length } of ${ MAX_PLAYERS } players</small>` : '' }
				<div class="swatches">${ swatches() }</div>
				<h3>Course</h3><div class="courses">${ COURSES.map( ( c, i ) => `<button data-a="course" data-v="${ i }" ${ dis } class="${ c.theme } ${ i === S.course ? 'on' : '' }"><b>${ c.name }</b><small>${ c.level } · ${ c.stages.length } stages</small></button>` ).join( '' ) }</div>
				${ s ? `<div class="row"><span>Balls bump each other</span><button role="switch" aria-checked="${ o.collide }" class="switch ${ o.collide ? 'on' : '' }" data-a="collide" ${ dis }><i></i></button></div>` : '' }
				<div class="row"><span>Time a stage</span><span class="seg">${ [ [ 0, 'Normal' ], [ 30, '30 s' ], [ 90, '90 s' ] ].map( ( [ t, l ] ) => `<button data-a="limit" data-v="${ t }" class="${ o.limit === t ? 'on' : '' }" ${ dis }>${ l }</button>` ).join( '' ) }</span></div>
				${ s?.isOwner ? `<div class="row"><span>Ask me before letting people in</span><button role="switch" aria-checked="${ ! s.autoAccept }" class="switch ${ s.autoAccept ? '' : 'on' }" data-a="auto"><i></i></button></div>` : '' }
				${ host ? '<button class="big" data-a="start">Start</button>' : '<p class="wait">Waiting for the host to start. Have a roll about!</p>' }
				<small class="keys">WASD or arrows to roll · Q E to look round${ s ? ' · Enter to chat' : '' }</small>`;
				if ( html !== lobbyHtml ) { lobbyHtml = html; lobby.innerHTML = html; }

			}

			// ---- in a stage
			const inStage = h.phase === 'ready' || h.phase === 'play' || h.phase === 'results';
			$( '#hud' ).hidden = ! inStage;
			const mine = S.players[ G.myId ];
			if ( inStage ) {

				const c = $( '#hud .clock' ), l = Math.ceil( h.left * 100 ) / 100, t = Math.floor( l );
				c.hidden = h.phase === 'results';
				if ( ! ( S.over && h.phase === 'play' ) ) { c.firstChild.textContent = String( t ).padStart( 2, '0' ); c.lastChild.textContent = '.' + String( Math.floor( ( l - t ) * 100 ) ).padStart( 2, '0' ); }
				c.classList.toggle( 'low', h.phase === 'play' && h.left < 10 && h.st !== 'in' );
				$( '#hud .stage' ).textContent = `${ COURSES[ S.course ].name } ${ S.idx + 1 } of ${ COURSES[ S.course ].stages.length }: ${ h.stage.name }`;
				$( '#hud .fruit' ).textContent = `🍌 ${ mine?.b ?? 0 }`;
				$( '#hud .speed' ).textContent = `${ Math.round( h.speed * 3.6 ) } km/h`;
				const rank = Object.entries( S.players ).filter( ( [ id ] ) => by.has( id ) ).sort( ( [ , a ], [ , b ] ) => b.s - a.s );
				const html = list.length < 2 ? '' : rank.map( ( [ id, p ] ) => `<li style="--c:${ by.get( id ).color }" class="${ id === G.myId ? 'me' : '' }"><i></i><span>${ esc( by.get( id ).name ) }</span><b>${ p.s }</b>${ p.done !== null ? '<em>in</em>' : '' }</li>` ).join( '' );
				if ( html !== boardHtml ) { boardHtml = html; $( '#hud .board' ).innerHTML = html; }

			}

			// ---- the big words
			let w = '', sub = '';
			if ( h.paused && ! title ) { w = 'Paused'; sub = 'Everyone is tabbed out'; }
			else if ( h.phase === 'ready' ) { w = h.t < 1.9 ? h.stage.name : 'Ready'; }
			else if ( h.phase === 'play' && h.t < 0.9 ) w = 'Go!';
			else if ( h.phase === 'play' && h.st === 'out' ) w = 'Fall out!';
			else if ( h.phase === 'play' && h.st === 'in' && h.stT < 2.6 ) { w = 'Goal!'; sub = mine?.done != null ? `${ secs( mine.done ) } s` : ''; }
			else if ( h.phase === 'play' && h.watch ) sub = `Watching ${ h.watch }`;
			else if ( h.phase === 'results' && h.t < 1.6 && mine?.done === null ) w = 'Time over!';
			const html2 = w || sub ? `<b>${ esc( w ) }</b><small>${ esc( sub ) }</small>` : '';
			if ( html2 !== shout ) { shout = html2; const e = $( '#shout' ); e.innerHTML = html2; e.className = ''; void e.offsetWidth; e.className = 'pop'; }

			// ---- results
			const res = $( '#results' ), fin = h.phase === 'final';
			res.hidden = ! ( fin || ( h.phase === 'results' && h.t > 1.6 ) );
			if ( ! res.hidden ) {

				const rows = Object.entries( S.players ).filter( ( [ id ] ) => by.has( id ) ).sort( ( [ , a ], [ , b ] ) => ( fin ? b.s - a.s : ( a.done ?? 1e9 ) - ( b.done ?? 1e9 ) || b.pts - a.pts ) );
				const html = `<div class="card"><h2>${ fin ? ( list.length > 1 ? `${ esc( by.get( rows[ 0 ]?.[ 0 ] )?.name ?? '' ) } wins!` : 'Course finished!' ) : esc( h.stage.name ) }</h2>
				<table><thead><tr><th></th><th>Player</th>${ fin ? '' : '<th>Time</th><th>🍌</th><th>Falls</th><th>Points</th>' }<th>Total</th></tr></thead><tbody>${ rows.map( ( [ id, p ], i ) => `<tr class="${ id === G.myId ? 'me' : '' }" style="--c:${ by.get( id ).color }"><td>${ nth( i + 1 ) }</td><td><i></i>${ esc( by.get( id ).name ) }</td>${ fin ? '' : `<td>${ p.done === null ? 'Not in' : secs( p.done ) + ' s' }</td><td>${ p.b }</td><td>${ p.f }</td><td>+${ p.pts }</td>` }<td><b>${ p.s }</b></td></tr>` ).join( '' ) }</tbody></table>
				${ fin ? ( host ? '<div class="go"><button class="big" data-a="again">Play again</button><button class="big alt" data-a="lobby">Back to the lobby</button></div>' : '<p>The host picks what\'s next.</p>' ) : `<p>${ S.idx + 1 < COURSES[ S.course ].stages.length ? `Next: ${ esc( COURSES[ S.course ].stages[ S.idx + 1 ].name ) }` : 'That was the last one' }, in ${ Math.max( 1, Math.ceil( RESULTS - h.t ) ) }</p>` }</div>`;
				if ( html !== resultsHtml ) { resultsHtml = html; res.innerHTML = html; }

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
				if ( e.textContent !== o.name ) e.textContent = o.name;
				e.style.borderColor = safe( o.color );
				e.style.transform = `translate(${ ( v.x * 0.5 + 0.5 ) * innerWidth }px, ${ ( 0.5 - v.y * 0.5 ) * innerHeight }px) translate(-50%, -100%)`;

			}

		}
	};
	void READY;
	$( '#menu-btn' ).addEventListener( 'click', () => ui.menu() );
	drawSwatches();
	return ui;

}
