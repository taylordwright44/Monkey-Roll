// Someone joining in the middle of a stage, over Netlib: node tools/join-late.mjs [--out=prefix]   (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
const out = process.argv.find( ( a ) => a.startsWith( '--out=' ) )?.slice( 6 ), c = await openChrome( { size: '900,620', limit: 60 } ), bad = [];
const ok = ( v, what ) => { console.log( ( v ? '  ok   ' : '  FAIL ' ) + what ); if ( ! v ) bad.push( what ); };
try {

	const A = await c.tab( 'http://localhost:5181/?name=Ann&host=1' ); await A.until( '!!window.__mr?.session?.code' );
	await A.ev( `document.querySelector( '[data-a=start]' ).click(), 1` ); await A.until( `__mr.G.M.state.phase === 'play' && __mr.G.M.state.t > 2`, 12000 );
	await A.ev( `__mr.G.act( { type: 'banana', n: __mr.G.M.state.n, i: 2 } ), document.querySelector( '#menu-btn' ).click(), 1` ); await sleep( 300 );
	const code = await A.ev( `document.querySelector( '#menu .code b' ).textContent` ); ok( code === await A.ev( '__mr.session.code' ), 'the code is in the menu, mid-stage: ' + code );
	if ( out ) await A.shot( out + '-menu.png' );
	await A.ev( `document.querySelector( '[data-a=resume]' ).click(), 1` );
	const B = await c.window( 'http://localhost:5181/?name=Ben&join=' + code, 920 ); await B.until( '!!window.__mr' );
	await B.ev( `document.querySelector( '.join button' ).click(), 1` ); await B.until( '__mr.G.net?.others.size === 1', 15000 ); await sleep( 700 );
	const at = await B.ev( `( { phase: __mr.G.M.state.phase, t: __mr.G.M.state.t, stage: __mr.G.hud.stage.name, taken: !! __mr.G.M.state.taken[ 2 ], z: __mr.G.ball.z } )` );
	ok( at.phase === 'play' && at.t > 3 && at.taken, `Ben is in the same stage, under way: ${ at.stage }, ${ at.t.toFixed( 1 ) } s in, Ann's banana gone` );
	ok( await A.ev( `Object.keys( __mr.G.M.state.players ).length === 2 && [ ...__mr.G.avatars.values() ].some( ( a ) => a.visible )` ), 'Ann sees Ben, and he has a score' );
	await B.ev( `__mr.G.input.keys.add( 'KeyW' ), 1` ); await sleep( 1200 ); ok( await B.ev( '__mr.G.ball.z' ) > at.z + 2, 'he can roll at once' ); if ( out ) await B.shot( out + '-late.png' );
	await B.until( `__mr.G.M.state.players[ __mr.G.myId ].done !== null`, 15000 ); ok( await A.ev( `Object.values( __mr.G.M.state.players ).some( ( p ) => p.done !== null && p.s > 0 )` ), 'and finish it, with points' );
	await A.ev( `__mr.G.act( { type: 'next' } ), __mr.G.act( { type: 'next' } ), 1` ); await B.until( `__mr.G.M.state.idx === 1`, 5000 ); ok( true, 'and goes on to the next stage with her' );
	ok( ! A.log.length && ! B.log.length, 'no errors ' + [ ...A.log, ...B.log ].slice( 0, 3 ).join( ' | ' ) );

} catch ( e ) { bad.push( e.message ); console.log( 'FAILED', e.message ); } finally { await c.quit(); }
console.log( bad.length ? `${ bad.length } failed` : 'all passed' ); process.exit( bad.length ? 1 : 0 );
