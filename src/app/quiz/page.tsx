"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Soru = {
  id: string;
  question: string;
  options: string[];
};

type CevapSonucu = {
  is_correct: boolean;
  correct_answer: string;
  explanation: string | null;
  xp_awarded: number;
  already_answered: boolean;
};

type Yarismaci = {
  user_id: string;
  username: string | null;
  display_name: string | null;
  total_xp: number;
  correct_count: number;
};

export default function QuizPage() {
  const [sorular, setSorular] = useState<Soru[]>([]);
  const [soruIndex, setSoruIndex] = useState(0);
  const [secim, setSecim] = useState("");
  const [sonuc, setSonuc] = useState<CevapSonucu | null>(null);
  const [dogruSayisi, setDogruSayisi] = useState(0);
  const [toplamXP, setToplamXP] = useState(0);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState("");
  const [liderler, setLiderler] = useState<Yarismaci[]>([]);

  useEffect(() => {
    sorulariGetir();
  }, []);

  async function sorulariGetir() {
    setYukleniyor(true);
    setHata("");

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setHata("Quiz'e katılmak için önce giriş yapmalısın.");
      setYukleniyor(false);
      return;
    }

    const [soruSonucu, liderSonucu] = await Promise.all([
      supabase.rpc("get_daily_quiz"),
      supabase.rpc("get_weekly_quiz_leaderboard"),
    ]);

    if (soruSonucu.error) {
      setHata("Sorular yüklenemedi: " + soruSonucu.error.message);
      setYukleniyor(false);
      return;
    }

    setSorular((soruSonucu.data || []) as Soru[]);

    if (liderSonucu.error) {
      console.error("Liderlik tablosu yüklenemedi:", liderSonucu.error);
    } else {
      setLiderler((liderSonucu.data || []) as Yarismaci[]);
    }

    setYukleniyor(false);
  }

  async function cevabiKontrolEt() {
    if (!secim || !sorular[soruIndex] || gonderiliyor) return;

    setGonderiliyor(true);
    setHata("");

    const { data, error } = await supabase.rpc("submit_quiz_answer", {
      p_question_id: sorular[soruIndex].id,
      p_selected_answer: secim,
    });

    if (error) {
      setHata("Cevap gönderilemedi: " + error.message);
      setGonderiliyor(false);
      return;
    }

    const cevap = Array.isArray(data) ? data[0] : data;

    if (!cevap) {
      setHata("Cevap sonucu alınamadı.");
      setGonderiliyor(false);
      return;
    }

    const yeniSonuc = cevap as CevapSonucu;
    setSonuc(yeniSonuc);

    if (yeniSonuc.is_correct && !yeniSonuc.already_answered) {
      setDogruSayisi((onceki) => onceki + 1);
      setToplamXP((onceki) => onceki + yeniSonuc.xp_awarded);

      const { data: yeniLiderler, error: liderHatasi } =
        await supabase.rpc("get_weekly_quiz_leaderboard");

      if (!liderHatasi) {
        setLiderler((yeniLiderler || []) as Yarismaci[]);
      }
    }

    setGonderiliyor(false);
  }

  function sonrakiSoru() {
    setSecim("");
    setSonuc(null);
    setSoruIndex((onceki) => onceki + 1);
  }

  const mevcutSoru = sorular[soruIndex];
  const tamamlandi = sorular.length > 0 && soruIndex >= sorular.length;

  if (yukleniyor) {
    return (
      <main className="min-h-screen bg-[#090611] flex items-center justify-center text-white">
        <p className="text-purple-300 animate-pulse">
          Quiz hazırlanıyor... 🍿
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090611] text-white px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/"
          className="text-purple-300 hover:text-purple-200 text-sm"
        >
          ← Ana sayfaya dön
        </Link>

        <div className="text-center mt-8 mb-8">
          <div className="text-5xl mb-3">🧠</div>
          <h1 className="text-4xl font-black text-purple-400">
            İZLENO QUIZ
          </h1>
          <p className="text-gray-400 mt-2">
            Türk dizileri bilgi yarışması
          </p>
          <div className="inline-block mt-4 bg-purple-950 border border-purple-700 rounded-full px-5 py-2 text-sm">
            🔥 Günlük Zor Seviye
          </div>
        </div>

        {hata && (
          <div className="bg-red-950/60 border border-red-700 rounded-xl p-4 mb-5 text-red-200">
            {hata}
          </div>
        )}

        {/* Haftalık liderlik tablosu */}
        <section className="mb-8 overflow-hidden rounded-2xl border border-yellow-500/30 bg-gradient-to-br from-[#21182b] to-[#10091d]">
          <div className="border-b border-yellow-500/20 px-5 py-5">
            <p className="text-xs font-bold tracking-widest text-yellow-400">
              SON 7 GÜN
            </p>
            <h2 className="mt-1 text-2xl font-black">
              🏆 Haftanın Şampiyonları
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              En çok quiz XP'si kazanan 20 yarışmacı
            </p>
          </div>

          {liderler.length === 0 ? (
            <p className="p-6 text-center text-gray-400">
              Henüz haftalık sıralamada yarışmacı yok. İlk sen ol! 🚀
            </p>
          ) : (
            <div className="divide-y divide-white/5">
              {liderler.map((lider, index) => (
                <div
                  key={lider.user_id}
                  className="flex items-center gap-3 px-5 py-4"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-black ${
                      index === 0
                        ? "bg-yellow-500/20 text-yellow-300"
                        : index === 1
                        ? "bg-gray-400/20 text-gray-200"
                        : index === 2
                        ? "bg-orange-700/20 text-orange-300"
                        : "bg-purple-900/40 text-purple-300"
                    }`}
                  >
                    {index === 0
                      ? "🥇"
                      : index === 1
                      ? "🥈"
                      : index === 2
                      ? "🥉"
                      : index + 1}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">
                      {lider.display_name ||
                        lider.username ||
                        "İZLENO Üyesi"}
                    </p>
                    <p className="text-xs text-gray-400">
                      {lider.correct_count} doğru cevap
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-black text-yellow-400">
                      {lider.total_xp} XP
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {sorular.length === 0 && !hata && (
          <div className="bg-[#171022] border border-purple-800 rounded-2xl p-8 text-center">
            <div className="text-5xl mb-4">🏆</div>
            <h2 className="text-2xl font-bold mb-3">
              Bugünkü sorular tamamlandı!
            </h2>
            <p className="text-gray-400">
              Yeni sorular eklendiğinde tekrar yarışabilirsin.
            </p>
          </div>
        )}

        {mevcutSoru && !tamamlandi && (
          <>
            <div className="flex justify-between items-center mb-3 text-sm">
              <span className="text-purple-300 font-bold">
                Soru {soruIndex + 1} / {sorular.length}
              </span>
              <span className="text-yellow-400 font-bold">
                ⭐ {toplamXP} XP kazandın
              </span>
            </div>

            <div className="w-full h-2 bg-gray-800 rounded-full mb-6 overflow-hidden">
              <div
                className="h-full bg-purple-500 transition-all"
                style={{
                  width: `${
                    ((soruIndex + (sonuc ? 1 : 0)) / sorular.length) * 100
                  }%`,
                }}
              />
            </div>

            <div className="bg-[#171022] border border-purple-800 rounded-2xl p-6 shadow-xl">
              <span className="text-xs text-purple-300 font-bold uppercase tracking-widest">
                Türk Dizileri
              </span>

              <h2 className="text-xl md:text-2xl font-bold mt-4 mb-7">
                {mevcutSoru.question}
              </h2>

              <div className="space-y-3">
                {mevcutSoru.options.map((secenek, index) => {
                  const harf = ["A", "B", "C", "D", "E"][index];
                  const secili = secim === secenek;

                  return (
                    <button
                      key={index}
                      disabled={!!sonuc}
                      onClick={() => setSecim(secenek)}
                      className={`w-full text-left p-4 rounded-xl border transition ${
                        sonuc && secenek === sonuc.correct_answer
                          ? "bg-green-900/50 border-green-500"
                          : sonuc && secili
                          ? "bg-red-900/50 border-red-500"
                          : secili
                          ? "bg-purple-800 border-purple-400"
                          : "bg-black/20 border-gray-700 hover:border-purple-500"
                      } ${sonuc ? "cursor-default" : "cursor-pointer"}`}
                    >
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-purple-950 text-purple-300 font-bold mr-3">
                        {harf}
                      </span>
                      {secenek}
                      {sonuc && secenek === sonuc.correct_answer && (
                        <span className="float-right text-green-400">✓</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {!sonuc ? (
                <button
                  onClick={cevabiKontrolEt}
                  disabled={!secim || gonderiliyor}
                  className="w-full mt-7 py-4 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 font-bold transition"
                >
                  {gonderiliyor ? "Kontrol ediliyor..." : "Cevabı Gönder"}
                </button>
              ) : (
                <div className="mt-6">
                  <div
                    className={`rounded-xl p-4 border ${
                      sonuc.is_correct
                        ? "bg-green-950/50 border-green-700"
                        : "bg-red-950/50 border-red-700"
                    }`}
                  >
                    <h3 className="font-bold text-lg mb-2">
                      {sonuc.already_answered
                        ? "Bu soruyu daha önce cevapladın."
                        : sonuc.is_correct
                        ? "🎉 Doğru cevap!"
                        : "❌ Yanlış cevap!"}
                    </h3>

                    <p className="text-sm text-gray-200">
                      Doğru cevap: {sonuc.correct_answer}
                    </p>

                    {sonuc.explanation && (
                      <p className="text-sm text-gray-300 mt-2">
                        {sonuc.explanation}
                      </p>
                    )}

                    {sonuc.xp_awarded > 0 && (
                      <p className="text-yellow-400 font-bold mt-3">
                        +{sonuc.xp_awarded} XP kazandın! ⭐
                      </p>
                    )}
                  </div>

                  <button
                    onClick={sonrakiSoru}
                    className="w-full mt-5 py-4 rounded-xl bg-purple-600 hover:bg-purple-500 font-bold"
                  >
                    {soruIndex === sorular.length - 1
                      ? "Sonuçları Gör 🏆"
                      : "Sonraki Soru →"}
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {tamamlandi && (
          <div className="bg-[#171022] border border-purple-700 rounded-2xl p-8 text-center mt-6">
            <div className="text-6xl mb-4">🏆</div>
            <h2 className="text-3xl font-black text-purple-300">
              Yarışma Tamamlandı!
            </h2>

            <div className="grid grid-cols-2 gap-4 mt-7">
              <div className="bg-black/30 rounded-xl p-5">
                <p className="text-gray-400 text-sm">Doğru cevap</p>
                <p className="text-3xl font-black text-green-400 mt-2">
                  {dogruSayisi}
                </p>
              </div>

              <div className="bg-black/30 rounded-xl p-5">
                <p className="text-gray-400 text-sm">Kazandığın XP</p>
                <p className="text-3xl font-black text-yellow-400 mt-2">
                  {toplamXP}
                </p>
              </div>
            </div>

            <p className="text-gray-400 mt-6">
              Bugünkü yarışmayı tamamladın. Yarın yeni sorularda görüşürüz!
            </p>

            <Link
              href="/"
              className="inline-block mt-7 bg-purple-600 hover:bg-purple-500 px-8 py-3 rounded-xl font-bold"
            >
              Ana Sayfaya Dön
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}