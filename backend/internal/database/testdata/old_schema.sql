-- Skema versi sebelumnya (sebelum categories/products), untuk menguji upgrade.
CREATE TABLE users (id BIGSERIAL PRIMARY KEY, name VARCHAR(100) NOT NULL, username VARCHAR(32) NOT NULL,
  password_hash TEXT NOT NULL, phone VARCHAR(20) NOT NULL, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE UNIQUE INDEX idx_users_username ON users(username);
CREATE TABLE items (id BIGSERIAL PRIMARY KEY, seller_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL, description TEXT NOT NULL DEFAULT '', photo_url VARCHAR(255) NOT NULL DEFAULT '',
  category VARCHAR(30) NOT NULL DEFAULT 'others', price BIGINT NOT NULL CHECK (price >= 0), stock BIGINT NOT NULL CHECK (stock >= 0),
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX idx_items_seller_id ON items(seller_id);
CREATE INDEX idx_items_category ON items(category);
CREATE TABLE orders (id BIGSERIAL PRIMARY KEY, buyer_id BIGINT NOT NULL REFERENCES users, seller_id BIGINT NOT NULL REFERENCES users,
  payment_method VARCHAR(20) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'pending', total BIGINT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE order_items (id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES orders ON DELETE CASCADE,
  item_id BIGINT REFERENCES items ON DELETE SET NULL, title VARCHAR(120) NOT NULL, price BIGINT NOT NULL,
  quantity BIGINT NOT NULL CHECK (quantity > 0));
CREATE TABLE cart_items (id BIGSERIAL PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
  item_id BIGINT NOT NULL REFERENCES items ON DELETE CASCADE, quantity BIGINT NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE UNIQUE INDEX idx_cart_user_item ON cart_items(user_id, item_id);
CREATE TABLE photos (name VARCHAR(64) PRIMARY KEY, data BYTEA NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
INSERT INTO users (name,username,password_hash,phone) VALUES ('A','a','x','1'),('B','b','x','2');
INSERT INTO items (seller_id,title,category,price,stock) VALUES (1,'Buku lama','books-stationery',100,3);
INSERT INTO cart_items (user_id,item_id,quantity) VALUES (2,1,2);
INSERT INTO orders (buyer_id,seller_id,payment_method,total) VALUES (2,1,'cod',100);
INSERT INTO order_items (order_id,item_id,title,price,quantity) VALUES (1,1,'Buku lama',100,1);
