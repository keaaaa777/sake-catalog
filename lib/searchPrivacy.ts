// Free-text queries stay in component state, never in tracking payloads or
// newly generated URLs. Read legacy ?q= links before analytics starts.
export const SEARCH_TEXT_PARAMETERS = ['q', 's', 'search', 'query', 'keyword'] as const

// The bootstrap is intentionally synchronous in the document, before the
// GA tag loads. The captured keyword is consumed once by SearchClient.
export const legacySearchBootstrap = `
(function () {
  var url = new URL(window.location.href);
  if (url.pathname.replace(/\\/$/, '') !== '/search') return;
  var query = url.searchParams.get('q');
  if (query) window.__sakeLegacySearchQuery = query;
  var changed = false;
  for (var key of ${JSON.stringify(SEARCH_TEXT_PARAMETERS)}) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (changed) window.history.replaceState(window.history.state, '', url.href);
})();
`

// This string is shared with the analytics initializer. The code does not
// contain visitor text; it strips the known free-text fields from referrers.
export const analyticsReferrerExpression = `(function () {
  if (!document.referrer) return '';
  var url = new URL(document.referrer);
  for (var key of ${JSON.stringify(SEARCH_TEXT_PARAMETERS)}) url.searchParams.delete(key);
  return url.href;
})()`
