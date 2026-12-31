// Played by gamepad alone, a pretend one the browser takes for real (Linux): the menus, the playground, a stage, a changed button, the rumble.
// node tools/pad.mjs [folder]    (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
import { plug } from './pad.js';
const out = process.argv[ 2 ] ?? '/tmp', p = await plug(), c = await openChrome( { size: '1280,760', limit: 85 } );
let bad = 0; const ok = ( v, what ) => { console.log( v ? 'ok  ' : 'BAD ', what ); if ( ! v ) bad ++; };
try {

	const t = await c.tab( 'http://localhost:5181/?name=Test&t=loop' ); await t.until( '!!window.__mr' );
	const at = () => t.ev( `(e=>e.dataset.a?e.dataset.a+':'+(e.dataset.v??''):e.dataset.pad?e.dataset.pad+':'+(e.dataset.v??''):e.id||e.tagName)(document.activeElement)` ), B = () => t.ev( `(({x,y,z,vx,vz})=>({x,y,z,v:Math.hypot(vx,vz)}))(__mr.G.ball)` ), P = `document.querySelector('#pads')`, S = '__mr.G.M.state';
	const heavy = () => Math.max( 0, ...p.felt.map( ( q ) => q[ 0 ] ) ), light = () => Math.max( 0, ...p.felt.map( ( q ) => q[ 1 ] ) );
	await p.tap( 'a' ); await sleep( 250 ); if ( await at() === 'BODY' ) { await p.tap( 'a' ); await sleep( 150 ); } ok( await at() === 'solo:', 'the title: ' + await at() ); await t.shot( `${ out }/pad-title.png` ); await p.tap( 'a' );
	await t.until( `${ S }.phase==='lobby'&&!document.querySelector('#lobby').hidden` ); await sleep( 300 ); ok( await at() === 'course:0', 'the lobby: on the course: ' + await at() );
	const way = []; for ( let i = 0; i < 14; i ++ ) { await p.tap( 'down' ); way.push( await at() ); } ok( [ 'course:2', 'course:10', 'start:' ].every( ( q ) => way.includes( q ) ), 'down through it to Start: ' + way.join( ' ' ) ); await t.shot( `${ out }/pad-lobby.png` );
	let b = await B(); p.push( 'ly', - 1 ); await sleep( 900 ); p.push( 'ly', 0 ); let q = await B(); ok( Math.hypot( q.x - b.x, q.z - b.z ) > 1 && await at() === 'BODY', `the stick rolls about the playground (${ Math.hypot( q.x - b.x, q.z - b.z ).toFixed( 1 ) } m), out of the panel` );
	await t.ev( `__mr.G.act({type:'opts',opts:{jump:1,boost:true}});0` ); await sleep( 300 ); q = await B(); await p.tap( 'a' ); await sleep( 120 ); ok( ( await B() ).y > q.y + 0.3 && await t.ev( `${ S }.phase` ) === 'lobby', 'and A jumps there' ); await t.shot( `${ out }/pad-roll.png` );
	await p.tap( 'down' ); ok( await at() !== 'BODY', 'the D-pad: back in the panel: ' + await at() );
	await p.tap( 'b' ); await sleep( 120 ); ok( await at() === 'resume:', 'B: the menu' ); await t.ev( `Object.assign(__mr.G.ball,{vx:0,vy:0,vz:0});0` ); await sleep( 300 ); b = await B(); await p.push( 'lx', 1 ); await sleep( 500 ); await p.push( 'lx', 0 ); q = await B(); ok( Math.hypot( q.x - b.x, q.z - b.z ) < 0.6, 'where the stick rolls nothing' ); await p.tap( 'menu' ); await sleep( 100 );
	await t.ev( `document.querySelector('#lobby [data-pad=open]').click()` ); await sleep( 150 ); await p.tap( 'up' ); await t.shot( `${ out }/pad-panel.png` ); for ( let i = 0; i < 9 && await at() !== 'bind:jump,0'; i ++ ) await p.tap( 'up' ); await p.tap( 'a' ); await sleep( 100 ); await p.tap( 'rb' ); await sleep( 100 ); ok( await t.ev( `__mr.G.input.pad.binds.jump[0]==='b5'&&JSON.parse(localStorage['monkey-roll.pad']).jump[0]==='b5'` ), 'RB jumps now, and it\'s kept' ); await p.tap( 'b' ); await sleep( 100 ); ok( await t.ev( `${ P }.hidden` ), 'B: out of the panel' );
	await p.tap( 'menu' ); await t.until( `${ S }.phase==='ready'`, 3000 ); await t.until( `${ S }.phase==='play'`, 6000 ); b = await B(); q = b; await p.tap( 'rb' ); await sleep( 120 ); ok( ( await B() ).y > q.y + 0.3, 'Start starts it; RB jumps' ); await sleep( 700 );
	p.felt.length = 0; p.push( 'ly', - 1 ); await sleep( 500 ); await p.tap( 'x' ); await sleep( 500 ); ok( light() > 0.08, `X boosts: the light motor (${ light() })` ); p.push( 'ly', 0 ); 
	p.felt.length = 0; p.push( 'lx', 1 ); await t.ev( `Object.assign(__mr.G.ball,{x:__mr.G.ball.x+60,y:__mr.G.ball.y,vy:-20});0` ); await sleep( 1300 ); p.push( 'lx', 0 ); ok( heavy() > 0.45, `falls out: the heavy one (${ heavy() })` );
	await sleep( 700 ); await p.tap( 'menu' ); await sleep( 120 ); ok( await at() === 'resume:', 'Start: the menu' ); await p.tap( 'a' ); await sleep( 100 ); ok( await t.ev( `document.querySelector('#menu').hidden` ), 'A: back to it' );
	await t.ev( `__mr.G.act({type:'next'});0` ); await t.until( `!document.querySelector('#results').hidden`, 5000 ); await sleep( 200 ); ok( await at() === 'next:', 'the results: on Play next: ' + await at() ); await t.shot( `${ out }/pad-results.png` ); await p.tap( 'a' ); await sleep( 200 ); ok( await t.ev( `${ S }.phase==='ready'&&${ S }.idx===1` ), 'A plays it' );
	ok( await t.ev( '!!__mr.music.playing' ), 'the music plays, with nothing but the gamepad touched' );
	ok( ! t.log.length, 'no errors ' + [ ...new Set( t.log ) ].join( ' ' ).slice( 0, 600 ) );

} catch ( e ) { bad ++; console.log( e.message ); } finally { p.out(); await c.quit(); } process.exit( bad ? 1 : 0 );
