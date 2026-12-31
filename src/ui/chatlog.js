// What was said, kept in this browser: a page reloaded, or a game left and joined again, has its chat back. One game's, the last.
const KEPT = 200, HOURS = 12;

export function createChatLog( { saved, save, now = Date.now } ) {

	let code = null, lines = [];
	return {
		KEPT,
		/** the chat of the game with this code → what's been said in it so far ( said: as whoever let me in has it; that goes before what was kept ) */
		open( c, said = null ) {

			const old = saved( 'chat' ); code = c;
			if ( said?.length ) { lines = said.slice( - KEPT ); save( 'chat', { code, at: now(), lines } ); return lines; }
			lines = old?.code === c && now() - old.at < HOURS * 3600e3 && Array.isArray( old.lines ) ? old.lines.filter( ( l ) => Array.isArray( l ) && l.length === 3 && l.every( ( q ) => typeof q === 'string' ) ).slice( - KEPT ) : [];
			return lines;

		},
		add( who, text, color ) { if ( ! code ) return; lines = [ ...lines, [ who, text, color ] ].slice( - KEPT ); save( 'chat', { code, at: now(), lines } ); }
	};

}
