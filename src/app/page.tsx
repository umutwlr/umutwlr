"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Dizi = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  poster_url: string | null;
};

export default function Home() {
  const [diziler, setDiziler] = useState<Dizi[]>([]);
  const [arama, setArama] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");

  useEffect(() => {
    async function dizileriGetir() {
      const { data, error } = await supabase
        .from("series")
        .select("id, title, slug, description, poster_url")
        .eq("is_published", true)
        .order("title");

      if (error) {
        setHata("Diziler yüklenemedi: " + error.message);
      } else {
        setDiziler(data || []);
        setHata("");
      }

      setYukleniyor(false);
    }

    dizileriGetir();
  }, []);

  const filtrelenmisDiziler = diziler.filter((dizi) =>
    dizi.title.toLocaleLowerCase("tr-TR").includes(
      arama.toLocaleLowerCase("tr-TR")
    )
  );

  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <header className="sticky top-0 z-10 border-b border-gray-800 bg-black/95 px-6 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-black text-red-600">
            UMUTWLRDİZİ
          </Link>

          <nav className="flex flex-wrap items-center gap-4 text-sm text-gray-300">
            <Link href="/">Ana Sayfa</Link>
            <a href="#diziler">Diziler</a>
            <Link href="/giris">Giriş Yap</Link>
            <Link href="/kayit" className="rounded-lg bg-red-700 px-4 py-2 font-bold">
              Üye Ol
            </Link>
            <Link href="/profil">Profilim</Link>
            <Link href="/listem">❤️ Listem</Link>
            <Link href="/gecmisim">İzleme Geçmişim</Link>
            <Link href="/admin">Yönetici</Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-r from-red-950 via-[#260707] to-black px-6 py-24">
        <div className="relative mx-auto max-w-7xl">
          <p className="mb-4 font-bold tracking-[0.3em] text-red-400">
            UMUTWLRDİZİ PLATFORMU
          </p>

          <h1 className="max-w-3xl text-4xl font-black md:text-6xl">
            Sevdiğin Diziler,
            <span className="text-red-500"> Tek Adreste.</span>
          </h1>

          <p className="mt-5 max-w-xl text-gray-300">
            Şefkat Tepe, Sungurlar, Tek Türkiye ve daha fazlası.
            Bölümleri keşfet, kaldığın yerden izlemeye devam et.
          </p>

          <a href="#diziler" className="mt-8 inline-block rounded-lg bg-red-700 px-7 py-3 font-bold">
            Dizileri Keşfet
          </a>
        </div>
      </section>

      <section id="diziler" className="mx-auto max-w-7xl px-6 py-12">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-3xl font-black">
            <span className="text-red-600">●</span> Diziler
          </h2>

          <input
            type="search"
            placeholder="Dizi ara..."
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            className="w-full rounded-lg border border-gray-700 bg-[#181818] p-3 md:w-64"
          />
        </div>

        {yukleniyor ? (
          <p className="text-gray-400">Diziler yükleniyor...</p>
        ) : hata ? (
          <p className="rounded-lg border border-red-700 bg-red-950 p-4 text-red-300">
            {hata}
          </p>
        ) : filtrelenmisDiziler.length === 0 ? (
          <p className="text-gray-400">
            Henüz yayınlanmış dizi bulunamadı.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filtrelenmisDiziler.map((dizi) => (
              <Link
                key={dizi.id}
                href={`/series/${dizi.slug}`}
                className="group overflow-hidden rounded-xl border border-gray-800 bg-[#181818] transition hover:-translate-y-1 hover:border-red-600"
              >
                <div className="aspect-[2/3] overflow-hidden bg-gradient-to-br from-red-950 to-black">
                  {dizi.poster_url ? (
                    <img
                      src={dizi.poster_url}
                      alt={dizi.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-2xl font-black text-red-500">
                      {dizi.title}
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <h3 className="font-bold">{dizi.title}</h3>
                  <p className="mt-2 text-sm text-red-400">
                    Bölümleri Gör →
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <footer className="border-t border-gray-800 px-6 py-8 text-center text-sm text-gray-500">
        © 2026 UMUTWLRDİZİ · Tüm hakları saklıdır.
      </footer>
    </main>
  );
}