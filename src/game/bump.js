// Balls against balls, over a network: each player's machine moves its own ball only, and sees the others a moment
// late. So when two meet, each takes its own half of the knock; and because one side usually sees it first (and has
// already bounced away before the other hears of it), whoever feels a knock also tells the other what they got. The
// other takes it unless it has just felt that same knock itself. No three.js.
//
//   const B = createBumps( { send: ( id, d ) => {} } )
//   B.step( me, others, now )     me: physics.js's ball; others: [ { id, x, y, z, vx, vy, vz } ]; → how hard (m/s, 0: none)
//   B.receive( from, d, me, now ) → how hard

import { R } from './physics.js';

const BOUNCY = 0.85, KICK = 1.6; // how lively; m/s: a little more than physics would, so a nudge is felt
const SAME = 350, MOST = 16; // ms: knocks between the same two within this are one; m/s: the most one can give

export function createBumps( { send } ) {

	const felt = new Map(); // id → when
	return {

		step( me, others, now ) {

			let hard = 0;
			for ( const o of others ) {

				let nx = me.x - o.x, ny = me.y - o.y, nz = me.z - o.z;
				const d = Math.hypot( nx, ny, nz );
				if ( d >= 2 * R ) continue;
				if ( d < 1e-4 ) { nx = 1; ny = nz = 0; } else { nx /= d; ny /= d; nz /= d; }
				ny *= 0.35; { const l = Math.hypot( nx, ny, nz ); nx /= l; ny /= l; nz /= l; } // (mostly sideways: nobody's sent flying up)
				const out = ( 2 * R - d ) * 0.5; // (half each)
				me.x += nx * out; me.z += nz * out;
				const vn = ( me.vx - o.vx ) * nx + ( me.vy - o.vy ) * ny + ( me.vz - o.vz ) * nz;
				if ( vn >= - 0.05 || now - ( felt.get( o.id ) ?? - Infinity ) < SAME ) continue;
				felt.set( o.id, now );
				const j = Math.min( MOST, - vn * ( 1 + BOUNCY ) / 2 + Math.min( KICK, - vn * 0.4 ) );
				me.vx += nx * j; me.vy += ny * j; me.vz += nz * j;
				send( o.id, { k: 'bump', v: [ - nx * j, - ny * j, - nz * j ].map( ( v ) => Math.round( v * 100 ) / 100 ) } );
				hard = Math.max( hard, j );

			}
			return hard;

		},
		receive( from, d, me, now ) {

			if ( ! Array.isArray( d?.v ) || d.v.length !== 3 || ! d.v.every( Number.isFinite ) ) return 0;
			if ( now - ( felt.get( from ) ?? - Infinity ) < SAME ) return 0;
			felt.set( from, now );
			const l = Math.hypot( ...d.v ), k = l > MOST ? MOST / l : 1;
			me.vx += d.v[ 0 ] * k; me.vy += d.v[ 1 ] * k; me.vz += d.v[ 2 ] * k;
			return l * k;

		}

	};

}
