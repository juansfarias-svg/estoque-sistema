const API = '/api';

// ---------- Utilidades ----------
const formatarMoeda = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
const formatarData = (iso) => new Date(iso.replace(' ', 'T') + 'Z').toLocaleString('pt-BR');

function setPreviewImagem(url) {
  const preview = document.getElementById('produto-preview');
  if (!url) {
    preview.innerHTML = '';
    return;
  }
  preview.innerHTML = `<img src="${url}" alt="Pré-visualização do produto">`;
}

const NOMES_MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(API + path, {
    ...options,
    headers
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.erro || 'Erro na requisição');
  return data;
}

// ---------- Navegação ----------
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => irParaPagina(btn.dataset.page));
});

function irParaPagina(pagina) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === pagina));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + pagina));
  if (pagina === 'dashboard') carregarDashboard();
  if (pagina === 'produtos') carregarProdutos();
  if (pagina === 'historico') carregarHistorico();
  if (pagina === 'relatorios') carregarRelatorios();
  if (pagina === 'reposicao') carregarReposicao();
}

// popular selects de mes/ano
function popularSelectMesAno(selMes, selAno) {
  const hoje = new Date();
  selMes.innerHTML = NOMES_MESES.map((nome, i) =>
    `<option value="${i + 1}" ${i + 1 === hoje.getMonth() + 1 ? 'selected' : ''}>${nome}</option>`
  ).join('');
  const anoAtual = hoje.getFullYear();
  let opts = '';
  for (let a = anoAtual - 3; a <= anoAtual + 1; a++) {
    opts += `<option value="${a}" ${a === anoAtual ? 'selected' : ''}>${a}</option>`;
  }
  selAno.innerHTML = opts;
}

// ==================== DASHBOARD ====================
async function carregarDashboard() {
  const hoje = new Date();
  const resumo = await api(`/relatorios/mensal?mes=${hoje.getMonth() + 1}&ano=${hoje.getFullYear()}`);
  const reposicao = await api('/produtos/estoque-baixo');

  document.getElementById('dashboard-cards').innerHTML = `
    <div class="card"><div class="label">Vendas este mês</div><div class="value">${resumo.numero_vendas}</div></div>
    <div class="card"><div class="label">Total vendido</div><div class="value">${formatarMoeda(resumo.total_vendido)}</div></div>
    <div class="card"><div class="label">Lucro do mês</div><div class="value">${formatarMoeda(resumo.lucro_total)}</div></div>
    <div class="card"><div class="label">Peças vendidas</div><div class="value">${resumo.pecas_vendidas}</div></div>
    <div class="card alert"><div class="label">Produtos para comprar</div><div class="value">${reposicao.length}</div></div>
  `;

  document.querySelector('#tabela-mais-vendidos tbody').innerHTML = resumo.mais_vendidos.map(p => `
    <tr><td>${p.produto_nome}</td><td>${p.quantidade_total}</td><td>${formatarMoeda(p.total_gerado)}</td></tr>
  `).join('') || '<tr><td colspan="3">Nenhuma venda ainda este mês.</td></tr>';

  document.querySelector('#tabela-reposicao-resumo tbody').innerHTML = reposicao.slice(0, 8).map(p => `
    <tr><td>${p.nome}</td><td>${p.quantidade}</td><td>${p.estoque_minimo}</td></tr>
  `).join('') || '<tr><td colspan="3">Estoque em dia 🎉</td></tr>';
}

