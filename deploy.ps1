# PowerShell Deployment Script for BazaaaaaarOne
# Windows-compatible deployment with Docker

param(
    [string]$Environment = "development",
    [string]$DeploymentType = "blue-green",
    [switch]$SkipTests = $false,
    [switch]$Force = $false
)

# Set strict mode and error handling
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# Colors for output
function Write-ColoredOutput {
    param(
        [string]$Message,
        [string]$Color = "White"
    )
    Write-Host $Message -ForegroundColor $Color
}

function Write-Success {
    param([string]$Message)
    Write-ColoredOutput "✅ [SUCCESS] $Message" "Green"
}

function Write-Warning {
    param([string]$Message)
    Write-ColoredOutput "⚠️  [WARNING] $Message" "Yellow"
}

function Write-Error {
    param([string]$Message)
    Write-ColoredOutput "❌ [ERROR] $Message" "Red"
}

function Write-Info {
    param([string]$Message)
    Write-ColoredOutput "ℹ️  [INFO] $Message" "Cyan"
}

# Check prerequisites
function Test-Prerequisites {
    Write-Info "Checking prerequisites..."
    
    # Check Docker
    try {
        $dockerVersionOutput = docker --version
        Write-Success "Docker found: $dockerVersionOutput"
    }
    catch {
        Write-Error "Docker not found. Please install Docker Desktop for Windows."
        exit 1
    }
    
    # Check Docker Compose
    try {
        $composeVersionOutput = docker-compose --version
        Write-Success "Docker Compose found: $composeVersionOutput"
    }
    catch {
        Write-Error "Docker Compose not found. Please install Docker Compose."
        exit 1
    }
    
    # Check if Docker is running
    try {
        docker info | Out-Null
        Write-Success "Docker daemon is running"
    }
    catch {
        Write-Error "Docker daemon is not running. Please start Docker Desktop."
        exit 1
    }
}

# Health check function
function Test-ServiceHealth {
    param(
        [string]$ServiceUrl,
        [int]$MaxAttempts = 30
    )
    
    Write-Info "Checking health of $ServiceUrl"
    
    for ($attempt = 1; $attempt -le $MaxAttempts; $attempt++) {
        try {
            $response = Invoke-WebRequest -Uri "$ServiceUrl/health" -UseBasicParsing -TimeoutSec 5
            if ($response.StatusCode -eq 200) {
                Write-Success "Health check passed for $ServiceUrl"
                return $true
            }
        }
        catch {
            Write-Warning "Health check attempt $attempt/$MaxAttempts failed for $ServiceUrl"
            Start-Sleep -Seconds 2
        }
    }
    
    Write-Error "Health check failed for $ServiceUrl after $MaxAttempts attempts"
    return $false
}

# Wait for service to be ready
function Wait-ForService {
    param(
        [string]$ServiceName,
        [int]$Port,
        [int]$MaxWait = 120
    )
    
    Write-Info "Waiting for $ServiceName to be ready on port $Port"
    
    $elapsed = 0
    while ($elapsed -lt $MaxWait) {
        # Check if container is running
        $containerStatus = docker-compose ps $ServiceName 2>$null
        if ($containerStatus -match "Up") {
            # Check if port is responding
            try {
                $tcpClient = New-Object System.Net.Sockets.TcpClient
                $tcpClient.ConnectAsync("localhost", $Port).Wait(1000)
                if ($tcpClient.Connected) {
                    $tcpClient.Close()
                    Write-Success "$ServiceName is ready"
                    return $true
                }
            }
            catch {
                # Port not ready yet
            }
        }
        
        Start-Sleep -Seconds 2
        $elapsed += 2
    }
    
    Write-Error "$ServiceName failed to start within $MaxWait seconds"
    return $false
}

# Run smoke tests
function Test-SmokeTests {
    param([string]$BaseUrl)
    
    Write-Info "Running smoke tests against $BaseUrl"
    
    $tests = @(
        @{ Name = "Homepage"; Path = "" },
        @{ Name = "API Health"; Path = "/api/health" },
        @{ Name = "Products API"; Path = "/api/products" },
        @{ Name = "Festival Products"; Path = "/api/products/festival-products" }
    )
    
    foreach ($test in $tests) {
        try {
            $url = "$BaseUrl$($test.Path)"
            $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
            if ($response.StatusCode -eq 200) {
                Write-Success "✅ $($test.Name) test passed"
            }
            else {
                Write-Error "❌ $($test.Name) test failed with status $($response.StatusCode)"
                return $false
            }
        }
        catch {
            Write-Error "❌ $($test.Name) test failed: $($_.Exception.Message)"
            return $false
        }
    }
    
    Write-Success "All smoke tests passed"
    return $true
}

