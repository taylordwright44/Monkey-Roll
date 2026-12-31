// The pretend controller for the checking scripts: const p = await plug(); await p.tap( 'a' ); await p.push( 'lx', 1 ); p.felt; p.out()
import { spawn } from 'node:child_process';
import { sleep } from './chrome.mjs';
export async function plug() {

	const s = spawn( 'python3', [ new URL( './pad.py', import.meta.url ).pathname ], { stdio: [ 'pipe', 'pipe', 'inherit' ] } ), felt = []; process.on( 'exit', () => s.kill() );
	await new Promise( ( ok, no ) => { s.on( 'exit', () => no( new Error( 'no pretend controller: is /dev/uinput there to write to?' ) ) ); s.stdout.on( 'data', ( d ) => { for ( const l of String( d ).trim().split( '\n' ) ) if ( l === 'ready' ) ok(); else felt.push( l.split( ' ' ).slice( 1 ).map( Number ) ); } ); } );
	const say = ( ...a ) => s.stdin.write( a.join( ' ' ) + '\n' ), D = { up: [ 'dy', - 1 ], down: [ 'dy', 1 ], left: [ 'dx', - 1 ], right: [ 'dx', 1 ] };
	const hold = ( n, v = 1 ) => ( D[ n ] ? say( 'x', D[ n ][ 0 ], v ? D[ n ][ 1 ] : 0 ) : say( n === 'lt' || n === 'rt' ? 'x' : 'b', n, v ) );
	return { felt, hold, push: ( n, v ) => say( 'x', n, v ), tap: async ( n, ms = 70 ) => { hold( n, 1 ); await sleep( ms ); hold( n, 0 ); await sleep( 90 ); }, out: () => s.stdin.end() };

}
