#!/bin/sh
cd "$(dirname "$0")"
echo "Corniche scroll test -> http://localhost:8123  (Ctrl+C to stop)"
python -m http.server 8123
