# ストア申請ガイド（Chrome / Edge / Firefox）

各ストアの申請フォームにそのままコピー＆ペーストできる文面と、手順をまとめています。

## 0. 事前準備

```bash
python3 scripts/gen_store_assets.py   # プロモ画像を再生成（任意）
python3 scripts/build.py              # dist/ に提出用ZIPを生成
```

| 提出先 | アップロードするファイル | 登録費用 |
| :--- | :--- | :--- |
| Chrome Web Store | `dist/blue-badge-remover-chrome-v1.0.0.zip` | 初回のみ 5 USD |
| Microsoft Edge Add-ons | `dist/blue-badge-remover-chrome-v1.0.0.zip`（Chromeと同じ） | 無料 |
| Firefox Add-ons (AMO) | `dist/blue-badge-remover-firefox-v1.0.0.zip` | 無料 |

### 画像素材

| ファイル | 用途 |
| :--- | :--- |
| `icons/icon128.png` | Chrome ストアアイコン（128×128） |
| `store-assets/logo-300x300.png` | Edge 拡張機能ロゴ |
| `store-assets/promo-small-440x280.png` | Chrome 小プロモタイル / Edge 小タイル |
| `store-assets/promo-marquee-1400x560.png` | Chrome マーキー / Edge 大タイル（任意） |
| **スクリーンショット（要撮影）** | **1280×800 PNG を 1〜5 枚** |

> [!IMPORTANT]
> スクリーンショットは実機で撮影が必要です（Chrome は最低1枚必須）。おすすめ構成：
> 1. 拡張機能OFF（青バッジだらけのリプライ欄）
> 2. 拡張機能ON（同じ画面がスッキリ）
> 3. 設定ポップアップ（フィルタ設定タブ）
> 4. 非表示履歴タブ／ホワイトリストタブ
>
> ブラウザウィンドウを 1280×800 にして撮影するか、撮影後に 1280×800 へトリミングしてください。**他人のアカウント名・アイコンが映る場合はぼかし処理を推奨**します。

### URL（各ストア共通）

| 項目 | URL |
| :--- | :--- |
| ホームページ / サポート | `https://github.com/hmkz/blue-badge-remover` |
| サポート（問い合わせ） | `https://github.com/hmkz/blue-badge-remover/issues` |
| プライバシーポリシー | `https://github.com/hmkz/blue-badge-remover/blob/main/docs/PRIVACY.md` |

---

## 1. 共通の掲載文面

### 名前
```
Blue Badge Remover for X
```

### 短い説明（132文字以内 / Chrome の概要・AMO の Summary・Edge の Short description）
```
X (旧Twitter) の青バッジ（課金認証）ユーザーをタイムライン・リプライ・検索・引用から隙間なく非表示にします。金バッジ切替・ホワイトリスト対応。
```

### 詳細説明（日本語）
```
X（旧Twitter）のリプライ欄やタイムラインを埋め尽くす青バッジ（X Premium 課金認証）アカウントの投稿を、隙間なく完全に非表示にする拡張機能です。

■ 主な機能
・青バッジユーザーの投稿・リプライ・リポスト・引用ポストを非表示
・おすすめユーザー、検索候補、通知欄からも除外
・金バッジ（公式企業）／グレーバッジ（政府・公的機関）は個別に表示・非表示を切替可能（初期値：表示）
・「フォロー中のアカウントは表示する」例外設定
・ホワイトリスト：特定のユーザーだけ常に表示（プロフィール画面・右クリック・非表示履歴からワンクリック追加）
・引用ポストの扱いを3モードから選択（ポストごと消す／引用枠だけ消す／消さない）
・非表示にしたアカウントの履歴表示と、その場での復元
・ホワイトリストのエクスポート／インポート

■ 特長
・チラつきなし、隙間なし：描画前に判定し、最初から存在しなかったように消去
・無限スクロールを妨げない：青バッジが大量に連続するリプライ欄でも読み込みが止まりません
・アカウントへの影響なし：ブロックやミュートを自動送信せず、ブラウザ上の表示のみを制御するため、凍結やレート制限の心配がありません
・プライバシー重視：データの収集・外部送信は一切なし。設定はすべてブラウザ内に保存

■ 使い方
インストール後、x.com を開くだけで自動的に動作します。ツールバーのアイコンから設定を変更すると、リロードなしで即時反映されます。

■ 注意事項
本拡張機能は個人による非公式ツールであり、X Corp. とは一切関係ありません。X の仕様変更により一時的に動作しなくなる場合があります。

ソースコード（MIT License）：https://github.com/hmkz/blue-badge-remover
```

