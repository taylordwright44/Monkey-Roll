// How the player tips the floor: { x (right), y (ahead) }, 0 … 1 long — keys, a gamepad, or a thumb dragged on a screen;
// and turning the view: Q / E, the pad's right stick, or dragging the mouse.
export function createInput( el ) {

	const keys = new Set(), typing = ( e ) => e.target?.closest?.( 'input, textarea, select' );
	addEventListener( 'keydown', ( e ) => { if ( typing( e ) || e.ctrlKey || e.metaKey || e.altKey ) return; keys.add( e.code ); if ( /^(Arrow|Space|Tab)/.test( e.code ) ) e.preventDefault(); } );
	addEventListener( 'keyup', ( e ) => keys.delete( e.code ) );
	addEventListener( 'blur', () => keys.clear() );
	let stick = null, drag = null, turned = 0;
	const knob = document.createElement( 'div' ); knob.id = 'stick'; knob.innerHTML = '<i></i>'; knob.hidden = true; document.body.append( knob );
	const REACH = 60;
	el.addEventListener( 'pointerdown', ( e ) => {

		if ( e.pointerType === 'mouse' ) { drag = { id: e.pointerId, x: e.clientX }; return; }
		if ( stick ) { drag = { id: e.pointerId, x: e.clientX }; return; }
		stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
		knob.hidden = false; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.firstChild.style.transform = '';

	} );
	addEventListener( 'pointermove', ( e ) => {

		if ( drag?.id === e.pointerId ) { turned -= ( e.clientX - drag.x ) * 0.005; drag.x = e.clientX; }
		if ( stick?.id !== e.pointerId ) return;
		let x = ( e.clientX - stick.x0 ) / REACH, y = - ( e.clientY - stick.y0 ) / REACH; const l = Math.hypot( x, y );
		if ( l > 1 ) { x /= l; y /= l; }
		stick.x = x; stick.y = y; knob.firstChild.style.transform = `translate(${ x * REACH }px, ${ - y * REACH }px)`;

	} );
	const up = ( e ) => { if ( drag?.id === e.pointerId ) drag = null; if ( stick?.id === e.pointerId ) { stick = null; knob.hidden = true; } };
	addEventListener( 'pointerup', up ); addEventListener( 'pointercancel', up );
	const dead = ( v ) => ( Math.abs( v ) < 0.14 ? 0 : v );
	return {
		keys,
		read( dt ) {

			const k = ( ...c ) => ( c.some( ( q ) => keys.has( q ) ) ? 1 : 0 );
			let x = k( 'KeyD', 'ArrowRight' ) - k( 'KeyA', 'ArrowLeft' ), y = k( 'KeyW', 'ArrowUp' ) - k( 'KeyS', 'ArrowDown' ), turn = ( k( 'KeyQ' ) - k( 'KeyE' ) ) * 2.2 * dt + turned;
			turned = 0;
			if ( stick ) { x += stick.x; y += stick.y; }
			for ( const p of navigator.getGamepads?.() ?? [] ) if ( p?.connected && p.axes.length > 1 ) { x += dead( p.axes[ 0 ] ); y -= dead( p.axes[ 1 ] ); turn -= dead( p.axes[ 2 ] ?? 0 ) * 2.2 * dt; }
			const l = Math.hypot( x, y );
			return l > 1 ? { x: x / l, y: y / l, turn } : { x, y, turn };

		}
	};

}
