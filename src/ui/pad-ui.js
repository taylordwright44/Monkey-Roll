// The menus by gamepad: the D-pad or the left stick goes from button to button, the lower button presses, the right one goes back, Start opens
// the menu; and the panel where each button's job is set. Works on what's on the page: anything with a button in it.
//
//   const pads = createPadUI( { root, pad, screens: [ [ '#menu', '.big' ], … ], shared, on } )
//      screens: the one on top first; and what's picked in it to begin with      shared: a screen where the stick is the game's, the D-pad the panel's
//      switches: [ name, () → on?, ( v ) => set it ], in the panel
//      on: menu( open ), reset(), talk( v )
//   pads.tick( now )     every picture, after pad.poll()        pads.open = true | false     the panel
import { MENU, SLOTS } from '../game/pad.js';
const FIRST = 380, AGAIN = 110, UP = 12, PRESS = 0, BACK = 1, NAV = [ 'b0', 'b1', 'b12', 'b13', 'b14', 'b15' ]; // (ms: held, it goes on)
const DIRS = [ [ 0, - 1 ], [ 0, 1 ], [ - 1, 0 ], [ 1, 0 ] ];

export function createPadUI( { root, pad, screens, shared = null, switches = [], on } ) {

	const el = document.createElement( 'section' ); el.id = 'pads'; el.hidden = true; root.append( el );
	let drawn = '', ask = null, held = - 1, since = 0, steps = 0, talking = false, away = false, mine = false, was = false, down = new Set();
	const kept = new Map(), all = [ [ '#pads', '[data-pad=bind]' ], ...screens ], esc = ( s ) => String( s ).replace( /[&<>"']/g, ( c ) => `&#${ c.charCodeAt( 0 ) };` );
	const draw = () => {

		const html = `<div class="card"><h2>Controller</h2><p>${ ask ? `Press a button for it, or ${ esc( pad.label( 'b' + MENU ) ) } to leave it as it is.` : ! pad.on ? 'No controller found. Plug one in and press a button on it.' : 'Pick a box, then press the button you want. The same button again clears it.' }</p>
			<ul>${ pad.names.map( ( a ) => `<li><span>${ esc( pad.actions[ a ][ 0 ] ) }</span>${ Array.from( { length: SLOTS }, ( _, i ) => { const c = pad.binds[ a ][ i ], now = ask && ask.a === a && ask.i === i; return `<button data-pad="bind" data-v="${ a },${ i }" class="${ now ? 'ask' : c ? '' : 'none' }" aria-label="${ esc( pad.actions[ a ][ 0 ] ) }: ${ c ? esc( pad.label( c ) ) : 'nothing' }. Change it">${ now ? 'Press…' : c ? esc( pad.label( c ) ) : '+' }</button>`; } ).join( '' ) }</li>` ).join( '' ) }</ul>
			<label>Rumble <input type="range" id="rumble" min="0" max="1" step="0.1" aria-label="Rumble"></label>${ pad.on && ! pad.rumbles ? '<p class="note">This browser or controller can\'t rumble. Chrome and Edge can, with most controllers.</p>' : '' }
			${ switches.map( ( [ n, get ], i ) => `<div class="row"><span>${ esc( n ) }</span><button role="switch" class="switch ${ get() ? 'on' : '' }" aria-checked="${ get() }" aria-label="${ esc( n ) }" data-pad="flip" data-v="${ i }"><i></i></button></div>` ).join( '' ) }
			<button class="alt" data-pad="usual">Reset the buttons</button><button class="big" data-pad="done">Done</button></div>`;
		if ( html !== drawn ) { const y = el.firstChild?.scrollTop ?? 0; drawn = html; el.innerHTML = html; el.firstChild.scrollTop = y; el.querySelector( '#rumble' ).value = pad.strength; }

	};
	const open = ( v ) => { ask = null; el.hidden = ! v; if ( v ) draw(); };
	root.addEventListener( 'click', ( e ) => { const b = e.target.closest( '[data-pad]' ); if ( ! b ) return; const k = b.dataset.pad; if ( k === 'open' ) open( true ); if ( k === 'done' ) open( false ); if ( k === 'flip' ) { const q = switches[ + b.dataset.v ]; q[ 2 ]( ! q[ 1 ]() ); } if ( k === 'usual' ) { ask = null; pad.usual(); } if ( k === 'bind' ) { const [ a, i ] = b.dataset.v.split( ',' ); ask = { a, i: + i, armed: false }; } if ( ! el.hidden ) draw(); } );
	el.addEventListener( 'input', ( e ) => { if ( e.target.id === 'rumble' ) { pad.strength = + e.target.value; pad.trying = true; pad.hit( 0.8 ); setTimeout( () => { pad.trying = false; }, 450 ); } } );
	addEventListener( 'keydown', ( e ) => { if ( e.key === 'Escape' && ! el.hidden ) { if ( ask ) { ask = null; draw(); } else open( false ); e.stopImmediatePropagation(); } }, true );
	for ( const e of [ 'keydown', 'pointerdown' ] ) addEventListener( e, () => { if ( pad.using && root.contains( document.activeElement ) && document.activeElement.matches( 'button' ) ) document.activeElement.blur(); pad.using = false; }, true );

	// ---- from one to the next
	const key = ( e ) => ( e.id ? '#' + e.id : `${ e.dataset.a ?? '' }|${ e.dataset.pad ?? '' }|${ e.dataset.v ?? '' }|${ e.dataset.g ?? '' }` );
	const those = ( s ) => [ ...root.querySelectorAll( `${ s } button, ${ s } select, ${ s } input[type=range]${ s === '#title' || s === '#lobby' ? ', #menu-btn' : '' }${ s === '#pads' || s === '#menu' ? '' : ', #asks button' }` ) ].filter( ( e ) => ! e.disabled && e.getClientRects().length );
	const show = ( e ) => { for ( let p = e.parentElement; p && p !== root; p = p.parentElement ) if ( p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test( getComputedStyle( p ).overflowY ) ) { const a = e.getBoundingClientRect(), b = p.getBoundingClientRect(); if ( a.top < b.top + 50 || a.bottom > b.bottom - 90 ) p.scrollTop += a.top + a.height / 2 - b.top - b.height / 2; return; } };
	const go = ( s, e, seen = true ) => { if ( ! e ) return; e.focus( { preventScroll: true } ); kept.set( s, key( e ) ); if ( seen ) show( e ); };
	const set = ( e, v ) => { if ( e.value === String( v ) ) return; e.value = v; for ( const t of [ 'input', 'change' ] ) e.dispatchEvent( new Event( t, { bubbles: true } ) ); };
	const choose = ( e, by, round ) => { const n = e.options.length, i = e.selectedIndex + by; if ( round || ( i >= 0 && i < n ) ) set( e, e.options[ ( i + n ) % n ].value ); };
	const move = ( s, l, d ) => {

		const e = document.activeElement, [ x, y ] = DIRS[ d ];
		if ( x && e.type === 'range' ) { const by = Math.max( + e.step, ( e.max - e.min ) / 10 ); set( e, Math.max( + e.min, Math.min( + e.max, Math.round( ( + e.value + by * x ) / e.step ) * e.step ) ).toFixed( 3 ) ); return; }
		if ( x && e.tagName === 'SELECT' ) { choose( e, x, false ); return; }
		root.classList.add( 'plain' ); // (what sticks to the bottom of its panel: where it really is, below the rest)
		const R = l.map( ( q ) => q.getBoundingClientRect() ), a = e.getBoundingClientRect(), gap = ( p0, p1, q0, q1 ) => Math.max( 0, q0 - p1, p0 - q1 ), mid = ( r, i ) => ( i ? r.top + r.height / 2 : r.left + r.width / 2 ); let best = null, least = Infinity;
		R.forEach( ( r, i ) => {

			if ( l[ i ] === e ) return; const on = ( x ? mid( r, 0 ) - mid( a, 0 ) : mid( r, 1 ) - mid( a, 1 ) ) * ( x || y ); if ( on < 5 ) return;
			const along = x ? gap( a.left, a.right, r.left, r.right ) : gap( a.top, a.bottom, r.top, r.bottom ), over = x ? gap( a.top, a.bottom, r.top, r.bottom ) : gap( a.left, a.right, r.left, r.right ); if ( x && over > 20 && over > along ) return;
			const c = ( x ? along + over * 3 : along * 3 + over ) + Math.abs( x ? mid( r, 1 ) - mid( a, 1 ) : mid( r, 0 ) - mid( a, 0 ) ) * 0.12 + on * 0.05; if ( c < least ) { least = c; best = l[ i ]; }

		} );
		root.classList.remove( 'plain' ); go( s, best );

	};
	const hit = ( i ) => pad.held( i ) && ! down.has( i );
	const back = ( s ) => { const c = ( q ) => root.querySelector( q )?.click(); if ( s === '#pads' ) open( false ); else if ( s === '#menu' ) c( '#menu [data-a=resume]' ); else if ( s === '#finder' ) c( '#finder [data-a=nofind]' ); else if ( s === '#garage' ) c( '#garage [data-a=garage]' ); else if ( s === '#lobby' ) on.menu( true ); };
	const start = ( s ) => { if ( [ '#pads', '#menu', '#finder', '#garage' ].includes( s ) ) back( s ); else if ( s === '#lobby' && root.querySelector( '#lobby [data-a=start]' ) ) root.querySelector( '#lobby [data-a=start]' ).click(); else if ( s !== '#over' ) on.menu( true ); };
	const top = () => all.find( ( [ s ] ) => { const e = root.querySelector( s ); return e && ! e.hidden; } );

	const api = {
		get open() { return ! el.hidden; }, set open( v ) { open( v ); },
		tick( now ) {

			document.body.classList.toggle( 'pad', pad.using ); if ( ! pad.using ) mine = false; if ( ! el.hidden ) draw();
			for ( const [ s ] of all ) if ( root.querySelector( s )?.hidden ) kept.delete( s );
			const speak = pad.names.includes( 'talk' ) && pad.still( 'talk', top() ? NAV : [] ) && ! ask; if ( speak !== talking ) { talking = speak; on.talk( speak ); }
			const [ s, first ] = top() ?? []; if ( s !== shared ) away = false;
			if ( ask ) { // ---- waiting for a button (once the press that asked is over)

				pad.busy = true; const c = pad.any; if ( ! ask.armed ) ask.armed = ! c; else if ( c ) { if ( c !== 'menu' ) pad.assign( ask.a, ask.i, c ); ask = null; draw(); }
				pad.eat(); note(); return;

			}
			const stick = Math.hypot( pad.stick( 0 ), pad.stick( 1 ) ) > 0.6 ? Math.abs( pad.stick( 0 ) ) > Math.abs( pad.stick( 1 ) ) ? pad.stick( 0 ) < 0 ? 2 : 3 : pad.stick( 1 ) < 0 ? 0 : 1 : - 1, cross = [ 0, 1, 2, 3 ].find( ( i ) => pad.held( UP + i ) ) ?? - 1;
			const l = s ? those( s ) : []; let dir = cross;
			if ( s && s === shared ) { if ( stick >= 0 && pad.using && ! away ) { away = true; document.activeElement?.blur(); } else if ( cross >= 0 && away ) { away = false; held = cross; since = now + FIRST; } } else if ( dir < 0 ) dir = stick;
			pad.busy = l.length > 0 && ! away;
			if ( hit( MENU ) ) { start( s ); pad.eat(); note(); return; }
			if ( ! pad.busy ) { if ( ! s && pad.names.includes( 'reset' ) ) { const r = pad.down( 'reset' ); if ( r && ! was ) on.reset(); was = r; } held = - 1; note(); return; }
			if ( pad.using && ! mine ) { mine = true; const e = l.includes( document.activeElement ) ? null : l.find( ( q ) => q.matches( first ) ) ?? l[ 0 ]; go( s, e ); held = dir; since = now + FIRST; pad.eat(); note(); return; } // (the first press only shows where they are)
			if ( pad.using ) {

				if ( ! l.includes( document.activeElement ) ) { const k = kept.get( s ); go( s, ( k && l.find( ( e ) => key( e ) === k ) ) ?? ( k ? null : l.find( ( e ) => e.matches( first ) ) ) ?? l[ 0 ], ! k ); }
				if ( dir !== held ) { held = dir; since = now + FIRST; steps = 0; if ( dir >= 0 ) move( s, l, dir ); } else if ( dir >= 0 && now > since ) { since = now + AGAIN; steps ++; move( s, l, dir ); }
				if ( hit( PRESS ) ) { const e = document.activeElement; if ( e.tagName === 'SELECT' ) choose( e, 1, true ); else if ( e.type !== 'range' ) e.click(); }
				else if ( hit( BACK ) ) back( s );

			}
			pad.eat(); note();

		}
	};
	const note = () => { down = new Set( Array.from( { length: 17 }, ( _, i ) => i ).filter( ( i ) => pad.held( i ) ) ); };
	return api;

}
