# Stage 1: Build the React (Vite) frontend
FROM node:22-alpine AS client-builder
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Stage 2: Run the Express API and serve the built SPA
FROM node:22-alpine
WORKDIR /app/server

ENV NODE_ENV=production
ENV PORT=5000

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/ ./
COPY --from=client-builder /app/client/dist ./public

RUN chown -R node:node /app
USER node

EXPOSE 5000
CMD ["node", "src/server.js"]
