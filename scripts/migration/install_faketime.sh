#!/usr/bin/env bash
# Installs libfaketime for the design renders (app/build.gradle.kts preloads /usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1).
# 10 Dec 2026: on the ubuntu-26.04 runner image 20261207 "apt-get install libfaketime" answered "Unable to locate package"
# (image 20261129 installed it), and the Parity Gate's diff job failed before it could re-render anything. So:
#   1. the package from the runner's lists (a failing extra source such as packages.microsoft.com only warns);
#   2. the same package after enabling Ubuntu's universe component;
#   3. the upstream release built from source (github.com/wolfcw/libfaketime, the version Ubuntu packages), copied to the same path.
#      Built with -Wno-error (appended after the Makefile's -Werror through FAKETIME_COMPILE_CFLAGS): on the image where the package
#      is missing, the newer glibc makes strchr() keep `const`, and v0.9.10's -Werror turned that warning into a failed shard
#      (Parity Gate 48519806867, shard 1). The library itself is unchanged.
set -u
LIB=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1

have() { [ -f "$LIB" ]; }

(sudo apt-get update -qq || echo "::warning::apt-get update reported a failing source; installing from the lists that updated")
sudo apt-get install -y -qq libfaketime || true

if ! have; then
  echo "::warning::libfaketime not in the runner's apt lists; enabling universe and retrying"
  (sudo add-apt-repository -y universe && sudo apt-get update -qq) || true
  sudo apt-get install -y -qq libfaketime || true
fi

if ! have; then
  echo "::warning::libfaketime package unavailable; building v0.9.10 from source"
  tmp=$(mktemp -d)
  git clone -q --depth 1 --branch v0.9.10 https://github.com/wolfcw/libfaketime.git "$tmp/src" \
    && make -s -C "$tmp/src/src" FAKETIME_COMPILE_CFLAGS="-Wno-error" libfaketime.so.1 \
    && sudo install -D -m 0644 "$tmp/src/src/libfaketime.so.1" "$LIB" || true
fi

if have; then
  ls "$LIB"
else
  echo "::error::libfaketime could not be installed; renders would run at the real date and drift from the golden"
  exit 1
fi
