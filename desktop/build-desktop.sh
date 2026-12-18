#!/bin/bash -p
# Alien Notes Desktop bauen: www/ (Vendor-Hashes wie bei der APK) → Electron (Version + Hash gepinnt) → app.asar + Fuses
# → Flatpak ohne Netz, als User-Installation. Kein sudo, keine npm-Installationsskripte. Aufruf als desktop/build-desktop.sh (Kopfzeile /bin/bash -p).
# Sauberer Start (Pass v1.25 Runde 2, run-14 r2d-1, wie make-release.sh und build-apk.sh): „#!/usr/bin/env bash“ nahm die bash aus dem PATH der Sitzung, eine
# exportierte Funktion oder BASH_ENV überdeckte die Werkzeug-Prüfung nach dem Builder. Jetzt Kopfzeile /bin/bash -p (kein BASH_ENV, keine importierten Funktionen)
# und einmaliger Neustart unter /usr/bin/env -i (Kennung = eigene PID) mit dieser Weißliste: HOME (npm-Cache und ~/.npmrc mit ignore-scripts, Electron-Archiv
# unter ~/.cache, Abbild, Flatpak-User-Installation), USER/LOGNAME, TERM, LANG/LC_ALL (nur Namen ohne „/“), XDG_RUNTIME_DIR + DBUS_SESSION_BUS_ADDRESS (flatpak run
# reicht den Sitzungsbus in die Sandbox des Flathub-Builders; gemessen: „--version“ läuft auch ohne beide, der echte Bau ohne sie ist nicht geprüft, darum bleiben sie), MR_NODE und MR_GC (Pfade von node und git-crypt aus dem PATH der Sitzung; git-crypt
# nur als gepinnte Kopie für git status im eigenen Repo, siehe unten), NOTES_IM_ABBILD nur mit dem
# Wert 1 (innerer Lauf, an den Ort gebunden). PATH = /usr/bin:/bin und DAHINTER der Ordner von node (npm ci, pack.mjs, build-www.sh). Nicht dabei: DISPLAY/
# WAYLAND_DISPLAY (der Builder braucht keine Anzeige), GIT_*, LD_*, NODE_OPTIONS, npm_config_*, CDPATH, GLOBIGNORE, Proxy-Variablen … (fallen mit env -i weg).
if [[ "${MR_SAUBER:-}" != "$$" ]]; then
  # node im PATH der Sitzung suchen — nur mit Shell-Syntax ([[ ]], Zuweisung), kein type/command: bei „bash skript“ könnte eine exportierte Funktion diese
  # überdecken (gemessen Pass run-14/fix-r2-build/r2d1/kopf-umgebung.log). Ein schon gesetzter absoluter MR_NODE/MR_GC gilt (innerer Lauf).
  [[ "${MR_NODE:-}" == /* ]] || MR_NODE=; [[ "${MR_GC:-}" == /* ]] || MR_GC=
  MR_R="${PATH:-}:"; while [[ -n "$MR_R" ]]; do MR_D="${MR_R%%:*}"; MR_R="${MR_R#*:}"
    [[ "$MR_D" == /* && -z "$MR_NODE" && -f "$MR_D/node" && -x "$MR_D/node" ]] && MR_NODE="$MR_D/node"
    [[ "$MR_D" == /* && -z "$MR_GC" && -f "$MR_D/git-crypt" && -x "$MR_D/git-crypt" ]] && MR_GC="$MR_D/git-crypt"; done
  MR_P=/usr/bin:/bin; [[ "${MR_NODE:-}" == /*/node && "$MR_NODE" != *:* && "$MR_NODE" != *$'\n'* ]] && MR_P+=":${MR_NODE%/node}"
  MR_W=("MR_SAUBER=$$" "PATH=$MR_P")
  for MR_V in HOME XDG_RUNTIME_DIR MR_NODE MR_GC; do [[ "${!MR_V:-}" == /* && "${!MR_V}" != *$'\n'* ]] && MR_W+=("$MR_V=${!MR_V}"); done
  for MR_V in USER LOGNAME TERM; do [[ "${!MR_V:-}" =~ ^[A-Za-z0-9._+-]+$ ]] && MR_W+=("$MR_V=${!MR_V}"); done
  for MR_V in LANG LC_ALL; do [[ "${!MR_V:-}" =~ ^[A-Za-z0-9_.@-]+$ ]] && MR_W+=("$MR_V=${!MR_V}"); done
  [[ "${DBUS_SESSION_BUS_ADDRESS:-}" =~ ^unix:[A-Za-z0-9=/,._-]+$ ]] && MR_W+=("DBUS_SESSION_BUS_ADDRESS=$DBUS_SESSION_BUS_ADDRESS")
  [[ "${NOTES_IM_ABBILD:-}" == 1 ]] && MR_W+=("NOTES_IM_ABBILD=1")
  MR_SELBST="$0"; [[ "$MR_SELBST" == */* ]] || MR_SELBST="./$MR_SELBST"
  POSIXLY_CORRECT=1
  \exec /usr/bin/env -i "${MR_W[@]}" /bin/bash -p "$MR_SELBST" "$@"
