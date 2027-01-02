# four-move-cube の作業手順

## ディレクトリ構成

- `pages/` はビルド元の HTML と CSS、`src/` は画面と解法のソース、`audio/` は収録音声を置く。
- `scripts/` はビルド・配信検査・書き出し、`tests/` はテストを置く。npm コマンドはリポジトリルートで実行する。
- `web/` はコミットする配信用 HTML、`dist/` はローカルの生成物を置く。

## 検証

- 教材の変更は `CHARTER.md` に従う。日英両方の画面を確認する。
- ソース変更後は `npm run build:local` で再生成し、配信用の `web/` を変更と一緒にコミットする。
- 完了前に `npm test`、`npm run verify`、`npm run build:local`、`npm run browser`、`npm run test:mobile`、`npm run test:quest`、`npm run test:product` を実行する。

## Cloudflare の PR プレビュー

1. 変更を作業ブランチへ push し、PR を作成する。同じ作業の PR があれば、そのブランチを更新する。プレビューのために main へマージしない。
2. Cloudflare Workers Builds が最新コミットをデプロイするまで確認する。プレビュー用のコマンドは `npx wrangler preview`。これに必要な `"previews": {}` を `wrangler.jsonc` のトップレベルに維持する。
3. 成功したら、PR の Cloudflare コメントから最新コミットのプレビュー URL を取得する。対象画面（クエストなら `/ja/quest/` と `/en/quest/`）で変更が反映されているか確認し、PR と対象画面のプレビューへの直リンクをユーザーに伝える。本番 URL と混同しない。
4. 失敗したら、該当する Cloudflare ビルドのリンクを添えてユーザーにログの提供をお願いする。ログが届いたらエラーに基づいて修正し、同じ PR で再確認する。原因を推測して設定を変えたり、空コミットで再試行したりしない。
