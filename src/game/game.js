// The game: my ball on the match's stage, everyone else's, the camera, what's picked up and won. The match (match.js)
// says which stage and what time it is; my own ball is only ever moved here, so it answers at once.
import * as THREE from 'three/webgpu';
import { createLand } from '../render/land.js';
import { createTrainView } from '../render/train.js';
import { createStageView } from '../render/stage-view.js';
import { SCALE, createAvatar, ACT } from '../render/avatar.js';
import { createTrail } from '../render/speedfx.js';
import { createFx } from '../render/fx.js';
import { COURSES, getStage } from './levels.js';
import { startSpot } from './stage.js';
import { COLORS } from './colors.js';
import { steer, meant, viewTo, TURN } from './steer.js';
import { watched } from './watch.js';
import { takes, createCollider, newBall, stepBall, throughGoal, clearWay, jumpBall, boostBall, toFrame, fallen, R, DT, puffAt } from './physics.js';
import { createMatch, READY } from './match.js';
import { createBumps } from './bump.js';
import { createMines, blast, BLAST } from './mines.js';
import { createCandleView } from '../render/candle-view.js';
import { createGhostView } from '../render/ghost-view.js';
import { createTornadoView } from '../render/tornado-view.js';
import { createRush } from '../render/rush.js';
import { createSporeView } from '../render/spore-view.js';
import { createWindView } from '../render/wind-view.js';
import { createMineView } from '../render/mine-view.js';
import { sound } from './audio.js';
const SPORES = [ 0x7dffe6, 0xffd36a, 0xff9ad8 ]; // (what puffs off a mushroom)

const PITCH = 0.36, LOOK = [ - 0.12, 1.25 ]; // rad: how steeply the camera looks down, to start with; the least and most
const CHARGE = 4, EAGER = 0.14; // s: between boosts; a jump asked for this long before landing still counts
const OUT = 1.2, GHOST = 1.6; // s: falling, before being put back; then not to be bumped

