// Which of the monkey's animations play, and how much of each: standing, walking, running, sprinting on a boost, by how fast
// the ball rolls; feet going faster still in the air; cheering; and once through: a jump, a super jump, a knock.
//   const m = createMoves( body, clips );  m.play( ACT.jump );  m.update( { speed, ground, boost, cheer }, dt )
import { AnimationMixer, LoopOnce } from 'three';

export const ACT = { jump: 1, super: 2, hit: 3 };
// (from here in, s, and this much faster than made: the ball leaves the floor at once, so the crouch before is left out, and
// they land together: 0.7 s for a jump, 1.2 s for a super jump)
const ONCE = { [ ACT.jump ]: [ 'Jump', 0.4, 1.1 ], [ ACT.super ]: [ 'Super_Jump', 0.9, 1.15 ], [ ACT.hit ]: [ 'Collision_Hit', 0, 1.6 ] };
const ease = ( a, b, v ) => { const t = Math.min( 1, Math.max( 0, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

export function createMoves( body, clips, other = {} ) { // (other: { Jump: [ from, faster ] }, where not as above)

	const mixer = new AnimationMixer( body ), A = Object.fromEntries( clips.map( ( c ) => [ c.name, mixer.clipAction( c ) ] ) ), W = {};
	for ( const [ k, a ] of Object.entries( A ) ) { W[ k ] = k === 'Idle' ? 1 : 0; a.play().setEffectiveWeight( W[ k ] ); a.time = Math.random() * a.getClip().duration; }
	for ( const [ k ] of Object.values( ONCE ) ) { A[ k ].setLoop( LoopOnce ); A[ k ].clampWhenFinished = true; A[ k ].stop(); }
	let once = null, age = 0;
	return {
		get now() { return once ?? Object.keys( W ).reduce( ( a, b ) => ( W[ b ] > W[ a ] ? b : a ) ); },
		play( act ) {

			if ( ! ONCE[ act ] || ( act === ACT.hit && once && once !== 'Collision_Hit' ) ) return; // (a knock doesn't cut a jump short)
			const k = ONCE[ act ][ 0 ], [ at, rate ] = other[ k ] ?? ONCE[ act ].slice( 1 );
			once = k; age = 0; A[ k ].reset().play().time = at; A[ k ].setEffectiveTimeScale( rate );

		},
		update( { speed, ground, boost = false, cheer = false }, dt ) {

			age += dt;
			// (over when it's through, or, a jump, when back on the floor)
			if ( once && ( cheer || A[ once ].time > A[ once ].getClip().duration - 0.25 || ( once !== 'Collision_Hit' && ground && age > 0.3 ) ) ) once = null;
			const to = { Idle: 0, Walk: 0, Run: 0, Boost_Sprint: 0, Jump: 0, Super_Jump: 0, Collision_Hit: 0, Victory_Cheer: 0 };
			if ( once ) to[ once ] = 1;
			else if ( cheer ) to.Victory_Cheer = 1;
			else if ( ! ground ) to.Run = 1;
			else {

				const go = ease( 0.2, 1, speed ), run = ease( 1.8, 4, speed ), dash = boost ? 1 : ease( 15, 19, speed );
				to.Idle = 1 - go; to.Walk = go * ( 1 - run ); to.Run = go * run * ( 1 - dash ); to.Boost_Sprint = go * run * dash;

			}
			A.Walk.setEffectiveTimeScale( Math.min( 1.5, 0.7 + speed * 0.25 ) );
			A.Run.setEffectiveTimeScale( ground ? Math.min( 1.7, 0.8 + speed * 0.06 ) : 2 );
			A.Boost_Sprint.setEffectiveTimeScale( Math.min( 1.7, 1 + speed * 0.025 ) );
			let all = 0;
			const f = 1 - Math.exp( - dt * ( once ? 16 : 10 ) );
			for ( const k in W ) { W[ k ] += ( to[ k ] - W[ k ] ) * f; if ( W[ k ] < 0.004 ) W[ k ] = 0; all += W[ k ]; }
			for ( const k in W ) A[ k ].setEffectiveWeight( W[ k ] / ( all || 1 ) );
			mixer.update( dt );

		},
		stop() { mixer.stopAllAction(); mixer.uncacheRoot( body ); }
	};

}
