// How the player tips the floor: { x (right), y (ahead) }, 0 … 1 long — keys, a gamepad's left stick, or the left of
// two sticks on a phone's screen; and looking round: the mouse itself (the pointer's held while playing: a click takes it, Esc gives it back), the
// pad's right stick, Q / E, or the phone's right stick.
//   jumping (Space, the pad's A) and boosting (Shift, a click while the mouse is held, the pad's X or B): true in read() once a press
//   input.press( 'jump' | 'boost' )   the same, from a button on the screen
//   input.touch   played with thumbs?   input.sticks = true while the two sticks should be there (if it is)
//   input.wanted = true while a click on the picture should take the mouse;  input.lock(), input.unlock()
//   input.gyro   turning, and rolling, by tipping the phone (tilt.js)
//   input.pad     the gamepad: its buttons are the player's to change (pad.js)
//   input.using   what it's played with just now: 'keys' (and the mouse), 'pad', 'touch' (the sticks) or 'tilt'
//   input.bare = true   no sticks on the screen for what tilting does
//   read().steer   how hard the phone's tipped to a side (it's in .turn already)
//   read().pick   while watching others: a left click (or a tap on the right half) is one on, a right click (the left half) one back
//   input.onFree()   the player let the mouse go (Esc)
import { createTilt } from './tilt.js';
import { TURN } from './steer.js';
import { createPad } from './pad.js';
import { saved, save } from './name.js';

const BUTTONS = { jump: [ 'Jump', [ 'b0' ] ], boost: [ 'Boost', [ 'b1', 'b2' ] ], reset: [ 'Start over', [ 'b8' ] ], talk: [ 'Hold to talk', [ 'b6' ] ] };
const PAST = [ '{"jump":["b0"],"boost":["b1","b2"],"reset":["b8"],"talk":[]}' ];

const REACH = 60, SEE = 0.0023; // px: a thumb's full tilt; rad a pixel of mouse

