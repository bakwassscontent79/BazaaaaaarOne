// Cart and Checkout Modal functionality
class CartModal {
    constructor() {
        this.isOpen = false;
        this.cart = [];
        this.total = 0;
        this.createModal();
        this.loadCart();
    }
    
    createModal() {
        const modal = document.createElement('div');
        modal.id = 'cart-modal';
        modal.className = 'fixed inset-0 z-50 hidden overflow-y-auto';
        modal.innerHTML = `
            <!-- Modal backdrop -->
            <div class="fixed inset-0 bg-black bg-opacity-50 transition-opacity"></div>
            
            <!-- Modal container -->
            <div class="flex min-h-full items-center justify-center p-4">
                <div class="relative bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
                    <!-- Modal header -->
                    <div class="flex items-center justify-between p-6 border-b">
                        <h2 class="text-2xl font-bold text-gray-900">Shopping Cart</h2>
                        <button id="close-cart" class="text-gray-400 hover:text-gray-600 text-2xl">&times;</button>
                    </div>
                    
                    <!-- Cart content -->
                    <div class="flex flex-col lg:flex-row max-h-[calc(90vh-120px)]">
                        <!-- Cart items -->
                        <div class="flex-1 p-6 overflow-y-auto">
                            <div id="cart-items">
                                <!-- Cart items will be rendered here -->
                            </div>
                            
                            <!-- Empty cart state -->
                            <div id="empty-cart" class="hidden text-center py-12">
                                <div class="text-gray-400 mb-4">
                                    <svg class="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M3 3h2l.4 2M7 13h10l4-8H5.4m0 0L7 13m0 0l-1.5 6h9M7 13v6a2 2 0 002 2h6a2 2 0 002-2v-6"></path>
                                    </svg>
                                </div>
                                <h3 class="text-xl font-semibold text-gray-600 mb-2">Your cart is empty</h3>
                                <p class="text-gray-500 mb-4">Add some products to get started!</p>
                                <button id="continue-shopping" class="bg-orange-500 text-white px-6 py-2 rounded-lg hover:bg-orange-600 transition-colors">
                                    Continue Shopping
                                </button>
                            </div>
                        </div>
                        
                        <!-- Checkout sidebar -->
                        <div class="lg:w-96 bg-gray-50 p-6 border-l">
                            <div class="space-y-6">
                                <!-- Order summary -->
                                <div>
                                    <h3 class="text-lg font-semibold mb-4">Order Summary</h3>
                                    <div class="space-y-2 text-sm">
                                        <div class="flex justify-between">
                                            <span>Subtotal:</span>
                                            <span id="subtotal">₹0</span>
                                        </div>
                                        <div class="flex justify-between">
                                            <span>Delivery:</span>
                                            <span id="delivery-cost" class="text-green-600">FREE</span>
                                        </div>
                                        <div class="border-t pt-2 flex justify-between font-semibold text-lg">
                                            <span>Total:</span>
                                            <span id="total-amount">₹0</span>
                                        </div>
                                    </div>
                                </div>
                                
                                <!-- Customer info -->
                                <div>
                                    <h4 class="font-semibold mb-3">Contact Information</h4>
                                    <div class="space-y-3">
                                        <input type="text" id="customer-name" placeholder="Full Name" 
                                               class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300">
                                        <input type="tel" id="customer-phone" placeholder="Phone Number" 
                                               class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300">
                                        <textarea id="customer-address" placeholder="Delivery Address" rows="3"
                                                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300"></textarea>
                                    </div>
                                </div>
                                
                                <!-- Payment options -->
                                <div>
                                    <h4 class="font-semibold mb-3">Payment Method</h4>
                                    <div class="space-y-2">
                                        <label class="flex items-center">
                                            <input type="radio" name="payment" value="cod" checked class="text-orange-500 focus:ring-orange-300">
                                            <span class="ml-2 text-sm">Cash on Delivery (COD)</span>
                                        </label>
                                        <label class="flex items-center">
                                            <input type="radio" name="payment" value="upi" class="text-orange-500 focus:ring-orange-300">
                                            <span class="ml-2 text-sm">UPI Payment</span>
                                        </label>
                                        <label class="flex items-center">
                                            <input type="radio" name="payment" value="paytm" class="text-orange-500 focus:ring-orange-300">
                                            <span class="ml-2 text-sm">Paytm Wallet</span>
                                        </label>
                                    </div>
                                </div>
                                
                                <!-- Action buttons -->
                                <div class="space-y-3">
                                    <button id="whatsapp-checkout" class="w-full bg-green-500 text-white py-3 px-4 rounded-lg hover:bg-green-600 transition-colors font-medium">
                                        <svg class="w-5 h-5 inline mr-2" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"></path>
                                        </svg>
                                        Order via WhatsApp
                                    </button>
                                    
                                    <button id="place-order" class="w-full bg-orange-500 text-white py-3 px-4 rounded-lg hover:bg-orange-600 transition-colors font-medium">
                                        Place Order
                                    </button>
                                    
                                    <button id="continue-shopping-btn" class="w-full border border-gray-300 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-50 transition-colors">
                                        Continue Shopping
                                    </button>
                                </div>
                                
                                <!-- Trust indicators -->
                                <div class="border-t pt-4">
                                    <div class="text-xs text-gray-600 space-y-1">
                                        <div class="flex items-center">
                                            <svg class="w-4 h-4 mr-2 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                                            </svg>
                                            <span>Secure Checkout</span>
                                        </div>
                                        <div class="flex items-center">
                                            <svg class="w-4 h-4 mr-2 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                                            </svg>
                                            <span>Fast Delivery</span>
                                        </div>
                                        <div class="flex items-center">
                                            <svg class="w-4 h-4 mr-2 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
                                            </svg>
                                            <span>Easy Returns</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        // Close modal events
        document.getElementById('close-cart').addEventListener('click', () => this.close());
        document.getElementById('continue-shopping').addEventListener('click', () => this.close());
        document.getElementById('continue-shopping-btn').addEventListener('click', () => this.close());
        
        // Close on backdrop click
        document.getElementById('cart-modal').addEventListener('click', (e) => {
            if (e.target.id === 'cart-modal') {
                this.close();
            }
        });
        
        // Checkout buttons
        document.getElementById('whatsapp-checkout').addEventListener('click', () => this.checkoutViaWhatsApp());
        document.getElementById('place-order').addEventListener('click', () => this.placeOrder());
        
        // Payment method change
        document.querySelectorAll('input[name="payment"]').forEach(radio => {
            radio.addEventListener('change', () => this.updatePaymentMethod());
        });
    }
    
    open() {
        this.loadCart();
        this.renderCart();
        document.getElementById('cart-modal').classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        this.isOpen = true;
    }
    
    close() {
        document.getElementById('cart-modal').classList.add('hidden');
        document.body.style.overflow = '';
        this.isOpen = false;
    }
    
    loadCart() {
        // Clear any fake/test data first
        let storedCart = JSON.parse(localStorage.getItem('cart') || '[]');
        
        // Filter out any invalid or fake items
        this.cart = storedCart.filter(item => 
            item && 
            item.id && 
            item.name && 
            item.price && 
            typeof item.price === 'number' && 
            item.price > 0
        );
        
        // If cart was cleaned, save the cleaned version
        if (this.cart.length !== storedCart.length) {
            localStorage.setItem('cart', JSON.stringify(this.cart));
        }
        
        this.calculateTotal();
    }
    
    calculateTotal() {
        this.total = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        
        // Update UI
        document.getElementById('subtotal').textContent = `₹${this.total}`;
        document.getElementById('total-amount').textContent = `₹${this.total}`;
        
        // Free delivery logic
        const deliveryCost = document.getElementById('delivery-cost');
        if (this.total >= 999) {
            deliveryCost.textContent = 'FREE';
            deliveryCost.className = 'text-green-600';
        } else {
            const deliveryFee = 50;
            deliveryCost.textContent = `₹${deliveryFee}`;
            deliveryCost.className = 'text-gray-600';
            document.getElementById('total-amount').textContent = `₹${this.total + deliveryFee}`;
        }
    }
    
    renderCart() {
        const container = document.getElementById('cart-items');
        const emptyState = document.getElementById('empty-cart');
        
        if (this.cart.length === 0) {
            container.innerHTML = '';
            emptyState.classList.remove('hidden');
            return;
        }
        
        emptyState.classList.add('hidden');
        
        container.innerHTML = this.cart.map(item => this.createCartItem(item)).join('');
        this.setupCartItemListeners();
    }
    
    createCartItem(item) {
        const discountPercent = item.originalPrice > item.price ? 
            Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100) : 0;
        
        return `
            <div class="cart-item flex items-start space-x-4 py-4 border-b" data-id="${item.id}">
                <img src="${item.image || item.images?.[0] || 'https://via.placeholder.com/80'}" 
                     alt="${item.name}" class="w-20 h-20 object-cover rounded">
                
                <div class="flex-1 min-w-0">
                    <h4 class="font-medium text-gray-900 truncate">${item.name}</h4>
                    <p class="text-sm text-gray-600 mt-1">${item.brand || ''}</p>
                    
                    <div class="flex items-center space-x-2 mt-2">
                        <span class="font-semibold text-gray-900">₹${item.price}</span>
                        ${item.originalPrice > item.price ? 
                            `<span class="text-sm text-gray-500 line-through">₹${item.originalPrice}</span>
                             <span class="text-xs bg-red-100 text-red-600 px-2 py-1 rounded">${discountPercent}% OFF</span>` : ''
                        }
                    </div>
                </div>
                
                <div class="flex flex-col items-end space-y-2">
                    <button class="remove-item text-gray-400 hover:text-red-500" data-id="${item.id}">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                    </button>
                    
                    <div class="flex items-center border rounded">
                        <button class="qty-decrease p-1 hover:bg-gray-100" data-id="${item.id}">-</button>
                        <span class="px-3 py-1 border-l border-r quantity">${item.quantity}</span>
                        <button class="qty-increase p-1 hover:bg-gray-100" data-id="${item.id}">+</button>
                    </div>
                    
                    <div class="text-sm font-medium">₹${item.price * item.quantity}</div>
                </div>
            </div>
        `;
    }
    
    setupCartItemListeners() {
        // Remove item buttons
        document.querySelectorAll('.remove-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const itemId = parseInt(e.target.closest('button').dataset.id);
                this.removeItem(itemId);
            });
        });
        
        // Quantity buttons
        document.querySelectorAll('.qty-decrease').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const itemId = parseInt(e.target.dataset.id);
                this.updateQuantity(itemId, -1);
            });
        });
        
        document.querySelectorAll('.qty-increase').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const itemId = parseInt(e.target.dataset.id);
                this.updateQuantity(itemId, 1);
            });
        });
    }
    
    removeItem(itemId) {
        this.cart = this.cart.filter(item => item.id !== itemId);
        this.saveCart();
        this.renderCart();
        this.updateCartCount();
        this.showNotification('Item removed from cart', 'info');
    }
    
    updateQuantity(itemId, change) {
        const item = this.cart.find(item => item.id === itemId);
        if (!item) return;
        
        item.quantity += change;
        
        if (item.quantity <= 0) {
            this.removeItem(itemId);
            return;
        }
        
        // Check stock limit
        const maxStock = item.stockCount || 10;
        if (item.quantity > maxStock) {
            item.quantity = maxStock;
            this.showNotification(`Maximum ${maxStock} items available`, 'warning');
        }
        
        this.saveCart();
        this.renderCart();
        this.updateCartCount();
    }
    
    saveCart() {
        localStorage.setItem('cart', JSON.stringify(this.cart));
        this.calculateTotal();
    }
    
    updateCartCount() {
        const totalItems = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        const cartCountElements = document.querySelectorAll('#cart-count');
        cartCountElements.forEach(element => {
            element.textContent = totalItems;
        });
    }
    
    validateCheckoutForm() {
        const name = document.getElementById('customer-name').value.trim();
        const phone = document.getElementById('customer-phone').value.trim();
        const address = document.getElementById('customer-address').value.trim();
        
        if (!name) {
            this.showNotification('Please enter your name', 'error');
            return false;
        }
        
        if (!phone || phone.length < 10) {
            this.showNotification('Please enter a valid phone number', 'error');
            return false;
        }
        
        if (!address) {
            this.showNotification('Please enter delivery address', 'error');
            return false;
        }
        
        return true;
    }
    
    checkoutViaWhatsApp() {
        if (this.cart.length === 0) {
            this.showNotification('Your cart is empty', 'error');
            return;
        }
        
        if (!this.validateCheckoutForm()) return;
        
        const customerInfo = this.getCustomerInfo();
        const paymentMethod = document.querySelector('input[name="payment"]:checked').value;
        
        let message = `🛒 *Order Details*\n\n`;
        message += `👤 *Customer:* ${customerInfo.name}\n`;
        message += `📱 *Phone:* ${customerInfo.phone}\n`;
        message += `📍 *Address:* ${customerInfo.address}\n`;
        message += `💳 *Payment:* ${this.getPaymentMethodName(paymentMethod)}\n\n`;
        
        message += `📦 *Items:*\n`;
        this.cart.forEach((item, index) => {
            message += `${index + 1}. ${item.name}\n`;
            message += `   ₹${item.price} × ${item.quantity} = ₹${item.price * item.quantity}\n\n`;
        });
        
        const deliveryFee = this.total >= 999 ? 0 : 50;
        message += `💰 *Subtotal:* ₹${this.total}\n`;
        message += `🚚 *Delivery:* ${deliveryFee === 0 ? 'FREE' : '₹' + deliveryFee}\n`;
        message += `💵 *Total:* ₹${this.total + deliveryFee}\n\n`;
        message += `Please confirm this order. Thank you! 🙏`;
        
        const whatsappUrl = `https://wa.me/916202815368?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');
        
        // Clear cart after successful order
        this.clearCart();
        this.close();
        this.showNotification('Order sent via WhatsApp! We will contact you shortly.', 'success');
    }
    
