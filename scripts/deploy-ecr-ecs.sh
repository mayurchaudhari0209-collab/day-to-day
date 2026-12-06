#!/usr/bin/env bash
# LifeFlow — build, push to ECR, deploy to ECS. Run from the project root.
# Usage:  AWS_REGION=ap-south-1 AWS_ACCOUNT_ID=123456789012 ./scripts/deploy-ecr-ecs.sh
set -euo pipefail
AWS_REGION="${AWS_REGION:-ap-south-1}"
AWS_ACCOUNT_ID="${AWS_ACCOUNT_ID:?Set AWS_ACCOUNT_ID}"
ECR_REPO="${ECR_REPO:-lifeflow-todo}"
ECS_CLUSTER="${ECS_CLUSTER:-lifeflow-cluster}"
ECS_SERVICE="${ECS_SERVICE:-lifeflow-service}"
IMAGE="$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO"

echo "→ Testing…"; npm ci; npm test
echo "→ Building $IMAGE:latest"; docker build -t "$IMAGE:latest" .
echo "→ Logging in to ECR…"
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$IMAGE"
echo "→ Pushing…"; docker push "$IMAGE:latest"
echo "→ Deploying to ECS…"
aws ecs update-service --cluster "$ECS_CLUSTER" --service "$ECS_SERVICE" --force-new-deployment --region "$AWS_REGION"
aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE" --region "$AWS_REGION"
echo "✅ Deployed. Get the URL with: terraform -chdir=terraform output app_url"
