"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function KayitPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function kayitOl(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("Hesap oluşturuluyor...");

    const { error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      setMessage("Hata: " + error.message);
      return;
    }

    setMessage("Kayıt başarılı! E-postanı kontrol et.");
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

          <h2 className="mb-5 text-xl font-bold">Üye Ol</h2>

          <form onSubmit={kayitOl} className="space-y-4">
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
              placeholder="Şifre (en az 6 karakter)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
              className="w-full rounded-lg bg-black p-3"
            />

            <button className="w-full rounded-lg bg-red-700 p-3 font-bold">
              Hesap Oluştur
            </button>
          </form>

          <p className="mt-4 text-sm">{message}</p>
        </div>
      </div>
    </main>
  );
}