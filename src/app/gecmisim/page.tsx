"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Bolum = {
  id: string;
  episode_number: number;
  title: string;
  series: {
    id: string;
    title: string;
    slug: string;
  } | null;
};

type Gecmis = {
  id: string;
  watched_at: string;
  episodes: Bolum | null;
};

export default function GecmisimPage() {
  const [gecmis, setGecmis] = useState<Gecmis[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [mesaj, setMesaj] = useState("");

  useEffect(() => {
    async function gecmisiGetir() {
      const { data: userData } = await supabase.auth.getUser();

      if (!userData.user) {
        setMesaj("Geçmişini görmek için giriş yapmalısın.");
        setYukleniyor(false);
        return;
      }

      const { data, error } = await supabase
        .from("watch_history")
        .select(`
          id,
          watched_at,
          episodes (
            id,
            episode_number,
            title,
            series (
              id,
              title,
              slug
            )
          )
        `)
        .eq("user_id", userData.user.id)
        .order("watched_at", { ascending: false });

      if (error) {
        setMesaj("Geçmiş yüklenemedi: " + error.message);
      } else {
        setGecmis((data || []) as unknown as Gecmis[]);
      }

      setYukleniyor(false);
    }

    gecmisiGetir();
  }, []);

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-[#181818] px-5 py-3 font-bold text-white transition hover:border-red-600 hover:bg-red-900"
        >
          ← Geri Dön
        </Link>

        <h1 className="mb-8 mt-8 text-3xl font-black">
          🕘 İzleme Geçmişim
        </h1>

        {yukleniyor ? (
          <p className="text-gray-400">Geçmişin yükleniyor...</p>
        ) : mesaj ? (
          <div className="rounded-xl bg-[#181818] p-5">
            <p>{mesaj}</p>
            <Link href="/giris" className="mt-4 inline-block text-red-400">
              Giriş Yap →
            </Link>
          </div>
        ) : gecmis.length === 0 ? (
          <p className="text-gray-400">
            Henüz izlediğin bir bölüm işaretlenmemiş.
          </p>
        ) : (
          <div className="space-y-4">
            {gecmis.map((kayit) => {
              const bolum = kayit.episodes;

              if (!bolum || !bolum.series) return null;

              return (
                <Link
                  key={kayit.id}
                  href={`/series/${bolum.series.slug}`}
                  className="block rounded-xl border border-gray-800 bg-[#181818] p-5 hover:border-red-500"
                >
                  <h2 className="font-bold text-red-400">
                    {bolum.series.title}
                  </h2>
                  <p className="mt-2">
                    {bolum.episode_number}. Bölüm – {bolum.title}
                  </p>
                  <p className="mt-2 text-sm text-gray-500">
                    {new Date(kayit.watched_at).toLocaleString("tr-TR")}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}