// Product Detail Page functionality
class ProductDetail {
    constructor() {
        this.currentProduct = null;
        this.currentQuantity = 1;
        this.currentImageIndex = 0;
        this.images = [];
        
        this.init();
    }
    
    async init() {
        this.showLoading();
        const productId = this.getProductIdFromUrl();
        
        if (productId) {
            await this.loadProduct(productId);
        } else {
            this.showError('Product not found');
        }
        
        this.updateCartCount();
    }
    
    getProductIdFromUrl() {
        const urlParams = new URLSearchParams(window.location.search);
        return parseInt(urlParams.get('id')) || 1; // Default to product 1 for demo
    }
    
    async loadProduct(productId) {
        try {
            // Try to load from API first (with circuit breaker)
            if (window.ResilienceManager) {
                try {
                    const response = await window.ResilienceManager.callWithCircuitBreaker(
                        'product-service',
                        () => fetch(`/api/products/${productId}`)
                    );
                    if (response && response.ok) {
                        this.currentProduct = await response.json();
                        this.renderProduct();
                        await this.loadRelatedProducts();
                        return;
                    }
                } catch (error) {
                    console.warn('API failed, using fallback data:', error);
                }
            }
            
            // Fallback data
            this.currentProduct = this.getFallbackProduct(productId);
            this.renderProduct();
            await this.loadRelatedProducts();
            
        } catch (error) {
            console.error('Failed to load product:', error);
            this.showError('Failed to load product details');
        }
    }
    
    getFallbackProduct(productId) {
        const products = {
            1: {
                id: 1,
                name: "Colorful Building Blocks Set",
                price: 1299,
                originalPrice: 1599,
                category: "toys",
                age: "3-5 years",
                brand: "KidsTown",
                images: [
                    "https://images.unsplash.com/photo-1558618047-b7e67ce1b6c5?w=800",
                    "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800",
                    "https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=800"
                ],
                description: "Creative building blocks set designed to enhance your child's motor skills and creativity. Made from safe, non-toxic materials with bright, engaging colors that will keep your little one entertained for hours.",
                rating: 4.5,
                reviewCount: 127,
                inStock: true,
                stockCount: 15,
                specifications: {
                    "Age Range": "3-5 years",
                    "Material": "Non-toxic ABS Plastic",
                    "Pieces": "50 blocks",
                    "Weight": "800g",
                    "Dimensions": "30cm x 20cm x 15cm",
                    "Safety": "CE Certified"
                },
                features: [
                    "Safe non-toxic materials",
                    "Bright engaging colors", 
                    "Develops motor skills",
                    "Easy to clean",
                    "Compatible with other blocks"
                ]
            },
            2: {
                id: 2,
                name: "Festival Dress - Traditional Red",
                price: 2199,
                originalPrice: 2799,
                category: "clothing",
                age: "6-12 years",
                brand: "Festival Collection",
                images: [
                    "https://images.unsplash.com/photo-1578632292335-df3abbb0d586?w=800",
                    "https://images.unsplash.com/photo-1594736797933-d0401ba42814?w=800"
                ],
                description: "Beautiful traditional red dress perfect for festivals and special occasions. Made with premium fabric and intricate embroidery work that showcases Indian craftsmanship.",
                rating: 4.8,
                reviewCount: 89,
                inStock: true,
                stockCount: 8,
                specifications: {
                    "Age Range": "6-12 years",
                    "Material": "Premium Cotton Silk",
                    "Care": "Dry Clean Only",
                    "Origin": "Made in India",
                    "Design": "Traditional Embroidery",
                    "Occasion": "Festivals & Special Events"
                },
                features: [
                    "Premium cotton silk fabric",
                    "Intricate embroidery work",
                    "Comfortable fit",
                    "Traditional design",
                    "Perfect for festivals"
                ]
            }
            // Add more products as needed
        };
        
        return products[productId] || products[1];
    }
    
