# The website
FROM node:24-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 BACK_END=http://api:8000
COPY step6_front_end/package.json step6_front_end/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY step6_front_end .
RUN npm run build && chown -R node .next
USER node
CMD ["npx", "next", "start", "-H", "0.0.0.0"]
