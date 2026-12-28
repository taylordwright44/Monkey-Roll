// The casino's city: what stands about each of its stages
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { createLand } from '../src/render/land.js';
import { THEMES } from '../src/render/themes.js';
import { COURSES, getStage } from '../src/game/levels.js';
import { offTrack } from '../src/render/temple.js';

const ci = COURSES.findIndex( ( c ) => c.theme === 'casino' ), land = createLand( new THREE.Scene() );

test( 'every stage: the casino ahead of the start, plenty of signs, no two skylines alike, and nothing near the track', () => {

	const skylines = new Set();
	COURSES[ ci ].stages.forEach( ( { name }, i ) => {

		const s = getStage( ci, i ); land.set( THEMES.casino, s ); land.under( s ); land.update( null ); const o = land.root.position, c = land.city, off = offTrack( s ), x = s.start.x - o.x, z = s.start.z - o.z;
		assert.ok( Math.abs( Math.atan2( c.casino.x - x, c.casino.z - z ) ) < 0.3, `${ name }: the casino's off to the side` );
		assert.ok( c.towers.length > 150 && c.signs.length >= 14, `${ name }: ${ c.towers.length } towers, ${ c.signs.length } signs` ); assert.ok( new Set( c.signs.map( ( g ) => g[ 4 ] ) ).size >= 8, `${ name }: the same few signs` );
		for ( const [ X, Z, w, d ] of c.towers ) assert.ok( off( X, Z ) > Math.hypot( w, d ) / 2 + 30, `${ name }: a tower ${ off( X, Z ).toFixed( 0 ) } m from the track` );
		for ( const [ X, , Z, w ] of c.signs ) assert.ok( off( X, Z ) > w / 2 + 20, `${ name }: a sign by the track` );
		assert.ok( off( c.casino.x, c.casino.z ) > 60 * c.casino.s, `${ name }: the casino's ${ off( c.casino.x, c.casino.z ).toFixed( 0 ) } m off` ); assert.ok( off( ...c.wheel ) > 70 );
		// (the blimps' way: clear of the track, and of any tower as high)
		for ( let t = 0; t < 1; t += 0.004 ) { const p = c.way.getPointAt( t ); assert.ok( off( p.x, p.z ) > 28, `${ name }: a blimp ${ off( p.x, p.z ).toFixed( 0 ) } m from the track` ); for ( const [ X, Z, w, d ] of c.towers ) assert.ok( Math.abs( X - p.x ) > w / 2 + 7 || Math.abs( Z - p.z ) > d / 2 + 7, `${ name }: a blimp into a tower` ); }
		skylines.add( c.towers.slice( 0, 20 ).map( ( g ) => g[ 4 ].toFixed( 0 ) ).join() );

	} );
	assert.equal( skylines.size, COURSES[ ci ].stages.length );
	land.set( THEMES.jungle, null ); land.update( null ); land.set( THEMES.casino, null ); land.update( null );

} );
