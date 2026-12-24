// The host's side of things, over Netlib: random mix, jump and boost, handing over, the host's window closed or crashed,
// kick, ban, let back in. node tools/hosting.mjs [--out=prefix]   (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
const out = process.argv.find( ( a ) => a.startsWith( '--out=' ) )?.slice( 6 ), c = await openChrome( { size: '900,620', limit: 100 } ), bad = [];
const ok = ( v, what ) => { console.log( ( v ? '  ok   ' : '  FAIL ' ) + what ); if ( ! v ) bad.push( what ); };
const U = 'http://localhost:5181/?', click = ( t, s ) => t.ev( `( () => { const b = document.querySelector( ${ JSON.stringify( s ) } ); if ( ! b ) throw new Error( 'no ${ s.replace( /'/g, '' ) }' ); b.click(); return 1; } )()` );
const key = ( t, code ) => t.ev( `dispatchEvent( new KeyboardEvent( 'keydown', { code: '${ code }' } ) ), dispatchEvent( new KeyboardEvent( 'keyup', { code: '${ code }' } ) ), 1` );
const joins = async ( name, code, left, wait = true ) => { const t = await c.window( `${ U }name=${ name }&join=${ code }`, left ); await t.until( '!!window.__mr' ); await click( t, '.join button' ); if ( wait ) await t.until( '!!__mr.G.net && __mr.G.net.others.size > 0', 15000 ); return t; };
const manage = async ( t, name, what, inMenu = false ) => { const w = inMenu ? '#menu' : '#lobby', id = await t.ev( `__mr.session.members.find( ( m ) => m.name === '${ name }' ).id` ); await click( t, `${ w } [data-a=manage][data-v="${ id }"]` ); await sleep( 150 ); if ( out && what === 'pass' ) await t.shot( out + '-manage.png' ); await click( t, `${ w } [data-a=${ what }]` ); };
const logs = [];
try {

	const A = await c.window( U + 'name=Ann&host=1', 0 ); logs.push( A ); await A.until( '!!window.__mr?.session?.code' );
	const code = await A.ev( '__mr.session.code' ), B = await joins( 'Ben', code, 920 ); logs.push( B );
	await click( A, '[data-a=course][data-v="-1"]' ); await sleep( 120 ); await click( A, '[data-a=count][data-v="5"]' ); await click( A, '[data-a=jump][data-v="2"]' ); await click( A, '[data-a=boost]' ); await sleep( 500 );
	ok( await B.ev( `( ( s ) => s.pick === -1 && s.opts.count === 5 && s.opts.jump === 2 && s.opts.boost )( __mr.G.M.state )` ), 'random mix, super jump and boost set, for both' );
	const top = await B.ev( `( async () => { Object.assign( __mr.G.ball, { x: 0, y: 0.5, z: -9, vx: 0, vy: 0, vz: 0 } ); await new Promise( ( r ) => setTimeout( r, 200 ) ); dispatchEvent( new KeyboardEvent( 'keydown', { code: 'Space' } ) ); let m = 0; for ( let i = 0; i < 60; i ++ ) { await new Promise( requestAnimationFrame ); m = Math.max( m, __mr.G.ball.y ); } return m - 0.5; } )()` ); ok( Math.abs( top - 3.7 ) < 0.3, `Space: Ben jumps ${ top.toFixed( 1 ) } m` );
	await sleep( 300 ); await key( B, 'ShiftLeft' ); await sleep( 120 ); const v = await B.ev( 'Math.hypot( __mr.G.ball.vx, __mr.G.ball.vz )' ); ok( v > 7.5, `Shift: ${ v.toFixed( 1 ) } m/s from a standstill` ); await A.until( '[ ...__mr.G.net.others.values() ][ 0 ].st.b === 1', 1500 ).then( () => ok( true, 'Ann sees him boosting' ) );
	await key( B, 'ShiftLeft' ); await sleep( 100 ); ok( await B.ev( '__mr.G.hud.charge < 0.5' ), 'and has to wait for the next' ); if ( out ) { await B.shot( out + '-lobby-guest.png' ); await A.shot( out + '-lobby.png' ); }
	// handed over in the lobby, and back
	await manage( A, 'Ben', 'pass' ); await B.until( `__mr.session.isOwner && !! document.querySelector( '#lobby [data-a=start]' )`, 4000 ); await sleep( 700 );
	ok( await A.ev( `! __mr.session.isOwner && ! document.querySelector( '#lobby [data-a=start]' )` ) && await B.ev( '__mr.G.M.running' ), 'Ann makes Ben host: he has the Start button and runs the match' );
	await manage( B, 'Ann', 'pass' ); await A.until( '__mr.session.isOwner', 4000 ); await sleep( 600 );
	// a stage; the host's window closed in the middle of it
	await click( A, '[data-a=start]' ); await B.until( `__mr.G.M.state.phase === 'play'`, 9000 );
	const same = await Promise.all( [ A, B ].map( ( t ) => t.ev( '__mr.G.M.state.list.join( " " ) + " " + __mr.G.hud.stage.name' ) ) ); ok( same[ 0 ] === same[ 1 ], 'the same five stages for both: ' + same[ 0 ] );
	const t0 = await B.ev( '__mr.G.M.clock()' ), w0 = Date.now(); await A.close(); const took = await B.until( '__mr.session.isOwner', 20000 ); await sleep( 500 );
	const t1 = await B.ev( '__mr.G.M.clock()' ), gap = ( Date.now() - w0 ) / 1000 - ( t1 - t0 ); ok( await B.ev( '__mr.G.M.running && __mr.G.M.state.phase === "play"' ) && Math.abs( gap ) < 1.5, `Ann closes the window: Ben is host after ${ took } ms, the stage goes on (clock off by ${ gap.toFixed( 2 ) } s)` );
	if ( out ) await B.shot( out + '-heir.png' );
	// someone new, with the first host's code; banned, back, let in
	const C = await joins( 'Cat', code, 0 ); logs.push( C ); ok( await C.ev( `__mr.G.M.state.phase !== 'lobby' && __mr.session.member( __mr.session.ownerId ).name === 'Ben'` ), 'Cat joins with the same code' );
	await B.ev( `document.querySelector( '#menu-btn' ).click(), 1` ); await sleep( 200 ); await manage( B, 'Cat', 'ban', true ); await C.until( `/banned/.test( document.querySelector( '#over p' ).textContent )`, 4000 ); ok( true, 'Ben bans her from the menu: she is told' ); await C.close();
	const C2 = await joins( 'Cat', code, 0, false ); await C2.until( `/doesn't want/.test( document.querySelector( '#title .status' ).textContent )`, 15000 ); ok( await B.ev( '__mr.session.members.length === 1' ), 'she reloads and tries again: not let in' ); if ( out ) await B.shot( out + '-banned.png' );
	await click( B, '#menu [data-a=unban]' ); await sleep( 300 ); await click( C2, '.join button' ); await C2.until( '__mr.G.net?.others.size > 0', 15000 ); logs.push( C2 ); ok( true, 'let back in: she joins' );
	// the host's machine dies: no goodbye
	await sleep( 700 ); B.crash(); const dead = await C2.until( '__mr.session.isOwner && __mr.G.M.running', 45000 ); ok( true, `Ben's page crashes: Cat is host after ${ ( dead / 1000 ).toFixed( 1 ) } s` );
	const errs = [ ...new Set( logs.flatMap( ( t ) => t.log ) ) ]; ok( ! errs.length, 'no errors ' + errs.slice( 0, 4 ).join( ' | ' ) );

} catch ( e ) { bad.push( e.message ); console.log( 'FAILED', e.message ); } finally { await c.quit(); }
console.log( bad.length ? `${ bad.length } failed` : 'all passed' ); process.exit( bad.length ? 1 : 0 );
