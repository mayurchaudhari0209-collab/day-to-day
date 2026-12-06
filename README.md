# 🌿 LifeFlow — Daily Life To-Do App

A cool, colourful to-do app for **all of day-to-day life** — not just work.

Based on the reference repo
[`Cloud-Messenger/node-todo-cicd`](https://github.com/Cloud-Messenger/node-todo-cicd.git)
(a plain Node.js + Express + EJS list on port 8000), rebuilt with real daily-life features
and ready to host on **AWS ECS with ECR**.

## What it does

- **8 life categories:** 💼 Work, 🌿 Personal, 🏠 Home, 💪 Health, 📚 Learning, 🛒 Shopping, 💰 Money, 👨‍👩‍👧 Family
- **Priority:** 🔴 High / 🟡 Medium / 🟢 Low, plus due dates and notes
- **Dashboard:** total / done / pending / due today / overdue, with a % progress bar
- **Filters & search:** All / Today / Pending / Overdue / Done, by category, free-text search
- **Add, edit, tick off, delete** — tasks are saved to `data/tasks.json`, so they survive a restart
- **Seeded with a real day:** workout, AWS EKS/ECR revision, 1 job application, groceries, family time, water + sleep
- **API:** `GET /api/tasks`, `POST /api/tasks`, `PUT /api/tasks/:id`, `DELETE /api/tasks/:id`
- **Health check:** `GET /health` — used by Docker, ECS and the ALB

The original routes are kept, so it behaves like the reference app:
`GET /todo` · `POST /todo/add/` · `GET /todo/delete/:id` · `GET /todo/:id` · `PUT /todo/edit/:id`

## Run it locally (2 minutes)

```bash
npm install
npm start
# open http://localhost:8000/todo
```

Test it:

```bash
npm test
```

## Run it with Docker

```bash
docker compose up --build
# open http://localhost:8000/todo
```

## Host it on AWS ECS + ECR

Full step-by-step guide: **[DEPLOY-ECS-ECR.md](DEPLOY-ECS-ECR.md)**

Short version:

```bash
# 1. Create the infra (ECR repo, ECS Fargate cluster + service, ALB)
cd terraform && terraform init && terraform apply

# 2. Build, push and deploy (edit AWS_ACCOUNT_ID first)
cd ..
AWS_REGION=ap-south-1 AWS_ACCOUNT_ID=123456789012 ./scripts/deploy-ecr-ecs.sh

# 3. Open the ALB URL from terraform output, add /todo
terraform -chdir=terraform output app_url
```

Or use CI/CD instead of the script:
- **Jenkins:** `Jenkinsfile` — build → test → push to ECR → `ecs update-service`
- **GitHub Actions:** `.github/workflows/deploy-ecr-ecs.yml` — same flow on every push to `main`

## Files in this zip

| File | What it is |
|---|---|
| `app.js` | Express app — UI routes, JSON API, categories, persistence |
| `package.json` | Dependencies + `start` / `test` scripts |
| `views/todo.ejs`, `views/edititem.ejs` | The pages you see |
| `public/style.css` | Green/blue LifeFlow theme |
| `data/tasks.json` | Your saved tasks (created on first run) |
| `Dockerfile` | Multi-stage Node 20 image, non-root, healthcheck |
| `docker-compose.yaml` | Local Docker run |
| `Jenkinsfile` | Jenkins → ECR → ECS pipeline |
| `.github/workflows/deploy-ecr-ecs.yml` | GitHub Actions → ECR → ECS |
| `terraform/` | ECR, ECS Fargate, ALB, IAM, CloudWatch — `main.tf`, `variables.tf`, `outputs.tf` |
| `k8s/deployment.yml` | Optional Kubernetes Deployment + Service |
| `scripts/deploy-ecr-ecs.sh` | One-command build / push / deploy |
| `sonar-project.properties` | SonarQube config (from the reference repo) |
| `test.js` | Mocha + Supertest tests for `/health`, `/todo`, API |

## Notes

- Tasks are stored in a JSON file, not a database — perfect for a first ECS deployment.
  For real multi-user use, swap `data/tasks.json` for DynamoDB / RDS later.
- On ECS Fargate the file lives inside the container, so a redeploy resets tasks.
  Mount EFS (or move to DynamoDB) if you want tasks to survive redeploys.
- Default region in Terraform is `ap-south-1` (Mumbai). Change `var.aws_region` if you want another region.
- The reference repo used Node 12 and a Docker Hub image. This version uses **Node 20**,
  `npm ci`, a non-root user and ECR — the modern ECS way.

Made for Mayur — DevOps learner, AWS + Kubernetes + Terraform. 🚀
