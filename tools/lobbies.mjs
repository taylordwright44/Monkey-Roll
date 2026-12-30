// Open games over the real network, in two windows: private isn't listed, public is, searched, joined mid-game, kept through a change of host, and a quick game both ways.
// node tools/lobbies.mjs [folder]    (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
const PORT = 5181, G = '__mr', LIVE = 'play';
const out = process.argv[ 2 ] ?? '/tmp', c = await openChrome( { size: '900,620', limit: 100 } ); let bad = 0;
const ok = ( v, what ) => { console.log( v ? 'ok  ' : 'BAD ', what ); if ( ! v ) bad ++; }, soon = ( t, x, ms = 12000 ) => t.until( x, ms ).then( () => true, () => false ), press = ( t, s ) => t.ev( `document.querySelector('${ s }').click()` );
try {

	const url = `http://localhost:${ PORT }/?name=`, [ a, b ] = [ await c.window( url + 'Ann&host=1', 0 ), await c.window( url + 'Bo', 910 ) ];
	await a.until( `!!window.${ G }?.session` ); await b.until( `!!window.${ G }` ); let code = await a.ev( `${ G }.session.code` ); const row = () => `document.querySelector('#finder [data-v="${ code }"]')`;
	await b.shot( `${ out }/lobbies-title.png` ); await press( b, '[data-a=find]' ); await soon( b, `!/Looking/.test(document.querySelector('#finder p').textContent)` ); await sleep( 4500 ); ok( ! await b.ev( `!!${ row() }` ), 'private: not in the list' ); await b.shot( `${ out }/lobbies-none.png` );
	await press( a, '[data-a=pub]' ); ok( await soon( b, `!!${ row() }` ), 'public: listed' ); await sleep( 300 ); await a.shot( `${ out }/lobbies-host.png` ); await b.shot( `${ out }/lobbies-list.png` );
	ok( await a.ev( `${ G }.session.config.voice===false` ), 'voice is off with strangers' );
	await a.ev( `(()=>{const e=document.querySelector('#room');e.focus();e.value='<b>Snails</b> welcome';e.dispatchEvent(new Event('input',{bubbles:true}))})()` ); ok( await soon( b, `/<b>Snails<.b> welcome/.test(document.querySelector('#finder ul').textContent)&&!document.querySelector('#finder li b b')` ), 'renamed, and shown as plain text' ); await a.ev( `document.activeElement.blur()` );
	const type = ( w ) => b.ev( `(()=>{const e=document.querySelector('#finder input');e.value='${ w }';e.dispatchEvent(new Event('input'))})()` );
	await type( 'zzz' ); ok( ! await b.ev( `!!${ row() }` ), 'searched for something else: not there' ); await type( 'snails ann' ); ok( await b.ev( `!!${ row() }` ), 'searched by name and host: there' );
	await press( a, '[data-a=start]' ); await a.until( `${ G }.G.M.state.phase==='${ LIVE }'` ); ok( await soon( b, `!!document.querySelector('#finder .busy')` ), 'under way: says so' );
	await b.ev( `${ row() }.click()` ); ok( await soon( b, `!!${ G }.session` ), 'joined from the list, mid-game' ); ok( await soon( a, `${ G }.session.members.length===2` ), 'both in it' );
	await press( a, '#menu-btn' ); await sleep( 300 ); ok( await a.ev( `!!document.querySelector('#mlist [data-a=mute]')` ), 'a stranger can be muted, voice or not' );
	await a.ev( `${ G }.session.leave()` ); ok( await soon( b, `${ G }.session.isOwner` ), 'the host leaves: the other is host' ); await sleep( 1500 );
	await press( a, '#over [data-a=title]' ); await sleep( 1000 ); await a.until( `!!window.${ G }&&!document.querySelector('#title').hidden` ); await press( a, '#title [data-a=quick]' ); ok( await soon( a, `${ G }.session?.code==='${ code }'`, 25000 ), 'still listed: a quick game finds it' );
	await a.ev( `${ G }.session.leave()` ); await b.ev( `${ G }.session.leave()` ); await sleep( 1200 ); await press( b, '#over [data-a=title]' ); await sleep( 1000 ); await b.until( `!!window.${ G }&&!document.querySelector('#title').hidden` );
	await press( b, '#title [data-a=quick]' ); ok( await soon( b, `!!${ G }.session`, 25000 ), 'nobody about: a quick game starts one' ); ok( await b.ev( `${ G }.session.isOwner&&${ G }.session.config.public===true&&${ G }.session.code!=='${ code }'` ), 'open to all' );
	await b.ev( `${ G }.session.leave()` ); await sleep( 500 );
	for ( const t of [ a, b ] ) ok( ! t.log.length, 'no errors ' + [ ...new Set( t.log ) ].join( ' ' ).slice( 0, 500 ) );

} catch ( e ) { bad ++; console.log( e.message ); } finally { await c.quit(); } process.exit( bad ? 1 : 0 );
