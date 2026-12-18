---
status: 決定・実施済み（2026/08/07）
---

# devサーバークラッシュの真因はバンドラー選択ではなく異常終了の運用

## 背景

[decisions/15](./15-switch-dev-server-from-turbopack-to-webpack.md)でTurbopackからWebpackに切り替えたが、2026/08/07中に**Webpackでも同じ「Jest worker encountered ... exceeding retry limit」エラーと`.next`肥大化（397MB→今回390MB）が再発**した。これを受け、パフォーマンス面で有利なTurbopackに戻すべきか検討した。

過去の記録（メモリ`avoid_duplicate_dev_server`）を確認したところ、Turbopack時代に全く同じ症状が発生した実例があり、その引き金は「既存devサーバーに気づかず新規に`npm run dev`を起動→ポート競合→異常終了→`.next`が1.6GBまで肥大化・破損」という**運用パターン**だったことが分かった。今回のWebpackでの再発も、devサーバーを正常終了させないまま作業を続けた結果と考えられ、症状の引き金はバンドラーの種類ではなく「devサーバーの異常終了（重複起動・強制kill・ポート競合など）」であるとの結論に至った。

## 決定

- バンドラーはWebpackのまま維持する（Turbopackへの再切り替えは行わない）。[decisions/15](./15-switch-dev-server-from-turbopack-to-webpack.md)の設定は変更しない。
- 根本対策として、devサーバーの異常終了を避けるため、次の運用を守る：
  - 新規に`npm run dev`を起動する前に、必ず既存プロセスの有無を確認する（メモリ`avoid_duplicate_dev_server`を参照）
  - 動作確認後はプロセスを正常終了させ、放置・重複起動しない
  - 症状（Jest workerエラー、APIがJSONの代わりにHTMLエラーを返す）が出た場合は、まず`.next`のサイズを確認し、肥大化していれば「プロセスkill→`.next`削除→再起動」で復旧する

## 影響・トレードオフ

- メリット：バンドラーの再切り替えという手戻りを避けつつ、再発の実質的な引き金に対処できる。
- デメリット：運用（AIエージェント含む）側の注意に依存するため、確認を怠れば今後も再発しうる。完全な自動防止策ではない。
- Turbopackの方がホットリロードは高速だが、[decisions/15](./15-switch-dev-server-from-turbopack-to-webpack.md)の背景にある「短時間の連続ホットリロードでキャッシュが壊れやすい」特性は、AIエージェントとの協働スタイル（短時間に大量のファイル編集）と相性が悪いため、パフォーマンス目的だけでの再切り替えは見送る。

## 関連
- [decisions/15](./15-switch-dev-server-from-turbopack-to-webpack.md)
- [目次に戻る](../README.md)
