// A phone held upright: the game lies wide in it, thumbs land where they should, tilting turns the right way, and an iPhone's question is asked
// from a real tap. No window: node tools/sideways.mjs [--out=prefix]   (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
const out = process.argv.find( ( a ) => a.startsWith( '--out=' ) )?.slice( 6 ), bad = [], W = 390, H = 844;
const ok = ( v, what ) => { console.log( ( v ? '  ok   ' : '  FAIL ' ) + what ); if ( ! v ) bad.push( what ); };
const c = await openChrome( { size: '900,900', limit: 140, soft: true, flags: [ '--mute-audio' ] } );
try {

	const t = await c.tab( 'about:blank' ), size = ( w, h ) => t.send( 'Emulation.setDeviceMetricsOverride', { width: w, height: h, screenWidth: w, screenHeight: h, deviceScaleFactor: 1, mobile: true, screenOrientation: w < h ? { type: 'portraitPrimary', angle: 0 } : { type: 'landscapePrimary', angle: 90 } } );
	await size( W, H ); await t.send( 'Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 } ); await t.send( 'Page.enable' );
	// (as an iPhone does it: only from a tap that counts)
	await t.send( 'Page.addScriptToEvaluateOnNewDocument', { source: `DeviceOrientationEvent.requestPermission = async () => { window.asked = ( window.asked ?? 0 ) + 1; if ( ! navigator.userActivation.isActive ) throw new Error( 'no tap' ); return 'granted'; }; ScreenOrientation.prototype.lock = async ( way ) => { ( window.locks ??= [] ).push( way ); };` } );
	await t.send( 'Page.navigate', { url: 'http://localhost:5181/?webgl&t=loop&name=Monkey' } );
	const F = `document.querySelector( 'iframe' ).contentWindow`; await t.until( `!! document.querySelector( 'iframe' ) && !! ${ F }.__mr`, 60000 );
	const g = ( x ) => t.ev( `${ F }.eval( ${ JSON.stringify( x ) } )` ), shot = ( n ) => out && t.shot( `${ out }-${ n }.png` );
	await g( `__mr.engine.scale = 0.4, __mr.engine.resize(), 1` );
	let turned = true; const at = ( x, y, id = 1 ) => ( turned ? { x: W - y, y: x, id } : { x, y, id } ); // (a place in the game's picture → on the glass)
	const touch = ( type, ...p ) => t.send( 'Input.dispatchTouchEvent', { type, touchPoints: p } );
	const tap = async ( s ) => { await g( `document.querySelector( ${ JSON.stringify( s ) } ).scrollIntoView( { block: 'center' } ), 1` ); const [ x, y ] = await g( `( ( b ) => [ b.left + b.width / 2, b.top + b.height / 2 ] )( document.querySelector( ${ JSON.stringify( s ) } ).getBoundingClientRect() )` ); await touch( 'touchStart', at( x, y ) ); await touch( 'touchEnd' ); await sleep( 350 ); };
	ok( await g( `innerWidth === ${ H } && innerHeight === ${ W } && document.body.classList.contains( 'touch' )` ), 'held upright: the game is wide' ); await shot( 'title' );
	ok( await g( `! window.asked && __mr.G.input.gyro.state === 'tap'` ), 'tilting is the usual, but nothing\'s asked before a tap' );
	await tap( '#menu-btn' ); ok( await g( `! document.querySelector( '#menu' ).hidden` ), 'a tap lands on the button it\'s on' ); ok( await t.ev( '!! document.fullscreenElement' ), 'and the first one goes full screen' ); ok( await t.ev( `String( window.locks ) === 'landscape-primary'` ), 'held the one way up, not either' );
	const tilt = ( beta, gamma ) => g( `( () => { for ( let k = 0; k < 90; k ++ ) dispatchEvent( new DeviceOrientationEvent( 'deviceorientation', { alpha: 0, beta: ${ beta }, gamma: ${ gamma } } ) ); } )(), __mr.G.input.gyro.turn + 0` );
	await tilt( 0, 0 ); await sleep( 200 ); ok( await g( `window.asked === 1 && __mr.G.input.gyro.state === 'on'` ), 'the first tap asked, and it\'s on' );
	await tap( '[data-a=gyro]' ); ok( await g( `__mr.G.input.gyro.state === 'off'` ), 'the switch turns it off' );
	await tap( '[data-a=gyro]' ); await tilt( 0, 0 ); await sleep( 200 ); ok( await g( `window.asked === 2 && __mr.G.input.gyro.state === 'on' && document.querySelector( '[data-a=gyro]' ).ariaChecked === 'true'` ), 'and on again' ); await shot( 'menu' );
	// (the picture's right is the phone's bottom: its top lifted, the picture's right edge dips)
	ok( await tilt( 20, 0 ) > 0.3 && await tilt( - 20, 0 ) < - 0.3 && Math.abs( await tilt( 0, 0 ) ) < 1e-9 && Math.abs( await tilt( 0, - 40 ) ) < 1e-9, 'tilts right, left and not at all' );
	await tap( '[data-a=resume]' ); await tap( '[data-a=solo]' ); await tap( '[data-a=start]' ); await g( '1' ); await t.until( `${ F }.__mr.G.M.state.phase === 'play'`, 30000 ); await sleep( 400 );
	ok( await g( `[ ...document.querySelectorAll( '.stick' ) ].every( ( s ) => s.hidden )` ), 'tilting: no sticks' ); await g( `localStorage.removeItem( 'x' ), __mr.G.input.bare = false, __mr.G.input.gyro.rolls = false, 1` ); await sleep( 200 );
	await touch( 'touchStart', at( 90, 300 ) ); await touch( 'touchMove', at( 90, 240 ) ); await sleep( 900 ); const v = await g( `( { z: __mr.G.ball.vz, x: __mr.G.ball.vx } )` ); await shot( 'stage' ); await touch( 'touchEnd' );
	ok( v.z > 1.2 && Math.abs( v.x ) < 0.6, `left thumb up the picture: rolls ahead (${ v.z.toFixed( 1 ) }, ${ v.x.toFixed( 1 ) } m/s)` );
	const yaw = () => g( '__mr.G.cam.yaw' ), a = await yaw(); await tilt( 30, 0 ); await sleep( 700 ); const b = await yaw(); ok( b < a - 0.1, `tilted right: turns right (${ ( b - a ).toFixed( 2 ) } rad)` ); await tilt( 0, 0 );
	// rolling by it: held at 45°, then its top (the phone's right side, as it's turned) tipped away, and back
	await tap( '#menu-btn' ); await tap( '[data-a=gyroRoll]' ); await tilt( 0, - 45 ); await tap( '[data-a=gyroLevel]' ); await shot( 'rolls' ); ok( await g( `Math.abs( JSON.parse( localStorage.getItem( 'monkey-roll.gyroLevel' ) ) - Math.PI / 4 ) < 0.02` ), 'set as level, and kept' ); await tap( '[data-a=resume]' ); await sleep( 200 );
	const rolled = async ( gamma ) => { await tilt( 0, gamma ); await sleep( 500 ); await g( `Object.assign( __mr.G.ball, { vx: 0, vz: 0 }, __mr.G.hud.stage.start, { y: __mr.G.hud.stage.start.y + 0.5 } ), __mr.G.cam.yaw = 0, 1` ); await sleep( 600 ); return g( '__mr.G.ball.vz' ); };
	const f = await rolled( - 25 ), l = await rolled( - 45 ), r = await rolled( - 65 ); ok( f > 0.8 && Math.abs( l ) < 0.1 && r < - 0.8, `tipped away, level, towards you: ${ [ f, l, r ].map( ( q ) => q.toFixed( 1 ) ) } m/s` ); await tilt( 0, - 45 );
	// (begun again while still tipped away: level's where it was)
	await tilt( 0, - 25 ); const n0 = await g( '__mr.G.M.state.n' ); await tap( '#reset-btn' ); await t.until( `${ F }.__mr.G.M.state.n > ${ n0 } && ${ F }.__mr.G.M.state.phase === 'play'`, 15000 );
	const still = await g( '__mr.G.input.gyro.roll + 0' ); await tilt( 0, - 45 ); const back = await g( '__mr.G.input.gyro.roll + 0' ); ok( still > 0.8 && Math.abs( back ) < 0.01, `the next stage begun while tipped away: level hasn't moved (${ still.toFixed( 2 ) }, ${ back.toFixed( 2 ) })` );
	// (rolling, and turned: the ball goes round with the view, not on the old way)
	await tilt( 0, - 45 ); await g( `Object.assign( __mr.G.ball, { vx: 0, vz: 6 }, __mr.G.hud.stage.start, { y: __mr.G.hud.stage.start.y + 0.5 } ), __mr.G.cam.yaw = 0, 1` ); await tilt( 14, - 45 ); await sleep( 500 );
	const w = await g( `( { v: Math.hypot( __mr.G.ball.vx, __mr.G.ball.vz ), way: Math.atan2( __mr.G.ball.vx, __mr.G.ball.vz ), yaw: __mr.G.cam.yaw } )` ); ok( w.yaw < - 0.1 && Math.abs( w.way - w.yaw ) < 0.35 && w.v > 3.5, `tilted while rolling: the ball turns too (view ${ w.yaw.toFixed( 2 ) }, ball ${ w.way.toFixed( 2 ) } rad, ${ w.v.toFixed( 1 ) } m/s)` ); await tilt( 0, - 45 );
	// the settings: all of it in the menu, on the screen, and doing what they say
	const range = ( k, v ) => g( `( ( r ) => { r.value = ${ v }; r.dispatchEvent( new Event( 'input' ) ); } )( document.querySelector( '[data-g=${ k }]' ) ), 1` );
	await tap( '#menu-btn' ); await tap( '[data-a=bare]' ); await g( `document.querySelector( '[data-g=turn]' ).scrollIntoView(), 1` ); await shot( 'sliders' );
	ok( await g( `[ ...document.querySelectorAll( '.gyro-on' ) ].every( ( e ) => ! e.hidden && e.scrollWidth <= e.clientWidth + 1 )` ), 'the sliders are there, and fit' );
	await range( 'turn', 0.5 ); await range( 'tip', 60 ); ok( await tilt( 60, 0 ) === 0.5 && await tilt( 30, 0 ) < 0.3, 'half as strong, and tipped twice as far for it' ); await range( 'turn', 1 ); await range( 'tip', 30 );
	await tilt( 0, - 45 ); await tap( '[data-a=resume]' ); await range( 'roll', 0.4 ); const weak = await rolled( - 25 ); ok( weak > 0.3 && weak < f * 0.6, `forward and back weaker: ${ weak.toFixed( 1 ) } m/s` ); await tilt( 0, - 45 ); await range( 'roll', 1 );
	const sticks = () => g( `[ 'left', 'right' ].map( ( s ) => ! document.querySelector( '.stick.' + s ).hidden ).join()` ); ok( await sticks() === 'false,false', 'the sticks put away' );
	ok( await g( '__mr.awake.held' ), 'the screen is kept on' );
	await g( `Object.assign( __mr.G.M.state.opts, { jump: 2, boost: true } ), 1` ); await sleep( 400 ); await shot( 'bare' );
	const spot = await g( `[ 'jump', 'boost' ].map( ( p ) => { const b = document.querySelector( '#powers [data-p=' + p + ']' ).getBoundingClientRect(); return [ b.left + b.width / 2, b.top + b.height / 2, b.width ].map( Math.round ); } )` ); ok( Math.abs( spot[ 0 ][ 0 ] - ( H - 80 ) ) < 12 && Math.abs( spot[ 1 ][ 0 ] - 80 ) < 12 && spot.every( ( s ) => Math.abs( s[ 1 ] - ( W - 84 ) ) < 12 && s[ 2 ] > 100 ), 'jump and boost in their places ' + spot.join( ' / ' ) );
	await tap( '#powers [data-p=boost]' ); ok( await g( '__mr.G.hud.charge < 0.95' ), 'and boost boosts' );
	await g( `__mr.G.input.gyro.rolls = false, 1` ); await sleep( 200 ); ok( await sticks() === 'true,false', 'turning only: the left one is back' ); await g( `__mr.G.input.gyro.rolls = true, __mr.G.input.gyro.stop(), 1` ); await sleep( 200 ); ok( await sticks() === 'true,true', 'no tilt: both are' ); await g( `void __mr.G.input.gyro.start( true ), 1` ).catch( () => {} );
	ok( await t.ev( `( () => { const e = new Event( 'beforeinstallprompt', { cancelable: true } ); e.prompt = async () => { window.prompted = true; }; dispatchEvent( e ); return e.defaultPrevented; } )()` ), 'the browser\'s offer to install is kept' );
	await g( `__mr.G.full.install === 'ask' && document.querySelector( '[data-a=install]' ).click(), 1` ); ok( await t.ev( 'window.prompted === true' ), 'and the menu\'s button asks it' );
	await range( 'tip', 50 ); await g( `document.querySelector( '[data-a=usual]' ).click(), 1` ); ok( await g( `__mr.G.input.gyro.set.tip === 30 && document.querySelector( '[data-g=tip]' ).value === '30' && JSON.parse( localStorage.getItem( 'monkey-roll.gyroSet' ) ).tip === 30 && document.querySelector( '[data-a=bare]' ).ariaChecked === 'true'` ), 'the sliders put back, the switches left' );
	// the phone turned, or locked wide: the frame just fills it, the game going on
	turned = false; await size( H, W ); await sleep( 600 ); ok( await t.ev( `! sideways.turned && document.querySelector( 'iframe' ).style.transform === 'none'` ) && await g( `innerWidth === ${ H } && innerHeight === ${ W } && __mr.G.M.state.phase === 'play'` ), 'held sideways: it fills the screen, the game goes on' );
	await tap( '#menu-btn' ); await tap( '[data-a=gyro]' ); if ( await g( `__mr.G.input.gyro.state === 'off'` ) ) await tap( '[data-a=gyro]' ); await tilt( 0, 0 );
	ok( await tilt( 20, 0 ) > 0.3 && await tilt( - 20, 0 ) < - 0.3, 'and tilting is still the right way' );
	const e = t.log.filter( ( l ) => ! /GPU stall|WebGPU is not available/i.test( l ) ); ok( ! e.length, 'no errors ' + e.slice( 0, 2 ).join( ' | ' ) );

} catch ( e ) { bad.push( e.message ); console.log( 'FAILED', e.message ); } finally { await c.quit(); }
console.log( bad.length ? `${ bad.length } failed` : 'all passed' ); process.exit( bad.length ? 1 : 0 );