    async placeOrder() {
        if (this.cart.length === 0) {
            this.showNotification('Your cart is empty', 'error');
            return;
        }
        
        if (!this.validateCheckoutForm()) return;
        
        const customerInfo = this.getCustomerInfo();
        const paymentMethod = document.querySelector('input[name="payment"]:checked').value;
        
        const orderData = {
            customer: customerInfo,
            items: this.cart,
            payment: paymentMethod,
            subtotal: this.total,
            deliveryFee: this.total >= 999 ? 0 : 50,
            total: this.total + (this.total >= 999 ? 0 : 50),
            timestamp: new Date().toISOString()
        };
        
        try {
            // Try to submit order via API
            if (window.ResilienceManager) {
                const response = await window.ResilienceManager.callWithCircuitBreaker(
                    'order-service',
                    () => fetch('/api/orders', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(orderData)
                    })
                );
                
                if (response && response.ok) {
                    const result = await response.json();
                    this.handleOrderSuccess(result);
                    return;
                }
            }
            
            // Fallback: Save order locally and redirect to WhatsApp
            this.saveOrderLocally(orderData);
            this.showNotification('Order saved! Redirecting to WhatsApp for confirmation...', 'info');
            setTimeout(() => this.checkoutViaWhatsApp(), 1500);
            
        } catch (error) {
            console.error('Order submission failed:', error);
            this.showNotification('Order failed. Please try WhatsApp checkout.', 'error');
        }
    }
    
    handleOrderSuccess(result) {
        this.clearCart();
        this.close();
        this.showNotification(`Order placed successfully! Order ID: ${result.orderId}`, 'success');
        
        // Redirect to order confirmation page if it exists
        if (result.orderId) {
            setTimeout(() => {
                window.location.href = `order-confirmation.html?id=${result.orderId}`;
            }, 2000);
        }
    }
    
    saveOrderLocally(orderData) {
        let orders = JSON.parse(localStorage.getItem('orders') || '[]');
        orderData.id = Date.now().toString();
        orders.push(orderData);
        localStorage.setItem('orders', JSON.stringify(orders));
    }
    
    getCustomerInfo() {
        return {
            name: document.getElementById('customer-name').value.trim(),
            phone: document.getElementById('customer-phone').value.trim(),
            address: document.getElementById('customer-address').value.trim()
        };
    }
    
    getPaymentMethodName(method) {
        const methods = {
            'cod': 'Cash on Delivery',
            'upi': 'UPI Payment',
            'paytm': 'Paytm Wallet'
        };
        return methods[method] || method;
    }
    
    updatePaymentMethod() {
        const selectedMethod = document.querySelector('input[name="payment"]:checked').value;
        
        // Update UI based on payment method
        const placeOrderBtn = document.getElementById('place-order');
        
        switch (selectedMethod) {
            case 'cod':
                placeOrderBtn.textContent = 'Place Order (COD)';
                break;
            case 'upi':
                placeOrderBtn.textContent = 'Pay with UPI';
                break;
            case 'paytm':
                placeOrderBtn.textContent = 'Pay with Paytm';
                break;
        }
    }
    
    clearCart() {
        this.cart = [];
        localStorage.removeItem('cart');
        this.updateCartCount();
        this.renderCart();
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
                if (document.body.contains(notification)) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
}

// Global cart modal instance
window.cartModal = new CartModal();

// Global function to open cart
window.openCartModal = () => {
    window.cartModal.open();
};

// Initialize cart count on page load
document.addEventListener('DOMContentLoaded', () => {
    // Clear any fake/invalid cart data on startup
    let cart = JSON.parse(localStorage.getItem('cart') || '[]');
    const cleanCart = cart.filter(item => 
        item && 
        item.id && 
        item.name && 
        item.price && 
        typeof item.price === 'number' && 
        item.price > 0
    );
    
    if (cleanCart.length !== cart.length) {
        localStorage.setItem('cart', JSON.stringify(cleanCart));
        console.log('Cleaned cart data');
    }
    
    window.cartModal.updateCartCount();
    
    // Add click listener to cart buttons
    document.querySelectorAll('#cart-btn').forEach(btn => {
        btn.addEventListener('click', () => window.openCartModal());
    });
});