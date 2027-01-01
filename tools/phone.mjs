// The game on a phone or tablet, upright and on its side (?in=1: by itself, not in ui/sideways.js's frame: tools/sideways.mjs): nothing off the screen or on top of something else, the sticks and buttons work.
// No window, and drawn without the graphics card (slow, WebGL): node tools/phone.mjs [--out=prefix]   (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
const out = process.argv.find( ( a ) => a.startsWith( '--out=' ) )?.slice( 6 ), only = process.argv.find( ( a ) => a.startsWith( '--size=' ) )?.slice( 7 ), bad = [];
const ok = ( v, what ) => { console.log( ( v ? '  ok   ' : '  FAIL ' ) + what ); if ( ! v ) bad.push( what ); };
const c = await openChrome( { size: '900,900', limit: 400, soft: true, flags: [ '--mute-audio' ] } );
try {

	for ( const [ w, h ] of [ [ 320, 568 ], [ 360, 640 ], [ 390, 844 ], [ 844, 390 ], [ 640, 360 ] ] ) {

		if ( only && only !== `${ w }x${ h }` ) continue;
		console.log( `${ w } × ${ h }` );
		const t = await c.tab( 'about:blank' );
		await t.send( 'Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true } ); await t.send( 'Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 } );
		await t.send( 'Page.navigate', { url: 'http://localhost:5181/?webgl&in=1&t=loop&name=Monkey' } ); await t.until( '!!window.__mr', 60000 );
		await t.ev( `__mr.engine.scale = 0.4, __mr.engine.resize(), 1` ); // (quicker without a graphics card)
		const shot = ( n ) => out && t.shot( `${ out }-${ w }-${ n }.png` );
		// what's shown and can be pressed: all of it on the screen (or in a panel that scrolls), none over another
		const fits = async ( n, also = '' ) => { await sleep( 500 ); await shot( n ); const r = await t.ev( `( () => { const W = innerWidth, H = innerHeight, S = [ ...document.querySelectorAll( '#ui button:not([role=tab]), #ui input, #ui select, #hud .clock, #hud .fruit, #hud .stage, #results .card, .stick, .board${ also }' ) ].filter( ( e ) => e.checkVisibility() && e.getBoundingClientRect().width > 0 ), out = [], name = ( e ) => e.dataset?.a ?? e.dataset?.p ?? ( e.id || e.className );
			const box = new Map( S.map( ( e ) => [ e, e.getBoundingClientRect() ] ) ), panel = ( e ) => e.closest( '#lobby, .card' );
			for ( const [ e, b ] of box ) { if ( b.left < -1 || b.right > W + 1 ) out.push( name( e ) + ' off the side' ); if ( ! panel( e ) && ( b.top < -1 || b.bottom > H + 1 ) ) out.push( name( e ) + ' off the top or bottom' ); }
			for ( const p of document.querySelectorAll( '#lobby, .card' ) ) if ( p.checkVisibility() ) { const b = p.getBoundingClientRect(); if ( b.top < 0 || b.bottom > H + 1 || p.scrollWidth > p.clientWidth + 1 ) out.push( ( p.id || 'card' ) + ' too big' ); }
			const L = [ ...box ]; for ( let i = 0; i < L.length; i ++ ) for ( let j = i + 1; j < L.length; j ++ ) { const [ e, a ] = L[ i ], [ f, b ] = L[ j ]; if ( e.contains( f ) || f.contains( e ) || !! panel( e ) !== !! panel( f ) || ( panel( e ) && ( e.dataset.a === 'start' || f.dataset.a === 'start' ) ) || e.closest( '.seg' ) && f.closest( '.seg' ) ) continue; if ( Math.min( a.right, b.right ) - Math.max( a.left, b.left ) > 2 && Math.min( a.bottom, b.bottom ) - Math.max( a.top, b.top ) > 2 ) out.push( name( e ) + ' over ' + name( f ) ); }
			return out; } )()` ); ok( ! r.length, `${ n } fits ${ r.slice( 0, 6 ).join( ', ' ) }` ); };
		const touch = ( type, ...p ) => t.send( 'Input.dispatchTouchEvent', { type, touchPoints: p.map( ( [ x, y, id ] ) => ( { x, y, id } ) ) } ), tap = async ( s ) => { const [ x, y ] = await t.ev( `( () => { const e = document.querySelector( ${ JSON.stringify( s ) } ); e.scrollIntoView( { block: 'center' } ); const b = e.getBoundingClientRect(); return [ b.x + b.width / 2, b.y + b.height / 2 ]; } )()` ); await touch( 'touchStart', [ x, y, 9 ] ); await touch( 'touchEnd' ); await sleep( 250 ); };
		ok( await t.ev( '__mr.G.input.touch' ), 'taken for a phone' ); await fits( 'title' ); await tap( '#menu-btn' ); await fits( 'settings' ); await tap( '[data-a=resume]' ); await tap( '#title [data-a=garage]' ); await fits( 'customize' ); await tap( '#garage [data-a=tab][data-v="1"]' ); await fits( 'customize-ball' ); await tap( '#garage .big' );
		await tap( '[data-a=host]' ); await t.until( '!! __mr.session?.code', 9000 ); await tap( '.seg [data-a=level][data-v="0"]' ); await tap( '.levels [data-v="1"]' ); await tap( '.levels [data-v="0"]' ); await tap( '[data-a=jump][data-v="2"]' ); await tap( '[data-a=boost]' ); await tap( '[data-a=lives][data-v="3"]' );
		ok( await t.ev( `( ( o ) => o.jump === 2 && o.boost && o.lives === 3 && __mr.G.M.state.only === 0 )( __mr.G.M.state.opts ) && ! document.querySelector( '.stick:not([hidden])' )` ), 'the lobby\'s switches work by thumb' ); await t.ev( `document.querySelector( '#lobby' ).scrollTop = 0, 1` ); await fits( 'lobby' );
		await tap( '[data-a=fold]' ); await fits( 'playground' ); ok( await t.ev( '!! document.fullscreenElement' ), 'full screen' ); ok( await t.ev( `document.querySelectorAll( '.stick:not([hidden])' ).length === 2` ), 'panel put away: two sticks' );
		await tap( '#unfold' ); await tap( '[data-a=start]' ); await t.until( `__mr.G.M.state.phase === 'play'`, 25000 ); await fits( 'stage' );
		// both thumbs at once; a jump and a boost while rolling
		const y = h - 84, at = () => t.ev( `( { z: __mr.G.ball.z, v: __mr.G.ball.vz, yaw: __mr.G.cam.yaw, pitch: __mr.G.cam.pitch, y: __mr.G.ball.y, wait: __mr.G.hud.charge } )` ), a = await at();
		await touch( 'touchStart', [ 80, y, 1 ] ); await touch( 'touchMove', [ 80, y - 60, 1 ] ); await sleep( 700 ); const m = await at(); ok( m.v > 1.5 && Math.abs( m.yaw - a.yaw ) < 0.05, `left stick up: rolls on (${ m.v.toFixed( 1 ) } m/s)` );
		await touch( 'touchStart', [ 80, y - 60, 1 ], [ w - 80, y, 2 ] ); await touch( 'touchMove', [ 80, y - 60, 1 ], [ w - 30, y - 20, 2 ] ); await sleep( 450 ); await shot( 'thumbs' ); const q = await at(); ok( q.yaw < m.yaw - 0.15 && q.v !== m.v, `right stick at the same time: looks right (${ ( q.yaw - m.yaw ).toFixed( 2 ) } rad)` ); await touch( 'touchEnd' );
		ok( await t.ev( `! document.querySelector( '.stick.on' )` ), 'let go: both back in their corners' );
		await tap( '[data-p=boost]' ); ok( ( await at() ).wait < 0.9, 'the boost button boosts' ); await shot( 'boost' ); ok( await t.ev( '__mr.engine.speedFx.rush > 0.2 && __mr.engine.camera.fov > 60' ), 'and the speed effects show' );
		await t.ev( `Object.assign( __mr.G.ball, { x: 0, y: 0.5, z: 0, vx: 0, vy: 0, vz: 0 } ), 1` ); await sleep( 500 ); await t.ev( `window.top0 = 0, window.iv = setInterval( () => { top0 = Math.max( top0, __mr.G.ball.y ) }, 8 ), 1` ); await tap( '[data-p=jump]' ); await sleep( 700 ); ok( await t.ev( 'top0' ) > 2, 'the jump button jumps' );
		const n0 = await t.ev( '__mr.G.M.state.n' ); await tap( '#reset-btn' ); await t.until( `__mr.G.M.state.n > ${ n0 } && __mr.G.M.state.phase === 'play'`, 6000 ); ok( await t.ev( '__mr.G.M.clock() < 2' ), 'the reset button starts it over' );
		await tap( '#menu-btn' ); await fits( 'menu' ); await tap( '[data-a=resume]' ); ok( await t.ev( `document.querySelector( '#menu' ).hidden` ), 'the menu closes' );
		await t.ev( `__mr.G.act( { type: 'next' } ), 1` ); await t.until( `!! document.querySelector( '#results:not([hidden]) [data-a=again]' )`, 15000 ); await fits( 'results' ); ok( await t.ev( `!! document.querySelector( '#results [data-a=again]' )` ), 'just one level: again, or back' );
		ok( ! t.log.filter( ( l ) => ! /GPU stall|WebGPU is not available/i.test( l ) ).length, 'no errors ' + [ ...new Set( t.log ) ].slice( 0, 3 ).join( ' | ' ) ); await t.close();

	}

} catch ( e ) { bad.push( e.message ); console.log( 'FAILED', e.message ); } finally { await c.quit(); }
console.log( bad.length ? `${ bad.length } failed` : 'all passed' ); process.exit( bad.length ? 1 : 0 );
