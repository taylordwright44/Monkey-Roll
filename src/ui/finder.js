// The list of open games: search, join, or a quick one. words: { quick: 'Quick race', busy: 'Racing' }; on: quick, joinGame( code ), find( open )
import { search } from '../net/lobbies.js';

export function createFinderPanel( { root, words, on } ) {

	const el = document.createElement( 'section' ); el.id = 'finder'; el.hidden = true;
	el.innerHTML = `<div class="card"><h2>Find a game</h2><input type="search" maxlength="40" placeholder="Search open games" autocomplete="off" spellcheck="false" aria-label="Search open games"><ul></ul><p role="status"></p>
		<div class="go"><button class="big" data-a="quick">${ words.quick }</button><button class="big alt" data-a="nofind">Back</button></div></div>`;
	root.append( el );
	const box = el.querySelector( 'input' ), list = el.querySelector( 'ul' ), note = el.querySelector( 'p' ); let found, drawn = '';
	const put = ( tag, cls, text ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; e.textContent = text; return e; }; // (strangers' words: never as HTML)
	const draw = () => {

		const all = found?.games ?? [], few = search( all, box.value ), key = JSON.stringify( [ few, box.value, found?.others, found === null ] ); if ( key === drawn ) return; drawn = key;
		const had = document.activeElement?.closest?.( '#finder li' ) ? document.activeElement.dataset.v : null;
		list.replaceChildren( ...few.map( ( g ) => {

			const li = document.createElement( 'li' ), what = document.createElement( 'div' ), go = put( 'button', '', g.ask ? 'Ask to join' : 'Join' ); go.dataset.a = 'joinGame'; go.dataset.v = g.code; go.ariaLabel = `${ go.textContent } ${ g.name }`;
			what.append( put( 'b', '', g.name ), put( 'small', '', [ g.where, g.how ].filter( Boolean ).join( ' · ' ) ) );
			li.append( what, put( 'span', g.busy ? 'busy' : '', g.busy ? words.busy : 'In the lobby' ), put( 'span', 'n', `${ g.players }/${ g.most }` ), go ); return li;

		} ) );
		if ( had ) [ ...list.querySelectorAll( 'button' ) ].find( ( b ) => b.dataset.v === had )?.focus();
		const more = found?.others ? ` ${ found.others === 1 ? 'One is' : `${ found.others } are` } on another version of the game: reload the page to see if there's a newer one.` : '';
		note.textContent = found === undefined ? 'Looking…' : found === null ? 'No answer from the server. Trying again…' : ( all.length && ! few.length ? 'None of the open games match that.' : all.length ? '' : `No open games right now. ${ words.quick } starts one that others can find.` ) + more; note.hidden = ! note.textContent;

	};
	box.addEventListener( 'input', draw ); addEventListener( 'keydown', ( e ) => { if ( e.key === 'Escape' && ! el.hidden ) { panel.close(); e.stopImmediatePropagation(); } }, true );
	const panel = {
		show( r ) { found = r; draw(); },
		open() { if ( ! el.hidden ) return; el.hidden = false; found = undefined; box.value = ''; draw(); on.find( true ); if ( ! matchMedia( '(hover: none)' ).matches ) box.focus(); },
		close() { if ( el.hidden ) return; el.hidden = true; on.find( false ); }
	};
	return panel;

}
