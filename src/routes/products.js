const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();
const db = require('../db');

const uploadsDir = path.join(__dirname, '..', '..', 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const nome = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, nome);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Apenas imagens são permitidas'));
    }
    cb(null, true);
  }
});

// Listar todos os produtos (com filtro opcional de busca)
router.get('/', (req, res) => {
  const { busca } = req.query;
  let produtos;
  if (busca) {
    produtos = db.prepare(
      `SELECT * FROM produtos WHERE nome LIKE ? OR categoria LIKE ? OR cor LIKE ? OR marca LIKE ? OR codigo LIKE ? OR colecao LIKE ? ORDER BY nome`
    ).all(`%${busca}%`, `%${busca}%`, `%${busca}%`, `%${busca}%`, `%${busca}%`, `%${busca}%`);
  } else {
    produtos = db.prepare(`SELECT * FROM produtos ORDER BY nome`).all();
  }
  res.json(produtos);
});

// Produtos que precisam de reposicao (quantidade <= estoque minimo)
router.get('/estoque-baixo', (req, res) => {
  const produtos = db.prepare(
    `SELECT * FROM produtos WHERE quantidade <= estoque_minimo ORDER BY quantidade ASC`
  ).all();
  res.json(produtos);
});

// Buscar um produto especifico
router.get('/:id', (req, res) => {
  const produto = db.prepare(`SELECT * FROM produtos WHERE id = ?`).get(req.params.id);
  if (!produto) return res.status(404).json({ erro: 'Produto nao encontrado' });
  res.json(produto);
});

// Cadastrar novo produto
router.post('/', upload.single('imagem'), (req, res) => {
  const { nome, categoria, tamanho, cor, fornecedor, marca, codigo, colecao, descricao, status, imagem_url, preco_custo, preco_venda, quantidade, estoque_minimo } = req.body;

  if (!nome || nome.trim() === '') {
    return res.status(400).json({ erro: 'O nome do produto e obrigatorio' });
  }
  if (preco_venda === undefined || preco_venda === null || isNaN(preco_venda)) {
    return res.status(400).json({ erro: 'O preco de venda e obrigatorio e deve ser um numero' });
  }

  const imagemFinal = req.file ? `/uploads/${req.file.filename}` : (imagem_url || null);

  const stmt = db.prepare(`
    INSERT INTO produtos (nome, categoria, tamanho, cor, fornecedor, marca, codigo, colecao, descricao, status, imagem_url, preco_custo, preco_venda, quantidade, estoque_minimo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    nome.trim(),
    categoria || null,
    tamanho || null,
    cor || null,
    fornecedor || null,
    marca || null,
    codigo || null,
    colecao || null,
    descricao || null,
    status || 'Ativo',
    imagemFinal,
    Number(preco_custo) || 0,
    Number(preco_venda) || 0,
    Number(quantidade) || 0,
    Number(estoque_minimo) || 3
  );

  const novo = db.prepare(`SELECT * FROM produtos WHERE id = ?`).get(info.lastInsertRowid);
  res.status(201).json(novo);
});

// Editar produto existente
router.put('/:id', upload.single('imagem'), (req, res) => {
  const existente = db.prepare(`SELECT * FROM produtos WHERE id = ?`).get(req.params.id);
  if (!existente) return res.status(404).json({ erro: 'Produto nao encontrado' });

  const { nome, categoria, tamanho, cor, fornecedor, marca, codigo, colecao, descricao, status, imagem_url, preco_custo, preco_venda, quantidade, estoque_minimo } = req.body;

  const imagemFinal = req.file ? `/uploads/${req.file.filename}` : (imagem_url !== undefined ? imagem_url : existente.imagem_url);

  db.prepare(`
    UPDATE produtos SET
      nome = ?, categoria = ?, tamanho = ?, cor = ?, fornecedor = ?,
      marca = ?, codigo = ?, colecao = ?, descricao = ?, status = ?, imagem_url = ?,
      preco_custo = ?, preco_venda = ?, quantidade = ?, estoque_minimo = ?,
      atualizado_em = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    nome !== undefined ? nome.trim() : existente.nome,
    categoria !== undefined ? categoria : existente.categoria,
    tamanho !== undefined ? tamanho : existente.tamanho,
    cor !== undefined ? cor : existente.cor,
    fornecedor !== undefined ? fornecedor : existente.fornecedor,
    marca !== undefined ? marca : existente.marca,
    codigo !== undefined ? codigo : existente.codigo,
    colecao !== undefined ? colecao : existente.colecao,
    descricao !== undefined ? descricao : existente.descricao,
    status !== undefined ? status : existente.status,
    imagemFinal,
    preco_custo !== undefined ? Number(preco_custo) : existente.preco_custo,
    preco_venda !== undefined ? Number(preco_venda) : existente.preco_venda,
    quantidade !== undefined ? Number(quantidade) : existente.quantidade,
    estoque_minimo !== undefined ? Number(estoque_minimo) : existente.estoque_minimo,
    req.params.id
  );

  const atualizado = db.prepare(`SELECT * FROM produtos WHERE id = ?`).get(req.params.id);
  res.json(atualizado);
});

// Excluir produto
router.delete('/:id', (req, res) => {
  const existente = db.prepare(`SELECT * FROM produtos WHERE id = ?`).get(req.params.id);
  if (!existente) return res.status(404).json({ erro: 'Produto nao encontrado' });

  db.prepare(`DELETE FROM produtos WHERE id = ?`).run(req.params.id);
  res.json({ sucesso: true });
});

module.exports = router;
