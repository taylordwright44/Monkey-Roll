// The others' balls, drawn where they'd be by now: not behind it, however fast they roll
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { link } from '../src/net/link.js';

test( 'a fast ball is drawn where it is, not behind', ( t ) => {

	let now = 1000; t.mock.method( performance, 'now', () => now );
	const on = {}, session = { me: 'a', ownerId: 'a', members: [ { id: 'a', name: 'Ann', order: 0 }, { id: 'b', name: 'Ben', order: 1 } ], status: new Map( [ [ 'b', { active: true } ] ] ), on: ( e, f ) => { on[ e ] = f; }, sendPose() {}, sendSnapshot() {}, sendAction() {} };
	const net = link( session, { running: false } ), V = 20, LATE = 0.06, dt = 1 / 60, coming = []; let worst = 0;
	for ( let i = 0; i < 240; i ++ ) { // (a word from Ben every other picture, 60 ms on its way)

		now += dt * 1000; const T = i * dt; if ( i % 2 === 0 ) coming.push( { p: [ V * T, 0.5, 0, V, 0, 0 ], n: 1, t: T, g: 1, s: 0 } );
		while ( coming[ 0 ]?.t + LATE <= T ) on.pose( 'b', coming.shift() );
		net.frame( now, dt, T, { n: 1 } ); const o = net.others.get( 'b' ); if ( i > 60 ) worst = Math.max( worst, Math.abs( o.shown.x - V * T ) );

	}
	assert.ok( worst < 0.05, `${ worst.toFixed( 2 ) } m off at ${ V } m/s` );

} );
