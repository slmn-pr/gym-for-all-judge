import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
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
  const response = await fetch(path, {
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
          accountId: String(form.get("accountId") ?? ""),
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
              <span>شناسه کاربری</span>
              <input name="accountId" dir="ltr" autoComplete="username" required placeholder="مثلاً 00000000-0000-..." />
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
            <label className="field">
              <span>شناسه مسابقه</span>
              <input value={competitionId} onChange={(event) => setCompetitionId(event.target.value)} dir="ltr" required />
            </label>
            <label className="field">
              <span>شناسه تیم</span>
              <input value={teamId} onChange={(event) => setTeamId(event.target.value)} dir="ltr" required />
            </label>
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
      const result = await api<{ competitionId: string; entries: typeof progress }>(`/competitions/${competitionId}/progress`);
      setProgress(result.entries ?? []);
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
          <label className="field">
            <span>شناسه مسابقه</span>
            <input value={competitionId} onChange={(event) => setCompetitionId(event.target.value)} dir="ltr" required />
          </label>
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
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  async function createCompetition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ id: string }>("/competitions", {
        method: "POST",
        body: JSON.stringify({
          name: String(form.get("name") ?? ""),
          competitionDate: String(form.get("date") ?? ""),
          venue: String(form.get("venue") ?? ""),
          festivalType: String(form.get("festivalType") ?? ""),
        }),
      });
      setCompetitionId(result.id);
      setNotice({ type: "success", text: "مسابقه ایجاد شد و شناسه آن برای ادامه ذخیره شد." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "مسابقه ایجاد نشد." });
    }
  }

  async function createTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      event.currentTarget.reset();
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
        <section className="content-panel compact-panel">
          <h2>مسابقه جدید</h2>
          <form className="form-grid" onSubmit={createCompetition}>
            <label className="field"><span>نام مسابقه</span><input name="name" required /></label>
            <label className="field"><span>تاریخ</span><input name="date" type="date" required /></label>
            <label className="field"><span>محل برگزاری</span><input name="venue" required /></label>
            <label className="field"><span>نوع مسابقه یا جشنواره</span><input name="festivalType" required /></label>
            <button className="primary-button" type="submit"><Icon name="plus" size={18} /> ایجاد مسابقه</button>
          </form>
          {competitionId && <div className="id-result"><span>شناسه مسابقه فعال</span><code dir="ltr">{competitionId}</code></div>}
        </section>
      )}

      {active === "teams" && (
        <section className="content-panel compact-panel">
          <h2>افزودن تیم</h2>
          <label className="field"><span>شناسه مسابقه</span><input value={competitionId} onChange={(event) => setCompetitionId(event.target.value)} dir="ltr" /></label>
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
          <p className="section-description">انتساب‌ها باید از سمت سرور و با شناسه حساب داور و شناسه مسابقه ایجاد شوند.</p>
          <JudgeAssignmentForm competitionId={competitionId} setCompetitionId={setCompetitionId} setNotice={setNotice} />
        </section>
      )}

      {active === "corrections" && (
        <section className="content-panel compact-panel">
          <h2>اصلاح نهایی‌شده</h2>
          <p className="section-description">برای جلوگیری از بازنویسی، هر اصلاح باید شناسه ارسال، شناسه معیار و دلیل اجباری داشته باشد.</p>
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
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!competitionId.trim()) {
      setNotice({ type: "error", text: "شناسه مسابقه الزامی است." });
      return;
    }
    const form = new FormData(event.currentTarget);
    try {
      await api(`/competitions/${competitionId}/assignments`, {
        method: "POST",
        body: JSON.stringify({
          judgeId: String(form.get("judgeId") ?? ""),
          judgeNumber: String(form.get("judgeNumber") ?? "") || undefined,
        }),
      });
      setNotice({ type: "success", text: "داور به مسابقه منتسب شد." });
      event.currentTarget.reset();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "انتساب انجام نشد." });
    }
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <label className="field"><span>شناسه مسابقه</span><input value={competitionId} onChange={(event) => setCompetitionId(event.target.value)} dir="ltr" required /></label>
      <label className="field"><span>شناسه حساب داور</span><input name="judgeId" dir="ltr" required /></label>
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
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const competitionId = String(form.get("competitionId") ?? "");
    const submissionId = String(form.get("submissionId") ?? "");
    try {
      await api(`/competitions/${competitionId}/submissions/${submissionId}/corrections`, {
        method: "POST",
        body: JSON.stringify({
          criterionId: String(form.get("criterionId") ?? ""),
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
      <label className="field"><span>شناسه مسابقه</span><input name="competitionId" dir="ltr" required /></label>
      <label className="field"><span>شناسه ارسال نهایی</span><input name="submissionId" dir="ltr" required /></label>
      <label className="field"><span>شناسه معیار</span><input name="criterionId" dir="ltr" required /></label>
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
