"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Post = {
  id: string;
  user_id: string;
  title: string;
  content: string;
  created_at: string;
  is_spoiler: boolean;
};

type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  is_spoiler: boolean;
};

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Like = {
  post_id: string;
  user_id: string;
};

export default function ToplulukPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [likes, setLikes] = useState<Like[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [userId, setUserId] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPostSpoiler, setIsPostSpoiler] = useState(false);
  const [newComments, setNewComments] = useState<Record<string, string>>({});
  const [commentSpoilers, setCommentSpoilers] = useState<Record<string, boolean>>({});
  const [revealedPosts, setRevealedPosts] = useState<Record<string, boolean>>({});
  const [revealedComments, setRevealedComments] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");

  async function verileriGetir() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();
    const currentUser = userData.user?.id || "";
    setUserId(currentUser);

    const { data: postData, error: postError } = await supabase
      .from("community_posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (postError) {
      setMessage("Konular yüklenemedi: " + postError.message);
      setLoading(false);
      return;
    }

    const { data: commentData, error: commentError } = await supabase
      .from("community_comments")
      .select("*")
      .order("created_at", { ascending: true });

    if (commentError) {
      setMessage("Yorumlar yüklenemedi: " + commentError.message);
      setLoading(false);
      return;
    }

    const allPosts = (postData || []) as Post[];
    const allComments = (commentData || []) as Comment[];

    const { data: likeData, error: likeError } = await supabase
      .from("community_likes")
      .select("post_id, user_id");

    if (likeError) {
      setMessage("Beğeniler yüklenemedi: " + likeError.message);
    }

    const uyeIdleri = Array.from(
      new Set([
        ...allPosts.map((p) => p.user_id),
        ...allComments.map((c) => c.user_id),
      ])
    );

    const profilHaritasi: Record<string, Profile> = {};

    if (uyeIdleri.length > 0) {
      const { data: profileData, error: profileError } = await supabase
        .from("community_profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", uyeIdleri);

      if (profileError) {
        setMessage("Profil bilgileri yüklenemedi: " + profileError.message);
      } else {
        (profileData || []).forEach((profil: Profile) => {
          profilHaritasi[profil.id] = profil;
        });
      }
    }

    setProfiles(profilHaritasi);
    setPosts(allPosts);
    setComments(allComments);
    setLikes(likeData || []);
    setLoading(false);
  }

  useEffect(() => {
    verileriGetir();
  }, []);

  function uyeBilgisi(id: string) {
    const profil = profiles[id];

    return {
      ad: profil?.display_name || "Üye",
      kullaniciAdi: profil?.username || "uye",
      avatar: profil?.avatar_url || "",
    };
  }

  function UyeKarti({ id }: { id: string }) {
    const uye = uyeBilgisi(id);

    return (
      <div className="flex items-center gap-3">
        {uye.avatar ? (
          <img
            src={uye.avatar}
            alt={uye.ad}
            className="w-11 h-11 rounded-full object-cover border-2 border-purple-500"
          />
        ) : (
          <div className="w-11 h-11 rounded-full bg-purple-700 flex items-center justify-center font-bold text-lg">
            {uye.ad.charAt(0).toUpperCase()}
          </div>
        )}

        <div>
          <p className="font-bold text-white">{uye.ad}</p>
          <p className="text-sm text-purple-400">@{uye.kullaniciAdi}</p>
        </div>
      </div>
    );
  }

  async function konuAc(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!userId) {
      setMessage("Konu açmak için giriş yapmalısın.");
      return;
    }

    if (!title.trim() || !content.trim()) {
      setMessage("Başlık ve konu içeriğini doldur.");
      return;
    }

    const { error } = await supabase
      .from("community_posts")
      .insert({
        user_id: userId,
        title: title.trim(),
        content: content.trim(),
        is_spoiler: isPostSpoiler,
      });

    if (error) {
      setMessage("Konu açılamadı: " + error.message);
      return;
    }

    setTitle("");
    setContent("");
    setIsPostSpoiler(false);
    setMessage("Konun başarıyla paylaşıldı!");
    await verileriGetir();
  }

  async function yorumYaz(postId: string) {
    const text = newComments[postId]?.trim();

    if (!userId) {
      setMessage("Yorum yapmak için giriş yapmalısın.");
      return;
    }

    if (!text) return;

    const { error } = await supabase
      .from("community_comments")
      .insert({
        post_id: postId,
        user_id: userId,
        content: text,
        is_spoiler: commentSpoilers[postId] || false,
      });

    if (error) {
      setMessage("Yorum gönderilemedi: " + error.message);
      return;
    }

    setNewComments((prev) => ({ ...prev, [postId]: "" }));
    setCommentSpoilers((prev) => ({ ...prev, [postId]: false }));

    setMessage("Yorumun gönderildi!");
    await verileriGetir();
  }

  async function begeni(postId: string) {
    if (!userId) {
      setMessage("Beğenmek için giriş yapmalısın.");
      return;
    }

    if (busy === postId) return;

    setBusy(postId);
    setMessage("");

    const mevcut = likes.some(
      (like) => like.post_id === postId && like.user_id === userId
    );

    if (mevcut) {
      const { error } = await supabase
        .from("community_likes")
        .delete()
        .eq("post_id", postId)
        .eq("user_id", userId);

      if (error) setMessage("Beğeni kaldırılamadı: " + error.message);
    } else {
      const { error } = await supabase
        .from("community_likes")
        .insert({ post_id: postId, user_id: userId });

      if (error) setMessage("Beğeni eklenemedi: " + error.message);
    }

    setBusy("");
    await verileriGetir();
  }

  async function konuSil(postId: string) {
    if (!userId) return;

    const onay = window.confirm(
      "Bu konuyu ve bütün yorumlarını silmek istiyor musun?"
    );

    if (!onay) return;

    setBusy(postId);

    const { error } = await supabase
      .from("community_posts")
      .delete()
      .eq("id", postId)
      .eq("user_id", userId);

    if (error) {
      setMessage("Konu silinemedi: " + error.message);
    } else {
      setMessage("Konu silindi!");
    }

    setBusy("");
    await verileriGetir();
  }

  return (
    <main className="min-h-screen bg-[#090711] text-white px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <Link href="/" className="text-purple-400 hover:text-purple-300">
          ← Ana sayfa
        </Link>

        <div className="text-center my-8">
          <h1 className="text-4xl font-black text-purple-400">
            İZLENO TOPLULUK
          </h1>
          <p className="text-gray-400 mt-2">
            Dizileri konuş, fikirlerini paylaş!
          </p>
        </div>

        {message && (
          <div className="bg-purple-900/40 border border-purple-500/30 rounded-xl p-3 mb-5">
            {message}
          </div>
        )}

        <form
          onSubmit={konuAc}
          className="bg-[#171323] border border-purple-900 rounded-2xl p-5 mb-8"
        >
          <h2 className="text-xl font-bold mb-4">Yeni konu aç</h2>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Konu başlığı..."
            maxLength={120}
            className="w-full bg-[#0d0a16] border border-gray-700 rounded-xl p-3 mb-3 outline-none focus:border-purple-500"
          />

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Düşüncelerini yaz..."
            rows={4}
            maxLength={3000}
            className="w-full bg-[#0d0a16] border border-gray-700 rounded-xl p-3 mb-3 outline-none focus:border-purple-500"
          />

          <label className="flex items-center gap-2 text-sm text-yellow-300 mb-4 cursor-pointer">
            <input
              type="checkbox"
              checked={isPostSpoiler}
              onChange={(e) => setIsPostSpoiler(e.target.checked)}
              className="w-4 h-4 accent-purple-600"
            />
            ⚠️ Bu konu spoiler içeriyor
          </label>

          <button
            type="submit"
            className="bg-purple-600 hover:bg-purple-700 px-6 py-3 rounded-xl font-bold"
          >
            Konuyu paylaş
          </button>
        </form>

        <h2 className="text-2xl font-bold mb-5">Topluluk konuları</h2>

        {loading ? (
          <p className="text-gray-400">Yükleniyor...</p>
        ) : posts.length === 0 ? (
          <div className="bg-[#171323] rounded-xl p-8 text-center text-gray-400">
            Henüz konu açılmamış. İlk konuyu sen aç!
          </div>
        ) : (
          <div className="space-y-5">
            {posts.map((post) => {
              const postComments = comments.filter(
                (comment) => comment.post_id === post.id
              );

              const postLikes = likes.filter(
                (like) => like.post_id === post.id
              ).length;

              const begenildi = likes.some(
                (like) => like.post_id === post.id && like.user_id === userId
              );

              return (
                <article
                  key={post.id}
                  className="bg-[#171323] border border-gray-800 rounded-2xl p-5"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-purple-300">
                        {post.title}
                      </h3>
                      <div className="mt-3">
                        <UyeKarti id={post.user_id} />
                      </div>
                    </div>

                    {post.user_id === userId && (
                      <button
                        onClick={() => konuSil(post.id)}
                        disabled={busy === post.id}
                        className="text-red-400 hover:text-red-300 text-sm disabled:opacity-50"
                      >
                        🗑️ Sil
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-gray-500 mt-3">
                    {new Date(post.created_at).toLocaleString("tr-TR")}
                  </p>

                  {post.is_spoiler && !revealedPosts[post.id] ? (
                    <div className="my-4 bg-yellow-900/20 border border-yellow-600/40 rounded-xl p-5 text-center">
                      <p className="text-yellow-300 font-bold mb-2">
                        ⚠️ Spoiler içeriyor!
                      </p>
                      <p className="text-gray-400 text-sm mb-3">
                        Bu konu dizi hakkında önemli bilgiler içerebilir.
                      </p>
                      <button
                        onClick={() =>
                          setRevealedPosts((prev) => ({
                            ...prev,
                            [post.id]: true,
                          }))
                        }
                        className="bg-yellow-600 hover:bg-yellow-700 px-5 py-2 rounded-lg font-bold"
                      >
                        Spoileri göster
                      </button>
                    </div>
                  ) : (
                    <p className="text-gray-200 whitespace-pre-wrap my-4">
                      {post.content}
                    </p>
                  )}

                  <button
                    onClick={() => begeni(post.id)}
                    disabled={busy === post.id}
                    className={`rounded-xl px-4 py-2 font-bold transition ${
                      begenildi
                        ? "bg-pink-600 text-white"
                        : "bg-[#292137] text-gray-300 hover:bg-pink-900/50"
                    }`}
                  >
                    {begenildi ? "❤️ Beğendin" : "🤍 Beğen"}
                    <span className="ml-2">{postLikes}</span>
                  </button>

                  <div className="border-t border-gray-700 pt-4 mt-5">
                    <h4 className="font-bold mb-3">
                      Yorumlar ({postComments.length})
                    </h4>

                    {postComments.map((comment) => (
                      <div
                        key={comment.id}
                        className="bg-[#0d0a16] rounded-xl p-3 mb-2"
                      >
                        <UyeKarti id={comment.user_id} />

                        {comment.is_spoiler && !revealedComments[comment.id] ? (
                          <div className="mt-3 bg-yellow-900/20 border border-yellow-600/40 rounded-xl p-4 text-center">
                            <p className="text-yellow-300 font-bold mb-2">
                              ⚠️ Spoiler içeren yorum
                            </p>
                            <button
                              onClick={() =>
                                setRevealedComments((prev) => ({
                                  ...prev,
                                  [comment.id]: true,
                                }))
                              }
                              className="bg-yellow-600 hover:bg-yellow-700 px-4 py-2 rounded-lg font-bold text-sm"
                            >
                              Spoileri göster
                            </button>
                          </div>
                        ) : (
                          <p className="text-gray-200 whitespace-pre-wrap mt-3">
                            {comment.content}
                          </p>
                        )}

                        <p className="text-xs text-gray-500 mt-2">
                          {new Date(comment.created_at).toLocaleString("tr-TR")}
                        </p>
                      </div>
                    ))}

                    <div className="flex flex-col gap-2 mt-4">
                      <input
                        value={newComments[post.id] || ""}
                        onChange={(e) =>
                          setNewComments((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="Yorumunu yaz..."
                        maxLength={1000}
                        className="w-full bg-[#0d0a16] border border-gray-700 rounded-xl p-3 outline-none focus:border-purple-500"
                      />

                      <label className="flex items-center gap-2 text-sm text-yellow-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={commentSpoilers[post.id] || false}
                          onChange={(e) =>
                            setCommentSpoilers((prev) => ({
                              ...prev,
                              [post.id]: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 accent-purple-600"
                        />
                        ⚠️ Yorumum spoiler içeriyor
                      </label>

                      <button
                        type="button"
                        onClick={() => yorumYaz(post.id)}
                        className="bg-purple-600 hover:bg-purple-700 rounded-xl px-5 py-3 font-bold self-start"
                      >
                        Gönder
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}