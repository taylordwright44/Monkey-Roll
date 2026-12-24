// The match everyone shares: which stage, the clock, who's finished, who has which banana, the points. One machine runs
// it (session.js picks which, and hands it on when that player tabs out); the others copy it. It has the same calls as
// cel-coop's world simulation, so the session needn't know the difference. No three.js.
//
//   const M = createMatch( { roster: () => [ { id, active } ], stage: ( course, i ) => ( { limit, bananas } ) } )
//   M.update( dt )     every frame          M.state            { phase, t, course, idx, n, … }
//   M.act( from, a, { ownerId } )           something a player asks for or did:
//        { type: 'opts', opts } { type: 'course', course, only } { type: 'start', course } (course −1: a random mix; only: just that level of it, −1: all) { type: 'next' } { type: 'lobby' }      (the host's)
//        { type: 'again' }                (this stage once more, at its results or in the middle of it: for someone playing alone)
//        { type: 'goal', n, t } { type: 'banana', n, i } { type: 'fall', n }                      (anyone's own; n: which stage)
//   M.clock()          the stage's clock, s: what the moving parts follow; below 0 while counting down
//
// Phases: lobby → ready (3.5 s) → play → results (7 s) → ready … → final → lobby   (just one level: hardly any results, final has them)

export const READY = 3.5, RESULTS = 7, HURRY = 30; // s (HURRY: what's left for the others once someone's in, at most)
export const PLACE = [ 100, 80, 65, 50, 40, 30, 20, 10 ];
export const QUICK = 1; // s
const FINAL = 60, BRIEF = 1.6; // (BRIEF: the results of just one level, before the end says it all)

export const MIX = - 1, COUNTS = [ 5, 10, 20, 0 ]; // a random mix, from every course; how many of them (0: all there are)
export const LIVES = [ 0, 1, 2, 3, 5 ]; // falls a stage before you're out of it (0: no limit)
const LIMITS = [ 0, 30, 60, 90, 120 ];

