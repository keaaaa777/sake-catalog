# 新ホストのサイトマップ公開手順

公開先: `https://sake-catalog-japan.sake-select.workers.dev`

## 初期公開

`SITEMAP_PHASE=1` を使い、厳格な基準で選ばれる銘柄・酒蔵の詳細ページは保留しつつ、ホーム、診断、ランキング、ガイド、条件に合うカテゴリーページなど、Phase 1 の対象URLをサイトマップに掲載します。以前のサイトマップ実績は153件で、この規模はGoogleの上限（1ファイル50,000 URL）を大きく下回るため、10件に切り詰める必要はありません。

### 2026-12-23 改訂: Phase 1 を日本語の主要ページに絞る

Cloudflare（workers.dev）移行後のURL検査では、154件中の登録は26件で、英語ページ43件はすべて未登録だった。新ホストでクロールされる量が限られる間は、Phase 1 のsitemapを日本語の主要ページ（ホーム・診断・ランキング・ガイド・都道府県・タイプ・特定名称・料理・シーン・運営者情報、約100件）に絞る。英語版、診断結果、compare・data・privacy・disclosure は Phase 2 で戻す。sitemapから外すだけで noindex にはしない。

Search Consoleの「URL検査」で多数のURLを個別に登録せず、`/sitemap.xml` を送信します。個別のインデックス登録リクエストは、修正・公開した重要ページの確認に限ります。

### 2026-12-30 改訂

ユーザーが利用している銘柄検索ページ（/search）をPhase 1に追加。絞り込みパラメータ付きURLは掲載せず、既存の正規URLのみ対象。ガイドの新規公開も既存のPhase 1ルールに従います。詳細ページ・英語版を一括掲載する変更は行いません。

## 公開後の確認

- `https://sake-catalog-japan.sake-select.workers.dev/robots.txt` が `/sitemap.xml` を案内し、サイト全体を誤ってブロックしていないことを確認します。
- `https://sake-catalog-japan.sake-select.workers.dev/sitemap.xml` を開き、全URLが新ホストで、404・noindex・別URLをcanonicalに指定したページが含まれていないことを確認します。
- サイトマップ送信後、Search Console のページ登録レポートとクロール状況を見ます。サイトマップは発見の手がかりであり、クロールや登録を保証するものではありません。
- 詳細ページのソース・内容・重複性・内部リンクを確認した後、必要であれば `SITEMAP_PHASE=2` に進めます。URL数を10、20、30と機械的に増やす必要はありません。

## Cloudflare Workers Builds 本番環境変数

- `NEXT_PUBLIC_SITE_URL=https://sake-catalog-japan.sake-select.workers.dev`
- `SITEMAP_PHASE=1`

`NEXT_PUBLIC_SITE_URL` は canonical、構造化データ、サイトマップ、robots.txt のURL生成に使います。Workers Buildsの本番ビルド変数とWranglerの本番設定を確認し、変更後は公開URLで再検証します。
