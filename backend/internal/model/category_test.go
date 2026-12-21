package model

import "testing"

func TestSlugify(t *testing.T) {
	cases := map[string]string{
		"Alat Tulis":                 "alat-tulis",
		"  Books & Stationery  ":     "books-stationery",
		"!!!":                        "category",
		"Perlengkapan Praktikum Lab": "perlengkapan-praktikum-l",
		"abcdefghijklmnopqrstuvw xy": "abcdefghijklmnopqrstuvw",
	}
	for in, want := range cases {
		if got := Slugify(in); got != want {
			t.Errorf("Slugify(%q) = %q, want %q", in, got, want)
		}
	}
}
