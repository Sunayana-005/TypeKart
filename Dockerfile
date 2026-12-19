FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js roomManager.js wordGenerator.js ./
COPY public ./public

ENV NODE_ENV=production
ENV PORT=3080

EXPOSE 3080

CMD ["node", "server.js"]
