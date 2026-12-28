// Someone on a phone, as game.js has it: the view and the ball's way are one ( steer.js ), and the view comes round behind the ball by itself.
//   const p = createPhone( stage, ball, yaw );  p.step( T, { turn, y } )   turn: −1 … 1, how the phone's turned; y: how far it's tipped ahead
import { createCollider, stepBall, DT } from '../src/game/physics.js';
import { steer, meant, viewTo, TURN } from '../src/game/steer.js';

export function createPhone( stage, b, yaw = 0, C = createCollider( stage ) ) {

	const cam = { yaw, head: null }, tip = { x: 0, y: 0 }, lean = { x: 0, z: 0 };
	return { C, b, cam, step( T, { turn = 0, y = 1, touch = true } = {} ) {

		const across = b.ride ? turn : 0, inTurn = - ( b.ride ? 0 : turn ) * TURN * DT, ahead = b.ride ? Math.atan2( b.head[ 0 ], b.head[ 1 ] ) : cam.yaw, s = Math.sin( ahead ), c = Math.cos( ahead ), k = Math.min( 1, DT * 12 );
		tip.x += ( across - tip.x ) * k; tip.y += ( y - tip.y ) * k; lean.x = s * tip.y - c * tip.x; lean.z = c * tip.y + s * tip.x; b.look = cam.yaw;
		if ( touch ) { const w = meant( cam.yaw, across, y, true ); if ( w ) steer( C, b, w.want, T, DT, w.push ); }
		stepBall( C, b, lean, T );
		const v = Math.hypot( b.vx, b.vz ); cam.yaw += inTurn;
		if ( b.ride ) { const w = Math.atan2( b.head[ 0 ], b.head[ 1 ] ); if ( cam.head !== null ) cam.yaw += w - cam.head; cam.head = w; cam.yaw += Math.atan2( Math.sin( w - cam.yaw ), Math.cos( w - cam.yaw ) ) * DT * 4; } else cam.head = null;
		if ( touch && ! b.ride && viewTo( b ) !== null ) { const d = viewTo( b ) - cam.yaw; cam.yaw += Math.atan2( Math.sin( d ), Math.cos( d ) ) * DT * 4; }
		else if ( touch && v > 1.2 && ! inTurn && ! b.ride ) { const q = Math.atan2( b.vx, b.vz ) - cam.yaw, d = Math.atan2( Math.sin( q ), Math.cos( q ) ); cam.yaw += d * DT * Math.min( 3, 0.5 + v * 0.22 ) * ( Math.abs( d ) > 2.5 ? 0.25 : 1 ); }

	} };

}
