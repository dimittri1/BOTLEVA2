FROM node:22-alpine AS build

WORKDIR /app

ARG VITE_API_BASE_URL=/api
ARG VITE_PUBLIC_APP_URL=

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_PUBLIC_APP_URL=$VITE_PUBLIC_APP_URL

COPY package*.json ./
RUN npm ci

COPY index.html postcss.config.js tailwind.config.ts tsconfig.app.json tsconfig.json tsconfig.node.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY server ./server
RUN npm run build

FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

RUN apk add --no-cache postgresql-client

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
COPY --from=build /app/server ./server
COPY ["Banco de dados", "./Banco de dados"]
COPY docker/render-entrypoint.sh ./docker/render-entrypoint.sh

RUN mkdir -p /app/data/storage /app/data/uploads
RUN chmod +x /app/docker/render-entrypoint.sh

EXPOSE 3000

ENTRYPOINT ["/app/docker/render-entrypoint.sh"]
CMD ["node", "server/index.js"]
