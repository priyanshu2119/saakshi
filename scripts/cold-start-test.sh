#!/usr/bin/env bash
# SAAKSHI cold-start test
# Verifies AT-01: docker compose up --build with no .env shows the main screen

set -euo pipefail

echo "=== SAAKSHI Cold Start Test ==="
echo ""

# Preflight: if docker is not reachable without sudo, say so plainly instead of
# failing three steps later with a socket error that looks like a code problem.
if ! docker info > /dev/null 2>&1; then
  echo "Docker is not reachable as this user."
  echo ""
  echo "Either start the daemon (systemctl start docker), add yourself to the"
  echo "docker group and re-log in, or run this script with sudo:"
  echo ""
  echo "    sudo bash scripts/cold-start-test.sh"
  echo ""
  exit 1
fi

# Step 1: Tear down any existing containers and volumes
echo "[1/6] Tearing down existing containers..."
docker compose down -v --remove-orphans 2>/dev/null || true

# Step 2: Build the image
echo "[2/6] Building Docker image..."
docker compose build

# Step 3: Start the container in detached mode
echo "[3/6] Starting container..."
docker compose up -d

# Step 4: Wait for /healthz to respond (max 60 seconds)
echo "[4/6] Waiting for /healthz (max 60s)..."
MAX_WAIT=60
WAITED=0
while [ $WAITED -lt $MAX_WAIT ]; do
  if curl -sf http://localhost:3000/healthz > /dev/null 2>&1; then
    echo "  ✓ /healthz responded after ${WAITED}s"
    break
  fi
  sleep 2
  WAITED=$((WAITED + 2))
done

if [ $WAITED -ge $MAX_WAIT ]; then
  echo "  ✗ /healthz did not respond within ${MAX_WAIT}s"
  docker compose logs
  docker compose down -v
  exit 1
fi

# Step 5: Check that / returns the SAAKSHI main screen
echo "[5/6] Checking main screen..."
if curl -sf http://localhost:3000/ | grep -q "SAAKSHI"; then
  echo "  ✓ Main screen contains 'SAAKSHI'"
else
  echo "  ✗ Main screen does not contain 'SAAKSHI'"
  docker compose logs
  docker compose down -v
  exit 1
fi

# Step 6: Check that /verify/ loads
echo "[6/6] Checking verify page..."
if curl -sf http://localhost:3000/verify/ | grep -q "Verify"; then
  echo "  ✓ Verify page loads"
else
  echo "  ✗ Verify page does not load"
  docker compose logs
  docker compose down -v
  exit 1
fi

# Success
echo ""
echo "=== Cold Start Test PASSED ==="
echo ""

# Show image size
IMAGE_ID=$(docker compose images -q app 2>/dev/null | head -n1)
if [ -n "$IMAGE_ID" ]; then
  IMAGE_SIZE=$(docker image inspect "$IMAGE_ID" --format='{{.Size}}' 2>/dev/null || echo "unknown")
  echo "Image size: $(numfmt --to=iec-i --suffix=B "$IMAGE_SIZE" 2>/dev/null || echo "${IMAGE_SIZE} bytes")"
fi

# Tear down
echo ""
echo "Tearing down..."
docker compose down -v

echo "Done."
