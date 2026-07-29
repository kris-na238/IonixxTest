import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import { splitOrder } from '../services/orderSplitter.service';
import { getExecutionTime } from '../services/marketSchedule.service';
import { orderStore } from '../services/orderStore.service';
import { NotFoundError } from '../utils/errors';
import type { CreateOrderInput, OrderHistoryQuery } from '../validators/orders.schema';
import type { Order } from '../types';

export function createOrder(req: Request, res: Response): void {
  const input = req.body as CreateOrderInput;

  const allocations = splitOrder(input);
  const now = new Date();

  const order: Order = {
    id: randomUUID(),
    orderType: input.orderType,
    totalAmount: input.amount,
    status: 'SCHEDULED',
    createdAt: now.toISOString(),
    executeAt: getExecutionTime(now).toISOString(),
    allocations,
  };

  orderStore.create(order);
  res.status(201).json(order);
}

export function listOrders(_req: Request, res: Response): void {
  const filter = (res.locals.query ?? {}) as OrderHistoryQuery;
  const orders = orderStore.list(filter);
  res.status(200).json({ count: orders.length, orders });
}

export function getOrder(req: Request, res: Response): void {
  const id = req.params.id as string;
  const order = orderStore.getById(id);
  if (!order) {
    throw new NotFoundError(`Order ${id} not found`);
  }
  res.status(200).json(order);
}
