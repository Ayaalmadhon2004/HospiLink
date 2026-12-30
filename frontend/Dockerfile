# syntax=docker/dockerfile:1
# HospiLink frontend image: Vite build served by nginx.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# VITE_API_URL is baked in at build time and must include the /api suffix,
# e.g. http://localhost:5000/api (the URL the BROWSER uses to reach the API).
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Unprivileged nginx: runs as a non-root user and listens on 8080 (port 80 needs root).
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx.security-headers.conf /etc/nginx/snippets/security-headers.conf
# The CSP must allow the browser to reach the API over HTTP(S) and WebSocket. A same-origin VITE_API_URL (/api) adds nothing.
ARG VITE_API_URL
USER root
RUN origin=$(printf '%s' "$VITE_API_URL" | sed -nE 's#^(https?://[^/]+).*#\1#p') \
 && socket=$(printf '%s' "$origin" | sed -E 's#^http#ws#') \
 && sed -i "s#__API_ORIGINS__#$origin $socket#" /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Validate the config as the runtime user (as root this would leave a root-owned pid file behind).
USER 101
RUN nginx -t
EXPOSE 8080
