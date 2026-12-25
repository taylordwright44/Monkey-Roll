// Turning by the phone itself, held like a steering wheel (or flat): its right edge dipped turns right, for as long as it is.
//   const t = createTilt();   t.start( tapped ) (tapped: from a tap; an iPhone only lets us ask then), t.stop();   t.turn   − 1 (left) … 1 (right)
//   t.state   'off' | 'asking' | 'on' | 'denied' | 'none' (no such sensor, or not on https)
const DEG = Math.PI / 180, DEAD = 3 * DEG, FULL = 30 * DEG;

/** how far the picture's right edge is dipped (rad), from the sensor's angles and how the picture's turned on the phone (degrees) */
export function lean( beta, gamma, angle = 0 ) {

	const b = beta * DEG, g = gamma * DEG, a = angle * DEG; // (which way is up, along the phone's own right and top)
	return Math.asin( Math.max( - 1, Math.min( 1, Math.sin( b ) * Math.sin( a ) + Math.cos( b ) * Math.sin( g ) * Math.cos( a ) ) ) );

}
/** …and how hard that turns: not at all when nearly level, gently at first */
export const turnOf = ( l ) => Math.sign( l ) * Math.min( 1, Math.max( 0, Math.abs( l ) - DEAD ) / ( FULL - DEAD ) ) ** 1.3;

export function createTilt() {

	let state = 'off', turn = 0, run = 0;
	const heard = ( e ) => {

		if ( ! Number.isFinite( e.beta ) || ! Number.isFinite( e.gamma ) ) return;
		if ( state === 'asking' || state === 'none' ) state = 'on';
		turn = turnOf( lean( e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0 ) );

	};
	const stop = () => { run ++; state = 'off'; turn = 0; removeEventListener( 'deviceorientation', heard ); };
	const start = async ( tapped ) => {

		stop(); const me = run; state = 'asking';
		const D = globalThis.DeviceOrientationEvent; if ( ! D ) { state = 'none'; return; }
		if ( D.requestPermission ) {

			if ( ! tapped ) { addEventListener( 'click', () => { if ( me === run ) start( true ); }, { once: true } ); return; } // (it only lets us ask from a tap)
			let r; try { r = await D.requestPermission(); } catch { r = 'denied'; }
			if ( me !== run ) return;
			if ( r !== 'granted' ) { state = 'denied'; return; }

		}
		addEventListener( 'deviceorientation', heard );
		setTimeout( () => { if ( me === run && state === 'asking' ) state = 'none'; }, 2000 );

	};
	return { get state() { return state; }, get turn() { return state === 'on' ? turn : 0; }, start, stop };

}
