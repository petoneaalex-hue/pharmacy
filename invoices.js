const { ipcRenderer } = require('electron');
const db = require('./database');

// DOM Elements
const goToMainButton = document.getElementById('go-to-main');
const unpaidInvoicesTableBody = document.querySelector('#unpaid-invoices-table tbody');

// Go back to the main window
goToMainButton.addEventListener('click', () => {
  ipcRenderer.send('navigate', 'index.html');
});

// Fetch and display unpaid invoices
function fetchUnpaidInvoices() {
  db.all("SELECT * FROM invoices WHERE status = 'unpaid' ORDER BY created_at DESC", (err, rows) => {
    if (err) {
      return console.error('Error fetching unpaid invoices', err.message);
    }
    unpaidInvoicesTableBody.innerHTML = '';
    rows.forEach((invoice) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${invoice.id}</td>
        <td>${invoice.total_price.toFixed(2)}</td>
        <td>${new Date(invoice.created_at).toLocaleString()}</td>
        <td>
          <button onclick="markAsPaid(${invoice.id})">تعليم كمدفوعة</button>
          <button onclick="viewInvoiceDetails(${invoice.id})">عرض التفاصيل</button>
        </td>
      `;
      unpaidInvoicesTableBody.appendChild(tr);
    });
  });
}

// Mark an invoice as paid
window.markAsPaid = (id) => {
  if (confirm('هل أنت متأكد من تحويل هذه الفاتورة إلى مدفوعة؟')) {
    db.run("UPDATE invoices SET status = 'paid' WHERE id = ?", [id], function (err) {
      if (err) {
        return console.error('Error updating invoice status', err.message);
      }
      console.log(`Invoice ${id} marked as paid.`);
      fetchUnpaidInvoices(); // Refresh the list
    });
  }
};

// View invoice details (basic alert for now)
window.viewInvoiceDetails = (id) => {
  db.all(`
    SELECT mi.trade_name, ii.quantity, ii.price_per_item
    FROM invoice_items ii
    JOIN medications mi ON ii.medication_id = mi.id
    WHERE ii.invoice_id = ?
  `, [id], (err, items) => {
    if (err) {
      return console.error('Error fetching invoice details', err.message);
    }
    let details = `تفاصيل الفاتورة رقم ${id}:\n\n`;
    items.forEach(item => {
      details += `${item.trade_name} - الكمية: ${item.quantity} - السعر: ${item.price_per_item.toFixed(2)}\n`;
    });
    alert(details);
  });
};

// Initial fetch
fetchUnpaidInvoices();
