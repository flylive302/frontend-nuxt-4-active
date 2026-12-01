#!/usr/bin/env bash
set -euo pipefail

echo "Running frontend architecture checks..."

violations=0

check() {
  local message="$1"
  local pattern="$2"
  local target="$3"
  if grep -R -nE "$pattern" "$target" >/tmp/arch_check_frontend.out; then
    echo "FAIL: $message"
    cat /tmp/arch_check_frontend.out
    violations=$((violations + 1))
  fi
}

# observability-audio-quality/12: these patterns used to be `\$fetch\s*\(`, which
# requires `(` immediately after `$fetch` — so a TypeScript generic call like
# `$fetch<RoomsResponse>(...)` slipped through silently. That is exactly how the
# home page's room fetch lived in a SCANNED directory while violating the rule.
# `[<(]` admits both forms. Do not narrow it back to `\(`.
check "Stores must not call API directly" 'useApi\s*[<(]|\$fetch\s*[<(]|useFetch\s*[<(]' app/stores
check "Stores must not trigger toasts" 'useToast\s*\(' app/stores
check "Components must not call API directly" 'useApi\s*[<(]|\$fetch\s*[<(]|useFetch\s*[<(]' app/components
check "Pages must not call API directly" 'useApi\s*[<(]|\$fetch\s*[<(]|useFetch\s*[<(]' app/pages
check "Components must not emit sockets directly" 'socket\s*\.\s*emit\s*\(' app/components
check "Pages must not emit sockets directly" 'socket\s*\.\s*emit\s*\(' app/pages

# observability-audio-quality/12: `app/composables` is the layer that SHOULD call
# `useApi()`, so it cannot be added to the blanket checks above. What it must not
# do is reach an `/api/` path with a bare `$fetch`, which silently drops the auth,
# correlation and device headers `useApi`'s `onRequest` injects.
#
# Deliberate exceptions opt out with an `arch-allow-bare-fetch:` marker plus a
# reason (the same-origin Nitro BFF routes are shared-CACHED, so a per-user
# correlation header on them would be meaningless at best and cross-user at
# worst). The marker is file-scoped and greppable on purpose — an undocumented
# bypass should fail, a documented one should be findable.
#
# ⚠️ Two known limitations, both deliberate trade-offs of a grep-based check:
#   1. The marker exempts the WHOLE FILE, so a second, undocumented bypass added
#      to an already-marked file will not be caught. Keep marked files small.
#   2. It cannot tell code from prose — a doc comment quoting the pattern trips
#      it. Describe the old call, do not reproduce its syntax.
check_bare_api_fetch() {
  local target="$1"
  local hits
  hits=$(grep -R -nE '\$fetch\s*[<(][^)]*/api/' "$target" 2>/dev/null | while IFS= read -r line; do
    file="${line%%:*}"
    grep -q 'arch-allow-bare-fetch' "$file" || printf '%s\n' "$line"
  done)
  if [[ -n "$hits" ]]; then
    echo "FAIL: Bare \$fetch to an /api/ path bypasses useApi (auth + correlation headers are lost)"
    printf '%s\n' "$hits"
    echo "      If deliberate, add an 'arch-allow-bare-fetch: <reason>' comment to the file."
    violations=$((violations + 1))
  fi
}

check_bare_api_fetch app

# boot-and-asset-delivery/02: bundled pictures (`/images/ui/…`, `/logos/…` — any root-relative
# path) load from disk. The asset downloader stores into Cache Storage, which `<img>` never
# reads, so a manifest entry for a bundled file is a pure extra download. Two ways one sneaks
# in: a literal root-relative `url:`, or an `ASSETS.X` whose value in constants/assets.ts is one.
check_manifest_bundle_paths() {
  local manifest=app/constants/assetManifest.ts
  local hits name
  hits=$(grep -nE "url:[[:space:]]*['\"\`]/" "$manifest" || true)
  for name in $(grep -oE "^[[:space:]]+[A-Z0-9_]+:[[:space:]]*['\"\`]/" app/constants/assets.ts | grep -oE '[A-Z0-9_]+' || true); do
    hits+=$'\n'$(grep -nE "ASSETS\.${name}\b" "$manifest" || true)
  done
  hits=$(printf '%s\n' "$hits" | sed '/^$/d')
  if [[ -n "$hits" ]]; then
    echo "FAIL: Asset manifest must not list bundled (root-relative) files — they load from disk"
    printf '%s\n' "$hits"
    violations=$((violations + 1))
  fi
}

check_manifest_bundle_paths

