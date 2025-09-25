/**
 * BazaaaaaarOne Resilient Frontend
 * Error boundaries, circuit breakers, and graceful fallbacks
 */

class BazaaaaaarOneResilience {
    constructor() {
        this.circuitBreakers = new Map();
        this.errorBoundaries = new Map();
        this.retryQueue = new Map();
        this.featureFlags = new Map();
        this.fallbackComponents = new Map();
        
        this.initializeCircuitBreakers();
        this.initializeErrorBoundaries();
        this.initializeRetryMechanisms();
        this.initializeFallbackComponents();
        this.setupGlobalErrorHandling();
    }

    initializeCircuitBreakers() {
        const services = ['api', 'products', 'orders', 'notifications'];
        
        services.forEach(service => {
            this.circuitBreakers.set(service, {
                state: 'CLOSED', // CLOSED, OPEN, HALF_OPEN
                failureCount: 0,
                failureThreshold: 5,
                timeout: 60000, // 1 minute
                lastFailureTime: null,
                successCount: 0,
                requestCount: 0
            });
        });
    }

    initializeErrorBoundaries() {
        // Component-level error boundaries
        const components = ['ProductList', 'ProductCard', 'Cart', 'Checkout', 'FestivalFinds'];
        
        components.forEach(component => {
            this.errorBoundaries.set(component, {
                hasError: false,
                errorCount: 0,
                lastError: null,
                fallbackComponent: null
            });
        });
    }

    initializeRetryMechanisms() {
        this.retryConfig = {
            maxRetries: 3,
            baseDelay: 1000,
            maxDelay: 10000,
            backoffMultiplier: 2,
            jitter: true
        };
    }

    initializeFallbackComponents() {
        // Fallback components for different sections
        this.fallbackComponents.set('ProductList', this.createProductListFallback());
        this.fallbackComponents.set('ProductCard', this.createProductCardFallback());
        this.fallbackComponents.set('Cart', this.createCartFallback());
        this.fallbackComponents.set('FestivalFinds', this.createFestivalFallback());
        this.fallbackComponents.set('Search', this.createSearchFallback());
    }

    setupGlobalErrorHandling() {
        // Global error handler
        window.addEventListener('error', (event) => {
            this.handleGlobalError(event.error, 'global', {
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno
            });
        });

        // Promise rejection handler
        window.addEventListener('unhandledrejection', (event) => {
            this.handleGlobalError(event.reason, 'promise', {
                promise: event.promise
            });
        });

        // Network error handler
        window.addEventListener('offline', () => {
            this.handleNetworkError('offline');
        });

        window.addEventListener('online', () => {
            this.handleNetworkError('online');
        });
    }

    // Circuit Breaker Implementation
    async callWithCircuitBreaker(serviceName, apiCall, fallback = null) {
        const breaker = this.circuitBreakers.get(serviceName);
        
        if (!breaker) {
            throw new Error(`Circuit breaker not found for service: ${serviceName}`);
        }

        // Check circuit breaker state
        if (breaker.state === 'OPEN') {
            if (Date.now() - breaker.lastFailureTime > breaker.timeout) {
                breaker.state = 'HALF_OPEN';
                breaker.successCount = 0;
            } else {
                throw new Error(`Circuit breaker is OPEN for ${serviceName}`);
            }
        }

        try {
            breaker.requestCount++;
            const result = await this.executeWithTimeout(apiCall, 30000);
            
            if (breaker.state === 'HALF_OPEN') {
                breaker.successCount++;
                if (breaker.successCount >= 3) {
                    breaker.state = 'CLOSED';
                    breaker.failureCount = 0;
                }
            }
            
            return result;
            
        } catch (error) {
            breaker.failureCount++;
            breaker.lastFailureTime = Date.now();
            
            if (breaker.failureCount >= breaker.failureThreshold) {
                breaker.state = 'OPEN';
            }
            
            if (fallback) {
                console.warn(`Circuit breaker triggered for ${serviceName}, using fallback`);
                return fallback();
            }
            
            throw error;
        }
    }

