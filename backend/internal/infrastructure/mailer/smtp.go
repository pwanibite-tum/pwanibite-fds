package mailer

import (
	"bytes"
	"fmt"
	"html/template"
	"log/slog"
	"net/smtp"
	"strings"
	"time"
)

type Client struct {
	Host string
	Port string
	User string
	Pass string
	From string
}

type ReceiptItem struct {
	Name       string
	Quantity   int
	UnitPrice  float64
	LineTotal  float64
}

type OrderReceiptData struct {
	OrderID         string
	ShortOrderID    string
	CustomerName    string
	CustomerEmail   string
	RestaurantName  string
	DeliveryAddress string
	MpesaReceipt    string
	SubtotalKES     float64
	DeliveryFeeKES  float64
	TotalKES        float64
	PaidAt          string
	Items           []ReceiptItem
}

func NewClient(host, port, user, pass, from string) *Client {
	if host == "" {
		host = "smtp.gmail.com"
	}
	if port == "" {
		port = "587"
	}
	if from == "" {
		from = user
	}
	return &Client{
		Host: strings.TrimSpace(host),
		Port: strings.TrimSpace(port),
		User: strings.TrimSpace(user),
		Pass: strings.TrimSpace(pass),
		From: strings.TrimSpace(from),
	}
}

const receiptHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>PwaniBite Order Receipt</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <!-- Header -->
          <tr>
            <td style="background:#037b90;padding:28px 32px;color:#ffffff;">
              <div style="font-size:22px;font-weight:800;letter-spacing:-0.3px;">PwaniBite FDS</div>
              <div style="font-size:13px;opacity:0.9;margin-top:4px;">Thanks for ordering, {{.CustomerName}}! Here is your official digital receipt.</div>
            </td>
          </tr>

          <!-- Paid Summary Banner -->
          <tr>
            <td style="padding:24px 32px 16px 32px;border-bottom:1px solid #f1f5f9;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="display:inline-block;background:#dcfce7;color:#166534;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;text-transform:uppercase;">Paid via M-Pesa</span>
                    <div style="font-size:28px;font-weight:800;color:#0f172a;margin-top:8px;">KES {{printf "%.2f" .TotalKES}}</div>
                  </td>
                  <td align="right" style="vertical-align:top;font-size:12px;color:#64748b;">
                    <div><strong>Order #{{.ShortOrderID}}</strong></div>
                    <div style="margin-top:4px;">M-Pesa Ref: <strong style="color:#0f172a;">{{.MpesaReceipt}}</strong></div>
                    <div style="margin-top:4px;">{{.PaidAt}}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Restaurant & Delivery Details -->
          <tr>
            <td style="padding:18px 32px;background:#f8fafc;border-bottom:1px solid #f1f5f9;font-size:13px;">
              <div style="margin-bottom:6px;"><strong style="color:#037b90;">Eatery:</strong> {{.RestaurantName}}</div>
              <div><strong style="color:#037b90;">Delivering To:</strong> {{.DeliveryAddress}}</div>
            </td>
          </tr>

          <!-- Itemized Breakdown -->
          <tr>
            <td style="padding:24px 32px;">
              <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:12px;text-transform:uppercase;letter-spacing:0.4px;">Order Summary</div>
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
                {{range .Items}}
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;">
                    <span style="display:inline-block;min-width:24px;font-weight:700;color:#ff7f50;">{{.Quantity}}x</span>
                    {{.Name}}
                  </td>
                  <td align="right" style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-weight:600;color:#334155;">
                    KES {{printf "%.2f" .LineTotal}}
                  </td>
                </tr>
                {{end}}
              </table>

              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;font-size:14px;">
                <tr>
                  <td style="padding:4px 0;color:#64748b;">Subtotal</td>
                  <td align="right" style="padding:4px 0;color:#334155;">KES {{printf "%.2f" .SubtotalKES}}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;color:#64748b;">Delivery Fee</td>
                  <td align="right" style="padding:4px 0;color:#334155;">KES {{printf "%.2f" .DeliveryFeeKES}}</td>
                </tr>
                <tr>
                  <td style="padding:12px 0 0 0;font-size:16px;font-weight:800;color:#0f172a;border-top:2px solid #e2e8f0;">Total Paid</td>
                  <td align="right" style="padding:12px 0 0 0;font-size:16px;font-weight:800;color:#037b90;border-top:2px solid #e2e8f0;">KES {{printf "%.2f" .TotalKES}}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;line-height:1.5;">
              <div><strong>Live Tracking:</strong> Return to PwaniBite FDS to watch your rider approach in real time on the map.</div>
              <div style="margin-top:6px;">Privacy Notice (Kenya Data Protection Act, 2019): Your contact phone and delivery coordinates are automatically hidden from the rider once delivery is completed.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

var receiptTmpl = template.Must(template.New("receipt").Parse(receiptHTML))

func (c *Client) SendOrderReceipt(data OrderReceiptData) error {
	if c.User == "" || c.Pass == "" {
		slog.Warn("SMTP credentials not configured; skipping email receipt", "order_id", data.OrderID, "to", data.CustomerEmail)
		return nil
	}
	if data.PaidAt == "" {
		data.PaidAt = time.Now().Format("02 Jan 2006, 03:04 PM EAT")
	}
	if data.ShortOrderID == "" && len(data.OrderID) >= 8 {
		data.ShortOrderID = strings.ToUpper(data.OrderID[:8])
	}

	var htmlBuf bytes.Buffer
	if err := receiptTmpl.Execute(&htmlBuf, data); err != nil {
		return fmt.Errorf("render receipt template: %w", err)
	}

	subject := fmt.Sprintf("Your PwaniBite Receipt for Order #%s (KES %.0f)", data.ShortOrderID, data.TotalKES)
	headers := strings.Join([]string{
		fmt.Sprintf("From: PwaniBite Receipts <%s>", c.From),
		fmt.Sprintf("To: %s", data.CustomerEmail),
		fmt.Sprintf("Subject: %s", subject),
		"MIME-Version: 1.0",
		`Content-Type: text/html; charset="UTF-8"`,
		"",
		"",
	}, "\r\n")

	msg := append([]byte(headers), htmlBuf.Bytes()...)
	auth := smtp.PlainAuth("", c.User, c.Pass, c.Host)
	addr := fmt.Sprintf("%s:%s", c.Host, c.Port)

	if err := smtp.SendMail(addr, auth, c.From, []string{data.CustomerEmail}, msg); err != nil {
		slog.Error("failed to send receipt email", "order_id", data.OrderID, "to", data.CustomerEmail, "error", err)
		return err
	}

	slog.Info("order receipt email sent", "order_id", data.OrderID, "to", data.CustomerEmail, "mpesa_receipt", data.MpesaReceipt)
	return nil
}
