// 횟수와 예산 장부. Cloudflare 코드가 없어 Node의 SQLite로도 그대로 시험할 수 있습니다.
// 모든 메서드는 중간에 기다리지(await) 않으므로 동시에 온 요청도 하나씩 차례로 처리됩니다.
// 금액은 모두 100만분의 1달러(micro) 정수입니다.

export type Pool = "trial" | "license";
export type Outcome =
  | "delivered" // 결과를 끝까지 보냄
  | "failed" // 우리 쪽이나 Claude 쪽 문제로 실패
  | "dropped"; // 결과를 받기 전에 사용자가 끊김

export interface Limits {
  trialDay: number;
  trialMonth: number;
  trialDayRuns: number;
  licenseDay: number;
  licenseMonth: number;
}

type Value = string | number | null;
export type Sql = (query: string, ...args: Value[]) => Record<string, any>[];

export type ReserveError =
  | "duplicate_run"
  | "already_running"
  | "trial_used"
  | "trial_closed"
  | "license_empty"
  | "busy";
export type Reserved = { ok: true; id: number; remaining: number; nearLimit: boolean } | { ok: false; code: ReserveError };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 분석 1회를 시작할 때 미리 잡는 최악의 비용: 입력 10만 × 5달러 + 출력 6.4만 × 25달러(100만 토큰당) */
export const RESERVE = 2_100_000;
export const TRIAL_WINDOW = 30 * DAY;
/** 돈이 든 체험 시도는 실패를 포함해 30일에 3번까지 */
export const TRIAL_MAX_TRIES = 3;
/** 결과를 받기 전에 끊긴 분석을 봐주는 횟수(하루) */
export const FREE_DROPS = 2;
/** 이만큼 지나도 정산되지 않으면 서버가 도중에 꺼진 것으로 봄 */
export const STALE = 20 * 60_000;
export const MAX_FILES = 10;
export const MAX_SESSION_BYTES = 22 * 1024 * 1024;

const day = (t: number) => new Date(t).toISOString().slice(0, 10);

export class LedgerCore {
  sql: Sql;
  limits: Limits;

  constructor(sql: Sql, limits: Limits) {
    this.sql = sql;
    this.limits = limits;
    sql(`CREATE TABLE IF NOT EXISTS runs (
      id INTEGER PRIMARY KEY, subject TEXT NOT NULL, run_id TEXT NOT NULL, pool TEXT NOT NULL,
      day TEXT NOT NULL, started INTEGER NOT NULL, open INTEGER NOT NULL,
      cost INTEGER NOT NULL, outcome TEXT, charged INTEGER NOT NULL DEFAULT 0,
      UNIQUE (subject, run_id))`);
    sql(`CREATE INDEX IF NOT EXISTS runs_day ON runs (pool, day)`);
    sql(`CREATE INDEX IF NOT EXISTS runs_open ON runs (open, started)`);
    sql(`CREATE TABLE IF NOT EXISTS licenses (subject TEXT PRIMARY KEY, granted INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)`);
    sql(`CREATE TABLE IF NOT EXISTS uploads (sid TEXT PRIMARY KEY, files INTEGER NOT NULL, bytes INTEGER NOT NULL, expires INTEGER NOT NULL)`);
    sql(`CREATE TABLE IF NOT EXISTS hits (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL)`);
  }

  /** 정해진 시간 안의 요청 수를 셉니다. 한도를 넘으면 false. */
  hit(now: number, key: string, limit: number, windowMs: number): boolean {
    this.sql(`DELETE FROM hits WHERE key = ? AND expires <= ?`, key, now);
    const [row] = this.sql(
      `INSERT INTO hits (key, n, expires) VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET n = n + 1 RETURNING n`,
      key,
      now + windowMs,
    );
    return row.n <= limit;
  }

  /** 세션 하나가 올릴 수 있는 파일 수와 합계 용량을 지킵니다. */
  addUpload(sid: string, bytes: number, expires: number): boolean {
    const [row] = this.sql(`SELECT files, bytes FROM uploads WHERE sid = ?`, sid);
    if ((row?.files ?? 0) + 1 > MAX_FILES || (row?.bytes ?? 0) + bytes > MAX_SESSION_BYTES) return false;
    this.sql(
      `INSERT INTO uploads (sid, files, bytes, expires) VALUES (?, 1, ?, ?)
       ON CONFLICT (sid) DO UPDATE SET files = files + 1, bytes = bytes + excluded.bytes`,
      sid,
      bytes,
      expires,
    );
    return true;
  }

  /** Gumroad에서 확인한 이용권을 등록하거나 횟수를 맞춥니다. */
  putLicense(subject: string, granted: number): number {
    this.sql(
      `INSERT INTO licenses (subject, granted) VALUES (?, ?) ON CONFLICT (subject) DO UPDATE SET granted = excluded.granted`,
      subject,
      granted,
    );
    return this.licenseLeft(subject)!;
  }

  /** 남은 이용권 횟수. 처음 보는 이용권이면 null. */
  licenseLeft(subject: string): number | null {
    const [row] = this.sql(`SELECT granted - used AS n FROM licenses WHERE subject = ?`, subject);
    return row ? Math.max(0, row.n) : null;
  }

