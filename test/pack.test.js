// A place packed and unpacked is the same place; what isn't one is let go
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack } from '../src/net/pack.js';

test( 'packed and unpacked: the same, to the mm; and short', () => {

	const near = ( a, b, e, what ) => assert.ok( Math.abs( a - b ) <= e, `${ what }: ${ a }, ${ b }` ), r = ( m ) => ( Math.random() * 2 - 1 ) * m;
	for ( let i = 0; i < 2000; i ++ ) {

		const o = { p: [ r( 3000 ), r( 300 ), r( 3000 ), r( 60 ), r( 60 ), r( 60 ) ], n: i * 7, t: r( 9000 ), s: i % 5, f: r( 40 ), g: i & 1, b: i >> 1 & 1, a: i * 2 % 4096, u: i % 3 ? 0 : [ r( 1 ), r( 1 ), r( 1 ) ], q: i % 4 ? 0 : [ r( 1 ), r( 1 ), r( 1 ), r( 1 ), r( 1 ), r( 1 ) ] };
		const text = pack( o ), v = unpack( text ); assert.ok( text.length < 60 );
		for ( const k of [ 'n', 's', 'g', 'b', 'a' ] ) assert.equal( v[ k ], o[ k ], k );
		o.p.forEach( ( q, k ) => near( v.p[ k ], q, k < 3 ? 0.00051 : 0.0051, `p${ k }` ) ); near( v.t, o.t, 0.00051, 't' ); near( Math.cos( v.f - o.f ), 1, 1e-6, 'f' );
		for ( const [ k, e ] of [ [ 'u', 0.0051 ], [ 'q', 0.000051 ] ] ) if ( o[ k ] ) o[ k ].forEach( ( q, j ) => near( v[ k ][ j ], q, e, k ) ); else assert.equal( v[ k ], 0 );

	}

} );
test( 'anything else is no place', () => { for ( const t of [ '~', '~abc', '~!!!!', '~' + btoa( 'x'.repeat( 27 ) ), '~' + btoa( 'x'.repeat( 90 ) ) ] ) assert.equal( unpack( t ), null, t ); } );
