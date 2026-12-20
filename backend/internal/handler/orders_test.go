package handler

import "testing"

func TestMergeLines(t *testing.T) {
	got, msg := mergeLines([]checkoutLine{{5, 2}, {7, 1}, {5, 3}})
	if msg != "" || len(got) != 2 || got[0] != (checkoutLine{5, 5}) || got[1] != (checkoutLine{7, 1}) {
		t.Fatalf("mergeLines = %v, %q", got, msg)
	}

	bad := map[string][]checkoutLine{
		"kosong":         nil,
		"item_id 0":      {{0, 1}},
		"quantity 0":     {{1, 0}},
		"quantity minus": {{1, -2}},
		"terlalu besar":  {{1, maxStock + 1}},
		"gabungan besar": {{1, maxStock}, {1, 1}},
	}
	for name, in := range bad {
		if _, msg := mergeLines(in); msg == "" {
			t.Errorf("%s: seharusnya ditolak", name)
		}
	}

	many := make([]checkoutLine, maxCheckoutLines+1)
	for i := range many {
		many[i] = checkoutLine{uint(i + 1), 1}
	}
	if _, msg := mergeLines(many); msg == "" {
		t.Error("lebih dari 50 baris seharusnya ditolak")
	}
}
