---
status: 決定（姉妹リポジトリ「handmade-inventory」での調査結果を受けて追記、2026/08/10）
---

# devサーバークラッシュの真因の再整理：Claude Code自体のバックグラウンドプロセス管理バグが主因

## 背景

[decisions/18](./18-dev-server-crash-root-cause-is-abnormal-termination-not-bundler.md)では、devサーバークラッシュ・`.next`肥大化の真因を「devサーバーの異常終了（多重起動・強制kill・ポート競合など、運用上の問題）」と結論づけていた。

2026/08/10、姉妹リポジトリ「handmade-inventory」で同じ症状（`.next`が518MBまで肥大化、devサーバープロセスが停止）が再発した際、真因をさらに一段掘り下げたところ、Claude Code（AIエージェントのCLIツール自体）のバックグラウンドプロセス管理に、以下のような既知の不具合があることが判明した：

- Claude CodeのBashツールで`npm run dev`を`sleep`等でラップして`run_in_background`実行すると、ラップしているコマンド（`sleep`など）の終了と同時に、意図せず`npm run dev`本体も巻き込まれてkillされる（[Claude Code Issue #25188](https://github.com/anthropics/claude-code/issues/25188)）
- 逆に、セッション終了時にBashツールで起動したバックグラウンドプロセスがクリーンアップされず孤児化し、放置されたdevサーバーが肥大化し続けることもある（[Issue #43944](https://github.com/anthropics/claude-code/issues/43944)）
- Windows環境でNode.js/bashの子プロセスが解放されない既知の不具合もある（[Issue #41742](https://github.com/anthropics/claude-code/issues/41742)）
- ポート競合時にAIエージェント側でプロセス追跡に失敗し重複起動することもある（[Issue #9780](https://github.com/anthropics/claude-code/issues/9780)）

つまり、[decisions/18](./18-dev-server-crash-root-cause-is-abnormal-termination-not-bundler.md)が「運用ミス」として一般化していた異常終了の少なからぬ部分は、実は人間の操作ミスではなく、**Claude Code自身がdevサーバーのプロセスライフサイクルに手を出すこと自体**が引き金になっていた可能性が高い。バンドラー選択が真因でないという結論（[decisions/18](./18-dev-server-crash-root-cause-is-abnormal-termination-not-bundler.md)）自体は変わらないが、「異常終了」の主体についての理解を更新する。

## 決定

- devサーバー（`npm run dev`）の起動・停止・再起動は、Claude Code（AIエージェント）がBashツールで行わない。ユーザー自身のターミナルで起動・維持してもらう。
- AIエージェント側が動作確認のために必要な操作（curlやPlaywrightでの疎通確認、`tsc --noEmit`などの型チェック）は、devサーバーのライフサイクルに触れない限りこれまで通り自由に行ってよい。
- 症状（応答なし、ポート未LISTEN、「Jest workerエラー」「特定ルートだけJSONの代わりにHTMLを返す」等）が出た場合：
  - `.next`のサイズを確認し（`du -sh .next`）、肥大化していればAIエージェントから削除を提案・実行してよい（devキャッシュの再生成物であり、ユーザーに一声かければ実行して問題ない破壊力の低い操作のため）
  - ただし再起動そのものはAIエージェントが自分で行わず、ユーザーに「ご自分のターミナルで起動（または再起動）していただけますか」とお願いする

## 影響・トレードオフ

- メリット：devサーバーの異常終了の実質的な主因（Claude Code自体のバックグラウンドプロセス管理の不安定さ）を回避できる。
- デメリット：devサーバーの起動・再起動という手間がユーザー側に戻る。ただし、これは元々[decisions/18](./18-dev-server-crash-root-cause-is-abnormal-termination-not-bundler.md)以前からの「ユーザーがdevサーバーを立ち上げっぱなしにしておく」という通常運用に戻るだけであり、大きな追加負担ではない。

## 関連

- [decisions/15](./15-switch-dev-server-from-turbopack-to-webpack.md)
- [decisions/18](./18-dev-server-crash-root-cause-is-abnormal-termination-not-bundler.md)
- 姉妹リポジトリ「handmade-inventory」`docs/decisions/08-dev-server-crash-root-cause-is-abnormal-termination-not-bundler.md`
- [目次に戻る](../README.md)
