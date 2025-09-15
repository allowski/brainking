FROM node:alpine3.22
RUN npm install -g pnpm
WORKDIR /app/
COPY server .
EXPOSE 9900
RUN pnpm install