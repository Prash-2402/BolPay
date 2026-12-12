// Demo payment provider: an in-app practice UPI screen; result comes from POST /api/demo/orders/:id/complete.
export const name = 'demo';
export async function createUpi(order) { return { providerOrderId: 'demo_' + order.id, intentLink: null, practice: true }; }
