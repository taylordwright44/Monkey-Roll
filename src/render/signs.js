// The casino city's signs, drawn once on one sheet: adverts, neon, the big one over the door; and the message that runs along a blimp.
import * as THREE from 'three/webgpu';

const N = 256, W = 8, H = 6; // (cells across and down)
/** where each is: [ across, down, wide, high ] in cells. Two of one name with a 2: the other picture of it, by turns */
export const SIGNS = { casino: [ 0, 0, 4, 1 ], jackpot: [ 4, 0, 2, 1 ], jackpot2: [ 6, 0, 2, 1 ], hollow: [ 0, 1, 2, 1 ], temple: [ 2, 1, 2, 1 ], buffet: [ 4, 1, 2, 1 ], flights: [ 6, 1, 2, 1 ], hotel: [ 0, 2, 1, 2 ], slots: [ 1, 2, 1, 2 ], monkey: [ 2, 2, 2, 2 ], monkey2: [ 4, 2, 2, 2 ], drink: [ 6, 2, 1, 2 ], live: [ 7, 2, 1, 2 ], ball: [ 0, 4, 2, 1 ], odds: [ 2, 4, 2, 1 ], cards: [ 4, 4, 2, 1 ] };
/** a sign's place on the sheet: u, v of its lower left corner, how wide, how high */
export const signAt = ( name ) => { const [ a, b, w, h ] = SIGNS[ name ]; return [ a / W, 1 - ( b + h ) / H, w / W, h / H ]; };
const FONT = '"Arial Black", system-ui, sans-serif', PINK = '#ff4fa8', BLUE = '#4fdcff', GOLD = '#ffc93d', GREEN = '#4dffab', WHITE = '#fff6e2', T = Math.PI * 2;
const canvas = ( w, h ) => { if ( typeof document === 'undefined' ) return null; const c = document.createElement( 'canvas' ); c.width = w; c.height = h; return c; }; // (tests: no pictures)
const textured = ( c ) => { const t = c ? new THREE.CanvasTexture( c ) : new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

let made = null;
export function signs() {

	if ( made ) return made;
	const c = canvas( N * W, N * H ); if ( ! c ) return made = textured( null );
	const x = c.getContext( '2d' );
	const cell = ( name, back, draw ) => { const [ a, b, w, h ] = SIGNS[ name ]; x.save(); x.beginPath(); x.rect( a * N, b * N, w * N, h * N ); x.clip(); x.translate( a * N, b * N ); x.fillStyle = back; x.fillRect( 0, 0, w * N, h * N ); x.lineCap = x.lineJoin = 'round'; draw( w * N, h * N ); x.restore(); };
	const text = ( s, a, b, h, col, { wide = 1e4, line = null, glow = 0 } = {} ) => { x.save(); x.font = `900 ${ h }px ${ FONT }`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = col; x.shadowBlur = glow; if ( line ) { x.lineWidth = h * 0.16; x.strokeStyle = line; x.strokeText( s, a, b, wide ); } x.fillStyle = col; x.fillText( s, a, b, wide ); x.restore(); };
	const dot = ( a, b, r, col, sy = 1 ) => { x.fillStyle = col; x.beginPath(); x.ellipse( a, b, r, r * sy, 0, 0, T ); x.fill(); };
	const neon = ( col, w, path ) => { x.save(); x.shadowColor = col; x.shadowBlur = 22; for ( const [ c1, k ] of [ [ col, 1 ], [ '#ffffff', 0.35 ] ] ) { x.strokeStyle = c1; x.lineWidth = w * k; x.beginPath(); path(); x.stroke(); } x.restore(); };
	const down = ( s, a, h, y, step, col ) => [ ...s ].forEach( ( l, i ) => text( l, a, y + i * step, h, col, { glow: 24 } ) );

	cell( 'casino', '#3a0b2e', ( w, h ) => { text( 'MONKEY CASINO', w / 2, h * 0.53, 124, GOLD, { wide: w - 90, line: '#b3123f', glow: 20 } ); } );
	for ( const [ name, back, a, b ] of [ [ 'jackpot', '#7a0f2c', GOLD, WHITE ], [ 'jackpot2', '#e8a21c', '#7a0f2c', '#fffbe8' ] ] ) cell( name, back, ( w, h ) => { text( 'JACKPOT', w / 2, h * 0.4, 100, a, { wide: w - 60, glow: name === 'jackpot' ? 22 : 0 } ); text( '9,999,999 BANANAS', w / 2, h * 0.76, 40, b, { wide: w - 70 } ); } );
	cell( 'hollow', '#0d3b46', ( w, h ) => {

		text( 'VISIT', 170, 58, 34, WHITE ); text( 'MUSHROOM', 180, 112, 60, '#ff7cc4', { wide: 290 } ); text( 'HOLLOW', 180, 170, 60, '#ff7cc4', { wide: 270 } ); text( 'chill out. look down on people.', 180, 218, 20, WHITE, { wide: 290 } );
		x.fillStyle = '#f3e2f5'; x.fillRect( 400, 196, 34, 60 ); x.fillStyle = '#ff3f8e'; x.beginPath(); x.ellipse( 417, 204, 84, 40, 0, Math.PI, 0 ); x.fill(); for ( const [ a, b ] of [ [ 370, 190 ], [ 417, 176 ], [ 464, 190 ] ] ) dot( a, b, 9, WHITE );
		for ( const [ a, b, r, k ] of [ [ 470, 156, 13, 0 ], [ 452, 148, 17, 1 ], [ 428, 142, 20, 0 ], [ 414, 114, 20, 1 ], [ 410, 72, 31, 0 ] ] ) dot( a, b, r, k ? '#1fa88f' : '#3fd06a' ); for ( const s of [ - 1, 1 ] ) { dot( 410 + s * 12, 66, 9, WHITE ); dot( 408 + s * 12, 69, 4, '#140f18' ); x.fillStyle = '#8a5bff'; x.fillRect( 400 + s * 12, 56, 20, 9 ); } x.strokeStyle = '#140f18'; x.lineWidth = 4; x.beginPath(); x.arc( 410, 76, 13, 0.3, 2.2 ); x.stroke();

	} );
	cell( 'temple', '#244a26', ( w, h ) => { x.fillStyle = '#c3c7a4'; for ( let k = 0; k < 5; k ++ ) x.fillRect( 30 + k * 17, 206 - k * 34, 180 - k * 34, 34 ); x.fillStyle = '#18211a'; x.fillRect( 108, 172, 24, 68 ); dot( 330, 46, 22, '#7d7486' ); dot( 323, 40, 6, '#5c5468' ); text( 'TEMPLE TOURS', 360, 104, 48, GOLD, { wide: 270 } ); text( '* boulders included', 360, 156, 28, WHITE, { wide: 260 } ); text( 'NO REFUNDS', 360, 206, 34, '#ff8a5a', { wide: 250 } ); } );
	cell( 'buffet', '#4b1c78', ( w, h ) => { text( 'ALL YOU CAN EAT', w / 2, 56, 40, WHITE, { wide: 440 } ); text( 'BANANAS', 210, 136, 78, GOLD, { wide: 330, glow: 14 } ); text( 'open till you are full', 210, 210, 26, WHITE, { wide: 340 } ); x.strokeStyle = GOLD; x.lineWidth = 30; for ( const k of [ 0, 1, 2 ] ) { x.beginPath(); x.arc( 380 + k * 22, 120, 62, - 0.4 + k * 0.1, 1.35 + k * 0.1 ); x.stroke(); } } );
	cell( 'flights', '#123f8a', ( w, h ) => { for ( const [ a, b, r ] of [ [ 60, 210, 44 ], [ 120, 222, 36 ], [ 440, 60, 34 ], [ 480, 70, 26 ] ] ) dot( a, b, r, '#cfe8ff', 0.6 ); text( 'JET STREAM AIR', w / 2, 88, 54, WHITE, { wide: 440 } ); text( 'landing not guaranteed', w / 2, 158, 34, GOLD, { wide: 400 } ); } );
	cell( 'ball', '#063c34', ( w, h ) => { dot( 90, 128, 62, '#8fe9ff' ); dot( 90, 128, 52, '#0d6d8c' ); dot( 90, 134, 28, '#a8582c' ); dot( 90, 142, 18, '#f6d9a0' ); for ( const s of [ - 1, 1 ] ) { dot( 90 + s * 28, 126, 10, '#a8582c' ); dot( 90 + s * 8, 130, 4, '#140f18' ); } text( 'USED BALLS', 330, 92, 56, GREEN, { wide: 320, glow: 10 } ); text( 'one careful monkey', 330, 164, 32, WHITE, { wide: 310 } ); } );
	cell( 'odds', '#1a1030', ( w, h ) => { text( 'YOU LOSE SOME,', w / 2, 88, 48, BLUE, { wide: 430, glow: 16 } ); text( 'YOU LOSE MORE', w / 2, 168, 54, PINK, { wide: 440, glow: 16 } ); } );
	cell( 'cards', '#12331f', ( w, h ) => { for ( const [ i, s, col ] of [ [ 0, '♠', '#1b1a26' ], [ 1, '♥', '#d8202f' ], [ 2, '♣', '#1b1a26' ], [ 3, '♦', '#d8202f' ] ] ) { x.save(); x.translate( 92 + i * 109, 128 ); x.rotate( ( i - 1.5 ) * 0.09 ); x.fillStyle = WHITE; x.fillRect( - 46, - 78, 92, 156 ); text( s, 0, 6, 96, col ); x.restore(); } } );
	cell( 'hotel', '#1a0f3a', ( w ) => down( 'HOTEL', w / 2, 82, 70, 93, BLUE ) ); cell( 'slots', '#3a0b2e', ( w ) => down( 'SLOTS', w / 2, 82, 70, 93, GOLD ) );
	cell( 'live', '#0d2c22', ( w ) => { down( 'LIVE', w / 2, 78, 66, 84, GREEN ); neon( PINK, 12, () => { x.moveTo( 100, 456 ); x.lineTo( 100, 388 ); x.lineTo( 160, 374 ); x.lineTo( 160, 442 ); } ); dot( 84, 458, 20, PINK, 0.75 ); dot( 144, 444, 20, PINK, 0.75 ); } );
	cell( 'drink', '#0b1f3d', () => { neon( BLUE, 14, () => { x.moveTo( 40, 110 ); x.lineTo( 216, 110 ); x.lineTo( 128, 230 ); x.closePath(); x.moveTo( 128, 230 ); x.lineTo( 128, 350 ); x.moveTo( 76, 352 ); x.lineTo( 180, 352 ); } ); neon( PINK, 10, () => { x.moveTo( 150, 176 ); x.lineTo( 206, 52 ); } ); dot( 150, 150, 16, GREEN ); text( 'BAR', 128, 440, 86, PINK, { glow: 22 } ); } );
	// (a monkey in neon, tipping his hat)
	for ( const [ name, tip ] of [ [ 'monkey', 0 ], [ 'monkey2', 1 ] ] ) cell( name, '#160a2e', () => {

		neon( GOLD, 14, () => { x.arc( 256, 270, 104, 0, T ); for ( const s of [ - 1, 1 ] ) { x.moveTo( 256 + s * 128 + 34, 262 ); x.arc( 256 + s * 128, 262, 34, 0, T ); } } ); neon( '#ff9a5a', 12, () => { x.ellipse( 256, 316, 68, 44, 0, 0, T ); } ); neon( PINK, 11, () => { x.arc( 256, 306, 36, 0.35, Math.PI - 0.35 ); } );
		for ( const s of [ - 1, 1 ] ) if ( tip && s > 0 ) neon( WHITE, 11, () => { x.moveTo( 280, 240 ); x.quadraticCurveTo( 300, 224, 322, 240 ); } ); else { dot( 256 + s * 42, 238, 17, WHITE ); }
		x.save(); x.translate( 256 + tip * 66, 176 - tip * 54 ); x.rotate( tip * 0.42 ); neon( BLUE, 14, () => { x.moveTo( - 108, 0 ); x.lineTo( 108, 0 ); x.moveTo( - 66, - 4 ); x.lineTo( - 60, - 104 ); x.lineTo( 60, - 104 ); x.lineTo( 66, - 4 ); } ); neon( PINK, 12, () => { x.moveTo( - 62, - 28 ); x.lineTo( 62, - 28 ); } ); x.restore();
		neon( GOLD, 14, () => { x.moveTo( 180, 372 ); x.quadraticCurveTo( 140, 440, 150, 500 ); x.moveTo( 332, 372 ); if ( tip ) x.bezierCurveTo( 440, 420, 460, 250, 396, 150 ); else x.quadraticCurveTo( 372, 440, 362, 500 ); } );

	} );
	return made = textured( c );

}

/** a message that runs round and round: say( text ) writes another */
export function ticker() {

	const c = canvas( 2048, 128 ), t = textured( c ); t.wrapS = THREE.RepeatWrapping;
	return { texture: t, say( s ) { if ( ! c ) return; const x = c.getContext( '2d' ); x.fillStyle = '#1a0626'; x.fillRect( 0, 0, 2048, 128 ); x.font = `900 92px ${ FONT }`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = GOLD; x.fillText( s, 1024, 68, 1980 ); t.needsUpdate = true; } };

}
