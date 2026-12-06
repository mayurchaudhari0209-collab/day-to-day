variable "aws_region" {
  description = "AWS region for ECS / ECR / ALB"
  type        = string
  default     = "ap-south-1"
}
variable "app_name" {
  description = "Name used for the ECR repo, ECS cluster/service and ALB"
  type        = string
  default     = "lifeflow-todo"
}
