#!/usr/bin/env bash
# A local Postgres 18 for the demo, in .postgres, on localhost:${PGPORT:-5433}, with user atlas and
# no password, and a journey_demo database. It installs Postgres through mise and keeps it off the PATH.
# Usage: scripts/postgres.sh start|stop|status|psql
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
data="$root/.postgres"
port="${PGPORT:-5433}"
mise install -q postgres@18 >/dev/null
bin="$(mise where postgres@18)/bin"
export PGHOST=localhost PGPORT="$port" PGUSER=atlas

running() { "$bin/pg_ctl" -D "$data" status > /dev/null 2>&1; }

case "${1:-}" in
  start)
    if [ ! -f "$data/PG_VERSION" ]; then
      "$bin/initdb" -D "$data" -U atlas --auth=trust -E UTF8 --locale=C > /dev/null
    fi
    if ! running; then
      "$bin/pg_ctl" -D "$data" -l "$data/server.log" -w -o "-p $port -k '$data' -c listen_addresses=localhost" start > /dev/null
    fi
    if [ -z "$("$bin/psql" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'journey_demo'")" ]; then
      "$bin/createdb" journey_demo
    fi
    echo "postgres on localhost:$port"
    ;;
  stop) if running; then "$bin/pg_ctl" -D "$data" -m fast -w stop > /dev/null; fi ;;
  status) if running; then echo "postgres on localhost:$port"; else echo "postgres is stopped"; exit 1; fi ;;
  psql) exec "$bin/psql" -d journey_demo ;;
  *) echo "usage: scripts/postgres.sh start|stop|status|psql" >&2; exit 2 ;;
esac
