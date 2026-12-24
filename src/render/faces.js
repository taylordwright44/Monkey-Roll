// The casino's pictures, drawn once on one sheet (stage.js: FACE, cellAt): cards, a slot machine's symbols, dice, a wheel's pockets, a chip.
import * as THREE from 'three/webgpu';
import { FACE } from '../game/stage.js';

const N = 256, RED = '#d8202f', INK = '#1b1a26', GOLD = '#f7bd32', IVORY = '#fff8ea';
let made = null;
export function faces() {

	if ( made ) return made;
	const c = document.createElement( 'canvas' ), x = c.getContext( '2d' ); c.width = N * 4; c.height = N * 5;
	const T = Math.PI * 2, dot = ( a, b, r, col ) => { x.fillStyle = col; x.beginPath(); x.arc( a, b, r, 0, T ); x.fill(); };
	// (in a cell of its own, 0 … 1 across and down)
	const cell = ( name, draw ) => { const i = FACE[ name ]; x.save(); x.beginPath(); x.rect( ( i % 4 ) * N, Math.floor( i / 4 ) * N, N, N ); x.clip(); x.translate( ( i % 4 ) * N, Math.floor( i / 4 ) * N ); x.scale( N, N ); draw(); x.restore(); };
	const fill = ( col ) => { x.fillStyle = col; x.fillRect( 0, 0, 1, 1 ); };
	const text = ( s, a, b, h, col, line = null ) => { x.save(); x.translate( a, b ); x.scale( h / 100, h / 100 ); x.font = '900 100px "Arial Black", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if ( line ) { x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = line; x.strokeText( s, 0, 0 ); } x.fillStyle = col; x.fillText( s, 0, 0 ); x.restore(); };
	const pip = ( suit, a, b, r ) => {

		x.save(); x.translate( a, b ); x.scale( r, r ); x.fillStyle = suit === 'heart' || suit === 'diamond' ? RED : INK; x.beginPath();
		if ( suit === 'diamond' ) { x.moveTo( 0, - 1 ); x.lineTo( 0.75, 0 ); x.lineTo( 0, 1 ); x.lineTo( - 0.75, 0 ); }
		if ( suit === 'heart' ) { x.moveTo( 0, 0.95 ); x.bezierCurveTo( - 1.7, - 0.35, - 0.75, - 1.35, 0, - 0.45 ); x.bezierCurveTo( 0.75, - 1.35, 1.7, - 0.35, 0, 0.95 ); }
		if ( suit === 'spade' ) { x.moveTo( 0, - 1 ); x.bezierCurveTo( - 1.75, 0.3, - 0.75, 1.15, - 0.08, 0.4 ); x.lineTo( - 0.35, 1 ); x.lineTo( 0.35, 1 ); x.lineTo( 0.08, 0.4 ); x.bezierCurveTo( 0.75, 1.15, 1.75, 0.3, 0, - 1 ); }
		if ( suit === 'club' ) { for ( const [ p, q ] of [ [ 0, - 0.5 ], [ - 0.5, 0.2 ], [ 0.5, 0.2 ] ] ) { x.moveTo( p + 0.46, q ); x.arc( p, q, 0.46, 0, T ); } x.moveTo( 0, - 0.1 ); x.lineTo( - 0.35, 1 ); x.lineTo( 0.35, 1 ); }
		x.fill(); x.restore();

	};
	// (a card is 5 by 7: drawn as it is, then pressed into its cell)
	for ( const [ name, letter, suit ] of [ [ 'ace', 'A', 'spade' ], [ 'king', 'K', 'heart' ], [ 'queen', 'Q', 'diamond' ], [ 'jack', 'J', 'club' ] ] ) cell( name, () => {

		fill( IVORY ); x.scale( 1 / 5, 1 / 7 ); x.strokeStyle = suit === 'heart' || suit === 'diamond' ? RED : INK; x.lineWidth = 0.09; x.strokeRect( 0.22, 0.22, 4.56, 6.56 );
		for ( const turn of [ 0, 1 ] ) { x.save(); if ( turn ) { x.translate( 5, 7 ); x.rotate( Math.PI ); } text( letter, 0.85, 0.95, 1.05, x.strokeStyle ); pip( suit, 0.85, 1.95, 0.4 ); x.restore(); }
		pip( suit, 2.5, 3.5, 1.45 );

	} );
	cell( 'back', () => { fill( IVORY ); x.fillStyle = '#7b1fa2'; x.fillRect( 0.05, 0.036, 0.9, 0.928 ); x.save(); x.beginPath(); x.rect( 0.05, 0.036, 0.9, 0.928 ); x.clip(); x.strokeStyle = GOLD; x.lineWidth = 0.014; for ( let k = - 8; k < 16; k ++ ) for ( const s of [ - 1, 1 ] ) { x.beginPath(); x.moveTo( k / 8, 0 ); x.lineTo( k / 8 + s, 1 ); x.stroke(); } x.restore(); } );
	cell( 'seven', () => { fill( IVORY ); text( '7', 0.5, 0.54, 0.95, RED, GOLD ); } );
	cell( 'cherry', () => { fill( IVORY ); x.strokeStyle = '#3c8d2f'; x.lineWidth = 0.045; for ( const a of [ 0.3, 0.7 ] ) { x.beginPath(); x.moveTo( 0.56, 0.12 ); x.quadraticCurveTo( a, 0.3, a, 0.6 ); x.stroke(); } x.fillStyle = '#4db13c'; x.beginPath(); x.ellipse( 0.72, 0.15, 0.17, 0.08, 0.3, 0, T ); x.fill(); for ( const a of [ 0.3, 0.7 ] ) { dot( a, 0.7, 0.2, RED ); dot( a - 0.06, 0.63, 0.05, '#ff9aa2' ); } } );
	cell( 'bell', () => { fill( IVORY ); dot( 0.5, 0.82, 0.09, '#b87914' ); x.fillStyle = GOLD; x.beginPath(); x.moveTo( 0.12, 0.76 ); x.bezierCurveTo( 0.32, 0.62, 0.2, 0.16, 0.5, 0.14 ); x.bezierCurveTo( 0.8, 0.16, 0.68, 0.62, 0.88, 0.76 ); x.closePath(); x.fill(); x.lineWidth = 0.03; x.strokeStyle = '#b87914'; x.stroke(); } );
	const L = 0.25, M = 0.5, H = 0.75, D = { one: [ [ M, M ] ], two: [ [ L, L ], [ H, H ] ], three: [ [ L, L ], [ M, M ], [ H, H ] ], four: [ [ L, L ], [ H, H ], [ L, H ], [ H, L ] ], five: [ [ L, L ], [ H, H ], [ L, H ], [ H, L ], [ M, M ] ], six: [ [ L, L ], [ H, H ], [ L, H ], [ H, L ], [ L, M ], [ H, M ] ] };
	for ( const [ name, at ] of Object.entries( D ) ) cell( name, () => { fill( RED ); for ( const [ a, b ] of at ) dot( a, b, name === 'one' ? 0.16 : 0.1, '#ffffff' ); } );
	for ( const [ name, col ] of [ [ 'red', '#cf1f30' ], [ 'black', '#242231' ], [ 'green', '#12924f' ], [ 'gold', GOLD ], [ 'ivory', IVORY ] ] ) cell( name, () => { fill( col ); if ( name === 'gold' || name === 'ivory' ) return; x.fillStyle = GOLD; x.fillRect( 0, 0, 0.05, 1 ); x.fillRect( 0.95, 0, 0.05, 1 ); } );
	cell( 'chip', () => { fill( RED ); dot( 0.5, 0.5, 0.52, RED ); x.fillStyle = IVORY; for ( let k = 0; k < 8; k ++ ) { x.beginPath(); x.moveTo( 0.5, 0.5 ); x.arc( 0.5, 0.5, 0.52, k * T / 8 - 0.16, k * T / 8 + 0.16 ); x.fill(); } dot( 0.5, 0.5, 0.36, IVORY ); dot( 0.5, 0.5, 0.325, RED ); text( '$', 0.5, 0.52, 0.42, GOLD ); } );
	made = new THREE.CanvasTexture( c ); made.colorSpace = THREE.SRGBColorSpace; made.anisotropy = 8;
	return made;

}
