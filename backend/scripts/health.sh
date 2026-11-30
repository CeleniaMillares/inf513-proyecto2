#!/usr/bin/env bash
set -euo pipefail

codigo=$(curl -s -H "Accept: application/json" -o /dev/null -w "%{http_code}" http://127.0.0.1:8001/api/usuarios)

if [ "$codigo" = "401" ]; then
  echo "OK: backend responde 401 (servidor vivo, token requerido)"
  exit 0
fi

echo "FALLO: se esperaba 401, se obtuvo $codigo"
exit 1
