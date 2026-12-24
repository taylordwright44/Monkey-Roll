// One Chrome for the checking scripts, always closed again: const c = await openChrome(); const t = await c.tab( url ); …; await c.quit()
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const sleep = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );
export async function openChrome( { size = '1600,900', limit = 100, flags = [], soft = false } = {} ) {

	const PORT = 9400 + Math.floor( Math.random() * 400 ), profile = mkdtempSync( join( tmpdir(), 'monkey-roll-chrome-' ) );
	const chrome = spawn( process.env.CHROME ?? 'google-chrome', [ ...( soft ? [ '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing' ] : [ '--enable-unsafe-webgpu', '--ozone-platform=x11', '--use-angle=vulkan', '--enable-features=Vulkan,VulkanFromANGLE' ] ), '--no-first-run', '--no-default-browser-check', '--mute-audio', ...flags, '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', `--remote-debugging-port=${ PORT }`, `--user-data-dir=${ profile }`, `--window-size=${ size }`, 'about:blank' ], { stdio: 'ignore' } );
	const quit = async () => { if ( chrome.exitCode === null && ! chrome.signalCode ) { chrome.kill(); for ( let i = 0; i < 30 && chrome.exitCode === null && ! chrome.signalCode; i ++ ) await sleep( 100 ); if ( chrome.exitCode === null && ! chrome.signalCode ) chrome.kill( 'SIGKILL' ); await sleep( 300 ); } rmSync( profile, { recursive: true, force: true } ); };
	for ( const s of [ 'SIGINT', 'SIGTERM' ] ) process.on( s, () => { chrome.kill( 'SIGKILL' ); process.exit( 130 ); } );
	setTimeout( async () => { console.log( 'TIMED OUT' ); await quit(); process.exit( 2 ); }, limit * 1000 ).unref();
	for ( let i = 0; i < 40; i ++ ) { try { await fetch( `http://127.0.0.1:${ PORT }/json/version` ); break; } catch { await sleep( 250 ); } }
	const attach = async ( t ) => {

		const ws = new WebSocket( t.webSocketDebuggerUrl );
		await new Promise( ( r, j ) => { ws.onopen = r; ws.onerror = j; } );
		let id = 0; const pend = new Map(), log = [];
		ws.onmessage = ( e ) => { const m = JSON.parse( e.data ); if ( pend.has( m.id ) ) { pend.get( m.id )( m ); pend.delete( m.id ); } if ( m.method === 'Runtime.consoleAPICalled' && /error|warning/.test( m.params.type ) ) log.push( m.params.args.map( ( a ) => a.value ?? a.description ).join( ' ' ).slice( 0, 700 ) ); if ( m.method === 'Runtime.exceptionThrown' ) log.push( ( m.params.exceptionDetails.exception?.description ?? '' ).slice( 0, 700 ) ); };
		const send = ( method, params = {} ) => Promise.race( [ new Promise( ( r ) => { const i = ++ id; pend.set( i, r ); ws.send( JSON.stringify( { id: i, method, params } ) ); } ), sleep( 30000 ).then( () => { throw new Error( 'timed out: ' + method + ' ' + log.join( '\n' ) ); } ) ] );
		const ev = async ( x ) => { const r = await send( 'Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true } ); if ( r.result?.exceptionDetails ) throw new Error( r.result.exceptionDetails.exception?.description ?? 'error in page' ); return r.result?.result?.value; };
		await send( 'Runtime.enable' );
		const until = async ( x, ms = 30000 ) => { const t0 = Date.now(); while ( ! await ev( x ) ) { if ( Date.now() - t0 > ms ) throw new Error( `never: ${ x }\n${ log.join( '\n' ) }` ); await sleep( 100 ); } return Date.now() - t0; };
		return { close: () => fetch( `http://127.0.0.1:${ PORT }/json/close/${ t.id }` ), crash: () => ws.send( JSON.stringify( { id: ++ id, method: 'Page.crash' } ) ), ev, send, until, log, front: () => fetch( `http://127.0.0.1:${ PORT }/json/activate/${ t.id }` ), shot: async ( f ) => writeFileSync( f, Buffer.from( ( await send( 'Page.captureScreenshot', { format: 'png' } ) ).result.data, 'base64' ) ) };

	};
	const tab = async ( url ) => attach( await ( await fetch( `http://127.0.0.1:${ PORT }/json/new?${ encodeURIComponent( url ) }`, { method: 'PUT' } ) ).json() );
	// a window of its own, `left` px across: both stay on show
	const window = async ( url, left = 0 ) => {

		const v = await ( await fetch( `http://127.0.0.1:${ PORT }/json/version` ) ).json(), ws = new WebSocket( v.webSocketDebuggerUrl );
		await new Promise( ( r ) => { ws.onopen = r; } );
		const id = await new Promise( ( r ) => { ws.onmessage = ( e ) => r( JSON.parse( e.data ).result.targetId ); ws.send( JSON.stringify( { id: 1, method: 'Target.createTarget', params: { url, newWindow: true, left, top: 0, width: 900, height: 620 } } ) ); } );
		ws.close();
		return attach( ( await ( await fetch( `http://127.0.0.1:${ PORT }/json/list` ) ).json() ).find( ( t ) => t.id === id ) );

	};
	return { tab, window, quit };

}
