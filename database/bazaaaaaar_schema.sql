-- BazaaaaaarOne Database Schema
-- E-commerce platform for Toys, Kids Clothing, Gifts, Home & Festive Items

CREATE DATABASE bazaaaaaar_one;
USE bazaaaaaar_one;

-- Categories table
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    image_url VARCHAR(255),
    icon_class VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Products table
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    short_description VARCHAR(500),
    category_id INT NOT NULL,
    supplier_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    margin DECIMAL(10,2) NOT NULL DEFAULT 100,
    selling_price DECIMAL(10,2) GENERATED ALWAYS AS (supplier_price + margin) STORED,
    supplier_link VARCHAR(500),
    age_range VARCHAR(20),
    stock_status ENUM('in_stock', 'out_of_stock', 'limited') DEFAULT 'in_stock',
    stock_quantity INT DEFAULT 0,
    is_featured BOOLEAN DEFAULT FALSE,
    is_bestseller BOOLEAN DEFAULT FALSE,
    is_new BOOLEAN DEFAULT FALSE,
    is_festive_special BOOLEAN DEFAULT FALSE,
    weight DECIMAL(8,2) DEFAULT 0,
    dimensions VARCHAR(100),
    brand VARCHAR(100),
    sku VARCHAR(100) UNIQUE,
    meta_title VARCHAR(255),
    meta_description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    views_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
    INDEX idx_category (category_id),
    INDEX idx_price (selling_price),
    INDEX idx_age_range (age_range),
    INDEX idx_featured (is_featured),
    INDEX idx_active (is_active)
);

-- Product images table
CREATE TABLE product_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    image_url VARCHAR(255) NOT NULL,
    alt_text VARCHAR(255),
    is_primary BOOLEAN DEFAULT FALSE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    INDEX idx_product (product_id)
);

-- Orders table
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(20) UNIQUE NOT NULL,
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(15) NOT NULL,
    customer_email VARCHAR(100),
    shipping_address TEXT NOT NULL,
    order_total DECIMAL(10,2) NOT NULL,
    order_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') DEFAULT 'pending',
    payment_method ENUM('cod', 'upi', 'paytm', 'whatsapp') DEFAULT 'whatsapp',
    payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
    whatsapp_message TEXT,
    notes TEXT,
    admin_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_status (order_status),
    INDEX idx_phone (customer_phone),
    INDEX idx_date (created_at)
);

-- Order items table
CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    product_title VARCHAR(255) NOT NULL,
    product_price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    total_price DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    INDEX idx_order (order_id),
    INDEX idx_product (product_id)
);

-- Banners table for homepage and promotional content
CREATE TABLE banners (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    subtitle VARCHAR(300),
    image_url VARCHAR(255) NOT NULL,
    link_url VARCHAR(255),
    button_text VARCHAR(50),
    position ENUM('hero', 'category', 'festival', 'footer') DEFAULT 'hero',
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    start_date DATE,
    end_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_position (position),
    INDEX idx_active (is_active)
);

-- Festival products table for special curated collections
CREATE TABLE festival_collections (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    image_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Many-to-many relationship between festivals and products
CREATE TABLE festival_products (
    festival_id INT NOT NULL,
    product_id INT NOT NULL,
    sort_order INT DEFAULT 0,
    PRIMARY KEY (festival_id, product_id),
    FOREIGN KEY (festival_id) REFERENCES festival_collections(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Admin users table
CREATE TABLE admin_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(100) NOT NULL,
    full_name VARCHAR(100),
    role ENUM('admin', 'manager', 'editor') DEFAULT 'editor',
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Site settings table
CREATE TABLE site_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type ENUM('text', 'number', 'boolean', 'json') DEFAULT 'text',
    description VARCHAR(255),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default categories
INSERT INTO categories (name, slug, description, icon_class, sort_order) VALUES
('Toys & Games', 'toys-games', 'Fun and educational toys for all ages', 'fas fa-gamepad', 1),
('Kids Clothing', 'kids-clothing', 'Stylish and comfortable clothing for children', 'fas fa-tshirt', 2),
('Gifts & Party Supplies', 'gifts-party', 'Perfect gifts and party essentials', 'fas fa-gift', 3),
('Nursery & Baby Gear', 'nursery-baby', 'Everything for your little one', 'fas fa-baby', 4),
('School Supplies', 'school-supplies', 'Educational materials and school essentials', 'fas fa-graduation-cap', 5),
('Educational Products', 'educational', 'Learning made fun and engaging', 'fas fa-book', 6),
('Festival Finds', 'festival-finds', 'Celebrate every utsav with our festive collection', 'fas fa-star', 7),
('Deals & New Arrivals', 'deals-new', 'Latest products and amazing deals', 'fas fa-tags', 8);

-- Insert default festival collections
INSERT INTO festival_collections (name, description, is_active, sort_order) VALUES
('Diwali Collection', 'Celebrate the festival of lights with our curated Diwali products', TRUE, 1),
('Ganesh Chaturthi', 'Lord Ganesha idols and festive decorations', TRUE, 2),
('Durga Puja', 'Celebrate Maa Durga with traditional items', TRUE, 3),
('Christmas Gifts', 'Spread joy with our Christmas gift collection', TRUE, 4),
('New Year Specials', 'Ring in the new year with style', TRUE, 5);

-- Insert default site settings
INSERT INTO site_settings (setting_key, setting_value, setting_type, description) VALUES
('site_name', 'BazaaaaaarOne', 'text', 'Website name'),
('site_tagline', 'Celebrate Every Utsav with BazaaaaaarOne', 'text', 'Main tagline'),
('whatsapp_number', '+919876543210', 'text', 'WhatsApp business number'),
('free_delivery_threshold', '499', 'number', 'Minimum order for free delivery'),
('default_margin', '100', 'number', 'Default margin for new products'),
('cod_available', 'true', 'boolean', 'Cash on delivery availability'),
('instagram_url', '', 'text', 'Instagram profile URL'),
('facebook_url', '', 'text', 'Facebook page URL'),
('email_contact', 'hello@bazaaaaaar.com', 'text', 'Contact email'),
('store_address', 'Delhi/NCR, India', 'text', 'Store location');

-- Insert default admin user (password: admin123)
INSERT INTO admin_users (username, password_hash, email, full_name, role) VALUES
('admin', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin@bazaaaaaar.com', 'Admin User', 'admin');

-- Create indexes for better performance
CREATE INDEX idx_products_category_active ON products(category_id, is_active);
CREATE INDEX idx_products_featured_active ON products(is_featured, is_active);
CREATE INDEX idx_products_festive_active ON products(is_festive_special, is_active);
CREATE INDEX idx_orders_date_status ON orders(created_at, order_status);