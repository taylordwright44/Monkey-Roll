// The balls' colours: as many as there can be players, so that everyone can have their own.
export const COLORS = [ '#ff4d5e', '#2f9bff', '#ffc21f', '#34c759', '#b45cff', '#ff8a2b', '#25d0c8', '#ff6fb5', '#b4e62e', '#f7f7f2', '#3f4fa8', '#9a5a34' ];
/** for fur, shells and a ball's bumpers there are a few more: nobody has those to themselves */
export const PAINTS = [ ...COLORS, '#ffe3b5', '#98a2b3', '#3a4152' ];
/** what someone else sent, if it's a colour, else null */
export const hex = ( c ) => ( typeof c === 'string' && /^#[0-9a-f]{6}$/i.test( c ) ? c : null );

/** a newcomer's look, among these members: as they'd have it, but in a colour nobody has yet */
export function ownColor( look, members, random = Math.random ) {

	const taken = new Set( members.map( ( m ) => m.look?.color ) ), free = COLORS.filter( ( c ) => ! taken.has( c ) );
	return ! free.length || free.includes( look?.color ) ? look : { ...look, color: free[ Math.floor( random() * free.length ) ] };

}