# Create monitoring directories
function Initialize-Directories {
    Write-Info "Creating required directories..."
    
    $directories = @(
        "monitoring\logs",
        "monitoring\grafana\dashboards",
        "monitoring\grafana\datasources",
        "ssl"
    )
    
    foreach ($dir in $directories) {
        if (!(Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
            Write-Success "Created directory: $dir"
        }
    }
}

# Main deployment function
function Start-Deployment {
    param(
        [string]$Type = "blue-green"
    )
    
    Write-Info "Starting BazaaaaaarOne deployment (type: $Type, environment: $Environment)"
    
    # Set environment file
    if ($Environment -eq "production") {
        Copy-Item ".env.production" ".env" -Force
        Write-Info "Using production environment configuration"
    }
    else {
        Write-Info "Using development environment configuration"
    }
    
    # Pull latest images
    Write-Info "Pulling Docker images..."
    docker-compose pull
    
    # Build images
    Write-Info "Building Docker images..."
    docker-compose build
    
    # Start infrastructure services first
    Write-Info "Starting infrastructure services..."
    docker-compose up -d mysql redis prometheus grafana
    
    # Wait for infrastructure
    if (!(Wait-ForService "mysql" 3306) -or !(Wait-ForService "redis" 6379)) {
        Write-Error "Infrastructure services failed to start"
        return $false
    }
    
    # Start application services
    Write-Info "Starting application services..."
    docker-compose up -d api-gateway product-service nginx
    
    # Wait for application services
    if (!(Wait-ForService "api-gateway" 3000) -or !(Wait-ForService "nginx" 80)) {
        Write-Error "Application services failed to start"
        return $false
    }
    
    # Health checks
    if (!(Test-ServiceHealth "http://localhost:3000")) {
        Write-Error "API Gateway health check failed"
        return $false
    }
    
    # Run smoke tests
    if (!$SkipTests) {
        if (!(Test-SmokeTests "http://localhost")) {
            Write-Error "Smoke tests failed"
            return $false
        }
    }
    
    Write-Success "Deployment completed successfully!"
    return $true
}

# Show service status
function Show-ServiceStatus {
    Write-Info "Service Status:"
    docker-compose ps
    
    Write-Info "`nService URLs:"
    Write-Host "🌐 Frontend: http://localhost" -ForegroundColor Green
    Write-Host "🔧 API Gateway: http://localhost:3000" -ForegroundColor Green
    Write-Host "📊 Grafana: http://localhost:3010 (admin/admin123)" -ForegroundColor Green
    Write-Host "📈 Prometheus: http://localhost:9090" -ForegroundColor Green
    Write-Host "👨‍💼 Admin Panel: http://localhost/admin/" -ForegroundColor Green
}

# Cleanup function
function Stop-Deployment {
    Write-Info "Stopping all services..."
    docker-compose down -v
    Write-Success "All services stopped"
}

# Main script execution
try {
    Write-Info "🚀 BazaaaaaarOne Deployment Script"
    Write-Info "Environment: $Environment"
    Write-Info "Deployment Type: $DeploymentType"
    
    # Check prerequisites
    Test-Prerequisites
    
    # Initialize directories
    Initialize-Directories
    
    # Handle different commands
    switch ($args[0]) {
        "deploy" {
            if (Start-Deployment $DeploymentType) {
                Show-ServiceStatus
            }
            else {
                Write-Error "Deployment failed"
                exit 1
            }
        }
        "status" {
            Show-ServiceStatus
        }
        "stop" {
            Stop-Deployment
        }
        "test" {
            Test-SmokeTests "http://localhost"
        }
        "logs" {
            $service = if ($args[1]) { $args[1] } else { "" }
            if ($service) {
                docker-compose logs -f $service
            }
            else {
                docker-compose logs -f
            }
        }
        default {
            Write-Info "Usage: .\deploy.ps1 [command] [options]"
            Write-Info ""
            Write-Info "Commands:"
            Write-Info "  deploy    - Deploy the application"
            Write-Info "  status    - Show service status"
            Write-Info "  stop      - Stop all services"
            Write-Info "  test      - Run smoke tests"
            Write-Info "  logs      - Show service logs"
            Write-Info ""
            Write-Info "Options:"
            Write-Info "  -Environment [development|production]"
            Write-Info "  -DeploymentType [blue-green|canary]"
            Write-Info "  -SkipTests"
            Write-Info ""
            Write-Info "Examples:"
            Write-Info "  .\deploy.ps1 deploy -Environment production"
            Write-Info "  .\deploy.ps1 status"
            Write-Info "  .\deploy.ps1 logs api-gateway"
        }
    }
}
catch {
    Write-Error "Deployment script failed: $($_.Exception.Message)"
    exit 1
}