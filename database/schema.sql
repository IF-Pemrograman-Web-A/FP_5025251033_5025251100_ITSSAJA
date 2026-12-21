-- PostgreSQL. Server juga membuat tabel ini otomatis saat start.
CREATE TABLE users (id BIGSERIAL PRIMARY KEY, name VARCHAR(100) NOT NULL, username VARCHAR(32) NOT NULL,
  password_hash TEXT NOT NULL, phone VARCHAR(20) NOT NULL, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE UNIQUE INDEX idx_users_username ON users(username);

CREATE TABLE categories (id BIGSERIAL PRIMARY KEY, slug VARCHAR(30) NOT NULL, name VARCHAR(60) NOT NULL,
  created_by BIGINT, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE UNIQUE INDEX idx_categories_slug ON categories(slug);
CREATE INDEX idx_categories_created_by ON categories(created_by);

CREATE TABLE products (id BIGSERIAL PRIMARY KEY, seller_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
  category_id BIGINT NOT NULL REFERENCES categories ON DELETE RESTRICT,
  title VARCHAR(120) NOT NULL, description TEXT NOT NULL DEFAULT '', photo_url VARCHAR(255) NOT NULL DEFAULT '',
  price BIGINT NOT NULL CONSTRAINT chk_products_price CHECK (price >= 0),
  stock BIGINT NOT NULL CONSTRAINT chk_products_stock CHECK (stock >= 0),
  client_ref VARCHAR(36), created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX idx_products_seller_id ON products(seller_id);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE UNIQUE INDEX idx_products_client_ref ON products(seller_id, client_ref);

CREATE TABLE orders (id BIGSERIAL PRIMARY KEY, buyer_id BIGINT NOT NULL REFERENCES users, seller_id BIGINT NOT NULL REFERENCES users,
  payment_method VARCHAR(20) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'pending', total BIGINT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE order_items (id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES orders ON DELETE CASCADE,
  product_id BIGINT REFERENCES products ON DELETE SET NULL, title VARCHAR(120) NOT NULL, price BIGINT NOT NULL,
  quantity BIGINT NOT NULL CHECK (quantity > 0));
CREATE TABLE cart_items (id BIGSERIAL PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products ON DELETE CASCADE, quantity BIGINT NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE UNIQUE INDEX idx_cart_user_item ON cart_items(user_id, product_id);
CREATE TABLE photos (name VARCHAR(64) PRIMARY KEY, data BYTEA NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