### Detailed description (English)
```
Hide posts from blue-check (X Premium paid verification) accounts on X (formerly Twitter) — completely, with no gaps.

FEATURES
- Hides posts, replies, reposts, and quote posts from blue-check accounts
- Also filters "Who to follow", search suggestions, and notifications
- Gold (verified organizations) and grey (government) badges can be toggled independently (shown by default)
- Optional exception for accounts you follow
- Whitelist: always show specific users (one-click add from profile page, context menu, or hidden history)
- Three quote-post modes: hide entire post / hide only the quoted card / don't hide
- Per-tab history of hidden accounts with one-click restore
- Whitelist export / import

HIGHLIGHTS
- No flicker, no gaps: posts are hidden before they are painted
- Infinite scroll keeps working even when dozens of hidden replies are in a row
- Zero account risk: no automated blocking or muting — only what your browser displays is changed
- Privacy first: no data collection, no external requests. All settings are stored locally

This is an independent project and is not affiliated with X Corp.
Source code (MIT): https://github.com/hmkz/blue-badge-remover
```

---

## 2. Chrome Web Store

1. https://chrome.google.com/webstore/devconsole でデベロッパー登録（5 USD・初回のみ）。アカウント設定で**連絡先メールアドレスの確認**を済ませておく（未確認だと公開できません）。
2. **「新しいアイテム」** → `dist/blue-badge-remover-chrome-v1.0.0.zip` をアップロード。
3. **ストア掲載情報** タブ
   - 説明：上記「詳細説明（日本語）」
   - カテゴリ：**ライフスタイル > ソーシャル ネットワーキング**（Social Networking）
   - 言語：日本語
   - 画像：アイコン / スクリーンショット / 小プロモタイル / マーキー（上表参照）
   - 公式URL：未設定で可 / ホームページURL・サポートURL：上表参照
4. **プライバシー** タブ（下記をコピペ）
5. **配布** タブ：無料・公開・すべての地域
6. **「審査のため送信」**。通常数日〜1週間程度。

### 単一用途の説明（Single purpose）
```
X (x.com) 上で、認証バッジ（青・金・グレー）の種類に基づいて、ユーザーが選んだアカウントの投稿やユーザー表示を非表示にすること。
```

### 権限の正当な理由（Permission justification）

**storage**
```
ユーザーの設定（バッジ種別ごとの表示/非表示、引用ポストの扱い等）とホワイトリストを、ブラウザ内のローカルストレージに保存するために使用します。外部には送信しません。
```

**contextMenus**
```
X 上のユーザーリンクを右クリックしたとき「このXユーザーをホワイトリストに追加 / 解除」メニューを表示し、ワンクリックで表示許可を切り替えるために使用します。
```

**ホスト権限（https://x.com/*, https://twitter.com/*）**
```
X のページ上で、投稿者の認証バッジ種別を判定し、該当する投稿を非表示にするコンテンツスクリプトを実行するために必要です。対象は x.com と twitter.com のみで、それ以外のサイトにはアクセスしません。また、ポップアップで現在のタブのURLからプロフィールのユーザー名を取得し、ワンクリックでホワイトリストに追加する機能に使用します。
```

### リモートコードの使用
```
いいえ、リモートコードは使用していません。
```
（すべての JavaScript はパッケージに同梱。`eval` や外部スクリプトの読み込みはありません。）

### データ使用
- 収集するデータ：**すべてチェックなし**
- 3つの開示事項（第三者への販売なし／目的外使用なし／信用評価に使用しない）に**すべてチェック**
- プライバシーポリシーURL：上表参照

---

## 3. Microsoft Edge Add-ons

1. https://partner.microsoft.com/dashboard/microsoftedge で Partner Center に登録（無料・個人アカウント可）。
2. **「新しい拡張機能を作成」** → `dist/blue-badge-remover-chrome-v1.0.0.zip` をアップロード（Chrome と同じファイル）。
3. **Availability**：Public / すべての市場
4. **Properties**
   - Category：**Social**
   - Privacy policy URL：上表参照
   - Website URL / Support contact：上表参照
   - Mature content：No
