// A phone held upright: the game lies on its side in it, so that it's always played wide, whether or not the phone turns its picture
// (nor asks anyone to turn it off a lock). It's the same page in a frame as wide as the screen is high, turned a quarter: in there every
// size, media query and touch is the wide picture's own. Held sideways, or locked so (fullscreen.js), the frame just fills the screen.
//   window.sideways.turned   is it turned just now? (tilt.js)
const frame = document.createElement( 'iframe' ), probe = document.createElement( 'div' ), SIDES = [ 'top', 'right', 'bottom', 'left' ];
const url = new URL( location.href ); url.searchParams.set( 'in', '1' );
frame.src = url.href; frame.title = document.title; frame.allow = 'fullscreen; microphone; accelerometer; gyroscope; magnetometer; clipboard-write; autoplay; gamepad; screen-wake-lock';
frame.style.cssText = 'position: fixed; left: 0; top: 0; border: 0; transform-origin: 0 0;';
// (how far the notch and the corners reach in: only the outer page is told)
probe.style.cssText = `position: fixed; visibility: hidden; pointer-events: none; ${ SIDES.map( ( s ) => `padding-${ s }: env(safe-area-inset-${ s })` ).join( ';' ) }`;
document.querySelector( '#load' )?.remove(); document.body.style.overflow = 'hidden'; document.body.append( probe, frame );

const state = window.sideways = { turned: false };
function fit() {

	const w = innerWidth, h = innerHeight, t = state.turned = h > w;
	frame.style.width = ( t ? h : w ) + 'px'; frame.style.height = ( t ? w : h ) + 'px';
	frame.style.transform = t ? `translateX(${ w }px) rotate(90deg)` : 'none';
	const css = getComputedStyle( probe ), inner = frame.contentDocument?.documentElement;
	// (turned, the picture's top is the phone's right, and its left the phone's top)
	if ( inner ) SIDES.forEach( ( s, i ) => inner.style.setProperty( `--safe-${ s }`, css.getPropertyValue( `padding-${ SIDES[ ( i + ( t ? 1 : 0 ) ) % 4 ] }` ) ) );

}
addEventListener( 'resize', fit ); screen.orientation?.addEventListener?.( 'change', fit ); frame.addEventListener( 'load', fit ); fit();
// (a keyboard may have pushed the page about)
frame.addEventListener( 'load', () => frame.contentWindow.addEventListener( 'focusout', () => setTimeout( () => scrollTo( 0, 0 ), 100 ) ) );
