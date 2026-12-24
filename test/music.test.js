// Every land has its song, and every song is there
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { song } from '../src/render/themes.js';
import { COURSES } from '../src/game/levels.js';
test( 'a song for the title and for each course', () => { for ( const n of [ 'title', ...COURSES.map( ( c ) => song( c.theme ) ) ] ) assert.ok( existsSync( new URL( `../public/music/${ n }.m4a`, import.meta.url ) ), n ); } );
