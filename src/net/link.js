// Between the session (who's here, who runs the match) and the match itself: snapshots, the others' balls, knocks.
//
//   const net = link( session, M )      net.others: Map id → { id, name, color, order, st (their latest pose), shown }
//   net.frame( now, dt, clock, pose )   sends and receives; the others' balls moved to where they'd be by now
//   net.act( a )                        a request to whoever runs the match

import { heardLook } from '../game/looks.js';

// (the match as it stands, when nothing's changed: what changes is sent at once)
const SNAP_MS = 500, POSE_MS = 33;

export function link( session, M ) {

	const others = new Map();
	session.provider = () => M.full();
	session.currentTick = () => M.tick;
	session.on( 'start', ( snap ) => M.start( snap ) );
	session.on( 'stop', () => M.stop() );
	session.on( 'snapshot', ( snap ) => M.apply( snap ) );
	session.on( 'action', ( from, a ) => M.act( from, a, { ownerId: session.ownerId } ) );
	const roster = ( members ) => {

		for ( const m of members ) if ( m.id !== session.me ) { const o = others.get( m.id ) ?? { id: m.id, st: null, shown: null }; Object.assign( o, { name: String( m.name ).slice( 0, 24 ), ...heardLook( m.look ), controls: m.look?.controls, order: m.order } ); others.set( m.id, o ); }
		for ( const id of [ ...others.keys() ] ) if ( ! members.some( ( m ) => m.id === id ) ) others.delete( id );

	};
	session.on( 'roster', roster ); roster( session.members );
	session.on( 'look', ( id, look ) => { const o = others.get( id ); if ( o ) Object.assign( o, heardLook( look ), { controls: look?.controls } ); } );
	session.on( 'pose', ( id, p ) => {

		const o = others.get( id );
		if ( ! o || ! Array.isArray( p?.p ) || p.p.length !== 6 || ! p.p.every( Number.isFinite ) ) return;
		if ( o.st && p.n === o.st.n && p.t < o.st.t ) return; // (late)
		o.st = p; o.at = performance.now(); o.fresh = true;

	} );
	let lastSnap = - Infinity, lastPose = - Infinity;
	const net = {
		others, session, gravity: 1, // (the stage's, times the usual)
		act: ( a ) => session.sendAction( a ),
		frame( now, dt, clock, pose ) {

			if ( M.running && ( M.changed || now - lastSnap > SNAP_MS ) ) { session.sendSnapshot( M.full(), true, M.changed ); M.changed = false; lastSnap = now; }
			if ( pose && now - lastPose > POSE_MS ) { session.sendPose( pose ); lastPose = now; }
			for ( const o of others.values() ) {

				o.away = ! session.status.get( o.id )?.active;
				if ( ! o.st ) continue;
				// (where it'd be now, going on as it was: by the stage's clock, which everyone shares; a quarter second at most)
				const [ x, y, z, vx, vy, vz ] = o.st.p, age = Math.min( 0.25, Math.max( 0, o.st.n === pose?.n ? clock - o.st.t : 0, ( now - o.at ) / 1000 ) );
				const fall = o.st.g || o.st.u || o.st.q ? 0 : - 10 * age * age * net.gravity, tx = x + vx * age, ty = y + vy * age + fall, tz = z + vz * age;
				const s = o.shown ??= { x: tx, y: ty, z: tz, ex: 0, ey: 0, ez: 0 };
				if ( o.fresh ) { // (a new word from it: what it's off by, let go of bit by bit)

					o.fresh = false;
					// (it's from a picture ago: moved on by that much, or it would always lag)
					s.ex = s.x + ( s.vx ?? 0 ) * dt - tx; s.ey = s.y + ( s.vy ?? 0 ) * dt - ty; s.ez = s.z + ( s.vz ?? 0 ) * dt - tz;
					if ( Math.hypot( s.ex, s.ey, s.ez ) > 4 ) s.ex = s.ey = s.ez = 0;

				}
				const k = Math.exp( - 11 * dt ); s.ex *= k; s.ey *= k; s.ez *= k;
				s.x = tx + s.ex; s.y = ty + s.ey; s.z = tz + s.ez; s.vx = vx; s.vy = vy; s.vz = vz;

			}

		}
	};
	return net;

}
