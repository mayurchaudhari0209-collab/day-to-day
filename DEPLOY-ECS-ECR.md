# Deploy LifeFlow to AWS ECS + ECR — step by step

You need: an AWS account, AWS CLI v2 configured (`aws configure`), Docker, Terraform ≥ 1.5.
Default region in this guide: **ap-south-1 (Mumbai)** — change it everywhere if you use another region.

## 1. Create the infrastructure with Terraform

```bash
cd terraform
terraform init
terraform apply
# type: yes
```

This creates:
- **ECR** repository `lifeflow-todo`
- **ECS Fargate** cluster `lifeflow-cluster`, service `lifeflow-service`, task (256 CPU / 512 MB)
- **Application Load Balancer** with a target group health-checking `GET /health`
- IAM execution role + CloudWatch log group `/ecs/lifeflow-todo`

Note the outputs:

```bash
terraform output app_url            # e.g. http://lifeflow-todo-alb-123456789.ap-south-1.elb.amazonaws.com
terraform output ecr_repository_url # e.g. 123456789012.dkr.ecr.ap-south-1.amazonaws.com/lifeflow-todo
```

## 2. Build the Docker image and push it to ECR

```bash
cd ..   # back to the project root

export AWS_REGION=ap-south-1
export AWS_ACCOUNT_ID=123456789012   # <-- your real account ID
export ECR_REPO=lifeflow-todo

aws ecr get-login-password --region $AWS_REGION \
  | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

docker build -t $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:latest .
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:latest
```

Or run the script that does all of this + the deploy:

```bash
AWS_REGION=ap-south-1 AWS_ACCOUNT_ID=123456789012 ./scripts/deploy-ecr-ecs.sh
```

## 3. Deploy / redeploy the ECS service

```bash
aws ecs update-service \
  --cluster lifeflow-cluster \
  --service lifeflow-service \
  --force-new-deployment \
  --region ap-south-1

aws ecs wait services-stable \
  --cluster lifeflow-cluster \
  --services lifeflow-service \
  --region ap-south-1
```

## 4. Open the live app

```
http://<alb-dns-name>/todo
```

Example: `http://lifeflow-todo-alb-123456789.ap-south-1.elb.amazonaws.com/todo`

Check the health endpoint first if it does not load: `http://<alb-dns-name>/health`
should return `{"status":"ok",...}`.

## 5. Every code change after that

```bash
docker build -t <ecr-url>:latest .
docker push <ecr-url>:latest
aws ecs update-service --cluster lifeflow-cluster --service lifeflow-service --force-new-deployment --region ap-south-1
```

Or push to `main` and let **GitHub Actions** (`.github/workflows/deploy-ecr-ecs.yml`)
or **Jenkins** (`Jenkinsfile`) do it for you. Set these secrets / env vars first:
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_ACCOUNT_ID`,
`ECR_REPO`, `ECS_CLUSTER`, `ECS_SERVICE`.

## 6. Clean up (so you stop paying)

```bash
aws ecs update-service --cluster lifeflow-cluster --service lifeflow-service --desired-count 0 --region ap-south-1
cd terraform && terraform destroy
```

## Troubleshooting

| Problem | Fix |
|---|---|
| ALB returns 502 / 503 | Task is still starting, or `/health` is failing. Check ECS console → service → tasks, and CloudWatch `/ecs/lifeflow-todo`. |
| `CannotPullContainerError` | Image tag / ECR URL is wrong, or the execution role cannot reach ECR. Push `:latest` again and check the task definition image. |
| Tasks show empty after redeploy | Expected — tasks live in `data/tasks.json` inside the container. For persistence, mount EFS or move to DynamoDB. |
| `terraform apply` fails on the ALB name | ALB names must be ≤ 32 chars. Shorten `app_name` in `terraform/variables.tf`. |