5. **Store listings**（Japanese を追加。英語も追加推奨）
   - Description：上記詳細説明（250文字以上必要）
   - Extension logo：`store-assets/logo-300x300.png`
   - Small promotional tile：`store-assets/promo-small-440x280.png`
   - Screenshots：撮影した 1280×800 画像
   - Short description：上記「短い説明」
   - Search terms：`X`, `Twitter`, `青バッジ`, `インプレゾンビ`, `ミュート`, `フィルター`, `blue check`
6. **Submit**。**Notes for certification** には下記「審査担当者へのメモ」を貼り付け。審査は通常数営業日。

---

## 4. Firefox Add-ons (AMO)

1. https://addons.mozilla.org/developers/ に Firefox アカウントでログイン（無料）。
2. **「新しいアドオンを提出」** → **「このサイトで公開（On this site）」** を選択。
3. `dist/blue-badge-remover-firefox-v1.0.0.zip` をアップロード → 自動検証（Validation）を確認。
4. 互換性：Firefox（デスクトップ）にチェック。
5. **ソースコードの提出**：**「いいえ」**（ミニファイ・バンドル・トランスパイルを一切していないため不要）。
6. 掲載情報
   - Name / Summary / Description：上記文面
   - Categories：**Social & Communication**
   - Support email / website：GitHub Issues URL
   - License：**MIT License**
   - Privacy policy：`docs/PRIVACY.md` の本文を貼り付け（任意。データ収集なしのため必須ではない）
7. **Notes to Reviewer**：下記「審査担当者へのメモ」を貼り付け。
8. 提出。自動審査で即日公開されることが多く、その後に人による審査が入る場合があります。

> [!NOTE]
> Firefox 版の拡張機能ID は `blue-badge-remover@hmkz.github.io` です。**一度公開すると変更できない**ため、このまま使い続けてください。

---

## 5. 審査担当者へのメモ（Notes to reviewer / Notes for certification）

```
This extension hides posts from blue-check (paid verification) accounts on x.com, based on user settings.

Technical notes:
- src/page-interceptor.js runs in the MAIN world on x.com/twitter.com only. It wraps window.fetch and XMLHttpRequest to PASSIVELY read (clone) JSON responses from x.com's own API endpoints (/i/api/graphql/, /i/api/1.1/, /i/api/2/) in order to obtain each account's verification type (is_blue_verified / verified_type) and follow status. Responses are never modified, and nothing is sent anywhere. Extracted data is passed to the isolated content script via window.postMessage.
- src/content.js (isolated world) hides matching timeline cells by adding a data attribute styled with CSS (height: 0).
- No remote code, no eval, no analytics, no external network requests. All code is unminified and included in the package.
- Settings and whitelist are stored in storage.local only.

How to test:
1. Install and open https://x.com (an X account login is required to view timelines and replies).
2. Open any popular post with many replies. Replies from blue-check accounts are hidden.
3. Click the toolbar icon: toggle the master switch to show/hide them instantly; badge type toggles, whitelist, and the "hidden history" tab are available.
```

---

## 6. 審査で指摘されやすいポイントと対策（実施済み）

| リスク | 対策 |
| :--- | :--- |
| 不要な権限（Chrome の典型的な却下理由） | 未使用の `activeTab` を削除し、`storage` / `contextMenus` / x.com のみに限定 |
| Chrome での `background.scripts` 警告 | ビルド時にストア別 manifest を生成（Chrome/Edge は `service_worker` のみ、Firefox は `scripts` のみ） |
| Firefox の `data_collection_permissions` 必須化 | `required: ["none"]` を宣言、`strict_min_version: 140.0` |
| MAIN world での fetch/XHR ラップ | 審査メモで「読み取り専用・改変なし・外部送信なし」を明記 |
| 商標（X / Twitter） | 名称は「for X」の説明的用法に留め、説明文とプライバシーポリシーに「X Corp. とは無関係」と明記 |

> [!WARNING]
> アイコンが X の認証バッジ形状に似ているため、まれに「他社ブランドの模倣」と判断される可能性があります。指摘された場合は、バッジ形状を円形や盾形に変えたアイコンへ差し替えて再提出してください（`scripts/gen_icons.py` の `seal_r` の式を変更するだけで調整できます）。

---

## 7. 次回以降のアップデート手順

1. `manifest.json` の `version` を上げる（例：`1.0.1`）
2. `python3 scripts/build.py`
3. 各ストアのダッシュボードで新しいZIPをアップロードして再提出
