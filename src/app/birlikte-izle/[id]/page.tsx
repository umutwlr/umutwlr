"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabase";

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

type Oda = {
  id: string;
  room_code: string;
  episode_id: string;
  host_user_id: string;
  playback_time: number;
  is_playing: boolean;
};

type Bolum = {
  id: string;
  title: string | null;
  episode_number: number;
  season_number: number;
  provider: string;
  video_url: string;
};

type Katilimci = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Mesaj = {
  id: string;
  room_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

type GorunenMesaj = Mesaj & {
  kullaniciAdi: string;
  avatar: string | null;
};

type SesSinyali = {
  id: string;
  room_id: string;
  from_user_id: string;
  to_user_id: string;
  signal: {
    type: "offer" | "answer" | "candidate";
    sdp?: RTCSessionDescriptionInit;
    candidate?: RTCIceCandidateInit;
  };
};

type SesDurumu = {
  mic: boolean;
  speaking: boolean;
  level: number;
};

function BirlikteIzleIcerik() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id || "");

  const [oda, setOda] = useState<Oda | null>(null);
  const [bolum, setBolum] = useState<Bolum | null>(null);
  const [kullaniciId, setKullaniciId] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [oynaticiHazir, setOynaticiHazir] = useState(false);
  const [durum, setDurum] = useState("Oda yükleniyor...");

  const [katilimcilar, setKatilimcilar] = useState<Katilimci[]>([]);
  const [mesajlar, setMesajlar] = useState<GorunenMesaj[]>([]);
  const [yeniMesaj, setYeniMesaj] = useState("");
  const [mesajGonderiliyor, setMesajGonderiliyor] = useState(false);

  const [mikrofonAcik, setMikrofonAcik] = useState(false);
  const [sesDurumu, setSesDurumu] = useState("Mikrofon kapalı");
  const [uzakSesler, setUzakSesler] = useState<
    { userId: string; stream: MediaStream }[]
  >([]);
  const [sesAktifUyeler, setSesAktifUyeler] = useState<string[]>([]);
  const [sesDurumlari, setSesDurumlari] = useState<
    Record<string, SesDurumu>
  >({});

  const playerRef = useRef<any>(null);
  const odaRef = useRef<Oda | null>(null);
  const kullaniciRef = useRef("");
  const sonGuncellemeRef = useRef(0);
  const mesajSonuRef = useRef<HTMLDivElement>(null);

  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(
    new Map()
  );
  const audioSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const bekleyenAdaylarRef = useRef<
    Map<string, RTCIceCandidateInit[]>
  >(new Map());
  const teklifBaslatilanRef = useRef<Set<string>>(new Set());
  const islenenSinyallerRef = useRef<Set<string>>(new Set());
  const mikrofonAkisiRef = useRef<MediaStream | null>(null);

  const sesPresenceRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const konusuyorRef = useRef(false);
  const sonSesYayinZamaniRef = useRef(0);
  const sonSesSeviyesiRef = useRef(0);

  useEffect(() => {
    odaRef.current = oda;
  }, [oda]);

  useEffect(() => {
    kullaniciRef.current = kullaniciId;
  }, [kullaniciId]);

  // Oda bilgilerini yükle
  useEffect(() => {
    let aktif = true;

    async function yukle() {
      setYukleniyor(true);
      setHata("");

      const { data: userData } = await supabase.auth.getUser();

      if (!userData.user) {
        router.push("/giris");
        return;
      }

      if (!aktif) return;

      setKullaniciId(userData.user.id);

      const { data: odaData, error: odaHatasi } = await supabase
        .from("watch_rooms")
        .select("*")
        .eq("id", id)
        .single();

      if (odaHatasi || !odaData) {
        setHata("Oda bulunamadı.");
        setYukleniyor(false);
        return;
      }

      const { data: uyeKaydi } = await supabase
        .from("watch_room_members")
        .select("room_id")
        .eq("room_id", id)
        .eq("user_id", userData.user.id)
        .maybeSingle();

      if (!uyeKaydi) {
        setHata("Bu odaya erişimin yok.");
        setYukleniyor(false);
        return;
      }

      const { data: bolumData, error: bolumHatasi } = await supabase
        .from("episodes")
        .select(
          "id, title, episode_number, season_number, provider, video_url"
        )
        .eq("id", odaData.episode_id)
        .single();

      if (bolumHatasi || !bolumData) {
        setHata("Bölüm bilgileri yüklenemedi.");
        setYukleniyor(false);
        return;
      }

      if (!aktif) return;

      setOda(odaData as Oda);
      setBolum(bolumData as Bolum);
      setYukleniyor(false);
      setDurum("Odaya bağlandın!");
    }

    if (id) yukle();

    return () => {
      aktif = false;
    };
  }, [id, router]);

  const videoId =
    bolum?.provider === "youtube"
      ? bolum.video_url.match(
          /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^?&/]+)/
        )?.[1]
      : null;

  // YouTube oynatıcısı
  useEffect(() => {
    if (!videoId) return;

    let iptal = false;

    function oynaticiyiBaslat() {
      if (iptal || !window.YT?.Player || playerRef.current) return;

      playerRef.current = new window.YT.Player("izlenoyoutube", {
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 1,
          enablejsapi: 1,
          origin: window.location.origin,
          rel: 0,
        },
        events: {
          onReady: () => {
            if (!iptal) setOynaticiHazir(true);
          },
          onStateChange: async (event: any) => {
            const aktifOda = odaRef.current;

            if (!aktifOda) return;
            if (aktifOda.host_user_id !== kullaniciRef.current) return;

            const simdi = Date.now();

            if (simdi - sonGuncellemeRef.current < 700) return;
            sonGuncellemeRef.current = simdi;

            const oynuyor = event.data === 1;
            const durdu = event.data === 2 || event.data === 0;

            if (!oynuyor && !durdu) return;

            const zaman = playerRef.current?.getCurrentTime?.() || 0;

            const { error } = await supabase.rpc("update_watch_room", {
              p_room_id: aktifOda.id,
              p_playback_time: zaman,
              p_is_playing: oynuyor,
            });

            if (error) setDurum("Senkronizasyon hatası: " + error.message);
          },
        },
      });
    }

    if (window.YT?.Player) {
      oynaticiyiBaslat();
    } else {
      let script = document.getElementById(
        "youtube-iframe-api"
      ) as HTMLScriptElement | null;

      if (!script) {
        script = document.createElement("script");
        script.id = "youtube-iframe-api";
        script.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(script);
      }

      const eskiCallback = window.onYouTubeIframeAPIReady;

      window.onYouTubeIframeAPIReady = () => {
        eskiCallback?.();
        oynaticiyiBaslat();
      };
    }

    return () => {
      iptal = true;
      playerRef.current?.destroy?.();
      playerRef.current = null;
      setOynaticiHazir(false);
    };
  }, [videoId]);

  // Video senkronizasyonu
  useEffect(() => {
    if (!oda?.id || !kullaniciId) return;

    const kanal = supabase
      .channel(`birlikte-izle-${oda.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "watch_rooms",
          filter: `id=eq.${oda.id}`,
        },
        (payload) => {
          const yeniOda = payload.new as Oda;
          setOda(yeniOda);

          if (
            yeniOda.host_user_id === kullaniciId ||
            !playerRef.current ||
            !oynaticiHazir
          ) {
            return;
          }

          const mevcutZaman =
            playerRef.current.getCurrentTime?.() || 0;

          if (Math.abs(mevcutZaman - yeniOda.playback_time) > 2) {
            playerRef.current.seekTo(yeniOda.playback_time, true);
          }

          if (yeniOda.is_playing) {
            playerRef.current.playVideo();
            setDurum("Oda sahibi videoyu oynatıyor.");
          } else {
            playerRef.current.pauseVideo();
            setDurum("Oda sahibi videoyu durdurdu.");
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(kanal);
    };
  }, [oda?.id, kullaniciId, oynaticiHazir]);

  // Oda sahibinin oynatma zamanını kaydet
  useEffect(() => {
    if (!oda || oda.host_user_id !== kullaniciId) return;

    const aralik = window.setInterval(async () => {
      if (!playerRef.current || !oynaticiHazir) return;

      const zaman = playerRef.current.getCurrentTime?.() || 0;
      const oynuyor = playerRef.current.getPlayerState?.() === 1;

      await supabase.rpc("update_watch_room", {
        p_room_id: oda.id,
        p_playback_time: zaman,
        p_is_playing: oynuyor,
      });
    }, 4000);

    return () => window.clearInterval(aralik);
  }, [oda?.id, oda?.host_user_id, kullaniciId, oynaticiHazir]);

  // Katılımcıları getir
  async function katilimcilariYukle() {
    if (!oda?.id) return;

    const { data: uyeler, error } = await supabase
      .from("watch_room_members")
      .select("user_id")
      .eq("room_id", oda.id);

    if (error || !uyeler) return;

    const ids = uyeler.map((uye) => uye.user_id);

    if (ids.length === 0) {
      setKatilimcilar([]);
      return;
    }

    const { data: profiller } = await supabase
      .from("community_profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", ids);

    const liste = ids.map((uyeId) => {
      const profil = profiller?.find((p) => p.id === uyeId);

      return {
        id: uyeId,
        username: profil?.username || null,
        display_name: profil?.display_name || null,
        avatar_url: profil?.avatar_url || null,
      };
    });

    setKatilimcilar(liste);
  }

  // Sohbet mesajlarını getir
  async function mesajlariYukle() {
    if (!oda?.id) return;

    const { data: veriler, error } = await supabase
      .from("watch_room_messages")
      .select("*")
      .eq("room_id", oda.id)
      .order("created_at", { ascending: true })
      .limit(100);

    if (error || !veriler) return;

    const kullaniciIds = [
      ...new Set(veriler.map((m) => m.user_id)),
    ];

    let profiller: any[] = [];

    if (kullaniciIds.length > 0) {
      const { data } = await supabase
        .from("community_profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", kullaniciIds);

      profiller = data || [];
    }

    const hazirMesajlar: GorunenMesaj[] = veriler.map((mesaj) => {
      const profil = profiller.find(
        (p) => p.id === mesaj.user_id
      );

      return {
        ...mesaj,
        kullaniciAdi:
          profil?.display_name ||
          profil?.username ||
          "İZLENO Üyesi",
        avatar: profil?.avatar_url || null,
      };
    });

    setMesajlar(hazirMesajlar);
  }

  // Katılımcı ve sohbet güncellemeleri
  useEffect(() => {
    if (!oda?.id || !kullaniciId) return;

    katilimcilariYukle();
    mesajlariYukle();

    const kanal = supabase
      .channel(`oda-sohbet-${oda.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "watch_room_messages",
          filter: `room_id=eq.${oda.id}`,
        },
        () => {
          mesajlariYukle();
        }
      )
      .subscribe();

    const aralik = window.setInterval(() => {
      katilimcilariYukle();
      mesajlariYukle();
    }, 5000);

    return () => {
      window.clearInterval(aralik);
      supabase.removeChannel(kanal);
    };
  }, [oda?.id, kullaniciId]);

  useEffect(() => {
    mesajSonuRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [mesajlar]);

  // Mesaj gönder
  async function mesajGonder(e: FormEvent) {
    e.preventDefault();

    const icerik = yeniMesaj.trim();

    if (!icerik || !oda || !kullaniciId || mesajGonderiliyor) return;

    setMesajGonderiliyor(true);

    const { error } = await supabase
      .from("watch_room_messages")
      .insert({
        room_id: oda.id,
        user_id: kullaniciId,
        content: icerik,
      });

    if (error) {
      alert("Mesaj gönderilemedi: " + error.message);
    } else {
      setYeniMesaj("");
      await mesajlariYukle();
    }

    setMesajGonderiliyor(false);
  }

  // Kendi mesajını sil
  async function mesajSil(mesajId: string) {
    if (!kullaniciId) return;

    const onay = window.confirm("Bu mesajı silmek istiyor musun?");
    if (!onay) return;

    const { error } = await supabase
      .from("watch_room_messages")
      .delete()
      .eq("id", mesajId)
      .eq("user_id", kullaniciId);

    if (error) {
      alert("Mesaj silinemedi: " + error.message);
      return;
    }

    setMesajlar((onceki) =>
      onceki.filter((mesaj) => mesaj.id !== mesajId)
    );
  }

  // Mikrofon ve ses seviyesini diğer kullanıcılara yayınla
  async function sesDurumunuYayinla(
    mic: boolean,
    speaking: boolean,
    level = 0
  ) {
    const kanal = sesPresenceRef.current;

    if (!kanal || !kullaniciId) return;

    try {
      await kanal.track({
        user_id: kullaniciId,
        mic,
        speaking,
        level: mic ? Math.max(0, Math.min(100, Math.round(level))) : 0,
      });
    } catch (error) {
      console.error("Ses durumu yayınlanamadı:", error);
    }
  }

  // Diğer katılımcıların mikrofon ve konuşma durumlarını takip et
  useEffect(() => {
    if (!oda?.id || !kullaniciId) return;

    const kanal = supabase.channel(
      `oda-ses-durumlari-${oda.id}`,
      {
        config: {
          presence: {
            key: kullaniciId,
          },
        },
      }
    );

    sesPresenceRef.current = kanal;

    kanal
      .on("presence", { event: "sync" }, () => {
        const presence = kanal.presenceState();
        const yeniDurumlar: Record<string, SesDurumu> = {};

        Object.values(presence).forEach((kayitlar: any) => {
          kayitlar.forEach((kayit: any) => {
            if (kayit.user_id) {
              yeniDurumlar[kayit.user_id] = {
                mic: Boolean(kayit.mic),
                speaking: Boolean(kayit.speaking),
                level: Number(kayit.level) || 0,
              };
            }
          });
        });

        setSesDurumlari(yeniDurumlar);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await kanal.track({
            user_id: kullaniciId,
            mic: Boolean(mikrofonAkisiRef.current),
            speaking: false,
            level: 0,
          });
        }
      });

    return () => {
      if (sesPresenceRef.current === kanal) {
        sesPresenceRef.current = null;
      }

      supabase.removeChannel(kanal);
      setSesDurumlari({});
    };
  }, [oda?.id, kullaniciId]);

  // Ses sinyali gönder
  async function sesSinyaliGonder(
    aliciId: string,
    sinyal: SesSinyali["signal"]
  ) {
    if (!oda || !kullaniciId) return;

    const { error } = await supabase
      .from("watch_room_voice_signals")
      .insert({
        room_id: oda.id,
        from_user_id: kullaniciId,
        to_user_id: aliciId,
        signal: sinyal,
      });

    if (error) {
      console.error("Ses sinyali gönderilemedi:", error.message);
    }
  }

  // Bir katılımcıyla WebRTC bağlantısı oluştur
  function sesBaglantisiKur(katilimciId: string) {
    const mevcut = peerConnectionsRef.current.get(katilimciId);
    if (mevcut) return mevcut;

    const pc = new RTCPeerConnection({
      iceServers: [
        {
          urls: "stun:stun.l.google.com:19302",
        },
      ],
    });

    peerConnectionsRef.current.set(katilimciId, pc);

    const transceiver = pc.addTransceiver("audio", {
      direction: "sendrecv",
    });

    audioSendersRef.current.set(katilimciId, transceiver.sender);

    const yerelSes = mikrofonAkisiRef.current?.getAudioTracks()[0];

    if (yerelSes) {
      transceiver.sender.replaceTrack(yerelSes).catch(console.error);
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sesSinyaliGonder(katilimciId, {
          type: "candidate",
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      const stream =
        event.streams[0] || new MediaStream([event.track]);

      setUzakSesler((onceki) => {
        const digerleri = onceki.filter(
          (item) => item.userId !== katilimciId
        );

        return [...digerleri, { userId: katilimciId, stream }];
      });

      event.track.onunmute = () => {
        setSesAktifUyeler((onceki) =>
          onceki.includes(katilimciId)
            ? onceki
            : [...onceki, katilimciId]
        );
      };

      event.track.onmute = () => {
        setSesAktifUyeler((onceki) =>
          onceki.filter((uye) => uye !== katilimciId)
        );
      };
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === "failed" ||
        pc.connectionState === "closed"
      ) {
        setUzakSesler((onceki) =>
          onceki.filter((item) => item.userId !== katilimciId)
        );

        setSesAktifUyeler((onceki) =>
          onceki.filter((uye) => uye !== katilimciId)
        );
      }
    };

    return pc;
  }

  // Bekleyen ICE adaylarını ekle
  async function bekleyenAdaylariEkle(
    katilimciId: string,
    pc: RTCPeerConnection
  ) {
    const adaylar =
      bekleyenAdaylarRef.current.get(katilimciId) || [];

    bekleyenAdaylarRef.current.delete(katilimciId);

    for (const aday of adaylar) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(aday));
      } catch (error) {
        console.error("ICE adayı eklenemedi:", error);
      }
    }
  }

  // Gelen ses sinyalini işle
  async function sesSinyaliniIsle(sinyalKaydi: SesSinyali) {
    if (
      sinyalKaydi.to_user_id !== kullaniciId ||
      sinyalKaydi.room_id !== oda?.id ||
      islenenSinyallerRef.current.has(sinyalKaydi.id)
    ) {
      return;
    }

    islenenSinyallerRef.current.add(sinyalKaydi.id);

    const gonderenId = sinyalKaydi.from_user_id;
    const sinyal = sinyalKaydi.signal;
    const pc = sesBaglantisiKur(gonderenId);

    try {
      if (sinyal.type === "offer" && sinyal.sdp) {
        await pc.setRemoteDescription(
          new RTCSessionDescription(sinyal.sdp)
        );

        await bekleyenAdaylariEkle(gonderenId, pc);

        const cevap = await pc.createAnswer();
        await pc.setLocalDescription(cevap);

        await sesSinyaliGonder(gonderenId, {
          type: "answer",
          sdp: pc.localDescription?.toJSON(),
        });
      }

      if (sinyal.type === "answer" && sinyal.sdp) {
        await pc.setRemoteDescription(
          new RTCSessionDescription(sinyal.sdp)
        );

        await bekleyenAdaylariEkle(gonderenId, pc);
      }

      if (sinyal.type === "candidate" && sinyal.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(
            new RTCIceCandidate(sinyal.candidate)
          );
        } else {
          const bekleyen =
            bekleyenAdaylarRef.current.get(gonderenId) || [];

          bekleyen.push(sinyal.candidate);
          bekleyenAdaylarRef.current.set(gonderenId, bekleyen);
        }
      }
    } catch (error) {
      console.error("Ses bağlantısı hatası:", error);
      setSesDurumu("Ses bağlantısı kurulurken hata oluştu.");
    }

    await supabase
      .from("watch_room_voice_signals")
      .delete()
      .eq("id", sinyalKaydi.id);
  }

  // Konuşma algılama ve ses seviyesi ölçümü
  async function konusmaAlgilamayiBaslat(stream: MediaStream) {
    try {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      if (audioContextRef.current) {
        await audioContextRef.current.close().catch(() => {});
      }

      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();

      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.65;

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      const veriler = new Uint8Array(analyser.fftSize);
      let sonYayin = false;
      let konusmaSayaci = 0;
      let sessizlikSayaci = 0;

      const kontrolEt = () => {
        if (!analyserRef.current || !mikrofonAkisiRef.current) return;

        analyser.getByteTimeDomainData(veriler);

        let toplam = 0;

        for (let i = 0; i < veriler.length; i++) {
          const deger = (veriler[i] - 128) / 128;
          toplam += deger * deger;
        }

        const rms = Math.sqrt(toplam / veriler.length);
        const sesVar = rms > 0.035;

        const sesSeviyesi = Math.min(
          100,
          Math.round(rms * 350)
        );

        const simdi = Date.now();

        // Ses seviyesini yaklaşık 250 ms'de bir yayınla
        if (
          simdi - sonSesYayinZamaniRef.current >= 250 &&
          Math.abs(sesSeviyesi - sonSesSeviyesiRef.current) >= 4
        ) {
          sonSesYayinZamaniRef.current = simdi;
          sonSesSeviyesiRef.current = sesSeviyesi;

          sesDurumunuYayinla(
            true,
            konusuyorRef.current,
            sesSeviyesi
          );
        }

        if (sesVar) {
          konusmaSayaci++;
          sessizlikSayaci = 0;
        } else {
          sessizlikSayaci++;
          konusmaSayaci = 0;
        }

        let yeniKonusmaDurumu = sonYayin;

        if (konusmaSayaci >= 2) {
          yeniKonusmaDurumu = true;
        }

        if (sessizlikSayaci >= 8) {
          yeniKonusmaDurumu = false;
        }

        if (yeniKonusmaDurumu !== sonYayin) {
          sonYayin = yeniKonusmaDurumu;
          konusuyorRef.current = yeniKonusmaDurumu;

          sesDurumunuYayinla(
            true,
            yeniKonusmaDurumu,
            sesSeviyesi
          );
        }

        animationFrameRef.current =
          requestAnimationFrame(kontrolEt);
      };

      animationFrameRef.current = requestAnimationFrame(kontrolEt);
    } catch (error) {
      console.error("Konuşma algılama başlatılamadı:", error);
    }
  }

  // Konuşma algılamayı durdur
  async function konusmaAlgilamayiDurdur() {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    analyserRef.current = null;
    konusuyorRef.current = false;
    sonSesSeviyesiRef.current = 0;

    if (audioContextRef.current) {
      await audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    await sesDurumunuYayinla(false, false, 0);
  }

  // Mikrofonu aç / kapat
  async function mikrofonuDegistir() {
    if (!mikrofonAcik) {
      try {
        setSesDurumu("Mikrofon izni bekleniyor...");

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });

        mikrofonAkisiRef.current = stream;

        const track = stream.getAudioTracks()[0];

        peerConnectionsRef.current.forEach((pc, peerId) => {
          const sender = audioSendersRef.current.get(peerId);

          if (sender) {
            sender.replaceTrack(track).catch(console.error);
          }
        });

        setMikrofonAcik(true);
        await sesDurumunuYayinla(true, false, 0);
        await konusmaAlgilamayiBaslat(stream);

        setSesDurumu("🎤 Mikrofonun açık. Konuşabilirsin!");
      } catch (error: any) {
        console.error(error);

        setMikrofonAcik(false);

        if (error?.name === "NotAllowedError") {
          setSesDurumu(
            "Mikrofon izni verilmedi. Tarayıcı ayarlarını kontrol et."
          );
        } else {
          setSesDurumu(
            "Mikrofon açılamadı: " +
              (error?.message || "Bilinmeyen hata")
          );
        }
      }
    } else {
      await konusmaAlgilamayiDurdur();

      mikrofonAkisiRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = false;
        track.stop();
      });

      mikrofonAkisiRef.current = null;

      peerConnectionsRef.current.forEach((pc, peerId) => {
        const sender = audioSendersRef.current.get(peerId);
        if (sender) sender.replaceTrack(null).catch(console.error);
      });

      setMikrofonAcik(false);
      setSesDurumu("Mikrofon kapalı");
    }
  }

  // Ses sinyallerini dinle ve katılımcılarla bağlantı kur
  useEffect(() => {
    if (!oda?.id || !kullaniciId) return;

    let aktif = true;

    async function baglantilariKontrolEt() {
  const odaId = oda?.id;
  if (!odaId) return;

  const { data: uyeler, error } = await supabase
    .from("watch_room_members")
    .select("user_id")
    .eq("room_id", odaId);
      if (error || !uyeler || !aktif) return;

      for (const uye of uyeler) {
        const digerId = uye.user_id;

        if (digerId === kullaniciId) continue;

        const pc = sesBaglantisiKur(digerId);

        if (
          kullaniciId.localeCompare(digerId) < 0 &&
          !teklifBaslatilanRef.current.has(digerId) &&
          pc.signalingState === "stable"
        ) {
          teklifBaslatilanRef.current.add(digerId);

          try {
            const teklif = await pc.createOffer();
            await pc.setLocalDescription(teklif);

            await sesSinyaliGonder(digerId, {
              type: "offer",
              sdp: pc.localDescription?.toJSON(),
            });
          } catch (error) {
            teklifBaslatilanRef.current.delete(digerId);
            console.error("Ses teklifi oluşturulamadı:", error);
          }
        }
      }
    }

    const kanal = supabase
      .channel(`oda-ses-sinyalleri-${oda.id}-${kullaniciId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "watch_room_voice_signals",
          filter: `room_id=eq.${oda.id}`,
        },
        (payload) => {
          const kayit = payload.new as SesSinyali;

          if (kayit.to_user_id === kullaniciId) {
            sesSinyaliniIsle(kayit);
          }
        }
      )
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED" && aktif) {
          const { data: bekleyenSinyaller } = await supabase
            .from("watch_room_voice_signals")
            .select("*")
            .eq("room_id", oda.id)
            .eq("to_user_id", kullaniciId)
            .order("created_at", { ascending: true });

          if (bekleyenSinyaller && aktif) {
            for (const sinyal of bekleyenSinyaller) {
              await sesSinyaliniIsle(sinyal as SesSinyali);
            }
          }

          if (aktif) {
            await baglantilariKontrolEt();
          }
        }
      });

    const aralik = window.setInterval(() => {
      baglantilariKontrolEt();
    }, 4000);

    return () => {
      aktif = false;
      window.clearInterval(aralik);
      supabase.removeChannel(kanal);

      mikrofonAkisiRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      mikrofonAkisiRef.current = null;

      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }

      audioContextRef.current?.close().catch(() => {});
      audioContextRef.current = null;
      analyserRef.current = null;

      peerConnectionsRef.current.forEach((pc) => pc.close());

      peerConnectionsRef.current.clear();
      audioSendersRef.current.clear();
      bekleyenAdaylarRef.current.clear();
      teklifBaslatilanRef.current.clear();

      setMikrofonAcik(false);
      setUzakSesler([]);
      setSesAktifUyeler([]);
    };
  }, [oda?.id, kullaniciId]);

  async function koduKopyala() {
    if (!oda) return;

    try {
      await navigator.clipboard.writeText(oda.room_code);
      setDurum("Oda kodu kopyalandı!");
    } catch {
      setDurum("Oda kodu: " + oda.room_code);
    }
  }

  if (yukleniyor) {
    return (
      <main className="min-h-screen bg-[#090909] p-6 text-white">
        Oda yükleniyor...
      </main>
    );
  }

  if (hata || !oda || !bolum) {
    return (
      <main className="min-h-screen bg-[#090909] p-6 text-white">
        <p className="text-red-400">
          {hata || "Oda açılamadı."}
        </p>
        <button
          onClick={() => router.back()}
          className="mt-5 rounded-lg bg-purple-700 px-5 py-3 font-bold"
        >
          Geri Dön
        </button>
      </main>
    );
  }

  const odaSahibi = oda.host_user_id === kullaniciId;

  return (
    <main className="min-h-screen bg-[#090909] p-4 text-white sm:p-5">
      <button
        onClick={() => router.back()}
        className="mb-6 rounded-lg border border-gray-700 px-5 py-3 font-bold transition hover:border-purple-500 hover:bg-gray-800"
      >
        ← Geri Dön
      </button>

      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <p className="text-sm font-bold tracking-[0.3em] text-purple-400">
            İZLENO
          </p>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">
            🍿 Birlikte İzle
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Arkadaşlarınla aynı anda izle, konuş ve sohbet et.
          </p>
        </div>

        {/* Oda kodu */}
        <section className="rounded-2xl border border-purple-700/60 bg-gradient-to-br from-[#21132f] to-[#111] p-5 shadow-lg shadow-purple-950/20">
          <p className="text-sm text-gray-400">Oda kodun</p>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="text-3xl font-black tracking-widest text-white sm:text-4xl">
              {oda.room_code}
            </span>

            <button
              onClick={koduKopyala}
              className="rounded-lg bg-purple-700 px-4 py-2 font-bold transition hover:bg-purple-600"
            >
              📋 Kodu Kopyala
            </button>
          </div>

          <p className="mt-3 text-sm text-gray-300">
            Arkadaşların bu kodla odaya katılabilir.
          </p>
        </section>

        {/* Video */}
        <section className="mt-6 rounded-2xl border border-gray-800 bg-[#151515] p-4 sm:p-5">
          <h2 className="text-xl font-bold">
            {bolum.title || `${bolum.episode_number}. Bölüm`}
          </h2>

          <p className="mt-2 text-sm text-gray-400">
            {bolum.season_number}. Sezon · {bolum.episode_number}. Bölüm
          </p>

          {bolum.provider === "youtube" && videoId ? (
            <div className="mt-5 aspect-video overflow-hidden rounded-xl bg-black">
              <div id="izlenoyoutube" className="h-full w-full" />
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-yellow-700 bg-yellow-950/50 p-4 text-yellow-200">
              Bu video sağlayıcısı henüz senkronize oynatmayı desteklemiyor.
              Birlikte İzle şu anda YouTube videolarında çalışır.
              <a
                href={bolum.video_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 block underline"
              >
                Videoyu ayrı sekmede aç
              </a>
            </div>
          )}

          <div className="mt-5 rounded-xl bg-[#101010] p-4">
            <p className="font-bold text-purple-300">
              {odaSahibi ? "👑 Oda sahibi sensin" : "👥 Odaya katıldın"}
            </p>

            <p className="mt-2 text-sm text-gray-300">{durum}</p>

            {!odaSahibi && (
              <p className="mt-2 text-xs text-gray-500">
                Videoyu oda sahibi kontrol eder. Senkronizasyon için onun
                oynatmasını bekle.
              </p>
            )}
          </div>
        </section>

        {/* Sesli sohbet */}
        <section className="mt-6 rounded-2xl border border-purple-700/60 bg-[#18121f] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">🎙️ Sesli Sohbet</h2>
              <p className="mt-1 text-sm text-gray-400">
                Mikrofonunu aç ve arkadaşlarınla konuş.
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                mikrofonAcik
                  ? "bg-green-900/70 text-green-300"
                  : "bg-gray-800 text-gray-400"
              }`}
            >
              {mikrofonAcik ? "● Mikrofon aktif" : "● Mikrofon kapalı"}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              onClick={mikrofonuDegistir}
              className={`rounded-xl px-6 py-4 font-bold transition ${
                mikrofonAcik
                  ? "bg-red-700 hover:bg-red-600"
                  : "bg-purple-700 hover:bg-purple-600"
              }`}
            >
              {mikrofonAcik
                ? "🔇 Mikrofonu Kapat"
                : "🎤 Mikrofonu Aç"}
            </button>
          </div>

          <p className="mt-3 text-sm text-gray-400">{sesDurumu}</p>

          <div className="mt-5 rounded-xl border border-gray-800 bg-[#101010] p-4">
            <p className="font-bold text-purple-300">
              🔊 Ses bağlantıları
            </p>

            {uzakSesler.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">
                Henüz başka bir katılımcıyla ses bağlantısı kurulmadı.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {uzakSesler.map((ses) => {
                  const uye = katilimcilar.find(
                    (item) => item.id === ses.userId
                  );
                  const sesDurumuUye = sesDurumlari[ses.userId];

                  return (
                    <div
                      key={ses.userId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#202020] p-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-lg">
                          {sesDurumuUye?.speaking ? "🟢" : "🔊"}
                        </span>
                        <span className="text-sm font-semibold">
                          {uye?.display_name ||
                            uye?.username ||
                            "İZLENO Üyesi"}
                        </span>
                      </div>

                      <span className="text-xs text-gray-400">
                        {sesDurumuUye?.speaking
                          ? "Konuşuyor"
                          : sesDurumuUye?.mic
                            ? "Mikrofon açık"
                            : "Ses bağlantısı hazır"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Gelen sesler */}
          {uzakSesler.map((ses) => (
            <audio
              key={ses.userId}
              autoPlay
              playsInline
              ref={(element) => {
                if (element && element.srcObject !== ses.stream) {
                  element.srcObject = ses.stream;
                  element.play().catch(() => {
                    setSesDurumu(
                      "Sesi duymak için sayfaya dokunup tekrar deneyebilirsin."
                    );
                  });
                }
              }}
            />
          ))}
        </section>

        {/* Katılımcılar */}
        <section className="mt-6 rounded-2xl border border-gray-800 bg-[#151515] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">👥 Katılımcılar</h2>
            <span className="rounded-full bg-purple-900 px-3 py-1 text-sm">
              {katilimcilar.length} kişi
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {katilimcilar.map((uye) => {
              const uyeSes = sesDurumlari[uye.id];
              const sesSeviyesi = uyeSes?.level || 0;

              return (
                <div
                  key={uye.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                    uyeSes?.speaking
                      ? "border-green-500 bg-green-950/20"
                      : "border-gray-800 bg-[#202020]"
                  }`}
                >
                  {uye.avatar_url ? (
                    <img
                      src={uye.avatar_url}
                      alt=""
                      className="h-12 w-12 rounded-full border border-purple-700 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-purple-800 text-lg font-bold">
                      {(uye.display_name || uye.username || "?")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">
                      {uye.display_name || uye.username || "İZLENO Üyesi"}
                    </p>

                    <div className="mt-1 flex flex-wrap gap-2">
                      {uye.id === oda.host_user_id && (
                        <span className="text-xs text-purple-400">
                          👑 Oda sahibi
                        </span>
                      )}

                      {uye.id === kullaniciId && (
                        <span className="text-xs text-gray-400">Sen</span>
                      )}
                    </div>

                    <p
                      className={`mt-1 text-xs font-semibold ${
                        uyeSes?.speaking
                          ? "text-green-400"
                          : uyeSes?.mic
                            ? "text-green-300"
                            : "text-gray-500"
                      }`}
                    >
                      {uyeSes?.speaking
                        ? "🟢 Şu an konuşuyor"
                        : uyeSes?.mic
                          ? "🎤 Mikrofon açık"
                          : "🔇 Mikrofon kapalı"}
                    </p>

                    {uyeSes?.mic && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-700">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            uyeSes.speaking
                              ? "bg-green-400"
                              : "bg-purple-400"
                          }`}
                          style={{
                            width: `${sesSeviyesi}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {uyeSes?.mic && (
                    <div className="flex h-9 items-end gap-1 rounded-lg bg-black/30 px-2 py-2">
                      {[20, 40, 60, 80, 100].map((sinir, index) => {
                        const aktif = sesSeviyesi >= sinir;

                        return (
                          <span
                            key={sinir}
                            className={`w-1.5 rounded-full transition-all duration-150 ${
                              aktif
                                ? uyeSes.speaking
                                  ? "bg-green-400"
                                  : "bg-purple-400"
                                : "bg-gray-700"
                            }`}
                            style={{
                              height: `${6 + index * 4}px`,
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Canlı sohbet */}
        <section className="mt-6 rounded-2xl border border-purple-900 bg-[#18121f] p-5">
          <h2 className="text-xl font-bold">💬 Oda Sohbeti</h2>

          <p className="mt-1 text-xs text-gray-400">
            Bu odadaki arkadaşlarınla konuşabilirsin.
          </p>

          <div className="mt-4 h-80 space-y-4 overflow-y-auto rounded-xl bg-[#0c0c0c] p-4">
            {mesajlar.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center text-sm text-gray-500">
                Henüz mesaj yok. İlk mesajı sen gönder! 🍿
              </div>
            ) : (
              mesajlar.map((mesaj) => (
                <div
                  key={mesaj.id}
                  className={`flex items-start gap-2 ${
                    mesaj.user_id === kullaniciId
                      ? "flex-row-reverse"
                      : ""
                  }`}
                >
                  {mesaj.avatar ? (
                    <img
                      src={mesaj.avatar}
                      alt=""
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-800 font-bold">
                      {mesaj.kullaniciAdi.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div
                    className={`max-w-[80%] rounded-xl p-3 ${
                      mesaj.user_id === kullaniciId
                        ? "bg-purple-800"
                        : "bg-[#292929]"
                    }`}
                  >
                    <p className="mb-1 text-xs font-bold text-purple-200">
                      {mesaj.kullaniciAdi}
                      {mesaj.user_id === oda.host_user_id && " 👑"}
                    </p>

                    <p className="whitespace-pre-wrap break-words text-sm">
                      {mesaj.content}
                    </p>

                    <p className="mt-2 text-right text-[10px] text-gray-400">
                      {new Date(mesaj.created_at).toLocaleTimeString(
                        "tr-TR",
                        {
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )}
                    </p>

                    {mesaj.user_id === kullaniciId && (
                      <button
                        onClick={() => mesajSil(mesaj.id)}
                        className="mt-2 text-xs text-red-400 hover:text-red-300"
                      >
                        🗑️ Mesajı Sil
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}

            <div ref={mesajSonuRef} />
          </div>

          {/* Hızlı emojiler */}
          <div className="mt-4 flex flex-wrap gap-2">
            {["😀", "😂", "❤️", "😍", "🔥", "👏", "🍿", "😢", "😎", "👍"].map(
              (emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() =>
                    setYeniMesaj((onceki) => onceki + emoji)
                  }
                  className="rounded-lg bg-[#292929] px-3 py-2 text-xl transition hover:bg-purple-800"
                >
                  {emoji}
                </button>
              )
            )}
          </div>

          <form onSubmit={mesajGonder} className="mt-4 flex gap-2">
            <input
              type="text"
              value={yeniMesaj}
              onChange={(e) => setYeniMesaj(e.target.value)}
              placeholder="Mesajını yaz..."
              maxLength={1000}
              className="min-w-0 flex-1 rounded-xl border border-gray-700 bg-[#101010] px-4 py-3 text-white outline-none focus:border-purple-500"
            />

            <button
              type="submit"
              disabled={!yeniMesaj.trim() || mesajGonderiliyor}
              className="rounded-xl bg-purple-700 px-5 py-3 font-bold transition hover:bg-purple-600 disabled:opacity-50"
            >
              {mesajGonderiliyor ? "..." : "Gönder"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}

export default function BirlikteIzleSayfasi() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#090909] p-6 text-white">
          Oda yükleniyor...
        </main>
      }
    >
      <BirlikteIzleIcerik />
    </Suspense>
  );
}