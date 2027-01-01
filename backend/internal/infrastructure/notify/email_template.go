package notify

import (
	"bytes"
	"encoding/json"
	"fmt"
	"html/template"
	"io"
	"net/http"
	"net/smtp"
	"os"
	"strings"
	"time"
)

type OrderItemData struct {
	Name         string
	ImageURL     string
	Quantity     int
	UnitPriceKES int
	LineTotalKES int
}

type OrderEmailData struct {
	OrderNumber        string
	CustomerName       string
	FirstName          string
	CustomerEmail      string
	CustomerPhone      string
	RestaurantName     string
	RestaurantImageURL string
	DeliveryAddress    string
	PaymentMethod      string
	PaymentReceipt     string
	SubtotalKES        int
	DeliveryFeeKES     int
	TotalKES           int
	AppURL             string
	SupportWhatsAppURL string
	Year               int
	Items              []OrderItemData
}

func formatKES(amount int) string {
	s := fmt.Sprintf("%d", amount)
	n := len(s)
	if n <= 3 {
		return "KES " + s + ".00"
	}
	var out []byte
	rem := n % 3
	if rem > 0 {
		out = append(out, s[:rem]...)
		if n > rem {
			out = append(out, ',')
		}
	}
	for i := rem; i < n; i += 3 {
		out = append(out, s[i:i+3]...)
		if i+3 < n {
			out = append(out, ',')
		}
	}
	return "KES " + string(out) + ".00"
}

