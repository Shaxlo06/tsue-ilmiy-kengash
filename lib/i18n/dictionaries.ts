// Interfeys lug'atlari. Asosiy til — o'zbek (lotin). Rus va ingliz — qo'shimcha.
// Hozircha: login, navigatsiya va umumiy elementlar. Qolgan sahifalar bosqichma-bosqich.
export const LOCALES = ["uz", "ru", "en"] as const;
export type Locale = (typeof LOCALES)[number];

const uz = {
  appName: "TSUE Ilmiy Kengash",
  org: "Toshkent davlat iqtisodiyot universiteti",
  subtitle: "Ilmiy kengashlar faoliyatini raqamli boshqarish va real vaqt rejimida monitoring qilish platformasi",
  login: {
    title: "Tizimga kirish",
    lead: "Hisob ma’lumotlaringizni kiriting",
    username: "Login",
    password: "Parol",
    show: "Parolni ko‘rsatish",
    hide: "Parolni yashirish",
    remember: "Meni eslab qolish",
    forgot: "Parolni unutdingizmi?",
    submit: "Tizimga kirish",
    submitting: "Tekshirilmoqda…",
    support: "Texnik yordam",
    noSignup: "Hisoblar faqat administrator tomonidan yaratiladi.",
  },
  nav: {
    home: "Bosh sahifa",
    councils: "Ilmiy kengashlar",
    specialties: "Ixtisosliklar",
    users: "Foydalanuvchilar",
    roles: "Rollar va vakolatlar",
    applicants: "Talabgorlar",
    defenses: "Himoyalar monitoringi",
    templates: "Hujjatlar shablonlari",
    analytics: "Analitika",
    integrations: "Integratsiyalar",
    audit: "Audit jurnali",
    settings: "Tizim sozlamalari",
  },
  common: { search: "Qidirish…", logout: "Chiqish", profile: "Profil", notifications: "Bildirishnomalar", allCouncils: "Barcha kengashlar", soon: "Keyingi bosqich" },
};

type Dict = typeof uz;

const ru: Dict = {
  appName: "TSUE Ilmiy Kengash",
  org: "Ташкентский государственный экономический университет",
  subtitle: "Платформа цифрового управления и мониторинга деятельности научных советов в реальном времени",
  login: {
    title: "Вход в систему",
    lead: "Введите данные учётной записи",
    username: "Логин",
    password: "Пароль",
    show: "Показать пароль",
    hide: "Скрыть пароль",
    remember: "Запомнить меня",
    forgot: "Забыли пароль?",
    submit: "Войти",
    submitting: "Проверка…",
    support: "Техническая поддержка",
    noSignup: "Учётные записи создаются только администратором.",
  },
  nav: {
    home: "Главная",
    councils: "Научные советы",
    specialties: "Специальности",
    users: "Пользователи",
    roles: "Роли и полномочия",
    applicants: "Соискатели",
    defenses: "Мониторинг защит",
    templates: "Шаблоны документов",
    analytics: "Аналитика",
    integrations: "Интеграции",
    audit: "Журнал аудита",
    settings: "Настройки системы",
  },
  common: { search: "Поиск…", logout: "Выход", profile: "Профиль", notifications: "Уведомления", allCouncils: "Все советы", soon: "Следующий этап" },
};

const en: Dict = {
  appName: "TSUE Scientific Council",
  org: "Tashkent State University of Economics",
  subtitle: "Digital management and real-time monitoring platform for scientific councils",
  login: {
    title: "Sign in",
    lead: "Enter your account credentials",
    username: "Username",
    password: "Password",
    show: "Show password",
    hide: "Hide password",
    remember: "Remember me",
    forgot: "Forgot password?",
    submit: "Sign in",
    submitting: "Checking…",
    support: "Technical support",
    noSignup: "Accounts are created by administrators only.",
  },
  nav: {
    home: "Home",
    councils: "Scientific councils",
    specialties: "Specialties",
    users: "Users",
    roles: "Roles & permissions",
    applicants: "Applicants",
    defenses: "Defense monitoring",
    templates: "Document templates",
    analytics: "Analytics",
    integrations: "Integrations",
    audit: "Audit log",
    settings: "System settings",
  },
  common: { search: "Search…", logout: "Sign out", profile: "Profile", notifications: "Notifications", allCouncils: "All councils", soon: "Next phase" },
};

export const dictionaries: Record<Locale, Dict> = { uz, ru, en };
export type Dictionary = Dict;
