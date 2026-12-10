"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ProfilPage() {
  const [email, setEmail] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [message, setMessage] = useState("");
  const [siliniyor, setSiliniyor] = useState(false);
  const router = useRouter();

  useEffect(() => {
    async function profiliGetir() {
      const { data } = await supabase.auth.getUser();
      if (data.user) setEmail(data.user.email || "");
      setYukleniyor(false);
    }
    profiliGetir();
  }, []);

  async function cikisYap() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage("Çıkış yapılamadı: " + error.message);
      return;
    }
    router.push("/giris");
  }

  async function hesapSil() {
    const onay = window.confirm(
      "Hesabını kalıcı olarak silmek istediğine emin misin? Bu işlem geri alınamaz."
    );

    if (!onay) return;

    setSiliniyor(true);
    setMessage("");

    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;

    if (!token) {
      setMessage("Oturum bulunamadı. Tekrar giriş yapmalısın.");
      setSiliniyor(false);
      return;
    }

    try {
      const response = await fetch("/api/delete-account", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = await response.json();

      if (!response.ok) {
        setMessage(result.error || "Hesap silinemedi.");
        setSiliniyor(false);
        return;
      }

      await supabase.auth.signOut({ scope: "local" });
      router.replace("/kayit");
    } catch {
      setMessage("Bağlantı hatası oluştu.");
      setSiliniyor(false);
    }
  }

  if (yukleniyor) {
    return (
      <main className="min-h-screen bg-[#090909] p-6 text-white">
        Profil yükleniyor...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <div className="mx-auto mt-20 max-w-md rounded-2xl bg-[#181818] p-6">
        <h1 className="mb-6 text-3xl font-black text-red-500">
          UMUTWLRDİZİ
        </h1>

        <h2 className="mb-5 text-2xl font-bold">Profilim</h2>

        {email ? (
          <>
            <p className="mb-2 text-gray-400">E-posta adresin:</p>
            <p className="mb-6 rounded-lg bg-black p-3">{email}</p>

            <button
              onClick={cikisYap}
              className="w-full rounded-lg bg-red-700 p-3 font-bold"
            >
              Güvenli Çıkış Yap
            </button>

            <div className="mt-8 border-t border-gray-700 pt-6">
              <h3 className="mb-2 font-bold text-red-400">
                Hesabımı Sil
              </h3>

              <p className="mb-4 text-sm text-gray-400">
                Hesabın ve kişisel izleme kayıtların kalıcı olarak silinir.
                Bu işlem geri alınamaz.
              </p>

              <button
                onClick={hesapSil}
                disabled={siliniyor}
                className="w-full rounded-lg border border-red-600 p-3 font-bold text-red-400 hover:bg-red-950 disabled:opacity-50"
              >
                {siliniyor
                  ? "Hesap siliniyor..."
                  : "Hesabımı Kalıcı Olarak Sil"}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mb-5 text-gray-300">
              Profilini görmek için giriş yapmalısın.
            </p>
            <Link
              href="/giris"
              className="block rounded-lg bg-red-700 p-3 text-center font-bold"
            >
              Giriş Yap
            </Link>
          </>
        )}

        <p className="mt-4 text-sm text-red-400">{message}</p>
      </div>
    </main>
  );
}