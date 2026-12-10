"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function GirisPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function girisYap(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("Giriş yapılıyor...");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage("Giriş hatası: " + error.message);
      return;
    }

    setMessage("Giriş başarılı! Hoş geldin.");
  }

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <div className="mx-auto mt-20 max-w-md rounded-2xl bg-[#181818] p-6">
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

          <button className="w-full rounded-lg bg-red-700 p-3 font-bold">
            Giriş Yap
          </button>
        </form>

        <p className="mt-4 text-sm">{message}</p>
      </div>
    </main>
  );
}