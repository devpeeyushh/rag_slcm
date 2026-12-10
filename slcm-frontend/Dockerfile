FROM node:22-alpine AS build
WORKDIR /app
COPY slcm-frontend/package.json slcm-frontend/package-lock.json ./
RUN npm ci
COPY slcm-frontend/ ./
ENV VITE_API_MODE=remote VITE_API_BASE_URL=
RUN npm run build

FROM nginx:1.27-alpine
COPY slcm-frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