    // Retry with Exponential Backoff
    async retryWithBackoff(operation, serviceName, options = {}) {
        const config = { ...this.retryConfig, ...options };
        let lastError;
        
        for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
            try {
                return await operation();
            } catch (error) {
                lastError = error;
                
                if (attempt === config.maxRetries) {
                    break;
                }
                
                const delay = this.calculateBackoffDelay(attempt, config);
                console.warn(`Attempt ${attempt + 1} failed for ${serviceName}, retrying in ${delay}ms`);
                
                await this.sleep(delay);
            }
        }
        
        throw lastError;
    }

    calculateBackoffDelay(attempt, config) {
        const delay = Math.min(
            config.baseDelay * Math.pow(config.backoffMultiplier, attempt),
            config.maxDelay
        );
        
        if (config.jitter) {
            return delay + Math.random() * 1000;
        }
        
        return delay;
    }

    // Enhanced API Call with Resilience
    async resilientApiCall(url, options = {}, serviceName = 'api') {
        const fallback = () => this.getApiFallbackResponse(url, options);
        
        return this.callWithCircuitBreaker(serviceName, async () => {
            return this.retryWithBackoff(async () => {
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
                
                return response.json();
            }, serviceName);
        }, fallback);
    }

    // Product Loading with Resilience
    async loadProducts(filters = {}) {
        try {
            const products = await this.resilientApiCall('/api/products', {
                method: 'GET'
            }, 'products');
            
            this.renderProducts(products);
            
        } catch (error) {
            this.handleComponentError('ProductList', error);
            this.renderFallbackComponent('ProductList');
        }
    }

    // Festival Products with Special Handling
    async loadFestivalProducts() {
        try {
            const festivalProducts = await this.resilientApiCall('/api/products/festival-products', {
                method: 'GET'
            }, 'products');
            
            this.renderFestivalProducts(festivalProducts);
            
        } catch (error) {
            this.handleComponentError('FestivalFinds', error);
            this.renderFallbackComponent('FestivalFinds');
        }
    }

    // Cart Operations with Offline Support
    async addToCart(productId, quantity = 1) {
        try {
            // Try online first
            if (navigator.onLine) {
                const result = await this.resilientApiCall('/api/cart/add', {
                    method: 'POST',
                    body: JSON.stringify({ productId, quantity })
                }, 'orders');
                
                this.updateCartUI(result);
                return result;
            } else {
                // Offline mode - queue for later
                this.queueOfflineAction('addToCart', { productId, quantity });
                this.updateCartUIOffline(productId, quantity);
                this.showOfflineNotification('Item added to cart (offline mode)');
            }
        } catch (error) {
            this.handleComponentError('Cart', error);
            this.showUserFriendlyError('Failed to add item to cart. Please try again.');
        }
    }

    // WhatsApp Order with Fallback
    async orderOnWhatsApp(productData) {
        try {
            const whatsappMessage = this.generateWhatsAppMessage(productData);
            const whatsappUrl = `https://wa.me/919876543210?text=${encodeURIComponent(whatsappMessage)}`;
            
            // Try to open WhatsApp
            const opened = window.open(whatsappUrl, '_blank');
            
            if (!opened) {
                // Fallback: Show manual instructions
                this.showWhatsAppFallback(whatsappMessage);
            }
            
            // Track successful order attempt
            this.trackEvent('whatsapp_order_attempt', productData);
            
        } catch (error) {
            this.handleComponentError('WhatsAppOrder', error);
            this.showWhatsAppFallback(this.generateWhatsAppMessage(productData));
        }
    }

    // Error Boundary Implementation
    handleComponentError(componentName, error) {
        const boundary = this.errorBoundaries.get(componentName);
        
        if (boundary) {
            boundary.hasError = true;
            boundary.errorCount++;
            boundary.lastError = error;
            
            console.error(`Error in ${componentName}:`, error);
            
            // Report error to monitoring
            this.reportError(error, componentName);
            
            // Show user-friendly error if needed
            if (boundary.errorCount > 3) {
                this.showPersistentError(componentName);
            }
        }
    }

    renderFallbackComponent(componentName) {
        const fallback = this.fallbackComponents.get(componentName);
        const container = document.querySelector(`[data-component="${componentName}"]`);
        
        if (container && fallback) {
            container.innerHTML = fallback;
            container.classList.add('fallback-mode');
        }
    }

    // Fallback Component Creators
    createProductListFallback() {
        return `
            <div class="product-list-fallback bg-cream p-8 rounded-lg text-center">
                <div class="mb-6">
                    <i class="fas fa-exclamation-triangle text-marigold text-4xl mb-4"></i>
                    <h3 class="text-xl font-semibold text-gray-800 mb-2">Products Temporarily Unavailable</h3>
                    <p class="text-gray-600 mb-6">We're having trouble loading our products. Please try again in a moment.</p>
                </div>
                
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    ${this.createSkeletonCards(8)}
                </div>
                
                <div class="space-y-3">
                    <button onclick="window.location.reload()" class="btn btn-primary">
                        <i class="fas fa-refresh mr-2"></i>Try Again
                    </button>
                    <a href="https://wa.me/919876543210?text=I need help browsing products" 
                       class="btn btn-whatsapp block" target="_blank">
                        <i class="fab fa-whatsapp mr-2"></i>Contact on WhatsApp
                    </a>
                </div>
            </div>
        `;
    }

    createFestivalFallback() {
        return `
            <div class="festival-fallback bg-gradient-to-r from-deep-red to-marigold p-8 rounded-lg text-center text-white">
                <div class="mb-6">
                    <div class="text-6xl mb-4">🪔</div>
                    <h3 class="text-2xl font-bold mb-2">Festival Collection Loading...</h3>
                    <p class="opacity-90 mb-6">Our festive products are being prepared for you!</p>
                </div>
                
                <div class="bg-white/20 backdrop-blur-md rounded-lg p-6 mb-6">
                    <h4 class="font-semibold mb-4">While you wait, explore these festive categories:</h4>
                    <div class="grid grid-cols-2 gap-4 text-sm">
                        <div class="p-3 bg-white/10 rounded">🏮 Diwali Idols</div>
                        <div class="p-3 bg-white/10 rounded">🎁 Gift Hampers</div>
                        <div class="p-3 bg-white/10 rounded">✨ Home Décor</div>
                        <div class="p-3 bg-white/10 rounded">💡 Festival Lights</div>
                    </div>
                </div>
                
                <a href="https://wa.me/919876543210?text=I want to see your Diwali collection" 
                   class="btn bg-white text-deep-red hover:bg-gray-100" target="_blank">
                    <i class="fab fa-whatsapp mr-2"></i>View on WhatsApp
                </a>
            </div>
        `;
    }

    createCartFallback() {
        return `
            <div class="cart-fallback p-6 text-center">
                <i class="fas fa-shopping-cart text-gray-400 text-4xl mb-4"></i>
                <h3 class="text-lg font-semibold text-gray-800 mb-2">Cart Temporarily Unavailable</h3>
                <p class="text-gray-600 mb-4">Don't worry! You can still order directly via WhatsApp.</p>
                <a href="https://wa.me/919876543210?text=I want to place an order" 
                   class="btn btn-whatsapp" target="_blank">
                    <i class="fab fa-whatsapp mr-2"></i>Order on WhatsApp
                </a>
            </div>
        `;
    }

    createSkeletonCards(count) {
        return Array(count).fill(0).map(() => `
            <div class="skeleton-card bg-gray-200 rounded-lg p-4 animate-pulse">
                <div class="bg-gray-300 h-32 rounded mb-3"></div>
                <div class="bg-gray-300 h-4 rounded mb-2"></div>
                <div class="bg-gray-300 h-3 rounded w-3/4"></div>
            </div>
        `).join('');
    }

    // Offline Support
    queueOfflineAction(action, data) {
        const offlineQueue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
        offlineQueue.push({
            action,
            data,
            timestamp: Date.now()
        });
        localStorage.setItem('offlineQueue', JSON.stringify(offlineQueue));
    }

    async processOfflineQueue() {
        if (!navigator.onLine) return;
        
        const offlineQueue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
        
        for (const item of offlineQueue) {
            try {
                await this.executeOfflineAction(item);
            } catch (error) {
                console.error('Failed to process offline action:', error);
            }
        }
        
        localStorage.removeItem('offlineQueue');
    }

    // Utility Methods
    async executeWithTimeout(operation, timeout) {
        return Promise.race([
            operation(),
            new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Operation timed out')), timeout)
            )
        ]);
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    generateRequestId() {
        return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    generateWhatsAppMessage(productData) {
        return `🛒 Hi! I want to purchase *${productData.title}* (₹${productData.price})

📋 *Order Details:*
Name: ___________
📍 Address: ___________
📞 Phone: ___________
📝 Notes: ___________

Please confirm my order. Thank you! 🙏`;
    }

    showUserFriendlyError(message) {
        this.showNotification(message, 'error');
    }

    showOfflineNotification(message) {
        this.showNotification(message, 'info', 'offline');
    }

    showNotification(message, type = 'info', icon = null) {
        const notification = document.createElement('div');
        notification.className = `notification fixed top-4 right-4 z-50 p-4 rounded-lg text-white font-medium max-w-md`;
        
        switch (type) {
            case 'error':
                notification.classList.add('bg-red-500');
                break;
            case 'success':
                notification.classList.add('bg-green-500');
                break;
            case 'warning':
                notification.classList.add('bg-yellow-500');
                break;
            default:
                notification.classList.add('bg-blue-500');
        }
        
        const iconHtml = icon ? `<i class="fas fa-${icon} mr-2"></i>` : '';
        notification.innerHTML = `${iconHtml}${message}`;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 5000);
    }

    reportError(error, component) {
        // Report to monitoring service
        console.error('Error reported:', { error, component, timestamp: new Date().toISOString() });
    }

    trackEvent(eventName, data) {
        // Track user events for analytics
        console.log('Event tracked:', { eventName, data, timestamp: new Date().toISOString() });
    }

    handleNetworkError(status) {
        if (status === 'offline') {
            this.showNotification('You are offline. Some features may be limited.', 'warning', 'wifi');
        } else {
            this.showNotification('Connection restored!', 'success', 'wifi');
            this.processOfflineQueue();
        }
    }

    getApiFallbackResponse(url, options) {
        // Return appropriate fallback based on endpoint
        if (url.includes('/products')) {
            return { products: [], fallback: true };
        } else if (url.includes('/cart')) {
            return { items: [], total: 0, fallback: true };
        }
        return { data: null, fallback: true };
    }
}

