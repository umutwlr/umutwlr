"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Dizi = {
  id: string;
  title: string;
  description: string | null;
};

type Bolum = {
  id: string;
  episode_number: number;
  season_number: number;
  title: string | null;
  provider: string;
  video_url: string;
  external_url: string | null;
};

type Yorum = {
  id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  username?: string;
};

type Yanit = {
  id: string;
  review_id: string;
  user_id: string;
  content: string;
  created_at: string;
  username?: string;
};

function videoAdresi(url: string, provider: string) {
  if (provider === "youtube") {
    const match = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^?&/]+)/
    );
    return match ? `https://www.youtube.com/embed/${match[1]}` : url;
  }

  if (provider === "dailymotion") {
    const match = url.match(/dailymotion\.com\/video\/([^?&/]+)/);
    return match
      ? `https://www.dailymotion.com/embed/video/${match[1]}`
      : url;
  }

  return url;
}

function DiziSayfasiIcerik() {
  const params = useParams();
  const router = useRouter();
  const id = decodeURIComponent(String(params.id || ""));

  const [dizi, setDizi] = useState<Dizi | null>(null);
  const [bolumler, setBolumler] = useState<Bolum[]>([]);
  const [seciliSezon, setSeciliSezon] = useState(1);
  const [izlenenler, setIzlenenler] = useState<string[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [listedeMi, setListedeMi] = useState(false);
  const [listeMesaji, setListeMesaji] = useState("");
  const [favorideMi, setFavorideMi] = useState(false);
  const [favoriMesaji, setFavoriMesaji] = useState("");
  const [izlemeMesaji, setIzlemeMesaji] = useState("");
  const [xpYukleniyor, setXpYukleniyor] = useState<string | null>(null);

  const [yorumlar, setYorumlar] = useState<Yorum[]>([]);
  const [puan, setPuan] = useState(5);
  const [yorum, setYorum] = useState("");
  const [yorumMesaji, setYorumMesaji] = useState("");
  const [yorumGonderiliyor, setYorumGonderiliyor] = useState(false);
  const [kullaniciId, setKullaniciId] = useState("");

  const [yanitlar, setYanitlar] = useState<Yanit[]>([]);
  const [yanitMetinleri, setYanitMetinleri] = useState<Record<string, string>>({});
  const [yanitMesajlari, setYanitMesajlari] = useState<Record<string, string>>({});
  const [yanitGonderiliyor, setYanitGonderiliyor] = useState<string | null>(null);

  const [odaKodu, setOdaKodu] = useState("");
  const [odaMesaji, setOdaMesaji] = useState("");
  const [odaYukleniyor, setOdaYukleniyor] = useState(false);

  const [sinemaBolumu, setSinemaBolumu] = useState<Bolum | null>(null);

  useEffect(() => {
    async function verileriGetir() {
      setYukleniyor(true);
      setHata("");

      const { data: diziData, error: diziHatasi } = await supabase
        .from("series")
        .select("id, title, description")
        .eq("slug", id)
        .eq("is_published", true)
        .single();

      if (diziHatasi || !diziData) {
        setHata("Dizi bulunamadı veya yayınlanmamış.");
        setYukleniyor(false);
        return;
      }

      setDizi(diziData);

      const { data: bolumData, error: bolumHatasi } = await supabase
        .from("episodes")
        .select(
          "id, episode_number, season_number, title, provider, video_url, external_url"
        )
        .eq("series_id", diziData.id)
        .eq("is_published", true)
        .order("season_number")
        .order("episode_number");

      if (bolumHatasi) {
        setHata("Bölümler yüklenemedi: " + bolumHatasi.message);
      } else {
        const gelenBolumler = (bolumData || []) as Bolum[];
        setBolumler(gelenBolumler);

        if (gelenBolumler.length > 0) {
          const sezonlar = [
            ...new Set(gelenBolumler.map((bolum) => bolum.season_number)),
          ].sort((a, b) => a - b);

          setSeciliSezon(sezonlar[0]);
        }
      }

      const { data: userData } = await supabase.auth.getUser();
      const aktifKullaniciId = userData.user?.id || "";

      setKullaniciId(aktifKullaniciId);

      if (userData.user) {
        const { data: kayit } = await supabase
          .from("watchlist")
          .select("id")
          .eq("series_id", diziData.id)
          .eq("user_id", userData.user.id)
          .maybeSingle();

        setListedeMi(!!kayit);

        const { data: favoriKaydi, error: favoriHatasi } = await supabase
          .from("favorites")
          .select("id")
          .eq("series_id", diziData.id)
          .eq("user_id", userData.user.id)
          .maybeSingle();

        if (favoriHatasi) {
          setFavoriMesaji("Favoriler yüklenemedi: " + favoriHatasi.message);
        } else {
          setFavorideMi(!!favoriKaydi);
        }

        const { data: gecmis } = await supabase
          .from("watch_history")
          .select("episode_id")
          .eq("user_id", userData.user.id);

        setIzlenenler((gecmis || []).map((item) => item.episode_id));
      }

      await yorumlariGetir(diziData.id, aktifKullaniciId);
      setYukleniyor(false);
    }

    if (id) verileriGetir();
  }, [id]);

  async function odaOlustur(bolumId: string) {
    if (odaYukleniyor) return;

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setOdaMesaji("Oda oluşturmak için önce giriş yapmalısın.");
      return;
    }

    setOdaYukleniyor(true);
    setOdaMesaji("");

    const { data, error } = await supabase.rpc("create_watch_room", {
      p_episode_id: bolumId,
    });

    if (error) {
      setOdaMesaji("Oda oluşturulamadı: " + error.message);
      setOdaYukleniyor(false);
      return;
    }

    const oda = Array.isArray(data) ? data[0] : data;

    if (!oda?.room_id) {
      setOdaMesaji("Oda bilgisi alınamadı. Tekrar dene.");
      setOdaYukleniyor(false);
      return;
    }

    router.push(`/birlikte-izle/${oda.room_id}`);
  }

  async function odayaKatil() {
    if (odaYukleniyor) return;

    const kod = odaKodu.trim().toUpperCase();

    if (!kod) {
      setOdaMesaji("Lütfen oda kodunu yaz.");
      return;
    }

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setOdaMesaji("Odaya katılmak için önce giriş yapmalısın.");
      return;
    }

    setOdaYukleniyor(true);
    setOdaMesaji("");

    const { data, error } = await supabase.rpc("join_watch_room", {
      p_room_code: kod,
    });

    if (error) {
      setOdaMesaji("Odaya katılınamadı: " + error.message);
      setOdaYukleniyor(false);
      return;
    }

    if (!data) {
      setOdaMesaji("Oda bulunamadı.");
      setOdaYukleniyor(false);
      return;
    }

    router.push(`/birlikte-izle/${data}`);
  }

  async function yorumlariGetir(
    diziId: string,
    aktifKullaniciId = kullaniciId
  ) {
    const { data, error } = await supabase
      .from("series_reviews")
      .select("id, user_id, rating, comment, created_at")
      .eq("series_id", diziId)
      .order("created_at", { ascending: false });

    if (error) {
      setYorumMesaji("Yorumlar yüklenemedi: " + error.message);
      return;
    }

    const gelenYorumlar = (data || []) as Yorum[];

    const benimYorumum = gelenYorumlar.find(
      (item) => item.user_id === aktifKullaniciId
    );

    if (benimYorumum) {
      setPuan(benimYorumum.rating);
      setYorum(benimYorumum.comment || "");
    }

    if (gelenYorumlar.length === 0) {
      setYorumlar([]);
      setYanitlar([]);
      return;
    }

    const yorumIdleri = gelenYorumlar.map((item) => item.id);

    const { data: yanitData, error: yanitHatasi } = await supabase
      .from("review_replies")
      .select("id, review_id, user_id, content, created_at")
      .in("review_id", yorumIdleri)
      .order("created_at", { ascending: true });

    if (yanitHatasi) {
      setYorumlar(gelenYorumlar);
      setYorumMesaji("Cevaplar yüklenemedi: " + yanitHatasi.message);
      return;
    }

    const gelenYanitlar = (yanitData || []) as Yanit[];

    const uyeIdleri = [
      ...new Set([
        ...gelenYorumlar.map((item) => item.user_id),
        ...gelenYanitlar.map((item) => item.user_id),
      ]),
    ];

    const { data: profiller, error: profilHatasi } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", uyeIdleri);

    if (profilHatasi) {
      setYorumlar(gelenYorumlar);
      setYanitlar(gelenYanitlar);
      setYorumMesaji("Kullanıcı adları yüklenemedi: " + profilHatasi.message);
      return;
    }

    function kullaniciAdiBul(uyeId: string) {
      const profil = profiller?.find((p) => p.id === uyeId);
      return profil?.username || profil?.display_name || "Üye";
    }

    setYorumlar(
      gelenYorumlar.map((item) => ({
        ...item,
        username: kullaniciAdiBul(item.user_id),
      }))
    );

    setYanitlar(
      gelenYanitlar.map((item) => ({
        ...item,
        username: kullaniciAdiBul(item.user_id),
      }))
    );
  }

  async function yanitGonder(reviewId: string) {
    const metin = (yanitMetinleri[reviewId] || "").trim();

    if (!kullaniciId) {
      setYanitMesajlari((onceki) => ({
        ...onceki,
        [reviewId]: "Cevap yazmak için önce giriş yapmalısın.",
      }));
      return;
    }

    if (!metin) {
      setYanitMesajlari((onceki) => ({
        ...onceki,
        [reviewId]: "Lütfen cevabını yaz.",
      }));
      return;
    }

    setYanitGonderiliyor(reviewId);

    const { error } = await supabase.from("review_replies").insert({
      review_id: reviewId,
      user_id: kullaniciId,
      content: metin,
    });

    if (error) {
      setYanitMesajlari((onceki) => ({
        ...onceki,
        [reviewId]: "Cevap gönderilemedi: " + error.message,
      }));
    } else {
      setYanitMetinleri((onceki) => ({
        ...onceki,
        [reviewId]: "",
      }));

      setYanitMesajlari((onceki) => ({
        ...onceki,
        [reviewId]: "Cevabın gönderildi! 🎉",
      }));

      if (dizi) await yorumlariGetir(dizi.id);
    }

    setYanitGonderiliyor(null);
  }

  async function yanitSil(yanitId: string, reviewId: string) {
    if (!kullaniciId) return;

    const { error } = await supabase
      .from("review_replies")
      .delete()
      .eq("id", yanitId)
      .eq("user_id", kullaniciId);

    if (error) {
      setYanitMesajlari((onceki) => ({
        ...onceki,
        [reviewId]: "Cevap silinemedi: " + error.message,
      }));
      return;
    }

    setYanitlar((onceki) => onceki.filter((item) => item.id !== yanitId));
    setYanitMesajlari((onceki) => ({
      ...onceki,
      [reviewId]: "Cevabın silindi.",
    }));
  }

  async function listeyeEkle() {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setListeMesaji("Listeye eklemek için önce giriş yapmalısın.");
      return;
    }

    if (!dizi) return;

    if (listedeMi) {
      const { error } = await supabase
        .from("watchlist")
        .delete()
        .eq("series_id", dizi.id)
        .eq("user_id", userData.user.id);

      if (error) {
        setListeMesaji("İşlem başarısız: " + error.message);
        return;
      }

      setListedeMi(false);
      setListeMesaji("Dizi listenden kaldırıldı.");
    } else {
      const { error } = await supabase.from("watchlist").insert({
        series_id: dizi.id,
        user_id: userData.user.id,
      });

      if (error) {
        setListeMesaji("İşlem başarısız: " + error.message);
        return;
      }

      setListedeMi(true);
      setListeMesaji("Dizi izleme listene eklendi!");
    }
  }

  async function favoriyeEkle() {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setFavoriMesaji("Favorilere eklemek için önce giriş yapmalısın.");
      return;
    }

    if (!dizi) return;

    if (favorideMi) {
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("series_id", dizi.id)
        .eq("user_id", userData.user.id);

      if (error) {
        setFavoriMesaji("İşlem başarısız: " + error.message);
        return;
      }

      setFavorideMi(false);
      setFavoriMesaji("Dizi favorilerinden kaldırıldı.");
    } else {
      const { error } = await supabase.from("favorites").insert({
        series_id: dizi.id,
        user_id: userData.user.id,
      });

      if (error) {
        setFavoriMesaji("İşlem başarısız: " + error.message);
        return;
      }

      setFavorideMi(true);
      setFavoriMesaji("Dizi favorilerine eklendi!");
    }
  }

  async function izlendiIsaretle(bolumId: string) {
    if (xpYukleniyor) return;

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setIzlemeMesaji("XP kazanmak için önce giriş yapmalısın.");
      return;
    }

    setXpYukleniyor(bolumId);
    setIzlemeMesaji("");

    if (!izlenenler.includes(bolumId)) {
      const { error: gecmisHatasi } = await supabase
        .from("watch_history")
        .insert({
          episode_id: bolumId,
          user_id: userData.user.id,
        });

      if (gecmisHatasi) {
        setIzlemeMesaji("İzleme kaydedilemedi: " + gecmisHatasi.message);
        setXpYukleniyor(null);
        return;
      }

      setIzlenenler((onceki) => [...onceki, bolumId]);
    }

    const { error: xpHatasi } = await supabase.rpc("add_user_xp", {
      amount: 20,
    });

    if (xpHatasi) {
      setIzlemeMesaji(
        "Bölüm kaydedildi fakat XP eklenemedi: " + xpHatasi.message
      );
    } else {
      setIzlemeMesaji(
        "🎉 +20 XP kazandın! Bölümü tekrar izlediğinde yine XP kazanabilirsin."
      );
    }

    setXpYukleniyor(null);
  }

  async function izlemeIsaretiniKaldir(bolumId: string) {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) return;

    const { error } = await supabase
      .from("watch_history")
      .delete()
      .eq("episode_id", bolumId)
      .eq("user_id", userData.user.id);

    if (error) {
      setIzlemeMesaji("İşlem başarısız: " + error.message);
      return;
    }

    setIzlenenler((onceki) => onceki.filter((id) => id !== bolumId));
    setIzlemeMesaji("Bölüm izleme geçmişinden kaldırıldı.");
  }

  async function yorumGonder() {
    if (!dizi) return;

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setYorumMesaji("Yorum yazmak için önce giriş yapmalısın.");
      return;
    }

    if (!yorum.trim()) {
      setYorumMesaji("Lütfen yorumunu yaz.");
      return;
    }

    setYorumGonderiliyor(true);
    setYorumMesaji("");

    const { data: eskiYorum, error: kontrolHatasi } = await supabase
      .from("series_reviews")
      .select("id")
      .eq("user_id", userData.user.id)
      .eq("series_id", dizi.id)
      .maybeSingle();

    if (kontrolHatasi) {
      setYorumMesaji("Yorum kontrol edilemedi: " + kontrolHatasi.message);
      setYorumGonderiliyor(false);
      return;
    }

    const { error } = await supabase
      .from("series_reviews")
      .upsert(
        {
          user_id: userData.user.id,
          series_id: dizi.id,
          rating: puan,
          comment: yorum.trim(),
        },
        { onConflict: "user_id,series_id" }
      );

    if (error) {
      setYorumMesaji("Yorum kaydedilemedi: " + error.message);
    } else {
      setYorumMesaji("Yorumun ve puanın kaydedildi!");

      if (!eskiYorum) {
        const { error: xpHatasi } = await supabase.rpc("add_user_xp", {
          amount: 10,
        });

        if (xpHatasi) {
          setYorumMesaji(
            "Yorum kaydedildi fakat XP eklenemedi: " + xpHatasi.message
          );
        } else {
          setYorumMesaji("🎉 Yorumun kaydedildi! +10 XP kazandın!");
        }
      }

      setKullaniciId(userData.user.id);
      await yorumlariGetir(dizi.id, userData.user.id);
    }

    setYorumGonderiliyor(false);
  }

  const sezonlar = [
    ...new Set(bolumler.map((bolum) => bolum.season_number)),
  ].sort((a, b) => a - b);

  const seciliSezonBolumleri = bolumler.filter(
    (bolum) => bolum.season_number === seciliSezon
  );

  const ortalamaPuan =
    yorumlar.length > 0
      ? yorumlar.reduce((toplam, item) => toplam + item.rating, 0) /
        yorumlar.length
      : 0;

  return (
    <main className="min-h-screen overflow-hidden bg-[#08070d] text-white">
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
        <div className="absolute -left-40 top-20 h-96 w-96 rounded-full bg-purple-700/10 blur-[120px]" />
        <div className="absolute -right-40 top-[500px] h-96 w-96 rounded-full bg-fuchsia-700/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 font-bold text-gray-200 transition hover:border-purple-500/50 hover:bg-purple-500/10"
          >
            <span className="text-xl">←</span>
            Ana Sayfa
          </Link>

          <Link href="/" className="text-2xl font-black tracking-widest">
            İZLE<span className="text-purple-500">NO</span>
          </Link>
        </header>

        {yukleniyor ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center">
            <div className="mb-5 h-12 w-12 animate-spin rounded-full border-4 border-purple-900 border-t-purple-400" />
            <p className="text-gray-400">Dizi ve bölümler yükleniyor...</p>
          </div>
        ) : hata ? (
          <div className="rounded-3xl border border-red-500/20 bg-red-500/5 p-10 text-center">
            <div className="mb-4 text-5xl">😕</div>
            <h2 className="text-2xl font-black">Bir sorun oluştu</h2>
            <p className="mt-3 text-red-300">{hata}</p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-xl bg-purple-700 px-6 py-3 font-bold hover:bg-purple-600"
            >
              Ana Sayfaya Dön
            </Link>
          </div>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-[2rem] border border-purple-500/20 bg-gradient-to-br from-[#24133b] via-[#151020] to-[#0d0b13] p-6 shadow-2xl shadow-purple-950/20 sm:p-10">
              <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-purple-500/20 blur-[90px]" />

              <div className="relative">
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-400/10 px-4 py-2 text-xs font-bold uppercase tracking-widest text-purple-200">
                  <span className="h-2 w-2 rounded-full bg-purple-400" />
                  İZLENO Dizi Arşivi
                </div>

                <h1 className="max-w-4xl text-3xl font-black tracking-tight sm:text-5xl lg:text-6xl">
                  {dizi?.title}
                </h1>

                {dizi?.description && (
                  <p className="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-gray-300 sm:text-base">
                    {dizi.description}
                  </p>
                )}

                <div className="mt-7 flex flex-wrap gap-3">
                  <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                    <p className="text-xs text-gray-400">Sezon</p>
                    <p className="mt-1 text-xl font-black">{sezonlar.length}</p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                    <p className="text-xs text-gray-400">Bölüm</p>
                    <p className="mt-1 text-xl font-black">{bolumler.length}</p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                    <p className="text-xs text-gray-400">Ortalama Puan</p>
                    <p className="mt-1 text-xl font-black text-yellow-400">
                      {yorumlar.length > 0 ? ortalamaPuan.toFixed(1) : "—"} ★
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap gap-3">
                  <button
                    onClick={listeyeEkle}
                    className={`rounded-xl px-5 py-3 font-bold transition ${
                      listedeMi
                        ? "border border-purple-400/30 bg-purple-500/15 text-purple-200 hover:bg-purple-500/25"
                        : "bg-purple-600 text-white shadow-lg shadow-purple-950/40 hover:bg-purple-500"
                    }`}
                  >
                    {listedeMi ? "❤️ Listemden Çıkar" : "＋ Listeme Ekle"}
                  </button>

                  <button
                    onClick={favoriyeEkle}
                    className={`rounded-xl border px-5 py-3 font-bold transition ${
                      favorideMi
                        ? "border-pink-400/40 bg-pink-500/15 text-pink-200"
                        : "border-pink-500/30 bg-pink-950/30 text-pink-200 hover:bg-pink-900/50"
                    }`}
                  >
                    {favorideMi ? "💖 Favorilerimden Çıkar" : "♡ Favorilerime Ekle"}
                  </button>
                </div>

                {listeMesaji && (
                  <p className="mt-3 text-sm text-purple-200">{listeMesaji}</p>
                )}
                {favoriMesaji && (
                  <p className="mt-2 text-sm text-pink-300">{favoriMesaji}</p>
                )}
                {izlemeMesaji && (
                  <p className="mt-2 text-sm text-green-300">{izlemeMesaji}</p>
                )}
              </div>
            </section>

            <section className="mt-8 rounded-3xl border border-purple-500/20 bg-gradient-to-r from-[#211333] to-[#111019] p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-3xl">🍿</div>
                  <h2 className="mt-2 text-2xl font-black">Birlikte İzle</h2>
                  <p className="mt-2 text-sm text-gray-400">
                    Arkadaşlarınla aynı odada bölüm izle, sohbet et ve sesli konuş!
                  </p>
                </div>
                <span className="rounded-full border border-green-400/20 bg-green-400/10 px-3 py-2 text-xs font-bold text-green-300">
                  ● Birlikte izleme
                </span>
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <input
                  value={odaKodu}
                  onChange={(e) => setOdaKodu(e.target.value.toUpperCase())}
                  placeholder="6 haneli oda kodu"
                  maxLength={6}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none transition placeholder:text-gray-500 focus:border-purple-400"
                />

                <button
                  onClick={odayaKatil}
                  disabled={odaYukleniyor}
                  className="rounded-xl bg-purple-600 px-6 py-3 font-bold transition hover:bg-purple-500 disabled:opacity-50"
                >
                  {odaYukleniyor ? "Bekle..." : "Odaya Katıl"}
                </button>
              </div>

              {odaMesaji && (
                <p className="mt-3 text-sm text-purple-200">{odaMesaji}</p>
              )}
            </section>

            <section className="mt-10">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-purple-400">
                    Bölüm arşivi
                  </p>
                  <h2 className="mt-2 text-3xl font-black">Sezonlar ve Bölümler</h2>
                </div>
                <span className="text-sm text-gray-500">
                  {bolumler.length} bölüm mevcut
                </span>
              </div>

              {sezonlar.length > 0 ? (
                <div className="mb-7 flex flex-wrap gap-2">
                  {sezonlar.map((sezon) => (
                    <button
                      key={sezon}
                      onClick={() => setSeciliSezon(sezon)}
                      className={`rounded-xl border px-5 py-3 font-bold transition ${
                        seciliSezon === sezon
                          ? "border-purple-400 bg-purple-600 text-white shadow-lg shadow-purple-950/40"
                          : "border-white/10 bg-white/[0.04] text-gray-300 hover:border-purple-500/50 hover:bg-purple-500/10"
                      }`}
                    >
                      {sezon}. Sezon
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center text-gray-400">
                  Henüz sezon eklenmedi.
                </div>
              )}

              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-xl font-bold">
                  {seciliSezon}. Sezon
                </h3>
                <span className="text-sm text-gray-500">
                  {seciliSezonBolumleri.length} bölüm
                </span>
              </div>

              {seciliSezonBolumleri.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center text-gray-400">
                  Bu sezonda henüz bölüm yok.
                </div>
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  {seciliSezonBolumleri.map((bolum) => (
                    <article
                      key={bolum.id}
                      className="overflow-hidden rounded-2xl border border-white/10 bg-[#121019] shadow-xl shadow-black/20 transition hover:border-purple-500/40"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-white/5 px-5 py-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-purple-400">
                            {bolum.season_number}. Sezon
                          </p>
                          <h3 className="mt-1 font-bold text-white">
                            {bolum.title || `${bolum.episode_number}. Bölüm`}
                          </h3>
                        </div>

                        <span
                          className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold ${
                            izlenenler.includes(bolum.id)
                              ? "bg-green-500/10 text-green-300"
                              : "bg-white/5 text-gray-400"
                          }`}
                        >
                          {izlenenler.includes(bolum.id) ? "✓ İzledin" : "İzlenmedi"}
                        </span>
                      </div>

                      <div className="bg-black p-2">
                        {sinemaBolumu?.id === bolum.id ? (
                          <div className="flex aspect-video items-center justify-center rounded-xl bg-[#17131f] text-sm text-purple-200">
                            🎬 Sinema modu açık
                          </div>
                        ) : (
                          <iframe
                            src={videoAdresi(bolum.video_url, bolum.provider)}
                            title={bolum.title || "Dizi bölümü"}
                            className="aspect-video w-full rounded-xl"
                            allow="autoplay; encrypted-media; picture-in-picture"
                            allowFullScreen
                          />
                        )}
                      </div>

                      <div className="space-y-2 p-5">
                        <button
                          onClick={() => setSinemaBolumu(bolum)}
                          className="w-full rounded-xl border border-purple-400/30 bg-purple-500/10 p-3 font-bold text-purple-200 transition hover:bg-purple-500/20"
                        >
                          🎬 Sinema Modunda İzle
                        </button>

                        {bolum.external_url && (
                          <a
                            href={bolum.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full rounded-xl border border-white/10 bg-white/[0.04] p-3 text-center font-bold text-gray-200 transition hover:bg-white/10"
                          >
                            ↗ Harici Linkten İzle
                          </a>
                        )}

                        <button
                          onClick={() => odaOlustur(bolum.id)}
                          disabled={odaYukleniyor}
                          className="w-full rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-700 p-3 font-bold text-white transition hover:from-purple-600 hover:to-fuchsia-600 disabled:opacity-50"
                        >
                          {odaYukleniyor
                            ? "Oda hazırlanıyor..."
                            : "🍿 Arkadaşlarımla Birlikte İzle"}
                        </button>

                        <button
                          onClick={() => izlendiIsaretle(bolum.id)}
                          disabled={xpYukleniyor === bolum.id}
                          className="w-full rounded-xl border border-green-500/20 bg-green-500/10 p-3 font-bold text-green-300 transition hover:bg-green-500/20 disabled:opacity-50"
                        >
                          {xpYukleniyor === bolum.id
                            ? "XP ekleniyor..."
                            : izlenenler.includes(bolum.id)
                              ? "🎉 Tekrar İzledim · +20 XP"
                              : "✓ İzledim · +20 XP"}
                        </button>

                        {izlenenler.includes(bolum.id) && (
                          <button
                            onClick={() => izlemeIsaretiniKaldir(bolum.id)}
                            className="w-full rounded-xl bg-white/[0.04] p-2 text-sm font-semibold text-gray-400 transition hover:bg-red-500/10 hover:text-red-300"
                          >
                            İzleme İşaretini Kaldır
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="mt-12 rounded-3xl border border-white/10 bg-gradient-to-br from-[#191323] to-[#100e15] p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-purple-400">
                    Topluluk değerlendirmesi
                  </p>
                  <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                    ⭐ Puanla ve Yorum Yap
                  </h2>
                </div>

                <div className="rounded-2xl border border-yellow-400/20 bg-yellow-400/5 px-5 py-3 text-center">
                  <p className="text-xs text-gray-400">Ortalama puan</p>
                  <p className="mt-1 text-2xl font-black text-yellow-400">
                    {yorumlar.length > 0 ? ortalamaPuan.toFixed(1) : "—"} ★
                  </p>
                  <p className="text-xs text-gray-500">
                    {yorumlar.length} yorum
                  </p>
                </div>
              </div>

              <div className="mt-7 rounded-2xl border border-white/10 bg-black/20 p-5">
                <p className="mb-3 font-bold">Senin puanın</p>

                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((yildiz) => (
                    <button
                      key={yildiz}
                      type="button"
                      onClick={() => setPuan(yildiz)}
                      className={`text-3xl transition hover:scale-110 ${
                        yildiz <= puan ? "text-yellow-400" : "text-gray-600"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <textarea
                  value={yorum}
                  onChange={(e) => setYorum(e.target.value)}
                  placeholder="Bu dizi hakkındaki düşüncelerini yaz..."
                  maxLength={1000}
                  className="mt-5 min-h-32 w-full rounded-xl border border-white/10 bg-[#09080d] p-4 text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500"
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-gray-500">
                    En fazla 1000 karakter
                  </span>

                  <button
                    onClick={yorumGonder}
                    disabled={yorumGonderiliyor}
                    className="rounded-xl bg-purple-600 px-6 py-3 font-bold transition hover:bg-purple-500 disabled:opacity-50"
                  >
                    {yorumGonderiliyor ? "Kaydediliyor..." : "Yorumumu Kaydet"}
                  </button>
                </div>

                {yorumMesaji && (
                  <p className="mt-4 text-sm text-purple-200">{yorumMesaji}</p>
                )}
              </div>

              <div className="mt-9">
                <h3 className="mb-5 text-xl font-black">
                  Kullanıcı Yorumları
                </h3>

                {yorumlar.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
                    <div className="text-4xl">💬</div>
                    <p className="mt-3 text-gray-400">
                      Henüz yorum yok. İlk yorumu sen yaz!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {yorumlar.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-white/10 bg-black/20 p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="font-bold text-purple-300">
                            @{item.username || "Üye"}
                          </p>
                          <p className="text-xs text-gray-500">
                            {new Date(item.created_at).toLocaleDateString("tr-TR")}
                          </p>
                        </div>

                        <p className="mt-3 text-lg text-yellow-400">
                          {"★".repeat(item.rating)}
                          <span className="text-gray-700">
                            {"★".repeat(5 - item.rating)}
                          </span>
                        </p>

                        <p className="mt-3 whitespace-pre-wrap leading-7 text-gray-200">
                          {item.comment || "Yorum yazılmamış."}
                        </p>

                        <div className="mt-6 border-l-2 border-purple-500/50 pl-4">
                          <h4 className="mb-4 font-bold text-purple-300">
                            💬 Cevaplar (
                            {yanitlar.filter((y) => y.review_id === item.id).length})
                          </h4>

                          {yanitlar
                            .filter((y) => y.review_id === item.id)
                            .map((yanit) => (
                              <div
                                key={yanit.id}
                                className="mb-3 rounded-xl border border-white/5 bg-white/[0.03] p-4"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-bold text-purple-300">
                                    @{yanit.username || "Üye"}
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    {new Date(yanit.created_at).toLocaleDateString("tr-TR")}
                                  </p>
                                </div>

                                <p className="mt-2 whitespace-pre-wrap text-gray-300">
                                  {yanit.content}
                                </p>

                                {yanit.user_id === kullaniciId && (
                                  <button
                                    onClick={() => yanitSil(yanit.id, item.id)}
                                    className="mt-3 text-xs font-bold text-red-400 transition hover:text-red-300"
                                  >
                                    🗑️ Cevabımı Sil
                                  </button>
                                )}
                              </div>
                            ))}

                          <textarea
                            value={yanitMetinleri[item.id] || ""}
                            onChange={(e) =>
                              setYanitMetinleri((onceki) => ({
                                ...onceki,
                                [item.id]: e.target.value,
                              }))
                            }
                            maxLength={1000}
                            placeholder="Bu yoruma cevap yaz..."
                            className="mt-3 min-h-20 w-full rounded-xl border border-white/10 bg-[#09080d] p-3 text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500"
                          />

                          <button
                            onClick={() => yanitGonder(item.id)}
                            disabled={yanitGonderiliyor === item.id}
                            className="mt-3 rounded-xl bg-purple-700 px-5 py-2.5 text-sm font-bold transition hover:bg-purple-600 disabled:opacity-50"
                          >
                            {yanitGonderiliyor === item.id
                              ? "Gönderiliyor..."
                              : "Cevap Gönder"}
                          </button>

                          {yanitMesajlari[item.id] && (
                            <p className="mt-3 text-sm text-green-300">
                              {yanitMesajlari[item.id]}
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        <footer className="mt-12 border-t border-white/10 py-7 text-center">
          <p className="text-sm font-bold tracking-widest text-gray-500">
            İZLE<span className="text-purple-500">NO</span>
          </p>
          <p className="mt-2 text-xs text-gray-600">
            Dizilerin ve eğlencenin buluşma noktası 🍿
          </p>
        </footer>
      </div>

      {sinemaBolumu && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/95 p-3 sm:p-6">
          <div className="mb-4 flex w-full max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-purple-400">
                İZLENO Sinema
              </p>
              <h2 className="mt-1 truncate text-base font-bold text-white sm:text-xl">
                {dizi?.title} -{" "}
                {sinemaBolumu.title ||
                  `${sinemaBolumu.episode_number}. Bölüm`}
              </h2>
            </div>

            <button
              onClick={() => setSinemaBolumu(null)}
              className="shrink-0 rounded-xl bg-red-600 px-4 py-3 font-bold text-white transition hover:bg-red-500"
            >
              ✕ Kapat
            </button>
          </div>

          <iframe
            key={sinemaBolumu.id}
            src={videoAdresi(
              sinemaBolumu.video_url,
              sinemaBolumu.provider
            )}
            title="Sinema Modu"
            className="aspect-video w-full max-w-6xl rounded-xl border border-purple-700/50 bg-black shadow-2xl shadow-purple-950/30"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />

          <p className="mt-4 text-xs tracking-widest text-gray-500">
            İZLENO SİNEMA MODU 🍿
          </p>
        </div>
      )}
    </main>
  );
}

export default function DiziSayfasi() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#08070d] p-8 text-white">
          Dizi yükleniyor...
        </div>
      }
    >
      <DiziSayfasiIcerik />
    </Suspense>
  );
}