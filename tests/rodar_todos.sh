#!/bin/sh
# Roda todos os testes. Uso (na pasta do site): sh tests/rodar_todos.sh
cd "$(dirname "$0")/.." || exit 1
pg_ctlcluster 16 main start 2>/dev/null; sleep 2
falhas=""
for t in tests/teste_*.py; do PYTHONPATH=tests timeout 280 python3 "$t" >/tmp/out_$(basename "$t").txt 2>&1 || falhas="$falhas $(basename "$t")"; done
git checkout -q tests/cobertura_ajuda.json 2>/dev/null
echo "FALHAS:$falhas"
