// Steering for phones, where the view and the way she rolls are one: the ball's speed is brought round to where it's meant to go, keeping how
// fast it is, instead of sliding on the old way until enough has been pushed against it (which takes a keyboard's quick hands).
//   steer( C, b, want, T, dt, push )   want: the way to go (rad, as yaw); push: 1 on, − 1 back, 0 just rolling. Call before stepBall
import { speedAt, toFrame, fromFrame, R } from './physics.js';

export const TURN = 2.2; // rad/s: a phone tipped all the way (faster, and hands overshoot)
export const HOLD = { floor: 9, air: 9, ice: 3 }, SIDE = 45; // 1/s: how quickly it comes round, on the floor, in the air, on ice; m/s²: but no harder than this
const wrap = ( a ) => Math.atan2( Math.sin( a ), Math.cos( a ) );

export function steer( C, b, want, T, dt, push = 1 ) {

	if ( b.ride || b.loop || b.crushed || viewTo( b ) !== null ) return; // (a track, a loop, a tornado: those have it)
	const free = 1 - ( b.held ?? 0 ); if ( free < 0.02 ) return; // (and the wind: it couldn't blow you anywhere if this turned you straight back out of it)
	// (on a moving part: as it rolls on that, not as it's carried along)
	const u = b.frame ? b.frame[ 1 ] : [ 0, 1, 0 ], g = b.on >= 0 && C[ b.on ]?.g.move ? C[ b.on ].g : null, m = g ? speedAt( g, b.x - u[ 0 ] * R, b.y - u[ 1 ] * R, b.z - u[ 2 ] * R, T ) : [ 0, 0, 0 ];
	const [ x, y, z ] = toFrame( b, [ b.vx - m[ 0 ], b.vy - m[ 1 ], b.vz - m[ 2 ] ] ), v = Math.hypot( x, z );
	if ( v < 0.4 ) return;
	let d = wrap( want - Math.atan2( x, z ) );
	if ( Math.abs( d ) > ( push > 0 ? 2.4 : Math.PI / 2 ) ) { if ( push > 0 ) return; d = wrap( d + Math.PI ); } // (rolling back: straight back. Pushed right against it: that's braking)
	const k = b.air > 0.12 ? HOLD.air : b.ice ? HOLD.ice : HOLD.floor, most = SIDE / v * dt, a = Math.max( - most, Math.min( most, d * ( 1 - Math.exp( - k * dt ) ) ) ) * free, c = Math.cos( a ), s = Math.sin( a );
	const w = fromFrame( b, [ x * c + z * s, y, z * c - x * s ] ); b.vx = m[ 0 ] + w[ 0 ]; b.vy = m[ 1 ] + w[ 1 ]; b.vz = m[ 2 ] + w[ 2 ];

}

/** the way to look while a tornado has the ball, and till it's down again where that threw it: where it throws it (yaw), or null */
export const viewTo = ( b ) => ( b.storm ? b.storm.out : b.calm > 0 && b.air > 0.05 ? b.aim : null );

/** which way a phone's player means to go: { want, push } for steer(), or null (just rolling, or a hand on nothing). x, y: how the floor's tipped; tilts: is tipping the phone what steers? */
export function meant( yaw, x, y, tilts ) {

	const s = Math.sin( yaw ), c = Math.cos( yaw );
	if ( Math.abs( x ) > 0.05 ) return Math.hypot( x, y ) > 0.25 ? { want: Math.atan2( s * y - c * x, c * y + s * x ), push: 1 } : null; // (a thumb on the stick: that way)
	if ( tilts ) return { want: yaw, push: Math.abs( y ) < 0.05 ? 0 : Math.sign( y ) }; // (else the way you're facing, pushed or not)
	return y > 0.25 ? { want: yaw, push: 1 } : null;

}
