// What a player looks like: their character, each character's own colours, their ball's colour and its bumpers'.
import { hex } from './colors.js';
import { CHARACTERS } from './characters.js';

/** saved( key ): what was kept */
export function readLooks( saved ) {

	const kept = saved( 'dyes' ) ?? {}, dyes = {}; for ( const id in CHARACTERS ) dyes[ id ] = { fur: hex( kept[ id ]?.fur ), fur2: hex( kept[ id ]?.fur2 ), fur3: hex( kept[ id ]?.fur3 ) };
	return { dyes, trim: hex( saved( 'trim' ) ) };

}
/** what of a look others are told ( null: as it comes ) */
export const lookOf = ( me ) => ( { color: me.color, trim: me.trim, ...me.dyes[ me.character ], character: me.character } );
/** and what they make of it, whatever was sent */
export const heardLook = ( l ) => ( { color: l?.color, trim: hex( l?.trim ), fur: hex( l?.fur ), fur2: hex( l?.fur2 ), fur3: hex( l?.fur3 ), character: l?.character } );
