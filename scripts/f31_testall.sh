#!/bin/bash
# F31: jalankan SEMUA berkas uji satu per satu (klaster uji sendiri udt-f31-pg, port 54343), tulis ringkasan per berkas. Pakai: bash scripts/f31_testall.sh OUT.txt
cd "$(dirname "$0")/.."
export UDT_TEST_PG_PASSWORD=$(docker inspect udt-f31-pg --format '{{range .Config.Env}}{{println .}}{{end}}' | grep '^POSTGRES_PASSWORD=' | cut -d= -f2-)
export UDT_TEST_PG="postgres://udt_owner:${UDT_TEST_PG_PASSWORD}@127.0.0.1:54343/postgres"
export UDT_TEST_DOCKER=udt-f31-pg
OUT=${1:-../evidence/f31/npm_test_per_berkas.txt}; : > "$OUT"
for f in tests/*.test.js; do
  r=$(node --test --test-concurrency=1 "$f" 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped) " | awk '{printf "%s=%s ", $2, $3}')
  echo "$f $r" >> "$OUT"
done
echo FIN >> "$OUT"
