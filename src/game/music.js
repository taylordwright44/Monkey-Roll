// The music: a song for the title and the lobby, one for each course's land (public/music, by theme; tools/make-music.mjs).
// Streamed, so only the song that plays is fetched. One fades into the next, and into itself where it starts again.
//
//   music.start( ctx )   in a tap or a key press: browsers let nothing play before one
//   music.update( name ) each frame: the song there should be       music.volume = 0 … 1 (0: nothing plays, or is fetched)
export const MUSIC = 0.4; // the slider to begin with: the songs well under the ball and the bananas
const FADE = 1.6; // s

export function createMusic( { base = import.meta.env.BASE_URL } = {} ) {

	let ctx = null, bus = null, volume = MUSIC, on = null, k = 0, again = 0;
	const loud = () => volume * volume; // (even steps to the ear)
	// two players, taking turns (made and first started in the tap itself: some phones ask that of each)
	const decks = [];
	const stop = ( d ) => { d.off = 0; d.el.pause(); };
	const turn = ( name ) => {

		const t = ctx.currentTime, old = decks[ k ], d = decks[ k = 1 - k ];
		if ( on ) { old.g.gain.cancelScheduledValues( t ); old.g.gain.setTargetAtTime( 0, t, FADE / 4 ); old.off = t + FADE; }
		on = name;
		if ( ! name ) return;
		d.off = 0; d.el.src = `${ base }music/${ name }.m4a`;
		d.g.gain.cancelScheduledValues( t ); d.g.gain.setValueAtTime( 0, t ); d.g.gain.linearRampToValueAtTime( 1, t + FADE * 0.6 );
		d.el.play().catch( () => { if ( decks[ k ] === d && on === name && ! document.hidden ) { on = null; again = ctx.currentTime + 3; } } ); // (not let, or not there: tried again a bit later)

	};
	document.addEventListener( 'visibilitychange', () => { if ( ! on ) return; if ( document.hidden ) decks.forEach( ( d ) => d.el.pause() ); else decks[ k ].el.play().catch( () => { on = null; } ); } );
	return {
		get playing() { return on; },
		get at() { return on ? decks[ k ].el.currentTime : 0; },
		set at( t ) { if ( on ) decks[ k ].el.currentTime = t; },
		get length() { return on ? decks[ k ].el.duration : 0; },
		get bus() { return bus; },
		get volume() { return volume; },
		set volume( v ) { volume = v; bus?.gain.setTargetAtTime( loud(), ctx.currentTime, 0.03 ); },
		start( c ) {

			if ( ctx || ! c ) return;
			ctx = c; bus = ctx.createGain(); bus.gain.value = loud(); bus.connect( ctx.destination );
			for ( let i = 0; i < 2; i ++ ) { const el = new Audio(), g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource( el ).connect( g ).connect( bus ); el.play().catch( () => {} ); decks.push( { el, g, off: 0 } ); }

		},
		update( name ) {

			if ( ! ctx || ctx.state !== 'running' || document.hidden ) return;
			for ( const d of decks ) if ( d.off && ctx.currentTime > d.off ) stop( d );
			const want = volume > 0 ? name : null, el = decks[ k ].el;
			if ( want !== on ) { if ( ctx.currentTime > again || ! want ) turn( want ); }
			else if ( on && el.duration - el.currentTime < FADE ) turn( on );

		}
	};

}
