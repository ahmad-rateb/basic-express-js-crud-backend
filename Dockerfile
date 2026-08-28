FROM node:24-slim AS base

WORKDIR /app

COPY package*.json .

RUN npm install

COPY src/ .

ARG APP_PORT

ENV APP_PORT=${APP_PORT:-3000}

EXPOSE ${APP_PORT}

CMD ["npm", "start"]