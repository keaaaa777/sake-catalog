import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// データはすべてビルド時に取り込まれ、更新はpush(再ビルド)で反映されるため、
// 事前生成したページをWorkersの静的アセットから返す。キャッシュ未設定だと
// 毎回ページを描画し、無料プランのCPU上限(10ms)を大きく超える。
// queueは既定のdummyのままにし、実行時の再生成(ISR)は行わない。
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
