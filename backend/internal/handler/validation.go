package handler

import (
	"regexp"
	"strings"
	"unicode/utf8"
)

var (
	usernameRe = regexp.MustCompile(`^[a-z0-9_.]{3,32}$`)
	phoneRe    = regexp.MustCompile(`^(\+62|62|0)8[0-9]{8,12}$`)
)

// normalizeUsername: huruf kecil + trim, agar "Budi" dan "budi" tidak jadi dua akun.
func normalizeUsername(s string) string {
	return strings.ToLower(strings.TrimSpace(s))
}

// normalizePhone menerima 08xx / 628xx / +628xx (boleh berspasi atau tanda hubung)
// dan menyimpannya dalam bentuk +628xx. ok=false bila bukan nomor HP Indonesia.
func normalizePhone(s string) (string, bool) {
	s = strings.NewReplacer(" ", "", "-", "").Replace(strings.TrimSpace(s))
	if !phoneRe.MatchString(s) {
		return "", false
	}
	switch {
	case strings.HasPrefix(s, "+62"):
		return s, true
	case strings.HasPrefix(s, "62"):
		return "+" + s, true
	default: // diawali 0
		return "+62" + s[1:], true
	}
}

func runeLen(s string) int { return utf8.RuneCountInString(s) }

// escapeLike meng-escape karakter spesial pola LIKE agar pencarian "50%" tidak jadi wildcard.
func escapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}
