import { renderHeader } from '../header.js';
import { initPayment } from '../payment.js';

renderHeader();
initPayment(document.getElementById('payment-root'));
