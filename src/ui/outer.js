/** the page round the sideways frame (sideways.js), if this is in it; null if not (some other site's page may not even be asked) */
export function outerPage() { try { return window.parent !== window && window.parent.sideways ? window.parent : null; } catch { return null; } }
