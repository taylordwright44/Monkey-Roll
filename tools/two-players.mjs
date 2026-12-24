// Two players in two windows, over Netlib (or --loop: this browser only): a game hosted and joined, a course started,
// a knock, bananas, the goal, the host tabbing out. node tools/two-players.mjs [--loop] [--out=prefix]   (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
const T = process.argv.includes( '--loop' ) ? 't=loop&' : '', out = process.argv.find( ( a ) => a.startsWith( '--out=' ) )?.slice( 6 ), URL0 = 'http://localhost:5181/?' + T;
const c = await openChrome( { size: '900,620', limit: 95, flags: [ '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required' ] } ), bad = [];
const ok = ( v, what ) => { console.log( ( v ? '  ok   ' : '  FAIL ' ) + what ); if ( ! v ) bad.push( what ); };
try {

	const A = await c.tab( URL0 + 'name=Ann&host=1' ); await A.until( '!!window.__mr?.session?.code' );
	const code = await A.ev( '__mr.session.code' ); ok( code, 'hosted: ' + code );
	const B = await c.window( URL0 + 'name=Ben&join=' + code, 920 ); await B.until( '!!window.__mr' );
	await B.ev( `document.querySelector( '.join button' ).click(), 1` ); await B.until( '__mr.G.net && __mr.G.net.others.size === 1' ); await A.until( '__mr.G.net.others.size === 1' );
	await A.ev( `__mr.G.input.keys.clear(), 1` ); await sleep( 800 );
	const vis = await Promise.all( [ A, B ].map( ( t ) => t.ev( 'document.visibilityState' ) ) ); ok( vis.every( ( v ) => v === 'visible' ), 'both windows on show: ' + vis );
	ok( await B.ev( `document.querySelector( '#lobby [data-a=course]' ).disabled && ! document.querySelector( '#lobby [data-a=start]' )` ), 'a guest can only look at the settings' );
	// a knock: Ann rolls into Ben
	const put = ( t, x, z, vx = 0 ) => t.ev( `Object.assign( __mr.G.ball, { x: ${ x }, y: 0.5, z: ${ z }, vx: ${ vx }, vy: 0, vz: 0 } ), 1` );
	await put( B, 3, - 4 ); await put( A, - 3, - 4 ); await sleep( 500 ); await put( A, - 3, - 4, 8 );
	if ( out ) { await sleep( 250 ); await B.shot( out + '-lobby.png' ); }
	await sleep( 900 ); const bx = await B.ev( '__mr.G.ball.x' ), sx = await A.ev( '[ ...__mr.G.net.others.values() ][ 0 ].shown.x' ); ok( bx > 4, `Ben is knocked on: x 3 → ${ bx.toFixed( 1 ) }` ); ok( Math.abs( sx - bx ) < 1.2, `Ann sees it there: ${ sx.toFixed( 1 ) }` );
	const drawn = await A.ev( `( () => { const o = [ ...__mr.G.net.others.values() ][ 0 ], a = __mr.G.avatars.get( o.id ), p = a.root.position; return a.visible && a.color === o.color && Math.hypot( p.x - o.shown.x, p.y - o.shown.y, p.z - o.shown.z ) < 0.3; } )()` ); ok( drawn, 'and drawn there, in his colour' );
	await A.ev( `document.querySelector( '[data-a=collide]' ).click(), 1` ); await sleep( 700 ); ok( await B.ev( '__mr.G.M.state.opts.collide === false' ), 'bumping turned off, for both' );
	await put( B, 3, - 4 ); await put( A, - 3, - 4 ); await sleep( 500 ); await put( A, - 3, - 4, 8 ); await sleep( 900 ); ok( Math.abs( await B.ev( '__mr.G.ball.x' ) - 3 ) < 0.3, 'and Ann rolls right through him' );
	await A.ev( `document.querySelector( '[data-a=collide]' ).click(), 1` );
	// voice (Chrome's fake microphone: a beep)
	if ( ! T ) {

		const level = ( t ) => t.ev( `( async () => { let m = -1; for ( let i = 0; i < 80; i ++ ) { const r = [ ...__mr.voice.remotes.values() ][ 0 ]; if ( r ) { r.analyser.getFloatTimeDomainData( r.buf ); let q = 0; for ( const v of r.buf ) q += v * v; m = Math.max( m, Math.sqrt( q / r.buf.length ) ); } await new Promise( ( f ) => setTimeout( f, 20 ) ); } return m; } )()` );
		const key = ( t, d ) => t.ev( `dispatchEvent( new KeyboardEvent( '${ d ? 'keydown' : 'keyup' }', { code: 'KeyT' } ) ), 1` ).catch( () => {} );
		await key( A, 1 ); await A.until( `__mr.voice.state === 'ready' && __mr.voice.transmitting`, 9000 ); await B.until( '__mr.voice.remotes.size > 0', 12000 ); await sleep( 500 );
		const on = await level( B ); ok( on > 0.02, `T held: Ben hears Ann (${ on.toFixed( 3 ) })` );
		await key( A, 1 ); await B.until( `!! document.querySelector( '#lobby .talking' ) && !! document.querySelector( '#tags .talking' )`, 5000 ); ok( true, 'and sees who is talking' );
		if ( out ) await B.shot( out + '-voice.png' );
		await key( A, 0 ); await sleep( 700 ); const off = await level( B ); ok( off >= 0 && off < 0.005, `let go: silence (${ off.toFixed( 4 ) })` );
		await key( B, 1 ); await A.until( '__mr.voice.remotes.size > 0', 12000 ); await sleep( 500 ); const back = await level( A ); ok( back > 0.02, `Ann hears Ben (${ back.toFixed( 3 ) })` );
		await A.ev( `document.querySelector( '#lobby [data-a=mute]' ).click(), 1` ); ok( await A.ev( '[ ...__mr.voice.remotes.values() ][ 0 ].gain.gain.value' ) === 0, 'Ann mutes him' );
		await A.ev( `document.querySelector( '[data-a=voiceOn]' ).click(), 1` ); await sleep( 900 );
		ok( await B.ev( `__mr.voice.state === 'none' && ! __mr.voice.transmitting && document.querySelector( '#talk' ).hidden` ), 'the host turns voice off, for both' );
		await A.ev( `document.querySelector( '[data-a=voiceOn]' ).click(), 1` ); await key( B, 0 ); await sleep( 400 ); ok( await B.ev( `__mr.voice.state === 'ready' && __mr.G.net.others.size === 1` ), 'and on again; the game is still joined' );

	}
	// a stage
	await A.ev( `document.querySelector( '[data-a=start]' ).click(), 1` ); await B.until( `__mr.G.M.state.phase === 'play'`, 9000 );
	const clocks = async () => { const [ a, b ] = await Promise.all( [ A, B ].map( ( t ) => t.ev( '__mr.G.M.clock()' ) ) ); return Math.abs( a - b ); };
	const d = await clocks(); ok( d < 0.15, `the same clock (${ ( d * 1000 ).toFixed( 0 ) } ms apart)` );
	await B.ev( `( () => { const q = __mr.G.hud.stage.bananas[ 2 ]; Object.assign( __mr.G.ball, { x: q.x, y: q.y, z: q.z } ); } )()` ); await sleep( 600 );
	ok( await A.ev( `!! __mr.G.M.state.taken[ 2 ]` ), 'Ben\'s banana is gone for Ann too' );
	await A.ev( `__mr.G.input.keys.add( 'KeyW' ), 1` ); await B.ev( `__mr.G.input.keys.add( 'KeyW' ), 1` ); await sleep( 900 );
	if ( out ) await A.shot( out + '-race.png' );
	// Ann tabs out: Ben runs it, and finishes
	await A.front(); await sleep( 300 ); await c.tab( 'about:blank' ); await sleep( 900 ); // (in her window, in front of her)
	ok( await A.ev( 'document.visibilityState' ) === 'hidden', 'Ann tabs out' ); ok( await B.ev( '__mr.G.M.running' ), 'Ben runs the match now' );
	await B.until( `Object.values( __mr.G.M.state.players ).some( ( p ) => p.done !== null )`, 9000 ); ok( true, 'Ben is through the goal' );
	await A.front(); await sleep( 1500 ); ok( await A.ev( '__mr.G.M.running && document.visibilityState === "visible"' ), 'Ann is back, and runs it again' );
	ok( await A.ev( `Object.values( __mr.G.M.state.players ).some( ( p ) => p.done !== null )` ), 'and knows Ben is in' );
	if ( out ) { await A.ev( `__mr.G.act( { type: 'next' } ), 1` ); await sleep( 2400 ); await B.shot( out + '-results.png' ); }
	await A.ev( '__mr.session.end(), 1' ); await sleep( 900 ); ok( await B.ev( `! document.querySelector( '#over' ).hidden` ), 'the host ends it: Ben is told' );
	for ( const [ n, t ] of [ [ 'Ann', A ], [ 'Ben', B ] ] ) ok( ! t.log.length, `no errors for ${ n } ${ [ ...new Set( t.log ) ].slice( 0, 4 ).join( ' | ' ) }` );

} catch ( e ) { bad.push( e.message ); console.log( 'FAILED', e.message ); } finally { await c.quit(); }
console.log( bad.length ? `${ bad.length } failed` : 'all passed' ); process.exit( bad.length ? 1 : 0 );
