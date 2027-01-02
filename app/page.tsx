"use client";

import { useEffect, useState } from "react";

interface ClientConfig {
  id: string;
  name: string;
  code: string;
  macs: string[];
  showLogo: boolean;
  logoUrl: string;
  banners: [string, string, string];
  slideIntervalSeconds: number;
  playlistUrl: string;
  extraPlaylists?: string[];
  active: boolean;
  updatedAt?: string;
}

const EMPTY_CLIENT: ClientConfig = {
  id: "",
  name: "",
  code: "",
  macs: [],
  showLogo: true,
  logoUrl: "",
  banners: ["", "", ""],
  slideIntervalSeconds: 5,
  playlistUrl: "",
  extraPlaylists: [],
  active: true,
};

export default function AdminPanelPage() {
  const [clients, setClients] = useState<ClientConfig[]>([]);
  const [selected, setSelected] = useState<ClientConfig>(EMPTY_CLIENT);
  const [macInput, setMacInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [registerMode, setRegisterMode] = useState(false);
  const [registerName, setRegisterName] = useState("");
  const [userRole, setUserRole] = useState<"admin" | "reseller">("admin");
  const [userName, setUserName] = useState("Administrador");
  const [showResellers, setShowResellers] = useState(false);
  const [resellers, setResellers] = useState<{ id: string; name: string; email: string; active: boolean }[]>([]);
  const [editingReseller, setEditingReseller] = useState<{ id: string; name: string; email: string; password: string } | null>(null);

  const loadResellers = async () => {
    const res = await fetch("/api/resellers", { cache: "no-store" });
    if (res.ok) setResellers(await res.json());
  };

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(Boolean(d.authenticated));
        if (d.role) setUserRole(d.role);
        if (d.name) setUserName(d.name);
      })
      .catch(() => setAuthenticated(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: registerMode ? "register" : "login",
        name: registerName,
        username: loginUser,
        password: loginPass,
      }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      if (data.role) setUserRole(data.role);
      if (data.name) setUserName(data.name);
      setAuthenticated(true);
      await loadClients();
    } else {
      setLoginError(data.error || "Falha ao entrar.");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setClients([]);
    setSelected(EMPTY_CLIENT);
    setAuthenticated(false);
  };

  const loadClients = async () => {
    const res = await fetch("/api/clients");
    const data = await res.json();
    setClients(data);
    if (data.length > 0 && !selected.id) {
      setSelected(data[0]);
    }
  };

  useEffect(() => {
    loadClients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = async (file: File, onSuccess: (url: string) => void) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const data = await res.json();
    if (data.url) {
      onSuccess(data.url);
      setMessage("Imagem enviada com sucesso!");
    } else {
      setMessage("Erro ao enviar imagem.");
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selected),
      });
      if (!res.ok) {
        setMessage("Erro ao salvar configuração.");
        return;
      }
      const saved = await res.json();
      await loadClients();
      setSelected(saved);
      setMessage("Configuração salva com sucesso!");
    } catch {
      setMessage("Erro ao salvar configuração.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!id) return;
    await fetch(`/api/clients?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setSelected(EMPTY_CLIENT);
    await loadClients();
    setMessage("Cliente removido.");
  };

  const addMac = () => {
    if (selected.macs.length >= 1) return;
    const clean = macInput.trim().toUpperCase().replace(/-/g, ":");
    if (!clean) return;
    setSelected({ ...selected, macs: [clean] });
    setMacInput("");
  };

  const removeMac = (mac: string) => {
    setSelected({ ...selected, macs: selected.macs.filter((m) => m !== mac) });
  };

  if (authenticated === null) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <p className="text-zinc-400 text-sm">Carregando...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl"
        >
          <div className="flex flex-col items-center gap-2 pb-2">
            <img src="/logo-boxflix.png" alt="Box Flix Player" className="h-14 w-auto object-contain" />
            <p className="text-xs text-zinc-400">
              {registerMode ? "Criar Conta de Cliente / Revenda" : "Acesso ao Painel"}
            </p>
          </div>
          {registerMode && (
            <div className="space-y-2">
              <label className="text-xs text-zinc-400">Seu Nome</label>
              <input
                type="text"
                value={registerName}
                onChange={(e) => setRegisterName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-600"
                required
              />
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs text-zinc-400">Usuário / E-mail</label>
            <input
              type="text"
              value={loginUser}
              onChange={(e) => setLoginUser(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-600"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-zinc-400">Senha</label>
            <input
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-600"
              required
            />
          </div>
          {loginError && <p className="text-xs text-red-400">{loginError}</p>}
          <button
            type="submit"
            className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 rounded-lg text-sm transition"
          >
            Entrar
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="max-w-6xl mx-auto mb-6 flex items-center justify-between border-b border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <img src="/logo-boxflix.png" alt="Box Flix Player" className="h-10 w-auto object-contain" />
          <span className="text-xs text-zinc-400">
            {userRole === "admin" ? "Painel Administrativo" : `Painel — ${userName}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {userRole === "admin" && (
            <button
              type="button"
              onClick={() => {
                setShowResellers(true);
                loadResellers();
              }}
              className="text-xs text-zinc-200 hover:text-white bg-zinc-800 border border-zinc-700 px-3 py-1.5 rounded-lg"
            >
              Cadastros
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs text-zinc-400 hover:text-white border border-zinc-800 px-3 py-1.5 rounded-lg"
          >
            Sair
          </button>
        </div>
      </div>
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Box Flix Player — Painel de Clientes & Dispositivos
            </h1>
            <p className="text-sm text-zinc-400">
              Gerencie logomarca, 3 banners e tempo do slide por Cliente e MAC da TV/Box.
            </p>
          </div>
          <button
            onClick={() => {
              const template = clients[0];
              setSelected({
                ...EMPTY_CLIENT,
                id: "",
                showLogo: template ? template.showLogo : true,
                logoUrl: template?.logoUrl || "",
                banners: template?.banners ? [...template.banners] as [string, string, string] : ["", "", ""],
                slideIntervalSeconds: template?.slideIntervalSeconds || 5,
                playlistUrl: "",
              });
              setMessage(null);
            }}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-sm transition"
          >
            + Novo Cliente
          </button>
        </header>

        {message && (
          <div className="px-4 py-2.5 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-emerald-400">
            {message}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Lista de Clientes */}
          <aside className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Clientes ({clients.length})
            </h2>
            <div className="space-y-2">
              {clients.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className={`w-full text-left p-3 rounded-lg border transition ${
                    selected.id === c.id
                      ? "bg-red-600/20 border-red-500 text-white"
                      : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="font-semibold flex items-center justify-between">
                    <span>{c.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {c.macs.length} MAC(s)
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">
                    Código: {c.code || "—"} • Slide: {c.slideIntervalSeconds}s
                  </div>
                </button>
              ))}
            </div>
          </aside>

          {/* Editor do Cliente */}
          <main className="lg:col-span-2 bg-zinc-900/70 border border-zinc-800 rounded-xl p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nome do Cliente</label>
                <input
                  value={selected.name}
                  onChange={(e) => setSelected({ ...selected, name: e.target.value })}
                  placeholder="Ex: Cliente João Silva"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Código / Login</label>
                <input
                  value={selected.code}
                  onChange={(e) => setSelected({ ...selected, code: e.target.value })}
                  placeholder="Ex: JOAO01"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                />
              </div>
            </div>

            {/* MACs */}
            <div className="space-y-2">
              <label className="block text-xs text-zinc-400">
                MAC do Dispositivo (TV / TV Box / Celular) — Apenas 1 MAC por cadastro
              </label>
              <div className="flex gap-2">
                <input
                  value={macInput}
                  onChange={(e) => setMacInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addMac()}
                  disabled={selected.macs.length >= 1}
                  placeholder={selected.macs.length >= 1 ? "Remova o MAC atual para adicionar outro" : "AA:BB:CC:DD:EE:FF"}
                  className="flex-1 px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm font-mono disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={addMac}
                  disabled={selected.macs.length >= 1}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Adicionar MAC
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {selected.macs.slice(0, 1).map((mac) => (
                  <span
                    key={mac}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800 text-xs font-mono"
                  >
                    {mac}
                    <button
                      type="button"
                      onClick={() => removeMac(mac)}
                      className="text-red-400 hover:text-red-300 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Nome da Lista + URL da Lista M3U / IPTV */}
            <div className="border-t border-zinc-800 pt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Nome da Lista
                </label>
                <input
                  value={(selected as { playlistName?: string }).playlistName || ""}
                  onChange={(e) =>
                    setSelected({ ...selected, playlistName: e.target.value } as ClientConfig)
                  }
                  maxLength={30}
                  placeholder="Ex: Minha Lista"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                />
              </div>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Lista de Canais / M3U (URL Principal)</h3>
                <button
                  type="button"
                  onClick={() =>
                    setSelected({
                      ...selected,
                      extraPlaylists: [...(selected.extraPlaylists || []), ""],
                      extraPlaylistNames: [...((selected as { extraPlaylistNames?: string[] }).extraPlaylistNames || []), ""],
                    } as ClientConfig)
                  }
                  className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-3 py-1 rounded-lg"
                >
                  + Adicionar outra lista
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={selected.playlistUrl || ""}
                  onChange={(e) => setSelected({ ...selected, playlistUrl: e.target.value })}
                  placeholder="http://servidor:80/get.php?username=...&password=...&type=m3u_plus&output=mpegts"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-zinc-950 border border-emerald-700/60 text-sm font-mono"
                />
                <span className="text-xs bg-emerald-900/60 text-emerald-300 border border-emerald-700/60 px-3 py-2 rounded-lg font-medium shrink-0">
                  Lista Principal
                </span>
              </div>
              {(selected.extraPlaylists || []).map((extraUrl, idx) => {
                const extraNames = (selected as { extraPlaylistNames?: string[] }).extraPlaylistNames || [];
                const extraName = extraNames[idx] || "";
                return (
                <div key={idx} className="flex flex-wrap items-center gap-2">
                  <input
                    value={extraName}
                    onChange={(e) => {
                      const nextNames = [...extraNames];
                      while (nextNames.length <= idx) nextNames.push("");
                      nextNames[idx] = e.target.value;
                      setSelected({ ...selected, extraPlaylistNames: nextNames } as ClientConfig);
                    }}
                    maxLength={30}
                    placeholder={`Nome da Lista ${idx + 2}`}
                    className="w-40 px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                  />
                  <input
                    value={extraUrl}
                    onChange={(e) => {
                      const next = [...(selected.extraPlaylists || [])];
                      next[idx] = e.target.value;
                      setSelected({ ...selected, extraPlaylists: next });
                    }}
                    placeholder={`Lista Extra ${idx + 2} (M3U URL)`}
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...(selected.extraPlaylists || [])];
                      const nextNames = [...extraNames];
                      while (nextNames.length < next.length) nextNames.push("");
                      const oldMain = selected.playlistUrl;
                      const oldMainName = (selected as { playlistName?: string }).playlistName || "";
                      next[idx] = oldMain;
                      nextNames[idx] = oldMainName;
                      setSelected({
                        ...selected,
                        playlistUrl: extraUrl,
                        playlistName: extraName,
                        extraPlaylists: next.filter(Boolean),
                        extraPlaylistNames: nextNames.filter((_, i) => Boolean(next[i])),
                      } as ClientConfig);
                    }}
                    className="text-xs bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 px-2.5 py-2 rounded-lg"
                  >
                    Tornar Principal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (selected.extraPlaylists || []).filter((_, i) => i !== idx);
                      const nextNames = extraNames.filter((_, i) => i !== idx);
                      setSelected({ ...selected, extraPlaylists: next, extraPlaylistNames: nextNames } as ClientConfig);
                    }}
                    className="text-xs bg-red-600/20 hover:bg-red-600/30 text-red-400 px-2.5 py-2 rounded-lg"
                  >
                    Remover
                  </button>
                </div>
                );
              })}
            </div>

            {/* Logomarca */}
            <div className="border-t border-zinc-800 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Logomarca da Barra Superior <span className="text-xs font-normal text-zinc-400">(Recomendado: 400 x 160 px, PNG)</span></h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Dica: para não pesar o servidor, acesse{" "}
                  <a href="https://pt-br.imgbb.com/" target="_blank" rel="noreferrer" className="text-red-400 underline">
                    pt-br.imgbb.com
                  </a>
                  , faça seu cadastro, envie a logo e os banners e cole apenas a URL direta da imagem aqui.
                </p>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selected.showLogo}
                    onChange={(e) => setSelected({ ...selected, showLogo: e.target.checked })}
                  />
                  Exibir logomarca no app
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  value={selected.logoUrl}
                  onChange={(e) => setSelected({ ...selected, logoUrl: e.target.value })}
                  placeholder="Cole a URL direta da logo PNG"
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                />
                {selected.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setSelected({ ...selected, logoUrl: "" })}
                    className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-red-900/50 text-xs text-red-400"
                  >
                    Remover
                  </button>
                )}
              </div>
              {selected.logoUrl && (
                <img
                  src={selected.logoUrl}
                  alt="Preview Logo"
                  className="h-14 object-contain bg-zinc-950 p-2 rounded border border-zinc-800"
                />
              )}
            </div>

            {/* 3 Banners + Tempo */}
            <div className="border-t border-zinc-800 pt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h3 className="font-semibold text-sm">3 Banners do Slide (Tela Inicial) <span className="text-xs font-normal text-zinc-400">(Recomendado: 1280 x 496 px ou 1920 x 744 px)</span></h3>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-zinc-400">Tempo entre slides (segundos):</label>
                  <input
                    type="number"
                    min={1}
                    max={3600}
                    value={selected.slideIntervalSeconds}
                    onChange={(e) =>
                      setSelected({
                        ...selected,
                        slideIntervalSeconds: Math.max(1, Number(e.target.value) || 5),
                      })
                    }
                    className="w-20 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-center"
                  />
                </div>
              </div>

              {[0, 1, 2].map((idx) => (
                <div key={idx} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-zinc-400 w-16">Banner {idx + 1}:</span>
                    <input
                      value={selected.banners[idx]}
                      onChange={(e) => {
                        const next = [...selected.banners] as [string, string, string];
                        next[idx] = e.target.value;
                        setSelected({ ...selected, banners: next });
                      }}
                      placeholder={`URL do Banner ${idx + 1}`}
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Imagem de Fundo do Aplicativo */}
            <div className="border-t border-zinc-800 pt-4 space-y-2">
              <h3 className="font-semibold text-sm">
                Imagem de Fundo do Aplicativo{" "}
                <span className="text-xs font-normal text-zinc-400">(Recomendado: 1920 x 1080 px, Full HD 16:9)</span>
              </h3>
              <input
                type="text"
                placeholder="URL da imagem de fundo (opcional)"
                value={(selected as { backgroundUrl?: string }).backgroundUrl || ""}
                onChange={(e) => setSelected({ ...selected, backgroundUrl: e.target.value } as ClientConfig)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm"
              />
            </div>


            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 pt-4">
              <div className="text-xs text-zinc-400">
                Endpoint da TV/Box:{" "}
                <code className="text-zinc-200">
                  /api/device-config?mac={selected.macs[0] || "SEU_MAC"}
                </code>
              </div>
              <div className="flex gap-2">
                {selected.id && (
                  <button
                    type="button"
                    onClick={() => handleDelete(selected.id)}
                    className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-red-900/60 text-red-400 text-sm font-medium"
                  >
                    Excluir
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? "Salvando..." : "Salvar Configurações"}
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
      {showResellers && userRole === "admin" && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-lg font-bold text-white">Cadastros no Painel ({resellers.length})</h2>
              <button
                type="button"
                onClick={() => { setShowResellers(false); setEditingReseller(null); }}
                className="text-xs text-zinc-400 hover:text-white border border-zinc-700 px-3 py-1 rounded-lg"
              >
                Fechar
              </button>
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-3">
              <p className="text-xs font-semibold text-zinc-300">Novo Cadastro</p>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <input
                  type="text"
                  placeholder="Nome"
                  value={registerName}
                  onChange={(e) => setRegisterName(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="email"
                  placeholder="E-mail"
                  id="new-reseller-email"
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="password"
                  placeholder="Senha"
                  id="new-reseller-pass"
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const emailEl = document.getElementById("new-reseller-email") as HTMLInputElement | null;
                    const passEl = document.getElementById("new-reseller-pass") as HTMLInputElement | null;
                    const email = emailEl?.value || "";
                    const password = passEl?.value || "";
                    if (!email || !password) return;
                    const res = await fetch("/api/resellers", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ name: registerName || email, email, password }),
                    });
                    if (res.ok) {
                      setRegisterName("");
                      if (emailEl) emailEl.value = "";
                      if (passEl) passEl.value = "";
                      loadResellers();
                    }
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 rounded-lg"
                >
                  Cadastrar
                </button>
              </div>
            </div>
            {editingReseller && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold text-zinc-300">Editar Cadastro</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Nome"
                    value={editingReseller.name}
                    onChange={(e) => setEditingReseller({ ...editingReseller, name: e.target.value })}
                    className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="email"
                    placeholder="E-mail"
                    value={editingReseller.email}
                    onChange={(e) => setEditingReseller({ ...editingReseller, email: e.target.value })}
                    className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="password"
                    placeholder="Nova senha (opcional)"
                    value={editingReseller.password}
                    onChange={(e) => setEditingReseller({ ...editingReseller, password: e.target.value })}
                    className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/resellers", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(editingReseller),
                      });
                      setEditingReseller(null);
                      loadResellers();
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-1.5 rounded-lg"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingReseller(null)}
                    className="text-xs text-zinc-400 hover:text-white px-3 py-1.5"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            <div className="space-y-2">
              {resellers.length === 0 ? (
                <p className="text-sm text-zinc-400">Nenhum cadastro encontrado.</p>
              ) : (
                resellers.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950 border border-zinc-800 rounded-xl p-3">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {r.name} {!r.active && <span className="text-xs text-red-400">(Bloqueado)</span>}
                      </p>
                      <p className="text-xs text-zinc-400">{r.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingReseller({ id: r.id, name: r.name, email: r.email, password: "" })}
                        className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-2.5 py-1 rounded-lg"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/resellers", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: r.id, active: !r.active }),
                          });
                          loadResellers();
                        }}
                        className="text-xs bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 px-2.5 py-1 rounded-lg"
                      >
                        {r.active ? "Bloquear" : "Desbloquear"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/resellers?id=${encodeURIComponent(r.id)}`, { method: "DELETE" });
                          loadResellers();
                        }}
                        className="text-xs bg-red-600/20 hover:bg-red-600/30 text-red-400 px-2.5 py-1 rounded-lg"
                      >
                        Deletar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
