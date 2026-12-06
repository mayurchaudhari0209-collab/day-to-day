output "app_url" {
  description = "Open this, then add /todo — e.g. http://<alb-dns>/todo"
  value       = "http://${aws_lb.app.dns_name}"
}
output "ecr_repository_url" {
  description = "Push your Docker image here"
  value       = aws_ecr_repository.app.repository_url
}
output "ecs_cluster" { value = aws_ecs_cluster.app.name }
output "ecs_service" { value = aws_ecs_service.app.name }
