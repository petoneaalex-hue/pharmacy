const { ipcRenderer } = require('electron');
const db = require('./database');
const JsBarcode = require('jsbarcode');

// DOM Elements
const medicationForm = document.getElementById('medication-form');
const medicationIdInput = document.getElementById('medication-id');
const tradeNameInput = document.getElementById('trade-name');
const activeIngredientInput = document.getElementById('active-ingredient');
const priceInput = document.getElementById('price');
const quantityInput = document.getElementById('quantity');
const expiryDateInput = document.getElementById('expiry-date');
const medicationsTableBody = document.querySelector('#medications-table tbody');
const cancelUpdateButton = document.getElementById('cancel-update');
const formSubmitButton = medicationForm.querySelector('button[type="submit"]');
const searchInput = document.getElementById('search-input');

// Fetch and display medications with optional search query
function fetchMedications(query = '') {
  let sql = 'SELECT * FROM medications';
  const params = [];
  if (query) {
    sql += ' WHERE trade_name LIKE ? OR active_ingredient LIKE ?';
    params.push(`%${query}%`, `%${query}%`);
  }

  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error('Error fetching medications', err.message);
      return;
    }
    medicationsTableBody.innerHTML = ''; // Clear existing rows
    rows.forEach((med) => {
      const tr = document.createElement('tr');
      const barcodeCell = med.barcode
        ? `<svg class="barcode" jsb-value="${med.barcode}"></svg>`
        : `<button onclick="generateBarcode(${med.id})">إنشاء باركود</button>`;

      tr.innerHTML = `
        <td>${med.trade_name}</td>
        <td>${med.active_ingredient}</td>
        <td>${med.price}</td>
        <td>${med.quantity}</td>
        <td>${med.expiry_date}</td>
        <td>${barcodeCell}</td>
        <td class="action-buttons">
          <button onclick="editMedication(${med.id})">تعديل</button>
          <button onclick="deleteMedication(${med.id})">حذف</button>
        </td>
      `;
      medicationsTableBody.appendChild(tr);
    });

    // Render barcodes
    JsBarcode(".barcode").init();
  });
}

// Add or Update a medication
medicationForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const medication = {
    trade_name: tradeNameInput.value,
    active_ingredient: activeIngredientInput.value,
    price: parseFloat(priceInput.value),
    quantity: parseInt(quantityInput.value),
    expiry_date: expiryDateInput.value,
  };

  const id = medicationIdInput.value;

  if (id) {
    // Update
    db.run(
      `UPDATE medications SET trade_name = ?, active_ingredient = ?, price = ?, quantity = ?, expiry_date = ? WHERE id = ?`,
      [medication.trade_name, medication.active_ingredient, medication.price, medication.quantity, medication.expiry_date, id],
      function (err) {
        if (err) {
          console.error('Error updating medication', err.message);
          return;
        }
        console.log(`Row(s) updated: ${this.changes}`);
        resetForm();
        fetchMedications();
      }
    );
  } else {
    // Add
    db.run(
      `INSERT INTO medications (trade_name, active_ingredient, price, quantity, expiry_date) VALUES (?, ?, ?, ?, ?)`,
      [medication.trade_name, medication.active_ingredient, medication.price, medication.quantity, medication.expiry_date],
      function (err) {
        if (err) {
          console.error('Error inserting medication', err.message);
          return;
        }
        console.log(`A row has been inserted with rowid ${this.lastID}`);
        resetForm();
        fetchMedications();
      }
    );
  }
});

// Edit a medication
window.editMedication = (id) => {
  db.get('SELECT * FROM medications WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Error fetching medication for edit', err.message);
      return;
    }
    medicationIdInput.value = row.id;
    tradeNameInput.value = row.trade_name;
    activeIngredientInput.value = row.active_ingredient;
    priceInput.value = row.price;
    quantityInput.value = row.quantity;
    expiryDateInput.value = row.expiry_date;
    formSubmitButton.textContent = 'تحديث الدواء';
    cancelUpdateButton.style.display = 'inline-block';
  });
};

// Generate and save a barcode
window.generateBarcode = (id) => {
  // Simple unique barcode generation (can be improved)
  const barcode = `${Date.now()}${id}`;

  db.run('UPDATE medications SET barcode = ? WHERE id = ?', [barcode, id], function (err) {
    if (err) {
      console.error('Error saving barcode', err.message);
      return;
    }
    console.log(`Barcode generated for medication ID: ${id}`);
    fetchMedications();
  });
};

// Delete a medication
window.deleteMedication = (id) => {
  if (confirm('هل أنت متأكد من حذف هذا الدواء؟')) {
    db.run('DELETE FROM medications WHERE id = ?', [id], function (err) {
      if (err) {
        console.error('Error deleting medication', err.message);
        return;
      }
      console.log(`Row(s) deleted: ${this.changes}`);
      fetchMedications();
    });
  }
};

