// A player's place, thirty times a second to every other: packed into a short piece of text, a quarter as long as JSON's.
//   pack( { p: [ x, y, z, vx, vy, vz ], n, t, s, f, g, b, a, u, q } )   → '~…'     unpack( text )   → the same, or null if it's no such thing
// (text, not bytes: every browser hands it over alike. To the mm, the cm/s and the ms: finer than anyone could see)
const LONG = 26, clamp = ( v, m ) => Math.max( - m, Math.min( m, Math.round( v ) || 0 ) );
const buf = new DataView( new ArrayBuffer( 64 ) );

export function pack( { p, n, t, s, f = 0, g = 0, b = 0, a = 0, u = 0, q = 0 } ) {

	let i = 0;
	const i8 = ( v ) => { buf.setInt8( i, clamp( v, 127 ) ); i ++; }, i16 = ( v ) => { buf.setInt16( i, clamp( v, 32767 ) ); i += 2; };
	const i24 = ( v ) => { v = clamp( v, 8388607 ); buf.setInt8( i, v >> 16 ); buf.setUint16( i + 1, v & 65535 ); i += 3; };
	buf.setUint8( i ++, s & 7 | ( g ? 8 : 0 ) | ( b ? 16 : 0 ) | ( u ? 32 : 0 ) | ( q ? 64 : 0 ) );
	for ( let k = 0; k < 3; k ++ ) i24( p[ k ] * 1000 );
	for ( let k = 3; k < 6; k ++ ) i16( p[ k ] * 100 );
	buf.setInt32( i, clamp( t * 1000, 2147483647 ) ); i += 4;
	buf.setUint16( i, n & 65535 ); i += 2; buf.setUint16( i, a & 65535 ); i += 2;
	i16( ( f - Math.round( f / ( Math.PI * 2 ) ) * Math.PI * 2 ) * 10000 );
	if ( u ) for ( const v of u ) i8( v * 100 );
	if ( q ) for ( const v of q ) i16( v * 10000 );
	let c = ''; for ( let k = 0; k < i; k ++ ) c += String.fromCharCode( buf.getUint8( k ) );
	return '~' + btoa( c );

}

export function unpack( text ) {

	let c; try { c = atob( text.slice( 1 ) ); } catch { return null; }
	if ( c.length < LONG || c.length > 64 ) return null;
	const d = new DataView( new ArrayBuffer( c.length ) ); for ( let k = 0; k < c.length; k ++ ) d.setUint8( k, c.charCodeAt( k ) );
	const m = d.getUint8( 0 ), u = m & 32, q = m & 64; if ( c.length !== LONG + ( u ? 3 : 0 ) + ( q ? 12 : 0 ) ) return null;
	const at = LONG + ( u ? 3 : 0 );
	return {
		p: [ ...[ 1, 4, 7 ].map( ( k ) => ( d.getInt8( k ) * 65536 + d.getUint16( k + 1 ) ) / 1000 ), ...[ 10, 12, 14 ].map( ( k ) => d.getInt16( k ) / 100 ) ],
		t: d.getInt32( 16 ) / 1000, n: d.getUint16( 20 ), a: d.getUint16( 22 ), f: d.getInt16( 24 ) / 10000, s: m & 7, g: m & 8 ? 1 : 0, b: m & 16 ? 1 : 0,
		u: u ? [ 0, 1, 2 ].map( ( k ) => d.getInt8( LONG + k ) / 100 ) : 0, q: q ? [ 0, 1, 2, 3, 4, 5 ].map( ( k ) => d.getInt16( at + k * 2 ) / 10000 ) : 0
	};

}
