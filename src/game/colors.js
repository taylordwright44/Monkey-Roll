// The balls' colours: as many as there can be players, so that everyone can have their own.
export const COLORS = [ '#ff4d5e', '#2f9bff', '#ffc21f', '#34c759', '#b45cff', '#ff8a2b', '#25d0c8', '#ff6fb5', '#b4e62e', '#f7f7f2', '#3f4fa8', '#9a5a34' ];

/** a newcomer's look, among these members: as they'd have it, but in a colour nobody has yet */
export function ownColor( look, members, random = Math.random ) {

	const taken = new Set( members.map( ( m ) => m.look?.color ) ), free = COLORS.filter( ( c ) => ! taken.has( c ) );
	return ! free.length || free.includes( look?.color ) ? look : { ...look, color: free[ Math.floor( random() * free.length ) ] };

}
