package mpesa

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"math"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
)

type Client struct {
	SimulationMode bool
	ConsumerKey    string
	ConsumerSecret string
	Passkey        string
	Shortcode      string
	CallbackURL    string
	HTTPClient     *http.Client
}

type STKPushResponse struct {
	MerchantRequestID string `json:"MerchantRequestID"`
	CheckoutRequestID string `json:"CheckoutRequestID"`
	ResponseCode      string `json:"ResponseCode"`
	ResponseDesc      string `json:"ResponseDescription"`
	CustomerMessage   string `json:"CustomerMessage"`
	NormalizedPhone   string `json:"normalized_phone"`
	Simulated         bool   `json:"simulated"`
}

type STKQueryResponse struct {
	ResponseCode      string `json:"ResponseCode"`
	ResponseDesc      string `json:"ResponseDescription"`
	CheckoutRequestID string `json:"CheckoutRequestID"`
	ResultCode        string `json:"ResultCode"`
	ResultDesc        string `json:"ResultDesc"`
}

var kenyanPhoneRe = regexp.MustCompile(`^254(7|1)\d{8}$`)

func NewClient(sim bool, key, secret, passkey, shortcode, callback string) *Client {
	return &Client{
		SimulationMode: sim || strings.TrimSpace(key) == "" || strings.TrimSpace(secret) == "",
		ConsumerKey:    strings.TrimSpace(key),
		ConsumerSecret: strings.TrimSpace(secret),
		Passkey:        strings.TrimSpace(passkey),
		Shortcode:      strings.TrimSpace(shortcode),
		CallbackURL:    strings.TrimSpace(callback),
		HTTPClient:     &http.Client{Timeout: 20 * time.Second},
	}
}

func NormalizePhone(phone string) string {
	p := strings.TrimSpace(phone)
	p = strings.ReplaceAll(p, "+", "")
	p = strings.ReplaceAll(p, " ", "")
	p = strings.ReplaceAll(p, "-", "")
	if (strings.HasPrefix(p, "07") || strings.HasPrefix(p, "01")) && len(p) == 10 {
		return "254" + p[1:]
	}
	if (strings.HasPrefix(p, "7") || strings.HasPrefix(p, "1")) && len(p) == 9 {
		return "254" + p
	}
	return p
}

func IsValidKenyanPhone(msisdn string) bool {
	return kenyanPhoneRe.MatchString(msisdn)
}

func (c *Client) InitiateSTKPush(ctx context.Context, phone string, amount float64, accountRef string) (*STKPushResponse, error) {
	msisdn := NormalizePhone(phone)
	if !IsValidKenyanPhone(msisdn) {
		return nil, fmt.Errorf("enter a valid Kenyan Safaricom number (e.g. 0722123456 or 254722123456), got %s", phone)
	}

	if c.SimulationMode {
		id := strings.ReplaceAll(uuid.New().String(), "-", "")[:12]
		return &STKPushResponse{
			MerchantRequestID: "MR_SIM_" + id,
			CheckoutRequestID: "ws_CO_SIM_" + id,
			ResponseCode:      "0",
			CustomerMessage:   "Demo mode: approve the simulated prompt to complete payment.",
			NormalizedPhone:   msisdn,
			Simulated:         true,
		}, nil
	}

	if !strings.HasPrefix(c.CallbackURL, "https://") {
		return nil, fmt.Errorf("MPESA_CALLBACK_URL must start with https://")
	}

	token, err := c.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	amtInt := int(math.Round(amount))
	if amtInt < 1 {
		amtInt = 1
	}

	timestamp := time.Now().Format("20060102150405")
	password := base64.StdEncoding.EncodeToString([]byte(c.Shortcode + c.Passkey + timestamp))

	body := map[string]any{
		"BusinessShortCode": c.Shortcode,
		"Password":          password,
		"Timestamp":         timestamp,
		"TransactionType":   "CustomerPayBillOnline",
		"Amount":            amtInt,
		"PartyA":            msisdn,
		"PartyB":            c.Shortcode,
		"PhoneNumber":       msisdn,
		"CallBackURL":       c.CallbackURL,
		"AccountReference":  accountRef,
		"TransactionDesc":   "PwaniBite Order",
	}
	payload, _ := json.Marshal(body)

	slog.Info("sending daraja stk push", "msisdn", msisdn, "amount", amtInt, "callback", c.CallbackURL)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		"https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
		bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	rawResp, _ := io.ReadAll(resp.Body)
	slog.Info("daraja stk push response", "status", resp.StatusCode, "body", string(rawResp))
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("Safaricom rejected STK request (%d): %s", resp.StatusCode, string(rawResp))
	}

	var result STKPushResponse
	if err := json.Unmarshal(rawResp, &result); err != nil {
		return nil, err
	}
	result.NormalizedPhone = msisdn
	result.Simulated = false
	return &result, nil
}

func (c *Client) QuerySTKStatus(ctx context.Context, checkoutRequestID string) (*STKQueryResponse, error) {
	if c.SimulationMode {
		return &STKQueryResponse{
			ResponseCode:      "0",
			CheckoutRequestID: checkoutRequestID,
			ResultCode:        "PENDING",
			ResultDesc:        "Waiting for simulated approval",
		}, nil
	}

	token, err := c.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	timestamp := time.Now().Format("20060102150405")
	password := base64.StdEncoding.EncodeToString([]byte(c.Shortcode + c.Passkey + timestamp))

	body := map[string]any{
		"BusinessShortCode": c.Shortcode,
		"Password":          password,
		"Timestamp":         timestamp,
		"CheckoutRequestID": checkoutRequestID,
	}
	payload, _ := json.Marshal(body)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		"https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query",
		bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	rawResp, _ := io.ReadAll(resp.Body)
	slog.Info("daraja stk query response", "status", resp.StatusCode, "body", string(rawResp))

	var result STKQueryResponse
	_ = json.Unmarshal(rawResp, &result)
	if resp.StatusCode >= 400 && result.ResultDesc == "" {
		// Safaricom returns 500.001.1001 while the transaction is still in progress
		if strings.Contains(string(rawResp), "being processed") {
			return &STKQueryResponse{
				CheckoutRequestID: checkoutRequestID,
				ResultCode:        "PROCESSING",
				ResultDesc:        "STK Push is still awaiting your M-Pesa PIN on your phone.",
			}, nil
		}
		return nil, fmt.Errorf("Safaricom query (%d): %s", resp.StatusCode, string(rawResp))
	}
	return &result, nil
}

func (c *Client) getAccessToken(ctx context.Context) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		"https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials", nil)
	if err != nil {
		return "", err
	}
	creds := base64.StdEncoding.EncodeToString([]byte(c.ConsumerKey + ":" + c.ConsumerSecret))
	req.Header.Set("Authorization", "Basic "+creds)

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	rawResp, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("Daraja OAuth failed (%d): %s", resp.StatusCode, string(rawResp))
	}
	var data struct {
		AccessToken string `json:"access_token"`
	}
	if err := json.Unmarshal(rawResp, &data); err != nil || data.AccessToken == "" {
		return "", fmt.Errorf("invalid OAuth response from Safaricom")
	}
	return data.AccessToken, nil
}
