package notify

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

func NormalizeKenyanPhone(raw string) string {
	var digits strings.Builder
	for _, r := range raw {
		if r >= '0' && r <= '9' {
			digits.WriteRune(r)
		}
	}
	s := digits.String()
	if strings.HasPrefix(s, "0") && len(s) == 10 {
		return "254" + s[1:]
	}
	if len(s) == 9 && (strings.HasPrefix(s, "7") || strings.HasPrefix(s, "1")) {
		return "254" + s
	}
	return s
}

func SendWhatsAppOrderConfirmed(data OrderEmailData) error {
	firstName := data.FirstName
	if firstName == "" {
		parts := strings.Fields(data.CustomerName)
		if len(parts) > 0 {
			firstName = parts[0]
		} else {
			firstName = "there"
		}
	}
	appURL := data.AppURL
	if appURL == "" {
		appURL = os.Getenv("FRONTEND_URL")
		if appURL == "" {
			appURL = "https://pwanibite-fds.vercel.app"
		}
	}

	imageURL := data.RestaurantImageURL
	if imageURL == "" && len(data.Items) > 0 {
		imageURL = data.Items[0].ImageURL
	}

	caption := fmt.Sprintf(
		"Hi %s 👋\n\nThank you for choosing PwaniBite! ❤️ Your order #%s from %s is confirmed and the kitchen is now carefully preparing it for you.\n\nOrder Total: %s\n\nWe'll keep you posted every step of the way. 😊\n\nView Order: %s",
		firstName,
		data.OrderNumber,
		data.RestaurantName,
		formatKES(data.TotalKES),
		appURL,
	)
	return sendWhatsAppMessage(data.CustomerPhone, caption, imageURL)
}

func SendWhatsAppOrderStatus(phone, orderNo, restaurantName, status string, totalKES int, imageURL string) error {
	appURL := os.Getenv("FRONTEND_URL")
	if appURL == "" {
		appURL = "https://pwanibite-fds.vercel.app"
	}

	var caption string
	switch strings.ToUpper(status) {
	case "IN_TRANSIT":
		caption = fmt.Sprintf(
			"✅ Your order #%s has been successfully picked up!\n\nOrder Total: %s\n\nYour rider is on the way from %s. If you have any questions, we're here to help! 🛍️\n\nView Order: %s",
			orderNo,
			formatKES(totalKES),
			restaurantName,
			appURL,
		)
	case "DELIVERED":
		caption = fmt.Sprintf(
			"🎉 Your order #%s has been delivered!\n\nOrder Total: %s\n\nThank you for ordering from %s on PwaniBite. Enjoy your meal! ❤️\n\nView Order: %s",
			orderNo,
			formatKES(totalKES),
			restaurantName,
			appURL,
		)
	default:
		return nil
	}
	return sendWhatsAppMessage(phone, caption, imageURL)
}

func sendWhatsAppMessage(rawPhone, body, imageURL string) error {
	to := NormalizeKenyanPhone(rawPhone)
	if len(to) < 11 {
		return nil
	}

	// Option A: Meta WhatsApp Business Cloud API
	phoneID := strings.TrimSpace(os.Getenv("WHATSAPP_PHONE_NUMBER_ID"))
	accessToken := strings.TrimSpace(os.Getenv("WHATSAPP_ACCESS_TOKEN"))
	if phoneID != "" && accessToken != "" {
		endpoint := fmt.Sprintf("https://graph.facebook.com/v21.0/%s/messages", phoneID)
		var payload map[string]any
		if strings.HasPrefix(imageURL, "https://") {
			payload = map[string]any{
				"messaging_product": "whatsapp",
				"to":                to,
				"type":              "image",
				"image": map[string]string{
					"link":    imageURL,
					"caption": body,
				},
			}
		} else {
			payload = map[string]any{
				"messaging_product": "whatsapp",
				"to":                to,
				"type":              "text",
				"text": map[string]any{
					"preview_url": true,
					"body":        body,
				},
			}
		}
		b, _ := json.Marshal(payload)
		req, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(b))
		if err != nil {
			return err
		}
		req.Header.Set("Authorization", "Bearer "+accessToken)
		req.Header.Set("Content-Type", "application/json")

		client := &http.Client{Timeout: 12 * time.Second}
		resp, err := client.Do(req)
		if err != nil {
			return err
		}
		defer resp.Body.Close()
		if resp.StatusCode >= 300 {
			respBody, _ := io.ReadAll(resp.Body)
			return fmt.Errorf("meta whatsapp error (%d): %s", resp.StatusCode, string(respBody))
		}
		return nil
	}

	// Option B: Twilio WhatsApp API (works cleanly with Twilio Sandbox for demos)
	twSid := strings.TrimSpace(os.Getenv("TWILIO_ACCOUNT_SID"))
	twToken := strings.TrimSpace(os.Getenv("TWILIO_AUTH_TOKEN"))
	twFrom := strings.TrimSpace(os.Getenv("TWILIO_WHATSAPP_FROM"))
	if twSid != "" && twToken != "" && twFrom != "" {
		if !strings.HasPrefix(twFrom, "whatsapp:") {
			twFrom = "whatsapp:" + twFrom
		}
		form := url.Values{}
		form.Set("From", twFrom)
		form.Set("To", "whatsapp:+"+to)
		form.Set("Body", body)
		if strings.HasPrefix(imageURL, "https://") {
			form.Set("MediaUrl", imageURL)
		}

		endpoint := fmt.Sprintf("https://api.twilio.com/2010-04-01/Accounts/%s/Messages.json", twSid)
		req, err := http.NewRequest(http.MethodPost, endpoint, strings.NewReader(form.Encode()))
		if err != nil {
			return err
		}
		req.SetBasicAuth(twSid, twToken)
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

		client := &http.Client{Timeout: 12 * time.Second}
		resp, err := client.Do(req)
		if err != nil {
			return err
		}
		defer resp.Body.Close()
		if resp.StatusCode >= 300 {
			respBody, _ := io.ReadAll(resp.Body)
			return fmt.Errorf("twilio whatsapp error (%d): %s", resp.StatusCode, string(respBody))
		}
		return nil
	}

	return nil
}
