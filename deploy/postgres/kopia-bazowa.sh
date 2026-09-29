#!/usr/bin/env bash
# Kopia bazowa klastra PostgreSQL do odtworzenia do punktu w czasie (Z54) i sprzątanie archiwum WAL.
#
# Z archiwum WAL (archiwizuj-wal.sh) kopia bazowa pozwala odtworzyć klaster na dowolną chwilę od jej
# wykonania — nocna kopia logiczna (deploy/kopia-zapasowa.sh) daje tylko stan z nocy. Skrypt robi kopię
# (tar, gzip, WAL potrzebny do spójności w środku), sprawdza ją (pg_verifybackup), zostawia
# NEXUS_KOPIE_BAZOWE najnowszych i usuwa z archiwum segmenty starsze niż najstarsza zostawiona kopia.
# Uruchamia go danaco-nexus-kopia-bazowa.service (konto usług); parametry — zmienne środowiska.
set -Eeuo pipefail
umask 077
export PATH=/usr/bin:/bin

KATALOG=${NEXUS_KOPIA_BAZOWA_KATALOG:-/danaco/nexus/aplikacja/produkcja/dane/kopia-bazowa}
ARCHIWUM=${NEXUS_WAL_ARCHIWUM:-/danaco/nexus/aplikacja/produkcja/dane/wal-archiwum}
GNIAZDA=${NEXUS_PG_GNIAZDA:-/danaco/nexus/aplikacja/produkcja/dane/run}
PORT=${NEXUS_PG_PORT:-5433}
TRZYMAJ=${NEXUS_KOPIE_BAZOWE:-2}
PGB=${NEXUS_PG_BIN:-/danaco/uslugi/postgresql/usr/lib/postgresql/18/bin}
export LD_LIBRARY_PATH=${NEXUS_PG_LIB:-/danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu}

blad() {
	echo "kopia-bazowa: $*" >&2
	exit 1
}
[[ -d $ARCHIWUM ]] || blad "brak archiwum WAL $ARCHIWUM — kopia bazowa bez archiwum nie daje odtworzenia do punktu w czasie"
((TRZYMAJ >= 1)) || blad "NEXUS_KOPIE_BAZOWE musi być ≥ 1"
install -d -m 700 "$KATALOG"

znacznik=$(date -u +%Y%m%dT%H%M%SZ)
roboczy=$KATALOG/.w-toku-$znacznik
trap 'rm -rf -- "$roboczy"' ERR
"$PGB/pg_basebackup" -h "$GNIAZDA" -p "$PORT" -D "$roboczy" -Ft -z -X fetch --checkpoint=fast \
	--label="nexus $znacznik"
"$PGB/pg_verifybackup" --no-parse-wal "$roboczy" >/dev/null
mv -- "$roboczy" "$KATALOG/$znacznik"
echo "kopia bazowa: $KATALOG/$znacznik ($(du -sh "$KATALOG/$znacznik" | cut -f1))"

# Najnowsze TRZYMAJ kopii zostają; plik historii najstarszej z nich (*.backup w archiwum, z etykietą
# „nexus <znacznik>”) wyznacza pierwszy segment WAL, który jeszcze jest potrzebny.
mapfile -t kopie < <(find "$KATALOG" -mindepth 1 -maxdepth 1 -type d -name '20*Z' -printf '%f\n' | sort)
(( ${#kopie[@]} > TRZYMAJ )) && for stara in "${kopie[@]:0:${#kopie[@]}-TRZYMAJ}"; do
	rm -rf -- "${KATALOG:?}/$stara"
	echo "usunięta kopia bazowa $stara"
done
najstarsza=$(find "$KATALOG" -mindepth 1 -maxdepth 1 -type d -name '20*Z' -printf '%f\n' | sort | head -n 1)
historia=
for plik in "$ARCHIWUM"/*.backup.zst; do
	[[ -e $plik ]] || continue
	if zstd -q -dc -- "$plik" | grep -qx "LABEL: nexus $najstarsza"; then
		historia=$(basename -- "$plik" .zst)
		break
	fi
done
if [[ -n $historia ]]; then
	przed=$(find "$ARCHIWUM" -maxdepth 1 -type f -name '*.zst' | wc -l)
	"$PGB/pg_archivecleanup" -x .zst "$ARCHIWUM" "$historia"
	echo "archiwum WAL: $przed → $(find "$ARCHIWUM" -maxdepth 1 -type f -name '*.zst' | wc -l) plików (od $historia)"
else
	echo "archiwum WAL bez sprzątania: brak pliku historii kopii $najstarsza (kopia sprzed archiwum?)"
fi
