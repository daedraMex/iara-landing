# syntax=docker/dockerfile:1

# --- Etapa de build ---
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# --- Etapa de producción ---
FROM nginx:1.27-alpine
ENV ROBOTS_TAG="noindex, nofollow"

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