// ==================== PRODUTOS ====================
async function carregarProdutos() {
  const busca = document.getElementById('busca-produto').value;
  const produtos = await api(`/produtos${busca ? '?busca=' + encodeURIComponent(busca) : ''}`);
  document.getElementById('tabela-produtos').innerHTML = produtos.map(p => `
    <tr class="${p.quantidade <= p.estoque_minimo ? 'linha-alerta' : ''}">
      <td>
        <div class="produto-cell">
          <div class="produto-title-row">
            ${p.imagem_url ? `<img class="produto-thumb" src="${p.imagem_url}" alt="${p.nome}">` : ''}
            <div>
              <strong>${p.nome}</strong>
              ${p.tamanho || p.cor ? `<div class="produto-meta">${[p.tamanho, p.cor].filter(Boolean).join(' • ')}</div>` : ''}
              ${p.categoria ? `<div class="produto-meta">${p.categoria}</div>` : ''}
            </div>
          </div>
        </div>
      </td>
      <td>${p.marca || '-'}</td>
      <td>${p.codigo || '-'}</td>
      <td>${p.colecao || '-'}</td>
      <td><span class="status-pill ${p.status === 'Destaque' ? 'status-destaque' : p.status === 'Inativo' ? 'status-inativo' : 'status-ativo'}">${p.status || 'Ativo'}</span></td>
      <td>${p.quantidade} / ${p.estoque_minimo}</td>
      <td>${formatarMoeda(p.preco_venda)}</td>
      <td>
        <button class="btn-icon" onclick="editarProduto(${p.id})" title="Editar">✏️</button>
        <button class="btn-icon" onclick="excluirProduto(${p.id})" title="Excluir">🗑️</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="8">Nenhum produto cadastrado.</td></tr>';
}

document.getElementById('busca-produto').addEventListener('input', () => carregarProdutos());

const modalProduto = document.getElementById('modal-produto');
document.getElementById('btn-novo-produto').addEventListener('click', () => abrirModalProduto());
document.getElementById('btn-cancelar-produto').addEventListener('click', () => modalProduto.classList.remove('active'));

function abrirModalProduto(produto = null) {
  document.getElementById('modal-produto-titulo').textContent = produto ? 'Editar Produto' : 'Novo Produto';
  document.getElementById('produto-id').value = produto ? produto.id : '';
  document.getElementById('produto-nome').value = produto ? produto.nome : '';
  document.getElementById('produto-categoria').value = produto ? (produto.categoria || '') : '';
  document.getElementById('produto-tamanho').value = produto ? (produto.tamanho || '') : '';
  document.getElementById('produto-cor').value = produto ? (produto.cor || '') : '';
  document.getElementById('produto-fornecedor').value = produto ? (produto.fornecedor || '') : '';
  document.getElementById('produto-marca').value = produto ? (produto.marca || '') : '';
  document.getElementById('produto-codigo').value = produto ? (produto.codigo || '') : '';
  document.getElementById('produto-colecao').value = produto ? (produto.colecao || '') : '';
  document.getElementById('produto-status').value = produto ? (produto.status || 'Ativo') : 'Ativo';
  document.getElementById('produto-imagem-url-valor').value = produto ? (produto.imagem_url || '') : '';
  document.getElementById('produto-imagem').value = '';
  setPreviewImagem(produto ? (produto.imagem_url || '') : '');
  document.getElementById('produto-descricao').value = produto ? (produto.descricao || '') : '';
  document.getElementById('produto-preco-custo').value = produto ? produto.preco_custo : '';
  document.getElementById('produto-preco-venda').value = produto ? produto.preco_venda : '';
  document.getElementById('produto-quantidade').value = produto ? produto.quantidade : 0;
  document.getElementById('produto-estoque-minimo').value = produto ? produto.estoque_minimo : 3;
  modalProduto.classList.add('active');
}

async function editarProduto(id) {
  const produto = await api(`/produtos/${id}`);
  abrirModalProduto(produto);
}

async function excluirProduto(id) {
  if (!confirm('Tem certeza que deseja excluir este produto?')) return;
  await api(`/produtos/${id}`, { method: 'DELETE' });
  carregarProdutos();
}

document.getElementById('produto-imagem').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => setPreviewImagem(reader.result);
  reader.readAsDataURL(file);
});

document.getElementById('form-produto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('produto-id').value;
  const formData = new FormData();
  const imagemFile = document.getElementById('produto-imagem').files[0];

  formData.append('nome', document.getElementById('produto-nome').value);
  formData.append('categoria', document.getElementById('produto-categoria').value);
  formData.append('tamanho', document.getElementById('produto-tamanho').value);
  formData.append('cor', document.getElementById('produto-cor').value);
  formData.append('fornecedor', document.getElementById('produto-fornecedor').value);
  formData.append('marca', document.getElementById('produto-marca').value);
  formData.append('codigo', document.getElementById('produto-codigo').value);
  formData.append('colecao', document.getElementById('produto-colecao').value);
  formData.append('status', document.getElementById('produto-status').value);
  formData.append('descricao', document.getElementById('produto-descricao').value);
  formData.append('preco_custo', document.getElementById('produto-preco-custo').value);
  formData.append('preco_venda', document.getElementById('produto-preco-venda').value);
  formData.append('quantidade', document.getElementById('produto-quantidade').value);
  formData.append('estoque_minimo', document.getElementById('produto-estoque-minimo').value);
  formData.append('imagem_url', document.getElementById('produto-imagem-url-valor').value);
  if (imagemFile) {
    formData.append('imagem', imagemFile);
  }

  try {
    const res = await fetch(`${API}${id ? `/produtos/${id}` : '/produtos'}`, {
      method: id ? 'PUT' : 'POST',
      body: formData
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.erro || 'Erro ao salvar produto');
    modalProduto.classList.remove('active');
    carregarProdutos();
  } catch (err) {
    alert(err.message);
  }
});

// ==================== VENDAS (PDV) ====================
let carrinho = [];

document.getElementById('pdv-busca-produto').addEventListener('input', async (e) => {
  const termo = e.target.value.trim();
  const resultadosEl = document.getElementById('pdv-resultados');
  if (!termo) { resultadosEl.innerHTML = ''; return; }
  const produtos = await api(`/produtos?busca=${encodeURIComponent(termo)}`);
  resultadosEl.innerHTML = produtos.map(p => `
    <div class="pdv-resultado-item">
      <div class="pdv-product-info">
        ${p.imagem_url ? `<img class="pdv-product-thumb" src="${p.imagem_url}" alt="${p.nome}">` : '<div class="pdv-product-thumb" style="background:#f3f4f6"></div>'}
        <div class="pdv-product-text">
          <strong>${p.nome}</strong>
          <span>${[p.tamanho, p.cor].filter(Boolean).join(' • ')} • ${p.quantidade} em estoque</span>
          <span>${formatarMoeda(p.preco_venda)}</span>
        </div>
      </div>
      <button onclick='adicionarAoCarrinho(${JSON.stringify(p)})'>Adicionar</button>
    </div>
  `).join('') || '<div class="pdv-resultado-item">Nenhum produto encontrado.</div>';
});

function adicionarAoCarrinho(produto) {
  if (produto.quantidade <= 0) { alert('Produto sem estoque disponível.'); return; }
  const existente = carrinho.find(i => i.produto_id === produto.id);
  if (existente) {
    if (existente.quantidade + 1 > produto.quantidade) { alert('Quantidade maior que o estoque disponível.'); return; }
    existente.quantidade++;
  } else {
    carrinho.push({ produto_id: produto.id, nome: produto.nome, preco: produto.preco_venda, estoqueDisponivel: produto.quantidade, quantidade: 1 });
  }
  renderizarCarrinho();
}

function alterarQuantidadeCarrinho(produtoId, delta) {
  const item = carrinho.find(i => i.produto_id === produtoId);
  if (!item) return;
  const novaQtd = item.quantidade + delta;
  if (novaQtd <= 0) {
    carrinho = carrinho.filter(i => i.produto_id !== produtoId);
  } else if (novaQtd > item.estoqueDisponivel) {
    alert('Quantidade maior que o estoque disponível.');
    return;
  } else {
    item.quantidade = novaQtd;
  }
  renderizarCarrinho();
}

function removerDoCarrinho(produtoId) {
  carrinho = carrinho.filter(i => i.produto_id !== produtoId);
  renderizarCarrinho();
}

function renderizarCarrinho() {
  document.getElementById('carrinho-itens').innerHTML = carrinho.map(i => `
    <tr>
      <td>${i.nome}</td>
      <td>
        <button class="btn-icon" onclick="alterarQuantidadeCarrinho(${i.produto_id}, -1)">−</button>
        ${i.quantidade}
        <button class="btn-icon" onclick="alterarQuantidadeCarrinho(${i.produto_id}, 1)">+</button>
      </td>
      <td>${formatarMoeda(i.preco)}</td>
      <td>${formatarMoeda(i.preco * i.quantidade)}</td>
      <td><button class="btn-icon" onclick="removerDoCarrinho(${i.produto_id})">🗑️</button></td>
    </tr>
  `).join('') || '<tr><td colspan="5">Carrinho vazio.</td></tr>';

  const total = carrinho.reduce((s, i) => s + i.preco * i.quantidade, 0);
  document.getElementById('carrinho-total').textContent = formatarMoeda(total);
  document.getElementById('cart-count').textContent = `${carrinho.reduce((s, i) => s + i.quantidade, 0)} itens`;
}

document.getElementById('btn-finalizar-venda').addEventListener('click', async () => {
  if (carrinho.length === 0) { alert('Adicione produtos ao carrinho antes de finalizar.'); return; }
  const payload = {
    itens: carrinho.map(i => ({ produto_id: i.produto_id, quantidade: i.quantidade })),
    forma_pagamento: document.getElementById('forma-pagamento').value,
    cliente: document.getElementById('cliente-nome').value
  };
  try {
    const venda = await api('/vendas', { method: 'POST', body: JSON.stringify(payload) });
    imprimirRecibo(venda);
    carrinho = [];
    renderizarCarrinho();
    document.getElementById('cliente-nome').value = '';
    document.getElementById('pdv-busca-produto').value = '';
    document.getElementById('pdv-resultados').innerHTML = '';
    alert('Venda finalizada com sucesso!');
  } catch (err) {
    alert(err.message);
  }
});

function imprimirRecibo(venda) {
  const linhas = venda.itens.map(i => `
    <tr>
      <td>${i.produto_nome}</td>
      <td>${i.quantidade}</td>
      <td>${formatarMoeda(i.preco_unitario)}</td>
      <td>${formatarMoeda(i.subtotal)}</td>
    </tr>
  `).join('');

  document.getElementById('area-recibo').innerHTML = `
    <h2>Recibo de Venda</h2>
    <p style="text-align:center">${new Date().toLocaleString('pt-BR')}</p>
    <hr>
    <p>Venda #${venda.id}${venda.cliente ? ' — Cliente: ' + venda.cliente : ''}</p>
    <table>
      <thead><tr><th>Produto</th><th>Qtd</th><th>Preço</th><th>Subtotal</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
    <hr>
    <p><strong>Total: ${formatarMoeda(venda.total)}</strong></p>
    <p>Forma de pagamento: ${venda.forma_pagamento || '-'}</p>
    <hr>
    <p style="text-align:center">Obrigado pela preferência!</p>
  `;
  setTimeout(() => window.print(), 150);
}

// ==================== HISTORICO ====================
const selFiltroMes = document.getElementById('filtro-mes');
const selFiltroAno = document.getElementById('filtro-ano');
popularSelectMesAno(selFiltroMes, selFiltroAno);
selFiltroMes.addEventListener('change', carregarHistorico);
selFiltroAno.addEventListener('change', carregarHistorico);

async function carregarHistorico() {
  const vendas = await api(`/vendas?mes=${selFiltroMes.value}&ano=${selFiltroAno.value}`);
  document.getElementById('tabela-historico').innerHTML = vendas.map(v => `
    <tr>
      <td>${v.id}</td>
      <td>${formatarData(v.data_hora)}</td>
      <td>${formatarMoeda(v.total)}</td>
      <td>${formatarMoeda(v.lucro)}</td>
      <td>${v.forma_pagamento || '-'}</td>
      <td>${v.cliente || '-'}</td>
      <td><button class="btn-icon" onclick="reimprimir(${v.id})">🖨️</button></td>
    </tr>
  `).join('') || '<tr><td colspan="7">Nenhuma venda nesse período.</td></tr>';
}

async function reimprimir(id) {
  const venda = await api(`/vendas/${id}`);
  imprimirRecibo(venda);
}

// ==================== RELATORIOS ====================
const selRelMes = document.getElementById('rel-mes');
const selRelAno = document.getElementById('rel-ano');
popularSelectMesAno(selRelMes, selRelAno);
selRelMes.addEventListener('change', carregarRelatorios);
selRelAno.addEventListener('change', carregarRelatorios);

async function carregarRelatorios() {
  const resumo = await api(`/relatorios/mensal?mes=${selRelMes.value}&ano=${selRelAno.value}`);
  document.getElementById('relatorio-cards').innerHTML = `
    <div class="card"><div class="label">Vendas no mês</div><div class="value">${resumo.numero_vendas}</div></div>
    <div class="card"><div class="label">Total vendido (saída)</div><div class="value">${formatarMoeda(resumo.total_vendido)}</div></div>
    <div class="card"><div class="label">Lucro no mês</div><div class="value">${formatarMoeda(resumo.lucro_total)}</div></div>
    <div class="card"><div class="label">Peças vendidas</div><div class="value">${resumo.pecas_vendidas}</div></div>
  `;

  const anual = await api(`/relatorios/anual?ano=${selRelAno.value}`);
  desenharGraficoAnual(anual.meses);
}

function desenharGraficoAnual(dadosPorMes) {
  const canvas = document.getElementById('grafico-anual');
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.clientWidth;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const valores = new Array(12).fill(0);
  dadosPorMes.forEach(d => { valores[parseInt(d.mes, 10) - 1] = d.total_vendido || 0; });

  const max = Math.max(...valores, 1);
  const larguraBarra = canvas.width / 12;

  valores.forEach((v, i) => {
    const altura = (v / max) * (canvas.height - 20);
    ctx.fillStyle = '#6d4aff';
    ctx.fillRect(i * larguraBarra + 6, canvas.height - altura, larguraBarra - 12, altura);
    ctx.fillStyle = '#6b7280';
    ctx.font = '10px sans-serif';
    ctx.fillText(NOMES_MESES[i].slice(0, 3), i * larguraBarra + 6, canvas.height - 4);
  });
}

// ==================== REPOSICAO ====================
async function carregarReposicao() {
  const produtos = await api('/relatorios/reposicao');
  document.getElementById('tabela-reposicao').innerHTML = produtos.map(p => `
    <tr>
      <td>${p.nome}</td>
      <td>${p.categoria || '-'}</td>
      <td>${p.quantidade}</td>
      <td>${p.estoque_minimo}</td>
      <td>${Math.max(p.falta, 1)} unidades</td>
    </tr>
  `).join('') || '<tr><td colspan="5">Nenhum produto precisa de reposição no momento 🎉</td></tr>';
}

// ---------- Inicialização ----------
carregarDashboard();
