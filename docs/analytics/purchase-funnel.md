# Search-to-purchase measurements

| GA4 event | What it measures |
| --- | --- |
| `search_results_settled` | A loaded keyword result after 600ms of settled input/filters. Counts only primary and unconfirmed results, and whether both are empty; no raw keyword. Not a form submission. |
| `search_submit` | Historical typing-pause event; not comparable to the new event and no longer emitted. |
| `search_result_click` | A click from a result card to a sake detail page. `has_priced_offer` flags a card with a known price and a Rakuten affiliate link. |
| `affiliate_click` | A click on a purchase link to the Rakuten affiliate host, from a detail page or guide. It is **not** an order. |
| `marketplace_untracked_click` | A click on a marketplace link without a recognized affiliate destination, such as plain Rakuten search. |
| `affiliate_click_attempt` | A purchase-link click in a non-production environment. Exclude it from funnel reports. |

When evaluating these events, start on the date the change goes live. Before that date, `affiliate_click` also included untracked marketplace links. Use Rakuten reports for orders and confirmed commission, and don't compare their totals directly to GA4 without matching the date range and traffic scope.

The search list connects to the same sake detail page as before. It shows a price/purchase hint only when a priced offer with an affiliate link is available; no price or availability is promised on the search result itself.

店舗別リンクは楽天の商品パスを使い、価格順の変動があっても同じ商品にだけ転送する。
掲載終了した商品と旧方式の番号リンクは、別の店舗には転送せず、同じ銘柄の購入欄に戻す。
