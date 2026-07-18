const express = require('express');
const router = express.Router();
const db = require('../db');

// Resumo do mes: total vendido, lucro, quantidade de pecas vendidas, numero de vendas
router.get('/mensal', (req, res) => {
  const hoje = new Date();
  const ano = req.query.ano || String(hoje.getFullYear());
  const mes = String(req.query.mes || (hoje.getMonth() + 1)).padStart(2, '0');

  const resumo = db.prepare(`
    SELECT
      COUNT(*) AS numero_vendas,
      COALESCE(SUM(total), 0) AS total_vendido,
      COALESCE(SUM(lucro), 0) AS lucro_total
    FROM vendas
    WHERE strftime('%Y', data_hora) = ? AND strftime('%m', data_hora) = ?
  `).get(ano, mes);

  const pecasVendidas = db.prepare(`
    SELECT COALESCE(SUM(vi.quantidade), 0) AS total_pecas
    FROM venda_itens vi
    JOIN vendas v ON v.id = vi.venda_id
    WHERE strftime('%Y', v.data_hora) = ? AND strftime('%m', v.data_hora) = ?
  `).get(ano, mes);

  const maisVendidos = db.prepare(`
    SELECT vi.produto_nome, SUM(vi.quantidade) AS quantidade_total, SUM(vi.subtotal) AS total_gerado
    FROM venda_itens vi
    JOIN vendas v ON v.id = vi.venda_id
    WHERE strftime('%Y', v.data_hora) = ? AND strftime('%m', v.data_hora) = ?
    GROUP BY vi.produto_nome
    ORDER BY quantidade_total DESC
    LIMIT 10
  `).all(ano, mes);

  res.json({
    ano,
    mes,
    numero_vendas: resumo.numero_vendas,
    total_vendido: resumo.total_vendido,
    lucro_total: resumo.lucro_total,
    pecas_vendidas: pecasVendidas.total_pecas,
    mais_vendidos: maisVendidos
  });
});

// Visao anual: total vendido e lucro por mes (para grafico)
router.get('/anual', (req, res) => {
  const ano = req.query.ano || String(new Date().getFullYear());
  const porMes = db.prepare(`
    SELECT strftime('%m', data_hora) AS mes, SUM(total) AS total_vendido, SUM(lucro) AS lucro_total, COUNT(*) AS numero_vendas
    FROM vendas
    WHERE strftime('%Y', data_hora) = ?
    GROUP BY mes
    ORDER BY mes
  `).all(ano);
  res.json({ ano, meses: porMes });
});

// Produtos que precisam ser comprados (estoque no minimo ou abaixo)
router.get('/reposicao', (req, res) => {
  const produtos = db.prepare(`
    SELECT *, (estoque_minimo - quantidade) AS falta
    FROM produtos
    WHERE quantidade <= estoque_minimo
    ORDER BY falta DESC
  `).all();
  res.json(produtos);
});

module.exports = router;
