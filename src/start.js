// The page's first step: on a phone the game goes in a frame that's always wider than high (ui/sideways.js); anywhere else, just the game.
// (?in: it's in that frame already, or a check that wants the game by itself)
const phone = matchMedia( '(hover: none) and (pointer: coarse)' ).matches && Math.min( screen.width, screen.height ) < 600;
if ( phone && self === top && ! new URLSearchParams( location.search ).has( 'in' ) ) import( './ui/sideways.js' ); else import( './main.js' );
