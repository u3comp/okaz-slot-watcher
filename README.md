# okaz-slot-watcher

「茶と果実」の日時枠を確認し、キャンセル枠が復活したときに Discord と LINE へ通知する Cloudflare Worker です。
対象の日時（2026-08-22・23）は過ぎ、監視は停止しています（[終了記録](docs/status/2026-08-25_campaign-close.md)）。

以前の GitHub Actions + Python 版は除去しました（Hub #872）。過去の版は Git 履歴（`bc3a8c0` まで）にあります。

## 安全上の境界

- 公開されている在庫情報だけを読み取ります。
- 自動購入、カート投入、ログイン、CAPTCHA回避は行いません。
- Secretの値、購入者情報、認証情報を Git、Issue、ログへ保存しません。

## 構成

- [`cloudflare-worker/`](cloudflare-worker/README.md): 監視と通知の本体（TypeScript）
- `scripts/`: LINE の通知先を切り替える PowerShell。手順は [`docs/runbooks/line-destination-switch.md`](docs/runbooks/line-destination-switch.md)
- `docs/`: 記録と手順

## ローカルテスト

実サイトへは接続しません。Node.js 22 以降を使います。

```powershell
cd cloudflare-worker
npm ci
npm run typecheck
npm test
```

`通常cronの配送器だけでAcceptance pendingを1 Round処理する` は、固定の締切日時が過ぎているため失敗します（終了記録に記載済み）。
