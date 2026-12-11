"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const seviyeler = [
  { seviye: 1, xp: 0, unvan: "Çaylak" },
  { seviye: 2, xp: 100, unvan: "İzleyici" },
  { seviye: 3, xp: 250, unvan: "Dizi Meraklısı" },
  { seviye: 4, xp: 500, unvan: "Dizi Avcısı" },
  { seviye: 5, xp: 1000, unvan: "Dizi Tutkunu" },
  { seviye: 6, xp: 1500, unvan: "Usta İzleyici" },
  { seviye: 7, xp: 2500, unvan: "Efsane" },
  { seviye: 8, xp: 4000, unvan: "Dizi Kralı" },
  { seviye: 9, xp: 6000, unvan: "Efsanelerin Efsanesi" },
  { seviye: 10, xp: 10000, unvan: "İZLENO Efsanesi" },
];

const temalar = [
  { id: "purple", ad: "Mor", renk: "#7c3aed", arka: "#160d29" },
  { id: "red", ad: "Kırmızı", renk: "#dc2626", arka: "#290d0d" },
  { id: "blue", ad: "Mavi", renk: "#2563eb", arka: "#0c172b" },
  { id: "green", ad: "Yeşil", renk: "#16a34a", arka: "#0b2418" },
];

const cerceveler = [
  { id: "none", ad: "Yok", className: "border-gray-600" },
  { id: "gold", ad: "Altın", className: "border-yellow-400 shadow-lg shadow-yellow-500/30" },
  { id: "purple", ad: "Mor", className: "border-purple-500 shadow-lg shadow-purple-500/30" },
  { id: "neon", ad: "Neon", className: "border-cyan-400 shadow-lg shadow-cyan-400/40" },
];

function seviyeBul(xp: number) {
  return [...seviyeler].reverse().find((s) => xp >= s.xp) || seviyeler[0];
}