    renderProduct() {
        this.hideLoading();
        
        const template = document.getElementById('product-template');
        const container = document.getElementById('product-detail-container');
        
        // Clone template content
        const content = template.content.cloneNode(true);
        
        // Set up images
        this.images = this.currentProduct.images || [this.currentProduct.image];
        this.setupImageGallery(content);
        
        // Fill product information
        content.getElementById('product-name').textContent = this.currentProduct.name;
        content.getElementById('product-description').textContent = this.currentProduct.description;
        content.getElementById('product-brand').textContent = this.currentProduct.brand;
        content.getElementById('current-price').textContent = `₹${this.currentProduct.price}`;
        
        // Original price and discount
        if (this.currentProduct.originalPrice > this.currentProduct.price) {
            content.getElementById('original-price').textContent = `₹${this.currentProduct.originalPrice}`;
            const discount = Math.round(((this.currentProduct.originalPrice - this.currentProduct.price) / this.currentProduct.originalPrice) * 100);
            content.getElementById('discount-badge').textContent = `${discount}% OFF`;
        } else {
            content.getElementById('original-price').style.display = 'none';
            content.getElementById('discount-badge').style.display = 'none';
        }
        
        // Rating
        content.getElementById('product-rating').innerHTML = this.generateStars(this.currentProduct.rating);
        content.getElementById('rating-count').textContent = `(${this.currentProduct.reviewCount || 0} reviews)`;
        
        // Stock status
        this.updateStockStatus(content);
        
        // Specifications
        this.renderSpecifications(content);
        
        // Update breadcrumb
        document.getElementById('breadcrumb-product').textContent = this.currentProduct.name;
        
        // Replace container content
        container.innerHTML = '';
        container.appendChild(content);
        
        // Setup event listeners
        this.setupEventListeners();
    }
    
    setupImageGallery(content) {
        const mainImage = content.getElementById('main-image');
        const thumbnailContainer = content.querySelector('.grid.grid-cols-4');
        
        // Set main image
        mainImage.src = this.images[0];
        mainImage.alt = this.currentProduct.name;
        
        // Create thumbnails
        this.images.forEach((image, index) => {
            const thumbnail = document.createElement('img');
            thumbnail.src = image;
            thumbnail.alt = `${this.currentProduct.name} - Image ${index + 1}`;
            thumbnail.className = `gallery-thumbnail w-full h-20 object-cover rounded cursor-pointer ${index === 0 ? 'active' : ''}`;
            thumbnail.addEventListener('click', () => this.changeMainImage(index));
            thumbnailContainer.appendChild(thumbnail);
        });
    }
    
    changeMainImage(index) {
        this.currentImageIndex = index;
        const mainImage = document.getElementById('main-image');
        const thumbnails = document.querySelectorAll('.gallery-thumbnail');
        
        mainImage.src = this.images[index];
        
        thumbnails.forEach((thumb, i) => {
            thumb.classList.toggle('active', i === index);
        });
    }
    
    updateStockStatus(content) {
        const indicator = content.getElementById('stock-indicator');
        const text = content.getElementById('stock-text');
        
        if (this.currentProduct.inStock) {
            indicator.className = 'w-3 h-3 rounded-full bg-green-500';
            text.textContent = `In Stock (${this.currentProduct.stockCount || 'Available'})`;
            text.className = 'font-medium text-green-600';
        } else {
            indicator.className = 'w-3 h-3 rounded-full bg-red-500';
            text.textContent = 'Out of Stock';
            text.className = 'font-medium text-red-600';
        }
    }
    
    renderSpecifications(content) {
        const specsContainer = content.getElementById('specifications');
        
        if (this.currentProduct.specifications) {
            Object.entries(this.currentProduct.specifications).forEach(([key, value]) => {
                const specItem = document.createElement('div');
                specItem.className = 'flex justify-between py-2 border-b border-gray-100';
                specItem.innerHTML = `
                    <span class="font-medium text-gray-600">${key}:</span>
                    <span class="text-gray-900">${value}</span>
                `;
                specsContainer.appendChild(specItem);
            });
        }
    }
    
