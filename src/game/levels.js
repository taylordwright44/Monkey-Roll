// The courses and their stages (stage.js builds them). Every one can be finished: test/levels.test.js rolls a bot through
// each, along its route.
import { buildStage } from './stage.js';

const { sin, cos, PI, abs, max, min, floor } = Math;
const smooth = ( t ) => { t = max( 0, min( 1, t ) ); return t * t * ( 3 - 2 * t ); };
// there and back: 0, held, 1, held, … (each way `go` s, each stop `stop` s)
const shuttle = ( T, go, stop ) => { const P = 2 * ( go + stop ), t = ( ( T % P ) + P ) % P; return t < stop ? 0 : t < stop + go ? smooth( ( t - stop ) / go ) : t < 2 * stop + go ? 1 : 1 - smooth( ( t - 2 * stop - go ) / go ); };
const pad = ( S, x = 0, y = 0, z = 0 ) => { S.start( x, y, z + 0.7 ); S.box( x, y, z, 8, 7 ); };
const end = ( S, x, y, z, yaw = 0, w = 7 ) => { S.box( x, y, z, w, 8, { yaw } ); S.goal( x, y, z, yaw ); };

export const COURSES = [
	{ name: 'Meadow', level: 'Easy', theme: 'meadow', stages: [
		{ name: 'First Roll', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, - 0.6, 16 ], [ 0, - 1.6, 30 ], [ 0, - 1.6, 40 ] ], { w: 6, rail: 2 } );
			end( S, 0, - 1.6, 44 );
			S.bananas( [ 0, - 0.2, 8 ], [ 0, - 1.6, 32 ], 9 ); S.bunch( 2.2, - 1.6, 37 );
			S.route( [ 0, 20 ], [ 0, 48 ] );

		} },
		{ name: 'Easy Does It', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 10 ], [ 9, 0, 22 ], [ 9, 0, 34 ], [ - 5, 0, 46 ], [ - 5, 0, 56 ] ], { w: 5 } );
			end( S, - 5, 0, 60 );
			for ( const [ x, z ] of [ [ 0, 9 ], [ 4.4, 16 ], [ 9, 23 ], [ 9.6, 28 ], [ 8.4, 35 ], [ 2, 40.4 ], [ - 4.6, 47 ], [ - 5, 52 ] ] ) S.banana( x, 0, z );
			S.box( 15.5, 0, 28, 8, 1.8 ); S.bunch( 18.5, 0, 28 );
			S.route( [ 0, 10 ], [ 4.4, 16 ], [ 8.6, 22 ], [ 9.6, 28 ], [ 8.6, 34 ], [ 2, 40.4 ], [ - 4.6, 46.5 ], [ - 5, 52 ], [ - 5, 64 ] );

		} },
		{ name: 'Rolling Hills', make( S ) {

			pad( S, 0, 3, 0 );
			S.path( [ [ 0, 3, 3.5 ], [ 0, 2.6, 8 ], [ 0, 0, 17 ], [ 0, 1.8, 26 ], [ 0, - 0.6, 36 ], [ 0, 1.2, 45 ], [ 0, 1.2, 50 ] ], { w: 5.5, rail: 2 } );
			end( S, 0, 1.2, 54 );
			S.bananas( [ - 1.5, 0.2, 15 ], [ - 1.5, 0.2, 19 ], 3 ); S.bananas( [ 1.5, - 0.4, 34 ], [ 1.5, - 0.4, 38 ], 3 ); S.bunch( 0, 1.8, 26 );
			S.route( [ 0, 25, { v: 9 } ], [ 0, 45, { v: 9 } ], [ 0, 58 ] );

		} },
		{ name: 'Two Ways Over', make( S ) {

			pad( S );
			S.disc( 0, 0, 11, 8 );
			S.path( [ [ 0, 0, 18.5 ], [ 0, 0, 34.5 ] ], { w: 1.4 } );
			S.path( [ [ 6, 0, 14 ], [ 15, 0, 19 ], [ 17, 0, 27 ], [ 13, 0, 36 ], [ 5.5, 0, 40 ] ], { w: 4 } );
			S.disc( 0, 0, 42, 8 );
			end( S, 0, 0, 53 );
			S.bananas( [ 0, 0, 20 ], [ 0, 0, 33 ], 7 ); S.ring( 0, 0, 11, 5, 6 ); S.bunch( 17, 0, 27 );
			S.route( [ 5, 13.5 ], [ 11, 16.4 ], [ 15, 19.4 ], [ 16.8, 27 ], [ 13, 35.6 ], [ 6, 39.6 ], [ 0, 44 ], [ 0, 57 ] );

		} },
		{ name: 'Ferry Ride', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 13 ] ], { w: 5 } );
			S.moving( 0, 0, 16.2, ( T ) => ( { z: 13.6 * shuttle( T, 4, 2 ) } ) ).box( 0, 0, 0, 6, 6 );
			S.path( [ [ 0, 0, 33 ], [ 0, 0, 43 ] ], { w: 5 } );
			end( S, 0, 0, 47 );
			S.bananas( [ 0, 0, 20.5 ], [ 0, 0, 31 ], 6 ); S.bananas( [ - 1.6, 0, 36 ], [ 1.6, 0, 36 ], 3 );
			S.route( [ 0, 11, { v: 4, wait: ( T ) => ( T % 12 ) < 0.8 } ], [ 0, 0, { v: 5, r: 0.8, at: ( T ) => [ 0, 16.2 + 13.6 * shuttle( T, 4, 2 ) ], wait: ( T, b ) => b.z > 29 } ], [ 0, 38 ], [ 0, 51 ] );

		} },
		{ name: 'Merry-go-round', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 10 ] ], { w: 4.5 } );
			S.moving( 0, 0, 19.2, ( T ) => ( { yaw: T * 0.55 } ) ).disc( 0, 0, 0, 9 ).wall( 0, 0, 0, 1.6, 1.6, 1.4 );
			S.path( [ [ 0, 0, 28.4 ], [ 0, 0, 36 ] ], { w: 4.5 } );
			end( S, 0, 0, 40 );
			S.ring( 0, 0, 19.2, 6, 10 ); S.bunch( 7.6, 0, 19.2 );
			S.route( [ 0, 9 ], [ 4.5, 17, { r: 2 } ], [ 3.5, 23, { r: 1.6 } ], [ 0, 28, { v: 5, r: 1 } ], [ 0, 33 ], [ 0, 44 ] );

		} }
	] },
	{ name: 'Canyon', level: 'Tricky', theme: 'canyon', stages: [
		{ name: 'Switchback', make( S ) {

			pad( S, 0, 6, 0 );
			S.path( [ [ 0, 6, 3.5 ], [ 0, 5.6, 9 ], [ 11, 4.5, 14 ], [ 13, 4, 20 ], [ 2, 3, 26 ], [ - 10, 2, 31 ], [ - 11, 1.5, 37 ], [ 0, 0.6, 43 ], [ 6, 0, 49 ], [ 6, 0, 54 ] ], { w: 4 } );
			end( S, 6, 0, 58 );
			for ( const [ x, y, z ] of [ [ 5, 5.2, 11 ], [ 13, 4.1, 17.5 ], [ 7, 3.5, 23.6 ], [ - 4, 2.5, 28.7 ], [ - 11.5, 1.7, 34 ], [ - 5, 1, 40.4 ], [ 4, 0.3, 46 ] ] ) S.banana( x, y, z );
			S.bunch( 6, 0, 52 );
			S.route( [ 0, 7 ], [ 3, 10.2, { v: 5 } ], [ 7, 12 ], [ 11, 14, { v: 5 } ], [ 13.4, 17.3, { v: 4 } ], [ 12.4, 20.4, { v: 4 } ], [ 7.4, 23.4, { v: 5 } ], [ 2, 26 ], [ - 5, 28.8 ], [ - 10, 31, { v: 5 } ], [ - 12, 34.2, { v: 4 } ], [ - 10.6, 37.2, { v: 4 } ], [ - 5.6, 40.2, { v: 5 } ], [ 0, 43, { v: 5 } ], [ 4.4, 46.4, { v: 5 } ], [ 6, 50, { v: 5 } ], [ 6, 62 ] );

		} },
		{ name: 'Pinball', make( S ) {

			pad( S, 0, 5, 0 );
			S.path( [ [ 0, 5, 3.4, 8 ], [ 0, 4.6, 8, 13 ], [ 0, 0.6, 40, 13 ], [ 0, 0, 47, 7 ] ], { rail: 2, smooth: false } );
			for ( const [ x, z ] of [ [ - 3.6, 13 ], [ 3.6, 13 ], [ 0, 18 ], [ - 4, 23 ], [ 4, 23 ], [ 0, 28 ], [ - 3.4, 33 ], [ 3.4, 33 ] ] ) S.bumper( x, 4.6 - ( z - 8 ) / 8, z, 0.85 );
			end( S, 0, 0, 51 );
			S.bananas( [ - 5.4, 3.4, 18 ], [ - 5.4, 2.2, 28 ], 4 ); S.bananas( [ 5.4, 3.4, 18 ], [ 5.4, 2.2, 28 ], 4 ); S.bunch( 0, 3, 23 );
			S.route( [ 0, 10, { v: 5 } ], [ 2.2, 17, { v: 5 } ], [ 1.9, 20, { v: 5 } ], [ 1.6, 24, { v: 5, r: 1 } ], [ 2.4, 28, { v: 4, r: 1 } ], [ 0.4, 31, { v: 4, r: 1 } ], [ 0, 37 ], [ 0, 55 ] );

		} },
		{ name: 'Leap of Faith', make( S ) {

			pad( S, 0, 9, 0 );
			S.path( [ [ 0, 9, 3.5 ], [ 0, 8.6, 8 ], [ 0, 3.4, 19 ], [ 0, 2, 25 ], [ 0, 2.7, 29.5 ] ], { w: 4.5, rail: 2 } );
			S.box( 0, 0, 44, 9, 16 );
			S.path( [ [ 0, 0, 52 ], [ 0, 0, 60 ] ], { w: 3 } );
			end( S, 0, 0, 64 );
			S.bananas( [ 0, 7, 11.5 ], [ 0, 2.2, 24 ], 5 ); S.bananas( [ 0, 2.6, 31.6 ], [ 0, 1.1, 35.9 ], 3 ); S.bunch( - 3.6, 0, 50 );
			S.route( [ 0, 30, { v: 16 } ], [ 0, 45, { v: 5, r: 2 } ], [ 0, 52, { v: 5 } ], [ 0, 68 ] );

		} },
		{ name: 'Sweepers', make( S ) {

			pad( S );
			S.box( 0, 0, 18.5, 11, 30 );
			for ( const [ z, w, o ] of [ [ 12, 1.1, 0 ], [ 24, - 1.3, 1 ] ] ) S.moving( 0, 0, z, ( T ) => ( { yaw: o + T * w } ) ).box( 0, 0.95, 0, 8, 0.6, { h: 0.75, kind: 4, side: 4 } ).disc( 0, 1.3, 0, 0.8, { h: 1.3, kind: 4 } );
			S.path( [ [ 0, 0, 33.5 ], [ 0, 0, 41 ] ], { w: 3.4 } );
			end( S, 0, 0, 45 );
			S.ring( 0, 0, 12, 3.4, 6 ); S.ring( 0, 0, 24, 3.4, 6 ); S.bunch( 4.6, 0, 18 );
			S.route( [ 4.8, 5, { v: 4, r: 0.6 } ], [ 4.8, 12, { v: 6, r: 0.8 } ], [ 4.8, 18, { v: 6, r: 0.8 } ], [ 4.8, 28, { v: 6, r: 0.8 } ], [ 3, 31, { v: 5 } ], [ 0, 33.4, { v: 4, r: 0.9 } ], [ 0, 49 ] );

		} },
		{ name: 'Corkscrew', make( S ) {

			const pts = [ [ 0, 12, 3.5 ], [ 0, 11.9, 6 ] ], c = 9;
			for ( let k = 0; k <= 20; k ++ ) { const a = k / 20 * PI * 4; pts.push( [ c - c * cos( a ), 11.7 - 11 * k / 20, 9 + c * sin( a ), 4.2, 0.16 ] ); }
			// (round to the left twice, down inside itself, then out straight on)
			pts.push( [ 0, 0.4, 12.5, 4.2, 0.05 ], [ 0, 0.2, 17 ], [ 0, 0, 26 ] );
			pad( S, 0, 12, 0 );
			S.path( pts, { w: 4.2, rail: 2 } );
			end( S, 0, 0, 30 );
			for ( let k = 1; k < 20; k += 2 ) { const a = k / 20 * PI * 4; S.banana( c - c * cos( a ), 11.7 - 11 * k / 20, 9 + c * sin( a ) ); }
			S.bunch( 0, 0.1, 21 );
			const r = [];
			for ( let k = 1; k <= 20; k ++ ) { const a = k / 20 * PI * 4; r.push( [ c - c * cos( a ), 9 + c * sin( a ), { v: 6, r: 1.8 } ] ); }
			S.route( [ 0, 7, { v: 5 } ], ...r, [ 0, 17 ], [ 0, 34 ] );

		} },
		{ name: 'Stepping Stones', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 4 } );
			const X = ( k ) => ( k % 2 ? 1 : - 1 ), Z = ( k ) => 10 + k * 6.6, low = ( k ) => ( T ) => cos( T * 1.3 - k * 0.9 ) < - 0.75;
			for ( let k = 0; k < 5; k ++ ) { S.moving( X( k ), 0, Z( k ), ( T ) => ( { y: - 0.55 + 0.55 * cos( T * 1.3 - k * 0.9 ) } ) ).disc( 0, 0, 0, 2.6 ); S.banana( X( k ), 0, Z( k ) ); }
			for ( let k = 0; k < 4; k ++ ) S.box( 0, - 1.15, Z( k ) + 3.3, 4, 2.2 );
			S.path( [ [ 0, - 1.15, 38.8 ], [ 0, - 1.15, 45 ] ], { w: 4 } );
			end( S, 0, - 1.15, 49 );
			S.bunch( 0, - 1.15, 42 );
			S.route( [ 0, 6, { v: 3 } ], [ X( 0 ), Z( 0 ), { v: 4 } ], ...[ 0, 1, 2, 3 ].flatMap( ( k ) => [ [ 0, Z( k ) + 3.3, { v: 4, r: 0.6, wait: low( k + 1 ) } ], [ X( k + 1 ), Z( k + 1 ), { v: 5, r: 1.4 } ] ] ), [ 0, 41, { v: 5 } ], [ 0, 53 ] );

		} }
	] },
	{ name: 'Snowy Peaks', level: 'Hard', theme: 'peaks', stages: [
		{ name: 'Knife Edge', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.4, 4 ], [ 0, 0, 6, 1.8 ], [ 2.5, 0, 13, 1.5 ], [ - 2, 0, 21, 1.5 ], [ 2, 0, 29, 1.4 ], [ 0, 0, 36, 1.6 ], [ 0, 0, 38, 4 ] ] );
			end( S, 0, 0, 42 );
			for ( const [ x, z ] of [ [ 2.5, 13 ], [ - 2, 21 ], [ 2, 29 ] ] ) S.banana( x, 0, z );
			S.bunch( 0, 0, 36 );
			const line = [ [ 0, 6 ], [ 1.4, 9.5 ], [ 2.5, 13 ], [ 0.5, 17 ], [ - 2, 21 ], [ 0, 25 ], [ 2, 29 ], [ 1, 32.6 ], [ 0, 36 ] ];
			S.route( ...line.map( ( [ x, z ] ) => [ x, z, { v: 2.6, r: 0.6 } ] ), [ 0, 46 ] );

		} },
		{ name: 'Sliding Doors', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.4, 8 ], [ 0, 0, 37, 8 ] ], { rail: 2, smooth: false } );
			for ( let k = 0; k < 5; k ++ ) {

				// (a wall across with a gap 2.6 m wide that slides from side to side)
				const D = S.moving( 0, 0, 9 + k * 6, ( T ) => ( { x: 2.3 * sin( T * 1.1 + k * 1.3 ) } ) );
				D.box( - 4.8, 2, 0, 7, 0.5, { h: 1.9, side: 4 } ); D.box( 4.8, 2, 0, 7, 0.5, { h: 1.9, side: 4 } );
				S.banana( 0, 0, 12 + k * 6 );

			}
			end( S, 0, 0, 40.8, 0, 8 );
			S.bunch( 3, 0, 36 );
			const door = ( k ) => ( T ) => abs( 2.3 * sin( ( T + 0.55 ) * 1.1 + k * 1.3 ) ) < 0.75;
			S.route( ...[ 0, 1, 2, 3, 4 ].map( ( k ) => [ 0, 6.9 + k * 6, { v: 5, r: 0.7, wait: door( k ) } ] ), [ 0, 36, { v: 6 } ], [ 0, 45 ] );

		} },
		{ name: 'Half-pipe', make( S ) {

			pad( S, 0, 11, 0 );
			S.path( [ [ 0, 11, 3.4, 5 ], [ 0, 10.6, 7, 4.4 ] ] );
			S.pipe( [ [ 0, 10.2, 6.6 ], [ 0, 9, 12 ], [ 7, 7, 22 ], [ 7, 5.4, 32 ], [ - 5, 3.4, 44 ], [ - 5, 1.6, 56 ], [ 0, 0.4, 66 ], [ 0, 0, 72 ] ], { r: 3.4 } );
			S.path( [ [ 0, - 0.15, 71.5, 4.5 ], [ 0, - 0.15, 77, 4.5 ] ], { rail: 2 } );
			end( S, 0, - 0.15, 81, 0, 8 );
			for ( const [ x, y, z ] of [ [ 3, 8.4, 16 ], [ 7.4, 6.2, 27 ], [ 1, 4.4, 38 ], [ - 5.6, 2.6, 49 ], [ - 3, 0.9, 61 ] ] ) S.banana( x, y, z );
			S.bunch( 0, 0, 69 );
			S.route( [ 0, 7, { v: 4 } ], [ 0, 12, { v: 6 } ], [ 3.4, 17, { v: 6 } ], [ 7, 22, { v: 6 } ], [ 7.6, 27, { v: 6 } ], [ 7, 32, { v: 6 } ], [ 1, 38, { v: 6 } ], [ - 5, 44, { v: 6 } ], [ - 6, 50, { v: 6 } ], [ - 5, 56, { v: 6 } ], [ 0, 66, { v: 6 } ], [ 0, 74, { v: 6 } ], [ 0, 85, { v: 6 } ] );

		} },
		{ name: 'Propellers', make( S ) {

			pad( S );
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0, 7 ] ], { w: 4 } );
			// (long blades that turn: ride one half-way round to the next island)
			// (the end of the blade nearest her: where to sit while it comes round)
			const ride = ( z, w ) => ( T, b ) => { const s = sin( T * w ) * 6.4, c = cos( T * w ) * 6.4; return Math.hypot( b.x - s, b.z - z - c ) < Math.hypot( b.x + s, b.z - z + c ) ? [ s, z + c ] : [ - s, z - c ]; };
			S.moving( 0, 0, 15.5, ( T ) => ( { yaw: T * 0.6 } ) ).box( 0, 0, 0, 3.2, 16.4 );
			S.box( 0, 0, 26.4, 5, 5 );
			S.moving( 0, 0, 37.3, ( T ) => ( { yaw: - T * 0.6 } ) ).box( 0, 0, 0, 3.2, 16.4 );
			S.path( [ [ 0, 0, 45.8 ], [ 0, 0, 50 ] ], { w: 5 } );
			end( S, 0, 0, 54 );
			S.bananas( [ 0, 0, 10 ], [ 0, 0, 21 ], 5 ); S.bananas( [ 0, 0, 32 ], [ 0, 0, 43 ], 5 ); S.bunch( 1.6, 0, 26.4 );
			// (lined up: a blade along z — go straight over it)
			const on = ( T ) => { const a = ( ( ( T + 0.4 ) * 0.6 ) % PI + PI ) % PI; return a < 0.1 || a > PI - 0.1; };
			S.route( [ 0, 6, { v: 4, r: 0.7, wait: on } ], [ 0, 0, { v: 6, r: 1.5, at: ride( 15.5, 0.6 ), wait: ( T, b ) => b.z > 20.5 && abs( b.x ) < 2.6 } ], [ 0, 26, { v: 5, r: 1 } ], [ 0, 28, { v: 3, r: 0.7, wait: on } ], [ 0, 0, { v: 6, r: 1.5, at: ride( 37.3, - 0.6 ), wait: ( T, b ) => b.z > 42.3 && abs( b.x ) < 2.6 } ], [ 0, 48, { v: 5 } ], [ 0, 58 ] );

		} },
		{ name: 'Rocking Tables', make( S ) {

			pad( S );
			for ( let k = 0; k < 4; k ++ ) {

				S.moving( 0, 0, 7.7 + k * 9.4, ( T ) => ( { roll: 0.24 * sin( T * 1.2 + k * 1.6 ) } ) ).box( 0, 0, 0, 7, 8 );
				S.box( 0, 0, 12.4 + k * 9.4, 3, 1.4 );
				S.bananas( [ - 2, 0, 7.7 + k * 9.4 ], [ 2, 0, 7.7 + k * 9.4 ], 2 );

			}
			S.path( [ [ 0, 0, 41.2 ], [ 0, 0, 46 ] ], { w: 3 } );
			end( S, 0, 0, 50 );
			S.bunch( 0, 0, 35.9 );
			S.route( ...[ 0, 1, 2, 3 ].flatMap( ( k ) => [ [ 0, 6 + k * 9.4, { v: 5 } ], [ 0, 12.4 + k * 9.4, { v: 5, r: 0.9 } ] ] ), [ 0, 45, { v: 5 } ], [ 0, 54 ] );

		} },
		{ name: 'The Summit', limit: 90, make( S ) {

			pad( S );
			// up the side of a mountain of a stage: a climb, a lift, a gate of bumpers, a last narrow way
			S.path( [ [ 0, 0, 3.5 ], [ 0, 0.2, 7 ], [ 6, 1.4, 16 ], [ 6, 2.6, 24 ], [ 6, 2.6, 27 ] ], { w: 4, rail: 1 } );
			S.moving( 6, 2.6, 30.2, ( T ) => ( { y: 6 * shuttle( T, 3, 2 ) } ) ).box( 0, 0, 0, 5, 6 );
			S.path( [ [ 6, 8.6, 33.4 ], [ 6, 8.6, 37 ] ], { w: 4 } );
			S.disc( 6, 8.6, 45, 8.4 );
			for ( let k = 0; k < 5; k ++ ) S.bumper( 6 + 4.6 * sin( k * 1.2566 + 0.4 ), 8.6, 45 + 4.6 * cos( k * 1.2566 + 0.4 ), 0.8 );
			S.path( [ [ 14, 8.6, 45 ], [ 20, 8.6, 45 ], [ 26, 9.2, 49 ], [ 28, 9.8, 57 ], [ 28, 9.8, 63 ] ], { w: 2.2 } );
			end( S, 28, 9.8, 67 );
			S.bananas( [ 6, 1.6, 17 ], [ 6, 2.6, 24 ], 4 ); S.ring( 6, 8.6, 45, 7, 8 ); S.bunch( 6, 8.6, 45 );
			S.route( [ 0, 7 ], [ 3.4, 12 ], [ 6, 17 ], [ 6, 25.4, { v: 4, r: 0.8, wait: ( T ) => ( T % 10 ) < 0.8 } ], [ 6, 30.2, { v: 5, r: 0.8, wait: ( T, b ) => b.y > 9 } ], [ 6, 36.4, { v: 4 } ], [ 9.4, 38.9, { v: 3, r: 0.8 } ], [ 12.6, 41.4, { v: 3, r: 0.8 } ], [ 13.2, 45, { v: 3, r: 0.6 } ], [ 19, 45, { v: 3, r: 0.8 } ], [ 23.4, 46.6, { v: 3, r: 0.8 } ], [ 26, 49, { v: 3, r: 0.8 } ], [ 27.6, 53, { v: 3, r: 0.8 } ], [ 28, 57, { v: 3, r: 0.8 } ], [ 28, 64, { v: 4 } ], [ 28, 71 ] );

		} }
	] }
];

