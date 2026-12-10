# Blue Badge Remover for X

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-%E9%96%8B%E7%99%BA%E3%82%92%E6%94%AF%E6%8F%B4%E3%81%99%E3%82%8B-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=000000)](https://buymeacoffee.com/hmkz)

X (旧Twitter) 上のブルーバッジ（X Premium課金バッジ）ユーザーを、**タイムライン・リプライ欄・検索結果・引用ポスト・おすすめユーザー・通知欄から隙間なく完全に非表示にする**ブラウザ拡張機能（Manifest V3）です。

📖 **詳しい使い方・FAQはこちら：[ユーザーマニュアル (docs/MANUAL.md)](docs/MANUAL.md)**
🔒 [プライバシーポリシー](docs/PRIVACY.md) ・ 📦 [ストア申請ガイド](docs/STORE_SUBMISSION.md) ・ 📄 [MIT License](LICENSE)

> 本拡張機能は個人による非公式ツールであり、X Corp. とは一切関係ありません。

---

## 主な特徴

1. **ハイブリッド2層検知（GraphQLレスポンス解析 ＋ 同期DOM/SVG検査）**
   - **第1層 (`src/page-interceptor.js`)**: X内部のGraphQL / APIレスポンスをパッシブ解析し、`is_blue_verified`・`verified_type` (`Business` / `Government`)・`following`（フォロー状態）を正確に取得します。レスポンス自体は書き換えないため、X側のページネーション停止やクラッシュを引き起こしません。
   - **第2層 (`src/content.js`)**: `MutationObserver` がブラウザの描画前（マイクロタスク段階）に同期判定を行うため、**一瞬のチラつきも残さず**最初から存在しなかったように消去します。
2. **Xの仮想スクロール（Virtual Scroll）を壊さないゼロ隙間消去**
   - `div[data-testid="cellInnerDiv"]` のDOMノード自体は削除せず高さ `0px` に折りたたむ設計のため、大量のインプレゾンビが連続するリプライ欄でも無限スクロール（`IntersectionObserver`）が止まらず、Reactの `removeChild` エラーも発生しません。
   - 自動ブロック・ミュートAPIを一切送信しないため、**アカウント制限や凍結リスクはゼロ**です。
3. **柔軟なバッジ種別制御とホワイトリスト**
   - **青バッジ（X Premium）**: デフォルトで**すべて完全非表示**（フォロー中も含め除外。設定から「フォロー中は許可」に切替も可能）
   - **金バッジ（公式企業）**: 設定ポップアップからワンクリックで **表示 / 非表示** を切り替え可能（デフォルト：表示）
   - **グレーバッジ（政府・公的機関）**: 設定ポップアップから **表示 / 非表示** を切り替え可能（デフォルト：表示）
   - **ホワイトリスト**: 登録した `@username` はバッジ種別に関わらず常に表示。プロフィール閲覧中の上部バー、右クリックメニュー、またはポップアップの**「非表示履歴」タブからワンクリックで許可・即時復元**できます。

---

## インストール方法

### 1. ファイルの入手
このリポジトリをクローンするか、GitHub右上の **`<> Code` → `Download ZIP`** からダウンロードして解凍します。

```bash
git clone https://github.com/hmkz/blue-badge-remover.git
```

### 2. ブラウザへの読み込み

#### Chrome / Edge / Brave / Vivaldi の場合
1. アドレスバーに `chrome://extensions`（Edgeは `edge://extensions`、Braveは `brave://extensions`）と入力して開きます。
2. 右上の **「デベロッパー モード」** をオンにします。
3. 左上の **「パッケージ化されていない拡張機能を読み込む」** をクリックし、`blue-badge-remover` フォルダを選択します。
4. `https://x.com` を開く（すでに開いている場合は一度リロードする）と即座に有効になります。

#### Firefox の場合
1. アドレスバーに `about:debugging#/runtime/this-firefox` と入力して開きます。
2. **「一時的なアドオンを読み込む...」** をクリックし、フォルダ内の `manifest.json` を選択します。

---

## 使い方・設定項目

ツールバーの拡張機能アイコンをクリックすると設定ポップアップが開きます（設定変更はリロード不要でリアルタイムに反映されます）。また、ポップアップ左下の **「📖 マニュアル」** ボタンからいつでも内蔵マニュアルを開けます。

- **フィルタ設定タブ**: 青バッジ / 金バッジ / グレーバッジの個別切替、フォロー中アカウントの例外許可、引用ポストの消去モード（ポストごと消す / 引用枠だけ消す / 消さない）を設定できます。
- **ホワイトリストタブ**: `@username` やプロフィールURLで許可ユーザーを追加・管理し、JSONでエクスポート／インポートできます。
- **非表示履歴タブ**: 現在のタブで消去したアカウントを確認し、**「+ 許可」** ボタン1つで即座にホワイトリスト追加・再表示できます。

詳しい操作方法やトラブルシューティングは **[ユーザーマニュアル (docs/MANUAL.md)](docs/MANUAL.md)** をご覧ください。

---

## ☕ 開発のご支援について (Support)

**Blue Badge Remover for X** は完全無料・広告なし・外部通信なしで公開しています。

Xのフロントエンド仕様変更への継続的な追従や機能改善の励みになりますので、もし気に入っていただけましたらコーヒー1杯分のご支援をいただけますと大変嬉しいです！

👉 **[Buy Me a Coffee で支援する (https://buymeacoffee.com/hmkz)](https://buymeacoffee.com/hmkz)**
