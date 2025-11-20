import React, { useState } from "react";
import jsPDF from "jspdf";

export default function App() {
  const [produtos, setProdutos] = useState([]);
  const [nome, setNome] = useState("");
  const [codigo, setCodigo] = useState("");
  const [preco, setPreco] = useState("");
  const [editando, setEditando] = useState(null);
  const [comanda, setComanda] = useState([]);
  const [quantidade, setQuantidade] = useState(1);

  // ADICIONAR OU EDITAR PRODUTO
  const salvarProduto = () => {
    if (!nome || !codigo || !preco) {
      alert("Preencha nome, código e preço!");
      return;
    }

    const novoProduto = { nome, codigo, preco: parseFloat(preco) };

    if (editando !== null) {
      const atualizados = [...produtos];
      atualizados[editando] = novoProduto;
      setProdutos(atualizados);
      setEditando(null);
    } else {
      setProdutos([...produtos, novoProduto]);
    }

    setNome("");
    setCodigo("");
    setPreco("");
  };

  // REMOVER PRODUTO
  const removerProduto = (index) => {
    const novos = produtos.filter((_, i) => i !== index);
    setProdutos(novos);
  };

  // EDITAR PRODUTO
  const editarProduto = (index) => {
    const p = produtos[index];
    setNome(p.nome);
    setCodigo(p.codigo);
    setPreco(p.preco);
    setEditando(index);
  };

  // ADICIONAR À COMANDA
  const adicionarComanda = () => {
    const p = produtos.find((x) => x.codigo === codigo);
    if (!p) {
      alert("Código não encontrado!");
      return;
    }
    setComanda([...comanda, { ...p, quantidade }]);
    setCodigo("");
    setQuantidade(1);
  };

  // FINALIZAR COMANDA
  const totalComanda = comanda.reduce((acc, item) => acc + item.preco * item.quantidade, 0);

  // GERAR PDF
  function generateComandaPDF(items, total) {
    if (!items || items.length === 0) {
      alert("A comanda está vazia!");
      return;
    }

    const pdf = new jsPDF();
    pdf.setFontSize(16);
    pdf.text("Comanda da Cantina", 10, 10);

    let y = 25;
    pdf.setFontSize(12);

    items.forEach((item, index) => {
      pdf.text(`${index + 1}. ${item.nome} — Qtd: ${item.quantidade} — R$ ${(item.preco * item.quantidade).toFixed(2)}`,
        10,
        y
      );
      y += 8;
    });

    pdf.text(`TOTAL: R$ ${total.toFixed(2)}`, 10, y + 10);
    pdf.save("comanda.pdf");
  }

  return (
    <div style={{ padding: 20, fontFamily: "Arial", maxWidth: 400, margin: "auto" }}>
      <h2>📦 Cadastro de Produtos</h2>

      <input placeholder="Nome" value={nome} onChange={(e) => setNome(e.target.value)} /><br /><br />
      <input placeholder="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} /><br /><br />
      <input placeholder="Preço" value={preco} onChange={(e) => setPreco(e.target.value)} /><br /><br />

      <button onClick={salvarProduto} style={{ width: "100%", padding: 10 }}>
        {editando !== null ? "Salvar Alterações" : "Adicionar Produto"}
      </button>

      <h3>📋 Produtos Cadastrados</h3>
      {produtos.map((p, i) => (
        <div key={i} style={{ border: "1px solid #ccc", padding: 10, marginTop: 10 }}>
          <b>{p.nome}</b> — Código: {p.codigo} — R${p.preco.toFixed(2)}

          <div style={{ marginTop: 5, display: "flex", gap: 10 }}>
            <button onClick={() => editarProduto(i)}>Editar</button>
            <button onClick={() => removerProduto(i)} style={{ background: "#c00", color: "white" }}>Excluir</button>

      {/* Botões extras no final */}
      <button onClick={() => gerarProdutosPDF(produtos)} style={{ width: "100%", padding: 10, background: "#0a0", color: "white", marginTop: 10 }}>
        Gerar PDF dos Produtos
      </button>

      <button onClick={() => gerarRelatorioPDF(comanda)} style={{ width: "100%", padding: 10, background: "#880", color: "white", marginTop: 10 }}>
        Gerar Relatório Diário
      </button>

      <button onClick={() => gerarCupomComanda(comanda, totalComanda)} style={{ width: "100%", padding: 10, background: "#444", color: "white", marginTop: 10 }}>
        Imprimir Cupom
      </button>

      <button onClick={() => enviarWhatsApp(comanda, totalComanda)} style={{ width: "100%", padding: 10, background: "#0b8", color: "white", marginTop: 10 }}>
        Enviar Comanda no WhatsApp
      </button>

    </div>
        </div>
      ))}

      <hr />

      <h2>🧾 Comanda</h2>
      <input placeholder="Código do Produto" value={codigo} onChange={(e) => setCodigo(e.target.value)} /><br /><br />
      <input type="number" min="1" value={quantidade} onChange={(e) => setQuantidade(parseInt(e.target.value))} />
      <br /><br />

      <button onClick={adicionarComanda} style={{ width: "100%", padding: 10 }}>Adicionar à Comanda</button>

      <h3>Itens:</h3>
      {comanda.map((item, i) => (
        <div key={i}>
          {item.quantidade}x {item.nome} — R${(item.preco * item.quantidade).toFixed(2)}
        </div>
      ))}

      <h2>Total: R${totalComanda.toFixed(2)}</h2>

      <button onClick={() => generateComandaPDF(comanda, totalComanda)} style={{ width: "100%", padding: 10, background: "#009", color: "white" }}>
        Gerar Comanda PDF
      </button>
    </div>
  );
}
