// The game: my ball on the match's stage, everyone else's, the camera, what's picked up and won. The match (match.js)
// says which stage and what time it is; my own ball is only ever moved here, so it answers at once.
import * as THREE from 'three/webgpu';
import { createLand } from '../render/land.js';
import { createStageView } from '../render/stage-view.js';
import { createAvatar } from '../render/avatar.js';
import { createFx } from '../render/fx.js';
import { COURSES, getStage } from './levels.js';
import { startSpot } from './stage.js';
import { createCollider, newBall, stepBall, throughGoal, R, DT } from './physics.js';
import { createMatch, READY } from './match.js';
import { createBumps } from './bump.js';
import { sound } from './audio.js';

export const COLORS = [ '#ff4d5e', '#2f9bff', '#ffc21f', '#34c759', '#b45cff', '#ff8a2b', '#25d0c8', '#ff6fb5' ];
const OUT = 1.2, GHOST = 1.6; // s: falling, before being put back; then not to be bumped

export function createGame( { engine, models, input, me } ) {

	const { scene, camera } = engine, land = createLand( scene ), view = createStageView( scene ), fx = createFx( scene );
	const mine = createAvatar( models, scene ), avatars = new Map();
	let net = null, title = true;
	const members = () => ( net ? net.session.members.map( ( m ) => ( { id: m.id, active: m.id === net.session.me ? true : !! net.session.status.get( m.id )?.active } ) ) : [ { id: 'me', active: true } ] );
	const myId = () => net?.session.me ?? 'me';
	const M = createMatch( { roster: members, stage: ( c, i ) => getStage( c, i ), stages: ( c ) => COURSES[ c ]?.stages.length ?? 0 } );
	const act = ( a ) => ( net ? net.act( a ) : M.act( 'me', a, { ownerId: 'me' } ) );

	// ---- my ball
	const b = newBall(), prev = { x: 0, y: 0, z: 0 }, lean = { x: 0, z: 0 }, tip = { x: 0, y: 0 };
	let stage = null, C = null, at = '', st = 'wait', stT = 0, ghost = 0, acc = 0, asked = new Set(), playground = new Map(), wasPhase = '', beep = 9, face = 0;
	const bumps = createBumps( { send: ( id, d ) => net?.session.sendDirect( id, d ) } );
	const cam = { yaw: 0, y: 0, pitch: 0.36, dist: 5.4, pos: new THREE.Vector3(), look: new THREE.Vector3(), snap: true, watch: null };
	const place = () => {

		const order = net ? [ ...net.session.members ].sort( ( p, q ) => p.order - q.order ).findIndex( ( m ) => m.id === net.session.me ) : 0, s = startSpot( stage, Math.max( 0, order ) );
		Object.assign( b, newBall( s.x, s.y, s.z ) ); Object.assign( prev, { x: b.x, y: b.y, z: b.z } );
		face = cam.yaw = s.yaw; cam.y = b.y; lean.x = lean.z = 0;

	};
	const setState = ( s ) => { st = s; stT = 0; };
	const enter = ( course, i ) => {

		stage = getStage( course, i ); C = createCollider( stage );
		const T = engine.theme( stage.theme );
		land.set( T ); land.under( stage ); view.set( stage );
		place(); setState( 'roll' ); ghost = 0; asked = new Set(); playground = new Map(); cam.snap = true; cam.watch = null; view.tape.visible = true;

	};
	const gone = {}; // (bananas not to be drawn: taken, or asked for by me)

	const hud = { phase: 'title', time: 0, clock: 0, speed: 0, st: 'roll', msg: '' };
	const v3 = new THREE.Vector3(), upv = new THREE.Vector3(), fwd = new THREE.Vector3();

	function step( T, others, now ) {

		prev.x = b.x; prev.y = b.y; prev.z = b.z;
		if ( st === 'in' ) { // (through the goal: on a little, then up and away)

			const k = Math.exp( - 2.2 * DT ); b.vx *= k; b.vz *= k;
			if ( stT < 0.8 ) stepBall( C, b, { x: 0, z: 0 }, T ); else { b.vy += ( 9 - b.vy ) * DT * 2; b.x += b.vx * DT; b.y = Math.min( b.y + b.vy * DT, stage.goal.y + 90 ); b.z += b.vz * DT; b.ground = false; }
			return;

		}
		stepBall( C, b, lean, T );
		if ( b.hit > 2.2 ) sound.knock( b.hit );
		if ( b.bumped ) { sound.bumper(); fx.burst( b.x, b.y, b.z, { n: 8, speed: 5 } ); let k = 0, d = Infinity; stage.groups.forEach( ( g, i ) => { const q = Math.hypot( g.x - b.x, g.z - b.z ); if ( g.bouncy && q < d ) { d = q; k = i; } } ); view.kick( k ); }
		if ( others.length ) { const h = bumps.step( b, others, now ); if ( h ) knocked( h ); }
		if ( st === 'roll' && M.state.phase === 'play' && stage.goal && throughGoal( stage.goal, prev.x, prev.y, prev.z, b.x, b.y, b.z ) ) {

			act( { type: 'goal', n: M.state.n, t: T } ); setState( 'in' ); sound.goal(); view.tape.visible = false;
			fx.burst( b.x, b.y + 1, b.z, { n: 90, speed: 9, up: 7, size: 0.16, life: 1.8, g: 9, colors: COLORS } );

		}
		if ( b.y < stage.low && st === 'roll' ) { setState( 'out' ); sound.fall(); if ( M.state.phase === 'play' ) act( { type: 'fall', n: M.state.n } ); }

	}
	const knocked = ( h ) => { sound.knock( h + 3 ); fx.burst( b.x, b.y + 0.3, b.z, { n: 10, speed: 5, colors: [ me.color, 0xffffff ] } ); };

	function frame( dt, now ) {

		const S = M.state, paused = net ? net.session.authority === null : false;
		if ( ! title ) M.update( dt, paused );
		const key = S.phase === 'lobby' ? `L${ S.n }` : `${ S.course }:${ S.idx }:${ S.n }`;
		if ( key !== at ) { at = key; if ( S.phase === 'lobby' ) enter( - 1, 0 ); else enter( S.course, S.idx ); }
		if ( S.phase !== wasPhase ) { if ( S.phase === 'play' && wasPhase === 'ready' ) sound.go(); if ( S.phase === 'results' && S.players[ myId() ]?.done === null ) sound.over(); if ( S.phase === 'ready' ) beep = 3; wasPhase = S.phase; }
		if ( S.phase === 'ready' ) { const n = Math.ceil( READY - S.t - 0.5 ); if ( n < beep && n >= 0 && n < 3 ) sound.tick(); beep = Math.min( beep, n ); }
		const T = title ? now / 1000 : M.clock();
		stT += dt; ghost = Math.max( 0, ghost - dt );

		// ---- tipping the floor
		const inp = input.read( dt ), go = ! title && ( S.phase === 'lobby' || S.phase === 'play' ) && st === 'roll';
		const s = Math.sin( cam.yaw ), c = Math.cos( cam.yaw ), ix = go ? inp.x : 0, iy = go ? inp.y : 0, k = Math.min( 1, dt * 12 );
		tip.x += ( ix - tip.x ) * k; tip.y += ( iy - tip.y ) * k;
		lean.x = s * tip.y - c * tip.x; lean.z = c * tip.y + s * tip.x;

		// ---- the ball, 120 steps a second
		const free = S.phase !== 'ready' || title, solid = [];
		if ( net && S.opts.collide && st === 'roll' && ! ghost && ( S.phase === 'lobby' || S.phase === 'play' ) ) for ( const o of net.others.values() ) if ( o.st?.s === 0 && o.st.n === S.n && o.shown && ! o.away ) solid.push( { id: o.id, ...o.shown } );
		acc = Math.min( acc + dt, 0.1 );
		for ( let t = T - acc; acc >= DT; acc -= DT, t += DT ) if ( free && ! paused ) { step( t, solid, now ); for ( const o of solid ) { o.x += o.vx * DT; o.z += o.vz * DT; } } else { prev.x = b.x; prev.y = b.y; prev.z = b.z; }
		const f = acc / DT, x = prev.x + ( b.x - prev.x ) * f, y = prev.y + ( b.y - prev.y ) * f, z = prev.z + ( b.z - prev.z ) * f;
		if ( st === 'out' && stT > OUT ) { place(); setState( 'roll' ); ghost = GHOST; cam.snap = true; }

		// ---- bananas
		for ( const i of Object.keys( gone ) ) delete gone[ i ];
		for ( const i of Object.keys( S.taken ) ) gone[ i ] = 1;
		if ( S.phase === 'lobby' ) for ( const [ i, t ] of playground ) if ( now - t < 6000 ) gone[ i ] = 1; else playground.delete( i );
		for ( const i of asked ) gone[ i ] = 1;
		if ( st === 'roll' && ! title && ( S.phase === 'play' || S.phase === 'lobby' ) ) stage.bananas.forEach( ( q, i ) => {

			if ( gone[ i ] || Math.hypot( q.x - b.x, ( q.y - b.y ) * 0.8, q.z - b.z ) > R + 0.45 + ( q.worth > 1 ? 0.2 : 0 ) ) return;
			if ( S.phase === 'play' ) { asked.add( i ); act( { type: 'banana', n: S.n, i } ); } else playground.set( i, now );
			gone[ i ] = 1; sound.banana( q.worth > 1 ); fx.burst( q.x, q.y, q.z, { n: q.worth > 1 ? 24 : 9 } );

		} );
		view.update( T - DT, now / 1000, gone, false, dt );

		// ---- everyone drawn
		const speed = Math.hypot( b.vx, b.vz ), cheer = st === 'in' || title;
		mine.color = me.color; mine.alpha = ghost ? 0.45 + 0.25 * Math.sin( now / 60 ) : 1;
		mine.update( { x, y, z, vx: b.vx, vy: b.vy, vz: b.vz, ground: b.ground || ! free || b.air < 0.12, cheer: cheer && ( ! title || Math.sin( now / 2600 ) > 0.55 ), face: title || st === 'in' ? Math.atan2( camera.position.x - x, camera.position.z - z ) : face }, dt );
		if ( speed > 0.7 ) face = mine.yaw;
		sound.rolling( speed, b.ground && st === 'roll' && free && ! title );
		if ( net ) {

			net.frame( now, dt, T, { p: [ b.x, b.y, b.z, free ? b.vx : 0, free ? b.vy : 0, free ? b.vz : 0 ].map( ( q ) => Math.round( q * 1000 ) / 1000 ), n: S.n, t: Math.round( T * 1000 ) / 1000, s: st === 'in' ? 2 : st === 'out' ? 3 : ghost ? 1 : 0, f: Math.round( face * 100 ) / 100, g: b.ground ? 1 : 0 } );
			for ( const [ id, a ] of avatars ) if ( ! net.others.has( id ) ) { a.dispose(); avatars.delete( id ); }
			for ( const o of net.others.values() ) {

				let a = avatars.get( o.id );
				if ( ! a ) avatars.set( o.id, a = createAvatar( models, scene ) );
				a.visible = !! o.shown && o.st.n === S.n;
				if ( ! a.visible ) continue;
				a.color = /^#[0-9a-f]{6}$/i.test( o.color ?? '' ) ? o.color : '#cccccc';
				const near = Math.hypot( o.shown.x - camera.position.x, o.shown.y - camera.position.y, o.shown.z - camera.position.z );
				a.alpha = o.away || o.st.s === 1 || near < 2.2 ? 0.4 : 1;
				a.update( { ...o.shown, ground: !! o.st.g || S.phase === 'ready', cheer: o.st.s === 2, face: o.st.f }, dt );

			}

		}
		fx.update( dt );

		// ---- the camera: behind the way she's going; the world leans with the floor
		let tx = x, ty = y, tz = z, vx = b.vx, vz = b.vz, dist = 5.4, pitch = 0.36;
		if ( st === 'in' && stT > 3 && net && S.phase === 'play' ) { // (done: watch whoever's still at it)

			const on = [ ...net.others.values() ].filter( ( o ) => o.shown && o.st.n === S.n && o.st.s < 2 && ! o.away && S.players[ o.id ]?.done === null );
			const w = on.find( ( o ) => o.id === cam.watch ) ?? on[ 0 ];
			if ( w ) { if ( cam.watch !== w.id ) { cam.watch = w.id; cam.y = w.shown.y; } tx = w.shown.x; ty = w.shown.y; tz = w.shown.z; vx = w.shown.vx; vz = w.shown.vz; }

		}
		const watching = st === 'in' && ! cam.watch, v = Math.hypot( vx, vz );
		if ( title ) { cam.yaw = Math.PI + 0.5 * Math.sin( now / 9000 ); dist = 3.6; pitch = 0.16; }
		else if ( watching ) { cam.yaw += dt * 0.35; dist = 7; pitch = 0.3; }
		else {

			cam.yaw += inp.turn;
			if ( v > 1.2 && ! inp.turn ) { const d = Math.atan2( Math.sin( Math.atan2( vx, vz ) - cam.yaw ), Math.cos( Math.atan2( vx, vz ) - cam.yaw ) ); cam.yaw += d * Math.min( 1, dt * Math.min( 3, 0.5 + v * 0.22 ) * ( Math.abs( d ) > 2.5 ? 0.25 : 1 ) ); }

		}
		if ( S.phase === 'ready' && ! title ) { // (a sweep down over the stage to the start)

			const q = Math.min( 1, S.t / ( READY - 0.7 ) ), e = 1 - ( 1 - q ) ** 3; dist += ( 1 - e ) * 22; pitch += ( 1 - e ) * 0.5; cam.yaw = stage.start.yaw + ( 1 - e ) * 1.5;

		}
		if ( cam.snap ) { cam.y = ty; cam.snap = false; }
		const drop = st === 'out';
		cam.y += ( Math.max( ty, stage.low + 3 ) - cam.y ) * Math.min( 1, dt * ( b.ground ? 14 : 9 ) );
		const pk = pitch - ( cam.watch ? 0 : tip.y * 0.13 ), cy = Math.cos( cam.yaw ), sy = Math.sin( cam.yaw );
		if ( ! drop ) camera.position.set( tx - sy * Math.cos( pk ) * dist, cam.y + 0.6 + Math.sin( pk ) * dist, tz - cy * Math.cos( pk ) * dist );
		upv.set( 0, 1, 0 ); fwd.set( sy, 0, cy ); upv.applyAxisAngle( fwd, cam.watch ? 0 : tip.x * 0.15 );
		camera.up.copy( upv );
		camera.lookAt( v3.set( tx, ( drop ? y : cam.y ) + ( title ? 0.28 : 0.75 ), tz ) );
		if ( title ) camera.setViewOffset( innerWidth, innerHeight, innerWidth > 800 ? - innerWidth * 0.17 : 0, innerWidth > 800 ? 0 : innerHeight * 0.24, innerWidth, innerHeight ); else if ( camera.view?.enabled ) camera.clearViewOffset();
		engine.light( tx, ty, tz );

		Object.assign( hud, { phase: title ? 'title' : S.phase, left: M.left(), t: S.t, speed, st, stT, paused, stage, watch: cam.watch ? net?.others.get( cam.watch )?.name : null } );

	}

	return {
		M, act, frame, hud, camera, view, land, ball: b, cam, avatars, mine, input,
		get myId() { return myId(); },
		get net() { return net; },
		get title() { return title; },
		play( link = null ) { net = link; title = false; at = ''; wasPhase = ''; if ( ! net ) M.start( null ); },
		stopped() { M.stop(); title = true; at = ''; for ( const a of avatars.values() ) a.dispose(); avatars.clear(); net = null; },
		direct( from, d ) { const o = net?.others.get( from ); if ( d?.k !== 'bump' || ! o || ! M.state.opts.collide || st !== 'roll' || ghost || ( M.state.phase !== 'play' && M.state.phase !== 'lobby' ) ) return; const h = bumps.receive( from, d, b, performance.now() ); if ( h ) knocked( h ); },
		/** every place's materials used once, behind the loading screen */
		async warm( say ) { for ( const [ i, c ] of COURSES.entries() ) { say( `Building ${ c.name }` ); at = '-'; enter( i, i === 0 ? 5 : 3 ); fx.burst( b.x, b.y, b.z, { life: 9 } ); frame( 0.001, performance.now() ); engine.render(); await new Promise( ( r ) => setTimeout( r, 20 ) ); } fx.update( 99 ); at = ''; }
	};

}
