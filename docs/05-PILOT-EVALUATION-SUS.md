# Mombasa Pilot Usability Study & System Usability Scale (SUS) Instrument

## 1. Pilot Sample (TUM Tudor / Mombasa Island Corridor)
- **Customers:** 20–30 undergraduate students and staff at Technical University of Mombasa.
- **Vendors:** 3–5 independent local eatery operators near TUM Tudor.

## 2. Standardized Pilot Task Protocol
1. Register an account (observing the Kenya DPA 2019 privacy notice) and browse nearby Tudor eateries.
2. Add two items to the Basket and complete checkout (M-Pesa Express or Tokenized Card) and verify email receipt delivery.
3. *(Vendor)* Accept the paid order, toggle one item out of stock, and mark the order `READY` to trigger PostGIS rider auto-dispatch.
4. *(Rider & Customer)* Stream 5-second live GPS updates on the Leaflet map, complete delivery, confirm PII redaction, and submit a post-delivery star rating.

## 3. System Usability Scale (Brooke, 1996)
Participants rate 10 statements from `1` (Strongly Disagree) to `5` (Strongly Agree):
1. I think that I would like to use PwaniBite frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need technical support to use this system.
5. I found the various functions in PwaniBite were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using PwaniBite.
10. I needed to learn a lot of things before I could get going with this system.

**Scoring Formula:**  
`SUS = 2.5 * (sum(odd_items - 1) + sum(5 - even_items))` — **Target Benchmark:** Mean SUS `>= 75 / 100`.
