// Two players (in one browser, no internet) and a mine: one rolls onto it, both are thrown, both see it; each sees the other's
// character. And the built game (npm run build first) loads its packed models. No window: node tools/mines.mjs   (needs npm run dev)
import { spawn } from 'node:child_process';
import { openChrome, sleep } from './chrome.mjs';
const bad = [], ok = ( v, what ) => { console.log( ( v ? '  ok   ' : '  FAIL ' ) + what ); if ( ! v ) bad.push( what ); };
const built = spawn( 'npx', [ 'vite', 'preview', '--port', '5189', '--strictPort' ], { stdio: 'ignore', detached: true } );
const c = await openChrome( { size: '640,400', limit: 110, soft: true, flags: [ '--mute-audio' ] } );
const quiet = ( t ) => t.log.filter( ( l ) => ! /GPU stall|not available/.test( l ) );
try {

	const U = 'http://localhost:5181/?webgl&t=loop&', small = ( t ) => t.ev( '__mr.engine.scale = 0.3, __mr.engine.resize(), 1' );
	const A = await c.tab( U + 'name=Ann&character=snailcat&host=1' ); await A.until( '!! window.__mr?.session?.code', 60000 ); await small( A );
	const B = await c.window( U + 'name=Ben&character=monkey&join=' + await A.ev( '__mr.session.code' ), 640 ); await B.until( '!! window.__mr', 60000 ); await small( B );
	await B.ev( `document.querySelector( '.join button' ).click(), 1` ); await B.until( '__mr.G.net?.others.size === 1' ); await A.until( '__mr.G.avatars.size === 1' ); await B.until( '__mr.G.avatars.size === 1' );
	const other = ( t ) => t.ev( '[ ...__mr.G.avatars.values() ][ 0 ].character' );
	ok( await other( A ) === 'monkey' && await other( B ) === 'snailcat', 'each sees who the other is' );
	await B.ev( `document.querySelector( '#lobby [data-v=snailcat]' ).click(), 1` ); await sleep( 800 ); ok( await other( A ) === 'snailcat' && await B.ev( `__mr.G.mine.character === 'snailcat'` ), 'and that he has changed' );
	// the playground's two mines, at 9.5, −6 and 11.4, −5
	const put = ( t, x, z, vx = 0 ) => t.ev( `Object.assign( __mr.G.ball, { x: ${ x }, y: 0.5, z: ${ z }, vx: ${ vx }, vy: 0, vz: 0 } ), window.top0 = 0, clearInterval( window.iv ), window.iv = setInterval( () => { top0 = Math.max( top0, __mr.G.ball.y ); }, 8 ), 1` );
	await put( B, 9.5, - 8.6 ); await sleep( 300 ); await put( A, 7, - 6, 5 );
	const both = '[ 0, 1 ].every( ( i ) => __mr.G.mines.wait( i, __mr.G.M.clock() ) > 0 )'; await Promise.all( [ A, B ].map( ( t ) => t.until( both + ' && __mr.G.ball.vy < 0', 20000 ) ) );
	const top = await Promise.all( [ A, B ].map( ( t ) => t.ev( 'top0' ) ) ), gone = await Promise.all( [ A, B ].map( ( t ) => t.ev( '[ 0, 1 ].map( ( i ) => __mr.G.mines.wait( i, __mr.G.M.clock() ) > 0 ).join()' ) ) );
	ok( top[ 0 ] > 2, `Ann rolls onto it and flies (${ top[ 0 ].toFixed( 1 ) } m up)` ); ok( top[ 1 ] > 1.2, `Ben, 2.6 m off, is thrown too (${ top[ 1 ].toFixed( 1 ) } m)` ); ok( gone.every( ( g ) => g === 'true,true' ), 'both mines gone, for both: ' + gone.join( ' / ' ) );
	ok( ! quiet( A ).length && ! quiet( B ).length, 'no errors ' + [ ...quiet( A ), ...quiet( B ) ].slice( 0, 3 ).join( ' | ' ) );
	await Promise.all( [ A.close(), B.close() ] );
	const D = await c.tab( 'http://localhost:5189/?webgl&character=snailcat' ); await D.until( '!! window.__mr', 60000 );
	const tex = await D.ev( `( () => { const r = []; for ( const n of [ 'glb', 'wasm' ] ) r.push( performance.getEntriesByType( 'resource' ).filter( ( e ) => e.name.includes( '.' + n ) ).map( ( e ) => e.name.split( '/' ).pop() ).join( ' ' ) ); return r.join( '; ' ); } )()` );
	ok( await D.ev( `__mr.G.mine.character === 'snailcat'` ) && ! quiet( D ).length, `the built game loads them (${ tex }) ${ quiet( D ).slice( 0, 3 ).join( ' | ' ) }` );

} catch ( e ) { bad.push( e.message ); console.log( 'FAILED', e.message ); } finally { try { process.kill( - built.pid ); } catch {} await c.quit(); }
console.log( bad.length ? `${ bad.length } failed` : 'all passed' ); process.exit( bad.length ? 1 : 0 );