export default function ProfilPage() {
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [xp, setXp] = useState(0);
  const [username, setUsername] = useState("");
  const [yeniUsername, setYeniUsername] = useState("");
  const [tema, setTema] = useState("purple");
  const [cerceve, setCerceve] = useState("none");

  const [usernameKaydediliyor, setUsernameKaydediliyor] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [fotografYukleniyor, setFotografYukleniyor] = useState(false);
  const [kapakYukleniyor, setKapakYukleniyor] = useState(false);
  const [ayarKaydediliyor, setAyarKaydediliyor] = useState(false);
  const [message, setMessage] = useState("");
  const [siliniyor, setSiliniyor] = useState(false);
  const [kutlamaSeviye, setKutlamaSeviye] = useState<number | null>(null);

  const router = useRouter();

  const aktifTema = temalar.find((t) => t.id === tema) || temalar[0];
  const aktifCerceve =
    cerceveler.find((c) => c.id === cerceve) || cerceveler[0];

  useEffect(() => {
    async function profiliGetir() {
      const { data } = await supabase.auth.getUser();

      if (data.user) {
        setEmail(data.user.email || "");

        const { data: profil, error } = await supabase
          .from("profiles")
          .select("xp, username, avatar_url, cover_url, profile_theme, avatar_frame")
          .eq("id", data.user.id)
          .single();

        if (profil && !error) {
          const yeniXp = profil.xp || 0;

          setXp(yeniXp);
          setUsername(profil.username || "");
          setYeniUsername(profil.username || "");
          setAvatarUrl(
            profil.avatar_url || data.user.user_metadata?.avatar_url || ""
          );
          setCoverUrl(profil.cover_url || "");

          const kayitliTema = temalar.some(
            (t) => t.id === profil.profile_theme
          )
            ? profil.profile_theme
            : "purple";

          const kayitliCerceve = cerceveler.some(
            (c) => c.id === profil.avatar_frame
          )
            ? profil.avatar_frame
            : "none";

          setTema(kayitliTema);
          setCerceve(kayitliCerceve);

          const mevcut = seviyeBul(yeniXp);
          const anahtar = `umutwlr-seviye-${data.user.id}`;
          const oncekiSeviye = localStorage.getItem(anahtar);

          if (oncekiSeviye !== null) {
            const eskiSeviye = Number(oncekiSeviye);

            if (mevcut.seviye > eskiSeviye) {
              setKutlamaSeviye(mevcut.seviye);
            }
          }

          localStorage.setItem(anahtar, String(mevcut.seviye));
        }
      }

      setYukleniyor(false);
    }

    profiliGetir();
  }, []);

  const mevcutSeviye = seviyeBul(xp);

  const sonrakiSeviye = seviyeler.find(
    (s) => s.seviye === mevcutSeviye.seviye + 1
  );

  const ilerleme = sonrakiSeviye
    ? Math.min(
        100,
        ((xp - mevcutSeviye.xp) /
          (sonrakiSeviye.xp - mevcutSeviye.xp)) *
          100
      )
    : 100;

  async function usernameKaydet() {
    const temizUsername = yeniUsername.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(temizUsername)) {
      setMessage(
        "Kullanıcı adı 3-20 karakter olmalı. Sadece İngilizce harf, rakam ve _ kullanabilirsin."
      );
      return;
    }

    if (temizUsername === username) {
      setMessage("Kullanıcı adın zaten bu.");
      return;
    }

    setUsernameKaydediliyor(true);
    setMessage("");

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setMessage("Önce giriş yapmalısın.");
      setUsernameKaydediliyor(false);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ username: temizUsername })
      .eq("id", userData.user.id);

    if (error) {
      if (error.code === "23505") {
        setMessage("Bu kullanıcı adı başka biri tarafından kullanılıyor.");
      } else {
        setMessage("Kullanıcı adı kaydedilemedi: " + error.message);
      }
    } else {
      setUsername(temizUsername);
      setYeniUsername(temizUsername);
      setMessage("Kullanıcı adın başarıyla kaydedildi! 🎉");
    }

    setUsernameKaydediliyor(false);
  }

  async function fotografYukle(
    e: ChangeEvent<HTMLInputElement>,
    tur: "avatar" | "cover"
  ) {
    const dosya = e.target.files?.[0];
    if (!dosya) return;

    if (!dosya.type.startsWith("image/")) {
      setMessage("Lütfen bir resim dosyası seç.");
      return;
    }

    if (dosya.size > 5 * 1024 * 1024) {
      setMessage("Fotoğraf en fazla 5 MB olabilir.");
      return;
    }

    if (tur === "avatar") {
      setFotografYukleniyor(true);
    } else {
      setKapakYukleniyor(true);
    }

    setMessage("");

    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;

    if (!user) {
      setMessage("Önce giriş yapmalısın.");
      setFotografYukleniyor(false);
      setKapakYukleniyor(false);
      return;
    }

    const uzanti = dosya.name.split(".").pop()?.toLowerCase() || "jpg";
    const dosyaAdi =
      tur === "avatar"
        ? `${user.id}.${uzanti}`
        : `${user.id}-kapak.${uzanti}`;

    const dosyaYolu = `profil-fotograflari/${dosyaAdi}`;

    const { error: yuklemeHatasi } = await supabase.storage
      .from("dizi-afisleri")
      .upload(dosyaYolu, dosya, {
        upsert: true,
        contentType: dosya.type,
      });

    if (yuklemeHatasi) {
      setMessage("Fotoğraf yüklenemedi: " + yuklemeHatasi.message);
      setFotografYukleniyor(false);
      setKapakYukleniyor(false);
      e.target.value = "";
      return;
    }

    const { data: urlData } = supabase.storage
      .from("dizi-afisleri")
      .getPublicUrl(dosyaYolu);

    const yeniUrl = `${urlData.publicUrl}?t=${Date.now()}`;

    if (tur === "avatar") {
      const { error: profilHatasi } = await supabase
        .from("profiles")
        .update({ avatar_url: yeniUrl })
        .eq("id", user.id);

      if (profilHatasi) {
        setMessage("Profil fotoğrafı kaydedilemedi: " + profilHatasi.message);
      } else {
        const { error: authHatasi } = await supabase.auth.updateUser({
          data: { avatar_url: yeniUrl },
        });

        setAvatarUrl(yeniUrl);

        if (authHatasi) {
          setMessage("Fotoğraf yüklendi ancak hesap bilgisi güncellenemedi.");
        } else {
          setMessage("Profil fotoğrafın güncellendi! 🎉");
        }
      }
    } else {
      const { error: profilHatasi } = await supabase
        .from("profiles")
        .update({ cover_url: yeniUrl })
        .eq("id", user.id);

      if (profilHatasi) {
        setMessage("Kapak fotoğrafı kaydedilemedi: " + profilHatasi.message);
      } else {
        setCoverUrl(yeniUrl);
        setMessage("Profil kapak fotoğrafın güncellendi! 🎉");
      }
    }

    setFotografYukleniyor(false);
    setKapakYukleniyor(false);
    e.target.value = "";
  }

  async function gorunumKaydet(yeniTema: string, yeniCerceve: string) {
    // Önce ekranda değiştir.
    setTema(yeniTema);
    setCerceve(yeniCerceve);
    setMessage("");
    setAyarKaydediliyor(true);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setMessage("Oturum bulunamadı. Tekrar giriş yapmalısın.");
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          profile_theme: yeniTema,
          avatar_frame: yeniCerceve,
        })
        .eq("id", userData.user.id);

      if (error) {
        setMessage("Görünüm kaydedilemedi: " + error.message);
      } else {
        setMessage("Profil görünümün kaydedildi! ✨");
      }
    } catch {
      setMessage("Bağlantı hatası oluştu. Tekrar deneyebilirsin.");
    } finally {
      setAyarKaydediliyor(false);
    }
  }

  async function cikisYap() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage("Çıkış yapılamadı: " + error.message);
      return;
    }

    router.push("/giris");
  }

  async function hesapSil() {
    const onay = window.confirm(
      "Hesabını kalıcı olarak silmek istediğine emin misin? Bu işlem geri alınamaz."
    );

    if (!onay) return;

    setSiliniyor(true);
    setMessage("");

    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;

    if (!token) {
      setMessage("Oturum bulunamadı. Tekrar giriş yapmalısın.");
      setSiliniyor(false);
      return;
    }

    try {
      const response = await fetch("/api/delete-account", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = await response.json();

      if (!response.ok) {
        setMessage(result.error || "Hesap silinemedi.");
        setSiliniyor(false);
        return;
      }

      await supabase.auth.signOut({ scope: "local" });
      router.replace("/kayit");
    } catch {
      setMessage("Bağlantı hatası oluştu.");
      setSiliniyor(false);
    }
  }

  if (yukleniyor) {
    return (
      <main className="min-h-screen bg-[#090909] p-6 text-white">
        Profil yükleniyor...
      </main>
    );
  }

  return (
    <main
      className="min-h-screen p-4 text-white sm:p-6 transition-colors duration-300"
      style={{ backgroundColor: aktifTema.arka }}
    >
      {kutlamaSeviye !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-5">
          <div className="w-full max-w-sm rounded-3xl border-2 border-yellow-400 bg-black p-8 text-center shadow-2xl">
            <div className="mb-4 text-6xl">🎊🏆🎉</div>
            <h2 className="mb-3 text-3xl font-black text-yellow-400">
              SEVİYE ATLADIN!
            </h2>
            <p className="mb-2 text-gray-300">Yeni seviyen:</p>
            <p className="mb-3 text-6xl font-black text-purple-400">
              {kutlamaSeviye}
            </p>
            <p className="mb-6 text-xl font-bold">
              {seviyeBul(xp).unvan}
            </p>
            <button
              onClick={() => setKutlamaSeviye(null)}
              className="w-full rounded-xl bg-purple-600 p-4 font-black text-white"
            >
              HARİKA! DEVAM ET 🎉
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-2xl">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-[#181818] px-5 py-3 font-bold text-white transition hover:border-purple-500"
        >
          ← Geri Dön
        </Link>

        <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#181818] shadow-2xl">
          <div
            className="relative flex h-40 items-end bg-gradient-to-r from-purple-950 to-black bg-cover bg-center p-5 sm:h-52"
            style={
              coverUrl
                ? { backgroundImage: `url("${coverUrl}")` }
                : undefined
            }
          >
            <div className="absolute inset-0 bg-black/45" />
            <div className="relative z-10">
              <h1 className="text-3xl font-black tracking-wider sm:text-4xl">
                İZLENO
              </h1>
              <p className="text-sm text-gray-200">Kişisel profilin</p>
            </div>
          </div>

          <div className="p-5 sm:p-7">
            {email ? (
              <>
                <h2 className="mb-6 text-2xl font-black">Profilim</h2>

                <div className="mb-7 flex flex-col items-center">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Profil fotoğrafı"
                      className={`h-32 w-32 rounded-full border-4 object-cover ${aktifCerceve.className}`}
                    />
                  ) : (
                    <div
                      className={`flex h-32 w-32 items-center justify-center rounded-full border-4 bg-black text-5xl ${aktifCerceve.className}`}
                    >
                      👤
                    </div>
                  )}

                  <p className="mt-3 text-lg font-black">
                    {username ? `@${username}` : "İZLENO Üyesi"}
                  </p>

                  <label
                    className="mt-4 cursor-pointer rounded-lg px-6 py-3 text-center font-bold text-white transition hover:opacity-80"
                    style={{ backgroundColor: aktifTema.renk }}
                  >
                    {fotografYukleniyor
                      ? "Fotoğraf yükleniyor..."
                      : "📷 Profil Fotoğrafı Seç"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => fotografYukle(e, "avatar")}
                      disabled={fotografYukleniyor}
                      className="hidden"
                    />
                  </label>
                  <p className="mt-2 text-xs text-gray-400">
                    JPG, PNG veya WEBP · En fazla 5 MB
                  </p>
                </div>

                <div className="mb-6 rounded-xl border border-white/10 bg-black p-5">
                  <h3 className="mb-4 font-bold" style={{ color: aktifTema.renk }}>
                    🖼️ Profil Kapak Fotoğrafı
                  </h3>

                  {coverUrl && (
                    <img
                      src={coverUrl}
                      alt="Profil kapak fotoğrafı"
                      className="mb-4 h-32 w-full rounded-xl object-cover"
                    />
                  )}

                  <label
                    className="block cursor-pointer rounded-lg p-3 text-center font-bold text-white transition hover:opacity-80"
                    style={{ backgroundColor: aktifTema.renk }}
                  >
                    {kapakYukleniyor
                      ? "Kapak yükleniyor..."
                      : "🌄 Kapak Fotoğrafı Seç"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => fotografYukle(e, "cover")}
                      disabled={kapakYukleniyor}
                      className="hidden"
                    />
                  </label>
                  <p className="mt-2 text-xs text-gray-400">
                    En fazla 5 MB. Kapak fotoğrafın profilinin üstünde görünür.
                  </p>
                </div>

                <div className="mb-6 rounded-xl border border-white/10 bg-black p-5">
                  <h3 className="mb-4 font-bold" style={{ color: aktifTema.renk }}>
                    🎨 Profil Teması
                  </h3>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {temalar.map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => gorunumKaydet(t.id, cerceve)}
                        className={`rounded-xl border-2 p-3 text-center font-bold transition ${
                          tema === t.id
                            ? "border-white scale-105"
                            : "border-gray-700"
                        }`}
                        style={{ backgroundColor: t.arka }}
                      >
                        <span
                          className="mx-auto mb-2 block h-8 w-8 rounded-full"
                          style={{ backgroundColor: t.renk }}
                        />
                        {t.ad}
                        {tema === t.id && (
                          <span className="mt-1 block text-xs">✓ Seçili</span>
                        )}
                      </button>
                    ))}
                  </div>
                  {ayarKaydediliyor && (
                    <p className="mt-3 text-xs text-gray-400">
                      Görünüm kaydediliyor...
                    </p>
                  )}
                </div>

                <div className="mb-6 rounded-xl border border-white/10 bg-black p-5">
                  <h3 className="mb-4 font-bold" style={{ color: aktifTema.renk }}>
                    💎 Profil Fotoğrafı Çerçevesi
                  </h3>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {cerceveler.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => gorunumKaydet(tema, c.id)}
                        className={`rounded-xl border border-gray-700 p-3 text-center transition ${
                          cerceve === c.id
                            ? "bg-white/10 ring-2 ring-white"
                            : "bg-[#181818]"
                        }`}
                      >
                        <div
                          className={`mx-auto mb-2 h-12 w-12 rounded-full border-4 bg-gray-800 ${c.className}`}
                        />
                        <span className="text-sm font-bold">{c.ad}</span>
                        {cerceve === c.id && (
                          <span className="mt-1 block text-xs text-green-400">
                            ✓ Seçili
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-6 rounded-xl border border-white/10 bg-black p-5">
                  <h3 className="mb-3 font-bold" style={{ color: aktifTema.renk }}>
                    👤 Kullanıcı Adım
                  </h3>

                  {username && (
                    <p className="mb-3 text-lg font-black">@{username}</p>
                  )}

                  <input
                    type="text"
                    value={yeniUsername}
                    onChange={(e) => setYeniUsername(e.target.value)}
                    maxLength={20}
                    placeholder="Kullanıcı adını yaz..."
                    className="mb-3 w-full rounded-lg border border-gray-700 bg-[#181818] p-3 text-white outline-none focus:border-purple-500"
                  />

                  <p className="mb-3 text-xs text-gray-400">
                    3-20 karakter. İngilizce harf, rakam ve _ kullanabilirsin.
                  </p>

                  <button
                    onClick={usernameKaydet}
                    disabled={usernameKaydediliyor}
                    className="w-full rounded-lg p-3 font-bold text-white disabled:opacity-50"
                    style={{ backgroundColor: aktifTema.renk }}
                  >
                    {usernameKaydediliyor
                      ? "Kaydediliyor..."
                      : username
                        ? "Kullanıcı Adımı Değiştir"
                        : "Kullanıcı Adı Oluştur"}
                  </button>
                </div>

                <div className="mb-6 rounded-xl border border-white/10 bg-black p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-bold" style={{ color: aktifTema.renk }}>
                      🎮 Seviye Sistemi
                    </h3>
                    <span
                      className="rounded-full px-3 py-1 text-sm font-black text-white"
                      style={{ backgroundColor: aktifTema.renk }}
                    >
                      SEVİYE {mevcutSeviye.seviye}
                    </span>
                  </div>

                  <p className="mb-2 text-xl font-black">
                    {mevcutSeviye.unvan}
                  </p>
                  <p className="mb-3 text-sm text-gray-400">⭐ {xp} XP</p>

                  <div className="h-3 overflow-hidden rounded-full bg-gray-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${ilerleme}%`,
                        backgroundColor: aktifTema.renk,
                      }}
                    />
                  </div>

                  {sonrakiSeviye ? (
                    <p className="mt-3 text-xs text-gray-400">
                      Sonraki seviyeye {sonrakiSeviye.xp - xp} XP kaldı.
                    </p>
                  ) : (
                    <p className="mt-3 text-xs font-bold text-yellow-400">
                      🏆 Maksimum seviyeye ulaştın!
                    </p>
                  )}
                </div>

                <p className="mb-2 text-gray-400">E-posta adresin:</p>
                <p className="mb-6 rounded-lg bg-black p-3">{email}</p>

                <button
                  onClick={cikisYap}
                  className="w-full rounded-lg p-3 font-bold text-white"
                  style={{ backgroundColor: aktifTema.renk }}
                >
                  Güvenli Çıkış Yap
                </button>

                <div className="mt-8 border-t border-gray-700 pt-6">
                  <h3 className="mb-2 font-bold text-red-400">
                    Hesabımı Sil
                  </h3>
                  <p className="mb-4 text-sm text-gray-400">
                    Hesabın ve kişisel izleme kayıtların kalıcı olarak silinir.
                    Bu işlem geri alınamaz.
                  </p>
                  <button
                    onClick={hesapSil}
                    disabled={siliniyor}
                    className="w-full rounded-lg border border-red-600 p-3 font-bold text-red-400 hover:bg-red-950 disabled:opacity-50"
                  >
                    {siliniyor
                      ? "Hesap siliniyor..."
                      : "Hesabımı Kalıcı Olarak Sil"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mb-5 text-gray-300">
                  Profilini görmek için giriş yapmalısın.
                </p>
                <Link
                  href="/giris"
                  className="block rounded-lg p-3 text-center font-bold text-white"
                  style={{ backgroundColor: aktifTema.renk }}
                >
                  Giriş Yap
                </Link>
              </>
            )}

            {message && (
              <p className="mt-4 rounded-lg bg-black p-3 text-sm text-purple-300">
                {message}
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}