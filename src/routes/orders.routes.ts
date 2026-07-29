import { Router } from 'express';
import { createOrder, getOrder, listOrders } from '../controllers/orders.controller';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import { createOrderSchema, orderHistoryQuerySchema } from '../validators/orders.schema';

export const ordersRouter = Router();

// Splits an amount across a model portfolio and schedules the resulting order.
ordersRouter.post('/', validateBody(createOrderSchema), createOrder);

// Historic orders, optionally filtered by symbol / orderType / date range.
ordersRouter.get('/', validateQuery(orderHistoryQuerySchema), listOrders);

ordersRouter.get('/:id', getOrder);
