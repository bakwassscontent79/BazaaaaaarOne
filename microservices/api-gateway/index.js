/**
 * BazaaaaaarOne API Gateway
 * Enterprise-grade microservices gateway with resilience patterns
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const CircuitBreaker = require('opossum');
const promClient = require('prom-client');
const winston = require('winston');
const Redis = require('redis');
const httpProxy = require('http-proxy-middleware');

class ApiGateway {
    constructor() {
        this.app = express();
        this.redisClient = null;
        this.logger = this.initLogger();
        this.metrics = this.initMetrics();
        this.circuitBreakers = new Map();
        this.featureFlags = new Map();
        
        this.initializeMiddleware();
        this.initializeCircuitBreakers();
        this.initializeRoutes();
        this.initializeErrorHandling();
    }

    initLogger() {
        return winston.createLogger({
            level: 'info',
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.errors({ stack: true }),
                winston.format.json()
            ),
            defaultMeta: { service: 'api-gateway' },
            transports: [
                new winston.transports.File({ filename: './logs/error.log', level: 'error' }),
                new winston.transports.File({ filename: './logs/combined.log' }),
                new winston.transports.Console({
                    format: winston.format.simple()
                })
            ]
        });
    }

    initMetrics() {
        const register = new promClient.Registry();
        
        const httpRequestDuration = new promClient.Histogram({
            name: 'http_request_duration_seconds',
            help: 'Duration of HTTP requests in seconds',
            labelNames: ['method', 'route', 'status_code', 'service'],
            buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
        });

        const httpRequestTotal = new promClient.Counter({
            name: 'http_requests_total',
            help: 'Total number of HTTP requests',
            labelNames: ['method', 'route', 'status_code', 'service']
        });

        const circuitBreakerState = new promClient.Gauge({
            name: 'circuit_breaker_state',
            help: 'Circuit breaker state (0=closed, 1=open, 2=half-open)',
            labelNames: ['service']
        });

        register.registerMetric(httpRequestDuration);
        register.registerMetric(httpRequestTotal);
        register.registerMetric(circuitBreakerState);

        return { register, httpRequestDuration, httpRequestTotal, circuitBreakerState };
    }

    async initRedis() {
        try {
            this.redisClient = Redis.createClient({
                host: process.env.REDIS_HOST || 'localhost',
                port: process.env.REDIS_PORT || 6379,
                retry_strategy: (options) => {
                    if (options.error && options.error.code === 'ECONNREFUSED') {
                        return new Error('Redis server connection refused');
                    }
                    if (options.total_retry_time > 1000 * 60 * 60) {
                        return new Error('Redis retry time exhausted');
                    }
                    if (options.attempt > 10) {
                        return undefined;
                    }
                    return Math.min(options.attempt * 100, 3000);
                }
            });

            this.redisClient.on('error', (err) => {
                this.logger.error('Redis error:', err);
            });

            await this.redisClient.connect();
            this.logger.info('Connected to Redis successfully');
        } catch (error) {
            this.logger.error('Failed to connect to Redis:', error);
        }
    }

    initializeMiddleware() {
        // Security middleware
        this.app.use(helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com", "https://fonts.googleapis.com"],
                    scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com"],
                    imgSrc: ["'self'", "data:", "https:"],
                    fontSrc: ["'self'", "https://fonts.gstatic.com"],
                    connectSrc: ["'self'", "https://api.whatsapp.com", "https://wa.me"]
                }
            }
        }));

        // CORS configuration
        this.app.use(cors({
            origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:8000'],
            credentials: true,
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization', 'X-Feature-Flag']
        }));

        // Body parsing
        this.app.use(express.json({ limit: '10mb' }));
        this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

        // Request logging and metrics
        this.app.use((req, res, next) => {
            const start = Date.now();
            
            res.on('finish', () => {
                const duration = (Date.now() - start) / 1000;
                const route = req.route ? req.route.path : req.path;
                
                this.metrics.httpRequestDuration
                    .labels(req.method, route, res.statusCode, 'api-gateway')
                    .observe(duration);
                
                this.metrics.httpRequestTotal
                    .labels(req.method, route, res.statusCode, 'api-gateway')
                    .inc();

                this.logger.info('HTTP Request', {
                    method: req.method,
                    url: req.url,
                    statusCode: res.statusCode,
                    duration,
                    userAgent: req.get('User-Agent'),
                    ip: req.ip
                });
            });

            next();
        });

        // Global rate limiting
        const globalLimiter = rateLimit({
            windowMs: 15 * 60 * 1000, // 15 minutes
            max: process.env.GLOBAL_RATE_LIMIT || 1000, // limit each IP to 1000 requests per windowMs
            message: {
                error: 'Too many requests from this IP, please try again later',
                retryAfter: '15 minutes'
            },
            standardHeaders: true,
            legacyHeaders: false,
            handler: (req, res) => {
                this.logger.warn('Rate limit exceeded', {
                    ip: req.ip,
                    userAgent: req.get('User-Agent')
                });
                res.status(429).json({
                    error: 'Rate limit exceeded',
                    retryAfter: res.get('Retry-After')
                });
            }
        });

        this.app.use(globalLimiter);

        // Feature flag middleware
        this.app.use((req, res, next) => {
            req.featureFlags = this.getFeatureFlags(req);
            next();
        });
    }

    initializeCircuitBreakers() {
        const services = ['product-service', 'order-service', 'user-service', 'notification-service'];
        
        services.forEach(serviceName => {
            const options = {
                timeout: 30000, // 30 seconds
                errorThresholdPercentage: 50,
                resetTimeout: 60000, // 1 minute
                rollingCountTimeout: 10000,
                rollingCountBuckets: 10,
                name: serviceName,
                group: 'bazaar-services'
            };

            const breaker = new CircuitBreaker(this.callService.bind(this), options);
            
            // Circuit breaker events
            breaker.on('open', () => {
                this.logger.warn(`Circuit breaker opened for ${serviceName}`);
                this.metrics.circuitBreakerState.labels(serviceName).set(1);
            });

            breaker.on('halfOpen', () => {
                this.logger.info(`Circuit breaker half-open for ${serviceName}`);
                this.metrics.circuitBreakerState.labels(serviceName).set(2);
            });

            breaker.on('close', () => {
                this.logger.info(`Circuit breaker closed for ${serviceName}`);
                this.metrics.circuitBreakerState.labels(serviceName).set(0);
            });

            breaker.fallback(() => this.getFallbackResponse(serviceName));

            this.circuitBreakers.set(serviceName, breaker);
        });
    }

    async callService(serviceName, path, options = {}) {
        const serviceUrl = this.getServiceUrl(serviceName);
        const url = `${serviceUrl}${path}`;
        
        try {
            const response = await fetch(url, {
                ...options,
                timeout: 25000,
                headers: {
                    'Content-Type': 'application/json',
                    'X-Request-ID': this.generateRequestId(),
                    ...options.headers
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            return await response.json();
        } catch (error) {
            this.logger.error(`Service call failed: ${serviceName}${path}`, {
                error: error.message,
                serviceName,
                path,
                url
            });
            throw error;
        }
    }

    getServiceUrl(serviceName) {
        const serviceUrls = {
            'product-service': process.env.PRODUCT_SERVICE_URL || 'http://localhost:3001',
            'order-service': process.env.ORDER_SERVICE_URL || 'http://localhost:3002',
            'user-service': process.env.USER_SERVICE_URL || 'http://localhost:3003',
            'notification-service': process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3004'
        };
        return serviceUrls[serviceName];
    }

    getFallbackResponse(serviceName) {
        const fallbacks = {
            'product-service': {
                products: [],
                message: 'Product service temporarily unavailable. Please try again later.',
                fallback: true
            },
            'order-service': {
                orders: [],
                message: 'Order service temporarily unavailable. Please contact support.',
                fallback: true,
                whatsappFallback: 'https://wa.me/919876543210?text=I need help with my order'
            },
            'user-service': {
                user: null,
                message: 'User service temporarily unavailable. Basic features available.',
                fallback: true
            },
            'notification-service': {
                sent: false,
                message: 'Notification service unavailable. We will contact you directly.',
                fallback: true
            }
        };
        return fallbacks[serviceName] || { error: 'Service unavailable', fallback: true };
    }

    getFeatureFlags(req) {
        // In production, this would fetch from Redis or feature flag service
        const defaultFlags = {
            enableNewCheckout: process.env.FEATURE_NEW_CHECKOUT === 'true',
            enableFestivalMode: process.env.FEATURE_FESTIVAL_MODE === 'true',
            enableAdvancedSearch: process.env.FEATURE_ADVANCED_SEARCH === 'true',
            enableRealtimeNotifications: process.env.FEATURE_REALTIME_NOTIFICATIONS === 'true'
        };

        // Allow header override for testing
        const headerFlags = req.get('X-Feature-Flag');
        if (headerFlags) {
            try {
                const parsedFlags = JSON.parse(headerFlags);
                return { ...defaultFlags, ...parsedFlags };
            } catch (e) {
                this.logger.warn('Invalid feature flag header', { headerFlags });
            }
        }

        return defaultFlags;
    }

    initializeRoutes() {
        // Health check
        this.app.get('/health', (req, res) => {
            res.json({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                version: process.env.APP_VERSION || '1.0.0',
                environment: process.env.NODE_ENV || 'development'
            });
        });

        // Metrics endpoint for Prometheus
        this.app.get('/metrics', (req, res) => {
            res.set('Content-Type', this.metrics.register.contentType);
            res.end(this.metrics.register.metrics());
        });

        // Product service routes
        this.app.use('/api/products', this.createServiceProxy('product-service'));
        
        // Order service routes
        this.app.use('/api/orders', this.createServiceProxy('order-service'));
        
        // User service routes  
        this.app.use('/api/users', this.createServiceProxy('user-service'));
        
        // Notification service routes
        this.app.use('/api/notifications', this.createServiceProxy('notification-service'));

        // Catch-all for undefined routes
        this.app.use('*', (req, res) => {
            res.status(404).json({
                error: 'Endpoint not found',
                path: req.originalUrl,
                method: req.method,
                timestamp: new Date().toISOString()
            });
        });
    }

    createServiceProxy(serviceName) {
        return httpProxy.createProxyMiddleware({
            target: this.getServiceUrl(serviceName),
            changeOrigin: true,
            timeout: 25000,
            pathRewrite: {
                [`^/api/${serviceName.replace('-service', 's')}`]: ''
            },
            onError: (err, req, res) => {
                this.logger.error(`Proxy error for ${serviceName}`, {
                    error: err.message,
                    path: req.path
                });
                
                const fallback = this.getFallbackResponse(serviceName);
                res.status(503).json({
                    ...fallback,
                    error: 'Service temporarily unavailable'
                });
            },
            onProxyReq: (proxyReq, req, res) => {
                proxyReq.setHeader('X-Request-ID', this.generateRequestId());
                proxyReq.setHeader('X-Forwarded-For', req.ip);
            }
        });
    }

    initializeErrorHandling() {
        // Global error handler
        this.app.use((error, req, res, next) => {
            this.logger.error('Unhandled error', {
                error: error.message,
                stack: error.stack,
                path: req.path,
                method: req.method,
                ip: req.ip
            });

            // Don't leak error details in production
            const isDev = process.env.NODE_ENV === 'development';
            
            res.status(error.status || 500).json({
                error: isDev ? error.message : 'Internal server error',
                timestamp: new Date().toISOString(),
                requestId: req.get('X-Request-ID') || this.generateRequestId(),
                ...(isDev && { stack: error.stack })
            });
        });
    }

    generateRequestId() {
        return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    async start() {
        try {
            await this.initRedis();
            
            const port = process.env.PORT || 3000;
            this.app.listen(port, () => {
                this.logger.info(`API Gateway started on port ${port}`, {
                    environment: process.env.NODE_ENV || 'development',
                    version: process.env.APP_VERSION || '1.0.0'
                });
            });
        } catch (error) {
            this.logger.error('Failed to start API Gateway', error);
            process.exit(1);
        }
    }

    async shutdown() {
        this.logger.info('Shutting down API Gateway...');
        
        if (this.redisClient) {
            await this.redisClient.quit();
        }
        
        // Close circuit breakers
        this.circuitBreakers.forEach(breaker => {
            breaker.shutdown();
        });
        
        process.exit(0);
    }
}

// Graceful shutdown
process.on('SIGTERM', () => gateway.shutdown());
process.on('SIGINT', () => gateway.shutdown());

// Start the gateway
const gateway = new ApiGateway();
gateway.start();

module.exports = ApiGateway;