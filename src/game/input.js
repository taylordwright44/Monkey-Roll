// How the player tips the floor: { x (right), y (ahead) }, 0 … 1 long — keys, a gamepad's left stick, or a thumb dragged on
// a screen; and looking round: the mouse itself (the pointer's held while playing: a click takes it, Esc gives it back), the
// pad's right stick, Q / E, or a second thumb.
//   jumping (Space, the pad's A) and boosting (Shift, a click while the mouse is held, the pad's X or B): true in read() once a press
//   input.press( 'jump' | 'boost' )   the same, from a button on the screen
//   input.wanted = true while a click on the picture should take the mouse;  input.lock(), input.unlock()
//   input.onFree()   the player let the mouse go (Esc)
const REACH = 60, SEE = 0.0023; // px: a thumb's full tilt; rad a pixel of mouse

export function createInput( el ) {

	const keys = new Set(), asked = { jump: false, boost: false }, padWas = { jump: false, boost: false };
	const typing = ( e ) => e.target?.closest?.( 'input, textarea, select' );
	addEventListener( 'keydown', ( e ) => { if ( typing( e ) || e.ctrlKey || e.metaKey || e.altKey ) return; keys.add( e.code ); if ( e.code === 'Space' && e.target?.closest?.( 'button' ) ) return; if ( ! e.repeat ) { if ( e.code === 'Space' ) asked.jump = true; if ( /^Shift/.test( e.code ) ) asked.boost = true; } if ( /^(Arrow|Space|Tab)/.test( e.code ) ) e.preventDefault(); } );
	addEventListener( 'keyup', ( e ) => keys.delete( e.code ) );
	addEventListener( 'blur', () => keys.clear() );

	// ---- the mouse
	let turned = 0, tilted = 0, held = false, mine = false, freed = - 1e9, touched = false;
	const canLock = !! el.requestPointerLock && matchMedia( '(any-pointer: fine)' ).matches;
	const lock = async ( again = true ) => {

		if ( held || ! canLock || document.hidden ) return;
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

	// ---- thumbs: the first tips, another looks
	let stick = null, drag = null;
	const knob = document.createElement( 'div' ); knob.id = 'stick'; knob.innerHTML = '<i></i>'; knob.hidden = true; document.body.append( knob );
	el.addEventListener( 'pointerdown', ( e ) => {

		if ( e.pointerType === 'mouse' ) { if ( api.wanted && e.button === 0 ) lock(); return; }
		touched = true;
		if ( stick ) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
		stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
		knob.hidden = false; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.firstChild.style.transform = '';

	} );
	addEventListener( 'pointermove', ( e ) => {

		if ( drag?.id === e.pointerId ) { turned -= ( e.clientX - drag.x ) * 0.005; tilted += ( e.clientY - drag.y ) * 0.004; drag.x = e.clientX; drag.y = e.clientY; }
		if ( stick?.id !== e.pointerId ) return;
		let x = ( e.clientX - stick.x0 ) / REACH, y = - ( e.clientY - stick.y0 ) / REACH; const l = Math.hypot( x, y );
		if ( l > 1 ) { x /= l; y /= l; }
		stick.x = x; stick.y = y; knob.firstChild.style.transform = `translate(${ x * REACH }px, ${ - y * REACH }px)`;

	} );
	const up = ( e ) => { if ( drag?.id === e.pointerId ) drag = null; if ( stick?.id === e.pointerId ) { stick = null; knob.hidden = true; } };
	addEventListener( 'pointerup', up ); addEventListener( 'pointercancel', up );
	const dead = ( v ) => ( Math.abs( v ) < 0.14 ? 0 : v );

	const api = {
		keys, lock, wanted: false, speed: 1, onFree: null,
		get locked() { return held; },
		/** worth telling them to click? */
		get offer() { return canLock && ! held && ! touched; },
		/** just let go by Esc (the same press may arrive as a key too) */
		get justFreed() { return performance.now() - freed < 250; },
		unlock() { if ( document.pointerLockElement ) { mine = true; document.exitPointerLock(); } },
		press( k ) { asked[ k ] = true; touched ||= matchMedia( '(pointer: coarse)' ).matches; },
		read( dt ) {

			const k = ( ...c ) => ( c.some( ( q ) => keys.has( q ) ) ? 1 : 0 );
			let x = k( 'KeyD', 'ArrowRight' ) - k( 'KeyA', 'ArrowLeft' ), y = k( 'KeyW', 'ArrowUp' ) - k( 'KeyS', 'ArrowDown' ), turn = ( k( 'KeyQ' ) - k( 'KeyE' ) ) * 2.2 * dt + turned, tilt = tilted;
			turned = tilted = 0;
			if ( stick ) { x += stick.x; y += stick.y; }
			for ( const p of navigator.getGamepads?.() ?? [] ) if ( p?.connected && p.axes.length > 1 ) { x += dead( p.axes[ 0 ] ); y -= dead( p.axes[ 1 ] ); turn -= dead( p.axes[ 2 ] ?? 0 ) * 2.6 * dt; tilt += dead( p.axes[ 3 ] ?? 0 ) * 1.6 * dt; const now = { jump: !! p.buttons[ 0 ]?.pressed, boost: !! ( p.buttons[ 1 ]?.pressed || p.buttons[ 2 ]?.pressed ) }; for ( const q in now ) { if ( now[ q ] && ! padWas[ q ] ) asked[ q ] = true; padWas[ q ] = now[ q ]; } }
			const l = Math.max( 1, Math.hypot( x, y ) );
			const { jump, boost } = asked; asked.jump = asked.boost = false;
			return { x: x / l, y: y / l, turn, tilt, jump, boost };

		}
	};
	return api;

}
