const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Emerald System API is running successfully!');
});

// A database on your own computer (like XAMPP) doesn't use SSL; online ones like Aiven do.
const isLocalDatabase = ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST || 'localhost');

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: isLocalDatabase ? undefined : {
    rejectUnauthorized: false,
  },
  waitForConnections: true,
  connectionLimit: 10,
});

db.getConnection((err, connection) => {
  if (err) {
    console.error('Error connecting to MySQL:', err);
    return;
  }
  console.log('Successfully connected to MySQL database');
  connection.release();
});

// Adds the columns used for resolving discrepancies, if the orders table doesn't have them yet.
[
  'discrepancy_note VARCHAR(255) DEFAULT NULL',
  'discrepancy_resolved_by VARCHAR(100) DEFAULT NULL',
  'discrepancy_resolved_at TIMESTAMP NULL DEFAULT NULL',
].forEach((column) => {
  db.query(`ALTER TABLE orders ADD COLUMN ${column}`, (err) => {
    if (err && err.code !== 'ER_DUP_FIELDNAME') console.error('Error updating orders table:', err);
  });
});

const isLowStockQuantity = (qty) => Number(qty || 0) <= 50;

const isPendingAdminStatus = (st) => {
  const s = (st || '').trim().toLowerCase();
  return s.startsWith('pending admin') || s.startsWith('pending audit');
};

const isDeclinedOrderStatus = (st) => {
  const s = (st || '').trim().toLowerCase();
  return s.startsWith('declined') || s.startsWith('not approved');
};