// Reset the form
function resetForm() {
  medicationForm.reset();
  medicationIdInput.value = '';
  formSubmitButton.textContent = 'إضافة دواء';
  cancelUpdateButton.style.display = 'none';
}

// Cancel update
cancelUpdateButton.addEventListener('click', () => {
  resetForm();
});

// Search functionality
searchInput.addEventListener('input', (e) => {
  fetchMedications(e.target.value);
});

// POS Helper Functions
function addItemToSale(med) {
  const existingItem = currentSaleItems.find(item => item.id === med.id);
  if (existingItem) {
    if (existingItem.quantity < med.quantity) {
      existingItem.quantity++;
    } else {
      alert('لا يمكن بيع كمية أكبر من المتوفر في المخزون.');
    }
  } else {
    currentSaleItems.push({ ...med, quantity: 1 });
  }
}

function updateSaleUI() {
  saleItemsTableBody.innerHTML = '';
  let totalPrice = 0;
  currentSaleItems.forEach(item => {
    const itemTotal = item.quantity * item.price;
    totalPrice += itemTotal;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${item.trade_name}</td>
      <td>${item.quantity}</td>
      <td>${item.price.toFixed(2)}</td>
      <td>${itemTotal.toFixed(2)}</td>
      <td><button onclick="removeItemFromSale(${item.id})">إزالة</button></td>
    `;
    saleItemsTableBody.appendChild(tr);
  });
  totalPriceSpan.textContent = totalPrice.toFixed(2);
}

window.removeItemFromSale = (medId) => {
  currentSaleItems = currentSaleItems.filter(item => item.id !== medId);
  updateSaleUI();
};

// POS DOM Elements
const barcodeScanInput = document.getElementById('barcode-scan');
const saleItemsTableBody = document.querySelector('#sale-items-table tbody');
const totalPriceSpan = document.getElementById('total-price');
const completeSaleButton = document.getElementById('complete-sale');
const saveUnpaidButton = document.getElementById('save-unpaid');

// POS State
let currentSaleItems = [];

// Handle barcode scan
barcodeScanInput.addEventListener('change', (e) => {
  const barcode = e.target.value;
  if (!barcode) return;

  db.get('SELECT * FROM medications WHERE barcode = ?', [barcode], (err, med) => {
    if (err) {
      console.error('Error finding medication by barcode', err.message);
      return;
    }
    if (med) {
      if (med.quantity > 0) {
        addItemToSale(med);
        updateSaleUI();
      } else {
        alert('الكمية غير كافية في المخزون.');
      }
    } else {
      alert('الدواء غير موجود.');
    }
    e.target.value = ''; // Clear input after scan
  });
});

// Save Invoice
function saveInvoice(status) {
  if (currentSaleItems.length === 0) {
    alert('لا توجد أصناف في الفاتورة.');
    return;
  }

  const totalPrice = currentSaleItems.reduce((sum, item) => sum + item.quantity * item.price, 0);

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    // Insert into invoices
    const stmt1 = db.prepare('INSERT INTO invoices (total_price, status) VALUES (?, ?)');
    stmt1.run(totalPrice, status, function (err) {
      if (err) {
        db.run('ROLLBACK');
        return console.error('Error creating invoice', err.message);
      }
      const invoiceId = this.lastID;

      // Insert into invoice_items and update medication quantities
      const stmt2 = db.prepare('INSERT INTO invoice_items (invoice_id, medication_id, quantity, price_per_item) VALUES (?, ?, ?, ?)');
      const stmt3 = db.prepare('UPDATE medications SET quantity = quantity - ? WHERE id = ?');

      for (const item of currentSaleItems) {
        stmt2.run(invoiceId, item.id, item.quantity, item.price);
        stmt3.run(item.quantity, item.id);
      }

      stmt2.finalize();
      stmt3.finalize(() => {
        db.run('COMMIT', (err) => {
          if (err) {
            console.error('Error committing transaction', err.message);
          } else {
            alert(`تم حفظ الفاتورة بنجاح كـ "${status}".`);
            currentSaleItems = [];
            updateSaleUI();
            fetchMedications(); // Refresh inventory list
          }
        });
      });
    });
    stmt1.finalize();
  });
}

completeSaleButton.addEventListener('click', () => saveInvoice('paid'));
saveUnpaidButton.addEventListener('click', () => saveInvoice('unpaid'));

// Navigation
const goToInvoicesButton = document.getElementById('go-to-invoices');
goToInvoicesButton.addEventListener('click', () => {
  ipcRenderer.send('navigate', 'invoices.html');
});

// Initial fetch
fetchMedications();
