// The chat: what was said before is there for who comes in late, and after the host has left; it keeps to the newest unless scrolled up; the same size open, empty or not; not too fast.
// node tools/chat.mjs [folder]    (needs npm run dev)
import { openChrome, sleep } from './chrome.mjs';
const out = process.argv[ 2 ] ?? '/tmp', c = await openChrome( { size: '900,620', limit: 75 } ); let bad = 0;
const ok = ( v, what ) => { console.log( v ? 'ok  ' : 'BAD ', what ); if ( ! v ) bad ++; };
try {

	const page = 'http://localhost:5181/', way = '&t=loop&lag=40', a = await c.window( `${ page }?name=Ann&host=1${ way }`, 0 ); await a.until( '!!window.__mr?.session?.code' ); const code = await a.ev( '__mr.session.code' );
	const join = async ( n, x ) => { const t = await c.window( `${ page }?name=${ n }&join=${ code }${ way }`, x ); await t.until( '!!window.__mr' ); await t.ev( `document.querySelector('.join button').click()` ); await t.until( '!!window.__mr?.session' ); await sleep( 400 ); return t; };
	const key = ( t, k ) => t.ev( `(document.activeElement??document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'${ k }',code:'${ k }',bubbles:true}));0` ), open = async ( t ) => { if ( await t.ev( `document.querySelector('#chat input').hidden` ) ) await key( t, 'Enter' ); await sleep( 120 ); };
	const say = async ( t, text ) => { await open( t ); await t.ev( `document.querySelector('#chat input').value=${ JSON.stringify( text ) };0` ); await key( t, 'Enter' ); await sleep( 60 ); }, log = ( t ) => t.ev( `[...document.querySelectorAll('#chat .line')].map(l=>l.textContent)` ), box = ( t ) => t.ev( `(b=>[Math.round(b.width),Math.round(b.height)].join('x'))(document.querySelector('#chat .log').getBoundingClientRect())` );
	await open( a ); const empty = await box( a ); await a.shot( `${ out }/chat-empty.png` ); ok( + empty.split( 'x' )[ 1 ] > 120 && await a.ev( `getComputedStyle(document.querySelector('#chat .lines'),'::before').content.includes('No messages')` ), 'nothing said yet: the full size, and it says so: ' + empty );
	for ( const w of [ 'one', 'two', 'three', 'four' ] ) await say( a, w ); await say( a, 'five' ); const slow = await a.ev( `(e=>e.hidden?'':e.textContent)(document.querySelector('#chat .slow'))` ); ok( /Too fast/.test( slow ) && await a.ev( `document.querySelector('#chat input').value` ) === 'five', 'the fifth at once: ' + slow + ', and it stays there to send' ); await a.shot( `${ out }/chat-slow.png` );
	await sleep( 2600 ); await key( a, 'Enter' ); await sleep( 100 ); ok( ( await log( a ) ).join().endsWith( 'Ann five' ), 'a little later it goes' );
	const b = await join( 'Bo', 500 ); ok( ( await log( b ) ).slice( 0, 5 ).join() === 'Ann one,Ann two,Ann three,Ann four,Ann five', 'Bo comes in: all of it is there' ); await say( b, 'hello from Bo' ); await sleep( 200 );
	await a.ev( `document.querySelector('[data-a=leave]').click()` ); await b.until( '__mr.session.isOwner', 12000 ); const d = await join( 'Cat', 1000 ), l = await log( d ); ok( l.slice( 0, 6 ).join() === 'Ann one,Ann two,Ann three,Ann four,Ann five,Bo hello from Bo', 'Ann, the host, leaves; Cat comes in with the same code: all of it, from Bo' );
	// ---- a long one: scrolling
	await d.ev( `(()=>{const s=__mr.session;for(let i=0;i<150;i++)s.emit('chat',s.members[0].id,'line '+i+(i%7?'':' and a good deal more of it, enough to go over a few lines of the box, since they are not all as tall as each other'));0})()` ); await open( d ); await sleep( 400 );
	const at = () => d.ev( `(e=>({off:Math.round(e.scrollHeight-e.scrollTop-e.clientHeight),top:Math.round(e.scrollTop),more:!document.querySelector('#chat .more').hidden}))(document.querySelector('#chat .log'))` ), one = () => d.ev( `__mr.session.emit('chat',__mr.session.members[0].id,'one more');0` );
	ok( ( await at() ).off < 3 && await box( d ) === empty, 'full: the same size, at the newest: ' + JSON.stringify( await at() ) ); await one(); await sleep( 200 ); ok( ( await at() ).off < 3, 'another: still at the newest' ); await d.shot( `${ out }/chat-full.png` );
	await d.ev( `document.querySelector('#chat .log').scrollTop-=600;0` ); await sleep( 300 ); const was = await at(); await one(); await sleep( 300 ); const now = await at(); ok( Math.abs( now.top - was.top ) < 30 && now.more, 'scrolled up: it stays there, and says there\'s more' ); await d.shot( `${ out }/chat-more.png` );
	await d.ev( `document.querySelector('#chat .more').click();0` ); await sleep( 300 ); ok( ( await at() ).off < 3 && ! ( await at() ).more, 'a click on that: the newest' ); await key( d, 'Escape' ); await sleep( 200 ); ok( ( await at() ).off < 3, 'closed: its last few' );
	for ( const t of [ a, b, d ] ) ok( ! t.log.length, 'no errors ' + [ ...new Set( t.log ) ].join( ' ' ).slice( 0, 400 ) );

} catch ( e ) { bad ++; console.log( e.message ); } finally { await c.quit(); } process.exit( bad ? 1 : 0 );
