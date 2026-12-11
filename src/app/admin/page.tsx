"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Dizi = { id: string; title: string };
type Bolum = {
  id: string;
  season_number: number;
  episode_number: number;
  title: string | null;
  provider: string;
  video_url: string;
  external_url: string | null;
};
type Uye = {
  id: string;
  display_name: string | null;
  role: string | null;
  created_at: string;
  is_banned: boolean;
};
type PopulerDizi = { id: string; title: string; izlenme: number };
type AktifUye = { id: string; display_name: string; izlenme: number };
type Duyuru = {
  id: string;
  title: string;
  content: string;
  created_at: string;
};
type IzlemeKaydi = {
  user_id: string;
  watched_at: string;
  episodes:
    | {
        series:
          | { id: string; title: string }
          | { id: string; title: string }[]
          | null;
      }
    | {
        series:
          | { id: string; title: string }
          | { id: string; title: string }[]
          | null;
      }[]
    | null;
};

function videoBaglantisiniAyikla(deger: string) {
  const iframeSrc = deger.match(/src=["']([^"']+)["']/i);
  return iframeSrc ? iframeSrc[1] : deger.trim();
}

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");

  const [seriesList, setSeriesList] = useState<Dizi[]>([]);
  const [seriesId, setSeriesId] = useState("");
  const [seasonNumber, setSeasonNumber] = useState("1");
  const [episodeNumber, setEpisodeNumber] = useState("1");
  const [episodeTitle, setEpisodeTitle] = useState("1. Bölüm");
  const [provider, setProvider] = useState("youtube");
  const [videoUrl, setVideoUrl] = useState("https://youtu.be/WEcmfGxsKyQ");
  const [externalUrl, setExternalUrl] = useState("");

  const [episodes, setEpisodes] = useState<Bolum[]>([]);
  const [editingId, setEditingId] = useState("");
  const [editSeason, setEditSeason] = useState("1");
  const [editNumber, setEditNumber] = useState("1");
  const [editTitle, setEditTitle] = useState("");
  const [editProvider, setEditProvider] = useState("youtube");
  const [editUrl, setEditUrl] = useState("");
  const [editExternalUrl, setEditExternalUrl] = useState("");

  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterSeriesId, setPosterSeriesId] = useState("");
  const [posterMessage, setPosterMessage] = useState("");
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [posterUrl, setPosterUrl] = useState("");
  const [savingPosterUrl, setSavingPosterUrl] = useState(false);

  const [istatistikler, setIstatistikler] = useState({
    uye: 0,
    dizi: 0,
    bolum: 0,
    izleme: 0,
    bugun: 0,
    sonYediGun: 0,
  });

  const [populerDiziler, setPopulerDiziler] = useState<PopulerDizi[]>([]);
  const [aktifUyeler, setAktifUyeler] = useState<AktifUye[]>([]);
  const [istatistikYukleniyor, setIstatistikYukleniyor] = useState(false);

  const [uyeler, setUyeler] = useState<Uye[]>([]);
  const [uyeYukleniyor, setUyeYukleniyor] = useState(false);
  const [uyeArama, setUyeArama] = useState("");
  const [seciliUye, setSeciliUye] = useState<Uye | null>(null);
  const [islemdekiUye, setIslemdekiUye] = useState("");

  const [duyurular, setDuyurular] = useState<Duyuru[]>([]);
  const [duyuruBaslik, setDuyuruBaslik] = useState("");
  const [duyuruIcerik, setDuyuruIcerik] = useState("");
  const [duyuruYukleniyor, setDuyuruYukleniyor] = useState(false);
  const [duyuruKaydediliyor, setDuyuruKaydediliyor] = useState(false);

  const eklemeMax = episodes
    .filter((b) => b.season_number === Number(seasonNumber))
    .reduce((max, b) => Math.max(max, b.episode_number), 0);

  const duzenlemeMax = episodes
    .filter((b) => b.season_number === Number(editSeason))
    .reduce((max, b) => Math.max(max, b.episode_number), 0);

  const filtreliUyeler = uyeler.filter((uye) => {
    const arama = uyeArama.toLocaleLowerCase("tr-TR");
    return (
      (uye.display_name || "").toLocaleLowerCase("tr-TR").includes(arama) ||
      uye.id.toLowerCase().includes(arama)
    );
  });

  async function istatistikleriGetir() {
    setIstatistikYukleniyor(true);
    try {
      const simdi = new Date();
      const bugunBaslangic = new Date(
        simdi.getFullYear(),
        simdi.getMonth(),
        simdi.getDate()
      );
      const yediGunOnce = new Date();
      yediGunOnce.setDate(yediGunOnce.getDate() - 7);

      const [
        uyelerSonuc,
        diziler,
        bolumler,
        izlemeler,
        bugunIzlemeleri,
        haftaIzlemeleri,
      ] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("series").select("id", { count: "exact", head: true }),
        supabase.from("episodes").select("id", { count: "exact", head: true }),
        supabase.from("watch_history").select("id", { count: "exact", head: true }),
        supabase.from("watch_history").select("id", { count: "exact", head: true }).gte("watched_at", bugunBaslangic.toISOString()),
        supabase.from("watch_history").select("id", { count: "exact", head: true }).gte("watched_at", yediGunOnce.toISOString()),
      ]);

      setIstatistikler({
        uye: uyelerSonuc.count ?? 0,
        dizi: diziler.count ?? 0,
        bolum: bolumler.count ?? 0,
        izleme: izlemeler.count ?? 0,
        bugun: bugunIzlemeleri.count ?? 0,
        sonYediGun: haftaIzlemeleri.count ?? 0,
      });

      const { data: izlemeKayitlari, error: izlemeHatasi } = await supabase
        .from("watch_history")
        .select("user_id, watched_at, episodes(series_id, series(id, title))")
        .gte("watched_at", yediGunOnce.toISOString())
        .order("watched_at", { ascending: false })
        .limit(5000);

      if (izlemeHatasi) {
        console.error(izlemeHatasi.message);
        setPopulerDiziler([]);
        setAktifUyeler([]);
        return;
      }

      const kayitlar = (izlemeKayitlari || []) as unknown as IzlemeKaydi[];
      const diziSayilari = new Map<string, PopulerDizi>();
      const uyeSayilari = new Map<string, number>();

      kayitlar.forEach((kayit) => {
        uyeSayilari.set(kayit.user_id, (uyeSayilari.get(kayit.user_id) || 0) + 1);
        const bolum = Array.isArray(kayit.episodes) ? kayit.episodes[0] : kayit.episodes;
        const dizi = bolum
          ? Array.isArray(bolum.series) ? bolum.series[0] : bolum.series
          : null;

        if (dizi) {
          const mevcut = diziSayilari.get(dizi.id);
          diziSayilari.set(dizi.id, {
            id: dizi.id,
            title: dizi.title,
            izlenme: (mevcut?.izlenme || 0) + 1,
          });
        }
      });

      setPopulerDiziler(
        Array.from(diziSayilari.values())
          .sort((a, b) => b.izlenme - a.izlenme)
          .slice(0, 5)
      );

      const aktifUyeIdleri = Array.from(uyeSayilari.keys());
      if (aktifUyeIdleri.length > 0) {
        const { data: profiller, error: profilHatasi } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", aktifUyeIdleri);

        if (profilHatasi) {
          setAktifUyeler([]);
        } else {
          const isimler = new Map(
            (profiller || []).map((profil) => [
              profil.id,
              profil.display_name || "İsimsiz üye",
            ])
          );
          setAktifUyeler(
            aktifUyeIdleri
              .map((id) => ({
                id,
                display_name: isimler.get(id) || "İsimsiz üye",
                izlenme: uyeSayilari.get(id) || 0,
              }))
              .sort((a, b) => b.izlenme - a.izlenme)
              .slice(0, 5)
          );
        }
      } else {
        setAktifUyeler([]);
      }
    } finally {
      setIstatistikYukleniyor(false);
    }
  }

  async function uyeleriGetir() {
    setUyeYukleniyor(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, role, created_at, is_banned")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Üyeler yüklenemedi: " + error.message);
    } else {
      setUyeler((data || []) as Uye[]);
    }
    setUyeYukleniyor(false);
  }

  async function duyurulariGetir() {
    setDuyuruYukleniyor(true);
    const { data, error } = await supabase
      .from("announcements")
      .select("id, title, content, created_at")
      .order("created_at", { ascending: false });

    if (error) setMessage("Duyurular yüklenemedi: " + error.message);
    else setDuyurular((data || []) as Duyuru[]);
    setDuyuruYukleniyor(false);
  }

  async function duyuruEkle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!duyuruBaslik.trim() || !duyuruIcerik.trim()) {
      setMessage("Duyuru başlığı ve içeriği boş olamaz.");
      return;
    }
    setDuyuruKaydediliyor(true);
    const { error } = await supabase.from("announcements").insert({
      title: duyuruBaslik.trim(),
      content: duyuruIcerik.trim(),
    });
    if (error) {
      setMessage("Duyuru yayınlanamadı: " + error.message);
    } else {
      setDuyuruBaslik("");
      setDuyuruIcerik("");
      setMessage("Duyuru başarıyla yayınlandı!");
      await duyurulariGetir();
    }
    setDuyuruKaydediliyor(false);
  }

  async function duyuruSil(id: string) {
    if (!window.confirm("Bu duyuruyu silmek istiyor musun?")) return;
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) setMessage("Duyuru silinemedi: " + error.message);
    else {
      setMessage("Duyuru silindi.");
      await duyurulariGetir();
    }
  }

  async function uyeEngelle(uye: Uye) {
    if (uye.role === "admin") {
      setMessage("Yönetici hesapları engellenemez.");
      return;
    }
    const yeniDurum = !uye.is_banned;
    if (!window.confirm(yeniDurum ? "Bu üyeyi engellemek istiyor musun?" : "Bu üyenin engelini kaldırmak istiyor musun?")) return;

    setIslemdekiUye(uye.id);
    const { error } = await supabase.rpc("admin_set_user_ban", {
      target_user_id: uye.id,
      ban_status: yeniDurum,
    });

    if (error) {
      setMessage("İşlem başarısız: " + error.message);
    } else {
      setUyeler((onceki) =>
        onceki.map((item) => item.id === uye.id ? { ...item, is_banned: yeniDurum } : item)
      );
      setSeciliUye((onceki) =>
        onceki?.id === uye.id ? { ...onceki, is_banned: yeniDurum } : onceki
      );
      setMessage(yeniDurum ? "Üye engellendi." : "Üyenin engeli kaldırıldı.");
    }
    setIslemdekiUye("");
  }

  async function bolumleriGetir(id: string) {
    if (!id) {
      setEpisodes([]);
      return;
    }
    const { data, error } = await supabase
      .from("episodes")
      .select("id, season_number, episode_number, title, provider, video_url, external_url")
      .eq("series_id", id)
      .order("season_number")
      .order("episode_number");

    if (error) setMessage("Bölümler yüklenemedi: " + error.message);
    else setEpisodes((data || []) as Bolum[]);
  }

  // Google'da seçilen dizinin bölümünü ara
  function googleBolumAra() {
    const secilenDizi = seriesList.find((d) => d.id === seriesId);

    if (!secilenDizi) {
      setMessage("Önce bir dizi seçmelisin.");
      return;
    }

    const arama = `${secilenDizi.title} ${seasonNumber}. sezon ${episodeNumber}. bölüm izle`;

    window.open(
      `https://www.google.com/search?q=${encodeURIComponent(arama)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function girisYap(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("Giriş kontrol ediliyor...");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMessage("Giriş hatası: " + error.message);
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    const { data: profil, error: profilHatasi } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.user?.id)
      .single();

    if (profilHatasi || profil?.role !== "admin") {
      await supabase.auth.signOut();
      setMessage("Yönetici yetkisi bulunamadı.");
      return;
    }

    const { data: diziler, error: diziHatasi } = await supabase
      .from("series")
      .select("id, title")
      .order("title");

    if (diziHatasi) {
      setMessage("Diziler yüklenemedi: " + diziHatasi.message);
      return;
    }

    const liste = (diziler || []) as Dizi[];
    setSeriesList(liste);
    const tekTurkiye = liste.find((d) =>
      d.title.toLocaleLowerCase("tr-TR").includes("tek türkiye")
    );
    const ilkDizi = tekTurkiye?.id || liste[0]?.id || "";
    setSeriesId(ilkDizi);
    setPosterSeriesId(liste[0]?.id || "");
    setIsAdmin(true);
    setMessage("Yönetici girişi başarılı!");

    await istatistikleriGetir();
    await uyeleriGetir();
    await bolumleriGetir(ilkDizi);
    await duyurulariGetir();
  }

  async function bolumEkle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!seriesId) {
      setMessage("Önce bir dizi seçmelisin.");
      return;
    }
    setMessage("Bölüm kaydediliyor...");
    const { error } = await supabase.from("episodes").insert({
      series_id: seriesId,
      season_number: Number(seasonNumber),
      episode_number: Number(episodeNumber),
      title: episodeTitle,
      provider,
      video_url: videoBaglantisiniAyikla(videoUrl),
      external_url: externalUrl.trim() || null,
      is_published: true,
    });
    if (error) {
      setMessage("Bölüm eklenemedi: " + error.message);
      return;
    }
    setMessage("Bölüm başarıyla kaydedildi!");
    setExternalUrl("");
    await bolumleriGetir(seriesId);
    await istatistikleriGetir();
  }

  function duzenlemeyiBaslat(bolum: Bolum) {
    setEditingId(bolum.id);
    setEditSeason(String(bolum.season_number));
    setEditNumber(String(bolum.episode_number));
    setEditTitle(bolum.title || "");
    setEditProvider(bolum.provider);
    setEditUrl(bolum.video_url);
    setEditExternalUrl(bolum.external_url || "");
  }

  async function bolumGuncelle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { error } = await supabase
      .from("episodes")
      .update({
        season_number: Number(editSeason),
        episode_number: Number(editNumber),
        title: editTitle,
        provider: editProvider,
        video_url: videoBaglantisiniAyikla(editUrl),
        external_url: editExternalUrl.trim() || null,
      })
      .eq("id", editingId);

    if (error) {
      setMessage("Bölüm güncellenemedi: " + error.message);
      return;
    }
    setEditingId("");
    setMessage("Bölüm başarıyla güncellendi!");
    await bolumleriGetir(seriesId);
  }

  async function bolumSil(id: string) {
    if (!window.confirm("Bu bölümü silmek istediğine emin misin?")) return;
    const { error } = await supabase.from("episodes").delete().eq("id", id);
    if (error) {
      setMessage("Bölüm silinemedi: " + error.message);
      return;
    }
    if (editingId === id) setEditingId("");
    setMessage("Bölüm başarıyla silindi!");
    await bolumleriGetir(seriesId);
    await istatistikleriGetir();
  }

  async function uploadPoster() {
    if (!posterSeriesId || !posterFile) {
      setPosterMessage("Önce dizi ve afiş seçmelisin.");
      return;
    }
    setUploadingPoster(true);
    setPosterMessage("Afiş yükleniyor...");
    try {
      const extension = posterFile.name.split(".").pop() || "jpg";
      const filePath = `${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("dizi-afisleri")
        .upload(filePath, posterFile);
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("dizi-afisleri").getPublicUrl(filePath);
      const { error: updateError } = await supabase
        .from("series")
        .update({ poster_url: data.publicUrl })
        .eq("id", posterSeriesId);
      if (updateError) throw updateError;

      setPosterMessage("Afiş başarıyla yüklendi!");
      setPosterFile(null);
    } catch (error) {
      setPosterMessage(error instanceof Error ? error.message : "Afiş yüklenemedi.");
    } finally {
      setUploadingPoster(false);
    }
  }

  async function posterUrlKaydet() {
    if (!posterSeriesId || !posterUrl.trim()) {
      setPosterMessage("Önce dizi ve afiş adresi seçmelisin.");
      return;
    }
    try {
      const url = new URL(posterUrl.trim());
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        setPosterMessage("Geçerli bir görsel adresi girmelisin.");
        return;
      }
    } catch {
      setPosterMessage("Geçerli bir görsel adresi girmelisin.");
      return;
    }

    setSavingPosterUrl(true);
    setPosterMessage("Afiş kaydediliyor...");
    const { error } = await supabase
      .from("series")
      .update({ poster_url: posterUrl.trim() })
      .eq("id", posterSeriesId);

    if (error) setPosterMessage("Afiş kaydedilemedi: " + error.message);
    else {
      setPosterMessage("Afiş başarıyla kaydedildi! 🎉");
      setPosterUrl("");
    }
    setSavingPosterUrl(false);
  }

  async function cikisYap() {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setEpisodes([]);
    setUyeler([]);
    setSeciliUye(null);
    setUyeArama("");
    setPopulerDiziler([]);
    setAktifUyeler([]);
    setDuyurular([]);
    setMessage("Çıkış yapıldı.");
  }

  const seciliDizi = seriesList.find((d) => d.id === posterSeriesId);

  const kartlar = [
    { baslik: "Toplam Üye", sayi: istatistikler.uye, ikon: "👥" },
    { baslik: "Toplam Dizi", sayi: istatistikler.dizi, ikon: "🎬" },
    { baslik: "Toplam Bölüm", sayi: istatistikler.bolum, ikon: "📺" },
    { baslik: "Toplam İzleme", sayi: istatistikler.izleme, ikon: "▶️" },
    { baslik: "Bugünkü İzlenme", sayi: istatistikler.bugun, ikon: "📅" },
    { baslik: "Son 7 Gün", sayi: istatistikler.sonYediGun, ikon: "📈" },
  ];

  const kartStil =
    "rounded-2xl border border-white/10 bg-white/[0.045] shadow-xl shadow-black/20 backdrop-blur-xl";
  const inputStil =
    "w-full rounded-xl border border-white/10 bg-[#100d1c] px-4 py-3 text-white outline-none transition placeholder:text-gray-500 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20";
  const butonStil =
    "rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 px-5 py-3 font-bold text-white shadow-lg shadow-purple-950/40 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-50";

  const menu = [
    { id: "dashboard", ikon: "▦", ad: "Genel Bakış" },
    { id: "duyurular", ikon: "📢", ad: "Duyurular" },
    { id: "uyeler", ikon: "👥", ad: "Üye Yönetimi" },
    { id: "afis", ikon: "🖼️", ad: "Afiş Yönetimi" },
    { id: "ekle", ikon: "➕", ad: "Bölüm Ekle" },
    { id: "bolumler", ikon: "📺", ad: "Bölümler" },
  ];

  return (
    <main className="min-h-screen bg-[#080611] text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-96 w-96 rounded-full bg-purple-700/20 blur-[120px]" />
        <div className="absolute right-0 top-1/3 h-96 w-96 rounded-full bg-fuchsia-700/10 blur-[130px]" />
      </div>

      {!isAdmin ? (
        <div className="relative flex min-h-screen items-center justify-center px-5">
          <div className={`${kartStil} w-full max-w-md p-8`}>
            <Link href="/" className="mb-8 inline-block text-sm text-gray-400 hover:text-white">← Ana sayfa</Link>
            <div className="mb-8 text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 to-fuchsia-700 text-4xl shadow-xl shadow-purple-950/40">🎬</div>
              <h1 className="text-4xl font-black tracking-widest">İZLENO</h1>
              <p className="mt-2 text-xs font-bold tracking-[0.25em] text-purple-300">PREMIUM ADMIN</p>
            </div>
            <form onSubmit={girisYap} className="space-y-4">
              <input type="email" placeholder="E-posta adresi" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputStil} />
              <input type="password" placeholder="Şifre" value={password} onChange={(e) => setPassword(e.target.value)} required className={inputStil} />
              <button className={`${butonStil} w-full`}>Yönetici Girişi →</button>
            </form>
            {message && <p className="mt-4 text-center text-sm text-purple-300">{message}</p>}
          </div>
        </div>
      ) : (
        <div className="relative mx-auto flex max-w-[1600px] flex-col gap-5 p-3 sm:p-5 lg:flex-row">
          <aside className={`${kartStil} h-fit w-full shrink-0 p-4 lg:sticky lg:top-5 lg:w-64`}>
            <Link href="/" className="mb-6 flex items-center gap-3 px-2 py-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-700 text-2xl">🎬</div>
              <div>
                <p className="text-xl font-black tracking-widest">İZLENO</p>
                <p className="text-[10px] font-bold tracking-[0.2em] text-purple-300">ADMIN CENTER</p>
              </div>
            </Link>

            <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.2em] text-gray-500">YÖNETİM MENÜSÜ</p>
            <nav className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {menu.map((item) => (
                <button key={item.id} type="button" onClick={() => setActiveTab(item.id)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${activeTab === item.id ? "bg-gradient-to-r from-violet-600 to-purple-700 text-white shadow-lg shadow-purple-950/40" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}>
                  <span className="text-lg">{item.ikon}</span>{item.ad}
                </button>
              ))}
            </nav>

            <div className="mt-6 hidden rounded-xl border border-purple-400/10 bg-purple-500/5 p-4 lg:block">
              <p className="text-xs font-bold text-purple-300">YÖNETİCİ HESABI</p>
              <p className="mt-1 text-xs text-gray-500">İZLENO yönetim merkezi</p>
            </div>
            <button type="button" onClick={cikisYap} className="mt-5 w-full rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-300 transition hover:bg-red-500/20">↪ Çıkış Yap</button>
          </aside>

          <section className="min-w-0 flex-1">
            <header className={`${kartStil} mb-5 flex flex-wrap items-center justify-between gap-3 p-5`}>
              <div>
                <p className="text-xs font-bold tracking-[0.2em] text-purple-400">İZLENO YÖNETİM MERKEZİ</p>
                <h1 className="mt-1 text-2xl font-black">{menu.find((m) => m.id === activeTab)?.ad || "Genel Bakış"}</h1>
              </div>
              <Link href="/" className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-bold transition hover:bg-white/10">Siteyi Gör ↗</Link>
            </header>

            {message && (
              <div className="mb-5 rounded-xl border border-purple-400/20 bg-purple-500/10 px-4 py-3 text-sm text-purple-200">{message}</div>
            )}

            {activeTab === "dashboard" && (
              <div className="space-y-5">
                <div className="overflow-hidden rounded-3xl border border-purple-400/20 bg-gradient-to-r from-violet-950 via-[#24113f] to-fuchsia-950 p-6 sm:p-8">
                  <p className="text-xs font-bold tracking-[0.25em] text-purple-300">PREMIUM DASHBOARD</p>
                  <h2 className="mt-3 text-3xl font-black sm:text-4xl">Hoş geldin, Yönetici! 👑</h2>
                  <p className="mt-3 max-w-xl text-sm text-purple-100/70">İZLENO platformunun tüm yönetim işlemlerini tek merkezden kontrol et.</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-black">📊 Site İstatistikleri</h2>
                  <button type="button" onClick={istatistikleriGetir} disabled={istatistikYukleniyor} className={butonStil}>{istatistikYukleniyor ? "Yükleniyor..." : "↻ Yenile"}</button>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {kartlar.map((item) => (
                    <div key={item.baslik} className={`${kartStil} p-5 transition hover:-translate-y-1 hover:border-purple-400/30`}>
                      <span className="text-3xl">{item.ikon}</span>
                      <p className="mt-3 text-2xl font-black text-purple-300">{item.sayi.toLocaleString("tr-TR")}</p>
                      <p className="mt-1 text-xs text-gray-400">{item.baslik}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-5 xl:grid-cols-2">
                  <div className={`${kartStil} p-5`}>
                    <h2 className="mb-4 font-black">🔥 En Çok İzlenen Diziler</h2>
                    {populerDiziler.length === 0 ? <p className="text-sm text-gray-400">Son 7 günde izleme verisi bulunamadı.</p> : populerDiziler.map((d, i) => (
                      <div key={d.id} className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-black/20 p-3">
                        <span className="min-w-0 truncate text-sm"><b className="mr-3 text-purple-300">{i + 1}.</b>{d.title}</span>
                        <span className="shrink-0 text-xs text-gray-400">{d.izlenme} izlenme</span>
                      </div>
                    ))}
                  </div>
                  <div className={`${kartStil} p-5`}>
                    <h2 className="mb-4 font-black">⭐ En Aktif Üyeler</h2>
                    {aktifUyeler.length === 0 ? <p className="text-sm text-gray-400">Aktif üye verisi bulunamadı.</p> : aktifUyeler.map((u, i) => (
                      <div key={u.id} className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-black/20 p-3">
                        <span className="min-w-0 truncate text-sm"><b className="mr-3 text-purple-300">{i + 1}.</b>{u.display_name}</span>
                        <span className="shrink-0 text-xs text-gray-400">{u.izlenme} izleme</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "duyurular" && (
              <div className={`${kartStil} p-5 sm:p-7`}>
                <h2 className="mb-5 text-2xl font-black">📢 Duyuru Yönetimi</h2>
                <form onSubmit={duyuruEkle} className="space-y-3">
                  <input value={duyuruBaslik} onChange={(e) => setDuyuruBaslik(e.target.value)} placeholder="Duyuru başlığı" maxLength={150} required className={inputStil} />
                  <textarea value={duyuruIcerik} onChange={(e) => setDuyuruIcerik(e.target.value)} placeholder="Duyuru içeriğini yaz..." rows={5} maxLength={5000} required className={inputStil} />
                  <button type="submit" disabled={duyuruKaydediliyor} className={`${butonStil} w-full`}>{duyuruKaydediliyor ? "Yayınlanıyor..." : "📢 Duyuruyu Yayınla"}</button>
                </form>
                <div className="mt-8 flex items-center justify-between gap-3">
                  <h3 className="font-bold text-purple-300">Yayınlanan Duyurular</h3>
                  <button type="button" onClick={duyurulariGetir} className="rounded-lg bg-white/10 px-3 py-2 text-sm">Yenile</button>
                </div>
                <div className="mt-4 space-y-3">
                  {duyuruYukleniyor ? <p className="text-gray-400">Yükleniyor...</p> : duyurular.length === 0 ? <p className="text-gray-400">Henüz duyuru yok.</p> : duyurular.map((d) => (
                    <div key={d.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                      <h3 className="font-bold text-purple-200">{d.title}</h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-gray-300">{d.content}</p>
                      <p className="mt-3 text-xs text-gray-500">{new Date(d.created_at).toLocaleString("tr-TR")}</p>
                      <button type="button" onClick={() => duyuruSil(d.id)} className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-bold text-red-300">Duyuruyu Sil</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "uyeler" && (
              <div className={`${kartStil} p-5 sm:p-7`}>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-black">👥 Üye Yönetimi</h2>
                  <button type="button" onClick={uyeleriGetir} className={butonStil}>↻ Yenile</button>
                </div>
                <input type="search" value={uyeArama} onChange={(e) => setUyeArama(e.target.value)} placeholder="Üye adı veya ID ara..." className={inputStil} />
                <p className="my-4 text-sm text-gray-400">Toplam {uyeler.length} üye · {filtreliUyeler.length} sonuç</p>
                {uyeYukleniyor ? <p className="text-gray-400">Üyeler yükleniyor...</p> : filtreliUyeler.length === 0 ? <p className="text-gray-400">Üye bulunamadı.</p> : (
                  <div className="grid gap-3 xl:grid-cols-2">
                    {filtreliUyeler.map((u) => (
                      <div key={u.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold">{u.display_name?.trim() || "İsimsiz üye"}</p>
                          <span className={`rounded-full px-3 py-1 text-xs ${u.is_banned ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300"}`}>{u.is_banned ? "Engelli" : "Aktif"}</span>
                        </div>
                        <p className="mt-2 text-xs text-gray-500">Yetki: {u.role || "user"}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" onClick={() => setSeciliUye(seciliUye?.id === u.id ? null : u)} className="rounded-lg bg-purple-500/15 px-3 py-2 text-sm font-bold text-purple-200">Detaylar</button>
                          {u.role !== "admin" && <button type="button" disabled={islemdekiUye === u.id} onClick={() => uyeEngelle(u)} className={`rounded-lg px-3 py-2 text-sm font-bold ${u.is_banned ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>{islemdekiUye === u.id ? "İşleniyor..." : u.is_banned ? "Engeli Kaldır" : "Üyeyi Engelle"}</button>}
                        </div>
                        {seciliUye?.id === u.id && (
                          <div className="mt-4 space-y-2 rounded-xl bg-purple-950/30 p-4 text-sm">
                            <p className="break-all"><span className="text-gray-500">ID:</span> {u.id}</p>
                            <p><span className="text-gray-500">Ad:</span> {u.display_name || "Belirtilmemiş"}</p>
                            <p><span className="text-gray-500">Yetki:</span> {u.role || "user"}</p>
                            <p><span className="text-gray-500">Kayıt:</span> {u.created_at ? new Date(u.created_at).toLocaleString("tr-TR") : "Bilinmiyor"}</p>
                            <p><span className="text-gray-500">Durum:</span> {u.is_banned ? "Engelli" : "Aktif"}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "afis" && (
              <div className={`${kartStil} p-5 sm:p-7`}>
                <h2 className="mb-2 text-2xl font-black">🖼️ Dizi Afişi Yönetimi</h2>
                <p className="mb-5 text-sm text-gray-400">Dizi afişini internetten veya cihazından ekle.</p>
                <label className="mb-2 block text-sm font-bold">Dizi seç</label>
                <select value={posterSeriesId} onChange={(e) => { setPosterSeriesId(e.target.value); setPosterUrl(""); setPosterMessage(""); }} className={inputStil}>
                  <option value="">Dizi seç</option>
                  {seriesList.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                </select>
                {posterSeriesId && <a href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${seciliDizi?.title || ""} dizi afişi`)}`} target="_blank" rel="noopener noreferrer" className="mt-3 block rounded-xl bg-blue-500/10 p-3 text-center font-bold text-blue-200">🔎 Google'da Afiş Ara</a>}
                <label className="mb-2 mt-5 block text-sm font-bold">Afiş görsel adresi</label>
                <input type="url" value={posterUrl} onChange={(e) => setPosterUrl(e.target.value)} placeholder="https://ornek.com/afis.jpg" className={inputStil} />
                {posterUrl.trim() && <div className="mt-4 rounded-xl bg-black/30 p-4"><p className="mb-3 text-sm text-purple-200">Önizleme</p><img src={posterUrl} alt="Afiş önizlemesi" className="mx-auto max-h-80 rounded-xl object-contain" onError={(e) => { e.currentTarget.style.display = "none"; setPosterMessage("Görsel yüklenemedi. Doğrudan görsel adresi kullan."); }} onLoad={(e) => { e.currentTarget.style.display = "block"; }} /></div>}
                <button type="button" onClick={posterUrlKaydet} disabled={savingPosterUrl || !posterUrl.trim() || !posterSeriesId} className={`${butonStil} mt-4 w-full`}>{savingPosterUrl ? "Kaydediliyor..." : "🌟 Afişi Kaydet"}</button>
                <div className="mt-6 border-t border-white/10 pt-5">
                  <h3 className="mb-3 font-bold">Bilgisayardan Afiş Yükle</h3>
                  <input type="file" accept="image/*" onChange={(e) => setPosterFile(e.target.files?.[0] || null)} className="w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-purple-600 file:px-3 file:py-2 file:font-bold file:text-white" />
                  <button type="button" onClick={uploadPoster} disabled={uploadingPoster || !posterFile || !posterSeriesId} className={`${butonStil} mt-3 w-full`}>{uploadingPoster ? "Yükleniyor..." : "⬆ Afişi Yükle"}</button>
                </div>
                {posterMessage && <p className="mt-4 rounded-xl bg-purple-500/10 p-3 text-sm text-purple-200">{posterMessage}</p>}
              </div>
            )}

            {activeTab === "ekle" && (
              <div className={`${kartStil} p-5 sm:p-7`}>
                <h2 className="mb-5 text-2xl font-black">➕ Yeni Bölüm Ekle</h2>
                <form onSubmit={bolumEkle} className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-bold">Dizi seç</label>
                    <select value={seriesId} onChange={async (e) => { const id = e.target.value; setSeriesId(id); setEditingId(""); await bolumleriGetir(id); }} required className={inputStil}>
                      {seriesList.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                    </select>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div><label className="mb-2 block text-sm font-bold">Sezon numarası</label><input type="number" min="1" value={seasonNumber} onChange={(e) => setSeasonNumber(e.target.value)} required className={inputStil} /></div>
                    <div><label className="mb-2 block text-sm font-bold">Bölüm numarası</label><select value={episodeNumber} onChange={(e) => setEpisodeNumber(e.target.value)} className={inputStil}>{Array.from({ length: eklemeMax + 1 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}. Bölüm</option>)}</select></div>
                  </div>
                  <div><label className="mb-2 block text-sm font-bold">Bölüm adı</label><input value={episodeTitle} onChange={(e) => setEpisodeTitle(e.target.value)} required className={inputStil} /></div>

                  <button
                    type="button"
                    onClick={googleBolumAra}
                    className="w-full rounded-xl border border-blue-400/20 bg-blue-500/10 px-4 py-3 font-bold text-blue-200 transition hover:bg-blue-500/20"
                  >
                    🔎 Google'da Bu Bölümü Ara
                  </button>

                  <div><label className="mb-2 block text-sm font-bold">Video platformu</label><select value={provider} onChange={(e) => setProvider(e.target.value)} className={inputStil}><option value="youtube">YouTube</option><option value="dailymotion">Dailymotion</option><option value="embed">Gömülü Video</option></select></div>
                  <div><label className="mb-2 block text-sm font-bold">{provider === "embed" ? "Gömülü video bağlantısı veya iframe kodu" : "Video bağlantısı"}</label><textarea value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} required rows={4} placeholder={provider === "embed" ? '<iframe src="https://site.com/embed/video"></iframe>' : "https://..."} className={inputStil} /></div>
                  <div><label className="mb-2 block text-sm font-bold">Harici izleme linki (isteğe bağlı)</label><input type="url" value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://ornek-site.com/bolum" className={inputStil} /></div>
                  <button className={`${butonStil} w-full`}>＋ Bölümü Kaydet</button>
                </form>
              </div>
            )}

            {activeTab === "bolumler" && (
              <div className={`${kartStil} p-5 sm:p-7`}>
                <h2 className="mb-5 text-2xl font-black">📺 Bölüm Yönetimi</h2>
                <label className="mb-2 block text-sm font-bold">Dizi seç</label>
                <select value={seriesId} onChange={async (e) => { setSeriesId(e.target.value); setEditingId(""); await bolumleriGetir(e.target.value); }} className={inputStil}>
                  {seriesList.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                </select>
                <p className="my-4 text-sm text-gray-400">{episodes.length} bölüm listeleniyor.</p>
                {episodes.length === 0 ? <p className="rounded-xl bg-black/20 p-4 text-gray-400">Bu diziye henüz bölüm eklenmemiş.</p> : (
                  <div className="space-y-3">
                    {episodes.map((b) => (
                      <div key={b.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-purple-300">{b.season_number}. Sezon · {b.episode_number}. Bölüm</p>
                            <p className="mt-1 text-sm text-gray-300">{b.title || "İsimsiz bölüm"}</p>
                            <p className="mt-1 text-xs text-gray-500">Platform: {b.provider}</p>
                          </div>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => duzenlemeyiBaslat(b)} className="rounded-lg bg-blue-500/10 px-3 py-2 text-sm font-bold text-blue-200">Düzenle</button>
                            <button type="button" onClick={() => bolumSil(b.id)} className="rounded-lg bg-red-500/10 px-3 py-2 text-sm font-bold text-red-200">Sil</button>
                          </div>
                        </div>
                        {editingId === b.id && (
                          <form onSubmit={bolumGuncelle} className="mt-5 space-y-3 rounded-xl border border-purple-400/20 bg-purple-950/20 p-4">
                            <h3 className="font-bold text-purple-200">Bölümü Düzenle</h3>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div><label className="mb-2 block text-sm">Sezon numarası</label><input type="number" min="1" value={editSeason} onChange={(e) => setEditSeason(e.target.value)} required className={inputStil} /></div>
                              <div><label className="mb-2 block text-sm">Bölüm numarası</label><select value={editNumber} onChange={(e) => setEditNumber(e.target.value)} className={inputStil}>{Array.from({ length: Math.max(duzenlemeMax, Number(editNumber)) + 1 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}. Bölüm</option>)}</select></div>
                            </div>
                            <div><label className="mb-2 block text-sm">Bölüm adı</label><input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required className={inputStil} /></div>
                            <div><label className="mb-2 block text-sm">Video platformu</label><select value={editProvider} onChange={(e) => setEditProvider(e.target.value)} className={inputStil}><option value="youtube">YouTube</option><option value="dailymotion">Dailymotion</option><option value="embed">Gömülü Video</option></select></div>
                            <div><label className="mb-2 block text-sm">Video bağlantısı veya iframe kodu</label><textarea value={editUrl} onChange={(e) => setEditUrl(e.target.value)} required rows={4} className={inputStil} /></div>
                            <div><label className="mb-2 block text-sm">Harici izleme linki</label><input type="url" value={editExternalUrl} onChange={(e) => setEditExternalUrl(e.target.value)} className={inputStil} /></div>
                            <div className="flex flex-wrap gap-2">
                              <button className="rounded-xl bg-emerald-600 px-4 py-3 font-bold">Değişiklikleri Kaydet</button>
                              <button type="button" onClick={() => setEditingId("")} className="rounded-xl bg-white/10 px-4 py-3 font-bold">İptal</button>
                            </div>
                          </form>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <footer className="py-8 text-center">
              <p className="text-xs font-bold tracking-[0.25em] text-purple-400">İZLENO PREMIUM ADMIN</p>
              <p className="mt-2 text-xs text-gray-600">Yönetim Merkezi</p>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}