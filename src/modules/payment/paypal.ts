const PAYPAL_BASE_URL =
  process.env.PAYPAL_ENV === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';

export function isPayPalConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID &&
      !process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID.includes('replace') &&
      process.env.PAYPAL_CLIENT_SECRET &&
      !process.env.PAYPAL_CLIENT_SECRET.includes('replace')
  );
}

export async function getPayPalAccessToken(): Promise<string> {
  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || '';
  const secret = process.env.PAYPAL_CLIENT_SECRET || '';
  const auth = Buffer.from(`${clientId}:${secret}`).toString('base64');

  const res = await fetch(`${PAYPAL_BASE_URL}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal auth failed: ${errText}`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export async function createPayPalOrder(params: {
  orderNumber: string;
  amountCents: number;
  currencyCode: string;
}): Promise<{ id: string; status: string }> {
  const token = await getPayPalAccessToken();
  const value = (params.amountCents / 100).toFixed(2);

  const res = await fetch(`${PAYPAL_BASE_URL}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': `eselic-create-${params.orderNumber}`,
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: params.orderNumber,
          custom_id: params.orderNumber,
          amount: {
            currency_code: params.currencyCode.toUpperCase(),
            value,
          },
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`PayPal create order error: ${await res.text()}`);
  }
  return (await res.json()) as { id: string; status: string };
}

export async function capturePayPalOrder(paypalOrderId: string) {
  const token = await getPayPalAccessToken();
  const res = await fetch(`${PAYPAL_BASE_URL}/v2/checkout/orders/${paypalOrderId}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': `eselic-capture-${paypalOrderId}`,
    },
  });

  if (!res.ok) {
    throw new Error(`PayPal capture error: ${await res.text()}`);
  }
  return res.json();
}

export async function refundPayPalCapture(captureId: string, amountCents: number, currencyCode: string) {
  const token = await getPayPalAccessToken();
  const res = await fetch(`${PAYPAL_BASE_URL}/v2/payments/captures/${captureId}/refund`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: {
        value: (amountCents / 100).toFixed(2),
        currency_code: currencyCode.toUpperCase(),
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`PayPal refund error: ${await res.text()}`);
  }
  return res.json();
}
