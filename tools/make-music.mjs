// Makes public/music from the songs as downloaded: all as loud as each other (−18 LUFS), silence at the end cut off, smaller.
//   node tools/make-music.mjs <folder with the mp3s> [ name … ]       (only those; needs ffmpeg)
import { execFile } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
// name here → part of the file's name, where it ends (s; else its own end)
const SONGS = { title: [ 'monkey-game' ], meadow: [ 'the_mountain', 107.7 ], canyon: [ 'el-frontier-desperado', 172.2 ], peaks: [ 'castle-in-the-mist' ], jungle: [ 'drum-and-bass-jungle', 197.5 ], shrooms: [ 'lofi-midnight-club', 135.7 ], breezy: [ 'aurec-house' ], space: [ 'spaceship-arcade', 109.2 ], carnival: [ 'circus', 56.2 ], candy: [ 'candy-bubbles' ], haunted: [ 'haunted-halloween' ], sky: [ 'dangerous-love' ], casino: [ 'upbeat-jazz' ] };
const from = process.argv[ 2 ], out = new URL( '../public/music/', import.meta.url ).pathname, LOUD = - 18;
if ( ! from ) throw new Error( 'which folder?' );
mkdirSync( out, { recursive: true } );
await Promise.all( Object.entries( SONGS ).filter( ( [ n ] ) => process.argv.length < 4 || process.argv.includes( n, 3 ) ).map( async ( [ name, [ part, end ] ] ) => {

	const file = readdirSync( from ).find( ( f ) => f.includes( part ) ); if ( ! file ) throw new Error( `no ${ part }` );
	const run = ( args ) => new Promise( ( ok, no ) => execFile( 'ffmpeg', [ '-hide_banner', '-nostats', '-y', '-threads', '1', '-i', join( from, file ), ...( end ? [ '-t', String( end ) ] : [] ), ...args ], ( e, _, err ) => ( e ? no( e ) : ok( err ) ) ) );
	const loud = + /I:\s+(-[\d.]+) LUFS\s+Threshold/.exec( await run( [ '-af', 'ebur128', '-f', 'null', '-' ] ) )[ 1 ];
	await run( [ '-vn', '-map_metadata', '-1', '-af', `volume=${ ( LOUD - loud ).toFixed( 2 ) }dB,alimiter=limit=0.89:level=false`, '-ar', '44100', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', join( out, name + '.m4a' ) ] );
	console.log( name, '←', file, `${ loud } LUFS` );

} ) );
