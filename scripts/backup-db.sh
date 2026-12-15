#!/usr/bin/env bash
# 本番 DB のバックアップを取り、パスフレーズで暗号化する（.github/workflows/backup.yml から使う）。
# 使い方: DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/backup-db.sh <出力ファイル>
# 復元のしかたは README の「バックアップと復元」を参照
set -euo pipefail

out="${1:?出力ファイルを指定してください}"
: "${DATABASE_URL:?DATABASE_URL がありません}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE がありません（GitHub の Environment production の Secrets に登録してください）}"

tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

# サーバーより新しい pg_dump なら古いサーバーも読めるので、新しい版の公式イメージを使う
docker run --rm --network host -e DATABASE_URL postgres:18 \
  sh -c 'pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL"' > "$tmp"

# 公開リポジトリの成果物は他人も取り出せるため、必ず暗号化してから置く
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
  -pass env:BACKUP_PASSPHRASE -in "$tmp" -out "$out"

echo "バックアップを作りました: $out ($(wc -c < "$out") バイト)"
