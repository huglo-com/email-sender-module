#!/bin/sh
set -eu

overlay=${1:-}
if [ "$overlay" != "staging" ] && [ "$overlay" != "production" ]; then
  echo "usage: scripts/k8s-deploy.sh staging|production" >&2
  exit 1
fi

root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$root"

IMAGE="ghcr.io/huglo-com/email-sender:$(git rev-parse --short HEAD)"

docker build -f Dockerfile -t "$IMAGE" .
docker push "$IMAGE"
# apply restores the manifest image (:latest). Pin the pushed tag afterwards.
kubectl apply -k "k8s/overlays/$overlay"
kubectl -n "$overlay" set image deployment/email-sender email-sender="$IMAGE"
kubectl -n "$overlay" rollout status deployment/email-sender --timeout=5m
