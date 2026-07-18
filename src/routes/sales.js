const express = require('express');
const router = express.Router();
const db = require('../db');

// Registrar uma nova venda
// Body esperado: { itens: [{ produto_id, quantidade }], forma_pagamento, cliente }
router.post('/', (req, res) => {
  const { itens, forma_pagamento, cliente } = req.body;

  if (!Array.isArray(itens) || itens.length === 0) {
    return res.status(400).json({ erro: 'A venda precisa ter pelo menos um item' });
  }

  const transacao = db.transaction((itens) => {
    let total = 0;
    let lucro = 0;
    const itensProcessados = [];

    for (const item of itens) {
      const produto = db.prepare(`SELECT * FROM produtos WHERE id = ?`).get(item.produto_id);
      if (!produto) {
        throw new Error(`Produto id ${item.produto_id} nao encontrado`);
      }
      const qtd = Number(item.quantidade) || 0;
      if (qtd <= 0) {
        throw new Error(`Quantidade invalida para o produto ${produto.nome}`);
      }
      if (produto.quantidade < qtd) {
        throw new Error(`Estoque insuficiente para "${produto.nome}". Disponivel: ${produto.quantidade}`);
      }

      const subtotal = produto.preco_venda * qtd;
      const custoTotal = produto.preco_custo * qtd;
      total += subtotal;
      lucro += (subtotal - custoTotal);

      itensProcessados.push({
        produto_id: produto.id,
        produto_nome: produto.nome,
        quantidade: qtd,
        preco_unitario: produto.preco_venda,
        custo_unitario: produto.preco_custo,
        subtotal
      });

      // Da baixa no estoque
      db.prepare(`UPDATE produtos SET quantidade = quantidade - ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?`)
        .run(qtd, produto.id);
    }

    const infoVenda = db.prepare(`
      INSERT INTO vendas (total, lucro, forma_pagamento, cliente) VALUES (?, ?, ?, ?)
    `).run(total, lucro, forma_pagamento || null, cliente || null);

    const insertItem = db.prepare(`
      INSERT INTO venda_itens (venda_id, produto_id, produto_nome, quantidade, preco_unitario, custo_unitario, subtotal)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const it of itensProcessados) {
      insertItem.run(infoVenda.lastInsertRowid, it.produto_id, it.produto_nome, it.quantidade, it.preco_unitario, it.custo_unitario, it.subtotal);
    }

    return { vendaId: infoVenda.lastInsertRowid, total, lucro, itensProcessados };
  });

  try {
    const resultado = transacao(itens);
    const venda = db.prepare(`SELECT * FROM vendas WHERE id = ?`).get(resultado.vendaId);
    const itensVenda = db.prepare(`SELECT * FROM venda_itens WHERE venda_id = ?`).all(resultado.vendaId);
    res.status(201).json({ ...venda, itens: itensVenda });
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
});

// Listar vendas (com filtro opcional por mes/ano)
router.get('/', (req, res) => {
  const { mes, ano } = req.query;
  let vendas;
  if (mes && ano) {
    const mesStr = String(mes).padStart(2, '0');
    vendas = db.prepare(`
      SELECT * FROM vendas
      WHERE strftime('%Y', data_hora) = ? AND strftime('%m', data_hora) = ?
      ORDER BY data_hora DESC
    `).all(String(ano), mesStr);
  } else {
    vendas = db.prepare(`SELECT * FROM vendas ORDER BY data_hora DESC LIMIT 200`).all();
  }
  res.json(vendas);
});

// Detalhes de uma venda especifica (com itens) - usado para reimprimir recibo
router.get('/:id', (req, res) => {
  const venda = db.prepare(`SELECT * FROM vendas WHERE id = ?`).get(req.params.id);
  if (!venda) return res.status(404).json({ erro: 'Venda nao encontrada' });
  const itens = db.prepare(`SELECT * FROM venda_itens WHERE venda_id = ?`).all(req.params.id);
  res.json({ ...venda, itens });
});

module.exports = router;
