# Sistema de Estoque — Loja de Roupas

Sistema completo de controle de estoque com painel web, banco de dados próprio,
ponto de venda (PDV) com baixa automática de estoque, relatórios mensais de
lucro/saída e alerta de produtos para comprar.

## O que o sistema faz

- **Produtos**: cadastrar, editar e excluir roupas (nome, categoria, tamanho, cor,
  fornecedor, preço de custo, preço de venda, quantidade em estoque, estoque mínimo).
- **Venda (PDV)**: monta um carrinho, finaliza a venda, dá baixa automática no
  estoque e calcula o lucro de cada venda (preço de venda − preço de custo).
- **Impressão**: ao finalizar a venda, abre a janela de impressão do navegador
  com o recibo formatado (funciona em qualquer impressora, comum ou térmica —
  basta escolher a impressora na janela de impressão do Windows/Mac).
- **Histórico**: consulta de todas as vendas por mês/ano, com opção de reimprimir
  o recibo de qualquer venda.
- **Relatórios**: total vendido, lucro e peças vendidas por mês; gráfico de vendas
  por mês no ano; produtos mais vendidos.
- **Reposição**: lista automática de produtos com estoque igual ou abaixo do
  mínimo definido — é o "o que preciso comprar".
- **Banco de dados real** (SQLite, arquivo `data/estoque.db`): tudo o que for
  cadastrado, vendido ou editado fica salvo permanentemente. Como é um servidor
  central, **vários computadores/funcionários acessando o mesmo endereço veem o
  mesmo estoque em tempo real** (todos consultam o mesmo servidor).

## Como rodar localmente (testar antes de subir pro cliente)

Pré-requisito: [Node.js](https://nodejs.org) instalado (versão 18 ou mais recente).

```bash
cd estoque-sistema
npm install
npm start
```

Depois acesse **http://localhost:3000** no navegador.

O banco de dados é criado automaticamente na primeira vez, na pasta `data/estoque.db`.
Faça backup periódico desse arquivo — ele contém todo o estoque e histórico de vendas.

## Como colocar no ar para o cliente usar de verdade

Você precisa de um servidor que rode Node.js continuamente (diferente de uma
hospedagem de site estático). Algumas opções simples e baratas:

1. **VPS próprio** (ex: Hetzner, DigitalOcean, Contabo): sobe o Node.js com
   `pm2` (`npm i -g pm2 && pm2 start server.js`) para o sistema reiniciar sozinho
   se cair ou se o servidor reiniciar.
2. **Railway / Render**: conecta o repositório do GitHub e ele sobe sozinho.
   **Atenção**: nos planos gratuitos desses serviços o disco pode ser apagado a
   cada novo deploy — nesse caso configure um "volume/disco persistente" para a
   pasta `data/`, senão o estoque se perde a cada atualização do sistema.
3. Qualquer hospedagem que aceite aplicações Node.js (a maioria das hospedagens
   de site comum, tipo cPanel compartilhado, **não** roda Node.js — verifique
   antes com quem hospeda o site atual do cliente).

## Como integrar com o site que já existe

Como você ainda não decidiu o formato exato, o sistema já foi feito para os dois
caminhos mais comuns, sem precisar reescrever nada:

- **Painel separado** (mais simples e recomendado para começar): hospede este
  sistema em um endereço próprio, por exemplo `estoque.seudominio.com.br`, e
  a equipe do cliente acessa esse link para mexer no estoque. O site principal
  continua exatamente como está, sem nenhuma alteração.
- **Dentro do site atual**: dá pra colocar esse painel como uma página/rota do
  próprio site (ex: `seudominio.com.br/estoque`) ou embutido via `<iframe>`.
  O CORS já está liberado no servidor (`server.js`), então o site principal
  também consegue puxar dados do estoque via `fetch()` caso no futuro vocês
  queiram mostrar, por exemplo, "produtos disponíveis" na loja online.

Quando você decidir o formato, me diga o endereço/domínio final que eu ajusto
os detalhes de configuração (CORS, rota base, etc.) para esse cenário específico.

## Estrutura do projeto

```
estoque-sistema/
├── server.js              # servidor Express (ponto de entrada)
├── src/
│   ├── db.js               # conexão e schema do banco SQLite
│   └── routes/
│       ├── products.js     # CRUD de produtos
│       ├── sales.js        # registrar vendas (baixa de estoque + lucro)
│       └── reports.js      # relatórios mensais/anuais e reposição
├── public/                 # painel (frontend)
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
└── data/estoque.db         # banco de dados (criado automaticamente)
```

## Segurança (importante antes de entregar pro cliente)

Este sistema, do jeito que está, **não tem login/senha** — qualquer pessoa com o
link consegue editar o estoque. Para uso real com o cliente, recomendo
adicionarmos uma tela de login antes de colocar no ar em produção. Posso montar
isso na próxima etapa se você quiser.

## Próximos passos sugeridos

- [ ] Definir o domínio/endereço final de acesso
- [ ] Adicionar tela de login (usuário e senha para a equipe do cliente)
- [ ] Configurar backup automático do arquivo `data/estoque.db`
- [ ] Escolher onde hospedar (VPS, Railway, Render etc.)
