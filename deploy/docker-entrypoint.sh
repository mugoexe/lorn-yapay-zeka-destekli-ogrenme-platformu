#!/bin/sh
set -eu

mkdir -p /app/storage/uploads

if [ "${SKIP_DB_MIGRATE:-0}" != "1" ]; then
  case "${DATABASE_URL:-}" in
    postgresql://*|postgres://*)
      echo "[LORN] PostgreSQL 16 şema senkronizasyonu kontrol ediliyor..."
      ./node_modules/.bin/prisma db push --schema=prisma/schema.postgresql.prisma --skip-generate
      ;;
    *)
      echo "[LORN] Yerel veritabanı sürücüsü algılandı, konteyner başlangıcına geçiliyor..."
      ;;
  esac
fi

echo "[LORN] Next.js standalone üretim sunucusu başlatılıyor (Port: ${PORT:-3000})..."
exec node server.js

