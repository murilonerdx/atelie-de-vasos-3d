FROM node:24-slim AS construcao
WORKDIR /app
COPY package.json package-lock.json ./
COPY aplicativos/servidor/package.json aplicativos/servidor/
COPY aplicativos/web/package.json aplicativos/web/
COPY pacotes/contratos/package.json pacotes/contratos/
COPY pacotes/nucleo/package.json pacotes/nucleo/
RUN npm ci --no-audit --no-fund
COPY aplicativos aplicativos
COPY pacotes pacotes
COPY tsconfig.json ./
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-slim
ENV NODE_ENV=production ENDERECO=0.0.0.0 PORTA=3000 PASTA_DADOS=/dados PASTA_BACKUPS=/backups TZ=America/Sao_Paulo
WORKDIR /app
COPY --from=construcao /app ./
RUN mkdir -p /dados /backups && chown node:node /dados /backups
USER node
EXPOSE 3000
VOLUME ["/dados", "/backups"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/saude').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "aplicativos/servidor/src/index.ts"]
