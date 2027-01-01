import { useCallback, useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { EntitySelect } from "./EntitySelect";
import { JalaliDatePicker } from "./JalaliDatePicker";
import {
  ChartNoAxesColumnIncreasing,
  Check,
  ClipboardCheck,
  Clock3,
  Download,
  Dumbbell,
  LockKeyhole,
  LogOut,
  Menu,
  Plus,
  Save,
  Settings,
  Trophy,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

type Role = "JUDGE" | "COMPETITION_SECRETARY" | "ADMINISTRATOR";

interface Principal {
  userId: string;
  username: string;
  role: Role;
  displayName: string;
  judgeNumber?: string;
}

type IconName =
  | "logo"
  | "score"
  | "teams"
  | "progress"
  | "trophy"
  | "settings"
  | "logout"
  | "menu"
  | "close"
  | "plus"
  | "download"
  | "check"
  | "clock"
  | "warning"
  | "save"
  | "lock";

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const icons: Record<IconName, LucideIcon> = {
    logo: Dumbbell,
    score: ClipboardCheck,
    teams: Users,
    progress: ChartNoAxesColumnIncreasing,
    trophy: Trophy,
    settings: Settings,
    logout: LogOut,
    menu: Menu,
    close: X,
    plus: Plus,
    download: Download,
    check: Check,
    clock: Clock3,
    warning: TriangleAlert,
    save: Save,
    lock: LockKeyhole,
  };
  const IconComponent = icons[name];
  return <IconComponent size={size} strokeWidth={1.8} aria-hidden="true" />;
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const configuredApiOrigin = import.meta.env.VITE_API_URL as string | undefined;
  const apiOrigin = configuredApiOrigin
    ? (configuredApiOrigin.includes("://")
        ? configuredApiOrigin
        : configuredApiOrigin.startsWith("/")
          ? configuredApiOrigin
          : `https://${configuredApiOrigin}`)
    : "/api";
  const normalizedOrigin = apiOrigin.replace(/\/$/, "");
  const url = path.startsWith(normalizedOrigin)
    ? path
    : `${normalizedOrigin}${path}`;
  const response = await fetch(url, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    let message = "درخواست انجام نشد.";
    try {
      const body = await response.json();
      message = typeof body.message === "string" ? body.message : message;
    } catch {
      // Keep the stable fallback message.
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

async function loadCompetitionOptions() {
  const competitions = await api<Array<{ id: string; name: string; venue: string }>>("/competitions");
  return competitions.map((competition) => ({
    id: competition.id,
    label: `${competition.name} — ${competition.venue}`,
  }));
}

async function loadJudgeOptions() {
  const judges = await api<Array<{ id: string; username: string; displayName: string; judgeNumber?: string }>>("/judges");
  return judges.map((judge) => ({
    id: judge.id,
    label: `${judge.displayName} (@${judge.username}${judge.judgeNumber ? `، داور ${judge.judgeNumber}` : ""})`,
  }));
}

const roleLabels: Record<Role, string> = {
  JUDGE: "داور",
  COMPETITION_SECRETARY: "دبیر مسابقه",
  ADMINISTRATOR: "مدیر سامانه",
};

export function App() {
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    api<Principal>("/auth/me")
      .then(setPrincipal)
      .catch(() => setPrincipal(null))
      .finally(() => setAuthLoading(false));
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setAuthLoading(true);
    setAuthError("");
    try {
      const user = await api<Principal>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: String(form.get("username") ?? ""),
          password: String(form.get("password") ?? ""),
        }),
      });
      setPrincipal(user);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "ورود ممکن نیست.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function logout() {
    try {
      await api<{ loggedOut: boolean }>("/auth/logout", { method: "POST", body: "{}" });
    } finally {
      setPrincipal(null);
    }
  }

  if (authLoading) {
    return (
      <div className="loading-screen" role="status">
        <div className="brand-mark"><Icon name="logo" size={26} /></div>
        <span>در حال بررسی نشست...</span>
      </div>
    );
  }

  if (!principal) {
    return (
      <main className="auth-page">
        <section className="auth-aside" aria-label="معرفی سامانه">
          <div className="brand brand-light">
            <div className="brand-mark"><Icon name="logo" size={24} /></div>
            <div><strong>GYM for Life</strong><span>سامانه داوری مسابقات</span></div>
          </div>
          <div className="auth-aside-copy">
            <p className="eyebrow">داوری دقیق، شفاف و قابل پیگیری</p>
            <h1>امتیازدهی حرفه‌ای برای مسابقات ژیمناستیک</h1>
            <p>هر نقش فقط ابزارهای مربوط به وظیفه خود را دارد؛ داده‌ها و نتیجه‌ها در سرور معتبر می‌شوند.</p>
          </div>
        </section>
        <section className="auth-panel">
          <form className="login-card" onSubmit={login}>
            <div className="login-heading">
              <h2>ورود به سامانه</h2>
              <p>شناسه کاربری و رمز اختصاصی خود را وارد کنید.</p>
            </div>
            {authError && <div className="alert error" role="alert"><Icon name="warning" /><span>{authError}</span></div>}
            <label className="field">
              <span>نام کاربری</span>
              <input name="username" dir="ltr" autoComplete="username" required placeholder="مثلاً salman_13" />
            </label>
            <label className="field">
              <span>رمز عبور</span>
              <input name="password" type="password" dir="ltr" autoComplete="current-password" required />
            </label>
            <button className="primary-button login-button" type="submit" disabled={authLoading}>
              ورود امن
            </button>
            <p className="login-note"><Icon name="lock" size={16} /> دسترسی‌ها طبق نقش حساب کاربری توسط سرور کنترل می‌شود.</p>
          </form>
        </section>
      </main>
    );
  }

  return <Workspace principal={principal} onLogout={logout} />;
}