# boot-and-asset-delivery/05: catalog pictures (gift thumbnails, prop images, badge images,
# VIP cards) are never rendered from the raw URL — raw gift thumbnails were ~160 KB each.
# Route them through `~/utils/imagekit` at the slot's CSS px × 2.5. A helper call breaks the
# plain member chain these patterns match, so wrapped bindings pass.
#
# Deliberate exceptions opt out with a file-scoped `arch-allow-raw-catalog-picture:` marker
# plus a reason (e.g. the child component applies the transform itself).
#
# ⚠️ Known limitation: only a DIRECT field read at the sink is caught. A value renamed on the
# way (`:src="resolved.thumbnailUrl"`) passes silently — review those by hand.
check_raw_catalog_pictures() {
  local target="$1"
  local hits
  hits=$(grep -R -nE \
    -e ':(src|poster|thumbnail-src|image-url)="[A-Za-z_$][A-Za-z0-9_$.?!]*\.(thumbnail_url|image_url|icon_url)' \
    -e '\b(src|poster):[[:space:]]*[A-Za-z_$][A-Za-z0-9_$.?!]*\.(thumbnail_url|image_url|icon_url)\b' \
    "$target" 2>/dev/null | while IFS= read -r line; do
    file="${line%%:*}"
    grep -q 'arch-allow-raw-catalog-picture' "$file" || printf '%s\n' "$line"
  done)
  if [[ -n "$hits" ]]; then
    echo "FAIL: Catalog picture rendered from its raw URL — wrap it in a ~/utils/imagekit helper at slot size"
    printf '%s\n' "$hits"
    echo "      If deliberate, add an 'arch-allow-raw-catalog-picture: <reason>' comment to the file."
    violations=$((violations + 1))
  fi
}

check_raw_catalog_pictures app

# ADR 0048 / cost-and-speed-tuning/15: Nuxt's `useCookie()` called outside an effect scope
# (a store action, a fetch hook, a timer, a socket handler) installs a cookieStore "change"
# listener that is never torn down — one leaked listener per call, for the life of the page.
# `piniaPluginPersistedstate.cookies()` does the same on every store write. Neither is allowed
# anywhere under `app/`. Alternatives: `services/browserCookies.ts` (`readCookie` /
# `writeCookie`: plain, listener-free `document.cookie` access) and
# `services/seededLocalStorage.ts` (localStorage persistence that adopts a legacy cookie once).
#
# Comment lines (`//`, `*`, `/*`) are skipped on purpose — the ADR's own explanations name
# these APIs. ⚠️ Known limitation: a trailing comment after code, or a `*` line inside a
# template literal, is judged by its line start only.
check_no_use_cookie() {
  local target="$1"
  local hits
  hits=$(grep -R -nE 'useCookie\s*[<(]|piniaPluginPersistedstate\.cookies\s*\(' "$target" 2>/dev/null \
    | grep -vE '^[^:]+:[0-9]+:[[:space:]]*(//|\*|/\*)' || true)
  if [[ -n "$hits" ]]; then
    echo "FAIL: useCookie()/persistedstate cookies() leak a cookieStore listener per call outside an effect scope (ADR 0048) — use services/browserCookies.ts or services/seededLocalStorage.ts"
    printf '%s\n' "$hits"
    violations=$((violations + 1))
  fi
}

check_no_use_cookie app

