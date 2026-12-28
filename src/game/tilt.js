// Turning by the phone itself, held like a steering wheel (or flat): its right edge dipped turns right, for as long as it is. And if wanted
// (t.rolls = true) rolling by it, as if it were the floor: its top tipped away rolls ahead, towards you back; from how it's held when level. That's found once, as the first stage
// is about to begin, and then stays for every stage: whoever's still tipped as another begins hasn't meant that to be level.
//   t.settle() (again and again while they get ready), t.settled() (off they go: it stays), t.level() (as it's held now, for good: → it, to be kept), t.fix( it ) (one kept; null: to be found again)
//   const t = createTilt();   t.start( tapped ) (tapped: from a tap on a button; an iPhone only lets us ask then), t.stop();   t.turn   − 1 (left) … 1 (right);   t.roll   − 1 (back) … 1 (ahead)
//   t.set = { turn, roll (how strongly: 1 the usual), tip (how far it's tipped for all of it, degrees: 30) }
//   t.state   'off' | 'asking' | 'tap' (an iPhone: at the next tap) | 'on' | 'denied' | 'none' (no such sensor, or not on https)
import { outerPage } from '../ui/outer.js';

const DEG = Math.PI / 180, DEAD = 3 * DEG; // (rolling takes two thirds of the tip that turning does)

/** how far the picture's right edge is dipped (rad), from which way is up along the phone's own right and top, and how the picture's turned on it (degrees) */
export const dip = ( x, y, angle = 0 ) => Math.asin( Math.max( - 1, Math.min( 1, y * Math.sin( angle * DEG ) - x * Math.cos( angle * DEG ) ) ) );
/** …the same from the orientation sensor's angles (degrees) */
export const lean = ( beta, gamma, angle = 0 ) => dip( - Math.cos( beta * DEG ) * Math.sin( gamma * DEG ), Math.sin( beta * DEG ), angle );
/** how far the picture leans back (rad: 0 flat on a table, a quarter turn upright), from which way is up along the phone's right, its top and out of its glass */
export const pitchOf = ( x, y, z, angle = 0 ) => Math.atan2( x * Math.sin( angle * DEG ) + y * Math.cos( angle * DEG ), z );
/** …and how hard that rolls, from how it's held when level */
export const rollOf = ( pitch, level, tip = 30 ) => { const l = Math.atan2( Math.sin( level - pitch ), Math.cos( level - pitch ) ); return Math.sign( l ) * Math.min( 1, Math.max( 0, Math.abs( l ) - DEAD ) / ( tip * DEG * 2 / 3 - DEAD ) ); };
/** …and how hard that turns: not at all when nearly level, gently at first */
export const turnOf = ( l, tip = 30 ) => Math.sign( l ) * Math.min( 1, Math.max( 0, Math.abs( l ) - DEAD ) / ( tip * DEG - DEAD ) ) ** 1.3;

export const USUAL = { turn: 1, roll: 1, tip: 30 };

export function createTilt() {

	let state = 'off', turn = 0, run = 0, told = 0, pitch = null, calm = null, level = null, sure = false; const set = { ...USUAL };
	// (in the sideways frame the outer page may be the one that's told: both are asked)
	const outer = outerPage(), pages = outer ? [ window, outer ] : [ window ];
	const angle = () => ( ( outer ?? window ).screen.orientation?.angle ?? ( outer ?? window ).orientation ?? 0 ) + ( outer?.sideways.turned ? 90 : 0 );
	const heard = () => { if ( state === 'asking' || state === 'none' ) state = 'on'; };
	const toward = ( a, b, k ) => a + Math.atan2( Math.sin( b - a ), Math.cos( b - a ) ) * k;
	const held = ( p ) => { pitch = p; calm = calm === null ? p : toward( calm, p, 0.1 ); level ??= p; };
	const onAngles = ( e ) => { if ( ! Number.isFinite( e.beta ) || ! Number.isFinite( e.gamma ) ) return; heard(); told = performance.now(); const a = angle(), b = e.beta * DEG, g = e.gamma * DEG; turn = turnOf( lean( e.beta, e.gamma, a ), set.tip ); held( pitchOf( - Math.cos( b ) * Math.sin( g ), Math.sin( b ), Math.cos( b ) * Math.cos( g ), a ) ); };
	// (a phone that has no angles to give — one that does tells none while it's held quite still — may still feel which way is down. Not an iPhone or iPad: they have the angles, and this the other way round)
	const onPull = ( e ) => {

		const g = e.accelerationIncludingGravity; if ( ! g || ! Number.isFinite( g.x ) || told ) return; // (one or the other, never by turns: they don't agree to the degree)
		const l = Math.hypot( g.x, g.y, g.z ); if ( l < 4 ) return;
		const p = pitchOf( g.x, g.y, g.z, angle() ), was = pitch ?? p;
		heard(); turn += ( turnOf( dip( g.x / l, g.y / l, angle() ), set.tip ) - turn ) * 0.3; held( toward( was, p, 0.3 ) );

	};
	const apple = /iPhone|iPad|iPod/.test( navigator.userAgent ) || /Mac/.test( navigator.userAgent ) && navigator.maxTouchPoints > 1;
	const later = () => { if ( state === 'tap' ) start( true ); };
	const stop = () => { run ++; state = 'off'; turn = 0; told = 0; pitch = calm = null; if ( ! sure ) level = null; removeEventListener( 'click', later, true ); for ( const w of pages ) { w.removeEventListener( 'deviceorientation', onAngles ); w.removeEventListener( 'devicemotion', onPull ); } };
	const start = async ( tapped ) => {

		stop(); const me = run, D = window.DeviceOrientationEvent, wait = () => { state = 'tap'; addEventListener( 'click', later, true ); };
		state = 'asking';
		if ( D?.requestPermission ) {

			if ( ! tapped ) { wait(); return; }
			let r; try { r = await D.requestPermission(); } catch { r = 'tap'; } // (it didn't count that as a tap: at the next one)
			if ( me !== run ) return;
			if ( r === 'tap' ) { wait(); return; }
			if ( r !== 'granted' ) { state = 'denied'; return; }

		}
		for ( const w of pages ) { w.addEventListener( 'deviceorientation', onAngles ); if ( ! apple ) w.addEventListener( 'devicemotion', onPull ); }
		setTimeout( () => { if ( me === run && state === 'asking' ) state = 'none'; }, 2000 );

	};
	return { set, rolls: false, settle() { if ( ! sure && calm !== null ) level = calm; }, settled() { if ( calm !== null ) sure = true; }, level() { if ( calm !== null ) { level = calm; sure = true; } return level; }, fix( v ) { level = v ?? calm; sure = v !== null; }, get roll() { return state === 'on' && this.rolls && pitch !== null ? Math.max( - 1, Math.min( 1, rollOf( pitch, level, set.tip ) * set.roll ) ) : 0; }, get state() { return state; }, get turn() { return state === 'on' ? turn * set.turn : 0; }, start, stop };

}
