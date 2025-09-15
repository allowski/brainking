FROM node:alpine3.22
RUN npm install -g pnpm
WORKDIR /app/
COPY server .
RUN pnpm install