export function createGame( { engine, models, input, me } ) {

	const { scene, camera } = engine, land = createLand( scene ), view = createStageView( scene ), fx = createFx( scene ), trail = createTrail( scene, models.ball, SCALE ), rush = engine.speedFx, mineView = createMineView( scene ), ghosts = createGhostView( scene ), wind = createWindView( scene ), twisters = createTornadoView( scene ), candles = createCandleView( scene ), spores = createSporeView( scene ), past = createRush( scene ), burst = new Map(), trains = createTrainView( scene ), rung = new Map();
	const mine = createAvatar( models, scene, me.character ), avatars = new Map(), dressed = ( a, { trim }, { fur, fur2, fur3 } ) => { a.trim = trim; a.fur = fur; a.fur2 = fur2; a.fur3 = fur3; };
	let net = null, title = true, dressing = false; // (dressing: choosing colours, so they look this way)
	const members = () => ( net ? net.session.members.map( ( m ) => ( { id: m.id, active: m.id === net.session.me ? true : !! net.session.status.get( m.id )?.active } ) ) : [ { id: 'me', active: true } ] );
	const myId = () => net?.session.me ?? 'me';
	const M = createMatch( { roster: members, stage: ( c, i ) => getStage( c, i ), stages: ( c ) => COURSES[ c ]?.stages.length ?? 0, courses: COURSES.length } );
	const act = ( a ) => ( net ? net.act( a ) : M.act( 'me', a, { ownerId: 'me' } ) );

	// ---- my ball
	const b = newBall(), prev = { x: 0, y: 0, z: 0 }, lean = { x: 0, z: 0 }, tip = { x: 0, y: 0 };
	let mines = null, shook = 0, jolt = 0, had = false; // (jolt: the camera's, from a blast)
	let stage = null, C = null, at = '', st = 'wait', stT = 0, ghost = 0, acc = 0, asked = new Set(), playground = new Map(), wasPhase = '', beep = 9, face = 0;
	const power = { hop: 0, wait: 0, on: 0, puff: 0, pad: 0, flung: 0 }; // s: a jump still wanted; till the next boost; boosting still; till the next puff; a pad's; thrown by a mine
	const bumps = createBumps( { send: ( id, d ) => net?.session.sendDirect( id, d ) } );
	const cam = { leans: 1 /* (how much the view tips as she steers: a setting, it makes some people sick) */, yaw: 0, y: 0, pitch: PITCH, clear: 1, wide: 0, head: null, turn: new THREE.Quaternion(), up: new THREE.Vector3( 0, 1, 0 ), on: new THREE.Vector3( 0, 0, 1 ), pos: new THREE.Vector3(), look: new THREE.Vector3(), snap: true, watch: null };
	const place = () => {

		const order = net ? [ ...net.session.members ].sort( ( p, q ) => p.order - q.order ).findIndex( ( m ) => m.id === net.session.me ) : 0, s = startSpot( stage, Math.max( 0, order ) );
		Object.assign( b, newBall( s.x, s.y, s.z ) ); Object.assign( prev, { x: b.x, y: b.y, z: b.z } );
		face = cam.yaw = s.yaw; cam.pitch = PITCH; cam.y = b.y; lean.x = lean.z = 0; cam.up.set( 0, 1, 0 ); cam.turn.identity();

	};
	const frameOf = ( q ) => { // (another's, from the way its up and its z point)

		if ( ! Array.isArray( q ) || q.length !== 6 || ! q.every( Number.isFinite ) ) return null;
		const [ a, b, c, x, y, z ] = q; return [ [ b * z - c * y, c * x - a * z, a * y - b * x ], [ a, b, c ], [ x, y, z ] ];

	};
	const setState = ( s ) => { st = s; stT = 0; };
	const enter = ( course, i ) => {

		stage = getStage( course, i ); C = createCollider( stage ); mines = createMines( stage );
		const T = engine.theme( stage.theme, stage.sun );
		land.set( T, stage ); land.under( stage ); view.set( stage ); trains.set( stage ); past.set( stage ); land.root.visible = ! stage.rush; rung.clear(); candles.out(); spores.out(); burst.clear();
		if ( net ) net.gravity = stage.gravity;
		place(); setState( 'roll' ); ghost = 0; asked = new Set(); playground = new Map(); cam.snap = true; cam.watch = null; cam.wide = 0; view.tape.visible = true; power.hop = power.wait = power.on = 0;

	};
	const gone = {}; // (bananas not to be drawn: taken, or asked for by me)

	const hud = { phase: 'title', time: 0, clock: 0, speed: 0, st: 'roll', msg: '' };
	const quat = new THREE.Quaternion(), want = new THREE.Quaternion(), Y = new THREE.Vector3( 0, 1, 0 ), mat = new THREE.Matrix4(), X3 = new THREE.Vector3(), Z3 = new THREE.Vector3();
	const v3 = new THREE.Vector3(), upv = new THREE.Vector3(), fwd = new THREE.Vector3();

	function step( T, others, now ) {

		prev.x = b.x; prev.y = b.y; prev.z = b.z;
		if ( st === 'in' ) { // (through the goal: on a little, then up and away)

			const k = Math.exp( - 6 * DT ); b.vx *= k; b.vz *= k; if ( b.vy > 0 && stT < 0.8 ) b.vy *= k; // (stopped just past it, however fast it came)
			if ( stT < 0.8 ) stepBall( C, b, { x: 0, z: 0 }, T ); else { b.vy += ( 9 - b.vy ) * DT * 2; b.x += b.vx * DT; b.y = Math.min( b.y + b.vy * DT, stage.goal.y + 90 ); b.z += b.vz * DT; b.ground = false; }
			return;

		}
		const turned = !! b.frame; if ( way ) steer( C, b, way.want, T, DT, way.push ); stepBall( C, b, lean, T );
		if ( b.spun ) { // (down is down again, but its frame had turned about: the same way on, as the world has it)

			face += b.spun; cam.yaw += b.spun; mine.yaw += b.spun; cam.turn.multiply( quat.setFromAxisAngle( Y, - b.spun ) ); b.spun = 0;

		}
		if ( b.frame && ! turned ) sound.haunt();
		if ( b.pressed ) { sound.unlock(); fx.burst( b.x, b.y, b.z, { n: 24, speed: 6, colors: [ 0x5dffb0, 0xffffff, 0xffd23f ] } ); }
		if ( b.hit > 2.2 ) { sound.knock( b.hit ); if ( ! title ) input.pad.hit( ( b.hit - 1 ) / 14 ); }
		if ( b.bumped ) { sound.bumper(); fx.burst( b.x, b.y, b.z, { n: 8, speed: 5 } ); view.kick( b.by ); }
		if ( b.sprung ) { sound.spring( stage.groups[ b.by ].spring ); fx.burst( b.x, b.y - 0.3, b.z, stage.theme === 'shrooms' ? { n: 22, speed: 3.4, up: 2.6, life: 1.5, g: 1.2, size: 0.07, colors: SPORES } : { n: 7, speed: 4, up: 1 } ); view.kick( b.by ); }
		if ( b.boosted ) { if ( ! power.pad ) { sound.pad(); fx.burst( b.x, b.y, b.z, { n: 10, speed: 5, colors: [ 0xff8a1f, 0xffe27a, 0xffffff ] } ); } power.pad = 0.18; power.on = Math.max( power.on, 0.5 ); }
		if ( b.warped ) { const o = b.warped.to; prev.x = b.x; prev.y = b.y; prev.z = b.z; sound.warp(); fx.burst( b.x, b.y, b.z, { n: 20, speed: 5, colors: [ 0xff8a1f, 0xffffff ] } ); face = cam.yaw = o.yaw; cam.snap = true; cam.turn.identity(); return; }
		if ( others.length ) { const h = bumps.step( b, others, now ); if ( h ) knocked( h ); }
		if ( mines.count && st === 'roll' && ! ghost && ! title && ( M.state.phase === 'play' || M.state.phase === 'lobby' ) ) {

			const i = mines.trip( b, T );
			if ( i >= 0 && mines.light( i, T ) && net ) for ( const id of net.others.keys() ) net.session.sendDirect( id, { k: 'mine', i, n: M.state.n } );

		}
		if ( st === 'roll' && M.state.phase === 'play' && stage.goal && throughGoal( stage.goal, prev.x, prev.y, prev.z, b.x, b.y, b.z ) ) {

			act( { type: 'goal', n: M.state.n, t: T } ); setState( 'in' ); sound.goal(); view.tape.visible = false;
			fx.burst( b.x, b.y + 1, b.z, { n: 90, speed: 9, up: 7, size: 0.16, life: 1.8, g: 9, colors: COLORS } );

		}
		if ( fallen( stage, b ) && st === 'roll' ) { setState( 'out' ); if ( ! title ) input.pad.hit( b.crushed ? 1 : 0.75 ); if ( b.crushed ) { sound.knock( 14 ); fx.burst( b.x, b.y, b.z, { n: 40, speed: 8, up: 2, colors: [ me.color, 0xffffff, 0xffd23f ] } ); } else sound.fall(); if ( M.state.phase === 'play' ) act( { type: 'fall', n: M.state.n } ); }

	}
	// (what my monkey just did, for the others to see: a number that's new each time, the act its last two bits)
	const came = { x: 0, y: 0, z: 0 }; // (where the ball was a picture ago)
	let deed = 0, way = null; // (way: where a phone's player means to go)
	const does = ( act ) => { mine.play( act ); deed = ( ( deed >> 2 ) + 1 & 1023 ) << 2 | act; };
	const knocked = ( h ) => { if ( h > 2.5 ) does( ACT.hit ); sound.knock( h + 3 ); input.pad.hit( h / 9 ); fx.burst( b.x, b.y + 0.3, b.z, { n: 10, speed: 5, colors: [ me.color, 0xffffff ] } ); };

	// (the stage that's next, built while there's nothing to steer: in the lobby, over the results)
	let ahead = ''; const soon = ( S ) => {

		const q = S.phase === 'lobby' ? ( S.pick < 0 ? null : [ S.pick, Math.max( 0, S.only ) ] ) : S.phase === 'results' && S.t > 1 ? S.list[ S.at + 1 ] : null; if ( ! q || title || ahead === q.join() ) return;
		ahead = q.join(); setTimeout( () => getStage( ...q ), 60 );

	};
	function frame( dt, now ) {

		const S = M.state, paused = net ? net.session.authority === null : false;
		soon( S );
		if ( ! title ) M.update( dt, paused );
		const key = S.phase === 'lobby' ? `L${ S.n }` : `${ S.course }:${ S.idx }:${ S.n }`;
		if ( key !== at ) { at = key; if ( S.phase === 'lobby' ) enter( - 1, 0 ); else enter( S.course, S.idx ); }
		if ( S.phase !== wasPhase ) { if ( S.phase === 'play' && wasPhase === 'ready' ) sound.go(); if ( S.phase === 'results' && S.players[ myId() ]?.done === null ) sound.over(); if ( S.phase === 'ready' ) beep = 3; wasPhase = S.phase; }
		if ( S.phase === 'ready' ) { const n = Math.ceil( READY - S.t - 0.5 ); if ( n < beep && n >= 0 && n < 3 ) sound.tick(); beep = Math.min( beep, n ); }
		const T = title ? now / 1000 : M.clock();
		stT += dt; ghost = Math.max( 0, ghost - dt );

		// (alone, at a stage's results: the mouse is free for its buttons, and taken again as the next begins)
		const choose = S.phase === 'results' && S.t > 1.6 && Object.keys( S.players ).length === 1;
		if ( choose && input.locked ) had = true; else if ( had && ! choose ) { had = false; if ( S.phase === 'ready' ) { input.wanted = true; input.lock(); } }
		input.wanted = ! title && S.phase !== 'final' && ! choose;
		if ( ! input.wanted ) input.unlock();
		if ( ! title ) { if ( S.phase === 'ready' ) input.gyro.settle(); else if ( S.phase === 'play' ) input.gyro.settled(); } // (however the phone's held as the first stage starts: that's level, for all of them)
		// ---- tipping the floor
		const inp = input.read( dt ), go = ! title && ( S.phase === 'lobby' || S.phase === 'play' ) && st === 'roll';
		// (on a track there's no turning, only across it: a phone tipped to a side goes that way, not the camera)
		const across = b.ride && go ? inp.steer : 0; if ( across ) inp.turn += input.gyro.turn * TURN * dt;
		// (held to a track: forward is on along it, wherever the camera has got to)
		const ahead = b.ride ? Math.atan2( b.head[ 0 ], b.head[ 1 ] ) : cam.yaw, s = Math.sin( ahead ), c = Math.cos( ahead ), ix = go ? Math.max( - 1, Math.min( 1, inp.x + across ) ) : 0, iy = go ? inp.y : 0, k = Math.min( 1, dt * 12 );
		tip.x += ( ix - tip.x ) * k; tip.y += ( iy - tip.y ) * k;
		b.look = cam.yaw; // (where down has turned, all of it's as the ball has it: physics.js's frame)
		lean.x = s * tip.y - c * tip.x; lean.z = c * tip.y + s * tip.x;

		// ---- jumping and boosting, if the host allows them
		const live = go && ! paused, was = power.wait;
		for ( const q in power ) power[ q ] = Math.max( 0, power[ q ] - dt );
		if ( was && ! power.wait && S.opts.boost && live ) sound.charged();
		if ( inp.jump && S.opts.jump && live ) power.hop = EAGER;
		if ( power.hop && live && jumpBall( b, S.opts.jump ) ) { power.hop = 0; does( S.opts.jump > 1 ? ACT.super : ACT.jump ); sound.jump( S.opts.jump > 1 ); fx.burst( b.x, b.y - 0.35, b.z, { n: S.opts.jump > 1 ? 14 : 7, speed: 4, up: 0.6 } ); }
		if ( inp.boost && S.opts.boost && live && ! power.wait ) { // (where it's steered; else on as it goes; else where she looks)

			const [ lx, , lz ] = toFrame( b, [ b.vx, b.vy, b.vz ] ), v = Math.hypot( lx, lz ), [ px, pz ] = Math.hypot( ix, iy ) > 0.2 ? [ s * iy - c * ix, c * iy + s * ix ] : v > 1 ? [ lx, lz ] : [ s, c ];
			boostBall( b, px, pz ); power.wait = CHARGE; power.on = 0.6; sound.boost(); fx.burst( b.x, b.y, b.z, { n: 12, speed: 5, colors: [ 0xff8a1f, 0xffe27a, 0xffffff ] } );

		}

		// (on a phone the ball goes round with the view, as in Fall Guys: steer.js. Not while thrown about, or round a loop)
		way = go && input.touch && ! power.flung && cam.wide < 0.2 ? meant( cam.yaw, ix, iy, input.gyro.state === 'on' ) : null;
		// ---- the ball, 120 steps a second
		const free = S.phase !== 'ready' || title, solid = [];
		if ( net && S.opts.collide && st === 'roll' && ! ghost && ( S.phase === 'lobby' || S.phase === 'play' ) ) for ( const o of net.others.values() ) if ( o.st?.s === 0 && o.st.n === S.n && o.shown && ! o.away ) solid.push( { id: o.id, ...o.shown } );
		acc = Math.min( acc + dt, 0.1 );
		for ( let t = T - acc; acc >= DT; acc -= DT, t += DT ) if ( free && ! paused && st !== 'dead' ) { step( t, solid, now ); for ( const o of solid ) { o.x += o.vx * DT; o.z += o.vz * DT; } } else { prev.x = b.x; prev.y = b.y; prev.z = b.z; }
		const f = acc / DT, x = prev.x + ( b.x - prev.x ) * f, y = prev.y + ( b.y - prev.y ) * f, z = prev.z + ( b.z - prev.z ) * f;
		for ( const o of mines.step( T ) ) { // ---- mines going off: seen by all, felt by whoever's near

			const far = Math.hypot( o.x - b.x, o.y - b.y, o.z - b.z ), hit = st === 'roll' && ! ghost && ! title && free && ! paused ? blast( b, o ) : 0;
			mineView.boom( o.x, o.y, o.z ); fx.burst( o.x, o.y + 0.3, o.z, { n: 26, speed: 9, up: 6, size: 0.13, life: 1, g: 14, colors: [ 0xffe27a, 0xff8a1f, 0x3a4152 ] } );
			sound.boom( Math.max( 0, 1 - far / 30 ) ); jolt = Math.max( jolt, 1 - far / ( BLAST * 2.4 ) );
			if ( hit > 0.1 ) { does( ACT.hit ); power.flung = 1.4; }

		}
		if ( jolt > shook + 0.04 ) input.pad.hit( jolt ); shook = jolt *= Math.exp( - 5 * dt ); // (a gamepad feels it: blows with its heavy motor, speed with its light one)
		// (out of lives: no more of this stage but to watch)
		if ( S.phase === 'play' && S.players[ myId() ]?.out && ( st === 'roll' || ( st === 'out' && stT > OUT ) ) ) setState( 'dead' );
		if ( st === 'out' && stT > OUT ) { place(); setState( 'roll' ); ghost = GHOST; cam.snap = true; }

		// ---- bananas
		for ( const i of Object.keys( gone ) ) delete gone[ i ];
		for ( const i of Object.keys( S.taken ) ) gone[ i ] = 1;
		if ( S.phase === 'lobby' ) for ( const [ i, t ] of playground ) if ( now - t < 6000 ) gone[ i ] = 1; else playground.delete( i );
		for ( const i of asked ) gone[ i ] = 1;
		if ( st === 'roll' && ! title && ( S.phase === 'play' || S.phase === 'lobby' ) ) stage.bananas.forEach( ( q, i ) => {

			if ( gone[ i ] || ! takes( q, came, b ) ) return;
			if ( S.phase === 'play' ) { asked.add( i ); act( { type: 'banana', n: S.n, i } ); } else playground.set( i, now );
			gone[ i ] = 1; sound.banana( q.worth > 1 ); fx.burst( q.x, q.y, q.z, { n: q.worth > 1 ? 24 : 9 } );

		} );
		came.x = b.x; came.y = b.y; came.z = b.z;
		view.update( T - DT, now / 1000, gone, false, dt, title ? 0 : b.open );
		trains.update( T - DT ); past.update( T - DT );
		for ( const c of stage.crossings ) { // (its bell, and the whistle as the train sets off)

			const n = c.on( T ) ? Math.floor( T * 2.6 ) : null, near = 1 - Math.hypot( c.x - b.x, c.z - b.z ) / 55; if ( n !== null && rung.get( c ) !== n && near > 0 && ! title && ! paused ) { sound.bell( near ); if ( rung.get( c ) == null ) sound.whistle( near ); } rung.set( c, n );

		}
		wind.update( stage.fans, T - DT ); twisters.update( stage.storms, T - DT ); sound.wind( st === 'roll' && ! title && ! paused ? Math.max( b.wind, stage.rush ? 0.2 : 0 ) : 0 );
		const lights = spores.update( stage, T - DT, dt, title ? null : cam.watch && net?.others.get( cam.watch )?.shown || b ); if ( lights ) sound.lamp();
		for ( const p of stage.puffballs ) { const n = puffAt( p, T - DT ).n, far = Math.hypot( p.x - b.x, p.z - b.z ); if ( burst.has( p ) && burst.get( p ) !== n && far < 34 && ! title && ! paused ) { sound.puff( 1 - far / 34 ); fx.burst( p.x, p.y + 1.2, p.z, { n: 26, speed: 7, up: 1.6, life: 1.1, g: 1, size: 0.12, colors: SPORES } ); } burst.set( p, n ); }
		candles.update( stage, T - DT, dt, cam.watch && net?.others.get( cam.watch )?.shown || b );
		for ( const [ gx, gy, gz ] of ghosts.update( stage.ghosts, T, dt, st === 'roll' && ! title ? b : null ) ) { sound.boo(); fx.burst( gx, gy, gz, { n: 16, speed: 3, up: 1.5, life: 1.1, g: - 2, colors: [ 0xdff1ff, 0x9fc4ff, 0xb48cff ] } ); jolt = Math.max( jolt, 0.35 ); }
 mineView.update( mines, stage.mines, T - DT, now / 1000, dt, b );

		// ---- everyone drawn
		const [ sx, , sz ] = toFrame( b, [ b.vx, b.vy, b.vz ] ), speed = Math.hypot( sx, sz ), cheer = st === 'in' || title;
		mine.visible = st !== 'dead'; mine.color = me.color; mine.character = me.character; dressed( mine, me, me.dyes[ me.character ] ); mine.alpha = ghost ? 0.45 + 0.25 * Math.sin( now / 60 ) : cam.clear < 0.4 && ! title ? 0.35 : 1;
		mine.update( { frame: b.frame, up: b.ride ? b.up : null, x, y, z, vx: b.vx, vy: b.vy, vz: b.vz, ground: b.ground || b.loop || ! free || b.air < 0.12, boost: power.on > 0, cheer: cheer && ( ! title || Math.sin( now / 2600 ) > 0.55 ), face: title || dressing || st === 'in' ? Math.atan2( camera.position.x - x, camera.position.z - z ) : face }, dt );
		if ( ! title && st === 'roll' ) trail.at( 'me', x, y, z, { speed: Math.hypot( speed, b.loop || b.ride ? b.vy : 0 ), boost: power.on > 0, color: me.color, turn: mine.turn } );
		if ( speed > 0.7 ) face = mine.yaw;
		sound.rolling( Math.hypot( speed, b.loop || b.ride ? b.vy : 0 ), ( b.ground || b.loop ) && st === 'roll' && free && ! title );
		if ( net ) {

			net.frame( now, dt, T, { p: [ b.x, b.y, b.z, free ? b.vx : 0, free ? b.vy : 0, free ? b.vz : 0 ].map( ( q ) => Math.round( q * 1000 ) / 1000 ), n: S.n, t: Math.round( T * 1000 ) / 1000, s: st === 'in' ? 2 : st === 'out' ? 3 : st === 'dead' ? 4 : ghost ? 1 : 0, f: Math.round( face * 100 ) / 100, g: b.ground || b.loop ? 1 : 0, b: power.on ? 1 : 0, a: deed, u: b.ride ? b.up.map( ( q ) => Math.round( q * 100 ) / 100 ) : 0, q: b.frame ? [ ...b.frame[ 1 ], ...b.frame[ 2 ] ].map( ( q ) => Math.round( q * 1000 ) / 1000 ) : 0 } );
			for ( const [ id, a ] of avatars ) if ( ! net.others.has( id ) ) { a.dispose(); avatars.delete( id ); }
			for ( const o of net.others.values() ) {

				let a = avatars.get( o.id );
				if ( ! a ) avatars.set( o.id, a = createAvatar( models, scene, o.character ) );
				a.character = o.character;
				a.visible = !! o.shown && o.st.n === S.n && o.st.s !== 4;
				if ( ! a.visible ) continue;
				a.color = /^#[0-9a-f]{6}$/i.test( o.color ?? '' ) ? o.color : '#cccccc'; dressed( a, o, o );
				const near = Math.hypot( o.shown.x - camera.position.x, o.shown.y - camera.position.y, o.shown.z - camera.position.z );
				a.alpha = o.away || o.st.s === 1 || near < 2.2 ? 0.4 : 1;
				if ( a.deed !== o.st.a ) { if ( a.deed !== undefined ) a.play( o.st.a & 3 ); a.deed = o.st.a; }
				a.update( { frame: frameOf( o.st.q ), up: Array.isArray( o.st.u ) && o.st.u.length === 3 && o.st.u.every( Number.isFinite ) ? o.st.u : null, ...o.shown, ground: !! o.st.g || S.phase === 'ready', boost: !! o.st.b, cheer: o.st.s === 2, face: o.st.f }, dt );
				if ( o.st.s < 2 && ! o.away ) trail.at( o.id, o.shown.x, o.shown.y, o.shown.z, { speed: Math.hypot( o.shown.vx, o.shown.vz ), boost: !! o.st.b, color: a.color, turn: a.turn } );

			}

		}
		if ( ! power.puff ) { // (what a boost leaves behind)

			power.puff = 0.045; const puff = ( x, y, z ) => fx.burst( x, y, z, { n: 2, speed: 1.4, up: 0.5, life: 0.5, colors: [ 0xff8a1f, 0xffe27a, me.color ] } );
			if ( power.on ) puff( x, y, z );
			if ( net ) for ( const o of net.others.values() ) if ( o.st?.b && o.shown && o.st.n === S.n && ! o.away ) puff( o.shown.x, o.shown.y, o.shown.z );

		}
		fx.update( dt ); trail.update( dt ); land.update( title ? null : b );

		// ---- the camera: behind the way she's going; the world leans with the floor
		let others = 0, tx = x, ty = y, tz = z, vx = sx, vz = sz, dist = 5.4, pitch = cam.pitch = Math.min( LOOK[ 1 ], Math.max( LOOK[ 0 ], cam.pitch + ( title ? 0 : inp.tilt ) ) );
		if ( ( st === 'dead' || ( st === 'in' && stT > 3 ) ) && net && S.phase === 'play' ) { // (done: watch whoever's still at it)

			const on = [ ...net.others.values() ].filter( ( o ) => o.shown && o.st.n === S.n && o.st.s < 2 && ! o.away && S.players[ o.id ]?.done === null && ! S.players[ o.id ].out );
			const w = watched( on, cam.watch, inp.pick ); others = on.length;
			if ( w ) { if ( cam.watch !== w.id ) { cam.watch = w.id; cam.y = w.shown.y; if ( Math.hypot( w.shown.vx, w.shown.vz ) > 1 ) cam.yaw = Math.atan2( w.shown.vx, w.shown.vz ); } tx = w.shown.x; ty = w.shown.y; tz = w.shown.z; vx = w.shown.vx; vz = w.shown.vz; } else if ( st === 'dead' ) cam.watch = null;

		}
		// (round a loop: further back, and not turned about as the ball comes over the top)
		cam.wide += ( ( b.loop && ! cam.watch ? 1 : 0 ) - cam.wide ) * Math.min( 1, dt * ( b.loop ? 9 : 2.5 ) ); dist += 5 * cam.wide;
		const watching = st === 'in' && ! cam.watch, v = Math.hypot( vx, vz );
		if ( title ) { cam.yaw = Math.PI + 0.5 * Math.sin( now / 9000 ); dist = 3.6; pitch = 0.16; }
		else if ( watching ) { cam.yaw += input.locked ? inp.turn : dt * 0.35; dist = 7; }
		else {

			cam.yaw += inp.turn;
			// (held to a track: it goes the way that goes, whoever turns it)
			if ( b.ride && ! cam.watch ) { const w = Math.atan2( b.head[ 0 ], b.head[ 1 ] ); if ( cam.head !== null ) cam.yaw += w - cam.head; cam.head = w; cam.yaw += Math.atan2( Math.sin( w - cam.yaw ), Math.cos( w - cam.yaw ) ) * Math.min( 1, dt * 4 ); } else cam.head = null;
			// (looking with the mouse: only the mouse turns it. Else it comes round behind)
			// (taken round by a tornado: not round and round with it, but toward where it'll throw her)
			const to = input.locked || b.ride || cam.watch ? null : viewTo( b );
			if ( to !== null ) cam.yaw += Math.atan2( Math.sin( to - cam.yaw ), Math.cos( to - cam.yaw ) ) * Math.min( 1, dt * 4 );
			else if ( v > 1.2 && ! inp.turn && ! input.locked && cam.wide < 0.2 && ! power.flung && ! b.ride ) { const d = Math.atan2( Math.sin( Math.atan2( vx, vz ) - cam.yaw ), Math.cos( Math.atan2( vx, vz ) - cam.yaw ) ); cam.yaw += d * Math.min( 1, dt * Math.min( 3, 0.5 + v * 0.22 ) * ( Math.abs( d ) > 2.5 ? 0.25 : 1 ) ); }

		}
		if ( S.phase === 'ready' && ! title ) { // (a sweep down over the stage to the start)

			const q = Math.min( 1, S.t / ( READY - 0.7 ) ), e = 1 - ( 1 - q ) ** 3; dist += ( 1 - e ) * 22; pitch += ( 1 - e ) * 0.5; cam.yaw = stage.start.yaw + ( 1 - e ) * 1.5;

		}
		if ( cam.snap ) { cam.y = ty; cam.snap = false; }
		const still = st === 'dead' && ! cam.watch, drop = st === 'out' || still; // (still: out, and nobody to watch)
		// (haunted: it turns over with the ball, and back)
		if ( b.frame && ! cam.watch ) want.setFromRotationMatrix( mat.makeBasis( X3.fromArray( b.frame[ 0 ] ), v3.fromArray( b.frame[ 1 ] ), Z3.fromArray( b.frame[ 2 ] ) ) ); else want.identity();
		if ( ! drop || cam.watch ) cam.turn.slerp( want, 1 - Math.exp( - 7.5 * dt ) );
		const over = ! b.ride && ( !! b.frame && ! cam.watch || cam.turn.angleTo( want ) > 0.004 );
		cam.y += ( Math.max( ty, stage.low + 3 ) - cam.y ) * Math.min( 1, dt * ( b.ride || over ? 40 : b.ground ? 14 : 9 ) );
		// (on a wall or a ceiling it leans over with the ball: its up is the track's)
		cam.up.lerp( v3.fromArray( b.ride && ! cam.watch && ! drop ? b.up : [ 0, 1, 0 ] ), Math.min( 1, dt * ( b.ride ? 10 : 4 ) ) ); if ( cam.up.lengthSq() < 0.02 ) cam.up.set( 0.3, 0.1, 0 ); cam.up.normalize();
		if ( over ) cam.up.copy( Y ).applyQuaternion( cam.turn );
		const pk = pitch - ( cam.watch ? 0 : tip.y * 0.1 * cam.leans ), cy = Math.cos( cam.yaw ), sy = Math.sin( cam.yaw ), U = cam.up;
		// (forward: the way it's turned to; on a track, that far round from the way the track goes, over the top of a loop too)
		if ( b.ride && ! cam.watch && ! drop ) fwd.fromArray( b.way ).applyAxisAngle( v3.fromArray( b.up ), Math.atan2( Math.sin( cam.yaw - Math.atan2( b.head[ 0 ], b.head[ 1 ] ) ), Math.cos( cam.yaw - Math.atan2( b.head[ 0 ], b.head[ 1 ] ) ) ) ); else fwd.set( sy, 0, cy );
		if ( over ) { fwd.applyQuaternion( cam.turn ); cam.off = 0; }
		cam.off = b.ride && ! cam.watch ? 1 : Math.max( 0, ( cam.off ?? 0 ) - dt * 1.5 ); // (off it again: not all at once)
		if ( cam.off && cam.on.dot( fwd ) > - 0.9 ) cam.on.lerp( fwd, Math.min( 1, dt * ( b.ride ? 16 : 6 ) ) ); else cam.on.copy( fwd );
		const on = cam.on.addScaledVector( U, - cam.on.dot( U ) ); if ( on.lengthSq() < 0.01 ) on.copy( fwd ).addScaledVector( U, - fwd.dot( U ) ); on.normalize();
		if ( ! drop ) {

			const eye = { x: tx + U.x * 0.6, y: cam.y + U.y * 0.6, z: tz + U.z * 0.6 }, q = Math.cos( pk ) * dist, h = Math.sin( pk ) * dist, to = { x: eye.x - on.x * q + U.x * h, y: eye.y - on.y * q + U.y * h, z: eye.z - on.z * q + U.z * h };
			// (a wall or a floor in between: nearer, at once; back out again gently)
			const f = title || S.phase === 'ready' ? 1 : Math.max( 0.16, clearWay( C, T, eye, to, b.open ) );
			cam.clear = f < cam.clear ? f : cam.clear + ( f - cam.clear ) * Math.min( 1, dt * 5 );
			camera.position.set( eye.x + ( to.x - eye.x ) * cam.clear, eye.y + ( to.y - eye.y ) * cam.clear, eye.z + ( to.z - eye.z ) * cam.clear );

		}
		upv.copy( U ).applyAxisAngle( on, cam.watch ? 0 : tip.x * 0.15 * cam.leans );
		camera.up.copy( upv );
		if ( ! still ) { const k = title ? 0.28 : 0.75; camera.lookAt( v3.set( tx + U.x * k, ( drop ? y : cam.y ) + U.y * k, tz + U.z * k ) ); }
		// (going fast, or whoever's watched is: speedfx.js)
		rush.update( dt, title || still || st === 'in' && ! cam.watch ? 0 : Math.hypot( vx, vz, ! cam.watch && b.loop || b.ride ? b.vy : 0 ), ! cam.watch && st === 'roll' && power.on > 0 ); rush.shake( camera ); input.pad.hum = title || paused || st !== 'roll' ? 0 : rush.rush ** 2;
		if ( jolt > 0.01 ) { const j = jolt * jolt * 0.05; camera.rotation.x += Math.sin( now * 0.071 ) * j; camera.rotation.z += Math.sin( now * 0.053 + 1 ) * j; }
		if ( title ) camera.setViewOffset( innerWidth, innerHeight, innerWidth > 800 ? - innerWidth * 0.17 : 0, innerWidth > 800 ? 0 : innerHeight * 0.24, innerWidth, innerHeight ); else if ( camera.view?.enabled ) camera.clearViewOffset();
		if ( ! still ) engine.light( tx, ty, tz );

		Object.assign( hud, { phase: title ? 'title' : S.phase, left: M.left(), t: S.t, speed, st, stT, paused, stage, charge: 1 - power.wait / CHARGE, watch: cam.watch ? net?.others.get( cam.watch )?.name : null, others } );

	}

	/** start over. Alone: the whole stage, its clock and bananas too; with others: back to the start, and it's a fall like any other */
	const reset = () => {

		const S = M.state;
		if ( S.phase === 'play' && Object.keys( S.players ).length < 2 ) { act( { type: 'again' } ); return; }
		if ( S.phase !== 'play' && S.phase !== 'lobby' || st !== 'roll' && st !== 'out' ) return;
		if ( st === 'roll' && S.phase === 'play' ) { const last = S.opts.lives && ( S.players[ myId() ]?.f ?? 0 ) + 1 >= S.opts.lives; act( { type: 'fall', n: S.n } ); if ( last ) { setState( 'out' ); return; } }
		place(); setState( 'roll' ); ghost = GHOST; cam.snap = true;

	};

	return {
		reset,
		M, act, frame, hud, camera, view, land, ball: b, cam, avatars, mine, input, trail,
		get mines() { return mines; },
		get stage() { return stage; },
		get myId() { return myId(); },
		get net() { return net; },
		get title() { return title; },
		set dressing( v ) { dressing = v; },
		play( link = null ) { net = link; title = false; at = ''; wasPhase = ''; if ( ! net ) M.start( null ); },
		stopped() { M.stop(); title = true; at = ''; for ( const a of avatars.values() ) a.dispose(); avatars.clear(); net = null; },
		direct( from, d ) {

			if ( d?.k === 'mine' ) { if ( net?.others.has( from ) && d.n === M.state.n && ( M.state.phase === 'play' || M.state.phase === 'lobby' ) && Number.isInteger( d.i ) ) mines?.light( d.i, M.clock() ); return; }
			const o = net?.others.get( from ); if ( d?.k !== 'bump' || ! o || ! M.state.opts.collide || st !== 'roll' || ghost || ( M.state.phase !== 'play' && M.state.phase !== 'lobby' ) ) return; const h = bumps.receive( from, d, b, performance.now() ); if ( h ) knocked( h );

		},
		/** the first stage, and every place's shaders, all at once, behind the loading screen (the other stages are built when they're near: soon) */
		async warm( say ) {

			const meadow = COURSES[ 0 ].stages.findIndex( ( q, k ) => getStage( 0, k ).warps.length || getStage( 0, k ).mines.length );
			say( 'Building the first stage' ); await new Promise( ( r ) => setTimeout( r ) ); enter( 0, Math.max( 0, meadow ) );
			mineView.boom( b.x, b.y, b.z ); fx.burst( b.x, b.y, b.z, { life: 9 } ); for ( const d of [ 0, 0, 2 ] ) trail.at( 'warm', b.x, b.y, b.z + d, { speed: 30, color: me.color } );
			say( 'Mixing the paint' ); const was = []; scene.traverse( ( q ) => { was.push( [ q, q.visible, q.frustumCulled ] ); const empty = q.geometry && ! q.geometry.attributes.position?.count; /* (its points come with a stage) */ q.visible = ! empty; q.frustumCulled = false; } );
			try { await engine.compile( ( e ) => say( `Mixing the paint: ${ Math.round( 100 * e.loaded / Math.max( 1, e.total ) ) }%` ) ); engine.render(); } finally { for ( const [ q, v, c ] of was ) { q.visible = v; q.frustumCulled = c; } }
			fx.update( 99 ); at = ''; frame( 0.001, performance.now() ); engine.render(); await engine.renderer.backend.device?.queue?.onSubmittedWorkDone(); // (or the title would stand still for it)

		}
	};

}
