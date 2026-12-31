# Search quality and privacy follow-up (2026-12-31)
- Build Japanese displayed pairing labels into the search index alongside stable IDs. This does not change pairing data, offers or prices.
- Keyword searches stay in component state instead of updating the URL on each keystroke. Existing direct legacy /search?q= links are read once and stripped before the GA tag initializes. The keyword is intentionally not included in newly shared URLs; structured filters, pagination and campaign parameters remain.
- Replace the misleading historical search_submit typing-pause event with search_results_settled. Emit only after loaded, successful results settle for 600ms; only bounded primary/unconfirmed counts and a no-result indicator, no keyword text. Keep the rest of the funnel unchanged. Historical counts are not directly comparable.
- Strip standard search parameter keys from the initial GA referrer. The app does not generate a raw keyword search URL or a search_term event.
- This is a source-side precaution, not evidence of past personal-data collection. GA4 property-level enhanced-measurement settings and received event payloads have not been inspected. Verify Site Search and query parameter redaction settings in the property when access is available; server logs or previously saved URLs are outside the scope of the client change.
- In classification statistics, the median and associated claim refer only to the polishing-value sample, not all listed brands.

Official Google references: https://support.google.com/analytics/answer/6366371 ; https://support.google.com/analytics/answer/9216061 ; https://support.google.com/analytics/answer/13544947
