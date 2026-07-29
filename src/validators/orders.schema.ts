import { z } from 'zod';

const WEIGHT_SUM_TOLERANCE = 1e-6;

export const portfolioItemSchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1, 'symbol is required')
    .max(10, 'symbol must be 10 characters or fewer')
    .transform((s) => s.toUpperCase()),
  weight: z.number().gt(0, 'weight must be greater than 0').lte(1, 'weight must be at most 1'),
  price: z.number().positive('price must be greater than 0').optional(),
});

export const createOrderSchema = z
  .object({
    orderType: z.enum(['BUY', 'SELL']),
    amount: z.number().positive('amount must be greater than 0'),
    portfolio: z
      .array(portfolioItemSchema)
      .min(1, 'portfolio must contain at least one stock')
      .refine((items) => new Set(items.map((i) => i.symbol)).size === items.length, {
        message: 'portfolio contains duplicate symbols',
      }),
  })
  .refine(
    (data) => {
      const sum = data.portfolio.reduce((acc, item) => acc + item.weight, 0);
      return Math.abs(sum - 1) <= WEIGHT_SUM_TOLERANCE;
    },
    { message: 'portfolio weights must sum to 1 (100%)', path: ['portfolio'] },
  );

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderHistoryQuerySchema = z.object({
  symbol: z.string().trim().min(1).optional(),
  orderType: z.enum(['BUY', 'SELL']).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type OrderHistoryQuery = z.infer<typeof orderHistoryQuerySchema>;
