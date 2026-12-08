import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '20s', target: 50 },
    { duration: '40s', target: 100 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(50)<250', 'p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

const BASE = __ENV.API_URL || 'http://localhost:8080';

export default function () {
  const health = http.get(`${BASE}/healthz`);
  check(health, { 'healthz 200': (r) => r.status === 200 });

  const eateries = http.get(`${BASE}/api/v1/restaurants?lat=-4.0369&lng=39.6695`);
  check(eateries, { 'restaurants 200': (r) => r.status === 200 });

  const body = eateries.json();
  if (body && body.restaurants && body.restaurants.length > 0) {
    const id = body.restaurants[0].id;
    const menu = http.get(`${BASE}/api/v1/restaurants/${id}/menu`);
    check(menu, { 'menu 200': (r) => r.status === 200 });
  }
  sleep(1);
}
