# Cloudflare移行: Next.js・Reactアップグレード影響調査と検証計画

- 調査日: 2026-11-17 (JST)
- 検証更新日: 2026-11-19 (JST)
- 対象調査ブランチ: `cloudflare-migration`
- 実装・検証ブランチ: `cloudflare-next15-opennext-validation`（隔離）
- 状態: Next.js 15 + React 19 + OpenNextの隔離検証はCIビルドまで成功。アプリ機能全体の受入確認とCloudflareホスト上のpreview、本番移行は未実施。
- 本番: Vercel運用中。変更しない。

## 1. 結論

**安全な次段階の候補は Next.js 15.5.29 + React/React DOM 19.3.1 + OpenNext Cloudflare 1.20.17** とする。検証用ブランチで依存更新、Next.js非同期API変換、通常build、OpenNext build、ローカルWorker smoke testまで通過した。

これは `cloudflare-migration` や `main` への統合、Cloudflareへの公開、本番切替の承認を意味しない。検証ブランチの変更をレビューし、残っている機能確認を終えた後に次段階を判断する。

理由:
1. 既存アプリはNext.js App Routerで、Next.js 15ではReact 19が前提となる。
2. OpenNext Cloudflareを使うと既存Nextアプリ構造を保ってWorkers向けbuildへ変換できる。今回、実際にOpenNext buildとローカルWorker起動を確認できた。
3. Next.js 15を先に安定させることで、16の追加変更を同時に抱えず移行差分を限定できる。
4. vinextはbetaの別実装であり、初回移行ではadapter差とNext互換差を重ねない。

## 2. 現状と問題点

### 依存関係

| 項目 | `cloudflare-migration` 基準 | 検証ブランチ |
|---|---|---|
| Next.js | 14.2.35 | 15.5.29 |
| React / React DOM | 18系（lock上18.3.1） | 19.3.1 |
| eslint-config-next | 14.2.5 | 15.5.29 |
| @types/react / @types/react-dom | 18系 | 19.3.0 |
| @opennextjs/cloudflare | 未導入 | 1.20.17 |
| Wrangler | 未導入 | 4.165.0 |
| Supabase JS | 2.x | 既存rangeを維持 |
| Node.js | CI基準22 | CI 22 |

検証ブランチでは通常のpeer dependency解決を使い、`--force`や`--legacy-peer-deps`は使っていない。Vercel本番と元の`cloudflare-migration`ブランチは変更していない。

### 検証結果

