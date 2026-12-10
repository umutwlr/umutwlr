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
        setHata(error.message);
      } else {
        setDiziler(data || []);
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
    <main className="min-h-screen bg-[#080808] text-white">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-black/90 px-5 py-4 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-black tracking-tight">
            UMUT<span className="text-red-600">WLR</span>
            <span className="text-red-500">DİZİ</span>
          </Link>
        </div>
      </header>
      <nav className="mx-auto mt-3 flex max-w-7xl flex-wrap gap-5 text-sm text-gray-300">
        <Link href="/">Ana Sayfa</Link>
        <a href="#diziler">Diziler</a>
        <Link href="/giris">Giriş Yap</Link>
        <Link href="/kayit">Üye Ol</Link>
        <Link href="/profil">Profilim</Link>
        <Link href="/listem">❤️ Listem</Link>
        <Link href="/gecmisim">İzleme Geçmişim</Link>
        <Link href="/admin">Yönetici</Link>
      </nav>

      <section className="relative overflow-hidden bg-gradient-to-r from-[#450707] via-[#210606] to-black px-6 py-24">
        <div className="relative mx-auto max-w-7xl">
          <p className="mb-5 font-bold tracking-[0.3em] text-red-400">
            UMUTWLRDİZİ'YE HOŞ GELDİN
          </p>

          <h1 className="max-w-3xl text-5xl font-black leading-tight md:text-7xl">
            En Sevdiğin Diziler
            <span className="block text-red-500">Tek Adreste!</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg text-gray-300">
            Şefkat Tepe, Sungurlar, Tek Türkiye ve daha fazlası.
            Dizilerini keşfet ve izlemeye başla.
          </p>

          <a
            href="#diziler"
            className="mt-8 inline-block rounded-lg bg-red-700 px-8 py-4 font-bold transition hover:bg-red-600"
          >
            Dizileri Keşfet →
          </a>
        </div>
      </section>

      <section id="diziler" className="mx-auto max-w-7xl px-6 py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="font-bold tracking-widest text-red-500">
              KEŞFET
            </p>
            <h2 className="mt-2 text-3xl font-black">Dizilerimiz</h2>
          </div>

          <input
            type="search"
            placeholder="Dizi ara..."
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            className="w-full rounded-xl border border-gray-700 bg-[#181818] p-4 outline-none focus:border-red-600 md:w-72"
          />
        </div>

        {yukleniyor ? (
          <p className="text-gray-400">Diziler yükleniyor...</p>
        ) : hata ? (
          <p className="text-red-400">Diziler yüklenemedi: {hata}</p>
        ) : filtrelenmisDiziler.length === 0 ? (
          <p className="text-gray-400">Dizi bulunamadı.</p>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filtrelenmisDiziler.map((dizi) => (
              <Link
                key={dizi.id}
                href={`/series/${dizi.slug}`}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-[#151515] transition duration-300 hover:-translate-y-2 hover:border-red-600"
              >
                <div className="aspect-[2/3] overflow-hidden bg-gradient-to-br from-red-950 to-black">
                  {dizi.poster_url ? (
                    <img
                      src={dizi.poster_url}
                      alt={dizi.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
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

      <footer className="border-t border-white/10 bg-black px-6 py-10 text-center text-sm text-gray-500">
        <p className="text-xl font-black text-white">
          UMUT<span className="text-red-600">WLRDİZİ</span>
        </p>
        <p className="mt-3">© 2026 UMUTWLRDİZİ</p>
      </footer>
    </main>
  );
}