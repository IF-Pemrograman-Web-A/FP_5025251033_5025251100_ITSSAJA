package auth

import (
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const secret = "0123456789abcdef0123456789abcdef"

func TestRoundTrip(t *testing.T) {
	tok, err := NewToken(secret, 42, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	id, err := ParseToken(secret, tok)
	if err != nil || id != 42 {
		t.Fatalf("ParseToken = (%d, %v)", id, err)
	}
}

func TestRejects(t *testing.T) {
	good, _ := NewToken(secret, 1, time.Hour)
	expired, _ := NewToken(secret, 1, -time.Minute)
	other, _ := NewToken("another-secret-another-secret-123456", 1, time.Hour)
	none, _ := jwt.NewWithClaims(jwt.SigningMethodNone, jwt.RegisteredClaims{
		Subject: "1", ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
	}).SignedString(jwt.UnsafeAllowNoneSignatureType)
	noExp, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.RegisteredClaims{Subject: "1"}).SignedString([]byte(secret))

	for name, tok := range map[string]string{
		"expired": expired, "wrong secret": other, "alg none": none, "no exp": noExp, "garbage": "abc.def.ghi", "empty": "",
	} {
		if _, err := ParseToken(secret, tok); err == nil {
			t.Errorf("%s token should be rejected", name)
		}
	}
	if _, err := ParseToken(secret, good); err != nil {
		t.Errorf("good token rejected: %v", err)
	}
}
