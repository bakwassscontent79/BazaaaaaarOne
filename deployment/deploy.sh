#!/bin/bash
# BazaaaaaarOne Blue/Green Deployment Script
# Implements zero-downtime deployments with health checks

set -e

# Configuration
COMPOSE_FILE="docker-compose.yml"
HEALTH_CHECK_TIMEOUT=60
CANARY_PERCENTAGE=10
MONITORING_ENABLED=true

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Health check function
check_health() {
    local service_url=$1
    local max_attempts=30
    local attempt=1
    
    log "Checking health of $service_url"
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "$service_url/health" > /dev/null 2>&1; then
            success "Health check passed for $service_url"
            return 0
        fi
        
        warning "Health check attempt $attempt/$max_attempts failed for $service_url"
        sleep 2
        ((attempt++))
    done
    
    error "Health check failed for $service_url after $max_attempts attempts"
    return 1
}

# Check if service is ready
wait_for_service() {
    local service_name=$1
    local port=$2
    local max_wait=120
    local elapsed=0
    
    log "Waiting for $service_name to be ready on port $port"
    
    while [ $elapsed -lt $max_wait ]; do
        if docker-compose ps $service_name | grep -q "Up"; then
            if nc -z localhost $port 2>/dev/null; then
                success "$service_name is ready"
                return 0
            fi
        fi
        
        sleep 2
        ((elapsed+=2))
    done
    
    error "$service_name failed to start within $max_wait seconds"
    return 1
}

# Run smoke tests
run_smoke_tests() {
    local base_url=$1
    
    log "Running smoke tests against $base_url"
    
    # Test homepage
    if ! curl -f -s "$base_url" > /dev/null; then
        error "Homepage test failed"
        return 1
    fi
    
    # Test API health
    if ! curl -f -s "$base_url/api/health" > /dev/null; then
        error "API health test failed"
        return 1
    fi
    
    # Test product API
    if ! curl -f -s "$base_url/api/products" > /dev/null; then
        error "Product API test failed"
        return 1
    fi
    
    # Test festival products
    if ! curl -f -s "$base_url/api/products/festival-products" > /dev/null; then
        error "Festival products API test failed"
        return 1
    fi
    
    success "All smoke tests passed"
    return 0
}

# Feature flag check
check_feature_flags() {
    log "Checking feature flags configuration"
    
    # Check if feature flags are properly configured
    if [ -f ".env" ]; then
        source .env
        
        if [ -n "$FEATURE_NEW_CHECKOUT" ]; then
            log "New checkout feature: $FEATURE_NEW_CHECKOUT"
        fi
        
        if [ -n "$FEATURE_FESTIVAL_MODE" ]; then
            log "Festival mode: $FEATURE_FESTIVAL_MODE"
        fi
    else
        warning "No .env file found, using default feature flags"
    fi
}

# Canary deployment
deploy_canary() {
    log "Starting canary deployment with $CANARY_PERCENTAGE% traffic"
    
    # Update Nginx configuration for canary
    sed -i "s/weight=100/weight=$((100-CANARY_PERCENTAGE))/g" infrastructure/nginx.conf
    echo "    server api-gateway-green:3000 weight=$CANARY_PERCENTAGE;" >> infrastructure/nginx.conf
    
    # Reload Nginx
    docker-compose exec nginx nginx -s reload
    
    success "Canary deployment configured"
}

# Blue/Green deployment
blue_green_deploy() {
    local deployment_type=${1:-"blue-green"}
    
    log "Starting $deployment_type deployment"
    
    # Check current state
    if docker-compose ps api-gateway | grep -q "Up"; then
        log "Blue environment is currently active"
        
        # Start green environment
        log "Starting green environment"
        docker-compose --profile green-deployment up -d
        
        # Wait for green services
        wait_for_service "api-gateway-green" 3050
        wait_for_service "product-service-green" 3051
        
        # Health check green environment
        if ! check_health "http://localhost:3050"; then
            error "Green environment health check failed"
            return 1
        fi
        
        # Run smoke tests on green
        if ! run_smoke_tests "http://localhost:3050"; then
            error "Green environment smoke tests failed"
            return 1
        fi
        
        # Switch traffic based on deployment type
        if [ "$deployment_type" = "canary" ]; then
            deploy_canary
            
            # Monitor canary for 5 minutes
            log "Monitoring canary deployment for 5 minutes"
            sleep 300
            
            # Check error rates
            if check_error_rates; then
                log "Promoting canary to full deployment"
                promote_canary
            else
                error "Canary deployment showing errors, rolling back"
                rollback_canary
                return 1
            fi
        else
            # Full blue-green switch
            log "Switching traffic to green environment"
            update_load_balancer "green"
        fi
        
        # Verify switch
        sleep 10
        if ! run_smoke_tests "http://localhost"; then
            error "Post-switch tests failed, rolling back"
            rollback_deployment
            return 1
        fi
        
        # Shutdown blue environment
        log "Shutting down blue environment"
        docker-compose stop api-gateway product-service order-service user-service notification-service
        
    else
        error "No active blue environment found"
        return 1
    fi
    
    success "$deployment_type deployment completed successfully"
}