CI run [44510052275](https://github.com/keaaaa777/sake-catalog/actions/runs/44510052275) は成功。

- `npm ci`、データ/SEO検証、Lint、TypeScript: 成功
- Next.js build: 成功。静的ページ **2,585件** を生成
- OpenNext Cloudflare build: 成功
- ローカルWrangler Worker smoke test: トップページHTTP 200、検索インデックスAPIがJSON配列 **997件**
- 検証済みコード: `cloudflare-next15-opennext-validation` ブランチ、commit `36d966bb346cc187d63a4c92688f5949700d4f94`

これらはframework/buildと2つのrouteの最小動作確認であり、機能全体の受入試験ではない。

### アプリ機能への影響・残りの確認

| 機能 | 実装・影響と次の確認 |
|---|---|
| 静的ページ2,585件 | Next buildで件数を再確認済み。全URLのHTTP status/HTMLとOpenNextのroute mappingは未確認 |
| 日本酒検索 | `app/(content)/search/SearchClient.tsx`。検索APIは997件を返した。実ブラウザで絞込み、並替、30件表示、URL query復元を確認 |
| 検索インデックスAPI | ローカルWorkerからJSON arrayを確認。Cache-Control、shape、文字種/正規化、失敗応答は未確認 |
| 楽天等転送API | `app/api/out/[slug]/[mall]/route.ts`。非同期params変換を含む。previewで外部購入先へ転送しないこと、302/Location/no-store、未知値を確認 |
| クリック記録 | `lib/affiliateLog.ts`。Supabase未設定/成功/失敗でも転送応答を壊さないこと、RLSを確認 |
| Sitemap/robots | `app/sitemap.ts`、`app/robots.ts`。preview hostやproduction canonical漏れがないか確認 |
| Metadata/構造化データ | 代表ページのcanonical、alternate、JSON-LD、OG/Twitterを比較 |
| 動的ルート | 主要routeのparamsはcodemod済み。未知slug、not-found、metadata/OG画像を確認 |
| 画像 | ローカルWorkerで代表的な楽天画像、CSS背景、OG imageを確認。Next image optimizer有無も評価 |
| 環境変数/外部連携 | buildではpreview URLを使った。Cloudflare binding/secretは未登録。Supabase、楽天、GA4をpreview用に分離する |
| Vercel依存 | Vercel Analytics/production判定を確認し、previewでも本番動作にならないことを確認 |

## 3. Cloudflare方式比較

| 方法 | サポート・互換性 | 難易度・保守性 | 既存機能への影響 |
|---|---|---|---|
| **Next 15.5 + React 19 + OpenNext** | OpenNext adapter経路。今回buildとローカルWorker起動成功 | 中。Next APIを保ち、Workers固有差を検証 | 2,585件SSGと検索index routeはbuild/smoke確認。全route/API受入は残る |
| Next 15 + React 19 + vinext | ViteでNext API互換を実装するbeta | 高。OpenNextとは異なる実行/互換性を追う | 長いtailの挙動を別途比較する必要 |
| Next 16 + React 19 + OpenNext | 将来候補。16固有の変更も加わる | 15安定後に評価するのが保守的 | 追加のlint、routing、cache等の回帰範囲が増える |
| Next 16 + React 19 + vinext | beta adapterと新しいNext APIの両方を検証 | 非常に高 | 初回移行の切り分けが難しい |
| Static export + Cloudflare Pages + 別Worker API | 静的配信の公式経路 | 中〜高。API分離が必要 | 転送、検索API、クリック記録を別実装にする |
| Next 14をOpenNextで維持 | 現行公式support対象外/EOLのため不採用 | 高・保守困難 | 互換を強制する方法は採用しない |

## 4. 更新対象・変更内容

検証branchで実施した変更:

- `next` 14.2.35 → 15.5.29
- `react` / `react-dom` 18系 → 19.3.1
- `eslint-config-next` → 15.5.29
- `@types/react` / `@types/react-dom` → 19.3.0
- `@opennextjs/cloudflare` 1.20.17、Wrangler 4.165.0を追加
- Next.js async request API codemodを適用し、関連するparams利用を非同期化
- OpenNext設定、Wrangler設定、local preview/typegen scriptsを追加
- Next.js 14専用patch `patches/next+14.2.35.patch`を削除。Next 15のclean installと競合するため
- Supabase、楽天、GA等のアプリ依存rangeは今回一括更新していない

主なレビュー対象: `package.json`、`package-lock.json`、`next.config.mjs`、`tsconfig.json`、`open-next.config.ts`、`wrangler.jsonc`、各App Router page/route内の`params`利用、`patches/`。

## 5. 推奨する検証・移行手順

### Phase 1: branch reviewと機能回帰

1. 検証branchの差分を`cloudflare-migration`と比較してレビュー。
2. 日本酒検索を実ブラウザで確認（検索語、かな、都道府県、味、価格、温度、料理、sort、ページング、URL復元）。
3. 検索APIの件数、schema、cache header、エラー時挙動を確認。
4. affiliate preview保護を先に確認し、Rakuten実転送が起きないことを確かめる。
5. 転送APIの302/Location/no-store、未知slug/mall/offerを検査。
6. Supabase設定なし/テスト設定あり/接続失敗それぞれでクリック記録とredirectを確認。production keyを使わない。
7. sitemap/robots/canonical/metadata/JSON-LD/OG、代表的な動的routeと全2,585 URLを確認。
8. 画像、スマホ主要画面、GA4/Vercel Analytics挙動を確認。
9. Clean CIを再実行し、依存auditの差分を移行と分けて判断。

### Phase 2: 非本番Cloudflare preview（別判断）

1. preview用のCloudflare Workerを作る。production branch、DNS、custom domainは指定しない。
2. Cloudflare側に必要なpreview secrets/bindingsだけを登録し、GitHubには保存しない。
3. 固有`workers.dev` URL上でsmoke/regression test。
4. Free plan上限とWorker/assetサイズ、実際のrequest/CPUを照合。
5. 問題時はpreview Workerだけ削除/停止。Vercelを維持。

### Phase 3: 本番切替（別途計画・別承認）

ドメイン、ASP審査、広告、canonical/Search Console、Analytics、cache、rollbackを整理してから実施。本番公開、DNS切替、Vercel変更は今回含めない。

## 6. ビルド・確認方法

検証branchのCIは以下を実行済み:

```sh
npm ci
npm run quality
npm run build
npx opennextjs-cloudflare build
npx wrangler dev --local --ip 127.0.0.1 --port 8787
```

静的件数をログの`Generating static pages (2585/2585)`で検査。ローカルWorkerはトップページと検索index APIでsmoke test。ユーザーシークレットはCIへ渡していない。

## 7. ロールバック

- 現状、変更は専用の検証branchに隔離。失敗時はbranchを直前成功SHAに戻すか、検証branchを破棄する。
- `cloudflare-migration`、`main`、Vercel本番はそのまま維持。
- 将来previewで問題が出たらpreview Workerだけ停止。
- 将来の本番移行では旧Vercel deploymentを残し、DNS/routeの戻し方を別計画にする。
- DB schema/data変更を含めず、Cloudflare secretsやSupabase service-role keyをGitHubに置かない。

## 8. 未解決事項

1. Affiliate redirect/analytics loggingの成功・失敗・未設定を確認する。
2. 全検索操作を実ブラウザで確認する。
3. 全2,585 URL、sitemap、metadata/JSON-LD、OG/画像を回帰確認する。
4. Cloudflare preview用secrets/bindingsを決め、Freeプラン上限を実構成と照合する。
5. ASPのドメイン追加/再審査条件、広告表示と法的表示を確認する。
6. `@vercel/analytics`とproduction判定のCloudflare preview上の挙動を確定する。

## 9. 公式根拠

- Next 15 upgrade: https://nextjs.org/docs/app/guides/upgrading/version-15
- Next 16 upgrade: https://nextjs.org/docs/app/guides/upgrading/version-16
- React 19 upgrade: https://react.dev/blog/2024/04/25/react-19-upgrade-guide
- Next support policy: https://nextjs.org/support-policy
- OpenNext Cloudflare matrix: https://opennext.js.org/cloudflare
- OpenNext Cloudflare adapter: https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/
- Cloudflare Next.js/vinext guide: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- vinext repository: https://github.com/cloudflare/vinext
- Pages static Next export: https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/

## 10. 作業履歴

| 日付 | 内容 | 結果 |
|---|---|---|
| 2026-11-17 | `cloudflare-migration`の依存、環境変数、主要route/検索/metadataをread-only調査 | Next 14.2.35、React 18系、2,585ページ基準を確認 |
| 2026-11-17 | Next 15/16、React 19、OpenNext、vinext、Pages static exportを比較 | Next 15 + React 19 + OpenNextを先行検証案として推奨 |
| 2026-11-17 | 調査計画を作成 | docsのみ。実装は未実施 |
| 2026-11-19 | `cloudflare-next15-opennext-validation`を作成し候補更新を実施 | 調査ブランチとmain/Vercelは変更なし |
| 2026-11-19 | quality、2,585ページNext build、OpenNext build、Wrangler local smoke testを実行 | CI成功。home 200、search index 997件 |
| 2026-11-19 | 検証済み差分を隔離branchにcommit | `36d966bb346cc187d63a4c92688f5949700d4f94`。Cloudflareへのdeployなし |

## 11. 2026-11-24 追加検証（`cloudflare-next15-opennext-validation`）

### ブランチと変更範囲

- 開始時のブランチ: `cloudflare-next15-opennext-validation` (`7a416bf`)、作業ツリーはclean。
- `main` と `origin/cloudflare-migration` は読み取りのみ。Vercel、Cloudflare、workers.devへの操作・公開・DNS変更なし。
- 最終変更はこのbranch内の検索UI、転送API、production判定、Wrangler設定、日英プライバシー記載、当記録のみ。
- lockfileの指定はNext 15.5.29 / React 19.3.1 / OpenNext Cloudflare 1.20.17。開始時のnode_modulesだけがNext 14.2.35 / React 18.3.1だったため、lockfileに沿って `npm ci` を実行。package.json/lockfileは変更なし。

### 確認結果

| 対象 | 結果 |
|---|---|
| 品質チェック | `npm run quality` 成功。data validation、SEO validation、lint、typecheckすべて成功。index対象は日本酒991/997、酒蔵257/307。 |
| Next.js build | Next.js 15.5.29で成功。通常/preview buildに加えて`SAKE_CATALOG_ENV=production npm run build`も成功し、各回`Generating static pages (2585/2585)`。production buildの代表酒詳細HTMLに内部affiliate routeを確認。API転送はdynamic route。 |
| 検索index API | ローカルNext serverで200、JSON配列997件。要約schemaは14フィールド。`Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800`。 |
| sitemap / robots / metadata | ローカルでsitemap.xml、robots.txtとも200。homeと酒詳細HTMLにcanonicalとJSON-LDを確認。robotsのsitemap参照も出力。 |
| OG画像 | 事前生成された酒詳細OG routeをローカルで取得し、200、`image/png`を確認（代表画像22,930 byte）。診断結果OGもNext buildのroute表に含まれる。 |
| 転送API | 非productionの正常銘柄は酒詳細へ302、未知銘柄/未知mallは `/` へ302。すべて `Cache-Control: no-store`。production判定時の正常銘柄も302/no-store、Locationは楽天affiliate URLであることを確認し、追跡はしていない。 |
| クリック記録 | SDKをメモリ上の偽物にした隔離確認: 設定なしはinsertなし、成功はinsert、DB error/例外はエラー記録のみで呼び出し側を継続。 |
| 静的/動的route | 主要SSG routeの列挙、2,585生成、転送API dynamic、英語酒詳細の`dynamicParams = true`を確認。未生成slugは`notFound()`に到達する実装。 |
| 画像・GA4・Vercel Analytics | 酒詳細のOG画像出力を確認。画像はローカル背景と`unoptimized`の商品画像を使い、Next image optimizerへの依存は限定的。GA4は`NEXT_PUBLIC_GA_ID`がある場合にgtagを読み込む。`@vercel/analytics`は依存にあるが `<Analytics />` の利用箇所がなく、現状稼働を確認できない。 |

### このbranchで修正した項目

- 検索画面は初回URLから各filter/sortを初期化するが、URL変更時のstate同期がなく、ページ位置もURLに含めていなかった。`page` parameterの保存・復元とURL変更時のfilter/sort/page同期を追加。
- affiliate転送APIは成功時だけ `no-store` を設定し、異常slug/mallと非production redirectはキャッシュ制御がなかった。全302応答に `Cache-Control: no-store` を設定。
- `SAKE_CATALOG_ENV`によるCloudflare production判定を追加し、Wrangler defaultをpreview、`production` environmentだけproductionに設定。production build時も同じ変数をセットする運用条件を記録。
- Vercel Analyticsはruntime利用されていないため、日英privacy policyの誤記をGA4のみの記載に訂正。

### 未解決・未確認

- **OpenNext build / local Worker:** 最新コードでもWindowsではOpenNextがWindows非互換警告の後にexit 1となり、`.open-next/worker.js`を生成できなかった。sandbox内ではesbuild/Wrangler子プロセス起動も`EPERM`。WSL一覧には`docker-desktop`のみで通常のLinux開発distroは見つからず、WSLアクセスもsandboxから`E_ACCESSDENIED`。OpenNextのローカルWorker smoke testは未実施。
- **Cloudflare production判定:** `SAKE_CATALOG_ENV`を判定に追加し、Wranglerのdefault環境を`preview`、`env.production`を`production`に設定した。単体検証でlocal/previewはfalse、Cloudflare productionはtrue、Vercel preview/productionも従来どおりfalse/trueを確認。`SAKE_CATALOG_ENV=production`付きNext buildのSSG HTMLに購入用内部routeが出ることも確認。Cloudflare production build/runtimeへの実binding反映とWorker上の実機確認は未実施。
- **検索操作:** filter条件、sort、30件単位表示、URL復元の実ブラウザ操作は未完了。コード上の絞り込み処理とHTTP APIは確認したが、ブラウザhistory/UIでの回帰は確認が必要。
- **Supabase実接続の成功:** 実DBを使わない方針により、insert成功はSDKモックだけで確認。CloudflareからSupabaseへの実ネットワーク疎通、RLS、環境変数bindingは未確認。
- **環境変数:** `NEXT_PUBLIC_*`はNext build時に束縛されるため、Cloudflare用の`NEXT_PUBLIC_SITE_URL`、`NEXT_PUBLIC_GA_ID`等はbuild環境で与える必要がある。Cloudflare runtime secrets/bindingsの互換性は未確認。実際の値は記録していない。
- **Vercel Analytics:** 利用箇所がないことを確認したため、日本語/英語プライバシーポリシーからVercel Analyticsの記述を削除。今回の方針はGA4継続、Cloudflare Analytics等の追加は後日判断。
- Next lint/buildは親ディレクトリの別package-lockをworkspace rootと推測する警告を出した。Next build自体は成功したが、`outputFileTracingRoot`を明示して警告を解消するか確認する。
- `npm ci`のaudit出力はmoderate 6件/high 6件。今回依存自動更新は行っていない。

### 外部接続に関するインシデント記録

- 通常のローカル検証はSupabase設定を使わず実施した。後続の転送成功/失敗確認で、`NEXT_PUBLIC_*`がNext build時に`.env.local`から束縛され、起動時に指定したloopback偽Supabase設定が使われないことが判明。テスト用source `validation`でクリックinsertを2回試み、両方ともSupabase clientから`fetch failed`が返り、HTTP 302は継続した。
- 成功応答またはDB側の記録は確認されていないが、外部endpointにリクエストを試みた事実がある。remote側で受信されなかったことまでは確認できない。確認後、ローカルserverと偽Supabase serverはすべて停止。再発防止として、以後はSDK mockによる隔離確認のみ使用した。
- Supabase側ログのread-only確認は、この作業環境に接続済みSupabase connectorがなく、資格情報を使ったアクセスも避けたため未実施。受信/記録有無は未確定。
- Vercel/Cloudflareのdeploy、外部affiliate URLの追跡、DNS変更は行っていない。

### 次の判断

1. Cloudflare Workers Buildのproduction build variableにも`SAKE_CATALOG_ENV=production`を設定し、静的ページとruntime Workerの両方でproductionを認識することを確認する。
2. GA4継続で進め、Cloudflare Analytics等は必要が出た段階で判断する。
3. WSL/LinuxでOpenNext buildとlocal Worker smoke testを再実施し、環境変数と静的route mappingを確認する。
4. Supabase実DB検証が必要になった場合は、本番でない専用test project/credentialsを用意してから実施する。
5. 外部接続の`fetch failed`についてSupabase側ログを確認するか、確認しない場合は未確定として扱う。

## 12. 2026-11-24 Linux Actions / Worker / UI / Supabase追加確認

### ブランチ範囲

- 対象branch: `cloudflare-next15-opennext-validation`。検証commitは `066a5d4`、smoke診断更新 `3cf1308`、最終workflow調整 `94af960`。
- push先は同じvalidation branchのみ。`main` (`5d62562`) と `origin/cloudflare-migration` (`aac5a32`) は変更していない。作業ツリーは最終commit時点でclean。
- GitHub Actions workflowから生成差分のcommit/push jobを削除し、`contents: read`の検証専用に変更。Cloudflare credential、preview deploy、workers.dev公開、DNS操作はなし。

### Linux GitHub Actions結果（commit `94af960`）

| 項目 | 結果 |
|---|---|
| quality | 成功（data validation、SEO validation、lint、typecheck） |
| Next.js build | 成功。静的ページ `2585/2585` |
| OpenNext Cloudflare build | 成功 |
| local Wrangler Worker | 成功。Worker起動後にhomeと`/search`がHTTP 200。検索ページshellの`FAMOUS BRANDS`を確認 |
| 検索index API | JSON array 997件。Worker応答のCache-Controlに`s-maxage=86400`を確認 |
| GitHub Actions | OpenNext run `45319061065` 成功、通常validation run `45319061166` 成功 |

最初のsmokeは検索inputを初期HTMLに要求して失敗した。原因は`SearchClient`が`useSearchParams`をSuspense内で使うため初期SSRでfallbackが返り、inputはclient hydration後に現れること。これはsmoke側の期待違いであり、確認用markerをroute shellへ変更して再実行し、全項目成功した。browser上でhydration後の実操作は別途未確認。

### ローカル検索画面

- Supabase URL/anon key、楽天credential、GA4 IDを空にした環境でNext dev serverを`127.0.0.1`に起動。home、`/search`、検索indexはHTTP 200。検索HTMLに`type="search"`を含むことを確認。
- computer-use browser操作はWindows上の現在Chrome URLを安全に判定できずツールが停止したため、検索語・絞り込み・sort・30件ページング・URL復元・Back/ForwardのUI操作は未確認。年齢確認には回答していない。
- OpenNext Worker smokeでは`/search`のSSR shellを確認したが、client hydration後の検索操作は確認していない。

### Supabase側ログ

- 今回の環境にSupabase read-only connectorがなく、Supabase project logを確認できなかった。既存の誤接続記録にある`source=validation`の2回のinsert試行はどちらも`fetch failed`で、受信またはDB記録の有無は未確定のまま。
- 本番credentialでの再試行はしていない。受信有無の確定にはSupabaseのread-only連携または該当時間帯の伏せ字済みログが必要。

### 残りと次の判断

1. Supabase read-onlyログで、該当時間帯のrequest/insert記録の有無を確認する。
2. ブラウザ操作が可能な環境で年齢確認後の検索UI（filter/sort/paging/URL復元/history）を確認する。browser操作ができない場合は未確認を維持する。
3. Cloudflare Workers上のproduction build/runtime bindingと本番環境変数の反映は未確認。現時点では非本番公開の可否判断へ進まない。
4. 2項目のログ/UI回帰を確認した後、別途、非本番Cloudflare環境を作る判断を行う。

## 13. 2026-12-03 検索UIのブラウザ回帰確認

### 条件

- branch `cloudflare-next15-opennext-validation`（`2d92f7f`、作業ツリーclean）。Next.js 15.5.29 / React 19.3.1。
- Supabase URL/anon key、楽天credential、GA4 IDを空、`SAKE_CATALOG_ENV=preview`にしてローカル(`127.0.0.1:3100`)で起動。外部送信なし。
- Playwright(Chromium)で年齢確認に「20歳以上」と回答してから操作。最初にNext dev server、次に `next build`（2585/2585成功）+ `next start` の本番相当ビルドで確認。

### 結果（本番相当ビルド基準）

| 操作 | 結果 |
|---|---|
| 初期表示 | 997/997件、30件表示、「次の30件を表示」あり |
| キーワード | `山田錦`/`やまだにしき` 86件、`獺祭`/`だっさい` 1件、`新潟` 77件。URLに`q`反映（250ms debounce、`router.replace`） |
| 絞込み・並替 | 甘辛=辛口 + 辛口順で840件、URL `?taste=dry&sort=dry`。都道府県=新潟県の追加で72件 |
| 30件ページング | 30→60→90件、URLに`page=2`→`page=3` |
| URL直開き復元 | `?taste=dry&sort=dry&page=3` を直接開いて、select値と90件表示を復元 |
| 詳細→戻る | 76件目の詳細へ遷移後Backで`page=3`・90件・条件を維持 |
| 条件変更時 | `page`が外れ30件に戻る（意図通り） |
| すべて解除 | URL `/search`、全select初期値、997件 |
| console | error/warning 0件 |

### 発見事項

- **dev serverのみ:** 詳細→Back時、いったん`page=3`で戻った後`page`が消え30件に戻った。本番相当ビルドでは再現せず。`skipFilterReset` refの一回限りスキップがReact StrictModeのeffect二重実行で消費されるためと推定。本番影響はないが、前回値比較方式にすればdevでも安定する（任意）。
- **スクロール位置:** Back後のscrollYは約700pxで、クリックした76件目付近には戻らない。データをAPIからfetch後に描画するため、ブラウザのスクロール復元時点でリストが空。移行起因ではない既存UX課題。
- **データ偏り（移行起因ではない）:** search indexの`sweetDry`は997件中790件が`2`（`0`:102、`1`:44、`3`:50、負値計11件）。このため「辛口」絞込みは840件残り、辛口順もほぼ並ばない。`lightRich`は±1の2値のみ。
- 特定名称の選択肢に「純米」と「純米酒」が別々に存在。表記統一の候補。
- ローマ字（`junmai`等）は0件。searchTextにローマ字を含まないため。日本語サイトとしては許容。

### 判定

検索UI（filter/sort/paging/URL復元/history）はNext 15ビルドで回帰なし。§12残項目2を完了とする。残りはSupabase側ログ確認（§12-1）と、非本番Cloudflare previewを作るかの判断。

## 14. 2026-12-03 Supabase誤送信の確認（§11インシデントの決着）

- Supabase project `sake-catalog`（Free、Tokyo）はダッシュボード上で **paused** だった。ユーザーがResumeし、SQL Editorでread-onlyの集計クエリを実行。
- `affiliate_clicks` の結果: `source_flow='validation'` **0件**、2026-11-24(JST)の記録 **0件**。全体18件、最初 2026-07-16 08:06、最後 **2026-07-27 01:14**(JST)。
- **結論:** 11/24の2回のinsert試行はDBに記録されていない（`fetch failed`はproject停止中のためと整合）。§11のインシデントはクローズ。
- **副次的な発見:** 本番のクリック記録は2026-07-27以降1件もない。Free planの非アクティブ自動停止でinsertが失敗し続けていたとみられる（転送は`logAffiliateClick`の設計どおり継続）。Resume後も、利用がなければ再停止する。クリック計測をSupabaseで続けるか、GA4イベントに一本化するかは別途判断。
## 15. 2026-12-03 完全移行の方針決定と準備

- **決定:** 移行先は無料の `workers.dev`（独自ドメインは取得しない）。クリック計測はGA4のクライアントイベント `affiliate_click` に一本化し、Supabase記録を廃止。
- **変更:** 転送APIから`logAffiliateClick`を削除、`lib/affiliateLog.ts`と`@supabase/supabase-js`を除去、`.env.example`からSupabase変数を削除。
- **Worker設定:** 名前を`sake-catalog-japan`、`workers_dev: true`。`env.production`はWorker名に`-production`が付きURLが変わるため廃止し、トップレベル`vars.SAKE_CATALOG_ENV`を切替える方式にした。
- **robots.txt:** 本番以外（Cloudflare preview、Vercel preview、ローカル）は`Disallow: /`。プレビュー中の重複登録を防ぐ。
- **ビルド:** WindowsではOpenNext buildが失敗するため、Cloudflare Workers Builds（GitHub連携、Linux）でbuild/deployする。

### 手順

1. 検証branchをCloudflare Workers Buildsに接続し、`SAKE_CATALOG_ENV=preview`でworkers.devにpreview公開して確認する（購入リンクは詳細ページへ戻る）。
2. 本番切替: `wrangler.jsonc`の`vars`とビルド変数を`production`に変更、楽天の登録URLを新URLへ変更、`main`へマージしWorkers Buildsの対象を`main`に変更、Vercelは全URLを新URLへ301。
3. 切替後: Search Consoleに新URLプロパティを追加し、sitemapは段階投入を継続。GA4は同じ測定IDを継続。

ビルド変数（値はCloudflare側にのみ設定）: `NEXT_PUBLIC_SITE_URL`（workers.devのURL）、`NEXT_PUBLIC_GA_ID`、`RAKUTEN_AFFILIATE_ID`、`SAKE_CATALOG_ENV`、`SITEMAP_PHASE`、`NEXT_PUBLIC_CONTACT_EMAIL`（任意）。

## 16. 2026-12-03 workers.dev preview公開と修正

- アカウントのworkers.devサブドメインを `sake-select` に変更（メールアドレス由来の名前を公開URLに出さないため）。
- Worker `sake-catalog-japan` をWorkers Builds（GitHub連携）で作成。Production branchは検証branch、Preview buildsはオフ。ビルドコマンドは `test -f open-next.config.ts && npx opennextjs-cloudflare build`（`main`が誤って対象になってもビルド失敗で止まる）、デプロイは `npx opennextjs-cloudflare deploy`。ビルド変数: `NODE_VERSION=22`、`NEXT_PUBLIC_SITE_URL`、`SAKE_CATALOG_ENV=preview`、`NEXT_PUBLIC_GA_ID`、`SITEMAP_PHASE=1`。
- URL: https://sake-catalog-japan.sake-select.workers.dev

### preview公開で見つけて直した問題

| 問題 | 原因 | 対応 |
|---|---|---|
| 英語ガイドが404、sitemapが154→127件（英語27URL欠落） | `lib/i18n/en-content.ts`・`lib/offers.ts`が実行時に`fs`でJSONを読み、Workersでは空データになった | 静的JSON importに変更（`2c077b6`） |
| Median CPU 約100ms（Free上限10ms超過） | incremental cache未設定で毎リクエストSSR | `open-next.config.ts`でstatic assets incremental cache + cache interception（`48e4005`）。queueは既定のdummyで実行時ISRなし |

### 修正後の確認（version `eb0ed12e`）

- sitemap 154件、Vercel本番とURL集合が完全一致。sitemap先頭60URLすべて200。
- 酒詳細、英語銘柄/ガイド/料理/シーン、検索、検索API(997件)200。未知URL 404。転送APIはpreview動作で詳細ページへ302/no-store。
- robots.txt `Disallow: /`、canonicalはworkers.dev URL、OG画像200 `image/png`、GA4タグ読込、ブラウザconsole error 0。検索UIの絞込み・`page`復元も正常。
- **Median CPU 5.01ms、エラー率0%。**
- GitHub Actions: `2c077b6`、`48e4005`とも両workflow成功（`94736b7`のisolated validationのみ失敗、後続で解消）。

## 17. 2026-12-03 本番切替

1. Workers Buildsのビルド変数と`wrangler.jsonc`の`vars.SAKE_CATALOG_ENV`を`production`に変更（`76dc9f8`）。workers.devで購入転送が楽天アフィリエイトURLへ302/no-store、robots許可+sitemap参照、sitemap 154件を確認。
2. Workers BuildsのProduction branchを`main`に変更。検証branchを`main`へマージ（`046d7da`）し、`vercel.json`で旧Vercel URLの全パスを301転送（`c54bbf2`、トップは`/:path*`に一致しなかったため`ed244f3`で`/`を追加）。パス・クエリを保ったまま301になることを確認。
3. Search Consoleに`https://sake-catalog-japan.sake-select.workers.dev/`をURLプレフィックスで追加。GA（タグがhead外）と既存メタタグ（別サイト用）は確認不可のため、HTMLファイル`public/googleddd1079e5187623a.html`で確認（`3827016`）。削除しないこと。`/sitemap.xml`送信済み（送信直後の表示は「取得できませんでした」、Googlebot UAで200を確認）。
4. 楽天アフィリエイトのサイト登録は新URLのみ（1位）。旧Vercel URLの行は削除。
5. 本番version `2626614f`: エラー率0%、Median CPU 10.05ms（切替直後は確認用の動的リクエスト中心）。

### 残り

- 実トラフィックでCPU時間とエラー（1102等）を数日後に確認。超過が出る場合はsitemap/robots等の動的routeの静的化を検討。
- 楽天ウェブサービス（API）アプリの許可サイトへ新URLを追加（当日は503で開けず）。追加後、`RAKUTEN_REGISTERED_SITE_URL`の既定値を新URLへ変更。
- Search Consoleで新プロパティの登録状況を週次で確認し、sitemapは段階投入を継続。
