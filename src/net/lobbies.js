// Games anyone can find: what a public one says of itself, and the list of them.
//
//   s.advertise( { name, host, where, how, busy } )   (session.js) the host's machine says it, every second or so
//   const { games, others } = await lobbies( transport )   open to join, best first; others: how many are on another version
//   quickest( games )                                  the ones to try for a quick game, in order
//   const f = createFinder( { transport, show } ); f.open(); f.close()      show( result | null ) again and again: null, no answer
//
// Tried on Netlib's server (0.0.21, 2026-12-30; its docs don't say): a filter on anything but its own columns closes the
// connection, so versions are sorted out here; a lobby everyone has left stays listed, with nobody in it; and one whose
// host's machine died stays with them in it. So a host says "still here" ( at ) every half minute.
// What's listed was written by strangers: cut to size here, and shown as plain text only.

import { PROTOCOL } from './session.js';

/** who can play together: the same rules on the wire, and the same build (another may have other tracks) */
export const VERSION = `${ PROTOCOL }.${ typeof __BUILD__ === 'undefined' ? '' : __BUILD__ }`;
export const STILL_MS = 30000, GONE_MS = 180000; // (a hidden tab's timers may run once a minute)
const line = ( t, n ) => ( typeof t === 'string' ? t.replace( /[\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ' ).trim().slice( 0, n ) : '' );

/** Netlib's list → what can be joined. now: this machine's clock */
export function sortOut( list, now = Date.now(), version = VERSION ) {

	const live = ( Array.isArray( list ) ? list : [] ).filter( ( l ) => l && typeof l.code === 'string' && l.playerCount > 0 && l.customData && typeof l.customData.v === 'string' && ! ( now - l.customData.at > GONE_MS ) );
	const games = live.filter( ( l ) => l.customData.v === version && l.playerCount < l.maxPlayers ).map( ( l ) => { const d = l.customData; return { code: l.code, players: l.playerCount, most: l.maxPlayers, name: line( d.name, 24 ) || 'Open game', host: line( d.host, 18 ), where: line( d.where, 30 ), how: line( d.how, 40 ), busy: d.busy === true, ask: d.ask === true }; } );
	games.sort( ( a, b ) => a.busy - b.busy || b.players - a.players || ( a.code < b.code ? - 1 : 1 ) );
	return { games, others: live.filter( ( l ) => l.customData.v !== version ).length };

}

export const quickest = ( games ) => games.filter( ( g ) => ! g.ask ).slice( 0, 3 );
/** the ones with every word of it somewhere */
export const search = ( games, words ) => { const w = words.toLowerCase().split( /\s+/ ).filter( Boolean ); return games.filter( ( g ) => { const t = [ g.name, g.host, g.where, g.how, g.code ].join( ' ' ).toLowerCase(); return w.every( ( x ) => t.includes( x ) ); } ); };
export const lobbies = async ( transport ) => { await transport.ready; return sortOut( await transport.list() ); };

/** looks again every few seconds while it's open (and the tab is on show) */
export function createFinder( { transport, show, every = 4000 } ) {

	let t = null, timer = 0;
	const look = async ( mine ) => {

		if ( typeof document === 'undefined' || ! document.hidden ) try { const r = await Promise.race( [ lobbies( mine ), new Promise( ( _, no ) => setTimeout( no, 8000 ) ) ] ); if ( t === mine ) show( r ); } catch {

			// (no answer: a new connection next time)
			if ( t !== mine ) return; show( null ); mine.close(); mine = t = transport();

		}
		if ( t === mine ) timer = setTimeout( () => look( mine ), every );

	};
	return { open() { if ( ! t ) look( t = transport() ); }, close() { clearTimeout( timer ); t?.close(); t = null; } };

}
