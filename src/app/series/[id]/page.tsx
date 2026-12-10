"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Dizi = {
  id: string;
  title: string;
  description: string | null;
};

type Bolum = {
  id: string;
  episode_number: number;
  title: string | null;
  provider: string;
  video_url: string;
};

type Yorum = {
  id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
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
  const id = decodeURIComponent(String(params.id || ""));

  const [dizi, setDizi] = useState<Dizi | null>(null);
  const [bolumler, setBolumler] = useState<Bolum[]>([]);
  const [izlenenler, setIzlenenler] = useState<string[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [listedeMi, setListedeMi] = useState(false);
  const [listeMesaji, setListeMesaji] = useState("");
  const [izlemeMesaji, setIzlemeMesaji] = useState("");

  const [yorumlar, setYorumlar] = useState<Yorum[]>([]);
  const [puan, setPuan] = useState(5);
  const [yorum, setYorum] = useState("");
  const [yorumMesaji, setYorumMesaji] = useState("");
  const [yorumGonderiliyor, setYorumGonderiliyor] = useState(false);
  const [kullaniciId, setKullaniciId] = useState("");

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
        .select("id, episode_number, title, provider, video_url")
        .eq("series_id", diziData.id)
        .eq("is_published", true)
        .order("episode_number");

      if (bolumHatasi) {
        setHata("Bölümler yüklenemedi: " + bolumHatasi.message);
      } else {
        setBolumler(bolumData || []);
      }

      const { data: userData } = await supabase.auth.getUser();

      if (userData.user) {
        setKullaniciId(userData.user.id);

        const { data: kayit } = await supabase
          .from("watchlist")
          .select("id")
          .eq("series_id", diziData.id)
          .eq("user_id", userData.user.id)
          .maybeSingle();

        setListedeMi(!!kayit);

        const { data: gecmis } = await supabase
          .from("watch_history")
          .select("episode_id")
          .eq("user_id", userData.user.id);

        setIzlenenler((gecmis || []).map((item) => item.episode_id));
      }

      await yorumlariGetir(diziData.id);
      setYukleniyor(false);
    }

    if (id) verileriGetir();
  }, [id]);

  async function yorumlariGetir(diziId: string) {
    const { data, error } = await supabase
      .from("series_reviews")
      .select("id, user_id, rating, comment, created_at")
      .eq("series_id", diziId)
      .order("created_at", { ascending: false });

    if (error) {
      setYorumMesaji("Yorumlar yüklenemedi: " + error.message);
    } else {
      setYorumlar(data || []);

      const benimYorumum = (data || []).find(
        (item) => item.user_id === kullaniciId
      );

      if (benimYorumum) {
        setPuan(benimYorumum.rating);
        setYorum(benimYorumum.comment || "");
      }
    }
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

  async function izlendiIsaretle(bolumId: string) {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setIzlemeMesaji("İzleme geçmişi için önce giriş yapmalısın.");
      return;
    }

    if (izlenenler.includes(bolumId)) {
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
      setIzlemeMesaji("Bölüm geçmişten kaldırıldı.");
    } else {
      const { error } = await supabase.from("watch_history").insert({
        episode_id: bolumId,
        user_id: userData.user.id,
      });

      if (error) {
        setIzlemeMesaji("İşlem başarısız: " + error.message);
        return;
      }

      setIzlenenler((onceki) => [...onceki, bolumId]);
      setIzlemeMesaji("Bölüm izlendi olarak kaydedildi!");
    }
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
      setKullaniciId(userData.user.id);
      await yorumlariGetir(dizi.id);
    }

    setYorumGonderiliyor(false);
  }

  const ortalamaPuan =
    yorumlar.length > 0
      ? yorumlar.reduce((toplam, item) => toplam + item.rating, 0) /
        yorumlar.length
      : 0;

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <a href="/" className="text-red-500">
        ← Ana sayfa
      </a>

      {yukleniyor ? (
        <p className="mt-10">Dizi ve bölümler yükleniyor...</p>
      ) : hata ? (
        <p className="mt-10 text-red-400">{hata}</p>
      ) : (
        <>
          <h1 className="mt-8 text-4xl font-black">{dizi?.title}</h1>

          {dizi?.description && (
            <p className="mt-3 text-gray-400">{dizi.description}</p>
          )}

          <button
            onClick={listeyeEkle}
            className="mt-6 rounded-lg bg-red-700 px-6 py-3 font-bold hover:bg-red-600"
          >
            {listedeMi ? "❤️ Listemden Çıkar" : "🤍 Listeme Ekle"}
          </button>

          <p className="mt-3 text-sm text-gray-300">{listeMesaji}</p>
          <p className="mt-2 text-sm text-gray-300">{izlemeMesaji}</p>

          <h2 className="mb-6 mt-8 text-2xl font-bold">Bölümler</h2>

          {bolumler.length === 0 ? (
            <p className="text-gray-400">Henüz bölüm eklenmedi.</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {bolumler.map((bolum) => (
                <section
                  key={bolum.id}
                  className="rounded-xl border border-gray-800 bg-[#181818] p-5"
                >
                  <h3 className="mb-4 text-xl font-bold">
                    {bolum.title || `${bolum.episode_number}. Bölüm`}
                  </h3>

                  <iframe
                    src={videoAdresi(bolum.video_url, bolum.provider)}
                    title={bolum.title || "Dizi bölümü"}
                    className="aspect-video w-full rounded-lg"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />

                  <button
                    onClick={() => izlendiIsaretle(bolum.id)}
                    className="mt-4 w-full rounded-lg bg-gray-700 p-3 font-bold hover:bg-gray-600"
                  >
                    {izlenenler.includes(bolum.id)
                      ? "✓ İzledim · İşareti Kaldır"
                      : "✓ İzledim"}
                  </button>
                </section>
              ))}
            </div>
          )}

          <section className="mt-12 rounded-xl border border-gray-800 bg-[#181818] p-6">
            <h2 className="text-2xl font-black">⭐ Puanla ve Yorum Yap</h2>

            <p className="mt-3 text-gray-300">
              {yorumlar.length > 0
                ? `Ortalama puan: ${ortalamaPuan.toFixed(1)} / 5 (${yorumlar.length} yorum)`
                : "Bu diziye henüz puan verilmemiş."}
            </p>

            <div className="mt-5">
              <p className="mb-2 font-bold">Puanın</p>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((yildiz) => (
                  <button
                    key={yildiz}
                    type="button"
                    onClick={() => setPuan(yildiz)}
                    className={`text-3xl ${
                      yildiz <= puan ? "text-yellow-400" : "text-gray-600"
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={yorum}
              onChange={(e) => setYorum(e.target.value)}
              placeholder="Bu dizi hakkındaki düşüncelerini yaz..."
              maxLength={1000}
              className="mt-5 min-h-28 w-full rounded-lg border border-gray-700 bg-[#090909] p-4 text-white outline-none focus:border-red-500"
            />

            <button
              onClick={yorumGonder}
              disabled={yorumGonderiliyor}
              className="mt-4 rounded-lg bg-red-700 px-6 py-3 font-bold hover:bg-red-600 disabled:opacity-50"
            >
              {yorumGonderiliyor ? "Kaydediliyor..." : "Yorumumu Kaydet"}
            </button>

            <p className="mt-3 text-sm text-gray-300">{yorumMesaji}</p>

            <h3 className="mb-4 mt-8 text-xl font-bold">
              Kullanıcı Yorumları
            </h3>

            {yorumlar.length === 0 ? (
              <p className="text-gray-400">
                Henüz yorum yok. İlk yorumu sen yaz!
              </p>
            ) : (
              <div className="space-y-4">
                {yorumlar.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-lg border border-gray-700 bg-[#101010] p-4"
                  >
                    <p className="text-yellow-400">
                      {"★".repeat(item.rating)}
                      <span className="text-gray-600">
                        {"★".repeat(5 - item.rating)}
                      </span>
                    </p>
                    <p className="mt-2 whitespace-pre-wrap">
                      {item.comment || "Yorum yazılmamış."}
                    </p>
                    <p className="mt-3 text-xs text-gray-500">
                      {new Date(item.created_at).toLocaleDateString("tr-TR")}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export default function DiziSayfasi() {
  return (
    <Suspense fallback={<p className="p-6 text-white">Dizi yükleniyor...</p>}>
      <DiziSayfasiIcerik />
    </Suspense>
  );
}