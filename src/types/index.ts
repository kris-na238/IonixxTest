export type OrderType = 'BUY' | 'SELL';

export interface PortfolioItemInput {
  symbol: string;
  weight: number;
  price?: number;
}

export interface OrderRequest {
  orderType: OrderType;
  amount: number;
  portfolio: PortfolioItemInput[];
}

export interface Allocation {
  symbol: string;
  weight: number;
  price: number;
  priceSource: 'PROVIDED' | 'DEFAULT';
  amount: number;
  quantity: number;
}

export type OrderStatus = 'SCHEDULED';

export interface Order {
  id: string;
  orderType: OrderType;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  executeAt: string;
  allocations: Allocation[];
}

export interface OrderHistoryFilter {
  symbol?: string;
  orderType?: OrderType;
  from?: string;
  to?: string;
}
