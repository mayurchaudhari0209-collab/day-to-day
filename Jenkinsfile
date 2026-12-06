// LifeFlow — Jenkins CI/CD: build + test + push to Amazon ECR + deploy to ECS
// Jenkins needs: AWS credentials (aws-creds), and these env vars set in the job:
//   AWS_ACCOUNT_ID, AWS_REGION (e.g. ap-south-1), ECR_REPO=lifeflow-todo,
//   ECS_CLUSTER=lifeflow-cluster, ECS_SERVICE=lifeflow-service
pipeline {
    agent any
    environment {
        AWS_REGION   = "${env.AWS_REGION ?: 'ap-south-1'}"
        ECR_REPO     = "${env.ECR_REPO ?: 'lifeflow-todo'}"
        ECS_CLUSTER  = "${env.ECS_CLUSTER ?: 'lifeflow-cluster'}"
        ECS_SERVICE  = "${env.ECS_SERVICE ?: 'lifeflow-service'}"
        IMAGE_TAG    = "${env.BUILD_NUMBER}"
    }
    stages {
        stage('Checkout') {
            steps { checkout scm }
        }
        stage('Build & Test') {
            steps {
                sh 'npm ci'
                sh 'npm test'
            }
        }
        stage('Docker Build') {
            steps { sh 'docker build -t $ECR_REPO:$IMAGE_TAG .' }
        }
        stage('Push to ECR') {
            steps {
                withCredentials([[$class: 'AmazonWebServicesCredentialsBinding', credentialsId: 'aws-creds']]) {
                    sh '''
                        aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com
                        docker tag $ECR_REPO:$IMAGE_TAG $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:$IMAGE_TAG
                        docker tag $ECR_REPO:$IMAGE_TAG $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:latest
                        docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:$IMAGE_TAG
                        docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:latest
                    '''
                }
            }
        }
        stage('Deploy to ECS') {
            steps {
                withCredentials([[$class: 'AmazonWebServicesCredentialsBinding', credentialsId: 'aws-creds']]) {
                    sh 'aws ecs update-service --cluster $ECS_CLUSTER --service $ECS_SERVICE --force-new-deployment --region $AWS_REGION'
                    sh 'aws ecs wait services-stable --cluster $ECS_CLUSTER --services $ECS_SERVICE --region $AWS_REGION'
                }
            }
        }
    }
    post {
        success { echo 'LifeFlow deployed to ECS ✅  Open the ALB URL and go to /todo' }
        failure { echo 'Build / deploy failed — check the stage log above.' }
    }
}
