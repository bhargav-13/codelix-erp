import { paymentsApi as generatedPaymentsApi, promisify } from '../lib/apiConfig';
import { apiClient } from './client';
import type {
  Payment,
  PaginatedResult,
  PaymentReceiveRequest,
  PartyLedgerResponse,
  AccountSide,
  AccountOrder,
  AccountOrderSide,
  PartyAccount,
  PartyAccountSummary,
  PaymentReceipt,
  PaymentReceiptRequest,
} from '../types';
import { PaymentStatus, PaymentFloor, BillingType } from '../types';

/* Party accounts are read with hand-written types: the generated client predates these endpoints. */

const amount = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

const sideOf = (s?: Partial<AccountSide> | null): AccountSide => ({
  opening: amount(s?.opening),
  openingDue: amount(s?.openingDue),
  billed: amount(s?.billed),
  received: amount(s?.received),
  due: amount(s?.due),
});

const summaryOf = (s?: Partial<PartyAccountSummary> | null): PartyAccountSummary => ({
  ...s,
  partyId: amount(s?.partyId),
  partyName: s?.partyName || '',
  orderCount: amount(s?.orderCount),
  official: sideOf(s?.official),
  offline: sideOf(s?.offline),
  totalDue: amount(s?.totalDue),
  aagluDue: amount(s?.aagluDue),
  chaluDue: amount(s?.chaluDue),
});

const orderSideOf = (s?: Partial<AccountOrderSide> | null): AccountOrderSide => ({
  total: amount(s?.total),
  received: amount(s?.received),
  due: amount(s?.due),
});

const orderOf = (o: Partial<AccountOrder>): AccountOrder => ({
  orderId: amount(o.orderId),
  orderDate: o.orderDate || '',
  dispatchDate: o.dispatchDate ?? null,
  floor: o.floor ?? null,
  official: orderSideOf(o.official),
  offline: orderSideOf(o.offline),
});

const receiptOf = (r: Partial<PaymentReceipt>): PaymentReceipt => ({
  ...r,
  id: amount(r.id),
  partyId: amount(r.partyId),
  mode: r.mode === BillingType.OFFLINE ? BillingType.OFFLINE : BillingType.OFFICIAL,
  amount: amount(r.amount),
  receivedDate: r.receivedDate || '',
  allocations: Array.isArray(r.allocations) ? r.allocations.map(a => ({ ...a, amount: amount(a?.amount) })) : [],
});

const floorParam = (floor?: PaymentFloor) => (floor ? { params: { floor } } : undefined);

/** The reason the server gave for refusing a request (a 400 or 403 carries a readable message), if any. */
export const serverMessage = (error: unknown): string | undefined => {
  const res = (error as { response?: { status?: number; data?: { message?: unknown } } })?.response;
  const message = res?.data?.message;
  return (res?.status === 400 || res?.status === 403) && typeof message === 'string' && message.trim() ? message.trim() : undefined;
};

export const paymentApi = {
  // Get all payments by floor with pagination
  getPaymentList: (params: {
    floor: PaymentFloor;
    mode?: BillingType;
    page?: number;
    size?: number;
    status?: PaymentStatus;
    search?: string;
  }): Promise<PaginatedResult<Payment>> => {
    const { floor, mode, page, size, status, search } = params;
    return promisify<PaginatedResult<Payment>>(cb =>
      generatedPaymentsApi.getPaymentsByFloor(
        floor,
        { mode, page, size, status, search },
        cb
      )
    );
  },

  // Get payment by order ID and billing mode
  getPaymentByOrderAndMode: (orderId: number, mode: BillingType): Promise<Payment> =>
    promisify<Payment>(cb => generatedPaymentsApi.getPaymentByOrderAndMode(orderId, mode, cb)),

  // Get payment by ID
  getPaymentById: (id: number): Promise<Payment> =>
    promisify<Payment>(cb => generatedPaymentsApi.getPaymentById(id, cb)),

  // Delete payment
  deletePayment: (id: number): Promise<void> =>
    promisify<void>(cb => generatedPaymentsApi.deletePayment(id, cb)),

  // Update payment status
  updatePaymentStatus: (id: number, paymentStatus: PaymentStatus): Promise<Payment> =>
    promisify<Payment>(cb => generatedPaymentsApi.updatePaymentStatus(id, { paymentStatus }, cb)),

  // Receive payment (record new payment)
  receivePayment: (id: number, data: PaymentReceiveRequest): Promise<Payment> =>
    promisify<Payment>(cb => generatedPaymentsApi.receivePayment(id, data, cb)),

  // Send manual reminder
  sendReminder: (id: number): Promise<void> =>
    promisify<void>(cb => generatedPaymentsApi.sendManualReminder(id, cb)),

  // Get party ledger
  getPartyLedger: (partyId: number, startDate: string, endDate: string): Promise<PartyLedgerResponse> =>
    promisify<PartyLedgerResponse>(cb =>
      generatedPaymentsApi.getPartyLedger(partyId, startDate as any, endDate as any, cb)
    ),

  // Download party ledger PDF — use native fetch for a clean binary blob.
  // The superagent-based generated client can corrupt binary responses in browsers.
  getPartyLedgerPdf: async (partyId: number, startDate: string, endDate: string): Promise<Blob> => {
    const BASE_URL =
      (import.meta as any).env?.VITE_API_BASE_URL?.trim() || 'http://localhost:8080';
    const token = localStorage.getItem('accessToken');
    const url = `${BASE_URL}/api/v1/payments/party-ledger/${partyId}/pdf?startDate=${startDate}&endDate=${endDate}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/pdf',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!response.ok) {
      throw new Error(`PDF download failed: ${response.status} ${response.statusText}`);
    }

    return response.blob();
  },

  // Every party's account: opening balance, billed, received and still due.
  // All units unless a floor is given (floor staff always get their own).
  getPartyAccounts: async (floor?: PaymentFloor): Promise<PartyAccountSummary[]> => {
    const { data } = await apiClient.get<Partial<PartyAccountSummary>[]>('/api/v1/payments/accounts', floorParam(floor));
    // Anything but a list is not an answer from the accounts API: fail, so no screen shows it as "nothing due".
    if (!Array.isArray(data)) throw new Error('Party accounts: unexpected response');
    return data.map(summaryOf);
  },

  // One party's account with its orders and every payment received
  getPartyAccount: async (partyId: number, floor?: PaymentFloor): Promise<PartyAccount> => {
    const { data } = await apiClient.get<Partial<PartyAccount>>(`/api/v1/payments/accounts/${partyId}`, floorParam(floor));
    if (!data || typeof data !== 'object' || !data.summary) throw new Error('Party account: unexpected response');
    return {
      summary: summaryOf({ ...data.summary, partyId: data.summary.partyId ?? partyId }),
      orders: Array.isArray(data?.orders) ? data.orders.map(orderOf) : [],
      receipts: Array.isArray(data?.receipts) ? data.receipts.map(receiptOf) : [],
    };
  },

  // Record a payment received from a party. Without allocations it pays the oldest dues first
  // (opening balance, then orders); an allocation without an orderId pays the opening balance.
  recordReceipt: async (partyId: number, data: PaymentReceiptRequest): Promise<PaymentReceipt> => {
    const res = await apiClient.post<Partial<PaymentReceipt>>(`/api/v1/payments/accounts/${partyId}/receipts`, data);
    return receiptOf(res.data ?? {});
  },
};
