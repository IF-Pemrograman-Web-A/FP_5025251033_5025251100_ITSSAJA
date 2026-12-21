package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"net/http/cgi"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"itssaja/backend/internal/config"
	"itssaja/backend/internal/database"
	"itssaja/backend/internal/router"
)

func main() {
	_ = godotenv.Load()
	_ = godotenv.Load("../../itssaja.env") // cPanel: di luar public_html 

	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config: %v", err)
	}

	db, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("%v", err)
	}
	// cPanel menjalankan binary ini sebagai CGI: stdout hanya untuk respons.
	if os.Getenv("GATEWAY_INTERFACE") != "" {
		gin.SetMode(gin.ReleaseMode)
		gin.DefaultWriter = os.Stderr
		if os.Getenv("HTTP_AUTHORIZATION") == "" {
			os.Setenv("HTTP_AUTHORIZATION", os.Getenv("REDIRECT_HTTP_AUTHORIZATION"))
		}
		if err := cgi.Serve(router.New(db, cfg)); err != nil {
			log.Fatal(err)
		}
		return
	}
	if err := database.Migrate(db); err != nil {
		log.Fatalf("migrate: %v", err)
	}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router.New(db, cfg),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		log.Printf("ITSSaja API listening on http://localhost:%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Printf("shutdown: %v", err)
	}
}
