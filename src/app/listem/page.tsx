"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Dizi = {
  id: string;
  title: string;
  slug: string;
  poster_url: string | null;
};

export default function ListemPage() {
  const [diziler, setDiziler] = useState<Dizi[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function listemiGetir() {
      const { data: userData } = await supabase.auth.getUser();

      if (!userData.user) {
        setMessage("Listeni görmek için giriş yapmalısın.");
        setYukleniyor(false);
        return;
      }

      const { data, error } = await supabase
        .from("watchlist")
        .select("series:series(id, title, slug, poster_url)")
        .eq("user_id", userData.user.id);

      if (error) {
        setMessage("Liste yüklenemedi: " + error.message);
      } else {
        const liste: Dizi[] = [];

        for (const item of data || []) {
          const seriesData = item.series;

          if (Array.isArray(seriesData)) {
            liste.push(...(seriesData as Dizi[]));
          } else if (seriesData) {
            liste.push(seriesData as Dizi);
          }
        }

        setDiziler(liste);
      }

      setYukleniyor(false);
    }

    listemiGetir();
  }, []);

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-[#181818] px-5 py-3 font-bold text-white transition hover:border-red-600 hover:bg-red-900"
        >
          ← Geri Dön
        </Link>

        <h1 className="mb-8 mt-8 text-3xl font-black">
          ❤️ İzleme Listem
        </h1>

        {yukleniyor ? (
          <p className="text-gray-400">Listen yükleniyor...</p>
        ) : message ? (
          <div className="rounded-xl bg-[#181818] p-5">
            <p>{message}</p>
            <Link href="/giris" className="mt-4 inline-block text-red-400">
              Giriş Yap →
            </Link>
          </div>
        ) : diziler.length === 0 ? (
          <p className="text-gray-400">
            Henüz listene dizi eklemedin.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {diziler.map((dizi) => (
              <Link
                key={dizi.id}
                href={`/series/${dizi.slug}`}
                className="overflow-hidden rounded-xl border border-gray-800 bg-[#181818]"
              >
                {dizi.poster_url ? (
                  <img
                    src={dizi.poster_url}
                    alt={dizi.title}
                    className="aspect-[2/3] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[2/3] items-center justify-center p-4 text-center font-bold text-red-500">
                    {dizi.title}
                  </div>
                )}

                <h2 className="p-4 font-bold">{dizi.title}</h2>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}