export function createMatch( { roster, stage, stages = ( c ) => 6, courses = 1, random = Math.random } ) {

	let S = { tick: 0, phase: 'lobby', t: 0, pick: 0, only: - 1, list: [], at: 0, course: 0, idx: 0, n: 0, end: 0, over: false, opts: { collide: true, limit: 0, jump: 0, boost: false, count: 10, lives: 0 }, players: {}, taken: {} };
	const M = { running: false, changed: false, onEvent: () => {} };
	const fresh = () => ( { s: 0, b: 0, f: 0, done: null, out: false, pts: 0 } );
	let acc = 0;

	const sync = () => {

		const here = roster(), ids = new Set( here.map( ( p ) => p.id ) );
		for ( const p of here ) if ( ! S.players[ p.id ] ) { S.players[ p.id ] = fresh(); M.changed = true; }
		for ( const id of Object.keys( S.players ) ) if ( ! ids.has( id ) ) { delete S.players[ id ]; M.changed = true; }
		return here;

	};
	const go = ( phase ) => { S.phase = phase; S.t = 0; M.changed = true; };
	// the stages to come, [ course, number ]: a course in its order, or any from anywhere, none twice (last time's come last)
	const deal = () => {

		if ( S.pick !== MIX && S.only >= 0 ) return [ [ S.pick, S.only ] ];
		if ( S.pick !== MIX ) return Array.from( { length: stages( S.pick ) }, ( _, i ) => [ S.pick, i ] );
		const all = [], had = new Set( S.list.map( String ) );
		for ( let c = 0; c < courses; c ++ ) for ( let i = 0; i < stages( c ); i ++ ) all.push( [ c, i ] );
		for ( let i = all.length - 1; i > 0; i -- ) { const j = Math.floor( random() * ( i + 1 ) ); [ all[ i ], all[ j ] ] = [ all[ j ], all[ i ] ]; }
		all.sort( ( a, b ) => had.has( String( a ) ) - had.has( String( b ) ) );
		return S.opts.count ? all.slice( 0, S.opts.count ) : all;

	};
	const known = ( c ) => c === MIX || stages( c ) > 0;
	const begin = ( at ) => {

		S.at = at; [ S.course, S.idx ] = S.list[ at ]; S.n ++; S.taken = {}; S.over = false;
		S.end = S.opts.limit || stage( S.course, S.idx ).limit;
		for ( const p of Object.values( S.players ) ) Object.assign( p, { b: 0, f: 0, done: null, out: false, pts: 0 } );
		go( 'ready' );

	};
	// this stage's points: the place, the seconds left, 10 a banana (a bunch counts ten), only once through the goal; the bananas anyway
	const score = () => {

		const limit = S.opts.limit || stage( S.course, S.idx ).limit;
		const order = Object.values( S.players ).filter( ( p ) => p.done !== null ).sort( ( a, b ) => a.done - b.done );
		for ( const p of Object.values( S.players ) ) { const k = order.indexOf( p ), pts = p.b * 10 + ( k < 0 ? 0 : PLACE[ Math.min( k, PLACE.length - 1 ) ] + Math.max( 0, Math.floor( limit - p.done ) ) ); p.s += pts - p.pts; p.pts = pts; }

	};
	const step = ( dt ) => {

		S.tick ++; S.t += dt;
		const here = sync();
		if ( S.phase === 'ready' && S.t >= READY ) { go( 'play' ); }
		else if ( S.phase === 'play' ) {

			// (everyone who's here is in, or out of lives: a moment for the last one's leap, then the results)
			const left = here.filter( ( p ) => p.active && S.players[ p.id ].done === null && ! S.players[ p.id ].out );
			if ( ! S.over && here.length && ! left.length && Object.values( S.players ).some( ( p ) => p.done !== null || p.out ) ) { S.over = true; S.end = Math.min( S.end, S.t + 2 ); M.changed = true; }
			if ( S.t >= S.end ) go( 'results' );

		} else if ( S.phase === 'results' && S.t >= ( S.list.length > 1 ? RESULTS : BRIEF ) ) { if ( S.at + 1 < S.list.length ) begin( S.at + 1 ); else go( 'final' ); }
		else if ( S.phase === 'final' && S.t >= FINAL ) go( 'lobby' );

	};

	Object.assign( M, {
		update( dt, paused = false ) {

			if ( ! M.running ) { if ( ! paused ) S.t += dt; return; }
			acc = Math.min( acc + dt, 0.25 );
			while ( acc >= 1 / 60 ) { acc -= 1 / 60; step( 1 / 60 ); }

		},
		clock() { return S.phase === 'ready' ? S.t - READY : S.phase === 'results' ? S.end + S.t : S.t; },
		left() { return S.phase === 'play' ? Math.max( 0, S.end - S.t ) : S.phase === 'ready' ? S.end : 0; },
		act( from, a, { ownerId } = {} ) {

			if ( ! M.running || ! a ) return false;
			sync();
			const me = S.players[ from ], host = from === ownerId;
			const inPlay = me && ! me.out && a.n === S.n && S.phase === 'play';
			switch ( a.type ) {

				case 'opts': if ( ! host || S.phase !== 'lobby' ) return false; { const o = { ...S.opts, ...a.opts }; S.opts = { collide: o.collide !== false, limit: LIMITS.includes( o.limit ) ? o.limit : 0, jump: [ 1, 2 ].includes( o.jump ) ? o.jump : 0, boost: o.boost === true, count: COUNTS.includes( o.count ) ? o.count : 10, lives: LIVES.includes( o.lives ) ? o.lives : 0 }; } break;
				case 'course': if ( ! host || S.phase !== 'lobby' || ! known( a.course ) ) return false; { const n = stages( a.course ), k = a.only ?? ( S.only < 0 ? - 1 : a.course === S.pick ? S.only : 0 ); S.pick = a.course; S.only = a.course !== MIX && Number.isInteger( k ) && k >= 0 && k < n ? k : - 1; } break;
				case 'start': if ( ! host || ( S.phase !== 'lobby' && S.phase !== 'final' ) ) return false; if ( known( a.course ) && a.course !== S.pick ) { S.pick = a.course; S.only = - 1; } if ( S.only >= 0 && a.only >= 0 && a.only < stages( S.pick ) ) S.only = a.only | 0; for ( const p of Object.values( S.players ) ) p.s = 0; S.list = deal(); begin( Math.max( 0, Math.min( S.list.length - 1, a.idx | 0 ) ) ); break;
				case 'next': if ( ! host ) return false; if ( S.phase === 'play' ) go( 'results' ); else if ( S.phase === 'results' ) S.t = RESULTS; else return false; break;
				case 'again': if ( ! host || ! [ 'results', 'play' ].includes( S.phase ) || Object.keys( S.players ).length > 1 ) return false; { const quick = S.phase === 'play'; me.s -= me.pts; begin( S.at ); if ( quick ) S.t = READY - QUICK; } break; // (started over: hardly any countdown)
				case 'lobby': if ( ! host || S.phase === 'lobby' ) return false; go( 'lobby' ); S.n ++; S.taken = {}; break;
				case 'goal':
					if ( ! inPlay || me.done !== null || ! ( a.t >= 0 ) ) return false;
					me.done = Math.round( Math.min( a.t, S.end ) * 1000 ) / 1000;
					if ( Object.keys( S.players ).length > 1 ) S.end = Math.min( S.end, S.t + HURRY );
					score();
					break;
				case 'banana': {

					const B = stage( S.course, S.idx ).bananas[ a.i ];
					if ( ! inPlay || me.done !== null || ! B || S.taken[ a.i ] ) return false;
					S.taken[ a.i ] = from; me.b += B.worth; score();
					break;

				}
				case 'fall': if ( ! inPlay || me.done !== null ) return false; me.f ++; if ( S.opts.lives && me.f >= S.opts.lives ) me.out = true; break;
				default: return false;

			}
			M.changed = true;
			return true;

		},
		full() { return JSON.parse( JSON.stringify( { ...S, t: Math.round( S.t * 1000 ) / 1000 } ) ); },
		start( snap ) { if ( snap ) M.apply( snap, true ); M.running = true; acc = 0; M.changed = true; },
		stop() { M.running = false; },
		/** a copy of the state from whoever runs it: the clock drawn on smoothly (late news is never ahead) */
		apply( snap, force = false ) {

			if ( ! snap || ( M.running && ! force ) ) return;
			const was = S, late = was.t - snap.t;
			S = JSON.parse( JSON.stringify( snap ) ); S.only ??= - 1;
			if ( was.phase === S.phase && was.n === S.n && late > 0 && late < 0.4 ) S.t = was.t - late * 0.03;

		}
	} );
	// (S is replaced by each copy: looked up each time — Object.assign would have read these once)
	Object.defineProperties( M, { state: { get: () => S }, tick: { get: () => S.tick } } );
	return M;

}
