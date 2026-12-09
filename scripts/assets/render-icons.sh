#!/bin/sh
# Run with sh scripts/assets/render-icons.sh (requires librsvg and ImageMagick 7).
set -eu
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp public/logo.svg public/favicon.svg
rsvg-convert -w 1024 -h 1024 public/logo.svg -o "$tmp/master.png"
for side in 192 512; do
  magick "$tmp/master.png" -resize "${side}x${side}" -strip "public/favicon-$side.png"
done
magick "$tmp/master.png" -define icon:auto-resize=48,32,16 public/favicon.ico
# iOS adds its own rounded crop. Maskable icons need all important ink inside
# the platform's central 80%-diameter safe circle, on an opaque background.
magick "$tmp/master.png" -resize 180x180 -background '#292338' -alpha remove -alpha off -strip public/apple-touch-icon.png
magick "$tmp/master.png" -resize 368x368 -gravity center -background '#292338' -extent 512x512 -alpha remove -alpha off -strip public/icon-maskable-512.png
# Keep previously published raster logo URLs usable for existing integrations.
magick "$tmp/master.png" -resize 96x96 -quality 90 -strip public/brand-mark.webp
magick "$tmp/master.png" -resize 96x96 -quality 80 -strip public/brand-mark.avif
