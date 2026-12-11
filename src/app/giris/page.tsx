"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function GirisPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function girisYap(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("Giriş yapılıyor...");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage("Giriş hatası: " + error.message);
      setLoading(false);
      return;
    }

    const userId = data.user.id;

    const { data: profil, error: profilHatasi } = await supabase
      .from("profiles")
      .select("is_banned")
      .eq("id", userId)
      .single();

    if (profilHatasi) {
      await supabase.auth.signOut();
      setMessage("Hesap durumu kontrol edilemedi. Tekrar dene.");
      setLoading(false);
      return;
    }

    if (profil.is_banned) {
      await supabase.auth.signOut();
      setMessage("Hesabın yönetici tarafından engellendi.");
      setLoading(false);
      return;
    }

    setMessage("Giriş başarılı! Hoş geldin.");
    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <div className="mx-auto max-w-md">
        <a
          href="/"
          className="mb-6 inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-[#181818] px-5 py-3 font-bold text-white transition hover:border-red-600 hover:bg-red-900"
        >
          ← Geri Dön
        </a>

        <div className="mt-10 rounded-2xl bg-[#181818] p-6">
          <h1 className="mb-6 text-3xl font-black text-red-500">
            UMUTWLRDİZİ
          </h1>

          <h2 className="mb-5 text-xl font-bold">Üye Girişi</h2>

          <form onSubmit={girisYap} className="space-y-4">
            <input
              type="email"
              placeholder="E-posta adresin"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg bg-black p-3"
            />

            <input
              type="password"
              placeholder="Şifren"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-lg bg-black p-3"
            />

            <button
              disabled={loading}
              className="w-full rounded-lg bg-red-700 p-3 font-bold disabled:opacity-50"
            >
              {loading ? "Kontrol ediliyor..." : "Giriş Yap"}
            </button>
          </form>

          <p className="mt-4 text-sm">{message}</p>
        </div>
      </div>
    </main>
  );
}