  /** 지금 이 사람이 무료 체험을 시작할 수 있는지 */
  trialState(now: number, subject: string): "ok" | "trial_used" | "trial_closed" {
    this.sweep(now);
    const [mine] = this.sql(
      `SELECT COALESCE(SUM(charged), 0) AS charged, COUNT(*) AS tries FROM runs
       WHERE subject = ? AND started > ? AND (cost > 0 OR charged = 1)`,
      subject,
      now - TRIAL_WINDOW,
    );
    if (mine.charged >= 1 || mine.tries >= TRIAL_MAX_TRIES) return "trial_used";
    const [today] = this.sql(`SELECT COUNT(*) AS n FROM runs WHERE pool = 'trial' AND day = ? AND cost > 0`, day(now));
    if (today.n >= this.limits.trialDayRuns || !this.fits(now, "trial")) return "trial_closed";
    return "ok";
  }

  /** 분석을 시작하기 전에 횟수와 예산을 미리 잡습니다. */
  reserve(now: number, pool: Pool, subject: string, runId: string): Reserved {
    this.sweep(now);
    if (this.sql(`SELECT 1 FROM runs WHERE subject = ? AND run_id = ?`, subject, runId).length)
      return { ok: false, code: "duplicate_run" };
    if (this.sql(`SELECT 1 FROM runs WHERE subject = ? AND open = 1`, subject).length)
      return { ok: false, code: "already_running" };

    let remaining = 0;
    if (pool === "trial") {
      const state = this.trialState(now, subject);
      if (state !== "ok") return { ok: false, code: state };
    } else {
      const left = this.licenseLeft(subject) ?? 0;
      if (left < 1) return { ok: false, code: "license_empty" };
      if (!this.fits(now, pool)) return { ok: false, code: "busy" };
      remaining = left - 1;
    }
    const [row] = this.sql(
      `INSERT INTO runs (subject, run_id, pool, day, started, open, cost) VALUES (?, ?, ?, ?, ?, 1, ?) RETURNING id`,
      subject,
      runId,
      pool,
      day(now),
      now,
      RESERVE,
    );
    const nearLimit = this.spent(now, pool).month >= 0.8 * this.monthLimit(pool);
    return { ok: true, id: row.id, remaining, nearLimit };
  }

  /** 끝난 분석을 정산합니다. cost가 null이면(사용량을 모르면) 잡아 둔 금액을 모두 쓴 것으로 봅니다.
   *  같은 분석을 두 번 정산해도 처음 한 번만 반영합니다. */
  settle(id: number, outcome: Outcome, cost: number | null): { charged: boolean } {
    const [run] = this.sql(`SELECT * FROM runs WHERE id = ?`, id);
    if (!run?.open) return { charged: !!run?.charged };
    let charged = outcome === "delivered";
    if (outcome === "dropped") {
      const [d] = this.sql(
        `SELECT COUNT(*) AS n FROM runs WHERE subject = ? AND day = ? AND outcome = 'dropped' AND charged = 0`,
        run.subject,
        run.day,
      );
      charged = d.n >= FREE_DROPS;
    }
    this.sql(
      `UPDATE runs SET open = 0, cost = ?, outcome = ?, charged = ? WHERE id = ?`,
      cost ?? run.cost,
      outcome,
      charged ? 1 : 0,
      id,
    );
    if (charged && run.pool === "license")
      this.sql(`UPDATE licenses SET used = used + 1 WHERE subject = ?`, run.subject);
    return { charged };
  }

  /** 하루와 한 달(UTC) 동안 쓴 돈. 아직 끝나지 않은 분석은 잡아 둔 금액으로 셉니다. */
  spent(now: number, pool: Pool): { day: number; month: number } {
    const today = day(now);
    const [row] = this.sql(
      `SELECT COALESCE(SUM(cost), 0) AS month, COALESCE(SUM(CASE WHEN day = ? THEN cost END), 0) AS day
       FROM runs WHERE pool = ? AND day >= ? AND day <= ?`,
      today,
      pool,
      today.slice(0, 7) + "-01",
      today,
    );
    return { day: row.day, month: row.month };
  }

  /** 오래된 개인 식별값을 지웁니다. 금액 기록은 남깁니다. */
  cleanup(now: number): void {
    this.sweep(now);
    this.sql(`UPDATE runs SET subject = 'expired:' || id WHERE pool = 'trial' AND open = 0 AND started <= ? AND subject NOT LIKE 'expired:%'`, now - TRIAL_WINDOW);
    this.sql(`DELETE FROM hits WHERE expires <= ?`, now);
    this.sql(`DELETE FROM uploads WHERE expires <= ?`, now);
  }

  private monthLimit(pool: Pool): number {
    return pool === "trial" ? this.limits.trialMonth : this.limits.licenseMonth;
  }

  private fits(now: number, pool: Pool): boolean {
    const s = this.spent(now, pool);
    const dayLimit = pool === "trial" ? this.limits.trialDay : this.limits.licenseDay;
    return s.day + RESERVE <= dayLimit && s.month + RESERVE <= this.monthLimit(pool);
  }

  private sweep(now: number): void {
    for (const r of this.sql(`SELECT id FROM runs WHERE open = 1 AND started <= ?`, now - STALE))
      this.settle(r.id, "dropped", null);
  }
}
