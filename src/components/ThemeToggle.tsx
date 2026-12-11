"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [tema, setTema] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const kayitliTema = localStorage.getItem("umutwlr-theme");
    const yeniTema = kayitliTema === "light" ? "light" : "dark";

    setTema(yeniTema);
    document.documentElement.classList.toggle(
      "light-mode",
      yeniTema === "light"
    );
  }, []);

  function temaDegistir() {
    const yeniTema = tema === "dark" ? "light" : "dark";

    setTema(yeniTema);
    localStorage.setItem("umutwlr-theme", yeniTema);

    document.documentElement.classList.toggle(
      "light-mode",
      yeniTema === "light"
    );
  }

  return (
    <button
      onClick={temaDegistir}
      className="fixed bottom-5 right-5 z-[100] rounded-full border border-gray-500 bg-red-700 px-5 py-3 font-bold text-white shadow-xl hover:bg-red-600"
    >
      {tema === "dark" ? "☀️ Gündüz Modu" : "🌙 Gece Modu"}
    </button>
  );
}