function Workspace({ principal, onLogout }: { principal: Principal; onLogout: () => void }) {
  const [active, setActive] = useState(
    principal.role === "JUDGE" ? "teams" : principal.role === "COMPETITION_SECRETARY" ? "progress" : "competitions",
  );
  const [menuOpen, setMenuOpen] = useState(false);

  const nav =
    principal.role === "JUDGE"
      ? [{ id: "teams", label: "تیم‌ها", icon: "teams" as IconName }]
      : principal.role === "COMPETITION_SECRETARY"
        ? [
            { id: "progress", label: "پیشرفت داوری", icon: "progress" as IconName },
            { id: "results", label: "نتایج ثبت‌شده", icon: "trophy" as IconName },
          ]
        : [
            { id: "competitions", label: "مسابقات", icon: "trophy" as IconName },
            { id: "teams", label: "تیم‌ها", icon: "teams" as IconName },
            { id: "judges", label: "داورها", icon: "score" as IconName },
            { id: "corrections", label: "اصلاح امتیاز", icon: "settings" as IconName },
          ];

  function choose(id: string) {
    setActive(id);
    setMenuOpen(false);
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="sidebar-head">
          <div className="brand">
            <div className="brand-mark"><Icon name="logo" size={22} /></div>
            <div><strong>GYM for Life</strong><span>داوری مسابقات</span></div>
          </div>
          <button className="icon-button sidebar-close" type="button" onClick={() => setMenuOpen(false)} aria-label="بستن منو">
            <Icon name="close" />
          </button>
        </div>
        <nav className="main-nav" aria-label="ناوبری اصلی">
          {nav.map((item) => (
            <button key={item.id} className={active === item.id ? "active" : ""} type="button" onClick={() => choose(item.id)}>
              <Icon name={item.icon} /><span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="account">
            <div className="avatar">{principal.displayName.trim().charAt(0) || "ک"}</div>
            <div><strong>{principal.displayName}</strong><span>{roleLabels[principal.role]}</span></div>
          </div>
          <button className="logout-button" type="button" onClick={onLogout}>
            <Icon name="logout" size={18} /><span>خروج</span>
          </button>
        </div>
      </aside>
      {menuOpen && <button className="menu-backdrop" type="button" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />}

      <main className="workspace">
        <header className="topbar">
          <button className="icon-button menu-button" type="button" onClick={() => setMenuOpen(true)} aria-label="باز کردن منو">
            <Icon name="menu" />
          </button>
          <div className="topbar-context">
            <span>نقش فعلی</span>
            <strong>{roleLabels[principal.role]}</strong>
          </div>
        </header>
        {principal.role === "JUDGE" && <JudgeWorkspace />}
        {principal.role === "COMPETITION_SECRETARY" && <SecretaryWorkspace active={active} />}
        {principal.role === "ADMINISTRATOR" && <AdministratorWorkspace active={active} />}
      </main>
    </div>
  );
}

function PageHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {action}
    </div>
  );
}

function JudgeWorkspace() {
  const [competitionId, setCompetitionId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [form, setForm] = useState<{ id: string; status: string; revision: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const loadTeamOptions = useCallback(async () => {
    if (!competitionId) return [];
    const teams = await api<Array<{ id: string; name: string; teamNumber: string }>>(`/competitions/${competitionId}/teams`);
    return teams.map((team) => ({ id: team.id, label: `${team.teamNumber} — ${team.name}` }));
  }, [competitionId]);

  async function openForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!competitionId.trim() || !teamId.trim()) return;
    setLoading(true);
    setNotice(null);
    try {
      const result = await api<{ id: string; status: string; revision: number }>(
        `/competitions/${competitionId}/teams/${teamId}/forms/open`,
        { method: "POST", body: "{}" },
      );
      setForm(result);
      setNotice({ type: "success", text: "فرم امتیازدهی برای ویرایش این تیم آماده شد." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "فرم باز نشد." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        title="امتیازدهی تیم"
        description="فقط فرم‌های اختصاص‌یافته به حساب شما قابل دسترسی است."
      />
      {!form ? (
        <section className="content-panel compact-panel">
          <form onSubmit={openForm} className="form-grid">
            <EntitySelect label="مسابقه" value={competitionId} onChange={setCompetitionId} load={loadCompetitionOptions} required />
            <EntitySelect label="تیم" value={teamId} onChange={setTeamId} load={loadTeamOptions} required />
            <button className="primary-button" type="submit" disabled={loading}>{loading ? "در حال باز کردن..." : "باز کردن فرم"}</button>
          </form>
          {notice && <Notice {...notice} />}
          <div className="privacy-callout">
            <Icon name="lock" size={18} />
            <span>مجموع امتیاز، امتیاز داوران دیگر و نتایج کلی تا پایان مجاز نیستند.</span>
          </div>
        </section>
      ) : (
        <ScoringForm form={form} />
      )}
    </div>
  );
}

function ScoringForm({ form }: { form: { id: string; status: string; revision: number } }) {
  const [saveState, setSaveState] = useState<"idle" | "pending" | "saved" | "error">("idle");
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  async function saveDraft() {
    setSaveState("pending");
    setNotice(null);
    try {
      await api<{ revision: number }>(`/scoring-forms/${form.id}/draft`, {
        method: "PATCH",
        body: JSON.stringify({ expectedRevision: form.revision, values: [] }),
      });
      setSaveState("saved");
      setNotice({ type: "success", text: "پیش‌نویس توسط سرور تأیید شد." });
    } catch (error) {
      setSaveState("error");
      setNotice({ type: "error", text: error instanceof Error ? error.message : "ذخیره انجام نشد." });
    }
  }

  return (
    <section className="content-panel scoring-panel">
      <div className="scoring-toolbar">
        <div>
          <span className="label">وضعیت فرم</span>
          <StatusPill status={form.status} />
        </div>
        <div className={`save-state ${saveState}`} aria-live="polite">
          {saveState === "saved" ? <><Icon name="check" size={16} /> ذخیره‌شده</> :
            saveState === "pending" ? <><Icon name="clock" size={16} /> در حال ذخیره</> :
            saveState === "error" ? <><Icon name="warning" size={16} /> ذخیره نشد</> :
            <><Icon name="clock" size={16} /> تغییرات امتیاز هنوز تأیید نشده‌اند</>}
        </div>
      </div>
      <div className="configuration-notice">
        <Icon name="warning" />
        <div>
          <strong>فهرست معیارها از پیکربندی مسابقه بارگذاری نشده است</strong>
          <p>نام‌ها، تعداد معیارها و مقادیر مجاز تا زمان تأیید تصمیم D-01 نباید در اینجا ساختگی شوند. امتیازدهی واقعی فقط پس از دریافت پیکربندی معتبر سرور نمایش داده می‌شود.</p>
        </div>
      </div>
      {notice && <Notice {...notice} />}
      <div className="scoring-actions">
        <button className="secondary-button" type="button" onClick={saveDraft} disabled={saveState === "pending" || form.status === "COMPLETED"}>
          <Icon name="save" size={18} /> ذخیره پیش‌نویس
        </button>
        <button className="primary-button" type="button" disabled title="ثبت نهایی تا تکمیل پیکربندی سرور فعال نمی‌شود">
          بررسی و ثبت نهایی
        </button>
      </div>
    </section>
  );
}

function SecretaryWorkspace({ active }: { active: string }) {
  const [competitionId, setCompetitionId] = useState("");
  const [progress, setProgress] = useState<Array<{ judgeId: string; judgeNumber?: string; teamId: string; teamNumber: string; status: string; submittedAt: string | null }> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await api<{ competitionId: string; progress: typeof progress }>(`/competitions/${competitionId}/progress`);
      setProgress(result.progress ?? []);
    } catch (caught) {
      setProgress(null);
      setError(caught instanceof Error ? caught.message : "اطلاعات پیشرفت قابل دریافت نیست.");
    } finally {
      setLoading(false);
    }
  }

  async function exportResults() {
    if (!competitionId.trim()) return;
    window.location.href = `/competitions/${competitionId}/export/xlsx`;
  }

  return (
    <div className="page">
      <PageHeading
        title={active === "progress" ? "پیشرفت داوری" : "نتایج ثبت‌شده"}
        description={active === "progress" ? "وضعیت تیم‌ها و داورها در این مسابقه." : "فقط نتایج نهایی تأییدشده و مؤثر قابل مشاهده است."}
        action={<button className="secondary-button" type="button" onClick={exportResults} disabled={!competitionId}><Icon name="download" size={18} /> خروجی XLSX</button>}
      />
      <section className="content-panel compact-panel">
        <form className="inline-form" onSubmit={load}>
          <EntitySelect label="مسابقه" value={competitionId} onChange={setCompetitionId} load={loadCompetitionOptions} required />
          <button className="primary-button" type="submit" disabled={loading}>{loading ? "در حال دریافت..." : "نمایش وضعیت"}</button>
        </form>
        {error && <Notice type="error" text={error} />}
      </section>

      {progress !== null && (
        <section className="content-panel table-panel">
          {progress.length === 0 ? (
            <div className="empty-state"><Icon name="progress" size={28} /><strong>هنوز رکوردی ثبت نشده است</strong><p>وقتی داورها فرم‌ها را نهایی کنند، وضعیت‌ها در اینجا به‌روزرسانی می‌شوند.</p></div>
          ) : (
            <div className="progress-table" role="table" aria-label="وضعیت داوری">
              <div className="table-row table-head" role="row"><span role="columnheader">تیم</span><span role="columnheader">داور</span><span role="columnheader">وضعیت</span><span role="columnheader">زمان ثبت</span></div>
              {progress.map((entry, index) => (
                <div className="table-row" role="row" key={`${entry.teamId}-${entry.judgeId}-${index}`}>
                  <strong role="cell">{entry.teamNumber}</strong>
                  <span role="cell">{entry.judgeNumber ?? entry.judgeId}</span>
                  <span role="cell"><StatusPill status={entry.status} /></span>
                  <span role="cell" className="muted">{entry.submittedAt ? new Date(entry.submittedAt).toLocaleString("fa-IR") : "—"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function AdministratorWorkspace({ active }: { active: string }) {
  const [competitionId, setCompetitionId] = useState("");
  const [competitions, setCompetitions] = useState<Array<{ id: string; name: string; competitionDate: string; venue: string; festivalType: string }>>([]);
  const [competitionsLoading, setCompetitionsLoading] = useState(false);
  const [competitionsError, setCompetitionsError] = useState("");
  const [competitionDate, setCompetitionDate] = useState("");
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  useEffect(() => {
    if (active !== "competitions") return;
    let activeRequest = true;
    setCompetitionsLoading(true);
    setCompetitionsError("");
    api<typeof competitions>("/competitions")
      .then((items) => {
        if (activeRequest) setCompetitions(items);
      })
      .catch((caught) => {
        if (activeRequest) setCompetitionsError(caught instanceof Error ? caught.message : "فهرست مسابقات قابل دریافت نیست.");
      })
      .finally(() => {
        if (activeRequest) setCompetitionsLoading(false);
      });
    return () => {
      activeRequest = false;
    };
  }, [active]);

  async function createCompetition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ id: string }>("/competitions", {
        method: "POST",
        body: JSON.stringify({
          name: String(form.get("name") ?? ""),
          competitionDate,
          venue: String(form.get("venue") ?? ""),
          festivalType: String(form.get("festivalType") ?? ""),
        }),
      });
      setCompetitionId(result.id);
      setCompetitions((items) => [...items, { id: result.id, name: String(form.get("name") ?? ""), competitionDate, venue: String(form.get("venue") ?? ""), festivalType: String(form.get("festivalType") ?? "") }]);
      setNotice({ type: "success", text: "مسابقه ایجاد شد و در فهرست نمایش داده شد." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "مسابقه ایجاد نشد." });
    }
  }

  async function createTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!competitionId.trim()) {
      setNotice({ type: "error", text: "ابتدا مسابقه را انتخاب یا ایجاد کنید." });
      return;
    }
    const form = new FormData(event.currentTarget);
    try {
      await api(`/competitions/${competitionId}/teams`, {
        method: "POST",
        body: JSON.stringify({
          name: String(form.get("name") ?? ""),
          teamNumber: String(form.get("teamNumber") ?? ""),
          coachName: String(form.get("coachName") ?? ""),
          performanceTheme: String(form.get("theme") ?? ""),
          performanceOrder: Number(form.get("order")),
        }),
      });
      setNotice({ type: "success", text: "تیم افزوده شد." });
      formElement.reset();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "تیم افزوده نشد." });
    }
  }

  const title =
    active === "competitions" ? "مسابقات" :
    active === "teams" ? "تیم‌ها و ترتیب اجرا" :
    active === "judges" ? "داورها و انتساب‌ها" :
    "اصلاح امتیاز";

  return (
    <div className="page">
      <PageHeading title={title} description={
        active === "corrections" ? "اصلاح امتیاز فقط با شناسه‌ها و دلیل الزامی انجام می‌شود." : "تنظیمات معتبر مسابقه و تغییرات حساس ثبت و ممیزی می‌شوند."
      } />
      {notice && <Notice {...notice} />}

      {active === "competitions" && (
        <>
          <section className="content-panel compact-panel">
            <h2>مسابقه جدید</h2>
            <form className="form-grid" onSubmit={createCompetition}>
              <label className="field"><span>نام مسابقه</span><input name="name" required /></label>
              <JalaliDatePicker label="تاریخ" name="date" required onValueChange={setCompetitionDate} />
              <label className="field"><span>محل برگزاری</span><input name="venue" required /></label>
              <label className="field"><span>نوع مسابقه یا جشنواره</span><input name="festivalType" required /></label>
              <button className="primary-button" type="submit" disabled={!competitionDate}><Icon name="plus" size={18} /> ایجاد مسابقه</button>
            </form>
          </section>
          <section className="content-panel table-panel">
            <h2>فهرست مسابقات</h2>
            {competitionsLoading ? (
              <div className="empty-state"><Clock3 /><strong>در حال بارگذاری مسابقات...</strong></div>
            ) : competitionsError ? (
              <Notice type="error" text={competitionsError} />
            ) : competitions.length === 0 ? (
              <div className="empty-state"><Trophy size={28} /><strong>هنوز مسابقه‌ای ایجاد نشده است</strong><p>با فرم بالا، اولین مسابقه را ایجاد کنید.</p></div>
            ) : (
              <div className="progress-table" role="table" aria-label="فهرست مسابقات">
                <div className="table-row table-head" role="row"><span role="columnheader">نام</span><span role="columnheader">تاریخ</span><span role="columnheader">مکان</span><span role="columnheader">نوع</span></div>
                {competitions.map((competition) => (
                  <button className="table-row tournament-row" type="button" role="row" key={competition.id} onClick={() => setCompetitionId(competition.id)}>
                    <strong role="cell">{competition.name}</strong>
                    <span role="cell">{new Date(`${competition.competitionDate.slice(0, 10)}T12:00:00Z`).toLocaleDateString("fa-IR")}</span>
                    <span role="cell">{competition.venue}</span>
                    <span role="cell">{competition.festivalType}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {active === "teams" && (
        <section className="content-panel compact-panel">
          <h2>افزودن تیم</h2>
          <EntitySelect label="مسابقه" value={competitionId} onChange={setCompetitionId} load={loadCompetitionOptions} required />
          <form className="form-grid" onSubmit={createTeam}>
            <label className="field"><span>نام تیم</span><input name="name" required /></label>
            <label className="field"><span>شماره تیم</span><input name="teamNumber" required /></label>
            <label className="field"><span>نام مربی</span><input name="coachName" required /></label>
            <label className="field"><span>تم اجرا</span><input name="theme" required /></label>
            <label className="field"><span>ترتیب رسمی اجرا</span><input name="order" type="number" min="1" required /></label>
            <button className="primary-button" type="submit"><Icon name="plus" size={18} /> افزودن تیم</button>
          </form>
        </section>
      )}

      {active === "judges" && (
        <section className="content-panel compact-panel">
          <h2>انتساب داور</h2>
          <p className="section-description">مسابقه و داور را از فهرست‌های معتبر انتخاب کنید.</p>
          <JudgeAssignmentForm competitionId={competitionId} setCompetitionId={setCompetitionId} setNotice={setNotice} />
        </section>
      )}

      {active === "corrections" && (
        <section className="content-panel compact-panel">
          <h2>اصلاح نهایی‌شده</h2>
          <p className="section-description">برای جلوگیری از بازنویسی، مسابقه، ارسال نهایی، معیار و دلیل اجباری را انتخاب کنید.</p>
          <CorrectionForm setNotice={setNotice} />
        </section>
      )}
    </div>
  );
}

function JudgeAssignmentForm({
  competitionId,
  setCompetitionId,
  setNotice,
}: {
  competitionId: string;
  setCompetitionId: (value: string) => void;
  setNotice: (value: { type: "success" | "error" | "info"; text: string } | null) => void;
}) {
  const [judgeId, setJudgeId] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!competitionId.trim()) {
      setNotice({ type: "error", text: "شناسه مسابقه الزامی است." });
      return;
    }
    const form = new FormData(event.currentTarget);
    try {
      await api(`/competitions/${competitionId}/assignments`, {
        method: "POST",
        body: JSON.stringify({
          judgeId,
          judgeNumber: String(form.get("judgeNumber") ?? "") || undefined,
        }),
      });
      setNotice({ type: "success", text: "داور به مسابقه منتسب شد." });
      setJudgeId("");
      formElement.reset();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "انتساب انجام نشد." });
    }
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <EntitySelect label="مسابقه" value={competitionId} onChange={setCompetitionId} load={loadCompetitionOptions} required />
      <EntitySelect label="داور" value={judgeId} onChange={setJudgeId} load={loadJudgeOptions} required />
      <label className="field"><span>شماره داوری</span><input name="judgeNumber" /></label>
      <button className="primary-button" type="submit"><Icon name="plus" size={18} /> ثبت انتساب</button>
    </form>
  );
}

function CorrectionForm({
  setNotice,
}: {
  setNotice: (value: { type: "success" | "error" | "info"; text: string } | null) => void;
}) {
  const [competitionId, setCompetitionId] = useState("");
  const [submissionId, setSubmissionId] = useState("");
  const [criterionId, setCriterionId] = useState("");

  const loadSubmissionOptions = useCallback(async () => {
    if (!competitionId) return [];
    const submissions = await api<Array<{ id: string; teamName: string; teamNumber: string }>>(`/competitions/${competitionId}/submissions`);
    return submissions.map((submission) => ({ id: submission.id, label: `${submission.teamNumber} — ${submission.teamName}` }));
  }, [competitionId]);

  const loadCriterionOptions = useCallback(async () => {
    if (!competitionId || !submissionId) return [];
    const criteria = await api<Array<{ id: string; name: string }>>(`/competitions/${competitionId}/submissions/${submissionId}/criteria`);
    return criteria.map((criterion) => ({ id: criterion.id, label: criterion.name }));
  }, [competitionId, submissionId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/competitions/${competitionId}/submissions/${submissionId}/corrections`, {
        method: "POST",
        body: JSON.stringify({
          criterionId,
          newValue: Number(form.get("newValue")),
          reason: String(form.get("reason") ?? ""),
        }),
      });
      setNotice({ type: "success", text: "اصلاح ثبت شد و تاریخچه آن حفظ می‌شود." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "اصلاح ثبت نشد." });
    }
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <EntitySelect label="مسابقه" value={competitionId} onChange={(value) => { setCompetitionId(value); setSubmissionId(""); setCriterionId(""); }} load={loadCompetitionOptions} required />
      <EntitySelect label="ارسال نهایی" value={submissionId} onChange={(value) => { setSubmissionId(value); setCriterionId(""); }} load={loadSubmissionOptions} required />
      <EntitySelect label="معیار" value={criterionId} onChange={setCriterionId} load={loadCriterionOptions} required />
      <label className="field"><span>مقدار مؤثر جدید</span><input name="newValue" type="number" min="0" step="0.2" required /></label>
      <label className="field field-wide"><span>دلیل الزام‌آور اصلاح</span><textarea name="reason" rows={3} required /></label>
      <button className="primary-button" type="submit"><Icon name="check" size={18} /> تأیید و ثبت اصلاح</button>
    </form>
  );
}

function StatusPill({ status }: { status: string }) {
  const normalized = status === "COMPLETED" ? "completed" : status === "IN_PROGRESS" ? "progress" : "not-started";
  const label =
    normalized === "completed" ? "نهایی‌شده" :
    normalized === "progress" ? "در حال داوری" :
    "شروع نشده";
  return <span className={`status-pill ${normalized}`}><span className="status-dot" />{label}</span>;
}

function Notice({ type, text }: { type: "success" | "error" | "info"; text: string }) {
  const icon: IconName = type === "success" ? "check" : type === "error" ? "warning" : "clock";
  return <div className={`alert ${type}`} role={type === "error" ? "alert" : "status"}><Icon name={icon} size={18} /><span>{text}</span></div>;
}
