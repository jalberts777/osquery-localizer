#!/bin/bash
set -e

OSQUERY_VERSION="5.13.1"
PKG_URL="https://pkg.osquery.io/darwin/osquery-${OSQUERY_VERSION}.pkg"
PKG_FILE="/tmp/osquery-${OSQUERY_VERSION}.pkg"

echo "==> Downloading osquery ${OSQUERY_VERSION}..."
curl -L "$PKG_URL" -o "$PKG_FILE"

echo "==> Installing osquery (requires sudo)..."
sudo installer -pkg "$PKG_FILE" -target /

echo "==> Cleaning up..."
rm -f "$PKG_FILE"

echo "==> osquery installed successfully!"
osqueryi --version