# Comment rule: no banners/dividers, no ticket/epic/bug-id/date tags — `git blame` links a line
# to its change. ADR refs (`ADR 0038`, `ADR-0038`) are fine. Only comment text is read
# (`//`, `/* */`, `<!-- -->`, multi-line too) in app/**/*.ts and app/**/*.vue.
# Kept-on-purpose lines live in scripts/comment-check-exempt.txt as `path|exact substring of
# the line`, never by line number. An entry that no longer matches only warns, so removing a
# kept tag later never turns the check red.
#
# ⚠️ Known limitations of a regex check:
#   - `some-words NN` (two digits after a space) reads as an epic ticket, so a hyphenated
#     word before a bare number (`long-press 50 ms`) trips it. Rephrase or exempt.
#   - The `/NN` form skips Tailwind colour prefixes (`bg-`, `to-`, …) — an epic named
#     like one would slip through.
#   - `//` or `/*` inside a string only counts after whitespace or punctuation, so URLs and
#     `image/*` are safe; a `<!--` inside a TS string is read as a comment.
read -r -d '' COMMENT_SCAN <<'PERL' || true
use strict; use warnings; use File::Find;
my ($root, $exempt_file) = @ARGV;
my (%exempt, %used);
if (open my $ef, '<', $exempt_file) {
  while (<$ef>) { s/\r?\n\z//; next if /^\s*(#|$)/; my ($p, $s) = split /\|/, $_, 2;
    push @{ $exempt{$p} }, $s if defined $s && length $s }
}
my @files; find(sub { push @files, $File::Find::name if -f && /\.(ts|vue)\z/ }, $root);
# 4+ `=` at one end only: a wrapped `=== false` line is not a banner; `=== X ===` (both ends) is.
my $deco = qr/={4,}|-{3,}|[─═━]{2,}/;
my $tw = qr/(?:bg|text|from|via|to|border|ring|fill|stroke|shadow|outline|divide|decoration|placeholder|accent|caret)/;
my $std = qr/(?:ISO|UTF|SHA|AES|RFC|HTTP|TLS|ECMA|ES|IEEE|CRC|MD|HMAC|PBKDF|WCAG)/;
sub banner { my $t = shift; $t =~ s{^\s*(?:\*\s+|/+\s*)?}{}; $t =~ s/\s+\z//;
  $t =~ /^[=\-─═━~#_*]{3,}\z/ || $t =~ /^(?:$deco)\s*\S/ || $t =~ /\S\s*(?:$deco)\z/
    || $t =~ /^={3,}\s*\S.*\S\s*={3,}\z/ }
sub tagged { my $t = shift; $t =~ s/\bADR[- ]\d{4}\b//g;
  while ($t =~ m{(?<![\w-])([a-z][a-z0-9]+)(?:-[a-z][a-z0-9]+)+([/ ])\d{2}(?![\d%a-z]|\.\d)}g) {
    return 1 unless $2 eq '/' && $1 =~ /^$tw\z/ }
  return $t =~ /\btickets?\s+#?\d/i
      || $t =~ /(?<![\w-])(?!$std-)[A-Z][A-Z0-9]+(?:-[A-Z][A-Z0-9]*)*-\d[0-9A-Z]*\b/
      || $t =~ /(?<!\d)20\d\d-(?:0[1-9]|1[0-2])(?!\d)/ }
for my $f (sort @files) {
  open my $fh, '<', $f or die "$f: $!";
  my $end = '';
  while (my $line = <$fh>) {
    $line =~ s/\r?\n\z//; my ($rest, @c) = ($line);
    while (length $rest) {
      if ($end) { my $i = index $rest, $end;
        if ($i < 0) { push @c, $rest; last }
        push @c, substr $rest, 0, $i; $rest = substr $rest, $i + length $end; $end = ''; next }
      last unless $rest =~ m{(?:^|(?<=[\s;,(){}\[\]=>]))(//|/\*)|(<!--)};
      my $tok = $1 // $2; my $after = substr $rest, $+[0];
      if ($tok eq '//') { push @c, $after; last }
      $end = $tok eq '/*' ? '*/' : '-->'; $rest = $after;
    }
    my ($b, $t) = (0, 0);
    for (@c) { $b ||= banner($_); $t ||= tagged($_) }
    next unless $b || $t;
    my @hit = grep { index($line, $_) >= 0 } @{ $exempt{$f} || [] };
    if (@hit) { $used{"$f|$_"} = 1 for @hit; next }
    (my $shown = $line) =~ s/^\s+//;
    print "B $f:$.: $shown\n" if $b;
    print "T $f:$.: $shown\n" if $t;
  }
  close $fh;
}
for my $p (sort keys %exempt) { for (@{ $exempt{$p} }) { print "S $p|$_\n" unless $used{"$p|$_"} } }
PERL

check_comment_hygiene() {
  local target="$1"
  local exempt=scripts/comment-check-exempt.txt
  local out banners tags stale
  out=$(perl -CSD -Mutf8 -e "$COMMENT_SCAN" "$target" "$exempt")
  banners=$(printf '%s\n' "$out" | sed -n 's/^B //p')
  tags=$(printf '%s\n' "$out" | sed -n 's/^T //p')
  stale=$(printf '%s\n' "$out" | sed -n 's/^S //p')
  if [[ -n "$banners" ]]; then
    echo "FAIL: Banner/divider comment — no banners or section labels; keep a real why, drop the decoration"
    printf '%s\n' "$banners"
    violations=$((violations + 1))
  fi
  if [[ -n "$tags" ]]; then
    echo "FAIL: Ticket/epic/bug-id/date tag in a comment — remove the tag, keep the why; git blame links a line to its change (ADR refs are fine)"
    printf '%s\n' "$tags"
    violations=$((violations + 1))
  fi
  if [[ -n "$banners$tags" ]]; then
    echo "      If one must stay, add '<path>|<exact substring of the line>' under a '# reason' line in $exempt."
  fi
  if [[ -n "$stale" ]]; then
    echo "WARN: exempt entries that match no comment any more (safe to delete from $exempt):"
    printf '%s\n' "$stale"
  fi
}

check_comment_hygiene app

if [[ $violations -gt 0 ]]; then
  echo "Frontend architecture checks failed with $violations violation group(s)."
  exit 1
fi

echo "Frontend architecture checks passed."