// where everyone rolls about while the host sets things up: a round field with a rim, bumpers, a turntable, a ramp
export const LOBBY = { name: 'Playground', theme: 'meadow', make( S ) {

	S.start( 0, 0, - 9 );
	S.disc( 0, 0, 0, 16 );
	const rim = [];
	for ( let k = 0; k <= 40; k ++ ) { const a = k / 40 * PI * 2; rim.push( [ sin( a ) * 16.6, 0.02, cos( a ) * 16.6 ] ); }
	S.path( rim, { w: 1.6, rail: 1, smooth: false } );
	for ( const [ x, z ] of [ [ - 7, 5 ], [ - 9.5, 0 ], [ - 5, 9.5 ] ] ) S.bumper( x, 0, z, 0.9 );
	S.moving( 8, 0.12, 3, ( T ) => ( { yaw: T * 0.7 } ) ).disc( 0, 0, 0, 3.6, { h: 0.12 } );
	S.box( 0, 1.5, 11.2, 5, 3, { h: 1.5 } ); S.box( 0, 0.76, 7.1, 5, 5.6, { h: 0.3, pitch: - 0.28 } );
	S.bunch( 0, 1.5, 11.2 );

} };

const cache = new Map();
/** a stage by course and number (course −1: the playground) */
export function getStage( course, i ) {

	const k = `${ course }:${ i }`;
	if ( ! cache.has( k ) ) cache.set( k, { ...buildStage( course < 0 ? LOBBY : COURSES[ course ].stages[ i ] ), theme: course < 0 ? LOBBY.theme : COURSES[ course ].theme } );
	return cache.get( k );

}
