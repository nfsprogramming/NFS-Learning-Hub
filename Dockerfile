# Stage 1: Prepare static bundle and verify JS syntax
FROM node:22.12.0-alpine3.20 AS builder
WORKDIR /app
COPY . .
RUN node --check auth.js && node --check firebase.js

# Stage 2: Hardened non-root Nginx production server
FROM nginx:1.27.3-alpine

# Copy static site from builder
COPY --from=builder /app /usr/share/nginx/html
RUN cp /usr/share/nginx/html/firebase.js /usr/share/nginx/html/firebase.js.tpl \
    && rm -rf /usr/share/nginx/html/docker \
    && rm -f /usr/share/nginx/html/Dockerfile \
          /usr/share/nginx/html/docker-compose.yml \
          /usr/share/nginx/html/.dockerignore \
          /usr/share/nginx/html/.env.example \
          /usr/share/nginx/html/run_hub.py \
          /usr/share/nginx/html/generate_metadata.py

# Install Nginx site config and runtime entrypoint
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh \
    && sed -i 's/\r$//' /entrypoint.sh \
    && sed -i 's|/var/run/nginx.pid|/tmp/nginx.pid|' /etc/nginx/nginx.conf \
    && sed -i '/^user /d' /etc/nginx/nginx.conf \
    && chown -R nginx:nginx /usr/share/nginx/html /var/cache/nginx /var/log/nginx /etc/nginx/conf.d

USER nginx
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null 2>&1 || exit 1

ENTRYPOINT ["/entrypoint.sh"]
