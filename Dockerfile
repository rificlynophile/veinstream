FROM node:22-bookworm-slim
WORKDIR /srv
COPY package*.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_URL=postgresql://localhost/build npm run build && chown -R node:node /srv/.next
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["npm","run","start"]
