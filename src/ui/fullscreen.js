// Full screen on a phone or a tablet: the browser's bars and the phone's own away. It takes a tap, so the buttons that start things do it, and the
// first touch of the picture; whoever leaves it (a swipe) isn't pulled back in by just playing on. An iPhone's Safari has none for a page: there it
// opens without bars from the Home Screen (index.html, manifest.webmanifest).
//   full.can     could it go full screen here?   full.home   an iPhone that isn't running it from there: worth a word
//   full.wanted = v   the player's own say, kept
const GO = 'solo, host, start, again, next, resume, fold'.split( ', ' ).map( ( a ) => `[data-a=${ a }]` ).join() + ',.join button';

export function createFullscreen( { canvas, isTouch, saved, save } ) {

	const el = document.documentElement, ask = el.requestFullscreen ?? el.webkitRequestFullscreen, leave = document.exitFullscreen ?? document.webkitExitFullscreen;
	const app = matchMedia( '(display-mode: standalone), (display-mode: fullscreen)' ).matches || navigator.standalone === true, on = () => !! ( document.fullscreenElement ?? document.webkitFullscreenElement );
	let wanted = saved( 'full', true ), left = false;
	const go = async () => { if ( on() || app || ! ask ) return; try { await ask.call( el, { navigationUI: 'hide' } ); } catch { /* (not let: it plays on as it is) */ } };
	const full = {
		can: !! ask && ! app,
		home: ! ask && ! app && /iPhone|iPod/.test( navigator.userAgent ),
		get on() { return on(); },
		get wanted() { return wanted; },
		set wanted( v ) { wanted = v; save( 'full', v ); if ( v ) go(); else if ( on() ) Promise.resolve( leave.call( document ) ).catch( () => {} ); }
	};
	for ( const e of [ 'fullscreenchange', 'webkitfullscreenchange' ] ) document.addEventListener( e, () => { if ( ! on() ) left = true; } );
	addEventListener( 'click', ( e ) => { if ( wanted && isTouch() && e.target.closest?.( GO ) ) go(); }, true );
	canvas.addEventListener( 'pointerup', ( e ) => { if ( wanted && ! left && e.pointerType === 'touch' ) go(); } );
	return full;

}
