package handler

import "testing"

func TestNormalizePhone(t *testing.T) {
	cases := []struct {
		in   string
		want string
		ok   bool
	}{
		{"081234567890", "+6281234567890", true},
		{"0812-3456-7890", "+6281234567890", true},
		{"+62 812 3456 7890", "+6281234567890", true},
		{"6281234567890", "+6281234567890", true},
		{"021234567", "", false},         // bukan nomor seluler
		{"0812345", "", false},           // terlalu pendek
		{"08123456789012345", "", false}, // terlalu panjang
		{"abc", "", false},
		{"", "", false},
	}
	for _, c := range cases {
		got, ok := normalizePhone(c.in)
		if ok != c.ok || got != c.want {
			t.Errorf("normalizePhone(%q) = (%q, %v), want (%q, %v)", c.in, got, ok, c.want, c.ok)
		}
	}
}

func TestUsername(t *testing.T) {
	if got := normalizeUsername("  Budi_01 "); got != "budi_01" {
		t.Errorf("normalizeUsername = %q", got)
	}
	for _, bad := range []string{"ab", "has space", "UPPER", "emoji😀", "a-b"} {
		if usernameRe.MatchString(bad) {
			t.Errorf("username %q should be invalid", bad)
		}
	}
	if !usernameRe.MatchString("budi.01_x") {
		t.Error("budi.01_x should be valid")
	}
}

func TestEscapeLike(t *testing.T) {
	if got := escapeLike(`50%_\`); got != `50\%\_\\` {
		t.Errorf("escapeLike = %q", got)
	}
}
