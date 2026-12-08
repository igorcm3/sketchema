# Sketchema web: the cloud API and the web app in one binary.
#   docker build -t sketchema .
#   docker run -p 8080:8080 -v sketchema-data:/data sketchema

FROM node:24-alpine AS web
WORKDIR /src
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY frontend/package.json frontend/
COPY packages/core/package.json packages/core/
RUN pnpm install --frozen-lockfile
COPY packages packages
COPY frontend frontend
RUN pnpm --dir frontend build

FROM golang:1.26-alpine AS server
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=web /src/frontend/dist frontend/dist
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o /sketchema-server ./cmd/sketchema-server && mkdir /data

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=server /sketchema-server /sketchema-server
# Owned by the nonroot user so a fresh volume is writable.
COPY --from=server --chown=65532:65532 /data /data
ENV SKETCHEMA_ADDR=:8080 SKETCHEMA_DB=/data/sketchema.db
VOLUME /data
EXPOSE 8080
ENTRYPOINT ["/sketchema-server"]
