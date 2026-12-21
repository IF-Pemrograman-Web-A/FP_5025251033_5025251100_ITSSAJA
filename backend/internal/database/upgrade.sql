-- Upgrade database lama (tabel items) ke skema categories/products.
-- Dijalankan otomatis oleh server saat start; aman diulang dan tidak berbuat apa-apa
-- pada database baru. Mode CGI/cPanel tidak menjalankan migrasi: jalankan file ini manual
-- (setelah backup).
DO $$
BEGIN
  IF to_regclass('items') IS NULL OR to_regclass('products') IS NOT NULL THEN
    RETURN;
  END IF;

  CREATE TABLE IF NOT EXISTS categories (
    id BIGSERIAL PRIMARY KEY, slug VARCHAR(30) NOT NULL, name VARCHAR(60) NOT NULL,
    created_by BIGINT, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
  CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
  INSERT INTO categories (slug, name) VALUES
    ('books-stationery','Books & Stationery'), ('electronics','Electronics & Gadgets'),
    ('lab-tools','Lab & Engineering Tools'), ('fashion','Fashion & Accessories'),
    ('food-drinks','Food & Beverages'), ('dorm-home','Dorm & Home Essentials'),
    ('vehicles','Vehicles & Accessories'), ('hobbies-sports','Hobbies & Sports'),
    ('merch-tickets','Merchandise & Tickets'), ('services','Services'), ('others','Others')
  ON CONFLICT (slug) DO NOTHING;

  ALTER TABLE items RENAME TO products;
  -- Database yang sangat lama belum punya kolom category.
  ALTER TABLE products ADD COLUMN IF NOT EXISTS category VARCHAR(30) NOT NULL DEFAULT 'others';
  ALTER TABLE products ADD COLUMN category_id BIGINT;
  UPDATE products p SET category_id = COALESCE(
    (SELECT id FROM categories c WHERE c.slug = p.category),
    (SELECT id FROM categories c WHERE c.slug = 'others'));
  ALTER TABLE products ALTER COLUMN category_id SET NOT NULL;
  ALTER TABLE products DROP COLUMN category;

  IF to_regclass('cart_items') IS NOT NULL THEN
    ALTER TABLE cart_items RENAME COLUMN item_id TO product_id;
  END IF;
  IF to_regclass('order_items') IS NOT NULL THEN
    ALTER TABLE order_items RENAME COLUMN item_id TO product_id;
  END IF;
  ALTER INDEX IF EXISTS idx_items_seller_id RENAME TO idx_products_seller_id;
END $$;
