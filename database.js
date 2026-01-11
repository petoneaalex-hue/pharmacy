const sqlite3 = require('sqlite3').verbose();

// Path to the database file
const DB_PATH = './pharmacy.db';

// Initialize the database
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    db.serialize(() => {
      db.run(`CREATE TABLE IF NOT EXISTS medications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trade_name TEXT NOT NULL,
        active_ingredient TEXT,
        price REAL NOT NULL,
        quantity INTEGER NOT NULL,
        expiry_date TEXT,
        barcode TEXT UNIQUE
      )`, (err) => {
        if (err) {
          console.error('Error creating medications table', err.message);
        } else {
          console.log('Medications table created or already exists.');
        }
      });

      db.run(`CREATE TABLE IF NOT EXISTS invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        total_price REAL NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('paid', 'unpaid')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`, (err) => {
        if (err) {
          console.error('Error creating invoices table', err.message);
        } else {
          console.log('Invoices table created or already exists.');
        }
      });

      db.run(`CREATE TABLE IF NOT EXISTS invoice_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL,
        medication_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        price_per_item REAL NOT NULL,
        FOREIGN KEY (invoice_id) REFERENCES invoices (id),
        FOREIGN KEY (medication_id) REFERENCES medications (id)
      )`, (err) => {
        if (err) {
          console.error('Error creating invoice_items table', err.message);
        } else {
          console.log('Invoice items table created or already exists.');
        }
      });
    });
  }
});

module.exports = db;
