# アイデア管理

**閲覧：全員 / 新規登録：全員 / 編集・削除：admin=全件・member=自分が登録したもののみ**

「いつかこんなことしたらいいかも」という、作家活動に関する気楽なアイデアを書き残しておくメモ一覧。メンバー間の日常の連絡は既存のグループチャットで行っているが、良いアイデアほどチャットの流れの中に埋もれて忘れられがちなため、「これは覚えておきたい」というものだけを拾い上げて残しておく場所として設計した。設計の経緯は[decisions/36](../decisions/36-tasks-and-idea-design-line-group-aware.md)参照。

> **note（2026/09/29、[decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)参照・実装済み）**
> クライアントから「タイトル周辺の文が分かりづらい」との指摘を受け、`/ideas`の見出し・説明文を変更した（具体的な文言はAI案で、クライアントに見せて調整可）。
> - 見出し：「アイデア - いつかやりたいことメモ」（旧：「アイデア - ブレスト用メモ」）
> - 説明文：「「いつかこんなことしたらいいかも」という、作家活動に関する気楽なアイデアメモ。思いついたら気軽に書き残してください」（旧：「新作の着想や使いたい材料など、覚えておきたいことを自由に書き残す場所」）。2026/10/01から見出し横の「?」マークに収めている（[decisions/49](../decisions/49-put-supplementary-notes-into-help-button.md)）

## 機能

- アイデアの新規登録・編集・削除
- 一覧表示（新しい順）

## 管理項目

- アイデア本文
- 登録者：ログイン中ユーザーから自動セット（手入力ではない）
- 登録日時：自動セット

## 画面構成

- 独立ページ（`/ideas`）で全件一覧を新しい順に表示
- TOPには直近3件程度をカード表示し、本ページへ誘導する（`IdeasSection`）
- 他マスタのような詳細パネル・複雑な検索機能は持たない、シンプルな一覧＋登録フォームのみ

## 実装

- `lib/data/ideas-repository.ts` / `src/app/api/ideas/route.ts` / `src/app/api/ideas/[id]/route.ts` / `src/app/ideas/page.tsx` / `src/app/home/components/IdeasSection/index.tsx`（2026/08/13実装）

## 関連

- [TOP](./top.md)（アイデアセクションとして直近数件をカード表示）
- データ型：[データの型：Idea](../04-data-model.md#idea実装済み)
- [decisions/36](../decisions/36-tasks-and-idea-design-line-group-aware.md)（グループチャットとの役割分担・仕様確定の経緯）
- [目次に戻る](../README.md)
