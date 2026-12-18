FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS frontend-build

WORKDIR /src/front

RUN corepack enable \
    && corepack prepare pnpm@10.33.4 --activate

COPY front/package.json front/pnpm-lock.yaml front/.npmrc ./
RUN pnpm install --frozen-lockfile

COPY front/ ./
RUN pnpm run build

FROM --platform=$BUILDPLATFORM golang:1.26-alpine AS backend-build

WORKDIR /src/backend

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ ./
RUN rm -rf ./static/public \
    && mkdir -p ./static/public
COPY --from=frontend-build /src/front/dist/ ./static/public/

ARG TARGETOS
ARG TARGETARCH

RUN CGO_ENABLED=0 \
    GOOS=$TARGETOS \
    GOARCH=$TARGETARCH \
    go build -trimpath -buildvcs=false -o /out/octoback .

FROM alpine:3.23 AS release

WORKDIR /app

ENV APP_MODE=prod

RUN apk add --no-cache ca-certificates dumb-init openssh-client \
    && addgroup -S -g 10001 octoback \
    && adduser -S -D -H -u 10001 -G octoback octoback \
    && mkdir -p /app/data /app/logs \
    && chown -R 10001:10001 /app

COPY --from=backend-build --chown=10001:10001 /src/backend/etc/ ./etc/
COPY --from=backend-build --chown=10001:10001 /out/octoback ./octoback

USER 10001:10001

EXPOSE 13000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:13000/ || exit 1

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["/app/octoback", "-port", ":13000"]
