package database

import (
	"os"
	"testing"
)

// Database lama (tabel items + kolom category) harus naik ke skema baru tanpa kehilangan data.
// Tes ini membuat schema sendiri sehingga tidak mengganggu tes lain.
func TestUpgradeFromItemsTable(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL tidak diset")
	}
	db, err := Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, _ := db.DB()
	sqlDB.SetMaxOpenConns(1) // search_path berlaku per koneksi
	defer sqlDB.Close()
	run := func(q string) {
		t.Helper()
		if err := db.Exec(q).Error; err != nil {
			t.Fatal(err)
		}
	}
	run("DROP SCHEMA IF EXISTS upgrade_test CASCADE")
	run("CREATE SCHEMA upgrade_test")
	defer db.Exec("DROP SCHEMA upgrade_test CASCADE")
	run("SET search_path TO upgrade_test")
	old, err := os.ReadFile("testdata/old_schema.sql")
	if err != nil {
		t.Fatal(err)
	}
	run(string(old))

	for i := 0; i < 2; i++ { // start kedua harus aman
		if err := Migrate(db); err != nil {
			t.Fatalf("migrate ke-%d: %v", i+1, err)
		}
	}
	var got []string
	err = db.Raw(`SELECT p.title || '|' || c.slug || '|' || ci.quantity || '|' || oi.quantity
		FROM products p JOIN categories c ON c.id = p.category_id
		JOIN cart_items ci ON ci.product_id = p.id JOIN order_items oi ON oi.product_id = p.id`).Scan(&got).Error
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0] != "Buku lama|books-stationery|2|1" {
		t.Fatalf("data setelah upgrade = %q", got)
	}
}
