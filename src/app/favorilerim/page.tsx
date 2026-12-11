"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Favori = {
  id: string;
  series_id: string;
  series: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    poster_url: string | null;
  } | null;
};

export default function FavorilerimPage() {
  const [favoriler, setFavoriler] = useState<Favori[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [mesaj, setMesaj] = useState("");

  useEffect(() => {
    async function favorileriGetir() {
      const { data: userData } = await supabase.auth.getUser();

      if (!userData.user) {
        setMesaj("Favorilerini görmek için giriş yapmalısın.");
        setYukleniyor(false);
        return;
      }

      const { data, error } = await supabase
        .from("favorites")
        .select(`
          id,
          series_id,
          series (
            id,
            title,
            slug,
            description,
            poster_url
          )
        `)
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false });

      if (error) {
        setMesaj("Favoriler yüklenemedi: " + error.message);
      } else {
        setFavoriler((data || []) as unknown as Favori[]);
      }

      setYukleniyor(false);
    }

    favorileriGetir();
  }, []);

  async function favoridenCikar(favoriId: string) {
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("id", favoriId);

    if (error) {
      setMesaj("Favori kaldırılamadı: " + error.message);
      return;
    }

    setFavoriler((onceki) =>
      onceki.filter((favori) => favori.id !== favoriId)
    );
    setMesaj("Dizi favorilerinden kaldırıldı.");
  }

  return (
    <main className="min-h-screen bg-[#090909] p-6 text-white">
      <Link
        href="/"
        className="inline-block rounded-lg border border-gray-700 bg-[#181818] px-5 py-3 font-bold hover:border-red-600"
      >
        ← Ana Sayfa
      </Link>

      <h1 className="mb-8 mt-8 text-4xl font-black">❤️ Favorilerim</h1>

      {yukleniyor ? (
        <p>Favorilerin yükleniyor...</p>
      ) : mesaj && favoriler.length === 0 ? (
        <p className="text-gray-400">{mesaj}</p>
      ) : favoriler.length === 0 ? (
        <p className="text-gray-400">
          Henüz favorilerine dizi eklemedin.
        </p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {favoriler.map((favori) => {
            const dizi = favori.series;

            if (!dizi) return null;

            return (
              <article
                key={favori.id}
                className="overflow-hidden rounded-xl border border-gray-800 bg-[#181818]"
              >
                {dizi.poster_url ? (
                  <img
                    src={dizi.poster_url}
                    alt={dizi.title}
                    className="h-64 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-64 items-center justify-center bg-[#252525] text-gray-500">
                    Afiş Yok
                  </div>
                )}

                <div className="p-4">
                  <h2 className="text-xl font-bold">{dizi.title}</h2>

                  {dizi.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-gray-400">
                      {dizi.description}
                    </p>
                  )}

                  <Link
                    href={`/series/${dizi.slug}`}
                    className="mt-4 block rounded-lg bg-red-700 p-3 text-center font-bold hover:bg-red-600"
                  >
                    Diziyi İzle
                  </Link>

                  <button
                    onClick={() => favoridenCikar(favori.id)}
                    className="mt-2 w-full rounded-lg bg-gray-700 p-3 font-bold hover:bg-gray-600"
                  >
                    💔 Favorilerden Çıkar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {mesaj && favoriler.length > 0 && (
        <p className="mt-4 text-sm text-gray-300">{mesaj}</p>
      )}
    </main>
  );
}