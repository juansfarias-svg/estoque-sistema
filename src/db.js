const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

// Pasta onde o arquivo do banco fica salvo (persiste entre reinicializacoes do servidor)
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'estoque.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  categoria TEXT,
  tamanho TEXT,
  cor TEXT,
  fornecedor TEXT,
  marca TEXT,
  codigo TEXT,
  colecao TEXT,
  descricao TEXT,
  status TEXT DEFAULT 'Ativo',
  imagem_url TEXT,
  preco_custo REAL NOT NULL DEFAULT 0,
  preco_venda REAL NOT NULL DEFAULT 0,
  quantidade INTEGER NOT NULL DEFAULT 0,
  estoque_minimo INTEGER NOT NULL DEFAULT 3,
  criado_em TEXT DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vendas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data_hora TEXT DEFAULT CURRENT_TIMESTAMP,
  total REAL NOT NULL,
  lucro REAL NOT NULL,
  forma_pagamento TEXT,
  cliente TEXT
);

CREATE TABLE IF NOT EXISTS venda_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venda_id INTEGER NOT NULL,
  produto_id INTEGER,
  produto_nome TEXT NOT NULL,
  quantidade INTEGER NOT NULL,
  preco_unitario REAL NOT NULL,
  custo_unitario REAL NOT NULL,
  subtotal REAL NOT NULL,
  FOREIGN KEY(venda_id) REFERENCES vendas(id) ON DELETE CASCADE,
  FOREIGN KEY(produto_id) REFERENCES produtos(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas(data_hora);
CREATE INDEX IF NOT EXISTS idx_itens_venda ON venda_itens(venda_id);
`);

function ensureColumn(tableName, columnName, definition) {
  const existing = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const hasColumn = existing.some((col) => col.name === columnName);
  if (!hasColumn) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

ensureColumn('produtos', 'marca', 'TEXT');
ensureColumn('produtos', 'codigo', 'TEXT');
ensureColumn('produtos', 'colecao', 'TEXT');
ensureColumn('produtos', 'descricao', 'TEXT');
ensureColumn('produtos', 'status', "TEXT DEFAULT 'Ativo'");
ensureColumn('produtos', 'imagem_url', 'TEXT');

// Compatibilidade com o estilo usado nas rotas: db.prepare(...).get/all/run
module.exports = {
  prepare(query) {
    return db.prepare(query);
  },
  transaction(fn) {
    return (args) => {
      db.exec('BEGIN');
      try {
        const result = fn(args);
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    };
  }
};
