#!/bin/sh
set -eu

TARGET="/usr/share/nginx/html/firebase.js"
TEMPLATE="/usr/share/nginx/html/firebase.js.tpl"

if [ -f "$TEMPLATE" ]; then
    cp "$TEMPLATE" "$TARGET"
    if [ -n "${FIREBASE_API_KEY:-}" ]; then
        ESCAPED_KEY=$(printf '%s' "$FIREBASE_API_KEY" | sed -e 's/[\/&\\]/\\&/g')
        sed -i "s/ENV_FIREBASE_API_KEY/$ESCAPED_KEY/g" "$TARGET"
    fi
fi

exec nginx -g "daemon off;"