export function createInput( el ) {

	const keys = new Set(), asked = { jump: false, boost: false }, gyro = createTilt(), padWas = { jump: false, boost: false };
	const pad = createPad( { actions: BUTTONS, saved, save, past: PAST } );
	const typing = ( e ) => e.target?.closest?.( 'input, textarea, select' );
	addEventListener( 'keydown', ( e ) => { if ( typing( e ) || e.ctrlKey || e.metaKey || e.altKey ) return; keys.add( e.code ); if ( e.code === 'Space' && e.target?.closest?.( 'button' ) ) return; if ( ! e.repeat ) { if ( e.code === 'Space' ) asked.jump = true; if ( /^Shift/.test( e.code ) ) asked.boost = true; } if ( /^(Arrow|Space|Tab)/.test( e.code ) ) e.preventDefault(); } );
	addEventListener( 'keyup', ( e ) => keys.delete( e.code ) );
	addEventListener( 'blur', () => keys.clear() );

	// ---- the mouse
	let picked = 0, turned = 0, tilted = 0, held = false, mine = false, freed = - 1e9;
	const canLock = !! el.requestPointerLock && matchMedia( '(any-pointer: fine)' ).matches;
	const lock = async ( again = true ) => {

		if ( held || ! canLock || document.hidden || pad.using ) return;
		// (Chrome won't take it back for about a second after Esc: once more, then)
		try { await el.requestPointerLock(); } catch { if ( again ) setTimeout( () => { if ( api.wanted ) lock( false ); }, 1300 ); }

	};
	document.addEventListener( 'pointerlockchange', () => {

		const was = held; held = document.pointerLockElement === el;
		if ( held && ! api.wanted ) { api.unlock(); return; }
		if ( was && ! held ) { freed = performance.now(); if ( ! mine ) api.onFree?.(); }
		mine = false;

	} );
	addEventListener( 'mousedown', ( e ) => { if ( held && e.button === 0 ) asked.boost = true; } );
	addEventListener( 'mousemove', ( e ) => {

		if ( ! held || Math.abs( e.movementX ) > 400 || Math.abs( e.movementY ) > 400 ) return; // (a jump some browsers make up)
		turned -= e.movementX * SEE * api.speed; tilted += e.movementY * SEE * api.speed;

	} );

	// ---- thumbs, on a phone or a tablet: two sticks, the left one tips, the right one looks. Each waits in its corner, and comes to
	// wherever a thumb lands on its half of the picture
	const phone = matchMedia( '(hover: none) and (pointer: coarse)' ), pads = {};
	let touched = false, shown = false;
	for ( const side of [ 'left', 'right' ] ) {

		const k = document.createElement( 'div' ); k.className = `stick ${ side }`; k.innerHTML = '<i></i>'; k.hidden = true; document.body.append( k );
		pads[ side ] = { k, id: null, x0: 0, y0: 0, x: 0, y: 0 };

	}
	const letGo = ( s ) => { s.id = null; s.x = s.y = 0; s.k.classList.remove( 'on' ); s.k.style.left = s.k.style.top = s.k.firstChild.style.transform = ''; };
	const tap = { id: null, t: 0, x: 0, y: 0 };
	el.addEventListener( 'pointerdown', ( e ) => {

		if ( e.pointerType === 'mouse' ) { touched = false; picked += e.button === 0 ? 1 : e.button === 2 ? - 1 : 0; if ( api.wanted && e.button === 0 ) lock(); return; }
		touched = true; Object.assign( tap, { id: e.pointerId, t: e.timeStamp, x: e.clientX, y: e.clientY } );
		const s = pads[ e.clientX < innerWidth / 2 ? 'left' : 'right' ];
		if ( ! shown || s.k.hidden || s.id !== null ) return;
		// (not so near an edge that the thumb runs out of glass)
		s.id = e.pointerId; s.x0 = Math.max( REACH, Math.min( innerWidth - REACH, e.clientX ) ); s.y0 = Math.max( REACH, Math.min( innerHeight - REACH, e.clientY ) );
		s.k.classList.add( 'on' ); s.k.style.left = s.x0 + 'px'; s.k.style.top = s.y0 + 'px'; moved( s, e );

	} );
	const moved = ( s, e ) => {

		let x = ( e.clientX - s.x0 ) / REACH, y = - ( e.clientY - s.y0 ) / REACH; const l = Math.hypot( x, y );
		if ( l > 1 ) { x /= l; y /= l; }
		s.x = x; s.y = y; s.k.firstChild.style.transform = `translate(${ x * REACH * 0.7 }px, ${ - y * REACH * 0.7 }px)`;

	};
	addEventListener( 'pointermove', ( e ) => { for ( const s of Object.values( pads ) ) if ( s.id === e.pointerId ) moved( s, e ); } );
	const up = ( e ) => { for ( const s of Object.values( pads ) ) if ( s.id === e.pointerId ) letGo( s ); };
	addEventListener( 'pointerup', ( e ) => { if ( tap.id === e.pointerId && e.timeStamp - tap.t < 300 && Math.hypot( e.clientX - tap.x, e.clientY - tap.y ) < 14 ) picked += e.clientX < innerWidth / 2 ? - 1 : 1; if ( tap.id === e.pointerId ) tap.id = null; up( e ); } ); addEventListener( 'pointercancel', up ); addEventListener( 'blur', () => Object.values( pads ).forEach( letGo ) );
	el.addEventListener( 'contextmenu', ( e ) => { e.preventDefault(); } ); // (a thumb held still; a right click)
	const dead = ( v ) => ( Math.abs( v ) < 0.14 ? 0 : v );

	const api = {
		keys, lock, gyro, bare: false, wanted: false, speed: 1, onFree: null,
		pad, get locked() { return held; },
		get using() { return pad.using ? 'pad' : ! api.touch ? 'keys' : gyro.state === 'on' ? 'tilt' : 'touch'; },
		/** worth telling them to click? */
		get offer() { return canLock && ! held && ! api.touch && ! pad.using; },
		get touch() { return phone.matches || touched; },
		set sticks( v ) {

			v &&= api.touch; shown = v;
			// (put away, only while tilting really does what the stick would)
			const bare = api.bare && gyro.state === 'on';
			for ( const [ side, s ] of Object.entries( pads ) ) { const h = ! v || bare && ( side === 'right' || gyro.rolls ); if ( h !== s.k.hidden ) { letGo( s ); s.k.hidden = h; } }

		},
		/** put away for tilting: 'left', 'right' (what else could go there: jump and boost) */
		away( side ) { return shown && pads[ side ].k.hidden; },
		/** just let go by Esc (the same press may arrive as a key too) */
		get justFreed() { return performance.now() - freed < 250; },
		unlock() { if ( document.pointerLockElement ) { mine = true; document.exitPointerLock(); } },
		press( k ) { asked[ k ] = true; },
		read( dt ) {

			const k = ( ...c ) => ( c.some( ( q ) => keys.has( q ) ) ? 1 : 0 );
			let x = k( 'KeyD', 'ArrowRight' ) - k( 'KeyA', 'ArrowLeft' ), y = k( 'KeyW', 'ArrowUp' ) - k( 'KeyS', 'ArrowDown' ), turn = ( k( 'KeyQ' ) - k( 'KeyE' ) ) * 2.2 * dt + turned, tilt = tilted;
			turned = tilted = 0;
			x += dead( pads.left.x ); y += dead( pads.left.y );
			const lx = dead( pads.right.x ), ly = dead( pads.right.y ); // (gently near the middle)
			turn -= lx * Math.abs( lx ) ** 0.6 * 2.9 * dt * api.speed; tilt -= ly * Math.abs( ly ) ** 0.6 * 1.5 * dt * api.speed;
			if ( shown ) { turn -= gyro.turn * TURN * dt; y += gyro.roll; }
			{ x += dead( pad.axis( 0 ) ); y -= dead( pad.axis( 1 ) ); turn -= dead( pad.axis( 2 ) ) * 2.6 * dt; tilt += dead( pad.axis( 3 ) ) * 1.6 * dt; const now = { jump: pad.down( 'jump' ), boost: pad.down( 'boost' ) }; for ( const q in now ) { if ( now[ q ] && ! padWas[ q ] ) { asked[ q ] = true; picked += q === 'jump' ? 1 : - 1; } padWas[ q ] = now[ q ]; } } // (watching: they're the next one, and the one before)
			const l = Math.max( 1, Math.hypot( x, y ) );
			const { jump, boost } = asked; asked.jump = asked.boost = false; const pick = picked; picked = 0;
			return { x: x / l, y: y / l, turn, tilt, jump, boost, pick, steer: shown ? Math.max( - 1, Math.min( 1, gyro.turn ) ) : 0 };

		}
	};
	return api;

}
