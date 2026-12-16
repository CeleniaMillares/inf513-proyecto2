import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || __ENV.API_URL || 'http://host.docker.internal:8001';

export const options = {
  vus: 50,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<3000'],
    http_req_failed: ['rate<0.05'],
  },
};

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/api/login`,
    JSON.stringify({
      ci: __ENV.TEST_CI || '12345678',
      password: __ENV.TEST_PASSWORD || 'admin123',
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    }
  );

  check(loginRes, {
    'setup login status 200': (r) => r.status === 200,
    'setup login tiene token': (r) => Boolean(r.json('token')),
  });

  return { token: loginRes.json('token') || '' };
}

export default function (data) {
  const headersAuth = {
    Accept: 'application/json',
    Authorization: `Bearer ${data.token}`,
  };

  const expRes = http.get(`${BASE_URL}/api/expedientes`, { headers: headersAuth });
  check(expRes, {
    'GET /api/expedientes 200': (r) => r.status === 200,
  });

  const catRes = http.get(`${BASE_URL}/api/catalogo/carreras`, {
    headers: { Accept: 'application/json' },
  });
  check(catRes, {
    'GET /api/catalogo/carreras 200': (r) => r.status === 200,
  });

  sleep(0.5);
}
