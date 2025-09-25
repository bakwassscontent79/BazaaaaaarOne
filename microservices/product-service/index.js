/**
 * BazaaaaaarOne Product Service
 * Microservice for product management with enterprise resilience patterns
 */

const express = require('express');
const mysql = require('mysql2/promise');
const Redis = require('redis');
const winston = require('winston');
const promClient = require('prom-client');
const Bottleneck = require('bottleneck');
const helmet = require('helmet');

class ProductService {
    constructor() {
        this.app = express();
        this.dbPool = null;
        this.redisClient = null;
        this.logger = this.initLogger();
        this.metrics = this.initMetrics();
        this.rateLimiters = this.initRateLimiters();
        
        this.initializeMiddleware();
        this.initializeDatabase();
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
            defaultMeta: { service: 'product-service' },
            transports: [
                new winston.transports.File({ filename: '../../monitoring/logs/product-error.log', level: 'error' }),
                new winston.transports.File({ filename: '../../monitoring/logs/product-combined.log' }),
                new winston.transports.Console()
            ]
        });
    }

    initMetrics() {
        const register = new promClient.Registry();
        
        const httpRequestDuration = new promClient.Histogram({
            name: 'product_service_request_duration_seconds',
            help: 'Duration of HTTP requests in seconds',
            labelNames: ['method', 'route', 'status_code'],
            buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
        });

        const databaseQueryDuration = new promClient.Histogram({
            name: 'product_service_db_query_duration_seconds',
            help: 'Duration of database queries in seconds',
            labelNames: ['operation', 'table'],
            buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5]
        });

        const cacheHitRate = new promClient.Counter({
            name: 'product_service_cache_hits_total',
            help: 'Total cache hits',
            labelNames: ['cache_type']
        });

        const cacheMissRate = new promClient.Counter({
            name: 'product_service_cache_misses_total',
            help: 'Total cache misses',
            labelNames: ['cache_type']
        });

        register.registerMetric(httpRequestDuration);
        register.registerMetric(databaseQueryDuration);
        register.registerMetric(cacheHitRate);
        register.registerMetric(cacheMissRate);

        return { register, httpRequestDuration, databaseQueryDuration, cacheHitRate, cacheMissRate };
    }

    initRateLimiters() {
        // Bulkhead pattern: Separate thread pools for different operations
        return {
            // High priority: Product details (user-facing)
            productDetails: new Bottleneck({
                maxConcurrent: 50,
                minTime: 10,
                reservoir: 1000,
                reservoirRefreshAmount: 1000,
                reservoirRefreshInterval: 60 * 1000 // 1 minute
            }),
            
            // Medium priority: Product searches
            productSearch: new Bottleneck({
                maxConcurrent: 30,
                minTime: 20,
                reservoir: 500,
                reservoirRefreshAmount: 500,
                reservoirRefreshInterval: 60 * 1000
            }),
            
            // Lower priority: Admin operations
            adminOperations: new Bottleneck({
                maxConcurrent: 10,
                minTime: 100,
                reservoir: 100,
                reservoirRefreshAmount: 100,
                reservoirRefreshInterval: 60 * 1000
            }),
            
            // Very low priority: Analytics/reporting
            analytics: new Bottleneck({
                maxConcurrent: 5,
                minTime: 200,
                reservoir: 50,
                reservoirRefreshAmount: 50,
                reservoirRefreshInterval: 60 * 1000
            })
        };
    }

    initializeMiddleware() {
        this.app.use(helmet());
        this.app.use(express.json({ limit: '1mb' }));
        
        // Request logging and metrics
        this.app.use((req, res, next) => {
            const start = Date.now();
            
            res.on('finish', () => {
                const duration = (Date.now() - start) / 1000;
                const route = req.route ? req.route.path : req.path;
                
                this.metrics.httpRequestDuration
                    .labels(req.method, route, res.statusCode)
                    .observe(duration);
                
                this.logger.info('HTTP Request', {
                    method: req.method,
                    url: req.url,
                    statusCode: res.statusCode,
                    duration,
                    requestId: req.get('X-Request-ID')
                });
            });

            next();
        });
    }

    async initializeDatabase() {
        try {
            // Database connection pool with circuit breaker behavior
            this.dbPool = mysql.createPool({
                host: process.env.DB_HOST || 'localhost',
                user: process.env.DB_USER || 'root',
                password: process.env.DB_PASSWORD || '',
                database: process.env.DB_NAME || 'bazaaaaaar_one',
                waitForConnections: true,
                connectionLimit: 20, // Bulkhead: limit concurrent connections
                queueLimit: 50,
                acquireTimeout: 30000,
                timeout: 60000,
                reconnect: true,
                multipleStatements: false
            });

            // Test database connection
            await this.dbPool.execute('SELECT 1');
            this.logger.info('Database connected successfully');

            // Initialize Redis for caching
            this.redisClient = Redis.createClient({
                host: process.env.REDIS_HOST || 'localhost',
                port: process.env.REDIS_PORT || 6379,
                retry_strategy: (options) => Math.min(options.attempt * 100, 3000)
            });

            this.redisClient.on('error', (err) => {
                this.logger.error('Redis error:', err);
            });

            await this.redisClient.connect();
            this.logger.info('Redis connected successfully');

        } catch (error) {
            this.logger.error('Database initialization failed:', error);
            throw error;
        }
    }

    initializeRoutes() {
        // Health check
        this.app.get('/health', (req, res) => {
            res.json({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                service: 'product-service'
            });
        });

        // Metrics
        this.app.get('/metrics', (req, res) => {
            res.set('Content-Type', this.metrics.register.contentType);
            res.end(this.metrics.register.metrics());
        });

        // Product routes with different priority levels
        this.app.get('/products/:id', this.wrapWithRateLimit('productDetails'), this.getProduct.bind(this));
        this.app.get('/products', this.wrapWithRateLimit('productSearch'), this.getProducts.bind(this));
        this.app.get('/categories', this.wrapWithRateLimit('productDetails'), this.getCategories.bind(this));
        this.app.get('/festival-products', this.wrapWithRateLimit('productDetails'), this.getFestivalProducts.bind(this));
        
        // Admin routes (protected with higher rate limiting)
        this.app.post('/products', this.wrapWithRateLimit('adminOperations'), this.createProduct.bind(this));
        this.app.put('/products/:id', this.wrapWithRateLimit('adminOperations'), this.updateProduct.bind(this));
        this.app.delete('/products/:id', this.wrapWithRateLimit('adminOperations'), this.deleteProduct.bind(this));
        
        // Analytics routes (lowest priority)
        this.app.get('/analytics/popular', this.wrapWithRateLimit('analytics'), this.getPopularProducts.bind(this));
        this.app.get('/analytics/trending', this.wrapWithRateLimit('analytics'), this.getTrendingProducts.bind(this));
    }

    wrapWithRateLimit(limiterType) {
        return (req, res, next) => {
            const limiter = this.rateLimiters[limiterType];
            
            limiter.schedule(() => {
                return new Promise((resolve) => {
                    next();
                    resolve();
                });
            }).catch((error) => {
                this.logger.warn('Rate limit exceeded', {
                    limiterType,
                    ip: req.ip,
                    path: req.path
                });
                
                res.status(429).json({
                    error: 'Too many requests',
                    retryAfter: '60 seconds',
                    limiterType
                });
            });
        };
    }

    async getProduct(req, res) {
        const startTime = Date.now();
        
        try {
            const productId = req.params.id;
            
            // Check cache first
            const cacheKey = `product:${productId}`;
            let product = await this.getCached(cacheKey);
            
            if (product) {
                this.metrics.cacheHitRate.labels('product').inc();
                return res.json({ product, fromCache: true });
            }
            
            this.metrics.cacheMissRate.labels('product').inc();
            
            // Fetch from database with timeout and retry
            product = await this.executeWithTimeout(async () => {
                const [rows] = await this.dbPool.execute(
                    `SELECT p.*, c.name as category_name, 
                            GROUP_CONCAT(pi.image_url) as images
                     FROM products p 
                     LEFT JOIN categories c ON p.category_id = c.id 
                     LEFT JOIN product_images pi ON p.id = pi.product_id 
                     WHERE p.id = ? AND p.is_active = true 
                     GROUP BY p.id`,
                    [productId]
                );
                
                return rows[0] || null;
            }, 5000, 'product_fetch');
            
            if (!product) {
                return res.status(404).json({
                    error: 'Product not found',
                    productId,
                    suggestions: await this.getSimilarProducts(productId)
                });
            }
            
            // Cache the result
            await this.setCached(cacheKey, product, 300); // 5 minutes
            
            // Update view count asynchronously
            this.updateViewCount(productId).catch(err => 
                this.logger.error('Failed to update view count:', err)
            );
            
            res.json({ product });
            
        } catch (error) {
            this.handleError(error, req, res, 'getProduct');
        } finally {
            this.metrics.databaseQueryDuration
                .labels('select', 'products')
                .observe((Date.now() - startTime) / 1000);
        }
    }

    async getProducts(req, res) {
        const startTime = Date.now();
        
        try {
            const {
                page = 1,
                limit = 20,
                category,
                ageRange,
                minPrice,
                maxPrice,
                search,
                featured,
                sortBy = 'created_at',
                sortOrder = 'desc'
            } = req.query;
            
            // Validate and sanitize inputs
            const validatedParams = this.validateGetProductsParams({
                page: parseInt(page),
                limit: Math.min(parseInt(limit), 100), // Max 100 items per page
                category,
                ageRange,
                minPrice: minPrice ? parseFloat(minPrice) : null,
                maxPrice: maxPrice ? parseFloat(maxPrice) : null,
                search,
                featured: featured === 'true',
                sortBy,
                sortOrder
            });
            
            // Create cache key
            const cacheKey = `products:${JSON.stringify(validatedParams)}`;
            let result = await this.getCached(cacheKey);
            
            if (result) {
                this.metrics.cacheHitRate.labels('products_list').inc();
                return res.json({ ...result, fromCache: true });
            }
            
            this.metrics.cacheMissRate.labels('products_list').inc();
            
            // Build dynamic query
            const { query, params, countQuery, countParams } = this.buildProductQuery(validatedParams);
            
            // Execute queries with timeout
            const [products, totalCount] = await Promise.all([
                this.executeWithTimeout(async () => {
                    const [rows] = await this.dbPool.execute(query, params);
                    return rows;
                }, 10000, 'products_list'),
                
                this.executeWithTimeout(async () => {
                    const [rows] = await this.dbPool.execute(countQuery, countParams);
                    return rows[0].total;
                }, 5000, 'products_count')
            ]);
            
            result = {
                products,
                pagination: {
                    page: validatedParams.page,
                    limit: validatedParams.limit,
                    total: totalCount,
                    pages: Math.ceil(totalCount / validatedParams.limit)
                },
                filters: validatedParams
            };
            
            // Cache for 2 minutes
            await this.setCached(cacheKey, result, 120);
            
            res.json(result);
            
        } catch (error) {
            this.handleError(error, req, res, 'getProducts');
        } finally {
            this.metrics.databaseQueryDuration
                .labels('select', 'products')
                .observe((Date.now() - startTime) / 1000);
        }
    }

    async getFestivalProducts(req, res) {
        try {
            const cacheKey = 'festival:products';
            let products = await this.getCached(cacheKey);
            
            if (products) {
                this.metrics.cacheHitRate.labels('festival_products').inc();
                return res.json({ products, fromCache: true });
            }
            
            this.metrics.cacheMissRate.labels('festival_products').inc();
            
            products = await this.executeWithTimeout(async () => {
                const [rows] = await this.dbPool.execute(`
                    SELECT p.*, c.name as category_name 
                    FROM products p 
                    LEFT JOIN categories c ON p.category_id = c.id 
                    WHERE p.is_festive_special = true 
                    AND p.is_active = true 
                    ORDER BY p.sort_order ASC, p.created_at DESC 
                    LIMIT 50
                `);
                return rows;
            }, 5000, 'festival_products');
            
            await this.setCached(cacheKey, products, 600); // 10 minutes
            
            res.json({ products });
            
        } catch (error) {
            this.handleError(error, req, res, 'getFestivalProducts');
        }
    }

    async createProduct(req, res) {
        try {
            const productData = this.validateProductData(req.body);
            
            const productId = await this.executeWithTimeout(async () => {
                const connection = await this.dbPool.getConnection();
                
                try {
                    await connection.beginTransaction();
                    
                    // Insert product
                    const [result] = await connection.execute(`
                        INSERT INTO products (
                            title, slug, description, category_id, supplier_price, 
                            margin, supplier_link, age_range, brand, sku, 
                            is_featured, is_bestseller, is_new, is_festive_special
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [
                        productData.title,
                        this.generateSlug(productData.title),
                        productData.description,
                        productData.category_id,
                        productData.supplier_price,
                        productData.margin || 100,
                        productData.supplier_link,
                        productData.age_range,
                        productData.brand,
                        productData.sku || this.generateSKU(),
                        productData.is_featured || false,
                        productData.is_bestseller || false,
                        productData.is_new || true,
                        productData.is_festive_special || false
                    ]);
                    
                    const productId = result.insertId;
                    
                    // Insert product images if provided
                    if (productData.images && productData.images.length > 0) {
                        for (let i = 0; i < productData.images.length; i++) {
                            await connection.execute(`
                                INSERT INTO product_images (product_id, image_url, is_primary, sort_order)
                                VALUES (?, ?, ?, ?)
                            `, [productId, productData.images[i], i === 0, i]);
                        }
                    }
                    
                    await connection.commit();
                    return productId;
                    
                } catch (error) {
                    await connection.rollback();
                    throw error;
                } finally {
                    connection.release();
                }
            }, 15000, 'create_product');
            
            // Invalidate relevant caches
            await this.invalidateProductCaches();
            
            res.status(201).json({
                message: 'Product created successfully',
                productId,
                product: await this.getProductById(productId)
            });
            
        } catch (error) {
            this.handleError(error, req, res, 'createProduct');
        }
    }

    // Helper methods
    async executeWithTimeout(operation, timeout, operationName) {
        return new Promise(async (resolve, reject) => {
            const timer = setTimeout(() => {
                reject(new Error(`Operation ${operationName} timed out after ${timeout}ms`));
            }, timeout);
            
            try {
                const result = await operation();
                clearTimeout(timer);
                resolve(result);
            } catch (error) {
                clearTimeout(timer);
                reject(error);
            }
        });
    }

    async getCached(key) {
        try {
            const cached = await this.redisClient.get(key);
            return cached ? JSON.parse(cached) : null;
        } catch (error) {
            this.logger.warn('Cache get failed:', error);
            return null;
        }
    }

    async setCached(key, value, ttl = 300) {
        try {
            await this.redisClient.setEx(key, ttl, JSON.stringify(value));
        } catch (error) {
            this.logger.warn('Cache set failed:', error);
        }
    }

    async invalidateProductCaches() {
        try {
            const keys = await this.redisClient.keys('products:*');
            if (keys.length > 0) {
                await this.redisClient.del(keys);
            }
            await this.redisClient.del('festival:products');
        } catch (error) {
            this.logger.warn('Cache invalidation failed:', error);
        }
    }

    validateProductData(data) {
        const required = ['title', 'category_id', 'supplier_price'];
        for (const field of required) {
            if (!data[field]) {
                throw new Error(`Missing required field: ${field}`);
            }
        }
        
        if (data.supplier_price < 0) {
            throw new Error('Supplier price must be non-negative');
        }
        
        return data;
    }

    generateSlug(title) {
        return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }

    generateSKU() {
        return `BZR${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
    }

    handleError(error, req, res, operation) {
        this.logger.error(`Error in ${operation}:`, {
            error: error.message,
            stack: error.stack,
            path: req.path,
            method: req.method,
            requestId: req.get('X-Request-ID')
        });
        
        // Return appropriate error response
        if (error.message.includes('timeout')) {
            res.status(504).json({
                error: 'Request timeout',
                message: 'The operation took too long to complete',
                retryAfter: '30 seconds'
            });
        } else if (error.message.includes('ECONNREFUSED')) {
            res.status(503).json({
                error: 'Service unavailable',
                message: 'Database connection failed',
                fallback: this.getFallbackResponse(operation)
            });
        } else {
            res.status(500).json({
                error: 'Internal server error',
                message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
                requestId: req.get('X-Request-ID')
            });
        }
    }

    getFallbackResponse(operation) {
        const fallbacks = {
            getProduct: { message: 'Product details temporarily unavailable' },
            getProducts: { products: [], message: 'Product catalog temporarily unavailable' },
            getFestivalProducts: { products: [], message: 'Festival products temporarily unavailable' }
        };
        return fallbacks[operation] || { message: 'Service temporarily unavailable' };
    }

    initializeErrorHandling() {
        this.app.use((error, req, res, next) => {
            this.handleError(error, req, res, 'unhandled');
        });
    }

    async start() {
        try {
            const port = process.env.PORT || 3001;
            this.app.listen(port, () => {
                this.logger.info(`Product Service started on port ${port}`);
            });
        } catch (error) {
            this.logger.error('Failed to start Product Service:', error);
            process.exit(1);
        }
    }

    async shutdown() {
        this.logger.info('Shutting down Product Service...');
        
        if (this.dbPool) {
            await this.dbPool.end();
        }
        
        if (this.redisClient) {
            await this.redisClient.quit();
        }
        
        process.exit(0);
    }
}

// Graceful shutdown
process.on('SIGTERM', () => service.shutdown());
process.on('SIGINT', () => service.shutdown());

// Start the service
const service = new ProductService();
service.start();

module.exports = ProductService;