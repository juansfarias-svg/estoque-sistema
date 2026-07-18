const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const produtosRouter = require('./src/routes/products');
const vendasRouter = require('./src/routes/sales');
const relatoriosRouter = require('./src/routes/reports');

const app = express();
const PORT = process.env.PORT || 3000;
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// Libera acesso de outros dominios (ex: seu site principal fazendo fetch() para ca)
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API
app.use('/api/produtos', produtosRouter);
app.use('/api/vendas', vendasRouter);
app.use('/api/relatorios', relatoriosRouter);

// Painel (frontend) servido como arquivos estaticos
app.use('/uploads', express.static(uploadsDir));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Sistema de estoque rodando em http://localhost:${PORT}`);
});