    setupEventListeners() {
        // Quantity controls
        document.getElementById('qty-decrease').addEventListener('click', () => {
            if (this.currentQuantity > 1) {
                this.currentQuantity--;
                this.updateQuantityDisplay();
            }
        });
        
        document.getElementById('qty-increase').addEventListener('click', () => {
            const maxStock = this.currentProduct.stockCount || 10;
            if (this.currentQuantity < maxStock) {
                this.currentQuantity++;
                this.updateQuantityDisplay();
            }
        });
        
        // Add to cart
        document.getElementById('add-to-cart').addEventListener('click', () => {
            this.addToCart();
        });
        
        // WhatsApp order
        document.getElementById('whatsapp-order').addEventListener('click', () => {
            this.orderViaWhatsApp();
        });
        
        // Wishlist
        document.getElementById('wishlist-btn').addEventListener('click', () => {
            this.toggleWishlist();
        });
        
        // Cart button in nav
        document.getElementById('cart-btn').addEventListener('click', () => {
            this.openCart();
        });
        
        // Image zoom (optional enhancement)
        this.setupImageZoom();
    }
    
    setupImageZoom() {
        const mainImage = document.getElementById('main-image');
        const zoomContainer = document.querySelector('.zoom-container');
        const zoomLens = document.querySelector('.zoom-lens');
        
        zoomContainer.addEventListener('mouseenter', () => {
            zoomLens.style.display = 'block';
        });
        
        zoomContainer.addEventListener('mouseleave', () => {
            zoomLens.style.display = 'none';
        });
        
        zoomContainer.addEventListener('mousemove', (e) => {
            const rect = zoomContainer.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const lensWidth = 100;
            const lensHeight = 100;
            
            zoomLens.style.left = `${x - lensWidth/2}px`;
            zoomLens.style.top = `${y - lensHeight/2}px`;
            zoomLens.style.width = `${lensWidth}px`;
            zoomLens.style.height = `${lensHeight}px`;
        });
    }
    
    updateQuantityDisplay() {
        document.getElementById('quantity').textContent = this.currentQuantity;
    }
    
    addToCart() {
        if (!this.currentProduct.inStock) {
            this.showNotification('Product is out of stock', 'error');
            return;
        }
        
        let cart = JSON.parse(localStorage.getItem('cart') || '[]');
        const existingItem = cart.find(item => item.id === this.currentProduct.id);
        
        if (existingItem) {
            existingItem.quantity += this.currentQuantity;
        } else {
            cart.push({ ...this.currentProduct, quantity: this.currentQuantity });
        }
        
        localStorage.setItem('cart', JSON.stringify(cart));
        this.updateCartCount();
        this.showNotification(`${this.currentProduct.name} added to cart!`, 'success');
    }
    