# Update load balancer configuration
update_load_balancer() {
    local target_env=$1
    
    log "Updating load balancer to point to $target_env environment"
    
    if [ "$target_env" = "green" ]; then
        # Update Nginx to point to green services
        sed -i 's/api-gateway:3000/api-gateway-green:3000/g' infrastructure/nginx.conf
        sed -i 's/product-service:3001/product-service-green:3001/g' infrastructure/nginx.conf
    else
        # Revert to blue services
        sed -i 's/api-gateway-green:3000/api-gateway:3000/g' infrastructure/nginx.conf
        sed -i 's/product-service-green:3001/product-service:3001/g' infrastructure/nginx.conf
    fi
    
    # Reload Nginx
    docker-compose exec nginx nginx -s reload
    
    success "Load balancer updated to $target_env environment"
}

# Check error rates for canary
check_error_rates() {
    log "Checking error rates for canary deployment"
    
    # Query Prometheus for error rates
    local error_rate=$(curl -s "http://localhost:9090/api/v1/query?query=rate(http_requests_total{status_code=~\"5..\"}[5m])" | jq -r '.data.result[0].value[1] // "0"')
    
    if (( $(echo "$error_rate > 0.05" | bc -l) )); then
        error "Error rate too high: $error_rate"
        return 1
    fi
    
    success "Error rate acceptable: $error_rate"
    return 0
}

# Promote canary to full deployment
promote_canary() {
    log "Promoting canary to full deployment"
    
    # Update Nginx to send 100% traffic to green
    sed -i 's/weight=[0-9]*/weight=100/g' infrastructure/nginx.conf
    grep -v "api-gateway:3000" infrastructure/nginx.conf > infrastructure/nginx.conf.tmp
    mv infrastructure/nginx.conf.tmp infrastructure/nginx.conf
    
    docker-compose exec nginx nginx -s reload
    
    success "Canary promoted to full deployment"
}

# Rollback canary
rollback_canary() {
    log "Rolling back canary deployment"
    
    # Revert Nginx configuration
    git checkout infrastructure/nginx.conf
    docker-compose exec nginx nginx -s reload
    
    # Stop green environment
    docker-compose --profile green-deployment down
    
    success "Canary deployment rolled back"
}

# Full deployment rollback
rollback_deployment() {
    log "Rolling back deployment"
    
    # Revert load balancer
    update_load_balancer "blue"
    
    # Stop green environment
    docker-compose --profile green-deployment down
    
    # Restart blue environment if needed
    docker-compose up -d
    
    success "Deployment rolled back to blue environment"
}

# Database migration with rollback support
run_migrations() {
    log "Running database migrations"
    
    # Backup current database
    docker-compose exec mysql mysqldump -u root -p${DB_ROOT_PASSWORD} ${DB_NAME} > backup_$(date +%Y%m%d_%H%M%S).sql
    
    # Run migrations
    if docker-compose exec mysql mysql -u root -p${DB_ROOT_PASSWORD} ${DB_NAME} < database/migrations/*.sql; then
        success "Database migrations completed"
        return 0
    else
        error "Database migrations failed"
        return 1
    fi
}

# Main deployment function
deploy() {
    local deployment_type=${1:-"blue-green"}
    local skip_tests=${2:-false}
    
    log "Starting BazaaaaaarOne deployment (type: $deployment_type)"
    
    # Pre-deployment checks
    check_feature_flags
    
    # Run database migrations if needed
    if [ -d "database/migrations" ] && [ "$(ls -A database/migrations)" ]; then
        if ! run_migrations; then
            error "Migration failed, aborting deployment"
            exit 1
        fi
    fi
    
    # Build new images
    log "Building Docker images"
    docker-compose build
    
    # Run deployment
    if blue_green_deploy "$deployment_type"; then
        success "Deployment completed successfully"
        
        # Send notification
        if [ "$MONITORING_ENABLED" = true ]; then
            send_deployment_notification "success" "$deployment_type"
        fi
    else
        error "Deployment failed"
        send_deployment_notification "failed" "$deployment_type"
        exit 1
    fi
}

# Send deployment notification
send_deployment_notification() {
    local status=$1
    local type=$2
    
    local message="🚀 BazaaaaaarOne deployment $status (type: $type) at $(date)"
    
    # Send to Slack (if configured)
    if [ -n "$SLACK_WEBHOOK" ]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"$message\"}" \
            "$SLACK_WEBHOOK"
    fi
    
    log "Deployment notification sent: $message"
}

# Print usage
usage() {
    echo "Usage: $0 [command] [options]"
    echo ""
    echo "Commands:"
    echo "  deploy [blue-green|canary]  - Deploy with specified strategy"
    echo "  rollback                    - Rollback current deployment"
    echo "  health-check               - Check health of all services"
    echo "  smoke-test                 - Run smoke tests"
    echo ""
    echo "Options:"
    echo "  --skip-tests               - Skip smoke tests"
    echo "  --canary-percentage N      - Set canary percentage (default: 10)"
}

# Main script logic
case "$1" in
    "deploy")
        deploy "$2" "$3"
        ;;
    "rollback")
        rollback_deployment
        ;;
    "health-check")
        check_health "http://localhost:3000"
        ;;
    "smoke-test")
        run_smoke_tests "http://localhost"
        ;;
    *)
        usage
        exit 1
        ;;
esac