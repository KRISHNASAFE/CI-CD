require('dotenv').config();
const express = require('express');
const { Sequelize, DataTypes } = require('sequelize');
const fs = require('fs');
const path = require('path');

const app = express();

// 1. Database Connection
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'mysql',
    dialectOptions: {
      serverPublicKey: fs.readFileSync('D:/databases/mysql/data/public_key.pem', 'utf-8'),
    },
  }
);

// 2. Book Model (Matches book.html inputs: name, author, type)
const Book = sequelize.define('Book', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  author: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false,
  },
});

// Sync schema cleanly
sequelize.sync({ alter: true });

// 3. Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'book_management')));

// 4. Serve Frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'book_management', 'book.html'));
});

// 5. Book API Routes
app.get('/api/books', async (req, res) => {
  try {
    const books = await Book.findAll({ order: [['createdAt', 'DESC']] });
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/books', async (req, res) => {
  try {
    const { name, author, type } = req.body;
    if (!name || !author || !type) {
      return res.status(400).json({ error: 'Name, author, and type are required.' });
    }
    const book = await Book.create({ name, author, type });
    res.status(201).json(book);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/books/:id', async (req, res) => {
  try {
    await Book.destroy({ where: { id: req.params.id } });
    res.json({ message: 'Book deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Start Server
app.listen(3000, () => {
  console.log('Server running at http://127.0.0.1:3000');
});


/*

require('dotenv').config();
const express = require('express');
const { Sequelize, DataTypes } = require('sequelize');
const fs = require('fs');
const path = require('path');

const app = express();

// 1. Database Connection
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'mysql',
    dialectOptions: {
      serverPublicKey: fs.readFileSync('D:/databases/mysql/data/public_key.pem', 'utf-8'),
    },
  }
);

// 2. Define Models
const User = sequelize.define('User', {
  name: DataTypes.STRING,
  email: DataTypes.STRING,
});

const Book = sequelize.define('Book', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  author: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false,
  },
});

// Use alter: true once so Sequelize updates the table columns from title/isbn to name/type
sequelize.sync({ alter: true });


sequelize.sync();

// 3. Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'book_management')));

// 4. Frontend Route (http://127.0.0)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'book_management', 'book.html'));
});

// 5. User Endpoints
app.get('/users', async (req, res) => {
  const users = await User.findAll();
  res.json(users);
});

app.post('/users', async (req, res) => {
  const { name, email } = req.body;
  const user = await User.create({ name, email });
  res.json(user);
});

// 6. Book Endpoints
app.get('/api/books', async (req, res) => {
  try {
    const books = await Book.findAll();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/books', async (req, res) => {
  try {
    const { title, author, isbn } = req.body;
    const book = await Book.create({ title, author, isbn });
    res.status(201).json(book);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/books/:id', async (req, res) => {
  try {
    await Book.destroy({ where: { id: req.params.id } });
    res.json({ message: 'Book deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Start Server
app.listen(3000, () => {
  console.log('Server started on port 3000');
});
*/
