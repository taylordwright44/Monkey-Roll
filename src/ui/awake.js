// The phone's screen kept on while playing: tilting it isn't touching it, and it would dim and lock.
//   const awake = createAwake();   awake.on = playing (every frame, if you like);   awake.held   is it kept on just now?
import { outerPage } from './outer.js';

export function createAwake( nav = ( outerPage() ?? window ).navigator, doc = document, listen = addEventListener ) {

	let want = false, lock = null, busy = false;
	const take = async () => {

		if ( ! want || lock || busy || ! nav.wakeLock || doc.hidden ) return;
		busy = true;
		try { const l = await nav.wakeLock.request( 'screen' ); l.addEventListener( 'release', () => { if ( lock === l ) lock = null; } ); if ( want ) lock = l; else l.release(); } catch { /* (not now: a low battery, or it wants a tap first) */ }
		busy = false;

	};
	// (it's let go whenever the page is hidden; and some only give it at a tap)
	doc.addEventListener( 'visibilitychange', take ); listen( 'click', take ); listen( 'pointerup', take );
	return { get held() { return !! lock; }, set on( v ) { if ( v === want ) return; want = v; if ( v ) take(); else { lock?.release(); lock = null; } } };

}