app.get('/api/inventory', (req, res) => {
  const { category } = req.query;
  let query = 'SELECT * FROM appliances WHERE 1=1';
  let params = [];

  if (category && category !== 'All') {
    query += ' AND category = ?';
    params.push(category);
  }

  db.query(query, params, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.post('/api/inventory', (req, res) => {
  const {
    name, category, brand, size, design, surface, texture, class_type, class: classVal, special_specs, quantity, price
  } = req.body;

  const resolvedClass = class_type || classVal || '';

  const query = `
    INSERT INTO appliances
    (name, category, brand, size, design, surface, texture, class, special_specs, quantity, price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(query, [
    name, category || 'Furniture', brand || '', size || '', design || '',
    surface || '', texture || '', resolvedClass, special_specs || '', quantity, price
  ], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Item added successfully', id: result.insertId });
  });
});

app.put('/api/inventory/:id', (req, res) => {
  const { id } = req.params;
  const {
    name, category, brand, size, design, surface, texture, class_type, class: classVal, special_specs, quantity, price
  } = req.body;

  const resolvedClass = class_type || classVal || '';

  const query = `
    UPDATE appliances SET
    name=?, category=?, brand=?, size=?, design=?, surface=?, texture=?, class=?, special_specs=?, quantity=?, price=?
    WHERE id=?
  `;

  db.query(query, [
    name, category, brand, size, design, surface, texture, resolvedClass, special_specs, quantity, price, id
  ], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Item updated successfully' });
  });
});

app.delete('/api/inventory/:id', (req, res) => {
  const { id } = req.params;
  db.query('DELETE FROM appliances WHERE id = ?', [id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Item deleted successfully' });
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.query('SELECT * FROM users WHERE username = ? AND password = ?', [username, password], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database server error' });
    if (results.length > 0) {
      res.json({ message: 'Login successful', user: results[0] });
    } else {
      res.status(401).json({ error: 'Invalid username or password' });
    }
  });
});

app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  const defaultRole = 'guest';
  db.query('INSERT INTO users (username, password, role) VALUES (?, ?, ?)', [username, password, defaultRole], (err) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Username already exists' });
      return res.status(500).json({ error: 'Database server error' });
    }
    res.status(201).json({ message: 'User registered successfully as guest' });
  });
});

app.get('/api/users', (req, res) => {
  db.query('SELECT id, username, role FROM users', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.put('/api/users/:id/role', (req, res) => {
  const { id } = req.params;
  const { role } = req.body;
  db.query('UPDATE users SET role = ? WHERE id = ?', [role, id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'User role updated successfully' });
  });
});

app.delete('/api/users/:id', (req, res) => {
  const { id } = req.params;
  db.query('DELETE FROM users WHERE id = ?', [id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'User deleted successfully' });
  });
});

app.get('/api/orders', (req, res) => {
  db.query('SELECT * FROM orders ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.get('/api/purchases', (req, res) => {
  db.query('SELECT * FROM purchases ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.post('/api/purchase', (req, res) => {
  const { appliance_id, quantity, created_by } = req.body;

  db.query('SELECT * FROM appliances WHERE id = ?', [appliance_id], (err, results) => {
    if (err || results.length === 0) return res.status(404).json({ error: 'Product not found' });

    const product = results[0];
    if (product.quantity < quantity) {
      return res.status(400).json({ error: 'Not enough stock available!' });
    }

    const updatedQuantity = product.quantity - Number(quantity);
    const totalPrice = quantity * product.price;

    db.query('UPDATE appliances SET quantity = ? WHERE id = ?', [updatedQuantity, appliance_id], (updateErr) => {
      if (updateErr) return res.status(500).json({ error: updateErr.message });

      const purchaseQuery = 'INSERT INTO purchases (appliance_id, appliance_name, quantity, total_price, purchased_by) VALUES (?, ?, ?, ?, ?)';
      db.query(purchaseQuery, [appliance_id, product.name, quantity, totalPrice, created_by || 'Staff'], (purchErr) => {
        if (purchErr) return res.status(500).json({ error: purchErr.message });
        res.json({ message: 'Purchase successful, recorded to purchases table', newStock: updatedQuantity });
      });
    });
  });
});

app.post('/api/orders', (req, res) => {
  const { appliance_id, appliance_name, quantity, total_price, created_by, role, status } = req.body;

  const checkUserRoleAndCreate = () => {
    const createWithResolvedRole = (resolvedRole) => {
      const roleLower = String(resolvedRole || '').trim().toLowerCase();
      const isAuditRequest =
        roleLower === 'audit' ||
        isPendingAdminStatus(status) ||
        (created_by && created_by.toLowerCase().includes('audit'));

      const insertOrder = (resolvedStatus) => {
        const query =
          'INSERT INTO orders (appliance_id, appliance_name, quantity, received_quantity, total_price, status, created_by) VALUES (?, ?, ?, 0, ?, ?, ?)';
        db.query(
          query,
          [appliance_id, appliance_name, quantity, total_price, resolvedStatus, created_by || 'Admin'],
          (err, result) => {
            if (err) {
              console.error('Insert order error:', err);
              return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'Restock request created successfully', orderId: result.insertId, status: resolvedStatus });
          }
        );
      };

      if (isAuditRequest) {
        if (appliance_id) {
          db.query('SELECT quantity FROM appliances WHERE id = ?', [appliance_id], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            if (rows.length > 0 && !isLowStockQuantity(rows[0].quantity)) {
              return res.status(400).json({ error: 'Audit restock requests are only allowed for low stock items.' });
            }
            insertOrder('Pending Admin Approval');
          });
        } else {
          insertOrder('Pending Admin Approval');
        }
      } else {
        const requestedStatus = isPendingAdminStatus(status) ? 'Pending Restock' : (status || 'Pending Restock');
        insertOrder(requestedStatus);
      }
    };

    if (role) {
      return createWithResolvedRole(role);
    }
    if (created_by) {
      db.query('SELECT role FROM users WHERE username = ? LIMIT 1', [created_by], (uErr, uRows) => {
        if (!uErr && uRows && uRows.length > 0) {
          return createWithResolvedRole(uRows[0].role);
        }
        return createWithResolvedRole('');
      });
    } else {
      return createWithResolvedRole('');
    }
  };

  checkUserRoleAndCreate();
});

app.put('/api/orders/:id/status', (req, res) => {
  const { id } = req.params;
  const { status, received_quantity, actual_quantity, username, stock_quantity } = req.body;

  db.query('SELECT * FROM orders WHERE id = ?', [id], (findErr, orderRows) => {
    if (findErr) return res.status(500).json({ error: findErr.message });
    if (!orderRows || orderRows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const existingOrder = orderRows[0];
    const currentStatus = existingOrder.status || '';
    const nextStatusLower = (status || '').trim().toLowerCase();

    if (
      isPendingAdminStatus(currentStatus) &&
      nextStatusLower !== 'pending restock' &&
      nextStatusLower !== 'approved by admin' &&
      nextStatusLower !== 'declined by admin' &&
      nextStatusLower !== 'not approved by admin'
    ) {
      return res.status(400).json({
        error: 'Audit restock request requires Admin approval before going to Warehouse.'
      });
    }

    // Admin and Audit can both receive an order, so make sure its stock is only added once.
    if (currentStatus === 'Received by Admin') {
      return res.status(400).json({ error: 'This order has already been received.' });
    }

    if (isDeclinedOrderStatus(currentStatus)) {
      return res.status(400).json({
        error: 'This restock request was declined by Admin.'
      });
    }

    const finalReceivedQty = received_quantity !== undefined ? received_quantity : actual_quantity;

    let updateQuery = 'UPDATE orders SET status = ?';
    let queryParams = [status];

    if (finalReceivedQty !== undefined) {
      updateQuery += ', received_quantity = ?';
      queryParams.push(finalReceivedQty);
    }

    if (status === 'Restock Received by Warehouse' && username) {
      updateQuery += ', received_by_wh = ?';
      queryParams.push(username);
    } else if (status === 'Shipping' && username) {
      updateQuery += ', shipped_by = ?';
      queryParams.push(username);
    } else if (status === 'Received by Admin' && username) {
      updateQuery += ', received_by_admin_user = ?';
      queryParams.push(username);
    }

    updateQuery += ' WHERE id = ?';
    queryParams.push(id);

    db.query(updateQuery, queryParams, (err) => {
      if (err) return res.status(500).json({ error: err.message });

      if (stock_quantity !== undefined && Number(stock_quantity) > 0) {
        db.query('SELECT appliance_id FROM orders WHERE id = ?', [id], (orderErr, orderResults) => {
          if (!orderErr && orderResults.length > 0) {
            const { appliance_id } = orderResults[0];
            db.query('UPDATE appliances SET quantity = quantity + ? WHERE id = ?', [Number(stock_quantity), appliance_id]);
          }
        });
      } else if (status === 'Received by Admin') {
        const qtyToAdd = finalReceivedQty !== undefined ? Number(finalReceivedQty) : 0;
        db.query('SELECT appliance_id FROM orders WHERE id = ?', [id], (orderErr, orderResults) => {
          if (!orderErr && orderResults.length > 0) {
            const { appliance_id } = orderResults[0];
            db.query('UPDATE appliances SET quantity = quantity + ? WHERE id = ?', [qtyToAdd, appliance_id]);
          }
        });
      }
      res.json({ message: 'Order status updated successfully' });
    });
  });
});

app.put('/api/orders/:id/discrepancy', (req, res) => {
  const { id } = req.params;
  const { note, username } = req.body;
  const cleanNote = String(note || '').trim();

  if (!cleanNote) return res.status(400).json({ error: 'Please enter how the discrepancy was resolved.' });
  if (cleanNote.length > 255) return res.status(400).json({ error: 'Please keep the note to 255 characters or less.' });

  // The ordered and received quantities are kept as they are, so the history stays accurate.
  const query = `
    UPDATE orders
    SET discrepancy_note = ?, discrepancy_resolved_by = ?, discrepancy_resolved_at = NOW()
    WHERE id = ? AND status = 'Received by Admin' AND received_quantity <> quantity
      AND discrepancy_resolved_at IS NULL
  `;

  db.query(query, [cleanNote, username || 'Admin', id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(400).json({ error: 'There is no unresolved discrepancy for this order.' });
    }
    res.json({ message: 'Discrepancy resolved' });
  });
});

app.get('/api/incidents', (req, res) => {
  db.query('SELECT * FROM incident_reports ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.post('/api/incidents', (req, res) => {
  const { title, description, reported_by } = req.body;
  const query = 'INSERT INTO incident_reports (title, description, reported_by, status) VALUES (?, ?, ?, ?)';
  db.query(query, [title, description, reported_by || 'User', 'Open'], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Incident reported successfully', id: result.insertId });
  });
});

app.post('/api/audit-reports', (req, res) => {
  const { product_name, anomaly_type, reference_id, description, reported_by } = req.body;
  if (!product_name || !description) {
    return res.status(400).json({ error: 'Product and anomaly details are required' });
  }

  const refSuffix = reference_id ? ` [Ref: ${reference_id}]` : '';
  const formattedDescription = `[AUDIT ANOMALY - ${anomaly_type || 'Restock Discrepancy'}]${refSuffix} ${description}`;
  const reporterLabel = reported_by ? `${reported_by} (Audit)` : 'Audit';

  const query = 'INSERT INTO incident_reports (title, description, reported_by, status) VALUES (?, ?, ?, ?)';
  db.query(query, [product_name, formattedDescription, reporterLabel, 'Pending Admin Review'], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Audit anomaly report sent to Admin for review', id: result.insertId });
  });
});

app.put('/api/incidents/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  db.query('UPDATE incident_reports SET status = ? WHERE id = ?', [status, id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Incident status updated successfully' });
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));