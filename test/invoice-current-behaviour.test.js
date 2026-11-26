var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('CURRENT BEHAVIOUR: order pricing uses HSN GST and discounts before tax', function () {
  var items = [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }];
  var totals = pricing.computeTotals(items, 'WELCOME');

  assert.equal(totals.subtotal, 100);
  assert.equal(totals.discount, 5);
  assert.equal(totals.tax, 4.75);
  assert.equal(totals.total, 99.75);
  assert.equal(totals.lines[0].gstPercent, 5);
});

test('invoice uses the billed HSN GST and pre-tax coupon discount', function () {
  var order = {
    id: 1,
    items: [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    coupon: 'WELCOME',
    subtotal: 100,
    discount: 5,
    tax: 4.75,
    total: 99.75
  };
  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    gstPercent: figures.rows[0].gstPercent
  }, {
    subtotal: 100,
    discount: 5,
    tax: 4.75,
    cgst: 2.38,
    sgst: 2.37,
    total: 99.75,
    gstPercent: 5
  });

  var reconciliation = reports.getGstReconciliation({ orders: [order], products: [], customers: [] });
  assert.equal(reconciliation.rows[0].matched, true);
  assert.equal(reconciliation.rows[0].delta, 0);
});

test('invoice displays GST calculated after allocated coupon discount', function () {
  var order = {
    id: 2,
    items: [{ name: 'Tea', hsn: '0902', price: 100, qty: 1 }],
    coupon: 'WELCOME',
    total: 112.1
  };
  var html = invoice.render(order);

  assert.match(html, /GST Amt<\/th>/);
  assert.match(html, /₹17\.10<\/td>/);
  assert.match(html, /Coupon Discount \(WELCOME\)/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹112\.10/);
  assert.doesNotMatch(html, /differs from Order Ledger/);
});