// Initialize resilience system
const resilience = new BazaaaaaarOneResilience();

// Enhanced BazaaaaaarOne class with resilience
class EnhancedBazaaaaaarOne extends BazaaaaaarOne {
    constructor() {
        super();
        this.resilience = resilience;
    }

    // Override API methods with resilience
    async addToCart(button) {
        const productCard = button.closest('.product-card');
        const product = {
            id: productCard.dataset.productId,
            title: productCard.querySelector('.product-title').textContent,
            price: parseFloat(productCard.querySelector('.product-price').dataset.price),
            image: productCard.querySelector('.product-image').src,
            quantity: 1
        };

        try {
            await this.resilience.addToCart(product.id, product.quantity);
            this.updateCartUI();
            this.showNotification('Product added to cart! 🛒', 'success');
        } catch (error) {
            this.resilience.handleComponentError('Cart', error);
        }
    }

    async orderOnWhatsApp(button) {
        const productCard = button.closest('.product-card');
        const productData = {
            title: productCard.querySelector('.product-title').textContent,
            price: productCard.querySelector('.product-price').textContent
        };

        await this.resilience.orderOnWhatsApp(productData);
    }
}

// Replace the original instance
window.bazaar = new EnhancedBazaaaaaarOne();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BazaaaaaarOneResilience, EnhancedBazaaaaaarOne };
}