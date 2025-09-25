/**
 * BazaaaaaarOne - Main JavaScript File
 * Festive E-commerce Interactivity
 */

// Simplified main class without cart functionality
console.log('Main.js loaded - simplified version');

    setupEventListeners() {
        console.log('Setting up main.js event listeners');
        
        // Add to cart buttons (legacy support for other pages)
        document.addEventListener('click', (e) => {
            console.log('Click detected on:', e.target);
            
            if (e.target.matches('.whatsapp-order')) {
                console.log('WhatsApp order clicked');
                this.orderOnWhatsApp(e.target);
            }
            
            // Load More Products button
            if (e.target.closest('.load-more-btn') || e.target.closest('#load-more-products') || e.target.textContent.includes('Load More')) {
                console.log('Load more clicked');
                e.preventDefault();
                this.loadMoreProducts(e.target);
            }
        });

        // Category filters
        document.addEventListener('change', (e) => {
            if (e.target.matches('.filter-input')) {
                this.applyFilters();
            }
        });

        // Scroll effects
        window.addEventListener('scroll', this.throttle(this.handleScroll.bind(this), 16));
    }

    addToCart(button) {
        const productCard = button.closest('.product-card');
        if (!productCard) {
            console.log('Product card not found');
            return;
        }
        
        const titleElement = productCard.querySelector('.product-title, h3, .font-semibold');
        const priceElement = productCard.querySelector('.product-price, .text-marigold, [data-price]');
        const imageElement = productCard.querySelector('.product-image, img');
        
        if (!titleElement || !priceElement || !imageElement) {
            console.log('Product elements not found');
            return;
        }
        
        const product = {
            id: productCard.dataset.productId || Date.now().toString(),
            title: titleElement.textContent.trim(),
            price: parseFloat(priceElement.dataset.price || priceElement.textContent.replace(/[^\d.]/g, '') || '0'),
            image: imageElement.src,
            quantity: 1
        };

        const existingItem = this.cart.find(item => item.id === product.id);
        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            this.cart.push(product);
        }

        this.saveCart();
        this.updateCartUI();
        
        // Open cart modal if available
        if (this.cartModal) {
            this.cartModal.open();
        }
        
        this.showNotification('Product added to cart! 🛒', 'success');
        
        // Button animation
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i> Added!';
        button.style.background = '#00C851';
        setTimeout(() => {
            button.innerHTML = originalText;
            button.style.background = '';
        }, 2000);
    }

    removeFromCart(button) {
        const productId = button.dataset.productId;
        this.cart = this.cart.filter(item => item.id !== productId);
        this.saveCart();
        this.updateCartUI();
        this.showNotification('Product removed from cart', 'info');
    }

    orderOnWhatsApp(button) {
        const productCard = button.closest('.product-card');
        if (!productCard) {
            console.log('Product card not found for WhatsApp order');
            return;
        }
        
        const titleElement = productCard.querySelector('.product-title, h3, .font-semibold');
        const priceElement = productCard.querySelector('.product-price, .text-marigold, [data-price]');
        
        const productTitle = titleElement ? titleElement.textContent.trim() : 'Product';
        const productPrice = priceElement ? priceElement.textContent.trim() : 'Price on request';
        
        const message = `I want to purchase *${productTitle}* (${productPrice}). Name: ___ Address: ___ Phone: ___ Notes: ___`;

        const whatsappUrl = `https://wa.me/${this.whatsappNumber.replace('+', '')}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');
        
        this.showNotification('Redirecting to WhatsApp... 📱', 'success');
    }

    orderCartOnWhatsApp() {
        if (this.cart.length === 0) {
            this.showNotification('Your cart is empty! 🛒', 'error');
            return;
        }

        let message = `🛒 Hi! I want to place an order for the following items:\n\n`;
        let total = 0;

        this.cart.forEach((item, index) => {
            const itemTotal = item.price * item.quantity;
            total += itemTotal;
            message += `${index + 1}. *${item.title}*\n   Qty: ${item.quantity} × ₹${item.price} = ₹${itemTotal}\n\n`;
        });

        message += `💰 *Total: ₹${total}*\n\n`;
        message += `📋 *Customer Details:*
Name: ___________
📍 Address: ___________
📞 Phone: ___________
📝 Notes: ___________

Please confirm my order. Thank you! 🙏`;

        const whatsappUrl = `https://wa.me/${this.whatsappNumber.replace('+', '')}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');
        
        this.showNotification('Redirecting to WhatsApp... 📱', 'success');
    }

    updateCartUI() {
        const cartCount = document.querySelector('.cart-count');
        const cartItems = document.querySelector('.cart-items');
        const cartTotal = document.querySelector('.cart-total');
        
        if (cartCount) {
            cartCount.textContent = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        }

        if (cartItems) {
            cartItems.innerHTML = this.cart.map(item => `
                <div class="cart-item flex items-center justify-between p-3 border-b">
                    <div class="flex items-center gap-3">
                        <img src="${item.image}" alt="${item.title}" class="w-12 h-12 object-cover rounded">
                        <div>
                            <h4 class="font-medium text-sm">${item.title}</h4>
                            <p class="text-marigold text-sm">₹${item.price} × ${item.quantity}</p>
                        </div>
                    </div>
                    <button class="remove-from-cart text-red-500 hover:text-red-700" data-product-id="${item.id}">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `).join('');
        }

        if (cartTotal) {
            const total = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            cartTotal.textContent = `₹${total}`;
        }
    }

    initCartModal() {
        // Initialize cart modal if CartModal class is available
        if (typeof CartModal !== 'undefined') {
            this.cartModal = new CartModal();
            
            // Set up global cart modal reference
            window.cartModal = this.cartModal;
        }
    }
    
    toggleCart() {
        // Initialize cart modal if not already done
        if (!this.cartModal && typeof CartModal !== 'undefined') {
            this.cartModal = new CartModal();
            window.cartModal = this.cartModal;
        }
        
        if (this.cartModal) {
            if (this.cartModal.isOpen) {
                this.cartModal.close();
            } else {
                this.cartModal.open();
            }
        } else {
            const cartModal = document.querySelector('#cart-modal, .cart-modal');
            if (cartModal) {
                cartModal.classList.toggle('hidden');
            } else {
                this.showNotification('Cart is loading...', 'info');
                // Try to initialize cart modal after a brief delay
                setTimeout(() => {
                    if (typeof CartModal !== 'undefined') {
                        this.cartModal = new CartModal();
                        window.cartModal = this.cartModal;
                        this.cartModal.open();
                    }
                }, 100);
            }
        }
    }

    closeCart() {
        if (this.cartModal) {
            this.cartModal.close();
        } else {
            const cartModal = document.querySelector('#cart-modal, .cart-modal');
            if (cartModal) {
                cartModal.classList.add('hidden');
            }
        }
    }

    saveCart() {
        localStorage.setItem('bazaar_cart', JSON.stringify(this.cart));
    }

    handleSearch(e) {
        console.log('Search triggered with:', e.target.value);
        const query = e.target.value.toLowerCase();
        
        // Check if we're on the products page with ProductCatalog
        if (window.productCatalog && typeof window.productCatalog.applyFilters === 'function') {
            console.log('Using ProductCatalog search');
            window.productCatalog.filters.search = query;
            window.productCatalog.applyFilters();
            return;
        }
        
        // Fallback search for other pages
        const products = document.querySelectorAll('.product-card');
        console.log('Found', products.length, 'product cards');
        
        products.forEach(product => {
            const titleElement = product.querySelector('.product-title, h3, .font-semibold');
            const categoryElement = product.querySelector('[data-category]');
            
            if (titleElement) {
                const title = titleElement.textContent.toLowerCase();
                const category = categoryElement ? categoryElement.dataset.category.toLowerCase() : '';
                
                if (title.includes(query) || category.includes(query) || query === '') {
                    product.style.display = 'block';
                    product.classList.add('animate-fade-in');
                } else {
                    product.style.display = 'none';
                }
            }
        });
    }

    applyFilters() {
        const ageFilter = document.querySelector('.age-filter')?.value;
        const priceFilter = document.querySelector('.price-filter')?.value;
        const categoryFilter = document.querySelector('.category-filter')?.value;
        const products = document.querySelectorAll('.product-card');

        products.forEach(product => {
            let show = true;

            if (ageFilter && ageFilter !== 'all') {
                const productAge = product.dataset.ageRange;
                if (productAge !== ageFilter) show = false;
            }

            if (priceFilter && priceFilter !== 'all') {
                const productPrice = parseFloat(product.querySelector('.product-price').dataset.price);
                const [min, max] = priceFilter.split('-').map(Number);
                if (productPrice < min || (max && productPrice > max)) show = false;
            }

            if (categoryFilter && categoryFilter !== 'all') {
                const productCategory = product.dataset.category;
                if (productCategory !== categoryFilter) show = false;
            }

            product.style.display = show ? 'block' : 'none';
        });
    }

    initLazyLoading() {
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        img.src = img.dataset.src;
                        img.classList.remove('loading-shimmer');
                        imageObserver.unobserve(img);
                    }
                });
            });

            document.querySelectorAll('[data-src]').forEach(img => {
                img.classList.add('loading-shimmer');
                imageObserver.observe(img);
            });
        }
    }

    initAnimations() {
        // Animate elements on scroll
        if ('IntersectionObserver' in window) {
            const animationObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('animate-fade-in');
                    }
                });
            });

            document.querySelectorAll('.animate-on-scroll').forEach(el => {
                animationObserver.observe(el);
            });
        }
    }

    initProductFilters() {
        // Age range filter buttons
        const ageButtons = document.querySelectorAll('.age-filter-btn');
        ageButtons.forEach(button => {
            button.addEventListener('click', () => {
                ageButtons.forEach(btn => btn.classList.remove('active'));
                button.classList.add('active');
                this.filterByAge(button.dataset.age);
            });
        });
    }
    
    loadMoreProducts(button) {
        console.log('Load more products triggered');
        
        // First try to find products container
        const productsContainer = document.querySelector('.products-grid, .category-products, #products-container, .deals-grid');
        if (!productsContainer) {
            console.log('Products container not found');
            this.showNotification('Unable to load more products', 'error');
            return;
        }
        
        // Check if we're on a category page with dynamic products
        if (typeof loadCategoryProducts === 'function' && typeof categories !== 'undefined') {
            this.loadMoreCategoryProducts(button, productsContainer);
            return;
        }
        
        // Look for hidden products first
        const hiddenProducts = productsContainer.querySelectorAll('.product-card[style*="display: none"], .product-card.hidden');
        const productsToShow = 6; // Show 6 more products at a time
        
        if (hiddenProducts.length > 0) {
            // Show next batch of hidden products
            for (let i = 0; i < Math.min(productsToShow, hiddenProducts.length); i++) {
                hiddenProducts[i].style.display = 'block';
                hiddenProducts[i].classList.remove('hidden');
                hiddenProducts[i].classList.add('animate-fade-in');
            }
            
            // Check if more hidden products remain
            const remainingHidden = productsContainer.querySelectorAll('.product-card[style*="display: none"], .product-card.hidden');
            if (remainingHidden.length === 0) {
                this.generateMoreProducts(productsContainer, button);
            } else {
                this.showNotification(`Loaded ${Math.min(productsToShow, hiddenProducts.length)} more products! 🛒`, 'success');
            }
        } else {
            // No hidden products, generate new ones
            this.generateMoreProducts(productsContainer, button);
        }
    }
    
    loadMoreCategoryProducts(button, container) {
        console.log('Loading more category products');
        
        // Get current category from URL or default
        const urlParams = new URLSearchParams(window.location.search);
        const categoryParam = urlParams.get('cat') || 'toys';
        
        // Check if global categories object exists and get current category
        if (typeof categories !== 'undefined' && categories[categoryParam]) {
            const currentCategory = categories[categoryParam];
            const existingProducts = container.querySelectorAll('.product-card').length;
            
            // Generate additional products for this category
            const additionalProducts = this.generateCategoryProducts(categoryParam, existingProducts);
            
            additionalProducts.forEach(product => {
                const productElement = this.createProductElement(product, existingProducts + additionalProducts.indexOf(product));
                container.appendChild(productElement);
            });
            
            this.showNotification(`Loaded ${additionalProducts.length} more ${currentCategory.title.toLowerCase()}! 🛒`, 'success');
        } else {
            // Fallback to general product generation
            this.generateMoreProducts(container, button);
        }
    }
    
    generateMoreProducts(container, button) {
        console.log('Generating more products');
        
        // Generate additional sample products for demonstration
        const sampleProducts = this.getSampleProducts();
        const startIndex = container.children.length;
        const productsToAdd = 6;
        let actualProductsAdded = 0;
        
        for (let i = 0; i < productsToAdd; i++) {
            const product = sampleProducts[i % sampleProducts.length];
            // Create unique product by modifying name and price slightly
            const modifiedProduct = {
                ...product,
                name: `${product.name} ${i + startIndex + 1}`,
                price: Math.floor(product.price * (0.9 + Math.random() * 0.2)), // Vary price by ±10%
                id: `generated-${startIndex + i + 1}`
            };
            
            const productElement = this.createProductElement(modifiedProduct, startIndex + i + 1);
            container.appendChild(productElement);
            actualProductsAdded++;
        }
        
        // After adding products, check if we should hide the button after several loads
        const totalProducts = container.children.length;
        if (totalProducts >= 30) { // Limit to 30 products total
            button.style.display = 'none';
            const endMessage = document.createElement('div');
            endMessage.className = 'text-center text-gray-600 mt-8 end-message';
            endMessage.innerHTML = '🎆 You\'ve seen all our amazing products! 🎆<br><small class="text-sm mt-2 block">Contact us on WhatsApp for custom requests</small>';
            
            // Only add end message if it doesn't exist
            if (!button.parentElement.querySelector('.end-message')) {
                button.parentElement.appendChild(endMessage);
            }
        }
        
        this.showNotification(`Added ${actualProductsAdded} more products! 🛒`, 'success');
    }
    
    getSampleProducts() {
        return [
            {
                name: 'Premium Designer Kurta',
                price: 1899,
                originalPrice: 2999,
                image: 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=400&h=300&fit=crop',
                description: 'Elegant festive wear with intricate embroidery',
                badge: 'PREMIUM'
            },
            {
                name: 'Kids Educational Tablet',
                price: 2499,
                originalPrice: 3499,
                image: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=300&fit=crop',
                description: 'Interactive learning device for children',
                badge: 'NEW'
            },
            {
                name: 'Designer Handbag Collection',
                price: 1699,
                originalPrice: 2399,
                image: 'https://images.unsplash.com/photo-1586790170083-2f9ceadc732d?w=400&h=300&fit=crop',
                description: 'Premium leather handbags for women',
                badge: 'TRENDING'
            },
            {
                name: 'Festival Decoration Kit',
                price: 899,
                originalPrice: 1299,
                image: 'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400&h=300&fit=crop',
                description: 'Complete Diwali decoration package',
                badge: 'FESTIVE'
            },
            {
                name: 'Baby Care Essentials',
                price: 1199,
                originalPrice: 1799,
                image: 'https://images.unsplash.com/photo-1503602642458-232111445657?w=400&h=300&fit=crop',
                description: 'Complete baby care gift set',
                badge: 'SAFE'
            },
            {
                name: 'School Supply Bundle',
                price: 799,
                originalPrice: 1199,
                image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=300&fit=crop',
                description: 'Everything needed for the school year',
                badge: 'BESTSELLER'
            },
            {
                name: 'Gaming Console Controller',
                price: 3299,
                originalPrice: 4499,
                image: 'https://images.unsplash.com/photo-1556438064-2d7646166914?w=400&h=300&fit=crop',
                description: 'Premium wireless gaming controller',
                badge: 'NEW'
            },
            {
                name: 'Yoga Mat & Accessories',
                price: 1299,
                originalPrice: 1899,
                image: 'https://images.unsplash.com/photo-1588286840104-8957b019727f?w=400&h=300&fit=crop',
                description: 'Complete yoga practice set',
                badge: 'WELLNESS'
            },
            {
                name: 'Wireless Earbuds Pro',
                price: 2799,
                originalPrice: 3999,
                image: 'https://images.unsplash.com/photo-1606400082777-ef05f06f7097?w=400&h=300&fit=crop',
                description: 'Premium sound quality earbuds',
                badge: 'TECH'
            },
            {
                name: 'Aromatherapy Diffuser Set',
                price: 1599,
                originalPrice: 2299,
                image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&h=300&fit=crop',
                description: 'Relaxing home fragrance system',
                badge: 'WELLNESS'
            }
        ];
    }
    
    generateCategoryProducts(category, startIndex) {
        const categoryProducts = {
            toys: [
                { name: 'Interactive Robot Toy', price: 1899, originalPrice: 2799, image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=300&fit=crop', description: 'Advanced educational robot for kids', badge: 'SMART' },
                { name: 'Musical Building Blocks', price: 999, originalPrice: 1499, image: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=300&fit=crop', description: 'Sound-enabled learning blocks', badge: 'POPULAR' },
                { name: 'Racing Car Set', price: 1299, originalPrice: 1899, image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=300&fit=crop', description: 'Remote control racing cars', badge: 'FUN' },
                { name: 'Science Experiment Kit', price: 1599, originalPrice: 2199, image: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=400&h=300&fit=crop', description: 'Safe science experiments for children', badge: 'EDUCATIONAL' }
            ],
            clothing: [
                { name: 'Designer Ethnic Wear', price: 2499, originalPrice: 3999, image: 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=400&h=300&fit=crop', description: 'Premium festive clothing collection', badge: 'PREMIUM' },
                { name: 'Casual Cotton Shirt', price: 899, originalPrice: 1299, image: 'https://images.unsplash.com/photo-1620012253295-c15cc3e65df4?w=400&h=300&fit=crop', description: 'Comfortable daily wear shirt', badge: 'COMFORT' },
                { name: 'Designer Jeans', price: 1799, originalPrice: 2599, image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&h=300&fit=crop', description: 'Trendy denim collection', badge: 'TRENDY' },
                { name: 'Formal Blazer', price: 3299, originalPrice: 4599, image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=300&fit=crop', description: 'Professional formal wear', badge: 'FORMAL' }
            ],
            gifts: [
                { name: 'Luxury Gift Hamper', price: 1999, originalPrice: 2999, image: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=400&h=300&fit=crop', description: 'Premium gift collection for special occasions', badge: 'LUXURY' },
                { name: 'Personalized Photo Frame', price: 699, originalPrice: 999, image: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400&h=300&fit=crop', description: 'Custom photo frames with engraving', badge: 'PERSONAL' },
                { name: 'Celebration Cake Kit', price: 1299, originalPrice: 1899, image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=300&fit=crop', description: 'DIY cake decoration supplies', badge: 'SWEET' },
                { name: 'Party Decoration Bundle', price: 899, originalPrice: 1399, image: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=400&h=300&fit=crop', description: 'Complete party setup package', badge: 'PARTY' }
            ],
            nursery: [
                { name: 'Baby Sleep Set', price: 1599, originalPrice: 2299, image: 'https://images.unsplash.com/photo-1503602642458-232111445657?w=400&h=300&fit=crop', description: 'Comfortable sleep essentials for babies', badge: 'COMFORT' },
                { name: 'Organic Cotton Clothes', price: 999, originalPrice: 1499, image: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?w=400&h=300&fit=crop', description: 'Soft organic baby clothing', badge: 'ORGANIC' },
                { name: 'Baby Activity Mat', price: 1299, originalPrice: 1899, image: 'https://images.unsplash.com/photo-1566006461-9a0cef49e0c5?w=400&h=300&fit=crop', description: 'Interactive play mat for infants', badge: 'DEVELOPMENTAL' },
                { name: 'Feeding Bottle Set', price: 799, originalPrice: 1199, image: 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=400&h=300&fit=crop', description: 'BPA-free feeding bottles', badge: 'SAFE' }
            ],
            school: [
                { name: 'Premium Backpack', price: 1899, originalPrice: 2699, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=300&fit=crop', description: 'Durable and spacious school bag', badge: 'DURABLE' },
                { name: 'Study Desk Organizer', price: 899, originalPrice: 1299, image: 'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?w=400&h=300&fit=crop', description: 'Desktop organization system', badge: 'ORGANIZED' },
                { name: 'Digital Calculator', price: 699, originalPrice: 999, image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&h=300&fit=crop', description: 'Scientific calculator for students', badge: 'ACADEMIC' },
                { name: 'Art Supplies Kit', price: 1199, originalPrice: 1699, image: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400&h=300&fit=crop', description: 'Complete art and craft supplies', badge: 'CREATIVE' }
            ],
            educational: [
                { name: 'STEM Learning Kit', price: 2299, originalPrice: 3199, image: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=400&h=300&fit=crop', description: 'Science, technology, engineering, math kit', badge: 'STEM' },
                { name: 'Language Learning Cards', price: 599, originalPrice: 899, image: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=300&fit=crop', description: 'Interactive language learning tools', badge: 'LANGUAGE' },
                { name: 'Geography Puzzle Set', price: 899, originalPrice: 1299, image: 'https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?w=400&h=300&fit=crop', description: 'Educational world map puzzles', badge: 'GEOGRAPHY' },
                { name: 'Coding Board Game', price: 1599, originalPrice: 2299, image: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=400&h=300&fit=crop', description: 'Learn programming through games', badge: 'CODING' }
            ]
        };
        
        const products = categoryProducts[category] || categoryProducts.toys;
        return products.slice(0, 4); // Return 4 products per load
    }
    
    createProductElement(product, index) {
        const productDiv = document.createElement('div');
        productDiv.className = 'product-card glass-card-light animate-fade-in';
        productDiv.setAttribute('data-product-id', `generated-${index}`);
        
        productDiv.innerHTML = `
            <div class="relative">
                <img src="${product.image}" alt="${product.name}" class="w-full h-64 object-cover">
                <div class="product-badge ${this.getBadgeClass(product.badge)}">${product.badge}</div>
            </div>
            <div class="p-6">
                <h3 class="text-lg font-semibold mb-2">${product.name}</h3>
                <p class="text-gray-600 text-sm mb-4">${product.description}</p>
                <div class="flex items-center justify-between mb-4">
                    <div>
                        <span class="text-2xl font-bold text-marigold" data-price="${product.price}">₹${product.price.toLocaleString()}</span>
                        ${product.originalPrice ? `<span class="text-gray-500 line-through ml-2">₹${product.originalPrice.toLocaleString()}</span>` : ''}
                    </div>
                    <div class="flex items-center gap-1 text-yellow-500">
                        <i class="fas fa-star text-xs"></i>
                        <span class="text-sm">4.${Math.floor(Math.random() * 4) + 6}</span>
                    </div>
                </div>
                <div class="flex gap-2">
                    <button class="add-to-cart flex-1 btn bg-marigold text-white hover:bg-orange-600 text-sm">
                        <i class="fas fa-shopping-cart"></i> Add to Cart
                    </button>
                    <button class="whatsapp-order btn btn-whatsapp flex-1 text-sm">
                        <i class="fab fa-whatsapp"></i> Order Now
                    </button>
                </div>
            </div>
        `;
        
        return productDiv;
    }
    
    getBadgeClass(badge) {
        const badgeClasses = {
            'NEW': 'badge-new',
            'BESTSELLER': 'badge-bestseller',
            'POPULAR': 'badge-bestseller',
            'PREMIUM': 'badge-festive',
            'SAFE': 'badge-new',
            'QUALITY': 'badge-festive',
            'SMART': 'badge-new',
            'FUN': 'badge-bestseller',
            'TRENDING': 'badge-new',
            'FESTIVE': 'badge-festive'
        };
        return badgeClasses[badge] || 'badge-new';
    }

    filterByAge(ageRange) {
        const products = document.querySelectorAll('.product-card');
        products.forEach(product => {
            if (ageRange === 'all' || product.dataset.ageRange === ageRange) {
                product.style.display = 'block';
            } else {
                product.style.display = 'none';
            }
        });
    }

    handleScroll() {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 100) {
            navbar?.classList.add('scrolled');
        } else {
            navbar?.classList.remove('scrolled');
        }

        // Remove parallax effect to prevent overlap issues
        // const hero = document.querySelector('.hero-banner');
        // if (hero) {
        //     const scrolled = window.pageYOffset;
        //     hero.style.transform = `translateY(${scrolled * 0.5}px)`;
        // }
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification fixed top-4 right-4 z-50 p-4 rounded-lg text-white font-medium transform translate-x-full transition-transform duration-300`;
        
        switch (type) {
            case 'success':
                notification.classList.add('bg-green-500');
                break;
            case 'error':
                notification.classList.add('bg-red-500');
                break;
            case 'info':
            default:
                notification.classList.add('bg-blue-500');
                break;
        }

        notification.textContent = message;
        document.body.appendChild(notification);

        // Animate in
        setTimeout(() => {
            notification.classList.remove('translate-x-full');
        }, 100);

        // Remove after 3 seconds
        setTimeout(() => {
            notification.classList.add('translate-x-full');
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    // Utility functions
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.bazaar = new BazaaaaaarOne();
});

// Additional utility functions
function formatPrice(price) {
    return `₹${Number(price).toLocaleString('en-IN')}`;
}

function generateWhatsAppLink(phone, message) {
    return `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
}

// Festival countdown timer
function initFestivalCountdown(targetDate) {
    const countdownElement = document.querySelector('.festival-countdown');
    if (!countdownElement) return;

    function updateCountdown() {
        const now = new Date().getTime();
        const distance = new Date(targetDate).getTime() - now;

        if (distance < 0) {
            countdownElement.innerHTML = '🎉 Festival is here! 🎉';
            return;
        }

        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);

        countdownElement.innerHTML = `
            <div class="flex gap-4 justify-center">
                <div class="text-center">
                    <div class="text-2xl font-bold text-gold">${days}</div>
                    <div class="text-sm">Days</div>
                </div>
                <div class="text-center">
                    <div class="text-2xl font-bold text-gold">${hours}</div>
                    <div class="text-sm">Hours</div>
                </div>
                <div class="text-center">
                    <div class="text-2xl font-bold text-gold">${minutes}</div>
                    <div class="text-sm">Minutes</div>
                </div>
                <div class="text-center">
                    <div class="text-2xl font-bold text-gold">${seconds}</div>
                    <div class="text-sm">Seconds</div>
                </div>
            </div>
        `;
    }

    updateCountdown();
    setInterval(updateCountdown, 1000);
}