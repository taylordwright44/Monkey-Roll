// What this game is called, in one place.
export const GAME_NAME = 'Monkey Roll';
export const GAME_ID = 'monkey-roll'; // (what's kept in the browser: name, colour, settings)
export const NETLIB_ID = 'c3405d3f-d042-4ac3-a4b3-b27e6ca235d5'; // (the lobbies' own space on Netlib's server)
export const MAX_PLAYERS = 12;
export const saved = ( k, d = null ) => { try { return JSON.parse( localStorage.getItem( `${ GAME_ID }.${ k }` ) ) ?? d; } catch { return d; } };
export const save = ( k, v ) => { try { localStorage.setItem( `${ GAME_ID }.${ k }`, JSON.stringify( v ) ); } catch { /* private window */ } };
