
// Products page functionality with resilience patterns
class ProductCatalog {
    constructor() {
        this.products = [];
        this.filteredProducts = [];
        this.currentPage = 1;
        this.productsPerPage = 12;
        this.currentSort = 'featured';
        this.filters = {
            category: [],
            age: [],
            brand: [],
            priceMax: 5000
        };
        
        this.init();
    }
    
    async init() {
        this.setupEventListeners();
        this.showLoading();
        await this.loadProducts();
        this.hideLoading();
        this.renderProducts();
        this.updateCartCount();
    }
    
    setupEventListeners() {
        // Category filters
        document.querySelectorAll('.category-filter').forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                this.updateCategoryFilters();
                this.applyFilters();
            });
        });
        
        // Age filters
        document.querySelectorAll('.age-filter').forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                this.updateAgeFilters();
                this.applyFilters();
            });
        });
        
        // Brand filters
        document.querySelectorAll('.brand-filter').forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                this.updateBrandFilters();
                this.applyFilters();
            });
        });
        
        // Price range
        const priceRange = document.getElementById('price-range');
        const priceValue = document.getElementById('price-value');
        
        if (priceRange && priceValue) {
            priceRange.addEventListener('input', (e) => {
                const value = e.target.value;
                this.filters.priceMax = parseInt(value);
                priceValue.textContent = value >= 5000 ? '₹5000+' : `₹${value}`;
                this.applyFilters();
            });
        }
        
        // Sort
        const sortSelect = document.getElementById('sort-select');
        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                this.currentSort = e.target.value;
                this.sortProducts();
                this.renderProducts();
            });
        }
        
        // View toggle
        const gridView = document.getElementById('grid-view');
        const listView = document.getElementById('list-view');
        if (gridView) {
            gridView.addEventListener('click', () => {
                this.setViewMode('grid');
            });
        }
        if (listView) {
            listView.addEventListener('click', () => {
                this.setViewMode('list');
            });
        }
        
        // Clear filters
        const clearFilters = document.getElementById('clear-filters');
        if (clearFilters) {
            clearFilters.addEventListener('click', () => {
                this.clearAllFilters();
            });
        }
        
        // Load More Products Button
        const loadMoreBtn = document.getElementById('load-more-products');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.loadMoreProducts();
            });
        }
        
        // Pagination
        const prevPage = document.getElementById('prev-page');
        const nextPage = document.getElementById('next-page');
        if (prevPage) {
            prevPage.addEventListener('click', () => {
                if (this.currentPage > 1) {
                    this.currentPage--;
                    this.renderProducts();
                }
            });
        }
        if (nextPage) {
            nextPage.addEventListener('click', () => {
                const totalPages = Math.ceil(this.filteredProducts.length / this.productsPerPage);
                if (this.currentPage < totalPages) {
                    this.currentPage++;
                    this.renderProducts();
                }
            });
        }
    }
    
    async loadProducts() {
        try {
            // Try to load from API first (with circuit breaker)
            if (window.ResilienceManager) {
                try {
                    const response = await window.ResilienceManager.callWithCircuitBreaker(
                        'product-service',
                        () => fetch('/api/products')
                    );
                    if (response && response.ok) {
                        this.products = await response.json();
                        this.filteredProducts = [...this.products];
                        return;
                    }
                } catch (error) {
                    console.warn('API failed, using fallback data:', error);
                }
            }
            
            // Fallback data - Load more comprehensive product list
            this.products = this.getFallbackProducts();
        } catch (error) {
            console.error('Failed to load products:', error);
            this.products = this.getFallbackProducts();
        }
        
        this.filteredProducts = [...this.products];
    }
    
    getFallbackProducts() {
        return [
            {
                id: 1,
                name: "Colorful Building Blocks Set",
                price: 1299,
                originalPrice: 1599,
                category: "toys",
                age: "3-5",
                brand: "kidstown",
                image: "https://images.unsplash.com/photo-1558618047-b7e67ce1b6c5?w=400",
                description: "Creative building blocks for developing motor skills",
                rating: 4.5,
                inStock: true,
                featured: true
            },
            {
                id: 2,
                name: "Festival Dress - Traditional Red",
                price: 2199,
                originalPrice: 2799,
                category: "clothing",
                age: "6-12",
                brand: "festival",
                image: "https://images.unsplash.com/photo-1578632292335-df3abbb0d586?w=400",
                description: "Beautiful traditional dress perfect for festivals",
                rating: 4.8,
                inStock: true,
                featured: true
            },
            {
                id: 3,
                name: "Educational Puzzle Game",
                price: 899,
                originalPrice: 1199,
                category: "toys",
                age: "6-12",
                brand: "playtime",
                image: "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=400",
                description: "Fun puzzle game that enhances problem-solving skills",
                rating: 4.3,
                inStock: true,
                featured: false
            },
            {
                id: 4,
                name: "Cute Baby Romper",
                price: 699,
                originalPrice: 999,
                category: "clothing",
                age: "0-2",
                brand: "kidstown",
                image: "https://images.unsplash.com/photo-1522771930-78848d9293e8?w=400",
                description: "Comfortable and adorable romper for babies",
                rating: 4.6,
                inStock: true,
                featured: false
            },
            {
                id: 5,
                name: "Sparkly Hair Accessories Set",
                price: 599,
                originalPrice: 799,
                category: "accessories",
                age: "3-5",
                brand: "festival",
                image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=400",
                description: "Beautiful hair accessories for special occasions",
                rating: 4.4,
                inStock: true,
                featured: true
            },
            {
                id: 6,
                name: "Interactive Learning Tablet",
                price: 3499,
                originalPrice: 4299,
                category: "toys",
                age: "6-12",
                brand: "playtime",
                image: "https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=400",
                description: "Educational tablet with games and learning apps",
                rating: 4.7,
                inStock: true,
                featured: true
            },
            {
                id: 7,
                name: "Festive Kurta Set",
                price: 1899,
                originalPrice: 2399,
                category: "clothing",
                age: "teen",
                brand: "festival",
                image: "https://images.unsplash.com/photo-1583391733956-6c78276477e1?w=400",
                description: "Traditional kurta set for teenage boys",
                rating: 4.5,
                inStock: false,
                featured: false
            },
            {
                id: 8,
                name: "Wooden Shape Sorter",
                price: 1199,
                originalPrice: 1499,
                category: "toys",
                age: "0-2",
                brand: "kidstown",
                image: "https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=400",
                description: "Classic wooden toy for shape recognition",
                rating: 4.6,
                inStock: true,
                featured: false
            },
            {
                id: 9,
                name: "Designer Saree Collection",
                price: 3299,
                originalPrice: 4199,
                category: "clothing",
                age: "teen",
                brand: "festival",
                image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400",
                description: "Premium silk saree with intricate embroidery",
                rating: 4.9,
                inStock: true,
                featured: true
            },
            {
                id: 10,
                name: "Racing Car Track Set",
                price: 2599,
                originalPrice: 3199,
                category: "toys",
                age: "6-12",
                brand: "playtime",
                image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400",
                description: "Exciting racing track with remote control cars",
                rating: 4.4,
                inStock: true,
                featured: false
            },
            {
                id: 11,
                name: "Kids Sunglasses",
                price: 899,
                originalPrice: 1299,
                category: "accessories",
                age: "6-12",
                brand: "kidstown",
                image: "https://images.unsplash.com/photo-1556306535-38febf6782e7?w=400",
                description: "UV protection sunglasses for children",
                rating: 4.2,
                inStock: true,
                featured: false
            },
            {
                id: 12,
                name: "Art & Craft Kit",
                price: 1599,
                originalPrice: 2099,
                category: "toys",
                age: "3-5",
                brand: "playtime",
                image: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400",
                description: "Complete art supplies for creative kids",
                rating: 4.6,
                inStock: true,
                featured: true
            },
            {
                id: 13,
                name: "Baby Shoes Collection",
                price: 799,
                originalPrice: 1199,
                category: "accessories",
                age: "0-2",
                brand: "kidstown",
                image: "https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=400",
                description: "Soft and comfortable baby shoes",
                rating: 4.5,
                inStock: true,
                featured: false
            },
            {
                id: 14,
                name: "Musical Piano Toy",
                price: 1899,
                originalPrice: 2499,
                category: "toys",
                age: "3-5",
                brand: "playtime",
                image: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400",
                description: "Interactive piano with multiple sounds and lights",
                rating: 4.7,
                inStock: true,
                featured: true
            },
            {
                id: 15,
                name: "Traditional Lehenga",
                price: 4199,
                originalPrice: 5299,
                category: "clothing",
                age: "teen",
                brand: "festival",
                image: "https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=400",
                description: "Elegant lehenga for special occasions",
                rating: 4.8,
                inStock: true,
                featured: true
            },
            {
                id: 16,
                name: "Backpack School Bag",
                price: 1299,
                originalPrice: 1799,
                category: "accessories",
                age: "6-12",
                brand: "kidstown",
                image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400",
                description: "Durable school backpack with multiple compartments",
                rating: 4.3,
                inStock: true,
                featured: false
            },
            {
                id: 17,
                name: "Remote Control Helicopter",
                price: 2899,
                originalPrice: 3699,
                category: "toys",
                age: "teen",
                brand: "playtime",
                image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400",
                description: "Advanced RC helicopter with camera",
                rating: 4.5,
                inStock: true,
                featured: true
            },
            {
                id: 18,
                name: "Soft Plush Teddy Bear",
                price: 999,
                originalPrice: 1499,
                category: "toys",
                age: "0-2",
                brand: "kidstown",
                image: "https://images.unsplash.com/photo-1566006461-9a0cef49e0c5?w=400",
                description: "Cuddly teddy bear for babies and toddlers",
                rating: 4.8,
                inStock: true,
                featured: false
            }
        ];
    }
    
    updateCategoryFilters() {
        const checkboxes = document.querySelectorAll('.category-filter');
        this.filters.category = [];
        
        checkboxes.forEach(checkbox => {
            if (checkbox.checked && checkbox.value !== 'all') {
                this.filters.category.push(checkbox.value);
            }
        });
        
        // If "all" is checked or no categories selected, show all
        const allChecked = document.querySelector('.category-filter[value="all"]').checked;
        if (allChecked || this.filters.category.length === 0) {
            this.filters.category = [];
        }
    }
    
    updateAgeFilters() {
        const checkboxes = document.querySelectorAll('.age-filter');
        this.filters.age = [];
        
        checkboxes.forEach(checkbox => {
            if (checkbox.checked) {
                this.filters.age.push(checkbox.value);
            }
        });
    }
    
    updateBrandFilters() {
        const checkboxes = document.querySelectorAll('.brand-filter');
        this.filters.brand = [];
        
        checkboxes.forEach(checkbox => {
            if (checkbox.checked) {
                this.filters.brand.push(checkbox.value);
            }
        });
    }
    
    applyFilters() {
        this.filteredProducts = this.products.filter(product => {
            // Category filter
            if (this.filters.category.length > 0 && !this.filters.category.includes(product.category)) {
                return false;
            }
            
            // Age filter
            if (this.filters.age.length > 0 && !this.filters.age.includes(product.age)) {
                return false;
            }
            
            // Brand filter
            if (this.filters.brand.length > 0 && !this.filters.brand.includes(product.brand)) {
                return false;
            }
            
            // Price filter
            if (product.price > this.filters.priceMax) {
                return false;
            }
            
            return true;
        });
        
        this.currentPage = 1;
        this.sortProducts();
        this.renderProducts();
    }
    
    sortProducts() {
        switch (this.currentSort) {
            case 'price-low':
                this.filteredProducts.sort((a, b) => a.price - b.price);
                break;
            case 'price-high':
                this.filteredProducts.sort((a, b) => b.price - a.price);
                break;
            case 'name':
                this.filteredProducts.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'newest':
                this.filteredProducts.sort((a, b) => b.id - a.id);
                break;
            case 'featured':
            default:
                this.filteredProducts.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
                break;
        }
    }
    
    renderProducts() {
        const container = document.getElementById('products-container');
        const noResults = document.getElementById('no-results');
        const pagination = document.getElementById('pagination');
        
        if (this.filteredProducts.length === 0) {
            container.innerHTML = '';
            noResults.classList.remove('hidden');
            pagination.style.display = 'none';
            return;
        }
        
        noResults.classList.add('hidden');
        pagination.style.display = 'flex';
        
        const startIndex = (this.currentPage - 1) * this.productsPerPage;
        const endIndex = startIndex + this.productsPerPage;
        const pageProducts = this.filteredProducts.slice(startIndex, endIndex);
        
        // Check if we need to load more products for pagination
        if (pageProducts.length < this.productsPerPage && this.filteredProducts.length < this.products.length) {
            this.loadMoreProductsForPagination();
        }
        
        container.innerHTML = pageProducts.map(product => this.createProductCard(product)).join('');
        
        this.updatePagination();
        this.setupProductEventListeners();
    }
    
    createProductCard(product) {
        const discountPercent = Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
        
        return `
            <div class="product-card bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-all duration-300">
                <div class="relative">
                    <img src="${product.image}" alt="${product.name}" class="w-full h-48 object-cover">
                    <div class="absolute top-2 left-2 flex flex-col space-y-1">
                        ${product.featured ? '<span class="bg-orange-500 text-white px-2 py-1 rounded text-xs font-bold">Featured</span>' : ''}
                        ${discountPercent > 0 ? `<span class="bg-red-500 text-white px-2 py-1 rounded text-xs font-bold">${discountPercent}% OFF</span>` : ''}
                        ${!product.inStock ? '<span class="bg-gray-500 text-white px-2 py-1 rounded text-xs font-bold">Out of Stock</span>' : ''}
                    </div>
                </div>
                
                <div class="p-4">
                    <h3 class="font-semibold text-gray-900 mb-2 line-clamp-2">${product.name}</h3>
                    <p class="text-gray-600 text-sm mb-3 line-clamp-2">${product.description}</p>
                    
                    <div class="flex items-center mb-2">
                        <div class="flex text-yellow-400">
                            ${this.generateStars(product.rating)}
                        </div>
                        <span class="text-gray-500 text-sm ml-2">(${product.rating})</span>
                    </div>
                    
                    <div class="flex items-center justify-between mb-4">
                        <div class="flex items-center space-x-2">
                            <span class="text-xl font-bold text-gray-900">₹${product.price}</span>
                            ${product.originalPrice > product.price ? `<span class="text-sm text-gray-500 line-through">₹${product.originalPrice}</span>` : ''}
                        </div>
                        <span class="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded capitalize">${product.age}</span>
                    </div>
                    
                    <div class="flex space-x-2">
                        <button class="flex-1 bg-green-500 text-white py-2 px-4 rounded-lg hover:bg-green-600 transition-colors buy-now-btn ${!product.inStock ? 'opacity-50 cursor-not-allowed' : ''}" 
                                data-id="${product.id}" ${!product.inStock ? 'disabled' : ''}>
                            <svg class="w-4 h-4 inline mr-2" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"></path>
                            </svg>
                            ${product.inStock ? 'Buy Now' : 'Out of Stock'}
                        </button>
                        <button class="inquire-now-btn bg-blue-500 text-white py-2 px-3 rounded-lg hover:bg-blue-600 transition-colors" data-id="${product.id}">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }
    
    generateStars(rating) {
        const fullStars = Math.floor(rating);
        const halfStar = rating % 1 >= 0.5;
        const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);
        
        return '★'.repeat(fullStars) + (halfStar ? '☆' : '') + '☆'.repeat(emptyStars);
    }
    
    setupProductEventListeners() {
        // Buy Now buttons
        document.querySelectorAll('.buy-now-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const productId = parseInt(e.target.closest('button').dataset.id);
                this.buyNow(productId);
            });
        });
        
        // Inquire Now buttons
        document.querySelectorAll('.inquire-now-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const productId = parseInt(e.target.closest('button').dataset.id);
                this.inquireNow(productId);
            });
        });
    }
    
    buyNow(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product || !product.inStock) return;
        
        const message = `I want to purchase *${product.name}* (₹${product.price}). Name: ___ Address: ___ Phone: ___ Notes: ___`;
        const whatsappUrl = `https://wa.me/916202815368?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');
        
        this.showNotification(`Redirecting to WhatsApp for ${product.name}!`, 'success');
    }
    
    inquireNow(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product) return;
        
        const message = `Hi! I need more information about *${product.name}* (₹${product.price}). Please share details about availability, features, and delivery. Thank you!`;
        const whatsappUrl = `https://wa.me/916202815368?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');
        
        this.showNotification(`Opening WhatsApp to inquire about ${product.name}!`, 'info');
    }
    
    // Removed wishlist functionality - not needed for this implementation
    
    // Removed cart functionality - now using Buy Now and Inquire Now only
    
    updatePagination() {
        const totalPages = Math.ceil(this.filteredProducts.length / this.productsPerPage);
        const pageNumbers = document.getElementById('page-numbers');
        
        pageNumbers.innerHTML = '';
        
        for (let i = 1; i <= totalPages; i++) {
            const button = document.createElement('button');
            button.textContent = i;
            button.className = `px-3 py-2 border border-gray-300 text-sm font-medium ${
                i === this.currentPage 
                    ? 'bg-orange-500 text-white border-orange-500' 
                    : 'bg-white text-gray-500 hover:bg-gray-50'
            }`;
            
            button.addEventListener('click', () => {
                this.currentPage = i;
                this.renderProducts();
            });
            
            pageNumbers.appendChild(button);
        }
        
        document.getElementById('prev-page').disabled = this.currentPage === 1;
        document.getElementById('next-page').disabled = this.currentPage === totalPages;
    }
    
    setViewMode(mode) {
        const gridBtn = document.getElementById('grid-view');
        const listBtn = document.getElementById('list-view');
        const container = document.getElementById('products-container');
        
        if (mode === 'grid') {
            gridBtn.classList.add('bg-orange-50', 'border-orange-300');
            listBtn.classList.remove('bg-orange-50', 'border-orange-300');
            container.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6';
        } else {
            listBtn.classList.add('bg-orange-50', 'border-orange-300');
            gridBtn.classList.remove('bg-orange-50', 'border-orange-300');
            container.className = 'space-y-4';
        }
    }
    
    // Add load more functionality
    loadMoreProducts() {
        const currentLength = this.filteredProducts.length;
        const totalProducts = this.products.length;
        
        // Generate more products if needed
        if (totalProducts < 50) { // Ensure we have plenty of products
            const additionalProducts = this.generateAdditionalProducts();
            this.products.push(...additionalProducts);
        }
        
        // Increase products per page to show more
        this.productsPerPage += 6;
        this.applyFilters(); // Reapply filters to include new products
        this.showNotification('Loaded more products!', 'success');
    }
    
    loadMoreProductsForPagination() {
        // Generate more products if needed for pagination
        if (this.products.length < 24) { // Ensure we have at least 24 products
            const additionalProducts = this.generateAdditionalProducts();
            this.products.push(...additionalProducts);
            this.filteredProducts = [...this.products];
            this.applyFilters();
        }
    }
    
    generateAdditionalProducts() {
        const newProducts = [];
        const baseId = Math.max(...this.products.map(p => p.id)) + 1;
        const categories = ['toys', 'clothing', 'accessories'];
        const ages = ['0-2', '3-5', '6-12', 'teen'];
        const brands = ['kidstown', 'playtime', 'festival'];
        
        const productTemplates = [
            { name: 'Premium Designer Set', price: 1599, category: 'clothing', description: 'Premium quality designer wear' },
            { name: 'Educational Learning Kit', price: 1299, category: 'toys', description: 'Interactive learning experience' },
            { name: 'Stylish Accessory Pack', price: 899, category: 'accessories', description: 'Trendy accessories collection' },
            { name: 'Creative Building Set', price: 1799, category: 'toys', description: 'Creative construction playset' },
            { name: 'Festival Special Outfit', price: 2299, category: 'clothing', description: 'Special occasion clothing' },
            { name: 'Smart Learning Device', price: 2999, category: 'toys', description: 'Advanced educational device' }
        ];
        
        for (let i = 0; i < 6; i++) {
            const template = productTemplates[i % productTemplates.length];
            const product = {
                id: baseId + i,
                name: `${template.name} ${baseId + i}`,
                price: template.price + Math.floor(Math.random() * 500),
                originalPrice: Math.floor((template.price + Math.floor(Math.random() * 500)) * 1.3),
                category: categories[Math.floor(Math.random() * categories.length)],
                age: ages[Math.floor(Math.random() * ages.length)],
                brand: brands[Math.floor(Math.random() * brands.length)],
                image: `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random() * 100000000)}?w=400&h=300&fit=crop`,
                description: template.description,
                rating: 4.0 + Math.random(),
                inStock: Math.random() > 0.1,
                featured: Math.random() > 0.7
            };
            newProducts.push(product);
        }
        
        return newProducts;
    }
    
    clearAllFilters() {
        // Reset filters
        this.filters = {
            category: [],
            age: [],
            brand: [],
            priceMax: 5000
        };
        
        // Reset UI
        document.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
        document.querySelector('.category-filter[value="all"]').checked = true;
        document.getElementById('price-range').value = 2500;
        document.getElementById('price-value').textContent = '₹2500';
        document.getElementById('sort-select').value = 'featured';
        
        this.currentSort = 'featured';
        this.applyFilters();
    }
    
    // Removed openCart method - no longer needed
    
    showLoading() {
        document.getElementById('loading-skeleton').classList.remove('hidden');
        document.getElementById('products-container').classList.add('hidden');
    }
    
    hideLoading() {
        document.getElementById('loading-skeleton').classList.add('hidden');
        document.getElementById('products-container').classList.remove('hidden');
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
    // Only initialize ProductCatalog if we're on the products page
    if (document.getElementById('products-container') && document.querySelector('.products-grid, #products-container')) {
        console.log('Initializing ProductCatalog...');
        window.productCatalog = new ProductCatalog();
    } else {
        console.log('Not on products page, skipping ProductCatalog initialization');
    }
});