    orderViaWhatsApp() {
        const message = `Hi! I'd like to order:\n\n📱 ${this.currentProduct.name}\n💰 Price: ₹${this.currentProduct.price}\n📦 Quantity: ${this.currentQuantity}\n💵 Total: ₹${this.currentProduct.price * this.currentQuantity}\n\nCould you please help me with the order process?`;
        const whatsappUrl = `https://wa.me/919876543210?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');
    }
    
    toggleWishlist() {
        let wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');
        const index = wishlist.findIndex(id => id === this.currentProduct.id);
        const wishlistBtn = document.getElementById('wishlist-btn');
        const heartIcon = wishlistBtn.querySelector('svg');
        
        if (index > -1) {
            wishlist.splice(index, 1);
            heartIcon.classList.remove('text-red-500');
            heartIcon.classList.add('text-gray-400');
            this.showNotification('Removed from wishlist', 'info');
        } else {
            wishlist.push(this.currentProduct.id);
            heartIcon.classList.remove('text-gray-400');
            heartIcon.classList.add('text-red-500');
            this.showNotification('Added to wishlist!', 'success');
        }
        
        localStorage.setItem('wishlist', JSON.stringify(wishlist));
    }
    
    async loadRelatedProducts() {
        try {
            // Try to load from API
            if (window.ResilienceManager) {
                try {
                    const response = await window.ResilienceManager.callWithCircuitBreaker(
                        'product-service',
                        () => fetch(`/api/products/related/${this.currentProduct.id}`)
                    );
                    if (response && response.ok) {
                        const relatedProducts = await response.json();
                        this.renderRelatedProducts(relatedProducts);
                        return;
                    }
                } catch (error) {
                    console.warn('Related products API failed, using fallback');
                }
            }
            
            // Fallback related products
            const fallbackProducts = this.getFallbackRelatedProducts();
            this.renderRelatedProducts(fallbackProducts);
            
        } catch (error) {
            console.error('Failed to load related products:', error);
        }
    }
    
    getFallbackRelatedProducts() {
        return [
            {
                id: 3,
                name: "Educational Puzzle Game",
                price: 899,
                originalPrice: 1199,
                image: "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=400",
                rating: 4.3
            },
            {
                id: 4,
                name: "Cute Baby Romper",
                price: 699,
                originalPrice: 999,
                image: "https://images.unsplash.com/photo-1522771930-78848d9293e8?w=400",
                rating: 4.6
            },
            {
                id: 5,
                name: "Sparkly Hair Accessories",
                price: 599,
                originalPrice: 799,
                image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=400",
                rating: 4.4
            },
            {
                id: 6,
                name: "Interactive Learning Tablet",
                price: 3499,
                originalPrice: 4299,
                image: "https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=400",
                rating: 4.7
            }
        ];
    }
    
    renderRelatedProducts(products) {
        const container = document.getElementById('related-products');
        
        container.innerHTML = products.map(product => `
            <div class="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-all duration-300">
                <div class="relative">
                    <img src="${product.image}" alt="${product.name}" class="w-full h-48 object-cover">
                    ${product.originalPrice > product.price ? 
                        `<span class="absolute top-2 left-2 bg-red-500 text-white px-2 py-1 rounded text-xs font-bold">
                            ${Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)}% OFF
                        </span>` : ''
                    }
                </div>
                <div class="p-4">
                    <h3 class="font-semibold text-gray-900 mb-2 line-clamp-2">${product.name}</h3>
                    <div class="flex items-center mb-2">
                        <div class="text-yellow-400 text-sm">${this.generateStars(product.rating)}</div>
                        <span class="text-gray-500 text-sm ml-2">(${product.rating})</span>
                    </div>
                    <div class="flex items-center justify-between">
                        <div class="flex items-center space-x-2">
                            <span class="text-lg font-bold text-gray-900">₹${product.price}</span>
                            ${product.originalPrice > product.price ? 
                                `<span class="text-sm text-gray-500 line-through">₹${product.originalPrice}</span>` : ''
                            }
                        </div>
                        <a href="product-detail.html?id=${product.id}" 
                           class="bg-orange-500 text-white px-3 py-1 rounded text-sm hover:bg-orange-600 transition-colors">
                            View
                        </a>
                    </div>
                </div>
            </div>
        `).join('');
    }
    
    generateStars(rating) {
        const fullStars = Math.floor(rating);
        const halfStar = rating % 1 >= 0.5;
        const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);
        
        return '★'.repeat(fullStars) + (halfStar ? '☆' : '') + '☆'.repeat(emptyStars);
    }
    
    updateCartCount() {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]');
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
        document.getElementById('cart-count').textContent = totalItems;
    }
    
    openCart() {
        if (typeof window.openCartModal === 'function') {
            window.openCartModal();
        } else {
            this.showNotification('Cart functionality coming soon!', 'info');
        }
    }
    
    showLoading() {
        document.getElementById('loading-state').classList.remove('hidden');
    }
    
    hideLoading() {
        document.getElementById('loading-state').classList.add('hidden');
    }
    
    showError(message) {
        this.hideLoading();
        const container = document.getElementById('product-detail-container');
        container.innerHTML = `
            <div class="col-span-full text-center py-16">
                <div class="text-red-500 mb-4">
                    <svg class="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                </div>
                <h3 class="text-xl font-semibold text-gray-600 mb-2">${message}</h3>
                <a href="products.html" class="text-orange-500 hover:text-orange-600">← Back to Products</a>
            </div>
        `;
    }
    
    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `fixed top-4 right-4 z-50 px-6 py-3 rounded-lg text-white font-medium transition-all duration-300 transform translate-x-full`;
        
        switch (type) {
            case 'success':
                notification.className += ' bg-green-500';
                break;
            case 'error':
                notification.className += ' bg-red-500';
                break;
            case 'warning':
                notification.className += ' bg-yellow-500';
                break;
            default:
                notification.className += ' bg-blue-500';
        }
        
        notification.textContent = message;
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.classList.remove('translate-x-full');
        }, 100);
        
        // Animate out and remove
        setTimeout(() => {
            notification.classList.add('translate-x-full');
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.productDetail = new ProductDetail();
});