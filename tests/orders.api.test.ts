import request from 'supertest';
import { createApp } from '../src/app';
import { orderStore } from '../src/services/orderStore.service';

const app = createApp();

describe('POST /api/v1/orders', () => {
  beforeEach(() => {
    orderStore.clear();
  });

  it('creates an order and returns the amount/quantity breakdown from the PDF example', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        orderType: 'BUY',
        amount: 100,
        portfolio: [
          { symbol: 'AAPL', weight: 0.6 },
          { symbol: 'TSLA', weight: 0.4 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toEqual(expect.any(String));
    expect(res.body.status).toBe('SCHEDULED');
    expect(res.body.executeAt).toEqual(expect.any(String));
    expect(res.body.allocations).toEqual([
      expect.objectContaining({ symbol: 'AAPL', amount: 60, quantity: 0.6 }),
      expect.objectContaining({ symbol: 'TSLA', amount: 40, quantity: 0.4 }),
    ]);
  });

  it('honors a provided market price over the fixed default', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        orderType: 'BUY',
        amount: 100,
        portfolio: [{ symbol: 'AAPL', weight: 1, price: 25 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.allocations[0]).toMatchObject({ price: 25, priceSource: 'PROVIDED', quantity: 4 });
  });

  it('rejects a portfolio whose weights do not sum to 1', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        orderType: 'BUY',
        amount: 100,
        portfolio: [
          { symbol: 'AAPL', weight: 0.5 },
          { symbol: 'TSLA', weight: 0.4 },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('BadRequestError');
  });

  it('rejects duplicate symbols in a portfolio', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        orderType: 'BUY',
        amount: 100,
        portfolio: [
          { symbol: 'AAPL', weight: 0.5 },
          { symbol: 'AAPL', weight: 0.5 },
        ],
      });

    expect(res.status).toBe(400);
  });

  it('rejects a non-positive amount', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({ orderType: 'BUY', amount: 0, portfolio: [{ symbol: 'AAPL', weight: 1 }] });

    expect(res.status).toBe(400);
  });

  it('rejects an invalid orderType', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({ orderType: 'HOLD', amount: 100, portfolio: [{ symbol: 'AAPL', weight: 1 }] });

    expect(res.status).toBe(400);
  });

  it('rejects an empty portfolio', async () => {
    const res = await request(app).post('/api/v1/orders').send({ orderType: 'BUY', amount: 100, portfolio: [] });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/orders', () => {
  beforeEach(() => {
    orderStore.clear();
  });

  it('returns previously created orders, most recent first', async () => {
    await request(app)
      .post('/api/v1/orders')
      .send({ orderType: 'BUY', amount: 100, portfolio: [{ symbol: 'AAPL', weight: 1 }] });
    await request(app)
      .post('/api/v1/orders')
      .send({ orderType: 'SELL', amount: 200, portfolio: [{ symbol: 'TSLA', weight: 1 }] });

    const res = await request(app).get('/api/v1/orders');

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.orders[0].orderType).toBe('SELL');
    expect(res.body.orders[1].orderType).toBe('BUY');
  });

  it('filters historic orders by symbol and orderType', async () => {
    await request(app)
      .post('/api/v1/orders')
      .send({ orderType: 'BUY', amount: 100, portfolio: [{ symbol: 'AAPL', weight: 1 }] });
    await request(app)
      .post('/api/v1/orders')
      .send({ orderType: 'SELL', amount: 200, portfolio: [{ symbol: 'TSLA', weight: 1 }] });

    const bySymbol = await request(app).get('/api/v1/orders').query({ symbol: 'tsla' });
    expect(bySymbol.body.count).toBe(1);
    expect(bySymbol.body.orders[0].allocations[0].symbol).toBe('TSLA');

    const byType = await request(app).get('/api/v1/orders').query({ orderType: 'BUY' });
    expect(byType.body.count).toBe(1);
    expect(byType.body.orders[0].orderType).toBe('BUY');
  });

  it('returns an empty list when no orders exist', async () => {
    const res = await request(app).get('/api/v1/orders');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ count: 0, orders: [] });
  });
});

describe('GET /api/v1/orders/:id', () => {
  beforeEach(() => {
    orderStore.clear();
  });

  it('returns a single order by id', async () => {
    const created = await request(app)
      .post('/api/v1/orders')
      .send({ orderType: 'BUY', amount: 100, portfolio: [{ symbol: 'AAPL', weight: 1 }] });

    const res = await request(app).get(`/api/v1/orders/${created.body.id}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
  });

  it('returns 404 for an unknown order id', async () => {
    const res = await request(app).get('/api/v1/orders/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('NotFoundError');
  });
});

describe('GET /health', () => {
  it('reports ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
