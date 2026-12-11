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

type DevamBolumu = {
  seriesTitle: string;
  slug: string;
  episodeNumber: number;
  seasonNumber: number;
};

type Duyuru = {
  id: string;
  title: string;
  content: string;
  created_at: string;
};

export default function Home() {
  const [diziler, setDiziler] = useState<Dizi[]>([]);
  const [arama, setArama] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [aktifDiziIndex, setAktifDiziIndex] = useState(0);
  const [devamBolumu, setDevamBolumu] = useState<DevamBolumu | null>(null);
  const [menuAcik, setMenuAcik] = useState(false);
  const [sayfa, setSayfa] = useState(1);
  const [duyurular, setDuyurular] = useState<Duyuru[]>([]);

  const sayfaBoyutu = 30;

  useEffect(() => {
    async function dizileriGetir() {
      try {
        const tumDiziler: Dizi[] = [];
        const boyut = 500;
        let baslangic = 0;

        while (true) {
          const { data, error } = await supabase
            .from("series")
            .select("id, title, slug, description, poster_url")
            .eq("is_published", true)
            .order("title", { ascending: true })
            .order("id", { ascending: true })
            .range(baslangic, baslangic + boyut - 1);

          if (error) throw error;

          const gelen = (data || []) as Dizi[];
          tumDiziler.push(...gelen);

          if (gelen.length < boyut) break;
          baslangic += boyut;
        }

        const sirali = tumDiziler.sort((a, b) =>
          a.title.localeCompare(b.title, "tr-TR")
        );

        setDiziler(sirali);

        const { data: userData } = await supabase.auth.getUser();

        if (userData.user) {
          const { data: sonGecmis } = await supabase
            .from("watch_history")
            .select("episode_id, created_at")
            .eq("user_id", userData.user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (sonGecmis) {
            const { data: bolum } = await supabase
              .from("episodes")
              .select("id, episode_number, season_number, series_id")
              .eq("id", sonGecmis.episode_id)
              .maybeSingle();

            if (bolum) {
              const { data: dizi } = await supabase
                .from("series")
                .select("title, slug")
                .eq("id", bolum.series_id)
                .maybeSingle();

              if (dizi) {
                setDevamBolumu({
                  seriesTitle: dizi.title,
                  slug: dizi.slug,
                  episodeNumber: bolum.episode_number,
                  seasonNumber: bolum.season_number,
                });
              }
            }
          }
        }
      } catch (error: unknown) {
        console.error("Dizi yükleme hatası:", error);
        setHata(
          error instanceof Error
            ? error.message
            : "Diziler yüklenirken hata oluştu."
        );
      } finally {
        setYukleniyor(false);
      }
    }

    async function duyurulariGetir() {
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, content, created_at")
        .order("created_at", { ascending: false })
        .limit(5);

      if (error) {
        console.error("Duyuru yükleme hatası:", error);
        return;
      }

      setDuyurular((data || []) as Duyuru[]);
    }

    dizileriGetir();
    duyurulariGetir();
  }, []);

  useEffect(() => {
    if (diziler.length < 2) return;

    const zamanlayici = setInterval(() => {
      setAktifDiziIndex((onceki) => (onceki + 1) % diziler.length);
    }, 6000);

    return () => clearInterval(zamanlayici);
  }, [diziler]);

  const aktifDizi = diziler[aktifDiziIndex];

  const filtrelenmisDiziler = diziler.filter((dizi) =>
    dizi.title.toLocaleLowerCase("tr-TR").includes(
      arama.toLocaleLowerCase("tr-TR")
    )
  );

  const toplamSayfa = Math.ceil(
    filtrelenmisDiziler.length / sayfaBoyutu
  );

  const sayfadakiDiziler = filtrelenmisDiziler.slice(
    (sayfa - 1) * sayfaBoyutu,
    sayfa * sayfaBoyutu
  );

  const menuKapat = () => setMenuAcik(false);

  function vitrinDegistir(yeniIndex: number) {
    if (diziler.length === 0) return;
    setAktifDiziIndex(
      (yeniIndex + diziler.length) % diziler.length
    );
  }

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#080510] text-white">
      <video
        autoPlay
        muted
        loop
        playsInline
        className="fixed inset-0 -z-20 h-full w-full object-cover"
      >
        <source src="/doga.mp4" type="video/mp4" />
      </video>

      <div className="pointer-events-none fixed inset-0 -z-10 bg-[#080510]/85" />

      {menuAcik && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md"
          onClick={menuKapat}
        />
      )}

      {/* SOL MENÜ */}
      <aside
        className={`fixed left-0 top-0 z-[110] flex h-full w-80 max-w-[88%] flex-col border-r border-purple-400/20 bg-[#10091d]/95 p-6 shadow-2xl backdrop-blur-2xl transition-transform duration-300 ${
          menuAcik ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-10 flex items-center justify-between">
          <Link href="/" onClick={menuKapat}>
            <img
              src="/izleno-logo.jpg"
              alt="İZLENO"
              className="h-16 w-28 object-contain"
            />
          </Link>

          <button
            onClick={menuKapat}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xl hover:bg-purple-700"
          >
            ✕
          </button>
        </div>

        <p className="mb-4 text-xs font-black tracking-[0.3em] text-purple-400">
          İZLENO MENÜ
        </p>

        <nav className="flex flex-col gap-2">
          <Link href="/" onClick={menuKapat} className="rounded-xl border border-purple-500/20 bg-purple-900/30 px-4 py-3 font-bold text-purple-200">
            🏠 Ana Sayfa
          </Link>
          <a href="/#diziler" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            🎬 Diziler
          </a>
          <Link href="/quiz" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            🧠 İZLENO Quiz
          </Link>
          <Link href="/giris" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            🔑 Giriş Yap
          </Link>
          <Link href="/kayit" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            ✍️ Üye Ol
          </Link>
          <Link href="/profil" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            👤 Profilim
          </Link>
          <Link href="/listem" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            ❤️ Listem
          </Link>
          <Link href="/gecmisim" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            🕒 İzleme Geçmişim
          </Link>
          <Link href="/topluluk" onClick={menuKapat} className="rounded-xl px-4 py-3 transition hover:bg-purple-900/40">
            👥 Dizi Topluluğu
          </Link>
        </nav>

        <div className="mt-auto border-t border-white/10 pt-5 text-center text-xs text-gray-500">
          © 2026 İZLENO
          <p className="mt-1 text-purple-400">Dizinin adresi.</p>
        </div>
      </aside>

      {/* ÜST MENÜ */}
      <header className="sticky top-0 z-50 border-b border-purple-500/20 bg-[#090512]/85 px-4 py-3 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <button
            onClick={() => setMenuAcik(true)}
            aria-label="Menüyü aç"
            className="rounded-xl border border-purple-500/30 bg-purple-900/20 px-4 py-3 text-xl transition hover:bg-purple-700"
          >
            ☰
          </button>

          <Link href="/" className="flex items-center">
            <img
              src="/izleno-logo.jpg"
              alt="İZLENO"
              className="h-12 w-24 object-contain"
            />
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/quiz"
              className="rounded-xl border border-purple-400/30 bg-purple-700/20 px-4 py-3 text-sm font-bold text-purple-200 transition hover:bg-purple-700 hover:text-white"
            >
              🧠 Quiz
            </Link>
            <Link
              href="/giris"
              className="hidden rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold transition hover:bg-purple-500 sm:block"
            >
              Giriş Yap
            </Link>
          </div>
        </div>
      </header>

      {/* ANA VİTRİN */}
      <section className="relative flex min-h-[590px] items-center overflow-hidden border-b border-purple-500/20 md:min-h-[650px]">
        <div className="absolute inset-0 bg-gradient-to-br from-[#240d42] via-[#10091d] to-black" />
        <div className="absolute -left-40 top-10 h-96 w-96 rounded-full bg-purple-600/20 blur-[100px]" />
        <div className="absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-fuchsia-700/20 blur-[110px]" />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-10 px-6 py-16 md:grid-cols-2 md:py-24">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-900/30 px-4 py-2 text-xs font-black tracking-widest text-purple-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-green-400" />
              İZLENO'YA HOŞ GELDİN
            </div>

            <h1 className="text-5xl font-black leading-[1.1] md:text-7xl">
              Dizilerin
              <span className="block bg-gradient-to-r from-purple-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent">
                Yeni Adresi.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-gray-300 md:text-lg">
              Sevdiğin Türk dizilerini keşfet, bölümlerini izle,
              arkadaşlarınla yarış ve İZLENO dünyasına katıl.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <a
                href="#diziler"
                className="rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-7 py-4 font-black shadow-lg shadow-purple-900/40 transition hover:-translate-y-1 hover:brightness-110"
              >
                🎬 Dizileri Keşfet
              </a>

              <Link
                href="/quiz"
                className="rounded-xl border border-purple-300/40 bg-white/5 px-7 py-4 font-bold text-purple-200 backdrop-blur transition hover:-translate-y-1 hover:bg-purple-700/30"
              >
                🧠 Quiz'e Katıl
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap gap-8 border-t border-white/10 pt-7">
              <div>
                <p className="text-3xl font-black text-purple-300">
                  {diziler.length > 0 ? diziler.length.toLocaleString("tr-TR") : "—"}
                </p>
                <p className="mt-1 text-xs text-gray-400">Dizi</p>
              </div>
              <div>
                <p className="text-3xl font-black text-purple-300">7/24</p>
                <p className="mt-1 text-xs text-gray-400">Keşfet</p>
              </div>
              <div>
                <p className="text-3xl font-black text-purple-300">∞</p>
                <p className="mt-1 text-xs text-gray-400">Eğlence</p>
              </div>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute inset-0 rounded-[40px] bg-purple-600/30 blur-[80px]" />
            <div className="relative rounded-[32px] border border-purple-400/30 bg-white/5 p-4 shadow-2xl backdrop-blur-xl">
              <img
                src="/izleno-logo.jpg"
                alt="İZLENO"
                className="mx-auto h-64 w-full object-contain md:h-80"
              />
              <div className="rounded-2xl border border-purple-400/20 bg-black/30 p-5 text-center">
                <p className="text-xs font-bold tracking-[0.3em] text-purple-300">
                  İZLENO
                </p>
                <p className="mt-2 text-xl font-black">
                  İzle. Keşfet. Yarış.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DUYURULAR */}
      {duyurular.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pt-12">
          <div className="overflow-hidden rounded-3xl border border-purple-500/25 bg-gradient-to-br from-[#1d1030]/95 to-[#10091d]/95 shadow-xl shadow-purple-950/20">
            <div className="flex items-center gap-4 border-b border-purple-500/20 px-6 py-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-700/30 text-2xl">
                📢
              </div>
              <div>
                <p className="text-xs font-black tracking-[0.25em] text-purple-400">
                  BİZDEN HABERLER
                </p>
                <h2 className="text-xl font-black md:text-2xl">
                  Duyuru Panosu
                </h2>
              </div>
            </div>

            <div className="grid gap-3 p-4 md:grid-cols-2">
              {duyurular.map((duyuru) => (
                <article
                  key={duyuru.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-purple-500/40 hover:bg-purple-900/10"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-purple-200">
                      {duyuru.title}
                    </h3>
                    <span className="text-xs text-gray-500">
                      {new Date(duyuru.created_at).toLocaleDateString("tr-TR")}
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-gray-300">
                    {duyuru.content}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* İZLEMEYE DEVAM ET */}
      {devamBolumu && (
        <section className="mx-auto max-w-7xl px-5 pt-12">
          <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-gradient-to-r from-purple-950/80 to-[#130b20]/90 p-6 md:p-8">
            <div className="absolute -right-10 -top-20 h-60 w-60 rounded-full bg-purple-500/20 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div>
                <p className="text-xs font-black tracking-[0.25em] text-purple-300">
                  ▶ KALDIĞIN YERDEN DEVAM ET
                </p>
                <h2 className="mt-3 text-2xl font-black md:text-3xl">
                  {devamBolumu.seriesTitle}
                </h2>
                <p className="mt-2 text-gray-300">
                  {devamBolumu.seasonNumber}. Sezon · {devamBolumu.episodeNumber}. Bölüm
                </p>
              </div>

              <Link
                href={`/series/${devamBolumu.slug}`}
                className="rounded-xl bg-purple-600 px-7 py-4 font-black shadow-lg shadow-purple-950/40 transition hover:bg-purple-500"
              >
                İzlemeye Devam Et →
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ÖNE ÇIKAN DİZİ */}
      {aktifDizi && (
        <section className="mx-auto max-w-7xl px-5 pt-16">
          <div className="mb-6">
            <p className="text-xs font-black tracking-[0.3em] text-purple-400">
              SİZİN İÇİN SEÇTİK
            </p>
            <h2 className="mt-2 text-3xl font-black md:text-4xl">
              Öne Çıkan Dizi
            </h2>
          </div>

          <div className="group relative min-h-[470px] overflow-hidden rounded-[30px] border border-purple-500/25 bg-[#160e22] shadow-2xl md:min-h-[540px]">
            {aktifDizi.poster_url && (
              <img
                key={aktifDizi.id}
                src={aktifDizi.poster_url}
                alt={aktifDizi.title}
                className="absolute inset-0 h-full w-full object-cover opacity-50 transition duration-700 group-hover:scale-105"
              />
            )}

            <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/20" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

            <div className="relative z-10 flex min-h-[470px] max-w-3xl flex-col justify-center p-7 md:min-h-[540px] md:p-14">
              <span className="w-fit rounded-full border border-purple-400/40 bg-purple-950/70 px-4 py-2 text-xs font-black tracking-widest text-purple-200 backdrop-blur">
                ✦ İZLENO SEÇKİSİ
              </span>

              <h2 className="mt-6 text-4xl font-black leading-tight md:text-7xl">
                {aktifDizi.title}
              </h2>

              <p className="mt-5 line-clamp-4 max-w-xl text-sm leading-7 text-gray-200 md:text-base">
                {aktifDizi.description || "Bu dizinin bölümlerini keşfet ve izlemeye başla."}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={`/series/${aktifDizi.slug}`}
                  className="rounded-xl bg-purple-600 px-7 py-4 font-black transition hover:bg-purple-500"
                >
                  ▶ Diziyi İzle
                </Link>
                <a
                  href="#diziler"
                  className="rounded-xl border border-white/30 bg-black/30 px-7 py-4 font-bold backdrop-blur transition hover:bg-white/10"
                >
                  Tüm Diziler
                </a>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <p className="text-sm text-gray-400">
              {aktifDiziIndex + 1} / {diziler.length} · Öne çıkanlar
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => vitrinDegistir(aktifDiziIndex - 1)}
                aria-label="Önceki dizi"
                className="rounded-xl border border-purple-500/30 bg-purple-900/20 px-5 py-3 transition hover:bg-purple-700"
              >
                ←
              </button>
              <button
                onClick={() => vitrinDegistir(aktifDiziIndex + 1)}
                aria-label="Sonraki dizi"
                className="rounded-xl border border-purple-500/30 bg-purple-900/20 px-5 py-3 transition hover:bg-purple-700"
              >
                →
              </button>
            </div>
          </div>
        </section>
      )}

      {/* DİZİ LİSTESİ */}
      <section id="diziler" className="mx-auto max-w-7xl px-5 py-16">
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-black tracking-[0.3em] text-purple-400">
              KEŞFET VE İZLE
            </p>
            <h2 className="mt-2 text-3xl font-black md:text-4xl">
              Dizi Koleksiyonu
            </h2>
            <p className="mt-2 text-sm text-gray-400">
              Toplam {filtrelenmisDiziler.length.toLocaleString("tr-TR")} dizi bulundu.
            </p>
          </div>

          <div className="relative w-full md:max-w-sm">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl">
              🔍
            </span>
            <input
              type="search"
              placeholder="Dizi adı ara..."
              value={arama}
              onChange={(e) => {
                setArama(e.target.value);
                setSayfa(1);
              }}
              className="w-full rounded-2xl border border-purple-500/25 bg-[#140d20]/90 py-4 pl-12 pr-4 text-white outline-none transition placeholder:text-gray-500 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20"
            />
          </div>
        </div>

        {yukleniyor ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-white/5 bg-white/5">
                <div className="aspect-[2/3] bg-white/10" />
                <div className="p-4">
                  <div className="h-4 rounded bg-white/10" />
                  <div className="mt-3 h-3 w-2/3 rounded bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        ) : hata ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-6 text-red-300">
            Diziler yüklenemedi: {hata}
          </div>
        ) : filtrelenmisDiziler.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
            <p className="text-4xl">🔎</p>
            <p className="mt-4 text-lg font-bold">Dizi bulunamadı.</p>
            <p className="mt-2 text-sm text-gray-400">
              Başka bir dizi adı aramayı deneyebilirsin.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-5 lg:grid-cols-5">
              {sayfadakiDiziler.map((dizi) => (
                <Link
                  key={dizi.id}
                  href={`/series/${dizi.slug}`}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-[#130d1e]/95 shadow-lg shadow-black/20 transition duration-300 hover:-translate-y-2 hover:border-purple-500/60 hover:shadow-xl hover:shadow-purple-950/40"
                >
                  <div className="relative aspect-[2/3] overflow-hidden bg-gradient-to-br from-purple-950 to-black">
                    {dizi.poster_url ? (
                      <img
                        src={dizi.poster_url}
                        alt={dizi.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-4 text-center text-xl font-black text-purple-300">
                        {dizi.title}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent opacity-80" />

                    <div className="absolute bottom-0 left-0 right-0 p-3">
                      <span className="rounded-full border border-white/20 bg-black/50 px-3 py-1 text-[10px] font-bold text-purple-200 backdrop-blur">
                        İZLENO
                      </span>
                    </div>

                    <div className="absolute inset-0 flex items-center justify-center bg-purple-950/50 opacity-0 backdrop-blur-[2px] transition duration-300 group-hover:opacity-100">
                      <span className="rounded-xl bg-purple-600 px-5 py-3 text-sm font-black shadow-xl">
                        ▶ İncele
                      </span>
                    </div>
                  </div>

                  <div className="p-3 md:p-4">
                    <h3 className="line-clamp-2 min-h-10 text-sm font-bold transition group-hover:text-purple-300 md:text-base">
                      {dizi.title}
                    </h3>
                    <p className="mt-2 text-xs font-bold text-purple-400">
                      Bölümleri Gör →
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
              <button
                onClick={() => {
                  setSayfa((onceki) => Math.max(1, onceki - 1));
                  document.getElementById("diziler")?.scrollIntoView({ behavior: "smooth" });
                }}
                disabled={sayfa === 1}
                className="rounded-xl border border-purple-500/30 bg-purple-900/30 px-6 py-3 font-bold transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-30"
              >
                ← Önceki
              </button>

              <span className="rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-purple-200">
                Sayfa {sayfa} / {toplamSayfa}
              </span>

              <button
                onClick={() => {
                  setSayfa((onceki) => Math.min(toplamSayfa, onceki + 1));
                  document.getElementById("diziler")?.scrollIntoView({ behavior: "smooth" });
                }}
                disabled={sayfa >= toplamSayfa}
                className="rounded-xl border border-purple-500/30 bg-purple-900/30 px-6 py-3 font-bold transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-30"
              >
                Sonraki →
              </button>
            </div>
          </>
        )}
      </section>

      {/* ALT BÖLÜM */}
      <footer className="border-t border-purple-500/20 bg-[#080510]/95 px-6 py-12 text-center backdrop-blur-xl">
        <img
          src="/izleno-logo.jpg"
          alt="İZLENO"
          className="mx-auto h-20 w-32 object-contain"
        />

        <p className="mt-4 text-lg font-black tracking-widest text-purple-300">
          İZLE. KEŞFET. YARIŞ.
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-5 text-sm text-gray-400">
          <Link href="/" className="transition hover:text-purple-300">Ana Sayfa</Link>
          <Link href="/quiz" className="transition hover:text-purple-300">Quiz</Link>
          <Link href="/topluluk" className="transition hover:text-purple-300">Topluluk</Link>
          <Link href="/profil" className="transition hover:text-purple-300">Profilim</Link>
        </div>

        <p className="mt-7 text-xs text-gray-600">
          © 2026 İZLENO · Tüm hakları saklıdır.
        </p>
      </footer>
    </main>
  );
}