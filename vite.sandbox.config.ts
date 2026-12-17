import { defineConfig } from 'vite';
import baseConfig from './vite.config.ts';

const createdAt = '2026-11-30T07:00:00Z';
const products = [
  { id: 1, weight: '500g', price: '180', image: '/images/products/paneer-board.jpg' },
  { id: 2, weight: '1kg', price: '340', image: '/images/products/paneer-bowl.jpg' },
].map((product) => ({
  ...product,
  name: 'शुद्ध ताजे पनीर',
  description: 'ताज्या दुधापासून बनवलेले मऊ आणि चविष्ट पनीर.',
  stock_quantity: 25,
  is_active: true,
  created_at: createdAt,
}));

const admin = {
  id: 1,
  name: 'Sandbox Admin',
  username: 'sandbox-admin',
  is_admin: true,
  referral_code: 'DEMO',
  referral_link: '/?ref=DEMO',
};

const sampleOrders = [
  {
    id: 101,
    customer_name: 'नमुना ग्राहक',
    mobile: '0000000000',
    address: 'सातारा',
    product: 1,
    product_name: products[0].name,
    product_weight: products[0].weight,
    quantity: 2,
    price: '180',
    total_amount: '360',
    order_status: 'Pending',
    payment_status: 'Unpaid',
    created_at: createdAt,
  },
];

const orders = [
  { ...sampleOrders[0], latitude: 17.6868, longitude: 74.0131 },
  { ...sampleOrders[0], id: 102, customer_name: 'Sample Customer 2', address: 'Sadar Bazar, Satara', latitude: '17.6905', longitude: '74.0207' },
  { ...sampleOrders[0], id: 103, customer_name: 'Sample Customer 3', address: 'Karanje, Satara', latitude: 17.6995, longitude: 74.0032 },
  { ...sampleOrders[0], id: 104, customer_name: 'Sample Customer 4', latitude: null, longitude: null },
];

const fixtures = new Map<string, unknown>([
  ['/accounts/login/', admin],
  ['/accounts/profile/', admin],
  ['/product/product/list/', products],
  ['/order/order/list/', orders],
  ['/order/referred-user-list/', [{
    user_id: 2,
    name: 'नमुना सदस्य',
    phone_number: '0000000000',
    referral_code: 'DEMO',
    total_orders: 1,
    total_order_amount: '360',
    free_delivery_eligible: true,
  }]],
  ['/order/my-referral-orders/', { name: admin.name, referral_code: 'DEMO', orders: [] }],
]);

export default defineConfig({
  ...baseConfig,
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/_sandbox/api') },
  plugins: [
    ...(baseConfig.plugins ?? []),
    {
      name: 'yadav-bandhu-design-sandbox',
      configureServer(server) {
        server.middlewares.use('/_sandbox/api', (req, res) => {
          const path = new URL(req.url ?? '/', 'http://localhost').pathname;
          const data = fixtures.get(path);
          const ok = req.method === 'POST' && data !== undefined;
          const login = path === '/accounts/login/';
          res.statusCode = ok ? 200 : 501;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(ok ? {
            status: true,
            data,
            ...(login ? { tokens: { access: 'sandbox-access', refresh: 'sandbox-refresh' } } : {}),
          } : {
            status: false,
            message: 'डिझाइन सँडबॉक्समध्ये ही क्रिया उपलब्ध नाही.',
          }));
        });
      },
    },
  ],
});