var receiptTmpl = template.Must(template.New("order_receipt").Funcs(template.FuncMap{
	"kes": formatKES,
}).Parse(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Order Confirmed - PwaniBite</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F5F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#16252B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F5F6;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E8EAEB;">
          <!-- Header Wordmark -->
          <tr>
            <td align="center" style="padding:36px 32px 12px;">
              <div style="font-size:30px;font-weight:800;letter-spacing:-0.5px;color:#163844;">PwaniBite<span style="color:#C94026;">.</span></div>
              <div style="font-size:10px;letter-spacing:2.4px;text-transform:uppercase;color:#5E6B71;margin-top:4px;font-weight:700;">COASTAL FOOD DELIVERY &bull; MOMBASA</div>
            </td>
          </tr>

          <!-- Script Thank You + Coral Checkmark Badge -->
          <tr>
            <td align="center" style="padding:14px 32px 10px;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:34px;color:#D98C6C;line-height:1.1;">Thank you!</div>
              <div style="width:52px;height:52px;border-radius:50%;background-color:#E88A65;color:#FFFFFF;font-size:26px;font-weight:700;line-height:52px;text-align:center;margin:14px auto 16px;">&#10003;</div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700;color:#16252B;">Hi {{.FirstName}},</div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;font-weight:700;color:#16252B;margin-top:4px;">Your order is confirmed!</div>
              <p style="margin:14px auto 0;max-width:460px;font-size:13px;line-height:1.6;color:#5E6B71;">
                Thank you for ordering with PwaniBite. Your freshly prepared meal from <strong style="color:#16252B;">{{.RestaurantName}}</strong> is being put together with utmost care.
              </p>
              <p style="margin:10px auto 0;max-width:460px;font-size:13px;line-height:1.6;color:#5E6B71;">
                You'll hear from us next when your rider is on the way to your door.
              </p>
            </td>
          </tr>

          <!-- Order Number & Full-Width Deep Ocean CTA -->
          <tr>
            <td align="center" style="padding:20px 32px 22px;">
              <div style="font-size:16px;font-weight:700;color:#16252B;margin-bottom:14px;">Order No. #{{.OrderNumber}}</div>
              <a href="{{.AppURL}}" style="display:block;width:100%;box-sizing:border-box;background-color:#163844;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:13px 20px;border-radius:6px;text-align:center;">
                View Order Summary
              </a>
            </td>
          </tr>

          <!-- Itemized Order Rows -->
          <tr>
            <td style="padding:4px 32px 16px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                {{range .Items}}
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid #F0F2F3;width:68px;vertical-align:top;">
                    {{if .ImageURL}}
                    <img src="{{.ImageURL}}" alt="{{.Name}}" width="58" height="58" style="width:58px;height:58px;object-fit:cover;border-radius:8px;display:block;background:#F4F5F6;" />
                    {{else}}
                    <div style="width:58px;height:58px;border-radius:8px;background:#FCE5D4;text-align:center;line-height:58px;font-size:20px;">&#127869;</div>
                    {{end}}
                  </td>
                  <td style="padding:12px 12px;border-bottom:1px solid #F0F2F3;vertical-align:top;">
                    <div style="font-size:14px;font-weight:700;color:#16252B;">{{.Name}}</div>
                    <div style="font-size:12px;color:#5E6B71;margin-top:4px;">{{kes .UnitPriceKES}}</div>
                    <div style="font-size:12px;color:#5E6B71;margin-top:2px;">Qty: {{.Quantity}}</div>
                  </td>
                  <td align="right" style="padding:12px 0;border-bottom:1px solid #F0F2F3;vertical-align:top;white-space:nowrap;font-size:14px;font-weight:700;color:#16252B;">
                    {{kes .LineTotalKES}}
                  </td>
                </tr>
                {{end}}
              </table>
            </td>
          </tr>

          <!-- Right-Aligned Totals Card -->
          <tr>
            <td style="padding:0 32px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="35%">&nbsp;</td>
                  <td width="65%" style="background-color:#F7F8F9;border-radius:8px;padding:14px 18px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:12px;color:#5E6B71;">
                      <tr>
                        <td style="padding:4px 0;">Subtotal</td>
                        <td align="right" style="padding:4px 0;color:#16252B;">{{kes .SubtotalKES}}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;">Delivery</td>
                        <td align="right" style="padding:4px 0;color:#16252B;">{{kes .DeliveryFeeKES}}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;">Tax</td>
                        <td align="right" style="padding:4px 0;color:#16252B;">Included</td>
                      </tr>
                      <tr>
                        <td style="padding:10px 0 2px;border-top:1px solid #E4E7E9;font-size:13px;font-weight:800;color:#16252B;">Total:</td>
                        <td align="right" style="padding:10px 0 2px;border-top:1px solid #E4E7E9;font-size:13px;font-weight:800;color:#16252B;">{{kes .TotalKES}}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Delivery & Billing Two-Column Details -->
          <tr>
            <td style="padding:0 32px 26px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="48%" style="vertical-align:top;padding:14px 16px;">
                    <div style="font-size:12px;font-weight:800;color:#16252B;">Delivery Address:</div>
                    <div style="font-size:12px;color:#5E6B71;margin-top:4px;line-height:1.5;">{{.DeliveryAddress}}</div>
                    <div style="font-size:12px;font-weight:800;color:#16252B;margin-top:12px;">Delivery Method</div>
                    <div style="font-size:12px;color:#5E6B71;margin-top:2px;">Express Rider Dispatch (15–25 min)</div>
                  </td>
                  <td width="4%">&nbsp;</td>
                  <td width="48%" style="vertical-align:top;background-color:#F7F8F9;border-radius:8px;padding:14px 16px;">
                    <div style="font-size:12px;font-weight:800;color:#16252B;">Customer &amp; Billing:</div>
                    <div style="font-size:12px;color:#5E6B71;margin-top:4px;line-height:1.5;">
                      {{.CustomerName}}<br />
                      {{.CustomerPhone}}<br />
                      Mombasa, Kenya
                    </div>
                    <div style="font-size:12px;font-weight:800;color:#16252B;margin-top:12px;">Payment Method:</div>
                    <div style="font-size:12px;color:#5E6B71;margin-top:2px;">
                      {{.PaymentMethod}}{{if .PaymentReceipt}} &bull; Ref {{.PaymentReceipt}}{{end}}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Any Questions CTA -->
          <tr>
            <td align="center" style="padding:8px 32px 26px;">
              <div style="width:40px;height:40px;border-radius:50%;background-color:#163844;color:#FFFFFF;font-size:20px;font-weight:800;line-height:40px;text-align:center;margin:0 auto 10px;">?</div>
              <div style="font-size:14px;font-weight:800;letter-spacing:0.6px;color:#16252B;">ANY QUESTIONS?</div>
              <p style="margin:8px auto 16px;max-width:400px;font-size:12px;line-height:1.5;color:#5E6B71;">
                If you have any further questions or issues you would like to discuss with us, get in touch below.
              </p>
              <a href="{{.SupportWhatsAppURL}}" style="display:inline-block;background-color:#163844;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:11px 32px;border-radius:999px;">
                Chat with us
              </a>
            </td>
          </tr>

          <!-- Deep Ocean Footer -->
          <tr>
            <td style="padding:0 24px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#163844;border-radius:10px;color:#FFFFFF;">
                <tr>
                  <td align="center" style="padding:22px 20px;">
                    <div style="font-size:12px;font-weight:700;color:#FCE5D4;">PwaniBite Mombasa</div>
                    <p style="margin:8px 0 6px;font-size:11px;color:#DCE5E8;">
                      You're receiving this email because you placed an order on PwaniBite.
                    </p>
                    <p style="margin:0;font-size:11px;color:#FCE5D4;">
                      Kenya Data Protection Act (2019) Compliant &bull; Privacy Policy &bull; Contact Us
                    </p>
                    <p style="margin:12px 0 0;font-size:10px;color:#A8BBC2;">
                      &copy; {{.Year}} PwaniBite Coastal Delivery. All Rights Reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`))

func RenderOrderConfirmationHTML(data OrderEmailData) (string, error) {
	if data.FirstName == "" {
		parts := strings.Fields(data.CustomerName)
		if len(parts) > 0 {
			data.FirstName = parts[0]
		} else {
			data.FirstName = "Customer"
		}
	}
	if data.AppURL == "" {
		data.AppURL = os.Getenv("FRONTEND_URL")
		if data.AppURL == "" {
			data.AppURL = "https://pwanibite-fds.vercel.app"
		}
	}
	if data.SupportWhatsAppURL == "" {
		supportNum := os.Getenv("SUPPORT_WHATSAPP_NUMBER")
		if supportNum == "" {
			supportNum = "254722486088"
		}
		data.SupportWhatsAppURL = fmt.Sprintf(
			"https://wa.me/%s?text=Hi%%20PwaniBite%%2C%%20I%%20need%%20help%%20with%%20order%%20%%23%s",
			strings.TrimPrefix(supportNum, "+"),
			data.OrderNumber,
		)
	}
	if data.Year == 0 {
		data.Year = time.Now().Year()
	}

	var buf bytes.Buffer
	if err := receiptTmpl.Execute(&buf, data); err != nil {
		return "", err
	}
	return buf.String(), nil
}

// SendOrderConfirmationEmail sends via Resend HTTP API if RESEND_API_KEY is configured,
// otherwise falls back to standard SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM).
func SendOrderConfirmationEmail(data OrderEmailData) error {
	if strings.TrimSpace(data.CustomerEmail) == "" {
		return nil
	}

	htmlBody, err := RenderOrderConfirmationHTML(data)
	if err != nil {
		return err
	}

	subject := fmt.Sprintf(
		"We've got your order number #%s. Hi %s, Your order is confirmed! Thank you for ordering with us.",
		data.OrderNumber,
		data.CustomerName,
	)

	// Option A: Resend HTTP API (recommended for Render cloud hosting)
	if resendKey := strings.TrimSpace(os.Getenv("RESEND_API_KEY")); resendKey != "" {
		from := strings.TrimSpace(os.Getenv("EMAIL_FROM"))
		if from == "" {
			from = "PwaniBite <onboarding@resend.dev>"
		}
		payload := map[string]any{
			"from":    from,
			"to":      []string{data.CustomerEmail},
			"subject": subject,
			"html":    htmlBody,
		}
		b, _ := json.Marshal(payload)
		req, err := http.NewRequest(http.MethodPost, "https://api.resend.com/emails", bytes.NewReader(b))
		if err != nil {
			return err
		}
		req.Header.Set("Authorization", "Bearer "+resendKey)
		req.Header.Set("Content-Type", "application/json")

		client := &http.Client{Timeout: 12 * time.Second}
		resp, err := client.Do(req)
		if err != nil {
			return err
		}
		defer resp.Body.Close()
		if resp.StatusCode >= 300 {
			body, _ := io.ReadAll(resp.Body)
			return fmt.Errorf("resend error (%d): %s", resp.StatusCode, string(body))
		}
		return nil
	}

	// Option B: Standard SMTP (e.g. Gmail App Password on port 587)
	host := strings.TrimSpace(os.Getenv("SMTP_HOST"))
	port := strings.TrimSpace(os.Getenv("SMTP_PORT"))
	user := strings.TrimSpace(os.Getenv("SMTP_USER"))
	pass := strings.TrimSpace(os.Getenv("SMTP_PASS"))
	from := strings.TrimSpace(os.Getenv("SMTP_FROM"))
	if host == "" || user == "" || pass == "" {
		return fmt.Errorf("email not configured (set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS)")
	}
	if port == "" {
		port = "587"
	}
	if from == "" {
		from = fmt.Sprintf("PwaniBite <%s>", user)
	}

	var msg bytes.Buffer
	msg.WriteString("From: " + from + "\r\n")
	msg.WriteString("To: " + data.CustomerEmail + "\r\n")
	msg.WriteString("Subject: " + subject + "\r\n")
	msg.WriteString("MIME-Version: 1.0\r\n")
	msg.WriteString("Content-Type: text/html; charset=\"UTF-8\"\r\n\r\n")
	msg.WriteString(htmlBody)

	auth := smtp.PlainAuth("", user, pass, host)
	return smtp.SendMail(host+":"+port, auth, user, []string{data.CustomerEmail}, msg.Bytes())
}
