import { useEffect, useRef, useState } from 'react';
import { VERDICT_META } from '../lib/coach';
import { formatDate, normalizeProgress } from '../lib/storage';
import { downloadText } from '../lib/download';
import CoachPicker from '../components/CoachPicker';
import type { CoachId } from '../lib/coaches';
import type { ProgressState, Verdict, VerdictCounts } from '../lib/types';

type Props = {
  progress: ProgressState;
  lessonsTotal: number;
  onRename: (name: string) => void;
  onCoachChange: (id: CoachId) => void;
  onOpenAnalysis: (id: string) => void;
  onImport: (p: ProgressState) => void;
  onReset: () => void;
};

const VERDICT_ORDER: Verdict[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder', 'forced'];

export default function ProgressPage({ progress, lessonsTotal, onRename, onCoachChange, onOpenAnalysis, onImport, onReset }: Props) {
  const [name, setName] = useState(progress.playerName);
  const [backupMsg, setBackupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => setName(progress.playerName), [progress.playerName]);

  const games = progress.games;
  const total = games.length;
  const wins = games.filter((g) => g.result === 'win').length;
  const draws = games.filter((g) => g.result === 'draw').length;
  const losses = games.filter((g) => g.result === 'loss').length;
  const winRate = total ? Math.round((wins / total) * 100) : 0;

  const analyzed = games.filter((g) => typeof g.accuracy === 'number');
  const avgAcc = analyzed.length
    ? Math.round((analyzed.reduce((s, g) => s + (g.accuracy ?? 0), 0) / analyzed.length) * 10) / 10
    : null;
  const lessonsDone = Object.values(progress.lessons).filter((l) => l.done).length;

  const verdictTotals: VerdictCounts = {};
  for (const g of games) {
    for (const [k, v] of Object.entries(g.verdictCounts ?? {})) {
      if (typeof v === 'number') verdictTotals[k as Verdict] = (verdictTotals[k as Verdict] ?? 0) + v;
    }
  }
  const verdictTotalMoves = Object.values(verdictTotals).reduce((s, v) => s + (v ?? 0), 0);
  const chart = analyzed
    .slice()
    .reverse()
    .slice(-10);

  function saveName() {
    const v = name.trim() || 'Người chơi';
    setName(v);
    if (v !== progress.playerName) onRename(v);
  }

  function reset() {
    if (window.confirm('Xóa toàn bộ ván đã chơi, kết quả phân tích, tiến độ bài học và các thế cờ luyện sai lầm trên máy này?')) onReset();
  }

  function exportBackup() {
    downloadText(
      `coach-co-sao-luu-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(progress, null, 2),
      'application/json',
    );
    setBackupMsg({ type: 'ok', text: `Đã tải bản sao lưu (${progress.games.length} ván, ${lessonsDone} bài học).` });
  }

  async function importBackup(file: File) {
    try {
      const parsed = normalizeProgress(JSON.parse(await file.text()));
      const lessons = Object.keys(parsed.lessons).length;
      if (!parsed.games.length && !lessons && parsed.playerName === 'Người chơi') {
        setBackupMsg({ type: 'err', text: 'Tệp không giống bản sao lưu của Coach Cờ.' });
        return;
      }
      if (!window.confirm(`Thay dữ liệu hiện tại bằng bản sao lưu (${parsed.games.length} ván, ${lessons} bài học)?`)) return;
      onImport(parsed);
      setBackupMsg({ type: 'ok', text: `Đã khôi phục: ${parsed.games.length} ván, ${lessons} bài học.` });
    } catch {
      setBackupMsg({ type: 'err', text: 'Không đọc được tệp sao lưu. Hãy chọn tệp .json đã tải từ Coach Cờ.' });
    }
  }

  const statCards = [
    { label: 'Ván đã chơi', value: String(total), sub: `${wins} thắng · ${draws} hòa · ${losses} thua` },
    { label: 'Tỷ lệ thắng', value: `${winRate}%`, sub: total ? `trên ${total} ván` : 'chưa có ván nào' },
    { label: 'Độ chính xác TB', value: avgAcc !== null ? `${avgAcc}%` : '—', sub: `${analyzed.length} ván đã phân tích` },
    { label: 'Bài học', value: `${lessonsDone}/${lessonsTotal}`, sub: 'bài đã hoàn thành' },
  ];

  return (
    <div className="progress-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Tiến bộ</h1>
          <p className="page-sub">Theo dõi thành tích của bạn. Mọi dữ liệu chỉ được lưu trên máy này.</p>
        </div>
      </div>

      <div className="card profile-card">
        <span className="avatar w avatar-lg">♞</span>
        <div className="profile-fields">
          <label className="field-label" htmlFor="player-name">
            Tên hiển thị
          </label>
          <div className="profile-row">
            <input
              id="player-name"
              className="input"
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveName();
              }}
            />
            <button className="btn btn-soft btn-sm" onClick={saveName}>
              Lưu tên
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Huấn luyện viên</h2>
        <p className="muted small">Mỗi huấn luyện viên có ngoại hình và cách nhận xét riêng. Đánh giá nước đi vẫn do cùng một engine thực hiện.</p>
        <CoachPicker value={progress.settings.coachId} onChange={onCoachChange} />
      </div>

      <div className="stat-grid">
        {statCards.map((s) => (
          <div className="card stat-card" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      {chart.length > 0 && (
        <div className="card">
          <h2 className="card-title">Độ chính xác qua các ván đã phân tích</h2>
          <div className="acc-chart">
            {chart.map((g) => (
              <div className="acc-bar-col" key={g.id} title={`${formatDate(g.date)} · ${g.accuracy}%`}>
                <span className="acc-bar-val">{g.accuracy}%</span>
                <div className="acc-bar-track">
                  <div className={`acc-bar ${g.result}`} style={{ height: `${Math.max(4, g.accuracy ?? 0)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="muted small">Cột càng cao càng chính xác. Màu cột thể hiện kết quả ván (xanh: thắng, đỏ: thua, xám: hòa).</p>
        </div>
      )}

      {verdictTotalMoves > 0 && (
        <div className="card">
          <h2 className="card-title">Chất lượng nước đi của bạn</h2>
          <div className="verdict-dist">
            {VERDICT_ORDER.filter((v) => (verdictTotals[v] ?? 0) > 0).map((v) => {
              const count = verdictTotals[v] ?? 0;
              const pct = Math.round((count / verdictTotalMoves) * 100);
              const meta = VERDICT_META[v];
              return (
                <div className="vd-row" key={v}>
                  <span className="vd-label" title={meta.label}>
                    {meta.vi}
                  </span>
                  <div className="vd-track">
                    <div
                      className="vd-fill"
                      style={{ width: `${Math.max(2, pct)}%`, background: meta.color }}
                    />
                  </div>
                  <span className="vd-count">
                    {count} <em>({pct}%)</em>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h2 className="card-title">Ván gần đây</h2>
          <span className="muted small">{total} ván</span>
        </div>
        {total === 0 ? (
          <p className="muted">Bạn chưa chơi ván nào. Hãy sang mục “Chơi” để bắt đầu một ván với máy.</p>
        ) : (
          <div className="history-list">
            {games.slice(0, 20).map((g) => (
              <div className="history-row" key={g.id}>
                <span className={`res-pill ${g.result}`}>{g.result === 'win' ? 'Thắng' : g.result === 'loss' ? 'Thua' : 'Hòa'}</span>
                <div className="history-main">
                  <b>
                    {g.playerColor === 'w' ? 'Trắng' : 'Đen'} vs {g.botName} ({g.botElo})
                  </b>
                  <small>
                    {formatDate(g.date)} · {Math.ceil(g.plies / 2)} nước
                    {g.opening ? ` · ${g.opening}` : ''}
                  </small>
                </div>
                <div className="history-acc">
                  {typeof g.accuracy === 'number' ? (
                    <>
                      <b>{g.accuracy}%</b>
                      <small>chính xác</small>
                    </>
                  ) : (
                    <small className="muted">chưa phân tích</small>
                  )}
                </div>
                <button className="btn btn-soft btn-sm" onClick={() => onOpenAnalysis(g.id)}>
                  {typeof g.accuracy === 'number' ? 'Xem lại' : 'Phân tích'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card backup-card">
        <h2 className="card-title">Sao lưu &amp; khôi phục</h2>
        <p className="muted small">
          Dữ liệu chỉ nằm trong trình duyệt này. Hãy tải bản sao lưu để đổi máy hoặc tránh mất khi xoá dữ liệu trình duyệt.
        </p>
        <div className="backup-actions">
          <button className="btn btn-soft btn-sm" onClick={exportBackup}>
            Tải bản sao lưu (.json)
          </button>
          <button className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()}>
            Nhập bản sao lưu
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importBackup(f);
            }}
          />
        </div>
        {backupMsg && <p className={backupMsg.type === 'ok' ? 'backup-ok' : 'backup-err'}>{backupMsg.text}</p>}
      </div>

      <div className="danger-zone">
        <button className="btn btn-ghost btn-sm danger" onClick={reset}>
          Xóa dữ liệu trên máy
        </button>
      </div>
    </div>
  );
}
