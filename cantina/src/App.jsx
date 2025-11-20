// App.jsx — Versão completa (login, indexeddb, excel, pdf, comanda, UI móvel)
import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import "jspdf-autotable";
import localforage from "localforage";

// Configuração do localforage (IndexedDB)
localforage.config({
  name: "cantina_app",
  storeName: "cantina_store"
});

// Credenciais simples (local)
const AUTH = { user: "admin", pass: "1234" };

export default function App() {
  // ---------- Autenticação ----------
  const [logged, setLogged] = useState(false);
  const [userInput, setUserInput] = useState("");
  const [passInput, setPassInput] = useState("");

  // ---------- Dados ----------
  const [products, setProducts] = useState([]); // {code,name,price}
  const [sales, setSales] = useState([]); // each sale {id,date,items,total}
  const [order, setOrder] = useState([]); // current comanda items
  const [codeInput, setCodeInput] = useState("");
  const [qtyInput, setQtyInput] = useState(1);
  const [foundProduct, setFoundProduct] = useState(null);

  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  // UI helpers
  const [showLoginError, setShowLoginError] = useState(false);

  // ---------- Inicialização: carregar do IndexedDB ----------
  useEffect(() => {
    async function loadAll() {
      const p = (await localforage.getItem("products")) || [];
      const s = (await localforage.getItem("sales")) || [];
      setProducts(p);
      setSales(s);
    }
    loadAll();
  }, []);

  // Sempre que products ou sales mudarem, salva no indexeddb
  useEffect(() => {
    localforage.setItem("products", products);
  }, [products]);

  useEffect(() => {
    localforage.setItem("sales", sales);
  }, [sales]);

  // ---------- Autenticação simples ----------
  function handleLogin(e) {
    e.preventDefault();
    if (userInput === AUTH.user && passInput === AUTH.pass) {
      setLogged(true);
      setShowLoginError(false);
    } else {
      setShowLoginError(true);
    }
  }

  function handleLogout() {
    setLogged(false);
    setUserInput("");
    setPassInput("");
  }

  // ---------- Produtos CRUD (com validação) ----------
  function addProduct({ code, name, price }) {
    // normaliza inputs
    const codeStr = String(code || "").trim();
    const nameStr = String(name || "").trim();
    const priceRaw = price;

    if (!codeStr || !nameStr || priceRaw === "" || priceRaw === null || isNaN(priceRaw)) {
      return alert("Preencha todos os campos do produto.");
    }
    const priceNum = Number(priceRaw);
    if (priceNum <= 0) return alert("O preço deve ser maior que zero.");
    if (products.some((p) => p.code === codeStr)) return alert("Código já cadastrado.");

    setProducts((prev) => [...prev, { code: codeStr, name: nameStr, price: priceNum }]);
  }

  function deleteProduct(code) {
    if (!window.confirm("Excluir produto?")) return;
    setProducts((prev) => prev.filter((p) => p.code !== code));
  }

  // ---------- Localizar produto por código (comanda) ----------
  useEffect(() => {
    if (!codeInput) return setFoundProduct(null);
    const prod = products.find((p) => p.code === codeInput);
    setFoundProduct(prod || null);
  }, [codeInput, products]);

  // ---------- Adicionar item à comanda ----------
  function addToOrder() {
    if (!foundProduct) return alert("Produto não encontrado.");
    const qty = Number(qtyInput) || 1;
    if (qty <= 0) return alert("Quantidade inválida.");

    const item = {
      code: foundProduct.code,
      name: foundProduct.name,
      unitPrice: Number(foundProduct.price),
      qty,
      total: Number((foundProduct.price * qty).toFixed(2)),
    };
    setOrder((prev) => [...prev, item]);
    setCodeInput("");
    setQtyInput(1);
    setFoundProduct(null);
  }

  function removeOrderItem(i) {
    setOrder((prev) => prev.filter((_, idx) => idx !== i));
  }

  function orderTotal() {
    return order.reduce((acc, it) => acc + Number(it.total), 0).toFixed(2);
  }

  // ---------- Finalizar comanda (salva venda) ----------
  function finalizeOrder() {
    if (order.length === 0) return alert("Comanda vazia.");
    const total = Number(order.reduce((a, b) => a + Number(b.total), 0).toFixed(2));
    const sale = { id: Date.now(), date: new Date().toISOString(), items: order, total };
    setSales((prev) => [sale, ...prev]);
    setOrder([]);
    alert(`Comanda finalizada. Total: R$ ${total.toFixed(2)}`);
  }

  // ---------- Exportar produtos/vendas para Excel ----------
  function exportProductsExcel() {
    const ws = XLSX.utils.json_to_sheet(products);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Produtos");
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([wbout], { type: "application/octet-stream" }), "produtos.xlsx");
  }

  function exportSalesExcel() {
    // transforma vendas em linhas: id,date,code,name,qty,total(item),saleTotal
    const rows = [];
    sales.forEach((s) => {
      s.items.forEach((it) => {
        rows.push({
          saleId: s.id,
          date: s.date,
          code: it.code,
          name: it.name,
          qty: it.qty,
          itemTotal: it.total,
          saleTotal: s.total,
        });
      });
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Vendas");
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([wbout], { type: "application/octet-stream" }), "vendas.xlsx");
  }

  // ---------- Gerar relatório de vendas (agrupar por item) ----------
  function getSalesReport(from = filterFrom, to = filterTo) {
    let filtered = sales.slice();
    if (from) {
      const f = new Date(from);
      filtered = filtered.filter((s) => new Date(s.date) >= f);
    }
    if (to) {
      const t = new Date(to);
      t.setHours(23, 59, 59, 999);
      filtered = filtered.filter((s) => new Date(s.date) <= t);
    }
    const map = {};
    filtered.forEach((sale) => {
      sale.items.forEach((it) => {
        if (!map[it.code]) map[it.code] = { code: it.code, name: it.name, qty: 0, revenue: 0 };
        map[it.code].qty += Number(it.qty);
        map[it.code].revenue += Number(it.total);
      });
    });
    const arr = Object.values(map).map((r) => ({ ...r, revenue: Number(r.revenue.toFixed(2)) }));
    const totalRevenue = arr.reduce((a, b) => a + b.revenue, 0);
    return { items: arr, totalRevenue };
  }

  // ---------- Exportar relatório para PDF ----------
  function exportSalesReportPDF() {
    const { items, totalRevenue } = getSalesReport();
    const doc = new jsPDF();
    doc.text("Relatório de Vendas - Cantina", 14, 20);
    doc.text(`Período: ${filterFrom || "-"} até ${filterTo || "-"}`, 14, 26);
    const rows = items.map((r) => [r.code, r.name, r.qty, Number(r.revenue).toFixed(2)]);
    doc.autoTable({ head: [["Código", "Descrição", "Qtd vendida", "Valor total"]], body: rows, startY: 34 });
    const finalY = (doc.lastAutoTable && doc.lastAutoTable.finalY) || 90;
    doc.text(`Total arrecadado: R$ ${Number(totalRevenue).toFixed(2)}`, 14, finalY + 10);
    doc.save("relatorio_vendas.pdf");
  }

  // ---------- Gerar/Imprimir comanda em PDF (cupom) ----------
  function printOrderPDF(sale) {
    // sale optional: if provided, print that sale; else print current order
    const itemsToPrint = sale ? sale.items : order;
    const totalToPrint = sale ? sale.total : Number(orderTotal());
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [80, 200], // cupom estreito
    });

    doc.setFontSize(10);
    doc.text("CANTINA - CUPOM", 10, 10);
    doc.setFontSize(9);
    doc.text(`Data: ${new Date().toLocaleString()}`, 10, 16);
    doc.text("--------------------------------", 10, 20);
    const rows = itemsToPrint.map((it) => [it.qty + "x", it.name, `R$ ${Number(it.total).toFixed(2)}`]);
    doc.autoTable({
      startY: 24,
      theme: "plain",
      styles: { fontSize: 8 },
      head: [["Qtd", "Produto", "Valor"]],
      body: rows,
      columnStyles: { 0: { cellWidth: 12 }, 2: { halign: "right" } },
    });
    const finalY = (doc.lastAutoTable && doc.lastAutoTable.finalY) || 80;
    doc.text("--------------------------------", 10, finalY + 6);
    doc.setFontSize(10);
    doc.text(`TOTAL: R$ ${Number(totalToPrint).toFixed(2)}`, 10, finalY + 14);
    doc.save(`comanda_${Date.now()}.pdf`);
  }

  // ---------- UI components ----------
  if (!logged) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div style={{ width: 360 }} className="bg-white p-6 rounded shadow">
          <h2 className="text-xl font-bold mb-4">Entrar — Cantina</h2>
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              placeholder="Usuário"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              className="w-full p-2 border rounded"
            />
            <input
              placeholder="Senha"
              type="password"
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              className="w-full p-2 border rounded"
            />
            {showLoginError && <div style={{ color: "red" }}>Credenciais inválidas</div>}
            <button className="w-full p-2 bg-blue-600 text-white rounded" type="submit">Entrar</button>
          </form>
          <div className="text-sm text-gray-600 mt-3">Usuário: <b>admin</b> / Senha: <b>1234</b></div>
        </div>
      </div>
    );
  }

  // ---------- App principal ----------
  return (
    <div className="min-h-screen p-4 bg-gray-50">
      <div style={{ maxWidth: 980 }} className="mx-auto bg-white rounded-lg shadow p-4">
        <header className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">Cantina — Painel</h1>
          <div className="flex items-center gap-2">
            <button onClick={handleLogout} className="px-3 py-1 border rounded">Sair</button>
            <button onClick={() => { exportProductsExcel(); }} className="px-3 py-1 border rounded">Exportar Produtos (Excel)</button>
            <button onClick={() => { exportSalesExcel(); }} className="px-3 py-1 border rounded">Exportar Vendas (Excel)</button>
          </div>
        </header>

        <main className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Coluna esquerda: Comanda */}
          <section className="p-3 border rounded">
            <h2 className="font-semibold text-lg mb-2">Comanda (entrada rápida)</h2>
            <div className="space-y-2">
              <input placeholder="Código do item" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} className="w-full p-2 border rounded"/>
              <div className="flex gap-2">
                <input type="number" min={1} value={qtyInput} onChange={(e) => setQtyInput(e.target.value)} className="p-2 border rounded w-32"/>
                <button onClick={addToOrder} className="flex-1 p-2 bg-blue-600 text-white rounded">Adicionar</button>
              </div>
              {foundProduct ? <div className="text-sm text-gray-700">Encontrado: {foundProduct.name} — R$ {Number(foundProduct.price).toFixed(2)}</div> : codeInput ? <div className="text-sm text-red-600">Produto não encontrado</div> : null}
            </div>

            <div className="mt-3">
              <table className="w-full text-sm">
                <thead><tr className="text-left border-b"><th>Descrição</th><th>Unit</th><th>Qtd</th><th>Valor</th><th></th></tr></thead>
                <tbody>
                  {order.map((it, i) => (
                    <tr key={i} className="border-b">
                      <td>{it.name}</td>
                      <td>R$ {Number(it.unitPrice).toFixed(2)}</td>
                      <td>{it.qty}</td>
                      <td>R$ {Number(it.total).toFixed(2)}</td>
                      <td><button className="text-red-600" onClick={() => removeOrderItem(i)}>Remover</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-2 text-right font-bold">Total: R$ {orderTotal()}</div>
              <div className="mt-2 flex gap-2">
                <button className="flex-1 p-2 bg-green-600 text-white rounded" onClick={finalizeOrder}>Finalizar comanda</button>
                <button className="p-2 border rounded" onClick={() => printOrderPDF()}>Imprimir (PDF)</button>
              </div>
            </div>
          </section>

          {/* Coluna direita: Produtos e Relatórios */}
          <section className="p-3 border rounded">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-lg">Produtos (Cadastro)</h2>
              <small className="text-xs text-gray-600">Salvo em IndexedDB</small>
            </div>

            <ProductForm onAdd={addProduct} />

            <div className="mt-3" style={{ maxHeight: 220, overflow: "auto" }}>
              <table className="w-full text-sm">
                <thead><tr className="text-left border-b"><th>Código</th><th>Descrição</th><th>Preço</th><th></th></tr></thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.code} className="border-b">
                      <td>{p.code}</td>
                      <td>{p.name}</td>
                      <td>R$ {Number(p.price).toFixed(2)}</td>
                      <td><button className="text-red-600" onClick={() => deleteProduct(p.code)}>Excluir</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <hr className="my-3" />

            <h3 className="font-semibold">Relatório de Vendas</h3>
            <div className="flex gap-2 mt-2">
              <label className="flex items-center gap-2 text-sm">De: <input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} className="p-1 border rounded" /></label>
              <label className="flex items-center gap-2 text-sm">Até: <input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} className="p-1 border rounded" /></label>
            </div>
            <div className="mt-2 flex gap-2">
              <button className="p-2 border rounded" onClick={exportSalesReportPDF}>Exportar (PDF)</button>
              <button className="p-2 border rounded" onClick={() => {
                const rep = getSalesReport();
                // quick preview in alert (compact)
                if (rep.items.length === 0) return alert("Nenhuma venda no período.");
                const lines = rep.items.map(i => `${i.code} ${i.name} — ${i.qty} — R$ ${i.revenue.toFixed(2)}`);
                alert(lines.join("\\n") + `\\n\\nTotal: R$ ${rep.totalRevenue.toFixed(2)}`);
              }}>Visualizar</button>
            </div>

            <div className="mt-3">
              <h4 className="font-semibold">Histórico de vendas (últimas 20)</h4>
              <div style={{ maxHeight: 160, overflow: "auto" }}>
                {sales.slice(0, 20).map((s) => (
                  <div key={s.id} className="border-b py-2">
                    <div className="flex justify-between">
                      <div className="text-sm">{new Date(s.date).toLocaleString()}</div>
                      <div><b>R$ {Number(s.total).toFixed(2)}</b></div>
                    </div>
                    <div className="text-xs mt-1">
                      {s.items.map((it, idx) => <div key={idx}>{it.qty}x {it.name} — R$ {Number(it.total).toFixed(2)}</div>)}
                    </div>
                    <div className="mt-1">
                      <button className="text-xs p-1 border rounded mr-2" onClick={() => printOrderPDF(s)}>Imprimir venda</button>
                    </div>
                  </div>
                ))}
                {sales.length === 0 && <div className="py-2 text-sm text-gray-600">Nenhuma venda registrada</div>}
              </div>
            </div>

          </section>
        </main>

        <footer className="mt-4 text-center text-xs text-gray-500">App Cantina — persistência local (IndexedDB). Versão simples.</footer>
      </div>
    </div>
  );
}

/* ---------- Componentes auxiliares ---------- */

function ProductForm({ onAdd }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    onAdd({ code, name, price });
    setCode("");
    setName("");
    setPrice("");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 mt-2">
      <div className="grid grid-cols-3 gap-2">
        <input className="p-2 border rounded" placeholder="Código" value={code} onChange={(e) => setCode(e.target.value)} />
        <input className="p-2 border rounded col-span-2" placeholder="Descrição" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <input type="number" min="0.01" step="0.01" className="p-2 border rounded flex-1" placeholder="Preço" value={price} onChange={(e) => setPrice(e.target.value)} />
        <button className="px-3 py-2 bg-green-600 text-white rounded">Adicionar</button>
      </div>
    </form>
  );
}
