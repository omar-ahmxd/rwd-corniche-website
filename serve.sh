#!/bin/sh
cd "$(dirname "$0")"
echo "RWD Corniche -> http://localhost:8123  (Ctrl+C to stop)"
python3 -m http.server 8123
