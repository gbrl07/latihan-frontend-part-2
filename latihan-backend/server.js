const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = 5000;
const JWT_SECRET = 'rahasia-super-aman-yang-harus-kamu-ganti';

// --- Middleware ---
app.use(cors());
app.use(express.json());

// --- Database Setup (SQLite) ---
const db = new sqlite3.Database('./data.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Terhubung ke database SQLite.');
    // Buat tabel jika belum ada
    db.serialize(() => {
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL
        )
      `);
      db.run(`
        CREATE TABLE IF NOT EXISTS items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          description TEXT,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);
    });
  }
});

// --- Middleware Verifikasi Token ---
function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ message: 'Akses ditolak: Token tidak ada.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // Simpan data user (misal: { id: 1, email: 'a@a.com' })
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token tidak valid.' });
  }
}

// --- Rute Autentikasi ---

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Semua field wajib diisi.' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const sql = 'INSERT INTO users (name, email, password) VALUES (?, ?, ?)';

    db.run(sql, [name, email, hashedPassword], function(err) {
      if (err) {
        if (err.code === 'SQLITE_CONSTRAINT') {
          return res.status(400).json({ message: 'Email sudah terdaftar.' });
        }
        return res.status(500).json({ message: 'Gagal mendaftar.' });
      }
      res.status(201).json({ message: 'Registrasi berhasil.', userId: this.lastID });
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email dan password wajib diisi.' });
  }

  const sql = 'SELECT * FROM users WHERE email = ?';
  db.get(sql, [email], async (err, user) => {
    if (err) {
      return res.status(500).json({ message: 'Server error.' });
    }
    if (!user) {
      return res.status(400).json({ message: 'Email atau password salah.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Email atau password salah.' });
    }

    // Buat Token
    const token = jwt.sign(
      { id: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: '1h' } // Token berlaku 1 jam
    );

    res.json({ message: 'Login berhasil.', token });
  });
});

// --- Rute CRUD (Items) ---

// GET /api/items (Protected)
app.get('/api/items', verifyToken, (req, res) => {
  const userId = req.user.id;
  const sql = 'SELECT * FROM items WHERE user_id = ?';

  db.all(sql, [userId], (err, rows) => {
    if (err) {
      return res.status(500).json({ message: 'Gagal mengambil data.' });
    }
    res.json(rows);
  });
});

// POST /api/items (Protected)
app.post('/api/items', verifyToken, (req, res) => {
  const userId = req.user.id;
  const { title, description } = req.body;

  if (!title) {
    return res.status(400).json({ message: 'Judul wajib diisi.' });
  }

  const sql = 'INSERT INTO items (user_id, title, description) VALUES (?, ?, ?)';
  db.run(sql, [userId, title, description], function(err) {
    if (err) {
      return res.status(500).json({ message: 'Gagal menyimpan data.' });
    }
    res.status(201).json({ id: this.lastID, user_id: userId, title, description });
  });
});

// PUT /api/items/:id (Protected)
app.put('/api/items/:id', verifyToken, (req, res) => {
  const userId = req.user.id;
  const { title, description } = req.body;
  const { id } = req.params;

  const sql = 'UPDATE items SET title = ?, description = ? WHERE id = ? AND user_id = ?';
  db.run(sql, [title, description, id, userId], function(err) {
    if (err) {
      return res.status(500).json({ message: 'Gagal memperbarui data.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ message: 'Data tidak ditemukan atau Anda tidak punya hak.' });
    }
    res.json({ message: 'Data berhasil diperbarui.' });
  });
});

// DELETE /api/items/:id (Protected)
app.delete('/api/items/:id', verifyToken, (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  const sql = 'DELETE FROM items WHERE id = ? AND user_id = ?';
  db.run(sql, [id, userId], function(err) {
    if (err) {
      return res.status(500).json({ message: 'Gagal menghapus data.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ message: 'Data tidak ditemukan atau Anda tidak punya hak.' });
    }
    res.json({ message: 'Data berhasil dihapus.' });
  });
});


// --- Start Server ---
app.listen(PORT, () => {
  console.log(`Server backend berjalan di http://localhost:${PORT}`);
});
