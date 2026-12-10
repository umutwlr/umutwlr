"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Dizi = {
  id: string;
  title: string;
};

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [message, setMessage] = useState("");

  const [seriesList, setSeriesList] = useState<Dizi[]>([]);
  const [seriesId, setSeriesId] = useState("");
  const [episodeNumber, setEpisodeNumber] = useState("1");
  const [episodeTitle, setEpisodeTitle] = useState("1. Bölüm");
  const [provider, setProvider] = useState("youtube");
  const [videoUrl, setVideoUrl] = useState(
    "https://youtu.be/WEcmfGxsKyQ"
  );

  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterSeriesId, setPosterSeriesId] = useState("");
  const [posterMessage, setPosterMessage] = useState("");
  const [uploadingPoster, setUploadingPoster] = useState(false);

  async function girisYap(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("Giriş kontrol ediliyor...");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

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

    setSeriesId(tekTurkiye?.id || liste[0]?.id || "");
    setPosterSeriesId(liste[0]?.id || "");

    setIsAdmin(true);
    setMessage("Yönetici girişi başarılı!");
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
      episode_number: Number(episodeNumber),
      title: episodeTitle,
      provider,
      video_url: videoUrl,
      is_published: true,
    });

    if (error) {
      setMessage("Bölüm eklenemedi: " + error.message);
      return;
    }

    setMessage("Bölüm başarıyla kaydedildi!");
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

      const { data } = supabase.storage
        .from("dizi-afisleri")
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from("series")
        .update({ poster_url: data.publicUrl })
        .eq("id", posterSeriesId);

      if (updateError) throw updateError;

      setPosterMessage("Afiş başarıyla yüklendi!");
      setPosterFile(null);
    } catch (error) {
      setPosterMessage(
        error instanceof Error ? error.message : "Afiş yüklenemedi."
      );
    } finally {
      setUploadingPoster(false);
    }
  }

  async function cikisYap() {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setMessage("Çıkış yapıldı.");
  }

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-8 text-3xl font-black text-red-500">
          UMUTWLRDİZİ
        </h1>

        {!isAdmin ? (
          <form
            onSubmit={girisYap}
            className="space-y-4 rounded-2xl bg-[#181818] p-6"
          >
            <h2 className="text-2xl font-bold">Yönetici Girişi</h2>

            <input
              type="email"
              placeholder="E-posta"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg bg-black p-3"
            />

            <input
              type="password"
              placeholder="Şifre"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-lg bg-black p-3"
            />

            <button className="w-full rounded-lg bg-red-700 p-3 font-bold">
              Giriş Yap
            </button>
          </form>
        ) : (
          <section className="space-y-8 rounded-2xl bg-[#181818] p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Yönetim Paneli</h2>
              <button
                type="button"
                onClick={cikisYap}
                className="rounded-lg bg-gray-700 px-4 py-2"
              >
                Çıkış
              </button>
            </div>

            <div className="rounded-xl bg-[#101010] p-5">
              <h2 className="mb-4 text-xl font-bold">
                Dizi Afişi Yükle
              </h2>

              <select
                value={posterSeriesId}
                onChange={(e) => setPosterSeriesId(e.target.value)}
                className="mb-4 w-full rounded bg-black p-3"
              >
                <option value="">Dizi seç</option>
                {seriesList.map((dizi) => (
                  <option key={dizi.id} value={dizi.id}>
                    {dizi.title}
                  </option>
                ))}
              </select>

              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setPosterFile(e.target.files?.[0] || null)
                }
                className="mb-4 w-full"
              />

              <button
                type="button"
                onClick={uploadPoster}
                disabled={uploadingPoster}
                className="rounded bg-red-600 px-5 py-3 font-bold"
              >
                {uploadingPoster ? "Yükleniyor..." : "Afişi Yükle"}
              </button>

              <p className="mt-3 text-sm">{posterMessage}</p>
            </div>

            <form onSubmit={bolumEkle} className="space-y-4">
              <h2 className="text-xl font-bold">Bölüm Yönetimi</h2>

              <label className="block">Dizi seç</label>
              <select
                value={seriesId}
                onChange={(e) => setSeriesId(e.target.value)}
                required
                className="w-full rounded-lg bg-black p-3"
              >
                {seriesList.map((dizi) => (
                  <option key={dizi.id} value={dizi.id}>
                    {dizi.title}
                  </option>
                ))}
              </select>

              <label className="block">Bölüm numarası</label>
              <input
                type="number"
                min="1"
                value={episodeNumber}
                onChange={(e) => setEpisodeNumber(e.target.value)}
                required
                className="w-full rounded-lg bg-black p-3"
              />

              <label className="block">Bölüm adı</label>
              <input
                value={episodeTitle}
                onChange={(e) => setEpisodeTitle(e.target.value)}
                required
                className="w-full rounded-lg bg-black p-3"
              />

              <label className="block">Video platformu</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full rounded-lg bg-black p-3"
              >
                <option value="youtube">YouTube</option>
                <option value="dailymotion">Dailymotion</option>
              </select>

              <label className="block">Video bağlantısı</label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                required
                className="w-full rounded-lg bg-black p-3"
              />

              <button className="w-full rounded-lg bg-red-700 p-4 font-bold">
                Bölümü Kaydet
              </button>
            </form>
          </section>
        )}

        <p className="mt-5 text-sm text-gray-300">{message}</p>
      </div>
    </main>
  );
}