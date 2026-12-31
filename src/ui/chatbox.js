// The chat on the page. Closed: its last few words, fading. Open, to type: all of it, always the same size, to scroll through; it keeps to
// the newest unless scrolled up from there, and then says when there's more. What's out of sight isn't laid out or drawn (style.css).
//   const chat = createChatBox( { root, kept (chatlog.js), send( text ) → ms to wait, if that was too fast, touch: () => by thumbs? } )
//   chat.say( who, text, color )     chat.of( code, lines? )  another game: what's been said in it so far (lines: as its host has it)     chat.open( on )
const NEAR = 24, FADES = 9000; // px: this near the end is at it; ms
export function createChatBox( { root, kept, send, touch } ) {

	const box = root.querySelector( '#chat' ), log = box.querySelector( '.log' ), words = box.querySelector( 'input' ), lines = document.createElement( 'div' ), more = document.createElement( 'button' ), slow = document.createElement( 'small' );
	lines.className = 'lines'; more.className = 'more'; more.textContent = 'New messages ↓'; more.hidden = true; log.append( lines, more ); slow.className = 'slow'; slow.setAttribute( 'role', 'status' ); slow.hidden = true; box.append( slow );
	let end = true, calm = 0; const isOpen = () => ! words.hidden, newest = () => { end = true; more.hidden = true; log.scrollTop = log.scrollHeight; };
	log.addEventListener( 'scroll', () => { end = ! isOpen() || log.scrollHeight - log.scrollTop - log.clientHeight < NEAR; if ( end ) more.hidden = true; }, { passive: true } );
	// (lines turn out taller than was thought once they're in sight, and the box changes size: still at the end)
	const sized = new ResizeObserver( () => { if ( end ) newest(); } ); sized.observe( lines ); sized.observe( log );
	const put = ( who, text, color, old ) => {

		const d = document.createElement( 'div' ); d.className = old ? 'line old' : 'line';
		if ( who ) { const n = document.createElement( 'b' ); n.style.color = /^#[0-9a-f]{6}$/i.test( color ?? '' ) ? color : '#cccccc'; n.textContent = who + ' '; d.append( n ); }
		d.append( text ); lines.append( d ); if ( ! old ) setTimeout( () => d.classList.add( 'old' ), FADES );
		if ( end ) { while ( lines.children.length > kept.KEPT ) lines.firstChild.remove(); newest(); } else more.hidden = false; // (nothing's taken away above while they're reading it)

	};
	const open = ( v ) => { if ( v === isOpen() ) return; words.hidden = ! v; box.classList.toggle( 'open', v ); slow.hidden = true; newest(); if ( v ) words.focus(); else words.blur(); };
	for ( const e of [ log, more ] ) e.addEventListener( 'mousedown', ( e ) => { if ( touch() || e.currentTarget === more ) e.preventDefault(); } ); // (a thumb on it doesn't close it)
	more.addEventListener( 'click', newest );
	addEventListener( 'wheel', ( e ) => { if ( isOpen() && ! log.contains( e.target ) ) log.scrollTop += e.deltaY; }, { passive: true } ); // (the mouse may be held)
	addEventListener( 'pointerdown', ( e ) => { if ( isOpen() && ! e.target.closest?.( '#chat, #chat-btn' ) ) open( false ); } );
	words.addEventListener( 'blur', () => { if ( touch() ) open( false ); } );
	words.addEventListener( 'keydown', ( e ) => {

		e.stopPropagation(); if ( e.key === 'Enter' ) {

			// (too fast: what they typed stays there to send)
			const ms = ! e.repeat && words.value.trim() ? send( words.value ) : 0; if ( ms || e.repeat ) { if ( ms ) { slow.textContent = `Too fast. Try again in ${ Math.ceil( ms / 1000 ) } s`; slow.hidden = false; clearTimeout( calm ); calm = setTimeout( () => { slow.hidden = true; }, ms ); } return; }
			words.value = '';

		} if ( e.key === 'Enter' || e.key === 'Escape' ) open( false );
		const by = { ArrowUp: - 40, ArrowDown: 40, PageUp: - 200, PageDown: 200 }[ e.key ]; if ( by ) { log.scrollTop += by; e.preventDefault(); }

	} );
	return {
		open, say( who, text, color = '#fff' ) { put( who, text, color === '#fff' ? '#ffffff' : color ); kept.add( who, text, color ); },
		of( code, said = null ) { lines.innerHTML = ''; newest(); for ( const l of kept.open( code, said ) ) put( ...l, true ); }
	};

}
