#!/usr/bin/env bash
set -eu
umask 077
export MSYS_NO_PATHCONV=1

if [ "$#" -ne 1 ] || [[ ! "$1" =~ ^[a-zA-Z0-9-]+$ ]]; then
  printf 'Usage: ./scripts/restore.sh <backup name>\n' >&2
  exit 2
fi

name=$1
backup="backups/$name"
if [ ! -f "$backup/database.dump" ] || [ ! -f "$backup/files.tar.gz" ]; then
  printf 'Backup %s not found.\n' "$name" >&2
  exit 1
fi

# Get the values from the resolved Compose environment, including .env.
db_name=$(docker compose exec -T db printenv POSTGRES_DB </dev/null)
db_owner=$(docker compose exec -T db printenv POSTGRES_USER </dev/null)
if [ -z "$db_name" ] || [ -z "$db_owner" ] || [ "$db_name" = postgres ]; then
  printf 'The database container must name an application database and its owner.\n' >&2
  exit 1
fi

printf 'Checking database dump and files archive.\n'
if ! toc=$(docker compose exec -T db pg_restore --list < "$backup/database.dump") ||
   ! docker compose exec -T db pg_restore --file=/dev/null < "$backup/database.dump" ||
   ! docker compose run --rm --no-deps -T api \
     tar -tzf "/backups/$name/files.tar.gz" </dev/null > /dev/null; then
  printf 'The backup cannot be read. Nothing was changed.\n' >&2
  exit 1
fi
# With --create, pg_restore uses the database name in the archive.
archive_db=$(printf '%s\n' "$toc" | sed -n 's/^;[[:space:]]*dbname:[[:space:]]*//p')
if [ "$archive_db" != "$db_name" ]; then
  printf 'The backup is for a different database. Nothing was changed.\n' >&2
  exit 1
fi

printf 'Type the backup name to replace the current data: '
if ! IFS= read -r confirmation || [ "$confirmation" != "$name" ]; then
  printf 'Cancelled. Nothing was changed.\n'
  exit 0
fi

owner_command() {
  docker compose exec -T db sh -ec '
    command=$1
    shift
    export PGPASSWORD=$POSTGRES_PASSWORD
    exec "$command" -U "$POSTGRES_USER" "$@"
  ' sh "$@"
}

printf 'Stopping proxy and API.\n'
docker compose stop proxy api </dev/null

safety="backups/pre-restore-$(date -u +%Y%m%d-%H%M%S)"
printf 'Saving the current database in %s/database.dump.\n' "$safety"
if ! mkdir "$safety" ||
   ! owner_command pg_dump --format=custom --dbname="$db_name" </dev/null > "$safety/database.dump"; then
  printf 'Could not make the safety copy. Restarting the application.\n' >&2
  docker compose up -d </dev/null
  exit 1
fi

recovery() {
  printf 'Restore stopped. The database safety copy is %s/database.dump.\n' "$safety" >&2
  printf 'Recovery command: docker compose exec -T db sh -c '\''PGPASSWORD="$POSTGRES_PASSWORD" pg_restore -U "$POSTGRES_USER" --exit-on-error --clean --if-exists --create -d postgres'\'' < %s/database.dump\n' "$safety" >&2
}

printf 'Closing remaining database connections.\n'
if ! owner_command psql -X --set=ON_ERROR_STOP=1 --dbname=postgres --set="target=$db_name" <<'SQL'
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = :'target' AND pid <> pg_backend_pid();
SQL
then
  recovery
  exit 1
fi

printf 'Restoring the database.\n'
if ! owner_command pg_restore --exit-on-error --clean --if-exists --create --dbname=postgres < "$backup/database.dump"; then
  recovery
  exit 1
fi

printf 'Restoring the material files.\n'
if ! docker compose run --rm --no-deps -T api \
  tar --no-same-owner --no-same-permissions -xzf "/backups/$name/files.tar.gz" -C /data/files </dev/null; then
  recovery
  exit 1
fi

printf 'Recording the restore in the audit log.\n'
if ! owner_command psql -X --set=ON_ERROR_STOP=1 --dbname="$db_name" --set="backup=$name" <<'SQL'
INSERT INTO audit_logs (action, entity_type, new_data)
VALUES ('backup.restore', 'backup', jsonb_build_object('name', :'backup'));
SQL
then
  recovery
  exit 1
fi

printf 'Starting the application.\n'
docker compose up -d </dev/null
printf 'Restored %s. Check: sign in, open a material, open a published result.\n' "$name"
