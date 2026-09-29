#!/usr/bin/env bash
# archive_command klastra PostgreSQL (Z54): segment WAL (albo plik historii kopii *.backup) do archiwum,
# skompresowany (zstd — segment 16 MB po archive_timeout to głównie zera), atomowo i bez nadpisywania.
#
#   archive_command = '<ten skrypt> %p %f <katalog archiwum>'
#   restore_command = 'zstd -q -dc <katalog archiwum>/%f.zst > %p'
#
# Kod 0 tylko wtedy, gdy plik trwale leży w archiwum — inaczej PostgreSQL ponowi próbę i nie usunie
# segmentu z pg_wal. Plik o tej samej nazwie i tej samej treści (ponowienie po przerwaniu) to sukces;
# o innej treści — błąd (dwa klastry piszą do jednego archiwum albo archiwum jest uszkodzone).
set -euo pipefail
export PATH=/usr/bin:/bin

(($# == 3)) || {
	echo "Użycie: archiwizuj-wal.sh ŚCIEŻKA_W_PG_WAL NAZWA KATALOG_ARCHIWUM" >&2
	exit 2
}
zrodlo=$1
nazwa=$2
archiwum=$3
cel=$archiwum/$nazwa.zst

if [[ -e $cel ]]; then
	if zstd -q -dc -- "$cel" | cmp -s - "$zrodlo"; then
		exit 0
	fi
	echo "archiwizuj-wal: $cel istnieje i ma inną treść — nie nadpisuję" >&2
	exit 1
fi
tymczasowy=$archiwum/.$nazwa.$$.zst
trap 'rm -f -- "$tymczasowy"' EXIT
zstd -q -3 --no-progress -o "$tymczasowy" -- "$zrodlo"
sync -- "$tymczasowy"
mv -- "$tymczasowy" "$cel"
sync -- "$archiwum"
