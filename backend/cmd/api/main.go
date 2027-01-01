package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/delivery/http/handler"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/delivery/http/middleware"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/delivery/ws"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/infrastructure/mailer"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/infrastructure/mpesa"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"github.com/redis/go-redis/v9"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	_ = godotenv.Load()

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	pool, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		slog.Error("postgres init failed", "error", err)
		os.Exit(1)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		slog.Error("postgres ping failed", "error", err)
		os.Exit(1)
	}

	redisOpt, err := redis.ParseURL(os.Getenv("REDIS_URL"))
	if err != nil {
		slog.Error("invalid redis url", "error", err)
		os.Exit(1)
	}
	rdb := redis.NewClient(redisOpt)
	defer rdb.Close()
	if err := rdb.Ping(ctx).Err(); err != nil {
		slog.Error("redis ping failed", "error", err)
		os.Exit(1)
	}

	hub := ws.NewHub()
	mpesaClient := mpesa.NewClient(
		os.Getenv("MPESA_SIMULATION_MODE") != "false",
		os.Getenv("MPESA_CONSUMER_KEY"),
		os.Getenv("MPESA_CONSUMER_SECRET"),
		os.Getenv("MPESA_PASSKEY"),
		os.Getenv("MPESA_SHORTCODE"),
		os.Getenv("MPESA_CALLBACK_URL"),
	)
	mailClient := mailer.NewClient(
		os.Getenv("SMTP_HOST"),
		os.Getenv("SMTP_PORT"),
		os.Getenv("SMTP_USER"),
		os.Getenv("SMTP_PASS"),
		os.Getenv("SMTP_FROM"),
	)

	h := &handler.Handler{
		DB:           pool,
		Redis:        rdb,
		Hub:          hub,
		Mpesa:        mpesaClient,
		Mailer:       mailClient,
		AccessSecret: os.Getenv("JWT_ACCESS_SECRET"),
		UploadDir:    "./uploads",
	}

	r := gin.Default()
	r.Use(middleware.SecurityHeaders())
	r.Use(middleware.CORS(os.Getenv("CORS_ORIGIN")))
	r.Static("/uploads", "./uploads")

	r.GET("/healthz", func(c *gin.Context) {
		if pool.Ping(c.Request.Context()) != nil || rdb.Ping(c.Request.Context()).Err() != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "degraded"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ok", "db": "postgresql+postgis", "cache": "redis"})
	})

	r.GET("/ws", func(c *gin.Context) {
		room := c.Query("room")
		if room == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "room query param required"})
			return
		}
		hub.ServeWS(c.Writer, c.Request, room)
	})

	api := r.Group("/api/v1")
	{
		api.POST("/auth/register", h.Register)
		api.POST("/auth/login", h.Login)
		api.GET("/restaurants", h.ListRestaurants)
		api.GET("/restaurants/:id", h.GetRestaurant)
		api.GET("/restaurants/:id/menu", h.ListMenu)

		api.POST("/payments/mpesa/callback", h.MpesaCallback)
		api.POST("/dev/mpesa/simulate-callback", h.SimulateMpesaCallback)

		auth := api.Group("")
		auth.Use(middleware.AuthRequired(h.AccessSecret))
		{
			auth.GET("/auth/me", h.Me)
			auth.PATCH("/auth/profile", h.UpdateProfile)
			auth.PATCH("/auth/password", h.ChangePassword)
			auth.DELETE("/auth/account", h.DeleteAccount)
			auth.POST("/uploads", h.UploadImage)
			auth.POST("/orders", h.CreateOrder)
			auth.GET("/orders", h.ListOrders)
			auth.GET("/payments/mpesa/status/:checkoutRequestId", h.QueryMpesaStatus)
			auth.POST("/reviews", h.CreateReview)
			auth.POST("/orders/card", h.CreateCardOrder)
			auth.POST("/support-tickets", h.CreateSupportTicket)
			auth.GET("/support-tickets", h.ListSupportTickets)

			auth.GET("/vendor/restaurant", h.GetMyRestaurant)
			auth.PUT("/vendor/restaurant", h.UpsertMyRestaurant)
			auth.POST("/vendor/menu", middleware.RequireRoles("vendor", "admin"), h.CreateMenuItem)
			auth.PATCH("/vendor/menu/:id/stock", middleware.RequireRoles("vendor", "admin"), h.ToggleMenuStock)
			auth.GET("/vendor/analytics", middleware.RequireRoles("vendor", "admin"), h.VendorAnalytics)

			auth.PATCH("/orders/:id/status", middleware.RequireRoles("vendor", "rider", "admin"), h.UpdateOrderStatus)
			auth.POST("/rider/location", middleware.RequireRoles("rider", "admin"), h.UpdateRiderLocation)
		}
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	srv := &http.Server{Addr: ":" + port, Handler: r, ReadHeaderTimeout: 5 * time.Second}

	go func() {
		slog.Info("TUM Food Delivery Go API live", "port", port, "mpesa_simulation", mpesaClient.SimulationMode)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			slog.Error("server stopped", "error", err)
			os.Exit(1)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	shutCtx, shutCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutCancel()
	_ = srv.Shutdown(shutCtx)
}
