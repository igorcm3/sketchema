package auth

import (
	"errors"
	"path/filepath"
	"testing"
	"time"

	"sketchema/internal/store"
)

func service(t *testing.T) *Service {
	t.Helper()
	BcryptCost = 4
	s, err := store.Open(filepath.Join(t.TempDir(), "a.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return New(s)
}

func TestRegisterLoginLogout(t *testing.T) {
	a := service(t)
	sess, err := a.Register("  Ana@Example.com ", "correct horse", "", "test")
	if err != nil {
		t.Fatal(err)
	}
	if sess.User.Email != "ana@example.com" || sess.User.Name != "ana" || len(sess.Token) < 40 {
		t.Fatalf("session = %+v", sess)
	}
	if u, err := a.Authenticate(sess.Token); err != nil || u.ID != sess.User.ID {
		t.Fatalf("authenticate = %+v %v", u, err)
	}
	if _, err := a.Login("ana@example.com", "wrong password", ""); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("wrong password: %v", err)
	}
	if _, err := a.Login("nobody@example.com", "correct horse", ""); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("unknown email: %v", err)
	}
	again, err := a.Login("ANA@example.com", "correct horse", "")
	if err != nil {
		t.Fatal(err)
	}
	if err := a.Logout(sess.Token); err != nil {
		t.Fatal(err)
	}
	if _, err := a.Authenticate(sess.Token); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("token works after logout: %v", err)
	}
	if _, err := a.Authenticate(again.Token); err != nil {
		t.Fatalf("other session ended too: %v", err)
	}
}

func TestValidation(t *testing.T) {
	a := service(t)
	var in *InputError
	for _, c := range []struct{ email, pw string }{{"not-an-email", "longenough"}, {"a@b.co", "short"}} {
		if _, err := a.Register(c.email, c.pw, "", ""); !errors.As(err, &in) {
			t.Fatalf("%v accepted: %v", c, err)
		}
	}
	a.Register("a@b.co", "longenough", "", "")
	if _, err := a.Register("A@B.co", "longenough", "", ""); !errors.As(err, &in) {
		t.Fatalf("duplicate accepted: %v", err)
	}
}

func TestExpiry(t *testing.T) {
	a := service(t)
	sess, _ := a.Register("a@b.co", "longenough", "", "")
	a.now = func() time.Time { return time.Now().Add(TokenTTL + time.Minute) }
	if _, err := a.Authenticate(sess.Token); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("expired token accepted: %v", err)
	}
}
