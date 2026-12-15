/**
 * Match an explicit post choice before inherited term preferences.
 * @param {Object}   rules Account preferences.
 * @param {number}   id    Post ID.
 * @param {string[]} keys  Taxonomy and term pairs.
 */
export function tracksPost( rules, id, keys ) {
	const override = rules[ 'post:' + id ];
	return override === undefined
		? keys.some( ( key ) => rules[ key ] === true )
		: override === true;
}

/**
 * Compare reader-facing content, including link targets and media alternatives.
 * @param {string} title Post title.
 * @param {string} html  Serialized article.
 */
export function articleSignature( title, html ) {
	const template = document.createElement( 'template' );
	// Parse inert markup. Never mount post HTML or execute embeds.
	template.innerHTML = html.replace(
		/<!-- wp:(article-changelog-block\/ledger|post-colophon-block\/colophon)\b(?:(?!-->)[\s\S])*?(?:\/-->|-->[\s\S]*?<!-- \/wp:\1 -->)/g,
		''
	);
	const root = template.content;
	for ( const node of root.querySelectorAll( 'script,style,template' ) ) {
		node.remove();
	}
	const links = Array.from(
		root.querySelectorAll( '[href],[src],[alt]' ),
		( node ) =>
			[ 'href', 'src', 'alt' ].map( ( key ) => node.getAttribute( key ) )
	);
	return JSON.stringify( [
		title,
		root.textContent.replace( /\s+/g, ' ' ).trim(),
		links,
	] );
}