fi
# Wächter: der Neustart muss gewirkt haben — bash -p UND in der Umgebung nur Namen der Weißliste (plus PWD/OLDPWD/SHLVL von bash), LANG/LC_ALL ohne „/“.
# Geprüft wird das Ergebnis, nicht nur die Kennung: wer MR_SAUBER auf die künftige PID setzt, überspringt den Neustart, scheitert aber hier.
MR_OK=1; [[ "${MR_SAUBER:-}" == "$$" && -o privileged && "${LANG:-}${LC_ALL:-}" != */* ]] || MR_OK=
for MR_V in $(compgen -e); do case "$MR_V" in MR_SAUBER|PATH|PWD|OLDPWD|SHLVL|HOME|XDG_RUNTIME_DIR|MR_NODE|MR_GC|USER|LOGNAME|TERM|LANG|LC_ALL|DBUS_SESSION_BUS_ADDRESS|NOTES_IM_ABBILD) ;; *) MR_OK= ;; esac; done
[[ -n "$MR_OK" ]] || { MR_KEIN_NEUSTART=; MR_NIE="${MR_KEIN_NEUSTART:?FEHLER: kein sauberer Neustart (env -i, bash -p) — desktop/build-desktop.sh aufrufen}"; }
unset MR_SAUBER MR_NIE MR_OK MR_V
set -euo pipefail
[ "$#" = 0 ] || { echo "FEHLER: build-desktop.sh kennt keine Schalter (übergeben: $*)" >&2; exit 1; }   # vor der Release-Sperre: ein Tippfehler startete sonst den Bau und verwarf die Prüfdatei
cd "$(dirname "$0")"
# Release-Sperre (v1.14 run-12 c-2; seit v1.15 wie Alien Pass v1.24, Querfund Pass v1.23 run-13 R5/R6, dort aus Steuertool v1.5 run-2 #4): alte Prüfdatei
# ZUERST weg — ein abgebrochener Lauf hinterlässt keine gültige. make-release.sh lädt nur ein Bundle mit passender bundle.ok hoch.
rm -f build/release/bundle.ok
# Gebaut wird aus einem PRIVATEN Abbild von HEAD (git worktree), nie aus dem gemeinsamen Arbeitsbaum (v1.15, Steuertool run-2 #4 über Pass run-13 R6): dort
# liefen build-www.sh, cp ../www, node pack.mjs und flatpak-builder minutenlang — eine zweite Sitzung, die eine Datei ändert und zurückstellt (auch
# „git stash … git stash pop“), bekam ein Bundle mit fremdem Inhalt. Darum: sauberer Stand verlangt, Abbild unter ~/.cache (der Builder sieht nur ~/).
# git-crypt: seit Pass v1.25 Runde 2 (run-14 r2d-2) OHNE Schlüssel — die Desktop-Quellen sind Klartext; die verschlüsselten Dateien bleiben im Abbild verschlüsselt
# (Filter „cat“ auf Befehlsebene), entschlüsselte Fremd-Dateien liegen dort gar nicht erst. Ohne Git (Selbstbau aus einem Archiv) wird wie bisher im Ordner gebaut, kein Release-Build.
# Diese Datei bleibt Klartext und sourct das verschlüsselte release-quellen.sh bewusst nicht: Liste und Prüfungen stehen hier selbst.
REPO="$(cd .. && pwd)"
# Git ohne fremde Konfiguration (Pass v1.25 Runde 2, run-14 r2d-2; Hülle und Prüfung wortgleich make-release.sh/build-apk.sh): ein Filter oder Treiber aus
# .git/info/attributes, ~/.gitconfig oder einem Konfig-Eintrag lief beim Auschecken des Abbilds (Code vor dem Build) und konnte andere Quellen ablegen als HEAD.
# Dazu unten der Vergleich jeder Datei des Abbilds mit dem Blob von HEAD.
# Seit Runde 3 (Pass run-14 nb-1/nb-2, wortgleich make-release.sh, Begründung dort): GIT_NO_LAZY_FETCH=1 in der Hülle, Erlaubtliste statt Sperrliste der lokalen
# Konfiguration und git_objekte_ok (git fsck, alternates/grafts/shallow) — der Blob-Vergleich unten liest dieselbe Objektquelle wie das Auschecken.
git() { GIT_NO_LAZY_FETCH=1 GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_ATTR_NOSYSTEM=1 /usr/bin/git -c core.attributesFile=/dev/null -c core.hooksPath=/dev/null -c core.fsmonitor=false "$@"; }
# Einen Schlüssel BEWUSST dazunehmen: erst prüfen, dann hier UND wortgleich in make-release.sh und build-apk.sh ergänzen, committen (BUILD.md).
GIT_KONFIG_FEST='core.repositoryformatversion=0
core.filemode=true
core.bare=false
core.logallrefupdates=true
filter.git-crypt.smudge="git-crypt" smudge
filter.git-crypt.clean="git-crypt" clean
filter.git-crypt.required=true
diff.git-crypt.textconv="git-crypt" diff'
GIT_KONFIG_NAMEN='remote.origin.url
remote.origin.fetch
remote.origin.pushurl
remote.hetzner.url
remote.hetzner.fetch
branch.main.remote
branch.main.merge'
git_konfig_ok() {  # $1 = Repo; Meldungen nennen nur Ebene und Schlüssel, nie Werte (ein Wert könnte einen Token tragen)
  local a i e k v z ok fremd="" letzt; local -a ein=()
  a="$(git -C "$1" rev-parse --path-format=absolute --git-path info/attributes)" || { echo "FEHLER: git rev-parse in $1 gescheitert"; return 1; }
  { [ ! -e "$a" ] && [ ! -L "$a" ]; } || { [ -f "$a" ] && [ ! -L "$a" ] && [ ! -s "$a" ]; } \
    || { echo "FEHLER: $a ist nicht leer (Attribute dort schlagen .gitattributes) — erst prüfen und leeren"; return 1; }
  # -z: „Ebene\0Schlüssel\nWert\0“ (ohne Wert: „Ebene\0Schlüssel\0“); ein Wert mit Zeilenumbruch gleicht so keiner Zeile der Liste. Letztes Feld = rc von git.
  mapfile -d '' -t ein < <(git -C "$1" config -z --list --show-scope; printf 'ENDE-%s\0' "$?")
  letzt="${ein[*]: -1}"
  [ "$letzt" = ENDE-0 ] && [ $(( (${#ein[@]} - 1) % 2 )) = 0 ] || { echo "FEHLER: Git-Konfiguration von $1 nicht lesbar (${letzt:-leer})"; return 1; }
  for ((i = 0; i < ${#ein[@]} - 1; i += 2)); do
    e="${ein[i]}"; k="${ein[i+1]%%$'\n'*}"; ok=
    [ "$e" = command ] && continue
    if [ "$e" = local ] && [ "${ein[i+1]}" != "$k" ]; then
      v="${ein[i+1]#*$'\n'}"
      while IFS= read -r z; do [ "$z" != "$k=$v" ] || ok=1; done <<<"$GIT_KONFIG_FEST"
      while IFS= read -r z; do [ "$z" != "$k" ] || ok=1; done <<<"$GIT_KONFIG_NAMEN"
    fi
    [ -n "$ok" ] || fremd+="  ${e//[![:graph:]]/?} ${k//[![:graph:]]/?}"$'\n'
  done
  [ -z "$fremd" ] || { echo "FEHLER: Git-Konfiguration von $1 trägt Einträge außerhalb der Erlaubtliste (anderer Schlüssel, anderer Wert, ohne Wert oder andere Ebene):"
    printf '%s' "$fremd"
    echo "  Erst prüfen; dann entfernen (git config --local --unset-all <Schlüssel>) oder bewusst in GIT_KONFIG_FEST/GIT_KONFIG_NAMEN aller drei Skripte aufnehmen (BUILD.md)"; return 1; }
}
git_objekte_ok() {
  local n p out rc=0
  for n in objects/info/alternates info/grafts shallow; do
    p="$(git -C "$1" rev-parse --path-format=absolute --git-path "$n")" || { echo "FEHLER: git rev-parse in $1 gescheitert"; return 1; }
    { [ ! -e "$p" ] && [ ! -L "$p" ]; } || { [ "$n" = objects/info/alternates ] && [ -f "$p" ] && [ ! -L "$p" ] && [ ! -s "$p" ]; } \
      || { echo "FEHLER: $p vorhanden$([ "$n" != objects/info/alternates ] || echo ' und nicht leer') (fremder Objektspeicher bzw. andere Geschichte) — erst prüfen und entfernen"; return 1; }
  done
  out="$(git -C "$1" fsck --no-progress --no-dangling 2>&1)" || rc=$?
  [ "$rc" = 0 ] || { echo "FEHLER: git fsck in $1 meldet Fehler (rc=$rc; ausgetauschtes oder beschädigtes Objekt?) — erst prüfen (git fsck --no-dangling), nichts bauen oder veröffentlichen:"
    sed -n '1,5s/^/  /p' <<<"$out"; return 1; }
}
# Ohne replace-Refs (Pass v1.25, run-14 C2, Vorlage Tresor v3.12 run-12 c-1): ein Eintrag unter .git/refs/replace/ ließ das Abbild beim Checkout einen anderen Inhalt
# als HEAD tragen (gemessen im Tresor mit desktop/main.js). Gilt auch im inneren Lauf (exportiert); ein Ref stoppt. Ohne Git (Selbstbau): nichts zu prüfen.
export GIT_NO_REPLACE_OBJECTS=1
if git -C "$REPO" rev-parse --git-dir >/dev/null 2>&1; then
  git_konfig_ok "$REPO" >&2 || exit 1
  [ -z "$(git -C "$REPO" for-each-ref --format='%(refname)' refs/replace/ 2>/dev/null || echo fehler)" ] || { echo "FEHLER: replace-Refs im Repo (git for-each-ref refs/replace/) — erst prüfen und entfernen" >&2; exit 1; }
  git_objekte_ok "$REPO" >&2 || exit 1   # Runde 3, nb-1: vor dem Auschecken und im inneren Lauf noch einmal (gemeinsamer Objektspeicher)
fi
# Quellen des Bundles (Pfade relativ zum Projekt; dazu ganz vendor/). Liste wortgleich `feste_quellen desktop` in release-quellen.sh — weicht sie ab, bricht
# make-release.sh ab. Steht hier oben (Pass run-13 r2c-4): die Prüfung auf nicht versionierte Eingaben unten nimmt genau diese Liste. Zwischen DESK_SRC und
# desk_summen nur Kommentare (Prüfhelfer schneiden genau diesen Bereich aus). Seit v1.15 ganz vendor/ statt einzelner Dateien (auch eff_large_wordlist.txt,
# gegen die build-www.sh die .js prüft).
DESK_SRC="VERSION index.html app.js app-theme.css icon.svg build-www.sh assets/icon-only.png desktop/main.js desktop/preload.js desktop/atomic.js desktop/pack.mjs
  desktop/build-desktop.sh desktop/package.json desktop/package-lock.json desktop/flatpak/alien-notes.sh desktop/flatpak/org.alieninvestor.notes.desktop
  desktop/flatpak/org.alieninvestor.notes.yml"
desk_summen() { (cd .. && { printf '%s\n' $DESK_SRC; find vendor -type f; } | LC_ALL=C sort | xargs -d '\n' sha256sum --); }   # cwd = desktop/
# Gibt es ein Git-Verzeichnis, aber git scheitert (kein git im PATH, verbogenes GIT_DIR …), wird NICHT still im gemeinsamen Ordner gebaut (Pass run-13 c-5:
# genau der Fall, den das Abbild schließt) — Selbstbau ohne Git nur, wenn es wirklich kein Repo ist
if [ "${NOTES_IM_ABBILD:-}" != 1 ] && [ -e "$REPO/.git" ] && ! git -C "$REPO" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "FEHLER: $REPO/.git vorhanden, aber git rev-parse scheitert (git im PATH? GIT_DIR?) — kein Bau im gemeinsamen Ordner." >&2; exit 1
fi
if [ "${NOTES_IM_ABBILD:-}" != 1 ] && git -C "$REPO" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  # git status im eigenen Repo braucht für verschlüsselte Dateien mit veraltetem Index-Eintrag den clean-Filter (gemessen Pass run-14/fix-r2-build/r2d12: ohne ihn
  # bricht status ab, set -e beendete den Lauf ohne Meldung). Nach dem Neustart liegt ~/.local/bin nicht mehr im PATH — darum, wenn das Repo git-crypt nutzt,
  # eine private, per Hash gepinnte Kopie (Pin wie make-release.sh/build-apk.sh) über GIT_CONFIG_COUNT. Ein Klon ohne git-crypt-Einträge braucht keine.
  # Für das Auschecken des Abbilds gilt unten der Filter „cat“ (ohne Schlüssel).
  GCT=""
  if [ -n "$(git -C "$REPO" config --get filter.git-crypt.clean || true)" ]; then
    GCT="$(mktemp -d)"; trap 'rm -rf "$GCT"' EXIT
    [ -n "${MR_GC:-}" ] && cp "$(realpath -e "$MR_GC")" "$GCT/git-crypt" \
      && [ "$(sha256sum < "$GCT/git-crypt" | cut -d' ' -f1)" = 92fa0ad15007e18ed65898ab9aecb1f2352406296ba201aad92226665f42d8d9 ] \
      || { echo "FEHLER: git-crypt fehlt oder ≠ Pin (0.8.0) — das Repo nutzt git-crypt, git status braucht den Filter; nach einem Update erst prüfen, dann neu pinnen" >&2; exit 1; }
    GCQ="$(printf '%q' "$GCT/git-crypt")"; unset GIT_CONFIG_PARAMETERS
    export GIT_CONFIG_COUNT=3 GIT_CONFIG_KEY_0=filter.git-crypt.smudge GIT_CONFIG_VALUE_0="$GCQ smudge" GIT_CONFIG_KEY_1=filter.git-crypt.clean \
      GIT_CONFIG_VALUE_1="$GCQ clean" GIT_CONFIG_KEY_2=diff.git-crypt.textconv GIT_CONFIG_VALUE_2="$GCQ diff"
  fi
  [ -z "$(git -C "$REPO" status --porcelain --untracked-files=no)" ] || { echo "FEHLER: nicht committete Änderungen — gebaut wird HEAD, erst committen." >&2; exit 1; }
  # Nicht versionierte Eingaben fehlten im Abbild STILL (Pass run-13 c-7); gitignorierte Build-Ordner zeigt git status nicht. Genau die Eingaben DIESES
  # Builds (DESK_SRC + vendor/, Pass r2c-4): vom Rest unter assets/ liest er nur icon-only.png, desktop/test/ gar nicht — eine nicht versionierte
  # Datei dort blockierte ihn sonst mit falscher Begründung. Eine neue path:-Quelle im Manifest muss ohnehin in DESK_SRC stehen (Prüfung unten).
  # Auch Ignoriertes („!! “, .gitignore oder .git/info/exclude) zählt, und kein Index-Merker assume-unchanged/skip-worktree darf eine Änderung verbergen (seit v1.16, Tresor run-13 c-3)
  ST="$(git -C "$REPO" status --porcelain --untracked-files=all --ignored -- vendor $DESK_SRC)"
  NV="$(grep -E '^(\?\?|!!) ' <<<"$ST" || true)"
  IM="$(git -C "$REPO" ls-files -v | grep -v '^H ' || true)"
  [ -z "$IM" ] || { echo "FEHLER: Dateien mit Index-Merker (assume-unchanged/skip-worktree) — git status sieht ihre Änderungen nicht:" >&2; echo "$IM" >&2; exit 1; }
  [ -z "$NV" ] || { echo "FEHLER: nicht versionierte Dateien unter den Quellen — sie fehlten im Abbild von HEAD (erst committen oder entfernen):" >&2; echo "$NV" >&2; exit 1; }
  # Reste abgebrochener Läufe (Pass run-13 c-9): nach SIGKILL/Absturz läuft der trap nicht — Abbild-Ordner und Worktree-Einträge (mit dem verlinkten
  # git-crypt-Schlüssel) blieben still liegen. Melden und abbrechen, nie selbst löschen; ein laufender Build (Prozess aus .lauf lebt, gleiche Startzeit) ist kein Rest.
  AB="$HOME/.cache/alien-notes-abbild"
  lebt() { local p s; [ -f "$1/.lauf" ] && read -r p s < "$1/.lauf" || return 1; [ -n "$s" ] && [ "$(awk '{print $22}' "/proc/$p/stat" 2>/dev/null)" = "$s" ]; }
  RM=""; WT=""
  for d in "$AB"/apk.* "$AB"/desktop.*; do [ -e "$d" ] || [ -L "$d" ] || continue; lebt "$d" || RM+="  rm -rf '$d'"$'\n'; done
  WTL="$(git -C "$REPO" worktree list --porcelain)"
  while read -r w; do [ -n "$w" ] || continue; d="$(dirname "$w")"; if [ -d "$w" ] && ! lebt "$d"; then WT+="  git -C '$REPO' worktree remove --force '$w'"$'\n'; fi
    [ -d "$w" ] || WT+="  (verwaister Eintrag $w)"$'\n'; done < <(awk -v ab="$AB/" 'index($0, "worktree " ab) == 1 {print substr($0, 10)}' <<<"$WTL")
  [ -z "$RM$WT" ] || { { echo "FEHLER: Reste eines abgebrochenen Builds unter $AB (entschlüsselte Quellen / Worktree mit verlinktem git-crypt-Schlüssel)."
    echo "  Erst sicherstellen, dass kein Build mehr läuft, dann von Hand entfernen (in dieser Reihenfolge) und neu starten:"; printf '%s%s' "$WT" "$RM"
    echo "  git -C '$REPO' worktree prune"; } >&2; exit 1; }
  mkdir -p "$AB"; ABB="$(mktemp -d "$AB/desktop.XXXXXX")"; echo "$$ $(awk '{print $22}' /proc/$$/stat)" > "$ABB/.lauf"
  aufraeumen() { git -C "$REPO" worktree remove --force "$ABB/repo" >/dev/null 2>&1 || true; rm -rf "$ABB" ${GCT:+"$GCT"}; git -C "$REPO" worktree prune || true; }
  trap aufraeumen EXIT
  # Auschecken ohne Schlüssel und ohne fremden Filter: git-crypt-Dateien als „cat“ (bleiben verschlüsselt, Status sauber), jede andere Filter-Angabe der Konfiguration
  # hat git_konfig_ok oben schon abgewiesen. Danach jede Datei = Blob von HEAD (cat-file, ohne Attribute), Modus passend, keine weitere Datei.
  export GIT_CONFIG_COUNT=3 GIT_CONFIG_KEY_0=filter.git-crypt.smudge GIT_CONFIG_VALUE_0=cat GIT_CONFIG_KEY_1=filter.git-crypt.clean GIT_CONFIG_VALUE_1=cat \
    GIT_CONFIG_KEY_2=diff.git-crypt.textconv GIT_CONFIG_VALUE_2=cat; unset GIT_CONFIG_PARAMETERS
  HC="$(git -C "$REPO" rev-parse --verify HEAD^{commit})"
  git -C "$REPO" worktree add -q --no-checkout --detach "$ABB/repo" "$HC"
  git -C "$ABB/repo" checkout -q --detach "$HC"
  [ -z "$(git -C "$ABB/repo" status --porcelain --ignored --untracked-files=all)" ] || { echo "FEHLER: Abbild nicht sauber ausgecheckt" >&2; exit 1; }
  N=0
  while IFS= read -r -d '' E; do MTO="${E%%$'\t'*}"; P="${E#*$'\t'}"; M="${MTO%% *}"
    case "$MTO" in "100644 blob "*|"100755 blob "*) ;; *) echo "FEHLER: $P im Abbild: nur gewöhnliche Dateien erwartet ($MTO)" >&2; exit 1 ;; esac
    [ -f "$ABB/repo/$P" ] && [ ! -L "$ABB/repo/$P" ] && { { [ "$M" = 100755 ] && [ -x "$ABB/repo/$P" ]; } || { [ "$M" = 100644 ] && [ ! -x "$ABB/repo/$P" ]; }; } \
      && [ "$(git -C "$REPO" cat-file blob "$HC:$P" | sha256sum | cut -d' ' -f1)" = "$(sha256sum < "$ABB/repo/$P" | cut -d' ' -f1)" ] \
      || { echo "FEHLER: $P im Abbild ≠ HEAD (Filter oder Attribute beim Auschecken?)" >&2; exit 1; }
    N=$((N+1))
  done < <(git -C "$ABB/repo" ls-tree -r -z --full-tree "$HC")
  # Ohne Schlüssel ausgecheckt bleibt eine git-crypt-Datei Chiffrat (seit v1.16, Querfund Sachwert-Tresor v3.13 Release-Audit run-13 c-1: build-www.sh war im Tresor verschlüsselt — der Bau brach erst
  # spät mit „Kann die Binärdatei nicht ausführen“ ab). Jede Quelle dieses Builds muss in .gitattributes von git-crypt ausgenommen sein.
  for P in $DESK_SRC; do printf '%s\0' "$P"; done > "$ABB/quellen.z"; (cd "$ABB/repo" && find vendor -type f -print0) >> "$ABB/quellen.z"   # NUL-getrennt: Namen mit Leerzeichen (Tresor run-13 A2-5)
  while IFS= read -r -d '' P; do
    KOPF="$(head -c 10 "$ABB/repo/$P" | od -An -tx1 | tr -d ' \n')"; [ -n "$KOPF" ] || { echo "FEHLER: Quelle $P fehlt oder ist leer" >&2; exit 1; }
    [ "$KOPF" != 00474954435259505400 ] \
      || { echo "FEHLER: $P ist im Commit verschlüsselt (git-crypt), der Desktop-Build braucht Klartext — Ausnahme in .gitattributes ergänzen, git add --renormalize, committen" >&2; exit 1; }
  done < "$ABB/quellen.z"
  [ "$N" -gt 0 ] && [ "$(find "$ABB/repo" -path "$ABB/repo/.git" -prune -o \( -type f -o -type l \) -print | wc -l)" = "$N" ] \
    || { echo "FEHLER: Abbild trägt andere Dateien als die $N versionierten" >&2; exit 1; }
  echo "Abbild von HEAD $(git -C "$ABB/repo" rev-parse --short HEAD) = Blobs von HEAD: $ABB/repo"
  rc=0; NOTES_IM_ABBILD=1 /bin/bash -p "$ABB/repo/desktop/build-desktop.sh" || rc=$?
  [ "$rc" = 0 ] || { echo "FEHLER: Build im Abbild gescheitert (rc=$rc)" >&2; exit "$rc"; }
  # wie bisher der ganze Ordner (auch test-electron/ der Hüllenprobe) — eigener Befehl: links von && griffe set -e nicht (Steuertool R2-1 #5)
  rm -rf build
  [ ! -e build ] || { echo "FEHLER: desktop/build ließ sich nicht leeren" >&2; exit 1; }
  mkdir -p build/release
  B="$(cd "$ABB/repo/desktop/build/release" && ls -1 -- *.flatpak 2>/dev/null || true)"; [ "$(grep -c . <<<"$B" || true)" = 1 ] || { echo "FEHLER: nicht genau ein Bundle im Abbild" >&2; exit 1; }
  cp "$ABB/repo/desktop/build/release/$B" "$ABB/repo/desktop/build/release/SHA256SUMS" build/release/
  cp "$ABB/repo/desktop/build/release/bundle.ok" build/release/bundle.ok   # Prüfdatei zuletzt, nur zu genau diesem Bundle
  [ "$(sha256sum < "build/release/$B" | cut -d' ' -f1)" = "$(head -1 build/release/bundle.ok)" ] || { rm -f build/release/bundle.ok; echo "FEHLER: Kopie aus dem Abbild ≠ bundle.ok" >&2; exit 1; }
  echo "Bundle: desktop/build/release/$B (aus dem Abbild von HEAD)"; cat build/release/SHA256SUMS
  echo "Signieren (Nutzer): gpg --local-user 100F9E25BFAEA807DBC357D750C0D78583BFCB81 --armor --detach-sign desktop/build/release/SHA256SUMS"
  exit 0
fi
# Der ganze innere Lauf steht in main() (Pass v1.25, run-14 C3, wie Tresor v3.12 run-12 c-5 / build-apk.sh / make-release.sh): bash liest ein Skript Befehl für Befehl
# von der Platte — npm ci, node pack.mjs oder der Flathub-Builder (sieht ~/) hätten den Rest an Ort und Stelle umschreiben und die Prüfungen samt bundle.ok-Bedingung
# überspringen können. Die Funktion ist vor dem ersten Schritt vollständig gelesen. NICHT einrücken (EL_VER/EL_SHA liest make-release.sh an Zeilenanfängen).
main() {
if [ "${NOTES_IM_ABBILD:-}" = 1 ]; then   # nur im Abbild, nie im gemeinsamen Arbeitsbaum (eine von Hand gesetzte Variable gäbe sonst eine gültige bundle.ok)
  case "$(pwd -P)/" in "$(realpath -m "$HOME/.cache/alien-notes-abbild")"/*) ;; *) echo "FEHLER: NOTES_IM_ABBILD=1 nur im Abbild unter ~/.cache/alien-notes-abbild/" >&2; exit 1;; esac
fi
# ── ab hier im Abbild (oder Selbstbau ohne Git) ──

EL_VER="44.7.2"
EL_SHA="777b26a64aee3d185acb9f93c04782bb51eae7c2c61c793963ef24374e5a1539"   # electron-v44.7.2-linux-x64.zip (SHASUMS256.txt des Release, gegengeprüft mit checksums.json aus npm electron@44.7.2; v1.14, gleiche Engine wie Alien Pass v1.22 und Sachwert-Tresor v3.11, dort am 15.10.2026 geprüft)
APP_ID="org.alieninvestor.notes"
CACHE="$HOME/.cache/alien-notes-desktop"
ZIP="$CACHE/electron-v$EL_VER-linux-x64.zip"

mkdir -p "$CACHE"
if [ ! -f "$ZIP" ]; then
  # curl -q ohne ~/.curlrc, nur https auch bei Umleitungen (Pass v1.25, run-14 B6 Nebenbefund; unkritisch, der Hash folgt)
  curl -q -fL --proto '=https' --proto-redir '=https' --tlsv1.2 -o "$ZIP.part" "https://github.com/electron/electron/releases/download/v$EL_VER/electron-v$EL_VER-linux-x64.zip"
  mv "$ZIP.part" "$ZIP"
fi
# Gehasht und entpackt wird DIESELBE private Kopie (Pass v1.25, run-14 C4, wie Tresor v3.12 run-12 c-6): bis Pass v1.24 galt der Hash dem Cache-Archiv, entpackt wurde es
# Minuten später (nach npm ci und build-www.sh) erneut vom selben Pfad — ein Tausch dazwischen kam ungeprüft nach /app/main (der diff nach dem Builder vergleicht
# nur zwei Entpackungen derselben Herkunft). Entpackt wird mit /usr/bin/unzip (das Archiv ist per Hash gepinnt; Pass run-14 C1: 72 Einträge ohne Zusatzfelder).
ELTMP="$(mktemp -d)"; trap 'rm -rf "$ELTMP"' EXIT; ELZ="$ELTMP/electron.zip"; cp "$ZIP" "$ELZ"
echo "$EL_SHA  $ELZ" | /usr/bin/sha256sum -c --quiet - || { echo "FEHLER: Hash des Electron-Archivs weicht ab — Build abgebrochen!"; exit 1; }
echo "Electron $EL_VER: Hash OK."

# Prüfsummen der Quellen, aus denen das Bundle entsteht, VOR dem Bau (v1.14, run-12 c-2): make-release.sh vergleicht sie mit dem Tag — ein veraltetes oder
# aus einem anderen Stand gebautes Bundle geht so nicht neben der richtigen APK raus. Pfade relativ zum Projekt; ändert sich etwas während des Baus: Abbruch.
# Liste DESK_SRC und desk_summen oben (seit v1.15 dort; wortgleich `feste_quellen desktop` in release-quellen.sh, dazu ganz vendor/).
DESK_SUMS0="$(desk_summen)" || { echo "FEHLER: Quellenliste unvollständig (DESK_SRC)" >&2; exit 1; }
summe0() { awk -v f="$1" '$2==f{print $1}' <<<"$DESK_SUMS0"; }   # Soll einer Quelle vor dem Bau
# jq ohne ~/.jq, wortgleich release-quellen.sh (Release-Audit v1.15 Runde 3): jq 1.7 liest ~/.jq als Vorspann jedes Programms, dort definierte Funktionen
# überdecken eingebaute (gemessen: „def keys: [];“) — lock_gleich bestünde sonst jede Abweichung. HOME zeigt für jq auf einen Pfad, den nur root anlegen kann.
jq() { HOME=/nonexistent command jq "$@"; }
# lock_gleich wortgleich release-quellen.sh (Steuertool R2-1 #2, ohne nicht installierte optionale Pakete; Pass run-13 Punkt 3/15)
lock_gleich() {
  local d="$1" weg k
  [ -f "$d/node_modules/.package-lock.json" ] && [ -n "$(jq -S '.packages' "$d/package-lock.json" 2>/dev/null)" ] || return 1
  weg="$(jq -r --slurpfile ist "$d/node_modules/.package-lock.json" \
    '.packages|to_entries[]|select(.key!="" and .value.optional==true and ($ist[0].packages[.key]==null))|.key' "$d/package-lock.json")" || return 1
  while read -r k; do [ -z "$k" ] || [ ! -e "$d/$k" ] || return 1; done <<<"$weg"
  [ "$(jq -S --slurpfile ist "$d/node_modules/.package-lock.json" \
       '.packages|del(."")|with_entries(select((.value.optional==true and ($ist[0].packages[.key]==null))|not))' "$d/package-lock.json")" \
    = "$(jq -S '.packages' "$d/node_modules/.package-lock.json")" ]
}
# Build-Werkzeuge (asar, fuses) frisch aus dem Lock — NACH der Summenbildung, dann gegen genau diese Lock geprüft (Steuertool R1 a-A5, R2-1 #2, Pass run-13 R7);
# vorher genügte ein vorhandenes node_modules/@electron/asar
# Wie build-apk.sh (Pass run-13 c-6 / r2d Nachtrag): nichts im Hüllen-Ordner, das npm ci am Lock vorbei lenkt (script-shell, Registry, Entpack-Pfad)
for c in .npmrc .prebuild-installrc npm-shrinkwrap.json; do
  [ ! -e "$c" ] && [ ! -L "$c" ] || { echo "FEHLER: desktop/$c — lenkt npm/prebuild-install am Lock vorbei. Entfernen." >&2; exit 1; }
done
npm ci --ignore-scripts --no-audit --no-fund
lock_gleich . || { echo "FEHLER: node_modules ≠ package-lock.json nach npm ci" >&2; exit 1; }
# Jede Datei, die das Flatpak-Manifest einbindet (path:), muss in der Quellenliste stehen (Steuertool R1 a-A2/b-B2)
while read -r mp; do
  [ "$mp" = ../build/electron ] && continue
  rel="$(realpath -m --relative-to=.. "flatpak/$mp")"
  printf '%s\n' $DESK_SRC | grep -qxF "$rel" || { echo "FEHLER: $rel (Manifest) fehlt in DESK_SRC" >&2; exit 1; }
done < <(sed -n -E 's/^ *(- +)?path: *//p' flatpak/$APP_ID.yml)
# Andere Formen, Quellen einzubinden (paths:, url:, Modul-Dateien), unterstützt die Prüfung nicht — dann lieber abbrechen (Steuertool R2-1 #6)
! grep -qE '^ *(- +)?(paths|url|mirror-urls) *:|^ *(- +)?type: *(archive|git|patch|script|shell|extra-data|svn|bzr|inline)( |$)|^ *- +[^ :]+\.(ya?ml|json) *$' flatpak/$APP_ID.yml \
  || { echo "FEHLER: Manifest bindet Quellen in einer nicht geprüften Form ein (paths/url/Modul-Datei)" >&2; exit 1; }

# Eigener Befehl, nicht links von && — sonst greift set -e nicht und ein Vendor-Fehler würde still übergangen (Audit run-6 #6)
(cd .. && ./build-www.sh) || { echo "FEHLER: build-www.sh fehlgeschlagen — Build abgebrochen!" >&2; exit 1; }
echo "www/ gebaut."
VNAME=$(grep '^VERSION_NAME=' ../VERSION | cut -d= -f2 | tr -d '[:space:]')
DREV=$(grep '^DESKTOP_REV=' ../VERSION | cut -d= -f2 | tr -d '[:space:]')
[[ "$VNAME" =~ ^[0-9]+\.[0-9]+(\.[0-9]+)?$ ]] || { echo "FEHLER: VERSION_NAME fehlt oder ungültig in VERSION" >&2; exit 1; }
[[ "$DREV" =~ ^[1-9][0-9]*$ ]] || { echo "FEHLER: DESKTOP_REV fehlt oder ungültig in VERSION" >&2; exit 1; }
# Reiner Engine-Neubau (nur DESKTOP_REV hoch) bekommt ein -rN im Dateinamen; die App-Version bleibt VERSION_NAME
TAG="$VNAME"; [ "$DREV" = 1 ] || TAG="$VNAME-r$DREV"

rm -rf build   # eigener Befehl: links von && griffe set -e nicht (Steuertool R2-1 #5)
[ ! -e build ] || { echo "FEHLER: desktop/build ließ sich nicht entfernen" >&2; exit 1; }
mkdir -p build/app build/electron
# /usr/bin/unzip nur an diesem per Hash gepinnten Archiv; die APK liest nie unzip (seit v1.16, Querfund #10 aus Ausgaben-Tracker run-3, patch-hardening.mjs)
/usr/bin/unzip -q "$ELZ" -d build/electron
rm -f build/electron/chrome-sandbox build/electron/resources/default_app.asar   # Sandbox kommt im Flatpak über zypak
cp main.js preload.js atomic.js build/app/
cp ../assets/icon-only.png build/app/icon.png   # Fenster-Icon (_NET_WM_ICON) für Taskleiste/Alt+Tab — Electron rendert kein SVG
cp -r ../www build/app/www
# Inhalt = Quellen VOR dem Bau (v1.14 run-12 c2 Hinweis 5; seit v1.15 wie Pass run-13 R5, Steuertool R1 a-A3): jede Kopie gegen DESK_SUMS0 — Hülle, Icon,
# www/ (genau die Dateien, die build-www.sh ausliefert, app.js mit gesetzter APP_VERSION), Dateimenge exakt. Ein paralleler build-www.sh (zweite Session,
# Vorfall 26.09.2026) brächte sonst ein halbes www/ ins Bundle.
for p in main.js:desktop/main.js preload.js:desktop/preload.js atomic.js:desktop/atomic.js icon.png:assets/icon-only.png; do
  [ "$(sha256sum < "build/app/${p%%:*}" | cut -d' ' -f1)" = "$(summe0 "${p#*:}")" ] || { echo "FEHLER: ${p%%:*} im Bundle ≠ ${p#*:} vor dem Bau — neu bauen!" >&2; exit 1; }
done
WWW_FILES="$( { printf '%s\n' index.html app-theme.css icon.svg; awk '{print $2}' <<<"$DESK_SUMS0" | grep -E '^vendor/(fonts|hash-wasm)/|^vendor/eff/eff-wordlist\.js$'; } | LC_ALL=C sort)"
[ "$(cd build/app/www && find . -type f -o -type l | sed 's#^\./##' | LC_ALL=C sort)" = "$(printf '%s\napp.js\n' "$WWW_FILES" | LC_ALL=C sort)" ] \
  || { echo "FEHLER: www/ im Bundle hat andere Dateien als erwartet — neu bauen!" >&2; exit 1; }
while read -r f; do [ "$(sha256sum < "build/app/www/$f" | cut -d' ' -f1)" = "$(summe0 "$f")" ] || { echo "FEHLER: $f im Bundle ≠ Quelle vor dem Bau — neu bauen!" >&2; exit 1; }; done <<<"$WWW_FILES"
[ "$(sha256sum < ../app.js | cut -d' ' -f1)" = "$(summe0 app.js)" ] \
  && cmp -s <(sed -E "s|^const APP_VERSION = '[^']*';|const APP_VERSION = '$VNAME';|" ../app.js) build/app/www/app.js \
  || { echo "FEHLER: app.js im Bundle ≠ Quelle vor dem Bau — neu bauen!" >&2; exit 1; }
printf '{"name":"alien-notes","productName":"Alien Notes","version":"%s","main":"main.js","private":true}\n' "$VNAME" > build/app/package.json
node pack.mjs build/app build/electron

# Genauer Soll-Vergleich statt Sperrliste: jedes zusätzliche Recht (Bus-Policy, org.freedesktop.Flatpak, session-bus, devices=all …)
# bräche das Versprechen „kein Netz, keine Dateien“ genauso (Audit run-6 #5)
WANT=$(printf '[Context]\nshared=ipc;\nsockets=wayland;fallback-x11;\ndevices=dri;')

# Der Builder läuft selbst als Flatpak und sieht nur ~/ — deshalb liegt alles unter desktop/build/ (im Abbild unter ~/.cache)
# Erst bauen, dann die Rechte am gebauten Stand prüfen, erst danach installieren — eine App mit falschen Rechten
# soll gar nicht erst installiert werden (Audit run-7, Härtung)
flatpak run org.flatpak.Builder --force-clean --state-dir=build/.flatpak-builder build/fp flatpak/$APP_ID.yml
# Ab hier (Builder-Ausgabe, Rechte, Installation, Bundle, bundle.ok) nur Systemwerkzeuge (Pass v1.25, run-14 C3, wie Tresor v3.12 run-12 c-5 / build-apk.sh nach Gradle):
# der PATH der Sitzung hat vom Nutzer beschreibbare Ordner vor /usr/bin — eine dort während des Baus abgelegte sha256sum/diff-Attrappe machte die Prüfungen grün.
# Lader- und Laufzeit-Variablen wie build-apk.sh und make-release.sh (Pass v1.25 Runde 1, run-14 d-4): LD_AUDIT lädt wie LD_PRELOAD eine Bibliothek in jedes Werkzeug.
PATH=/usr/bin:/bin; export PATH; hash -r; unset LD_PRELOAD LD_LIBRARY_PATH LD_AUDIT NODE_OPTIONS JAVA_TOOL_OPTIONS JDK_JAVA_OPTIONS _JAVA_OPTIONS
for t in awk cat cut diff find flatpak grep head mkdir sed sha256sum sort xargs jq; do   # find/xargs: desk_summen
  case "$(type -P "$t")" in "/usr/bin/$t"|"/bin/$t") ;; *) echo "FEHLER: Werkzeug $t nicht aus /usr/bin oder /bin — nicht installiert!" >&2; exit 1 ;; esac
  [ "$(type -t "$t")" = "$([ "$t" = jq ] && echo function || echo file)" ] || { echo "FEHLER: $t ist durch eine Funktion/einen Alias überdeckt — nicht installiert!" >&2; exit 1; }
done
# Ausgabe des Builders gegen die Quellen vor dem Bau (v1.15, wie Pass v1.23 / Steuertool R2-2-2): Starter, .desktop, Icon byte-gleich, main/ = geprüftes build/electron
for paar in "bin/alien-notes:desktop/flatpak/alien-notes.sh" "share/applications/$APP_ID.desktop:desktop/flatpak/$APP_ID.desktop" \
            "share/icons/hicolor/scalable/apps/$APP_ID.svg:icon.svg"; do
  [ "$(sha256sum < "build/fp/files/${paar%%:*}" | cut -d' ' -f1)" = "$(summe0 "${paar#*:}")" ] \
    || { echo "FEHLER: ${paar%%:*} im gebauten Stand ≠ ${paar#*:} vor dem Bau — nicht installiert!" >&2; exit 1; }
done
diff -r build/fp/files/main build/electron >/dev/null || { echo "FEHLER: /app/main ≠ build/electron — nicht installiert!" >&2; exit 1; }
# metadata: alles außer [Application], [Build] und der Debug-Erweiterung muss exakt dem Soll entsprechen (Reihenfolge der Sockets wie im metadata)
PRE=$(awk '/^\[/{skip=($0=="[Application]"||$0=="[Build]"||$0 ~ /^\[Extension .*\.Debug\]$/)} !skip' build/fp/metadata | sed '/^$/d')
WANT_META=$(printf '[Context]\nshared=ipc;\nsockets=fallback-x11;wayland;\ndevices=dri;')
if [ "$PRE" != "$WANT_META" ]; then echo "$PRE"; echo "FEHLER: Rechte im gebauten Stand weichen vom Soll ab — nicht installiert!" >&2; exit 1; fi
flatpak run org.flatpak.Builder --user --install --export-only --repo=build/repo --state-dir=build/.flatpak-builder build/fp flatpak/$APP_ID.yml

# Endkontrolle an der installierten App: kein Netz, kein Dateisystem, nur Anzeige + GPU
PERM=$(flatpak info --user --show-permissions "$APP_ID")
echo "$PERM"
if [ "$(echo "$PERM" | sed '/^$/d')" != "$WANT" ]; then echo "FEHLER: Flatpak-Rechte weichen vom Soll ab — abgebrochen!" >&2; exit 1; fi
echo "Endkontrolle OK: kein Netz, kein Dateisystem. Start: flatpak run $APP_ID"

# Release-Datei: Flatpak-Bundle aus demselben Repo wie die geprüfte Installation. --runtime-repo lässt flatpak die Laufzeit
# (org.freedesktop.Platform) beim Nutzer von Flathub nachladen. Signiert wird SHA256SUMS (vom Nutzer, GPG-Release-Schlüssel).
mkdir -p build/release
BUNDLE="alien-notes-$TAG-linux-x86_64.flatpak"
flatpak build-bundle --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo build/repo "build/release/$BUNDLE" "$APP_ID"
(cd build/release && sha256sum "$BUNDLE" > SHA256SUMS)
[ "$(desk_summen)" = "$DESK_SUMS0" ] || { echo "FEHLER: Quellen haben sich während des Baus geändert — neu bauen!" >&2; exit 1; }
lock_gleich . || { echo "FEHLER: node_modules hat sich während des Baus geändert" >&2; exit 1; }
# Prüfdatei (wird NICHT hochgeladen): 1. Zeile Bundle-Hash, 2. Zeile Electron-Pin, danach die Quellen (make-release.sh gleicht sie mit dem Tag ab).
# Nur aus dem Abbild (v1.15, Pass run-13 c-5): ein Selbstbau ohne Git (Archiv) bekommt keine — make-release.sh lädt ohne sie nichts hoch.
if [ "${NOTES_IM_ABBILD:-}" = 1 ]; then
  { sha256sum "build/release/$BUNDLE" | cut -d' ' -f1; echo "electron $EL_VER $EL_SHA"; echo "$DESK_SUMS0"; } > build/release/bundle.ok
else
  echo "Hinweis: Selbstbau ohne Git — keine bundle.ok (kein Release-Build)."
fi
echo "Bundle: desktop/build/release/$BUNDLE"; cat build/release/SHA256SUMS
echo "Signieren (Nutzer): gpg --local-user 100F9E25BFAEA807DBC357D750C0D78583BFCB81 --armor --detach-sign desktop/build/release/SHA256SUMS"
}
main "$@"; exit
