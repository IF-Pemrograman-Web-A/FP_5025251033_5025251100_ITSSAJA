-- Akun contoh, password: password123
INSERT INTO users (name,username,password_hash,phone) VALUES
('Penjual Contoh','penjual','$2y$10$LI5I0Pw5VJzX/XJf6YFfJexZrFQbVBLK1vuzjZJ8OgfU9purmhqFi','6281200000001'),('Budi','budi','$2y$10$LI5I0Pw5VJzX/XJf6YFfJexZrFQbVBLK1vuzjZJ8OgfU9purmhqFi','6281200000002');
INSERT INTO categories (slug, name) VALUES
    ('books-stationery','Books & Stationery'), ('electronics','Electronics & Gadgets'),
    ('lab-tools','Lab & Engineering Tools'), ('fashion','Fashion & Accessories'),
    ('food-drinks','Food & Beverages'), ('dorm-home','Dorm & Home Essentials'),
    ('vehicles','Vehicles & Accessories'), ('hobbies-sports','Hobbies & Sports'),
    ('merch-tickets','Merchandise & Tickets'), ('services','Services'), ('others','Others')
ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (seller_id,category_id,title,description,price,stock)
SELECT u.id, c.id, v.title, v.description, v.price, v.stock
FROM (VALUES
  ('Buku Kalkulus','Bekas, kondisi baik','books-stationery',60000,3),
  ('Kalkulator Scientific','Normal semua tombol','electronics',150000,2),
  ('Jas Lab','Ukuran L','lab-tools',75000,5)
) AS v(title,description,slug,price,stock)
JOIN categories c ON c.slug = v.slug
JOIN users u ON u.username = 'penjual';
