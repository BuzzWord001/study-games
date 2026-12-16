// Реестр игр сайта. Новая игра = одна строка здесь + папка games/<id>/ (см. README.md и _template/).
// status: "ready" | "beta" | "soon"
window.SUBJECTS = {
  bio: { title: "Биология", icon: "🌿", color: ["#3ccf6e", "#0e9a55"] }
};
window.GAMES = [
  { id: "leaf", title: "Строение листа", subtitle: "Оживи Древо", subject: "bio", grade: 7, chapter: "§23–24",
    href: "leaf/", icon: "🍃", img: "leaf/img/bg_wide.webp", colors: ["#3ccf6e", "#0e9a55"], status: "ready",
    storageKey: "leaf7_progress_v1", maxStars: 36, desc: "Внешнее и внутреннее строение, фотосинтез, устьица, ДЗ учителя, билеты к СОЧ" }
];
